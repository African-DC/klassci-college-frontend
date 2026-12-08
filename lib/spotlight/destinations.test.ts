import { describe, expect, it } from "vitest"
import { rankDestinations, recordSearchOffers } from "./destinations"

const ADMIN_STUDENTS = ["admin:students:read"]
const PAYMENTS = ["payments:read"]

describe("rankDestinations", () => {
  it("returns nothing for an empty query, so the home groups stay in charge", () => {
    expect(rankDestinations(["payments:read"], "")).toEqual([])
  })

  it("puts the best destination first, whatever the group it belongs to", () => {
    const ranked = rankDestinations(["payments:read", "cash-session:manage"], "caisse ma")
    expect(ranked[0]?.destination).toMatchObject({ kind: "page", page: { href: "/admin/cash", label: "Ma caisse" } })
  })

  it("never ranks a destination the profile cannot open", () => {
    const ranked = rankDestinations(["grades:read"], "corbeille")
    expect(ranked).toEqual([])
  })
})

describe("recordSearchOffers", () => {
  it("offers to open the students list with a typed name when record search is off", () => {
    const offers = recordSearchOffers(ADMIN_STUDENTS, "Traoré", [])
    expect(offers).toEqual([
      { id: "students", label: "Chercher « Traoré » dans Élèves", href: "/admin/students?q=Traor%C3%A9" },
    ])
  })

  it("offers the payments journal search only with payment rights", () => {
    const offers = recordSearchOffers([...ADMIN_STUDENTS, ...PAYMENTS], "Aminata Koné", [])
    expect(offers.map(offer => offer.href)).toEqual([
      "/admin/students?q=Aminata%20Kon%C3%A9",
      "/admin/payments?q=Aminata%20Kon%C3%A9",
    ])
    expect(recordSearchOffers(PAYMENTS, "Aminata", []).map(offer => offer.id)).toEqual(["payments"])
  })

  it("stays silent when a page or action already matches the query", () => {
    expect(recordSearchOffers(ADMIN_STUDENTS, "Traoré", [6])).toEqual([])
  })

  it("never promises a search for a query that is too short or has no letters", () => {
    expect(recordSearchOffers(ADMIN_STUDENTS, "Tr", [])).toEqual([])
    expect(recordSearchOffers(ADMIN_STUDENTS, "2026", [])).toEqual([])
  })

  it("offers nothing without permissions", () => {
    expect(recordSearchOffers(undefined, "Traoré", [])).toEqual([])
    expect(recordSearchOffers([], "Traoré", [])).toEqual([])
  })
})
