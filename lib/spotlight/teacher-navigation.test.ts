import { describe, expect, it } from "vitest"
import { teacherNavigation, teacherSpotlightPages } from "./teacher-navigation"

describe("teacherSpotlightPages", () => {
  it("only exposes existing teacher routes", () => {
    expect(teacherSpotlightPages("", true)).toEqual(teacherNavigation)
    expect(teacherNavigation.every(item => item.href.startsWith("/teacher/"))).toBe(true)
  })
  it("requires an authorized teacher session", () => {
    expect(teacherSpotlightPages("", false)).toEqual([])
    expect(teacherSpotlightPages("notes", false)).toEqual([])
  })
  it("finds everyday French intentions without accents", () => {
    expect(teacherSpotlightPages("NOTES A SAISIR", true)[0]?.href).toBe("/teacher/grades")
    expect(teacherSpotlightPages("présences", true)[0]?.href).toBe("/teacher/attendance")
    expect(teacherSpotlightPages("EDT", true)[0]?.href).toBe("/teacher/timetable")
  })
  it("does not return administrative shortcuts", () => {
    expect(teacherSpotlightPages("paiements", true)).toEqual([])
    expect(teacherSpotlightPages("inscriptions", true)).toEqual([])
  })
})
