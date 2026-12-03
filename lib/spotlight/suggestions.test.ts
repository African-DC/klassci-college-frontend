import { describe, expect, it } from "vitest"
import { absenceCountLabel, pendingEvaluationCountLabel, spotlightSuggestions } from "./suggestions"

describe("Spotlight local suggestions", () => {
  const all = ["enrollments:read", "enrollments:validate", "grades:read", "grades:write", "attendance:read", "admin:students:read", "payments:read", "payments:read:all"]
  it("requires the full permission for each workflow", () => {
    expect(spotlightSuggestions(undefined, "/admin", "")).toEqual([])
    expect(spotlightSuggestions([], "/admin", "")).toEqual([])
    expect(spotlightSuggestions(["enrollments:read", "grades:read", "payments:read"], "/admin", "")).toEqual([])
    expect(spotlightSuggestions(["attendance:read"], "/admin", "")).toEqual([])
    expect(spotlightSuggestions(["attendance:read", "admin:students:read"], "/admin", "").map(s => s.href)).toEqual(["/admin/attendance?view=absences-today"])
    expect(spotlightSuggestions(["grades:read", "grades:write"], "/admin", "")).toEqual([])
    expect(spotlightSuggestions(all, "/admin", "")).toHaveLength(4)
  })
  it("prioritizes the current module without interpreting a dossier ID", () => {
    const items = spotlightSuggestions(all, "/admin/grades/123", "")
    expect(items[0]?.href).toBe("/admin/grades?tab=todo")
    expect(items.every(item => !item.href.includes("123"))).toBe(true)
    expect(spotlightSuggestions(all, "/admin/grades-other", "")[0]?.id).toBe("suggest:enrollment-review")
  })
  it("only suggests when the query is empty", () => {
    expect(spotlightSuggestions(all, "/admin", "Kouassi")).toEqual([])
    expect(spotlightSuggestions(all, "/admin", "   ")).toHaveLength(4)
  })
})

it("labels recorded events, not unique absent pupils", () => {
  expect(absenceCountLabel(0)).toBe("0 absences enregistrées aujourd’hui")
  expect(absenceCountLabel(1)).toBe("1 absence enregistrée aujourd’hui")
})

it("labels evaluations with actual pending grades", () => {
  expect(pendingEvaluationCountLabel(1)).toBe("1 évaluation avec notes en attente · année courante")
  expect(pendingEvaluationCountLabel(0)).toBe("0 évaluations avec notes en attente · année courante")
})
