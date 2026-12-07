import { describe, expect, it } from "vitest"
import { spotlightPages } from "./navigation"

describe("spotlightPages", () => {
  it("does not expose pages before permissions load", () => {
    expect(spotlightPages(undefined, "")).toEqual([])
  })
  it("matches accents and case", () => {
    expect(spotlightPages(["admin:students:read"], "ELEVES")[0]?.href).toBe("/admin/students")
  })
  it("does not expose restricted pages", () => {
    expect(spotlightPages([], "élèves")).toEqual([])
  })
  it("flattens allowed nested navigation and matches group tokens", () => {
    expect(spotlightPages(["payments:read"], "caisse versements")[0]?.href).toBe("/admin/payments")
  })
  it("does not confuse personal cash with payment journal permissions", () => {
    expect(spotlightPages(["payments:read"], "").some(p => p.href === "/admin/cash")).toBe(false)
  })
  it("ranks exact labels above contextual matches", () => {
    expect(spotlightPages(["admin:classes:read", "admin:rooms:read"], "classes")[0]?.href).toBe("/admin/classes")
  })
})
