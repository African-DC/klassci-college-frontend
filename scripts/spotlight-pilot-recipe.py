"""Paired CI only: exercise real HTTP, MySQL audit and rollback on synthetic data."""

import json
import os
from contextlib import closing
from urllib.error import HTTPError
from urllib.request import Request, urlopen

import pymysql

API = "http://127.0.0.1:8000"
PLATFORM = "klasscie2e"
OTHER = "klasscie2e2"
TARGET = "klasscie2e3"
OPERATOR = "spotlight-pilot-operator@example.com"  # reserved documentation domain; EmailStr-compatible
PERMISSION = "super-admin:tenants:spotlight:write"
PATH = f"/super-admin/tenants/{TARGET}/spotlight"
PASSWORD = "Admin@2026"  # same synthetic login as existing E2E fixtures


def guard():
    assert os.environ.get("GITHUB_ACTIONS") == "true"
    assert os.environ.get("APP_ENV") == "test"
    assert os.environ.get("LOCAL_TENANT_ID") == PLATFORM
    assert os.environ.get("NEXT_PUBLIC_API_URL") == API
    assert os.environ.get("DATABASE_URL") == "mysql+aiomysql://root:root@127.0.0.1:3306/{tenant}"


def db(tenant):
    assert tenant in {PLATFORM, OTHER, TARGET}
    return pymysql.connect(
        host="127.0.0.1", user="root", password="root", database=tenant,
        autocommit=True, cursorclass=pymysql.cursors.DictCursor,
    )


def request(method, path, *, token=None, tenant=None, body=None, expected=200):
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if tenant:
        headers["X-Tenant-Slug"] = tenant
    payload = None if body is None else json.dumps(body).encode()
    req = Request(API + path, data=payload, headers=headers, method=method)
    try:
        response = urlopen(req, timeout=15)
    except HTTPError as exc:
        response = exc
    with closing(response):
        status = response.status
        data = json.loads(response.read())
        if status != expected:
            # Do not dump tokens, submitted credentials or response bodies.
            code = data.get("code") if isinstance(data, dict) else None
            fields = [
                {"loc": issue.get("loc"), "type": issue.get("type")}
                for issue in data.get("detail", [])
                if isinstance(issue, dict)
            ] if isinstance(data, dict) and isinstance(data.get("detail"), list) else []
            raise AssertionError(
                f"{method} {path}: expected {expected}, got {status}; code={code}; validation={fields}"
            )
        if path.endswith("/spotlight") and status == 200:
            assert "no-store" in response.headers.get("Cache-Control", "")
        return data


def login(tenant, email="admin@klassci.com"):
    result = request("POST", "/auth/login", tenant=tenant, body={"email": email, "password": PASSWORD})
    return result["access_token"], result["user"]["id"]


def seed_operator(tenant):
    with closing(db(tenant)) as conn, conn.cursor() as cur:
        cur.execute(
            "INSERT INTO users (email, hashed_password, role, is_active) "
            "SELECT %s, hashed_password, 'super_admin', 1 FROM users WHERE email='admin@klassci.com'",
            (OPERATOR,),
        )
        assert cur.rowcount == 1
        cur.execute(
            "INSERT INTO user_roles (user_id, role_id) "
            "SELECT u.id, r.id FROM users u CROSS JOIN roles r "
            "WHERE u.email=%s AND r.name='super_admin'", (OPERATOR,),
        )
        assert cur.rowcount == 1


def state(tenant):
    with closing(db(tenant)) as conn, conn.cursor() as cur:
        cur.execute("SELECT spotlight_remote_enabled FROM school_settings")
        rows = cur.fetchall()
        assert len(rows) == 1
        return bool(rows[0]["spotlight_remote_enabled"])


def audit_rows():
    with closing(db(TARGET)) as conn, conn.cursor() as cur:
        cur.execute(
            "SELECT user_id, actor_email, actor_role, action, old_values, new_values, "
            "subject_label, notes FROM audit_logs WHERE entity_type='spotlight_pilot' ORDER BY id"
        )
        return cur.fetchall()


def change(token, expected, enabled, reason, status=200):
    return request("PATCH", PATH, token=token, expected=status, body={
        "expected_enabled": expected, "remote_enabled": enabled, "reason": reason,
    })


def verify_capability(token, enabled):
    assert request("GET", "/auth/me/spotlight", token=token) == {"remote_enabled": enabled}
    request("POST", "/admin/search", token=token, body={"q": "TEST", "types": ["student"]},
            expected=200 if enabled else 403)


def main():
    guard()
    assert state(PLATFORM) and state(OTHER) and not state(TARGET)
    assert not audit_rows()
    seed_operator(PLATFORM)
    seed_operator(OTHER)
    platform, actor_id = login(PLATFORM, OPERATOR)
    foreign, _ = login(OTHER, OPERATOR)
    school, _ = login(TARGET)
    platform_admin, _ = login(PLATFORM)
    for access in (platform, foreign):
        assert PERMISSION in request("GET", "/auth/me/permissions", token=access)
    request("GET", PATH, expected=401)
    for access in (school, foreign, platform_admin):
        request("GET", PATH, token=access, expected=403)
        change(access, False, True, "Unauthorized attempt", 403)
    request("GET", f"/super-admin/tenants/{PLATFORM}/spotlight", token=platform, expected=422)
    request("GET", "/super-admin/tenants/nonexistent-ci-school/spotlight", token=platform, expected=404)
    assert request("GET", PATH, token=platform) == {"remote_enabled": False}
    verify_capability(school, False)
    assert not audit_rows()
    assert change(platform, False, True, "CI pilot activation") == {"remote_enabled": True}
    assert state(TARGET)
    verify_capability(school, True)
    change(platform, False, False, "CI stale request", 409)
    assert change(platform, True, True, "CI no-op request") == {"remote_enabled": True}
    assert len(audit_rows()) == 1
    assert change(platform, True, False, "CI pilot deactivation") == {"remote_enabled": False}
    verify_capability(school, False)
    rows = audit_rows()
    assert len(rows) == 2
    for row, before, after, reason in zip(
        rows, (False, True), (True, False), ("CI pilot activation", "CI pilot deactivation")
    ):
        assert row["user_id"] is None
        assert row["actor_email"] == OPERATOR and row["actor_role"] == "super_admin"
        assert row["subject_label"] == TARGET and row["notes"] == reason
        assert row["action"] == "update"
        assert json.loads(row["old_values"]) == {"remote_enabled": before}
        assert json.loads(row["new_values"]) == {
            "remote_enabled": after, "actor_tenant": PLATFORM, "actor_id": actor_id,
        }

    # Force a database-level audit failure only in the disposable target.
    # The real API must fail and leave both the flag and audit rows untouched.
    with closing(db(TARGET)) as conn, conn.cursor() as cur:
        cur.execute(
            "CREATE TRIGGER spotlight_ci_fail_audit BEFORE INSERT ON audit_logs "
            "FOR EACH ROW SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT='CI forced audit failure'"
        )
        try:
            change(platform, False, True, "CI forced audit rollback", 500)
        finally:
            cur.execute("DROP TRIGGER spotlight_ci_fail_audit")
    assert not state(TARGET)
    assert audit_rows() == rows
    verify_capability(school, False)
    assert state(PLATFORM) and state(OTHER)
    print("SPOTLIGHT_PILOT_RECIPE: activation, deactivation, RBAC, audit, conflict, rollback passed")


if __name__ == "__main__":
    main()
