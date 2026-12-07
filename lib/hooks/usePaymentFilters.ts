"use client"

import { useCallback, useMemo } from "react"
import { useFiltresUrl } from "@/lib/hooks/useFiltresUrl"
import { todayLocal, type PaymentScope } from "@/lib/payment-accounting-scope"
import {
  CLES_JOURNAL,
  lireEtatJournal,
  paramsFiltres,
  type CleJournal,
  type PaymentFilters,
  type ValeursJournal,
} from "@/lib/payment-journal-url"

export type { PaymentFilters } from "@/lib/payment-journal-url"

/** La clé d'adresse de chaque filtre de versement. */
const CLE_FILTRE: Record<keyof PaymentFilters, CleJournal> = {
  search: "q",
  status: "statut",
  method: "methode",
  fundingOrganization: "financeur",
  classId: "classe",
  studentId: "eleve",
  category: "categorie",
  cashier: "encaisseur",
  dateFrom: "du",
  dateTo: "au",
}

type Modifs = Partial<Record<CleJournal, string | undefined>>

/**
 * Les filtres du journal, portés par l'adresse.
 *
 * Reload, retour arrière et lien partagé gardent le même écran : c'est pour
 * cela que l'état ne vit plus en mémoire. Les choix discrets (un statut, un
 * financeur) entrent dans l'historique ; la recherche et les dates saisies
 * au clavier le remplacent, pour que le bouton retour ne défasse pas une frappe
 * à la fois.
 *
 * Périmètre et année passent par le même canal : ce sont des filtres, pas un
 * décor. Un écran qui reste sur l'année précédente sans le dire fausse ses totaux.
 */
export function usePaymentFilters() {
  const { valeurs, set } = useFiltresUrl(CLES_JOURNAL)
  const v = valeurs as ValeursJournal

  const etat = useMemo(() => lireEtatJournal(v, todayLocal()), [v])

  const setFiltre = useCallback(
    <K extends keyof PaymentFilters>(
      cle: K,
      valeur: PaymentFilters[K],
      options: { historique?: boolean } = {},
    ) => {
      const texte = valeur === undefined || valeur === null || valeur === "" ? undefined : String(valeur)
      // Changer de classe rend l'élève choisi possiblement absent : on le retire.
      const suite: Modifs = cle === "classId" ? { eleve: undefined } : {}
      set({ [CLE_FILTRE[cle]]: texte, ...suite } as Modifs, options)
    },
    [set],
  )

  const setPerimetre = useCallback(
    (perimetre: PaymentScope) => {
      // Une période en dates ne doit pas survivre à un passage à « toutes années ».
      const dates: Modifs = perimetre === "current_year" ? {} : { du: undefined, au: undefined }
      set({ perimetre: perimetre === "current_year" ? undefined : perimetre, ...dates })
    },
    [set],
  )

  const setAnnee = useCallback(
    (anneeId: number | undefined) => set({ annee: anneeId ? String(anneeId) : undefined }),
    [set],
  )

  const setJourComptable = useCallback(
    (jour: string) => set({ date: jour }, { historique: false }),
    [set],
  )

  /** Retire une seule puce, et ce qui ne tient pas sans elle. */
  const retirer = useCallback(
    (cle: CleJournal) => {
      const suite: Modifs = cle === "du" ? { au: undefined } : cle === "classe" ? { eleve: undefined } : {}
      set({ [cle]: undefined, ...suite })
    },
    [set],
  )

  /** Tout effacer : recherche et statut compris. */
  const reset = useCallback(() => {
    set(Object.fromEntries(CLES_JOURNAL.map((cle) => [cle, undefined])) as Modifs)
  }, [set])

  /** La feuille « Filtres » seule : la recherche et le statut, visibles dans la barre, restent. */
  const resetFeuille = useCallback(() => {
    const feuille = CLES_JOURNAL.filter((cle) => cle !== "q" && cle !== "statut")
    set(Object.fromEntries(feuille.map((cle) => [cle, undefined])) as Modifs)
  }, [set])

  return {
    etat,
    filters: etat.filters,
    scope: etat.scope as PaymentScope,
    pickedYearId: etat.pickedYearId,
    accountingDate: etat.accountingDate,
    valeurs: v,
    params: paramsFiltres(etat.filters),
    setFiltre,
    setPerimetre,
    setAnnee,
    setJourComptable,
    retirer,
    reset,
    resetFeuille,
  }
}

export type PaymentJournal = ReturnType<typeof usePaymentFilters>
