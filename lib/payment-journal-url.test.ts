/**
 * L'adresse du journal se lit et se rend sans surprise.
 *
 * Une adresse retouchée à la main ne doit jamais produire un écran qui ment
 * sur son périmètre, et chaque restriction en vigueur doit se voir sur une puce.
 */

import { describe, expect, it } from "vitest"
import {
  CLES_JOURNAL,
  construirePuces,
  lireEtatJournal,
  nombreFiltresFeuille,
  paramsJournal,
  type ValeursJournal,
} from "./payment-journal-url"

const VIDE: ValeursJournal = Object.fromEntries(CLES_JOURNAL.map((c) => [c, ""])) as ValeursJournal
const AUJOURDHUI = "2026-08-21"

function avec(partiel: Partial<ValeursJournal>): ValeursJournal {
  return { ...VIDE, ...partiel }
}

describe("lireEtatJournal", () => {
  it("retombe sur le défaut pour une valeur inconnue", () => {
    const etat = lireEtatJournal(avec({ perimetre: "n'importe quoi", statut: "payé", methode: "troc" }), AUJOURDHUI)
    expect(etat.scope).toBe("current_year")
    expect(etat.filters.status).toBeUndefined()
    expect(etat.filters.method).toBeUndefined()
  })

  it("refuse un identifiant qui n'est pas un entier positif", () => {
    const etat = lireEtatJournal(avec({ classe: "-3", eleve: "1.5", financeur: "abc" }), AUJOURDHUI)
    expect(etat.filters.classId).toBeUndefined()
    expect(etat.filters.studentId).toBeUndefined()
    expect(etat.filters.fundingOrganization).toBeUndefined()
  })

  it("prend le jour réel quand la date de l'adresse est absente ou invalide", () => {
    expect(lireEtatJournal(VIDE, AUJOURDHUI).accountingDate).toBe(AUJOURDHUI)
    expect(lireEtatJournal(avec({ date: "2026-02-31" }), AUJOURDHUI).accountingDate).toBe(AUJOURDHUI)
    expect(lireEtatJournal(avec({ date: "2026-08-03" }), AUJOURDHUI).accountingDate).toBe("2026-08-03")
  })
})

describe("paramsJournal", () => {
  it("borne le périmètre « semaine » du lundi au dimanche", () => {
    // 2026-08-19 est un mercredi : la semaine va du lundi 17 au dimanche 23.
    const etat = lireEtatJournal(avec({ perimetre: "week", date: "2026-08-19" }), AUJOURDHUI)
    expect(paramsJournal(etat, 7, AUJOURDHUI)).toMatchObject({
      date_from: "2026-08-17T00:00:00",
      date_to: "2026-08-23T23:59:59.999999",
    })
  })

  it("prend le jour réel pour « aujourd'hui », quel que soit le jour saisi", () => {
    const etat = lireEtatJournal(avec({ perimetre: "today", date: "2026-01-02" }), AUJOURDHUI)
    expect(paramsJournal(etat, 7, AUJOURDHUI)).toMatchObject({
      date_from: "2026-08-21T00:00:00",
    })
  })

  it("garde l'année et le cloisonnement sur le périmètre de l'année", () => {
    const etat = lireEtatJournal(avec({ annee: "7" }), AUJOURDHUI)
    expect(paramsJournal(etat, 7, AUJOURDHUI)).toEqual({ academic_year_id: 7, linked_year_only: true })
  })

  it("n'envoie aucune année sur « toutes les années »", () => {
    const etat = lireEtatJournal(avec({ perimetre: "all" }), AUJOURDHUI)
    expect(paramsJournal(etat, 7, AUJOURDHUI)).toEqual({})
  })
})

describe("construirePuces", () => {
  it("ne montre aucune puce sans restriction", () => {
    const etat = lireEtatJournal(VIDE, AUJOURDHUI)
    expect(construirePuces(etat, {}, false)).toEqual([])
  })

  it("dit le périmètre et l'année hors courante, avec une puce chacun", () => {
    const etat = lireEtatJournal(avec({ perimetre: "today", annee: "3" }), AUJOURDHUI)
    const puces = construirePuces(etat, { annee: "2025-2026" }, true)
    expect(puces.map((p) => p.cle)).toEqual(["perimetre", "annee"])
    expect(puces[0].libelle).toContain("Aujourd'hui, toutes années")
    expect(puces[1].libelle).toBe("Année 2025-2026 · pas l'année en cours")
  })

  it("nomme les filtres avec leurs libellés, et retombe sur le numéro sans libellé", () => {
    const etat = lireEtatJournal(avec({ classe: "4", eleve: "12", statut: "pending" }), AUJOURDHUI)
    const puces = construirePuces(etat, { classe: "6e A" }, false)
    expect(puces.find((p) => p.cle === "classe")?.libelle).toBe("Classe : 6e A")
    expect(puces.find((p) => p.cle === "eleve")?.libelle).toBe("Élève : n° 12")
    expect(puces.find((p) => p.cle === "statut")?.libelle).toBe("Statut : En attente")
  })

  it("ne compte pas la recherche ni le statut dans la feuille « Filtres »", () => {
    const etat = lireEtatJournal(avec({ q: "Aminata", statut: "completed", methode: "cash" }), AUJOURDHUI)
    const puces = construirePuces(etat, {}, false)
    expect(puces).toHaveLength(3)
    expect(nombreFiltresFeuille(puces)).toBe(1)
  })

  it("regroupe les deux dates en une seule puce de période", () => {
    const etat = lireEtatJournal(avec({ du: "2026-08-01", au: "2026-08-31" }), AUJOURDHUI)
    expect(construirePuces(etat, {}, false)).toEqual([
      { cle: "du", libelle: "Période du 01/08/2026 au 31/08/2026" },
    ])
  })
})
