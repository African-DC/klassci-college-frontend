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
REPORT = Path("spotlight-http-benchmark.json")


def guard():
    expected = {
        "CI": "true",
        "APP_ENV": "test",
        "E2E_SPOTLIGHT_REMOTE": "true",
        "DATABASE_URL": DB_URL,
        "TENANT_ID": "klasscie2e",
        "NEXT_PUBLIC_API_URL": BASE,
    }
    if any(os.environ.get(key) != value for key, value in expected.items()):
        raise SystemExit("Benchmark is restricted to the disposable Spotlight CI tenant")


def db():
    return pymysql.connect(
        host="127.0.0.1", port=3306, user="root", password="root",
        database="klasscie2e", charset="utf8mb4",
    )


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
                    observations = []
                    started = perf_counter()
                    for _ in range(REPETITIONS):
                        observations.extend(await asyncio.gather(*(sample() for _ in range(WORKERS))))
                    seconds = perf_counter() - started
                    pooled[name].extend(observations)
                    durations[name] += seconds
                    metrics = summarize(name, observations, seconds)
                    metrics["round"] = round_number + 1
                    failures += sum(metrics["errors"].values())
                    report["round_results"].append(metrics)
                    print("SPOTLIGHT_HTTP_ROUND " + json.dumps(metrics), flush=True)

            for name, *_ in scenarios:
                metrics = summarize(name, pooled[name], durations[name])
                rounds = [entry for entry in report["round_results"] if entry["scenario"] == name]
                metrics["round_p95_ms"] = [entry["p95_ms"] for entry in rounds]
                metrics["all_rounds_target_met"] = all(entry["p95_target_met"] for entry in rounds)
                report["scenarios"].append(metrics)
                print("SPOTLIGHT_HTTP " + json.dumps(metrics), flush=True)

    finally:
        REPORT.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
        cleanup()
    if failures:
        raise SystemExit(f"Spotlight HTTP benchmark failed {failures} requests")


if __name__ == "__main__":
    asyncio.run(main())
