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
assert (b["pool_position"], a["pool_position"]) == (1, 2)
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
    "order": ["candidate", "baseline"],
    "baseline_mysql_connections_delta": a["mysql_connections_delta"],
    "candidate_mysql_connections_delta": b["mysql_connections_delta"],
    "baseline_stable": sum(row["baseline_stable"] for row in rows),
    "candidate_stable": sum(row["candidate_stable"] for row in rows),
    "scenarios": rows,
    "limitation": "reverse order; fresh API per profile; MySQL global connection counts include probes and background activity; exploratory only",
}))
