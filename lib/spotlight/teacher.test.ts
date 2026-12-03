import { describe, expect, it } from "vitest"
import { teacherShortcuts } from "./teacher"

describe("teacher Spotlight", () => {
  it("exposes only fixed teacher routes to the teacher role", () => {
    for (const role of [undefined, "admin", "parent", "student", "super_admin"]) {
      expect(teacherShortcuts(role, "")).toEqual([])
    }
    const items = teacherShortcuts("teacher", "")
    expect(items).toHaveLength(8)
    expect(items.every(item => item.href.startsWith("/teacher/"))).toBe(true)
    expect(new Set(items.map(item => item.href)).size).toBe(items.length)
  })
  it("finds accents and everyday teaching vocabulary", () => {
    expect(teacherShortcuts("teacher", "evaluation")[0]?.href).toBe("/teacher/grades")
    expect(teacherShortcuts("teacher", "appel")[0]?.href).toBe("/teacher/attendance")
    expect(teacherShortcuts("teacher", "EDT")[0]?.href).toBe("/teacher/timetable")
    expect(teacherShortcuts("teacher", "disponibilites")[0]?.href).toBe("/teacher/availabilities")
  })
  it("does not convert arbitrary input into a destination", () => {
    expect(teacherShortcuts("teacher", "/admin/students")).toEqual([])
    expect(teacherShortcuts("teacher", "matricule SPOTALPHA01")).toEqual([])
  })
})
