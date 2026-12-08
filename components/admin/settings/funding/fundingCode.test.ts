/**
 * Codes dérivés du nom : ce que le serveur accepte, et ce que la personne voit.
 * Chaque cas exécute les fonctions réelles, sans mock.
 */

import { describe, expect, it } from "vitest"
import {
  codeFromName,
  finalizeFundingCode,
  isCodeConflict,
  normalizeFundingCode,
  suggestNextCode,
  withCodeSuffix,
} from "./fundingCode"

const BACKEND_CODE = /^[a-z0-9][a-z0-9_-]{0,63}$/

describe("codeFromName", () => {
  it("retire les accents, passe en minuscules et remplace la ponctuation par des tirets", () => {
    expect(codeFromName("Collectivités locales")).toBe("collectivites-locales")
    expect(codeFromName("Ministère de l’Éducation")).toBe("ministere-de-l-education")
    expect(codeFromName("Mairie (Sud) - Abidjan")).toBe("mairie-sud-abidjan")
  })

  it("garde « Mairie » en minuscules, sans refuser la saisie", () => {
    expect(codeFromName("Mairie")).toBe("mairie")
  })

  it("ne renvoie rien quand le nom n'a ni lettre ni chiffre", () => {
    expect(codeFromName("???")).toBe("")
    expect(codeFromName("   ")).toBe("")
  })

  it("ne dépasse jamais 64 caractères et ne finit pas par un séparateur", () => {
    const code = codeFromName(`${"a".repeat(63)} b`)
    expect(code.length).toBeLessThanOrEqual(64)
    expect(code).not.toMatch(/[-_]$/)
  })

  it("produit toujours une forme acceptée par le serveur", () => {
    const noms = ["Mairie", "  Région du Woroba  ", "Œuvres & Co.", "é/è/ê", "1er trimestre", "--x--", "a".repeat(120)]
    for (const nom of noms) {
      const code = codeFromName(nom)
      if (code) expect(code).toMatch(BACKEND_CODE)
    }
  })
})

describe("normalizeFundingCode (saisie au fil de la frappe)", () => {
  it("transforme les majuscules et les espaces au lieu de les refuser", () => {
    expect(normalizeFundingCode("MAIRIE SUD")).toBe("mairie-sud")
  })

  it("garde le tiret de fin pour pouvoir continuer à taper", () => {
    expect(normalizeFundingCode("mairie-")).toBe("mairie-")
    expect(normalizeFundingCode("mairie-sud")).toBe("mairie-sud")
  })

  it("retire les caractères de tête qui ne sont ni lettre ni chiffre", () => {
    expect(normalizeFundingCode("--Mairie")).toBe("mairie")
    expect(normalizeFundingCode("_x")).toBe("x")
  })

  it("garde les underscores existants", () => {
    expect(normalizeFundingCode("funding_ci")).toBe("funding_ci")
  })
})

describe("finalizeFundingCode", () => {
  it("retire les séparateurs de fin à l'envoi", () => {
    expect(finalizeFundingCode("mairie-")).toBe("mairie")
    expect(finalizeFundingCode("mairie__")).toBe("mairie")
  })
})

describe("suffixes et propositions", () => {
  it("ajoute un suffixe numérique", () => {
    expect(withCodeSuffix("collectivites", 2)).toBe("collectivites-2")
  })

  it("tronque la base pour que le suffixe tienne dans la limite", () => {
    const code = withCodeSuffix("a".repeat(64), 3)
    expect(code.endsWith("-3")).toBe(true)
    expect(code.length).toBeLessThanOrEqual(64)
    expect(code).toMatch(BACKEND_CODE)
  })

  it("renvoie vide quand il n'y a pas de base", () => {
    expect(withCodeSuffix("", 2)).toBe("")
  })

  it("propose -2 puis incrémente le suffixe après un conflit", () => {
    expect(suggestNextCode("mairie")).toBe("mairie-2")
    expect(suggestNextCode("mairie-2")).toBe("mairie-3")
  })
})

describe("isCodeConflict", () => {
  it("reconnaît la réponse 409 du serveur", () => {
    expect(isCodeConflict({ status: 409, message: "Ce code existe déjà dans le catalogue." })).toBe(true)
  })

  it("ne confond pas avec une autre erreur", () => {
    expect(isCodeConflict(new Error("Erreur 500"))).toBe(false)
    expect(isCodeConflict({ status: 422 })).toBe(false)
    expect(isCodeConflict(null)).toBe(false)
  })
})
