"""CI-only authenticated HTTP benchmark against disposable localhost fixtures."""
import asyncio
import json
import math
import os
from pathlib import Path
from time import perf_counter

import httpx
import pymysql

BASE = "http://127.0.0.1:8000"
DB_URL = "mysql+aiomysql://root:root@127.0.0.1:3306/{tenant}"
WORKERS = 20
REPETITIONS = 5
ROUNDS = 3
SIZE = 20_000
TARGET = "SPOTHTTP00000"
PROFILE = os.environ.get("SPOTLIGHT_POOL_PROFILE", "baseline")
POSITION = os.environ.get("SPOTLIGHT_POOL_POSITION")
POOL_PROFILES = {"baseline": ("10", "20", "1"), "candidate": ("20", "10", "1"), "dual": ("10", "5", "2")}
REPORT = Path({
    "baseline": "spotlight-http-benchmark.json",
    "candidate": "spotlight-http-pool-candidate.json",
    "dual": "spotlight-http-pool-dual.json",
}[PROFILE])


def guard():
    expected = {
        "CI": "true",
        "GITHUB_ACTIONS": "true",
        "APP_ENV": "test",
        "E2E_SPOTLIGHT_REMOTE": "true",
        "SPOTLIGHT_TIMING_ENABLED": "true",
        "DATABASE_URL": DB_URL,
        "TENANT_ID": "klasscie2e",
        "NEXT_PUBLIC_API_URL": BASE,
    }
    if (PROFILE, POSITION) not in {("baseline", "1"), ("candidate", "2"), ("dual", "3")}:
        raise SystemExit("Unexpected comparison position")
    pool = POOL_PROFILES.get(PROFILE)
    if pool is None or (
        os.environ.get("DB_POOL_SIZE"), os.environ.get("DB_MAX_OVERFLOW"),
        os.environ.get("SPOTLIGHT_API_WORKERS"),
    ) != pool:
        raise SystemExit("Unexpected pool comparison configuration")
    if any(os.environ.get(key) != value for key, value in expected.items()):
        raise SystemExit("Benchmark is restricted to the disposable Spotlight CI tenant")


def db():
    return pymysql.connect(
        host="127.0.0.1", port=3306, user="root", password="root",
        database="klasscie2e", charset="utf8mb4",
    )


def mysql_status():
    # Global MySQL counters in a disposable service; includes probe connections.
    connection = db()
    try:
        with connection.cursor() as cursor:
            cursor.execute(
                "SHOW GLOBAL STATUS WHERE Variable_name IN "
                "('Connections', 'Threads_connected', 'Threads_created', 'Aborted_connects')"
            )
            return {name: int(value) for name, value in cursor.fetchall()}
    finally:
        connection.close()


def seed():
    connection = db()
    try:
        with connection.cursor() as cursor:
            cursor.execute("SELECT COUNT(*) FROM students WHERE enrollment_number LIKE 'SPOTHTTP%'")
            if cursor.fetchone()[0] != 0:
                raise RuntimeError("Benchmark fixture already exists")
            for offset in range(0, SIZE, 1000):
                rows = []
                for index in range(offset, min(offset + 1000, SIZE)):
                    name = "Zqhttpfictif" if index == 0 else f"Zzhttp{index:05d}"
                    rows.append(("Fictif", name, "fictif", name.lower(), f"SPOTHTTP{index:05d}"))
                cursor.executemany(
                    "INSERT INTO students (first_name, last_name, first_name_key, last_name_key, enrollment_number) "
                    "VALUES (%s, %s, %s, %s, %s)", rows,
                )
        connection.commit()
    finally:
        connection.close()


def cleanup():
    connection = db()
    try:
        with connection.cursor() as cursor:
            cursor.execute("DELETE FROM students WHERE enrollment_number LIKE 'SPOTHTTP%'")
        connection.commit()
    finally:
        connection.close()


def percentile(values, fraction):
    ordered = sorted(values)
    return round(ordered[math.ceil(len(ordered) * fraction) - 1], 2) if ordered else None


def summarize(name, observations, seconds):
    times = [elapsed for elapsed, error, _ in observations if error is None]
    errors = {}
    for _, error, _ in observations:
        if error:
            errors[error] = errors.get(error, 0) + 1
    p95 = percentile(times, .95)
    return {
        "scenario": name,
        "requests": len(observations),
        "successes": len(times),
        "errors": errors,
        "p50_ms": percentile(times, .50),
        "p95_ms": p95,
        "p99_ms": percentile(times, .99),
        "max_response_bytes": max(size for _, _, size in observations),
        "requests_per_second": round(len(observations) / seconds, 2),
        "p95_target_met": p95 is not None and p95 <= 200 and not errors,
    }


PHASES = {
    "permissions", "academic_year", "directories", "students", "classes", "teachers", "parents",
    "enrollments", "attendance", "grades", "finance", "receipts", "events", "handler",
    "auth", "tenant_gate", "directory_build", "directory_sql", "directory_rank",
    "auth_checkout", "auth_identity",
}


def parse_phases(header, elapsed):
    result = {}
    for entry in header.split(","):
        phase, separator, raw = entry.strip().partition(";dur=")
        if not separator or phase not in PHASES or phase in result:
            raise ValueError("Unexpected timing header")
        value = float(raw)
        if not math.isfinite(value) or value < 0:
            raise ValueError("Invalid timing duration")
        result[phase] = value
    if not {"handler", "permissions", "auth", "tenant_gate"} <= result.keys():
        raise ValueError("Incomplete timing header")
    auth_nested = {"auth_checkout", "auth_identity"}
    if not auth_nested <= result.keys():
        raise ValueError("Incomplete JWT timing")
    if sum(result[name] for name in auth_nested) > result["auth"] + .05:
        raise ValueError("Invalid nested JWT timing")
    nested = {"directory_build", "directory_sql", "directory_rank"}
    if "directories" in result:
        if not nested <= result.keys():
            raise ValueError("Incomplete directory timing")
        # Allow rounding of the independent timers; nested phases cannot
        # exceed their enclosing aggregate except for rounding.
        if sum(result[name] for name in nested) > result["directories"] + .05:
            raise ValueError("Invalid nested directory timing")
    elif nested.intersection(result):
        raise ValueError("Unexpected nested directory timing")
    # Compute per-request residuals before percentiles, never subtract pooled P95s.
    result["outside_handler"] = max(0.0, elapsed - result["handler"])
    result["outside_measured"] = max(0.0, elapsed - result["handler"] - result["auth"] - result["tenant_gate"])
    return result


def summarize_phases(observations):
    return {
        name: {
            "samples": len(values),
            "p50_ms": percentile(values, .50),
            "p95_ms": percentile(values, .95),
        }
        for name in sorted({name for row in observations for name in row})
        for values in [[row[name] for row in observations if name in row]]
    }


def summarize_tail(observations):
    # Rank whole requests, then report phases from those same slow requests.
    # Never subtract or compare unrelated marginal P95s as a decomposition.
    count = math.ceil(len(observations) * .05)
    tail = sorted(observations, key=lambda row: row[0], reverse=True)[:count]
    return {
        "samples": count,
        "http_min_ms": round(min(row[0] for row in tail), 2) if tail else None,
        "phase_ms": summarize_phases([row[1] for row in tail]),
    }


async def health_sample(client):
    start = perf_counter()
    try:
        response = await client.get("/health")
        return (perf_counter() - start) * 1000, None if response.status_code == 200 else f"http_{response.status_code}", len(response.content)
    except httpx.HTTPError:
        return (perf_counter() - start) * 1000, "health_request_error", 0


async def main():
    guard()
    seed()
    report = {
        "pool_profile": PROFILE,
        "pool_position": int(POSITION),
        "mysql_before": mysql_status(),
        "pool_size": int(POOL_PROFILES[PROFILE][0]),
        "max_overflow": int(POOL_PROFILES[PROFILE][1]),
        "api_workers": int(POOL_PROFILES[PROFILE][2]),
        "nominal_total_connection_cap": int(POOL_PROFILES[PROFILE][2]) * (
            int(POOL_PROFILES[PROFILE][0]) + int(POOL_PROFILES[PROFILE][1])
        ),
        "synthetic_students": SIZE,
        "concurrent_clients": WORKERS,
        "identity_count": 1,
        "rounds": ROUNDS,
        "samples_per_scenario_per_round": WORKERS * REPETITIONS,
        "samples_per_scenario": WORKERS * REPETITIONS * ROUNDS,
        "round_results": [],
        "health_controls": [],
        "target_http_p95_ms": 200,
        "scenarios": [],
    }
    scenarios = [
        ("matricule", {"q": TARGET, "types": ["student"]}, "student", TARGET),
        ("typo", {"q": "Zqhttpfictf", "types": ["student"]}, "student", TARGET),
        ("frequent_prefix", {"q": "Zzhttp", "types": ["student"]}, "student", None),
        ("class_only", {"q": "6e Z9", "types": ["class"]}, "class", None),
        ("all_providers", {"q": "6e Z9"}, "class", None),
        ("mixed_providers", {"q": "SPOTALPHA01"}, "student", "SPOTALPHA01"),
        ("suggestions", None, None, None),
    ]
    failures = 0
    pooled = {name: [] for name, *_ in scenarios}
    durations = {name: 0.0 for name, *_ in scenarios}
    pooled_phases = {name: [] for name, *_ in scenarios}
    pooled_tail = {name: [] for name, *_ in scenarios}
    worker_counts = {}
    try:
        async with httpx.AsyncClient(
            base_url=BASE, timeout=15,
            limits=httpx.Limits(max_connections=WORKERS, max_keepalive_connections=WORKERS),
            trust_env=False,
        ) as client:
            login = await client.post("/auth/login", headers={"X-Tenant-Slug": "klasscie2e"},
                                      json={"email": "admin@klassci.com", "password": "Admin@2026"})
            login.raise_for_status()
            headers = {"Authorization": "Bearer " + login.json()["access_token"]}
            for round_number in range(ROUNDS):
                # Rotate order to reduce fixed-order bias; never discard a slow round.
                offset = (round_number * 3) % len(scenarios)
                ordered_scenarios = scenarios[offset:] + scenarios[:offset]
                control_start = perf_counter()
                control = await asyncio.gather(*(health_sample(client) for _ in range(WORKERS)))
                health = summarize("health", control, perf_counter() - control_start)
                health["round"] = round_number + 1
                report["health_controls"].append(health)
                failures += sum(health["errors"].values())
                print("SPOTLIGHT_HEALTH_CONTROL " + json.dumps(health), flush=True)
                for name, payload, expected_type, expected_number in ordered_scenarios:
                    phase_samples = []
                    tail_samples = []
                    scenario_workers = {}

                    async def sample():
                        start = perf_counter()
                        try:
                            if name == "suggestions":
                                response = await client.get("/admin/search/suggestions", headers=headers)
                            else:
                                response = await client.post("/admin/search", json=payload, headers=headers)
                            elapsed = (perf_counter() - start) * 1000
                            if response.status_code != 200:
                                return elapsed, f"http_{response.status_code}", 0
                            try:
                                phases = parse_phases(response.headers.get("server-timing", ""), elapsed)
                                if name in {"all_providers", "mixed_providers"} and "directories" not in phases:
                                    raise ValueError("Missing strict batch timing")
                                marker = response.headers.get("x-spotlight-worker", "")
                                if not marker.isascii() or not marker.isdigit() or int(marker) <= 0:
                                    raise ValueError("Missing test worker marker")
                                scenario_workers[marker] = scenario_workers.get(marker, 0) + 1
                                phase_samples.append(phases)
                                tail_samples.append((elapsed, phases))
                            except ValueError:
                                return elapsed, "invalid_server_timing", len(response.content)
                            if name == "suggestions":
                                expected = {
                                    "enrollment_review_count": 1,
                                    "attendance_absent_count": 1,
                                    "pending_evaluation_count": 2,
                                    "unpaid_fee_line_count": 2,
                                }
                                error = None if response.json() == expected else "wrong_suggestions"
                                return elapsed, error, len(response.content)
                            results = response.json()["results"]
                            cap = 4 if "types" in payload else 20
                            if not 0 < len(results) <= cap:
                                return elapsed, "result_count", len(response.content)
                            if "types" in payload and any(row["type"] != expected_type for row in results):
                                return elapsed, "wrong_type", len(response.content)
                            if expected_number and results[0].get("subtitle") != expected_number:
                                return elapsed, "wrong_rank", len(response.content)
                            if name == "mixed_providers" and not any(
                                row["type"] == "enrollment" and row["label"] == "Spotalpha Fictif"
                                for row in results
                            ):
                                return elapsed, "missing_enrollment", len(response.content)
                            if expected_type == "class" and not any(
                                row["type"] == "class" and row["id"] == 910001 for row in results
                            ):
                                return elapsed, "wrong_class", len(response.content)
                            return elapsed, None, len(response.content)
                        except (httpx.HTTPError, ValueError, KeyError, TypeError):
                            return (perf_counter() - start) * 1000, "request_or_contract_error", 0

                    # Warm the query and pool, without counting warm-up in percentiles.
                    warmup = await sample()
                    if warmup[1]:
                        raise RuntimeError(f"Warm-up failed: {name}: {warmup[1]}")
                    phase_samples.clear()  # exclude warm-up from phase summaries
                    tail_samples.clear()
                    scenario_workers.clear()
                    observations = []
                    started = perf_counter()
                    for _ in range(REPETITIONS):
                        observations.extend(await asyncio.gather(*(sample() for _ in range(WORKERS))))
                    seconds = perf_counter() - started
                    pooled[name].extend(observations)
                    durations[name] += seconds
                    metrics = summarize(name, observations, seconds)
                    metrics["round"] = round_number + 1
                    metrics["phase_ms"] = summarize_phases(phase_samples)
                    pooled_phases[name].extend(phase_samples)
                    metrics["slowest_5_percent"] = summarize_tail(tail_samples)
                    metrics["worker_request_counts"] = sorted(scenario_workers.values(), reverse=True)
                    for marker, count in scenario_workers.items():
                        worker_counts[marker] = worker_counts.get(marker, 0) + count
                    pooled_tail[name].extend(tail_samples)
                    failures += sum(metrics["errors"].values())
                    report["round_results"].append(metrics)
                    print("SPOTLIGHT_HTTP_ROUND " + json.dumps(metrics), flush=True)

            for name, *_ in scenarios:
                metrics = summarize(name, pooled[name], durations[name])
                rounds = [entry for entry in report["round_results"] if entry["scenario"] == name]
                metrics["phase_ms"] = summarize_phases(pooled_phases[name])
                metrics["slowest_5_percent"] = summarize_tail(pooled_tail[name])
                metrics["round_p95_ms"] = [entry["p95_ms"] for entry in rounds]
                metrics["all_rounds_target_met"] = all(entry["p95_target_met"] for entry in rounds)
                report["scenarios"].append(metrics)
                print("SPOTLIGHT_HTTP " + json.dumps(metrics), flush=True)

    finally:
        try:
            report["worker_request_counts"] = sorted(worker_counts.values(), reverse=True)
            report["mysql_after"] = mysql_status()
            report["mysql_connections_delta"] = report["mysql_after"]["Connections"] - report["mysql_before"]["Connections"]
            REPORT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        finally:
            cleanup()
    if len(worker_counts) != report["api_workers"]:
        raise SystemExit("Unexpected number of participating API processes")
    if failures:
        raise SystemExit(f"Spotlight HTTP benchmark failed {failures} requests")


if __name__ == "__main__":
    asyncio.run(main())
