import { describe, expect, it } from "vitest"
import { SearchResponseSchema } from "@/lib/contracts/search"
import { canSearch, normalizedSearch, searchResultRoute, searchScopes, visibleSearchResults } from "./remote"

const student = { type: "student" as const, id: 42, label: "Kouassi" }
const classroom = { type: "class" as const, id: 3, label: "6ème A" }

describe("remote spotlight", () => {
  it("normalizes whitespace and limits searches", () => {
    expect(normalizedSearch("  Kouassi   Jean ")).toBe("Kouassi Jean")
    expect(canSearch("é")).toBe(false)
    expect(canSearch("%%")).toBe(false)
    expect(canSearch("éa")).toBe(true)
    expect(canSearch("x".repeat(101))).toBe(false)
  })
  it("filters results again against current permissions", () => {
    expect(searchScopes(["admin:classes:read", "payments:read"])).toEqual(["admin:classes:read"])
    expect(visibleSearchResults([student, classroom], ["admin:classes:read"])).toEqual([classroom])
    expect(visibleSearchResults([student, classroom], [])).toEqual([])
  })
  it("uses only verified detail routes", () => {
    expect(searchResultRoute(student)).toBe("/admin/students/42")
    expect(searchResultRoute(classroom)).toBe("/admin/classes/3")
    expect(searchResultRoute({ ...student, type: "teacher" })).toBe("/admin/teachers/42")
    expect(searchResultRoute({ ...student, type: "parent" })).toBe("/admin/parents/42")
    expect(searchResultRoute({ ...student, type: "enrollment" })).toBe("/admin/enrollments/42")
  })
  it("does not confuse enrollment and directory permissions", () => {
    const enrollment = { ...student, type: "enrollment" as const }
    const parent = { ...student, type: "parent" as const }
    expect(visibleSearchResults([student, enrollment, parent], ["enrollments:read"])).toEqual([enrollment])
    expect(visibleSearchResults([student, enrollment, parent], ["admin:parents:read"])).toEqual([parent])
  })
  it("rejects invalid or unbounded responses", () => {
    expect(SearchResponseSchema.safeParse({ results: [student, classroom] }).success).toBe(true)
    expect(SearchResponseSchema.safeParse({ results: [{ ...student, id: -1 }] }).success).toBe(false)
    expect(SearchResponseSchema.safeParse({ results: [{ ...student, type: "payment" }] }).success).toBe(false)
    expect(SearchResponseSchema.safeParse({ results: Array(21).fill(student) }).success).toBe(false)
  })
})
