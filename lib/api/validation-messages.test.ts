import { describe, expect, it } from "vitest"
import {
  MESSAGE_VALIDATION_GENERIQUE,
  messageDeValidation,
  traduireMessageValidation,
} from "./validation-messages"

/**
 * Le 422 de FastAPI porte un `msg` anglais. Ces tests exécutent la traduction
 * sur les textes réels que le backend renvoie, et fixent ce qui doit rester
 * tel quel (une phrase française écrite côté serveur).
 */
describe("traduireMessageValidation", () => {
  it("traduit « Field required » en obligation claire", () => {
    expect(traduireMessageValidation("Field required")).toBe("Ce champ est obligatoire.")
  })

  it("traduit les longueurs de texte avec leur seuil", () => {
    expect(traduireMessageValidation("String should have at least 3 characters")).toBe(
      "Ce champ doit contenir au moins 3 caractères.",
    )
    expect(traduireMessageValidation("String should have at most 1 character")).toBe(
      "Ce champ ne doit pas dépasser 1 caractères.",
    )
  })

  it("traduit les bornes numériques", () => {
    expect(traduireMessageValidation("Input should be greater than or equal to 0")).toBe(
      "La valeur doit être au moins 0.",
    )
    expect(traduireMessageValidation("Input should be less than 100")).toBe(
      "La valeur doit être inférieure à 100.",
    )
  })

  it("rend une phrase française du serveur sans la toucher", () => {
    expect(traduireMessageValidation("Le prénom est requis")).toBe("Le prénom est requis")
    expect(traduireMessageValidation("Date de naissance postérieure à aujourd'hui")).toBe(
      "Date de naissance postérieure à aujourd'hui",
    )
  })

  it("garde une phrase française sans accent qui ne contient aucun mot anglais", () => {
    expect(traduireMessageValidation("Matricule deja utilise")).toBe("Matricule deja utilise")
  })

  it("passe par le type quand un texte anglais est inconnu", () => {
    expect(traduireMessageValidation("Something odd is not valid", "int_parsing")).toBe(
      "Saisissez un nombre entier.",
    )
  })

  it("ignore les noms hérités de l'objet quand le texte ou le type est « constructor »", () => {
    expect(traduireMessageValidation("constructor")).toBe("constructor")
    expect(traduireMessageValidation("Something is not valid", "constructor")).toBe(MESSAGE_VALIDATION_GENERIQUE)
  })

  it("ne renvoie jamais d'anglais : formule générique en dernier recours", () => {
    const rendu = traduireMessageValidation("Something odd is not valid", "value_error")
    expect(rendu).toBe(MESSAGE_VALIDATION_GENERIQUE)
    expect(traduireMessageValidation(undefined)).toBe(MESSAGE_VALIDATION_GENERIQUE)
  })
})

describe("messageDeValidation", () => {
  it("lit le msg et le type d'une erreur FastAPI complète", () => {
    expect(
      messageDeValidation({
        type: "missing",
        loc: ["body", "reason"],
        msg: "Field required",
        input: {},
      }),
    ).toBe("Ce champ est obligatoire.")
  })

  it("accepte une entrée mal formée sans planter", () => {
    expect(messageDeValidation(null)).toBe(MESSAGE_VALIDATION_GENERIQUE)
    expect(messageDeValidation("Field required")).toBe(MESSAGE_VALIDATION_GENERIQUE)
  })
})
