import { describe, expect, it } from "vitest"
import { MATCH_TIER, rankSpotlightItems, spotlightMatchScore, spotlightQueryTokens } from "./matcher"

const score = (label: string, query: string, keywords = "") => spotlightMatchScore({ label, keywords }, query)

describe("Spotlight matcher", () => {
  it("ignores accents, case and apostrophes", () => {
    expect(score("Élèves", "eleves")).toBeGreaterThan(0)
    expect(score("Élèves", "ÉLÈVES")).toBeGreaterThan(0)
    expect(score("Qui n’a pas payé ?", "qui n'a pas paye")).toBe(MATCH_TIER.exact)
  })

  it("drops stop words and the « n'a pas » negation", () => {
    expect(spotlightQueryTokens("qui n'a pas payé")).toEqual(["paye"])
    expect(score("Qui n’a pas payé ?", "qui n'a pas payé")).toBeGreaterThan(0)
    expect(score("Journal des versements", "le journal des versements")).toBe(MATCH_TIER.exact)
  })

  it("matches French plurals both ways", () => {
    expect(score("Consulter les bulletins", "bulletin")).toBeGreaterThan(0)
    expect(score("Bulletins", "bulletins")).toBe(MATCH_TIER.exact)
    expect(score("Reçus", "recu")).toBeGreaterThan(0)
  })

  it("matches word order-insensitively", () => {
    expect(score("Ma caisse", "caisse ma")).toBeGreaterThan(0)
    expect(score("Journal des versements", "versements journal")).toBe(MATCH_TIER.words)
  })

  it("ranks exact label, then label prefix, then word, keyword and typo", () => {
    const items = [
      { label: "Dashboard tableau", keywords: "" },
      { label: "Classes", keywords: "" },
      { label: "Classes et salles", keywords: "" },
      { label: "Salles", keywords: "classes" },
      { label: "Salles", keywords: "clasess" },
    ]
    const tiers = items.map(item => spotlightMatchScore(item, "classes"))
    expect(tiers[1]).toBe(MATCH_TIER.exact)
    expect(tiers[2]).toBe(MATCH_TIER.prefix)
    expect(tiers[3]).toBe(MATCH_TIER.keyword)
    expect(tiers[4]).toBe(MATCH_TIER.typoKeyword)
    expect(rankSpotlightItems(items, "classes").map(item => item.label)).toEqual(["Classes", "Classes et salles", "Salles", "Salles"])
  })

  it("accepts one typo only for words of five letters or more", () => {
    expect(score("Ouvrir ma caisse", "encaiser", "encaisser")).toBe(MATCH_TIER.typoKeyword)
    expect(score("Bulletins", "bullettin")).toBe(MATCH_TIER.typoLabel)
    expect(score("Journal", "jour")).toBe(MATCH_TIER.prefix)
    expect(score("Frais", "frsi")).toBe(0)
    expect(score("Frais", "frais")).toBe(MATCH_TIER.exact)
  })

  it("matches two-letter queries only at word starts", () => {
    expect(score("Notes", "no")).toBeGreaterThan(0)
    expect(score("Annotations", "no")).toBe(0)
  })

  it("requires every word of the query to match", () => {
    expect(score("Consulter les bulletins", "bulletins portail")).toBe(0)
    expect(score("Journal des versements", "versement reçu")).toBe(0)
    expect(score("Journal des versements", "versement reçu", "reçu")).toBeGreaterThan(0)
  })

  it("returns nothing for an empty query", () => {
    expect(score("Élèves", "   ")).toBe(0)
  })
})
