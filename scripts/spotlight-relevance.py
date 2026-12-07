"""Fixed synthetic relevance corpus for the paired Spotlight CI, not production recall."""

import json
import os
from pathlib import Path

import httpx

BASE = "http://127.0.0.1:8000"
REPORT = Path("spotlight-relevance.json")
FIXTURE_ID = 910001


def main():
    required = {
        "GITHUB_ACTIONS": "true", "APP_ENV": "test",
        "E2E_SPOTLIGHT_REMOTE": "true",
        "NEXT_PUBLIC_API_URL": BASE,
        "DATABASE_URL": "mysql+aiomysql://root:root@127.0.0.1:3306/{tenant}",
    }
    if any(os.environ.get(k) != v for k, v in required.items()):
        raise SystemExit("Restricted to synthetic paired CI")
    cases = []
    negatives = []
    with httpx.Client(base_url=BASE, timeout=15, trust_env=False) as client:
        for tenant, suffix, other, grade, grade_word in (
            ("klasscie2e", "Alpha", "Beta", "6", "sixième"),
            ("klasscie2e2", "Beta", "Alpha", "5", "cinquième"),
        ):
            response = client.post("/auth/login", headers={"X-Tenant-Slug": tenant},
                                   json={"email": "admin@klassci.com", "password": "Admin@2026"})
            response.raise_for_status()
            headers = {"Authorization": "Bearer " + response.json()["access_token"]}
            matricule = "SPOT" + suffix.upper() + "01"
            name = "Spot" + suffix.lower()
            corpus = [
                ("matricule-scoped", matricule, ["student"], "student", True),
                ("matricule-all", matricule, None, "student", True),
                ("name-exact", name, ["student"], "student", False),
                ("name-reversed", "Fictif " + name, ["student"], "student", False),
                ("name-full", name + " Fictif", ["student"], "student", False),
                ("name-accent", "Spót" + suffix.lower(), ["student"], "student", False),
                ("name-prefix", name[:-2], ["student"], "student", False),
                ("name-typo", name[:-2] + name[-1], ["student"], "student", False),
                ("class-alias", grade + "e Z9", ["class"], "class", False),
                ("class-word", grade_word + " Z9", ["class"], "class", False),
                ("receipt", "REC-SPOT-" + suffix.upper(), ["receipt"], "receipt", False),
                ("event", "événement Pause Spotlight " + suffix, None, "event", False),
            ]
            for case_id, query, types, kind, exact in corpus:
                payload = {"q": query}
                if types is not None:
                    payload["types"] = types
                result = client.post("/admin/search", headers=headers, json=payload)
                result.raise_for_status()
                ranked = result.json()["results"]
                rank = next((i for i, row in enumerate(ranked, 1)
                             if row["type"] == kind and row["id"] == FIXTURE_ID), None)
                cases.append({
                    "tenant": tenant, "case": case_id, "provider": kind,
                    "rank": rank, "exact_matricule": exact,
                    "response_bytes": len(result.content),
                })
            for case_id, query, types in (
                ("foreign-student", "SPOT" + other.upper() + "01", ["student"]),
                ("foreign-receipt", "REC-SPOT-" + other.upper(), ["receipt"]),
                ("foreign-event", "événement Pause Spotlight " + other, ["event"]),
            ):
                result = client.post("/admin/search", headers=headers, json={"q": query, "types": types})
                result.raise_for_status()
                negatives.append({"tenant": tenant, "case": case_id, "empty": not result.json()["results"]})
    top3 = sum(row["rank"] is not None and row["rank"] <= 3 for row in cases)
    exact = [row for row in cases if row["exact_matricule"]]
    top1 = sum(row["rank"] == 1 for row in exact)
    report = {
        "corpus": "fixed-synthetic-v1",
        "positive_cases": len(cases), "top3_hits": top3,
        "hit_at_3": top3 / len(cases),
        "exact_matricule_cases": len(exact), "exact_matricule_top1": top1,
        "negative_cases": len(negatives), "negative_passes": sum(row["empty"] for row in negatives),
        "max_response_bytes": max(row["response_bytes"] for row in cases),
        "cases": cases, "negatives": negatives,
    }
    REPORT.write_text(json.dumps(report, indent=2) + "\n")
    print("SPOTLIGHT_RELEVANCE " + json.dumps({k: v for k, v in report.items() if k not in {"cases", "negatives"}}))
    assert report["hit_at_3"] >= 0.95
    assert top1 == len(exact)
    assert all(row["empty"] for row in negatives)
    assert report["max_response_bytes"] <= 20_000


if __name__ == "__main__":
    main()
