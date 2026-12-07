import { describe, expect, it } from "vitest"
import { familySpotlightPages } from "./family-navigation"

describe("family Spotlight shortcuts", () => {
  it("isolates roles and refuses missing sessions", () => {
    expect(familySpotlightPages("parent", "student", "")).toEqual([])
    expect(familySpotlightPages("student", "parent", "")).toEqual([])
    expect(familySpotlightPages("parent", undefined, "")).toEqual([])
    expect(familySpotlightPages("student", "admin", "")).toEqual([])
  })
  it("routes parent enquiries through the authorized child picker", () => {
    for (const query of ["notes", "bulletin", "paiement", "emploi du temps"]) {
      expect(familySpotlightPages("parent", "parent", query).map(item => item.href)).toEqual(["/parent/children"])
    }
    expect(familySpotlightPages("parent", "parent", "").every(item => item.href.startsWith("/parent/"))).toBe(true)
  })
  it("finds student destinations with French aliases", () => {
    expect(familySpotlightPages("student", "student", "présences")[0]?.href).toBe("/student/attendance")
    expect(familySpotlightPages("student", "student", "EDT")[0]?.href).toBe("/student/timetable")
    expect(familySpotlightPages("student", "student", "inscriptions")).toEqual([])
    expect(familySpotlightPages("student", "student", "").every(item => item.href.startsWith("/student/"))).toBe(true)
  })
})
