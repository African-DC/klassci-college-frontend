import { describe, expect, it } from "vitest"
import corpus from "./relevance-corpus.json"
import { allowedSpotlightActions } from "./actions"
import { rankDestinations } from "./destinations"
import { spotlightPages } from "./navigation"

type Role = "admin" | "accountant" | "cashier"
const ROLES: readonly Role[] = ["admin", "accountant", "cashier"]
/** Seuil de succès du top 3 par profil (cahier de recette Spotlight). */
const GATE = 0.9

const cases = corpus.cases as ReadonlyArray<{ query: string } & Record<Role, readonly string[] | null>>
const permissionsOf = (role: Role): readonly string[] => corpus.roles[role]

function catalogueLabels(role: Role): Set<string> {
  const permissions = permissionsOf(role)
  return new Set([
    ...spotlightPages(permissions, "").map(page => page.label),
    ...allowedSpotlightActions(permissions).map(action => action.label),
  ])
}

function topThree(role: Role, query: string): string[] {
  return rankDestinations(permissionsOf(role), query).slice(0, 3).map(({ destination }) =>
    destination.kind === "page" ? destination.page.label : destination.action.label,
  )
}

describe("Spotlight relevance corpus", () => {
  it("holds at least 100 real queries", () => {
    expect(cases.length).toBeGreaterThanOrEqual(100)
  })

  for (const role of ROLES) {
    it(`${role}: every expected destination is reachable for this profile`, () => {
      const reachable = catalogueLabels(role)
      const missing = cases.flatMap(testCase => (testCase[role] ?? []).filter(label => !reachable.has(label)).map(label => `${testCase.query} -> ${label}`))
      expect(missing).toEqual([])
    })

    it(`${role}: at least ${GATE * 100} % of applicable queries have the expected destination in the top 3`, () => {
      const applicable = cases.filter(testCase => testCase[role] !== null)
      const misses = applicable.filter(testCase => !topThree(role, testCase.query).some(label => (testCase[role] ?? []).includes(label)))
      const hits = applicable.length - misses.length
      expect(hits / applicable.length, `${role}: ${hits}/${applicable.length}, misses: ${misses.map(m => m.query).join(" | ")}`).toBeGreaterThanOrEqual(GATE)
    })
  }
})
