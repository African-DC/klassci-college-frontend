import { describe, expect, it } from "vitest"
import { contextualActions, spotlightActions } from "./actions"

describe("Spotlight actions", () => {
  it("never shows actions before permission resolution", () => {
    expect(spotlightActions(undefined, "")).toEqual([])
    expect(spotlightActions([], "")).toEqual([])
  })
  it("requires both read and create before opening the enrollment wizard", () => {
    expect(spotlightActions(["enrollments:read"], "inscrire")).toEqual([])
    expect(spotlightActions(["enrollments:read", "enrollments:create"], "inscrire")[0]?.href).toBe("/admin/enrollments?action=create")
  })
  it("matches accents and métier aliases without granting access", () => {
    expect(spotlightActions(["cash-session:manage"], "ENCAISSER")[0]?.id).toBe("cash")
    expect(spotlightActions(["payments:read"], "encaisser")).toEqual([])
    expect(spotlightActions(["grades:read"], "saisir notes")).toEqual([])
  })
  it("contextualizes only authorized positive IDs", () => {
    const student = { type: "student" as const, id: 42 }
    const perms = ["admin:students:read", "enrollments:read", "enrollments:create"]
    expect(contextualActions(student, perms)[0]?.href).toBe("/admin/enrollments?action=create&student_id=42")
    expect(contextualActions(student, perms.slice(0, 2))).toEqual([])
    expect(contextualActions({ ...student, id: -1 }, perms)).toEqual([])
    expect(contextualActions({ type: "class", id: 5 }, ["admin:classes:read", "attendance:read", "timetable:read"])[0]?.href).toBe("/admin/attendance?class_id=5")
    expect(contextualActions({ type: "enrollment", id: 7 }, ["enrollments:read"])).toEqual([])
    expect(contextualActions({ type: "enrollment", id: 7 }, ["enrollments:read", "payments:read"])[0]?.href).toBe("/admin/enrollments/7?tab=paiements")
  })
})
