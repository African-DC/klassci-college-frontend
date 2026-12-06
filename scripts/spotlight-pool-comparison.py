"""Compare both complete CI reports without suppressing slow rounds."""
import json
from pathlib import Path

baseline = Path("spotlight-http-benchmark.json")
candidate = Path("spotlight-http-pool-candidate.json")
if not baseline.exists() or not candidate.exists():
    print("SPOTLIGHT_POOL_COMPARISON unavailable: missing profile report")
    raise SystemExit(1)

a, b = (json.loads(path.read_text()) for path in (baseline, candidate))
assert (a["pool_size"], a["max_overflow"]) == (10, 20)
assert (b["pool_size"], b["max_overflow"]) == (20, 10)
assert (a["pool_position"], b["pool_position"]) == (1, 2)
assert a["api_workers"] == b["api_workers"] == 1
for key in ("synthetic_students", "concurrent_clients", "identity_count", "rounds", "samples_per_scenario", "target_http_p95_ms"):
    assert a[key] == b[key], key
assert len(a["scenarios"]) == len(b["scenarios"]) == 7
rows = []
for x, y in zip(a["scenarios"], b["scenarios"]):
    assert x["scenario"] == y["scenario"]
    assert x["successes"] == y["successes"] == a["samples_per_scenario"]
    rows.append({
        "scenario": x["scenario"],
        "baseline_p95_ms": x["p95_ms"],
        "candidate_p95_ms": y["p95_ms"],
        "delta_ms": round(y["p95_ms"] - x["p95_ms"], 2),
        "baseline_rounds_ms": x["round_p95_ms"],
        "candidate_rounds_ms": y["round_p95_ms"],
        "baseline_stable": x["all_rounds_target_met"],
        "candidate_stable": y["all_rounds_target_met"],
        "baseline_auth_p95_ms": x["phase_ms"]["auth"]["p95_ms"],
        "candidate_auth_p95_ms": y["phase_ms"]["auth"]["p95_ms"],
        "auth_nested_p95_ms": {
            phase: {
                "baseline": x["phase_ms"][phase]["p95_ms"],
                "candidate": y["phase_ms"][phase]["p95_ms"],
            }
            for phase in ("auth_checkout", "auth_identity")
        },
        "slowest_5_percent": {
            "baseline": x["slowest_5_percent"],
            "candidate": y["slowest_5_percent"],
        },
        "directory_p95_ms": {
            phase: {
                "baseline": x["phase_ms"][phase]["p95_ms"],
                "candidate": y["phase_ms"][phase]["p95_ms"],
            }
            for phase in ("directory_build", "directory_sql", "directory_rank")
            if phase in x["phase_ms"] and phase in y["phase_ms"]
        },
    })
print("SPOTLIGHT_POOL_COMPARISON " + json.dumps({
    "order": ["baseline", "candidate", "dual"],
    "baseline_mysql_connections_delta": a["mysql_connections_delta"],
    "candidate_mysql_connections_delta": b["mysql_connections_delta"],
    "baseline_stable": sum(row["baseline_stable"] for row in rows),
    "candidate_stable": sum(row["candidate_stable"] for row in rows),
    "scenarios": rows,
    "limitation": "changed order; fresh API per profile; MySQL global connection counts include probes and background activity; exploratory only",
}))

# Compare the single-process candidate with the same nominal aggregate pool
# split across two processes. Keep the existing pool comparison above intact.
dual_path = Path("spotlight-http-pool-dual.json")
d = json.loads(dual_path.read_text())
assert (d["pool_size"], d["max_overflow"], d["api_workers"], d["pool_position"]) == (10, 5, 2, 3)
assert a["nominal_total_connection_cap"] == b["nominal_total_connection_cap"] == d["nominal_total_connection_cap"] == 30
for key in ("synthetic_students", "concurrent_clients", "identity_count", "rounds", "samples_per_scenario", "target_http_p95_ms"):
    assert b[key] == d[key], key
assert len(d["scenarios"]) == 7
for report in (a, b, d):
    assert len(report["worker_request_counts"]) == report["api_workers"]
    assert sum(report["worker_request_counts"]) == 7 * report["samples_per_scenario"]
    assert len(report["round_results"]) == 7 * report["rounds"]
    for row in report["round_results"]:
        assert row["successes"] == row["requests"] == report["samples_per_scenario_per_round"]
        assert sum(row["worker_request_counts"]) == row["requests"]
worker_rows = []
for one, two in zip(b["scenarios"], d["scenarios"]):
    assert one["scenario"] == two["scenario"]
    assert one["successes"] == two["successes"] == b["samples_per_scenario"]
    worker_rows.append({
        "scenario": one["scenario"],
        "one_p95_ms": one["p95_ms"],
        "two_p95_ms": two["p95_ms"],
        "delta_ms": round(two["p95_ms"] - one["p95_ms"], 2),
        "one_rounds_ms": one["round_p95_ms"],
        "two_rounds_ms": two["round_p95_ms"],
        "one_stable": one["all_rounds_target_met"],
        "two_stable": two["all_rounds_target_met"],
    })
print("SPOTLIGHT_WORKER_COMPARISON " + json.dumps({
    "one_worker_requests": b["worker_request_counts"],
    "two_worker_requests": d["worker_request_counts"],
    "one_mysql_connections_delta": b["mysql_connections_delta"],
    "two_mysql_connections_delta": d["mysql_connections_delta"],
    "one_stable": sum(row["one_stable"] for row in worker_rows),
    "two_stable": sum(row["two_stable"] for row in worker_rows),
    "scenarios": worker_rows,
    "order": ["baseline", "candidate", "dual"],
    "dual_all_rounds_target_met": all(row["two_stable"] for row in worker_rows),
    "dual_worst_round_p95_ms": max(max(row["two_rounds_ms"]) for row in worker_rows),
    "limitation": "changed order from prior CI; same nominal aggregate cap for one tenant; per-process pools, caches and scheduling differ; not a production capacity guarantee",
}))
