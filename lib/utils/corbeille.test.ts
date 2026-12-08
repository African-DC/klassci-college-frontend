import { describe, expect, it } from "vitest"
import { formaterSuppressionAuto } from "./corbeille"

describe("formaterSuppressionAuto", () => {
  it("écrit la date de suppression automatique en français", () => {
    expect(formaterSuppressionAuto("2027-03-12")).toBe("Suppression automatique le 12 mars 2027")
  })

  it("garde le bon jour quand la date arrive avec une heure", () => {
    expect(formaterSuppressionAuto("2027-03-12T00:00:00+00:00")).toBe(
      "Suppression automatique le 12 mars 2027",
    )
    expect(formaterSuppressionAuto("2027-03-12T23:59:00")).toBe(
      "Suppression automatique le 12 mars 2027",
    )
  })

  it("ne rend rien sans date ou avec une date illisible", () => {
    expect(formaterSuppressionAuto(null)).toBeNull()
    expect(formaterSuppressionAuto(undefined)).toBeNull()
    expect(formaterSuppressionAuto("")).toBeNull()
    expect(formaterSuppressionAuto("bientôt")).toBeNull()
  })
})
