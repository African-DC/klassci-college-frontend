/**
 * L'adresse du journal se lit et se rend sans surprise.
 *
 * Une adresse retouchée à la main ne doit jamais produire un écran qui ment
 * sur son périmètre, et chaque restriction en vigueur doit se voir sur une puce.
 */

import { describe, expect, it } from "vitest"
import {
  CLES_FILTRES,
  CLES_JOURNAL,
  CLES_PERIODE,
  LIBELLE_STATUT,
  STATUTS,
  construirePuces,
  lireEtatJournal,
  nombreFiltresFeuille,
  paramsJournal,
  type ValeursJournal,
} from "./payment-journal-url"

const VIDE: ValeursJournal = Object.fromEntries(CLES_JOURNAL.map((c) => [c, ""])) as ValeursJournal
const AUJOURDHUI = "2026-08-21"
const PAS_HORS_COURANTE = { anneeHorsCourante: false, anneeInconnue: false }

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

  it("applique la même garde aux catégories et aux encaisseurs", () => {
    const refus = lireEtatJournal(avec({ categorie: "0", encaisseur: "-2" }), AUJOURDHUI)
    expect(refus.filters.category).toBeUndefined()
    expect(refus.filters.cashier).toBeUndefined()
    const accepte = lireEtatJournal(avec({ categorie: "7", encaisseur: "55" }), AUJOURDHUI)
    expect(accepte.filters.category).toBe(7)
    expect(accepte.filters.cashier).toBe(55)
  })

  it("refuse les dates impossibles, pas seulement les dates mal formées", () => {
    const etat = lireEtatJournal(avec({ du: "2026-02-31", au: "2026-02-29" }), AUJOURDHUI)
    expect(etat.filters.dateFrom).toBe("")
    expect(etat.filters.dateTo).toBe("")
    expect(lireEtatJournal(avec({ du: "2026-02-28" }), AUJOURDHUI).filters.dateFrom).toBe("2026-02-28")
  })

  it("prend le jour réel quand la date de l'adresse est absente ou invalide", () => {
    expect(lireEtatJournal(VIDE, AUJOURDHUI).accountingDate).toBe(AUJOURDHUI)
    expect(lireEtatJournal(avec({ date: "2026-02-31" }), AUJOURDHUI).accountingDate).toBe(AUJOURDHUI)
    expect(lireEtatJournal(avec({ date: "2026-08-03" }), AUJOURDHUI).accountingDate).toBe("2026-08-03")
  })
})

describe("statuts : une seule liste", () => {
  it("lit chaque statut de la liste et refuse les autres", () => {
    for (const statut of STATUTS) {
      expect(lireEtatJournal(avec({ statut }), AUJOURDHUI).filters.status).toBe(statut)
    }
    expect(lireEtatJournal(avec({ statut: "inconnu" }), AUJOURDHUI).filters.status).toBeUndefined()
  })

  it("donne un libellé à chaque statut, dans le même ordre que la barre", () => {
    expect(STATUTS).toEqual(["pending", "completed", "failed", "refunded", "cancelled"])
    expect(STATUTS.map((s) => LIBELLE_STATUT[s])).toEqual(["En attente", "Validé", "Échoué", "Remboursé", "Annulé"])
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

  it("envoie la catégorie et l'encaisseur comme identifiants numériques", () => {
    const etat = lireEtatJournal(avec({ categorie: "7", encaisseur: "55" }), AUJOURDHUI)
    expect(paramsJournal(etat, 7, AUJOURDHUI)).toMatchObject({ fee_category_id: 7, received_by: 55 })
  })
})

describe("construirePuces", () => {
  it("ne montre aucune puce sans restriction", () => {
    const etat = lireEtatJournal(VIDE, AUJOURDHUI)
    expect(construirePuces(etat, {}, PAS_HORS_COURANTE)).toEqual([])
  })

  it("met l'année hors courante en tête, en alerte, avec le texte explicite", () => {
    const etat = lireEtatJournal(avec({ q: "Aminata", annee: "3" }), AUJOURDHUI)
    const puces = construirePuces(etat, { annee: "2024-2025" }, { anneeHorsCourante: true, anneeInconnue: false })
    expect(puces[0]).toEqual({
      cle: "annee",
      libelle: "Année 2024-2025, pas l'année en cours",
      alerte: true,
    })
    expect(puces.slice(1).some((p) => p.alerte)).toBe(false)
  })

  it("ne met pas d'avertissement d'année quand le périmètre n'est plus « année sélectionnée »", () => {
    const etat = lireEtatJournal(avec({ perimetre: "today", annee: "3" }), AUJOURDHUI)
    const puces = construirePuces(etat, { annee: "2024-2025" }, { anneeHorsCourante: true, anneeInconnue: false })
    expect(puces.map((p) => p.cle)).toEqual(["perimetre"])
  })

  it("signale une année inconnue, en tête, sans la nommer comme une année réelle", () => {
    const etat = lireEtatJournal(avec({ annee: "999", statut: "pending" }), AUJOURDHUI)
    const puces = construirePuces(etat, {}, { anneeHorsCourante: false, anneeInconnue: true })
    expect(puces[0]).toMatchObject({ cle: "annee", alerte: true })
    expect(puces[0].libelle).toBe("Année n° 999 introuvable, aucune liste affichée")
  })

  it("met le périmètre hors défaut en alerte, derrière l'année", () => {
    const etat = lireEtatJournal(avec({ perimetre: "today", annee: "3", methode: "cash" }), AUJOURDHUI)
    const puces = construirePuces(etat, { annee: "2024-2025" }, { anneeHorsCourante: true, anneeInconnue: false })
    expect(puces.map((p) => p.cle)).toEqual(["perimetre", "methode"])
    expect(puces[0].libelle).toContain("Aujourd'hui, toutes années")
    expect(puces[0].alerte).toBe(true)
  })

  it("nomme les filtres avec leurs libellés, et retombe sur le numéro sans libellé", () => {
    const etat = lireEtatJournal(avec({ classe: "4", eleve: "12", statut: "pending" }), AUJOURDHUI)
    const puces = construirePuces(etat, { classe: "6e A" }, PAS_HORS_COURANTE)
    expect(puces.find((p) => p.cle === "classe")?.libelle).toBe("Classe : 6e A")
    expect(puces.find((p) => p.cle === "eleve")?.libelle).toBe("Élève : n° 12")
    expect(puces.find((p) => p.cle === "statut")?.libelle).toBe("Statut : En attente")
  })

  it("ne compte pas la recherche ni le statut dans la feuille « Filtres »", () => {
    const etat = lireEtatJournal(avec({ q: "Aminata", statut: "completed", methode: "cash" }), AUJOURDHUI)
    const puces = construirePuces(etat, {}, PAS_HORS_COURANTE)
    expect(puces).toHaveLength(3)
    expect(nombreFiltresFeuille(puces)).toBe(1)
  })

  it("regroupe les deux dates en une seule puce de période", () => {
    const etat = lireEtatJournal(avec({ du: "2026-08-01", au: "2026-08-31" }), AUJOURDHUI)
    expect(construirePuces(etat, {}, PAS_HORS_COURANTE)).toEqual([
      { cle: "du", libelle: "Période du 01/08/2026 au 31/08/2026" },
    ])
  })
})

describe("clés de période", () => {
  it("ne remet à zéro avec les filtres ni le périmètre, ni le jour, ni l'année", () => {
    for (const cle of CLES_PERIODE) expect(CLES_FILTRES).not.toContain(cle)
    expect(CLES_FILTRES).toContain("q")
    expect(CLES_FILTRES).toContain("du")
    expect([...CLES_FILTRES, ...CLES_PERIODE].sort()).toEqual([...CLES_JOURNAL].sort())
  })
})
