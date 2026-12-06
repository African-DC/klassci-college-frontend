"""Concurrent tenant isolation checks on the disposable paired CI service."""
import asyncio
import json
import math
import os
from pathlib import Path
from time import perf_counter

import httpx

BASE = "http://127.0.0.1:8000"
PROFILE = os.environ.get("SPOTLIGHT_POOL_PROFILE", "")
REPORT = Path({
    "baseline": "spotlight-multitenant-load.json",
    "dual": "spotlight-multitenant-load-dual.json",
}.get(PROFILE, "spotlight-multitenant-invalid.json"))
TENANTS = ("klasscie2e", "klasscie2e2", "klasscie2e3")
ROUNDS = 3
WAVES = 5
REPLICAS = 4
CASES = (
    ("a_own", 0, "SPOTALPHA01", True, 200),
    ("a_foreign", 0, "SPOTBETA01", False, 200),
    ("b_own", 1, "SPOTBETA01", True, 200),
    ("b_foreign", 1, "SPOTALPHA01", False, 200),
    ("c_disabled", 2, "SPOTALPHA01", False, 403),
)


def guard():
    required = {
        "CI": "true",
        "GITHUB_ACTIONS": "true",
        "APP_ENV": "test",
        "E2E_SPOTLIGHT_REMOTE": "true",
        "NEXT_PUBLIC_API_URL": BASE,
        "DATABASE_URL": "mysql+aiomysql://root:root@127.0.0.1:3306/{tenant}",
        "TENANT_ID": TENANTS[0],
    }
    profiles = {"baseline": ("10", "20", "1"), "dual": ("10", "5", "2")}
    actual = tuple(os.environ.get(key) for key in (
        "DB_POOL_SIZE", "DB_MAX_OVERFLOW", "SPOTLIGHT_API_WORKERS"
    ))
    if PROFILE not in profiles or actual != profiles[PROFILE]:
        raise SystemExit("Unexpected isolation profile")
    if os.environ.get("SPOTLIGHT_TIMING_ENABLED") != "true":
        raise SystemExit("Test worker marker required")
    if any(os.environ.get(key) != value for key, value in required.items()):
        raise SystemExit("Restricted to disposable Spotlight CI")


async def sample(client, headers, case):
    name, tenant, query, own, status = case
    start = perf_counter()
    error = None
    size = 0
    marker = None
    try:
        response = await client.post(
            "/admin/search",
            headers=headers[tenant],
            json={"q": query, "types": ["student"]},
        )
        elapsed = (perf_counter() - start) * 1000
        size = len(response.content)
        if response.status_code != status:
            error = "unexpected_status"
        elif status == 403:
            if "Spotlight remote disabled" not in response.json().get("detail", ""):
                error = "wrong_denial"
        else:
            marker = response.headers.get("x-spotlight-worker", "")
            if not marker.isascii() or not marker.isdigit() or int(marker) <= 0:
                raise ValueError("Missing test worker marker")
            results = response.json()["results"]
            if own:
                if not results or results[0].get("subtitle") != query or results[0].get("type") != "student" or results[0].get("id") != 910001:
                    error = "wrong_own_result"
            elif results:
                error = "foreign_query_not_empty"
            if size > 20_000:
                error = "response_budget"
    except (httpx.HTTPError, ValueError, KeyError, TypeError, AttributeError):
        elapsed = (perf_counter() - start) * 1000
        error = "request_or_contract_error"
    return name, elapsed, error, size, marker


def worker_counts(rows):
    counts = {}
    for row in rows:
        if row[2] is None and row[4] is not None:
            counts[row[4]] = counts.get(row[4], 0) + 1
    return sorted(counts.values(), reverse=True)


def summarize(rows):
    times = sorted(row[1] for row in rows if row[2] is None)
    p95 = round(times[math.ceil(len(times) * .95) - 1], 2) if times else None
    return {
        "requests": len(rows),
        "passed": len(times),
        "p95_ms": p95,
        "p95_target_met": p95 is not None and p95 <= 200 and len(times) == len(rows),
        "max_response_bytes": max(row[3] for row in rows),
        "errors": {
            error: sum(row[2] == error for row in rows)
            for error in sorted({row[2] for row in rows if row[2] is not None})
        },
    }


async def main():
    guard()
    rows = []
    rounds = []
    async with httpx.AsyncClient(
        base_url=BASE, timeout=15, trust_env=False,
        limits=httpx.Limits(max_connections=20, max_keepalive_connections=20),
    ) as client:
        headers = []
        for tenant in TENANTS:
            login = await client.post(
                "/auth/login", headers={"X-Tenant-Slug": tenant},
                json={"email": "admin@klassci.com", "password": "Admin@2026"},
            )
            login.raise_for_status()
            headers.append({"Authorization": "Bearer " + login.json()["access_token"]})
        for round_number in range(ROUNDS):
            current = []
            for wave in range(WAVES):
                # Interleave tenant identities, rotate launch order across waves.
                batch = list(CASES) * REPLICAS
                offset = (round_number + wave) % len(CASES)
                batch = batch[offset:] + batch[:offset]
                current.extend(await asyncio.gather(*(sample(client, headers, case) for case in batch)))
            rows.extend(current)
            rounds.append({
                "round": round_number + 1,
                "cases": {case[0]: summarize([row for row in current if row[0] == case[0]]) for case in CASES},
            })
    report = {
        "fixture": "three-synthetic-tenants",
        "profile": PROFILE,
        "worker_request_counts": worker_counts(rows),
        "enabled_tenant_worker_counts": {
            tenant: worker_counts([row for row in rows if row[0].startswith(tenant + "_")])
            for tenant in ("a", "b")
        },
        "concurrent_clients": len(CASES) * REPLICAS,
        "rounds": rounds,
        "total": summarize(rows),
        "cases": {case[0]: summarize([row for row in rows if row[0] == case[0]]) for case in CASES},
        "limitation": "small existing fixtures, three identities; worker markers on successful enabled-tenant requests only; not a production capacity test",
    }
    REPORT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    print("SPOTLIGHT_MULTITENANT_LOAD " + json.dumps(report), flush=True)
    if len(rows) != 300 or report["total"]["passed"] != 300:
        raise SystemExit("Concurrent tenant isolation or response contract failed")
    expected_workers = 2 if PROFILE == "dual" else 1
    if len(report["worker_request_counts"]) != expected_workers or sum(report["worker_request_counts"]) != 240:
        raise SystemExit("Unexpected worker participation")
    for counts in report["enabled_tenant_worker_counts"].values():
        if len(counts) != expected_workers or sum(counts) != 120:
            raise SystemExit("Enabled tenant did not exercise every expected process")


if __name__ == "__main__":
    asyncio.run(main())
