"use client"

import { useCallback, useMemo } from "react"
import { useFiltresUrl } from "@/lib/hooks/useFiltresUrl"
import { todayLocal, type PaymentScope } from "@/lib/payment-accounting-scope"
import {
  CLES_FILTRES,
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
 * Périmètre, jour comptable et année passent par le même canal : ce sont des
 * filtres, pas un décor. Mais seuls leurs propres champs ou leur puce les
 * changent : aucune remise à zéro des filtres ne les touche.
 */
export function usePaymentFilters() {
  const { valeurs, set } = useFiltresUrl(CLES_JOURNAL)
  const v = valeurs as ValeursJournal

  const etat = useMemo(() => lireEtatJournal(v, todayLocal()), [v])

  const setPerimetre = useCallback(
    (perimetre: PaymentScope) => {
      // Une période en dates ne doit pas survivre à un passage à « toutes années ».
      const dates: Modifs = perimetre === "current_year" ? {} : { du: undefined, au: undefined }
      set({ perimetre: perimetre === "current_year" ? undefined : perimetre, ...dates })
    },
    [set],
  )

  const setFiltre = useCallback(
    <K extends keyof PaymentFilters>(
      cle: K,
      valeur: PaymentFilters[K],
      options: { historique?: boolean } = {},
    ) => {
      const texte = valeur === undefined || valeur === null || valeur === "" ? undefined : String(valeur)
      // L'élève appartient à sa classe : on le retire quand la classe change, pas quand on la confirme.
      const classeLue = cle === "classId" ? (texte === undefined ? undefined : Number(texte)) : undefined
      const changeClasse = cle === "classId" && classeLue !== etat.filters.classId
      const suite: Modifs = changeClasse ? { eleve: undefined } : {}
      set({ [CLE_FILTRE[cle]]: texte, ...suite } as Modifs, options)
    },
    [set, etat.filters.classId],
  )

  const setAnnee = useCallback(
    (anneeId: number | undefined) => set({ annee: anneeId ? String(anneeId) : undefined }),
    [set],
  )

  const setJourComptable = useCallback(
    (jour: string) => set({ date: jour }, { historique: false }),
    [set],
  )

  /**
   * Retire une seule puce, et ce qui ne tient pas sans elle. La puce de
   * périmètre ramène à l'année courante, dates comprises.
   */
  const retirer = useCallback(
    (cle: CleJournal) => {
      if (cle === "perimetre") {
        setPerimetre("current_year")
        return
      }
      const suite: Modifs = cle === "du" ? { au: undefined } : cle === "classe" ? { eleve: undefined } : {}
      set({ [cle]: undefined, ...suite })
    },
    [set, setPerimetre],
  )

  /**
   * Le seul sens de « réinitialiser » : tous les filtres (recherche, statut,
   * dates et versements) repartent à zéro. Le périmètre, le jour comptable et
   * l'année ne bougent jamais ici : ils se changent par leurs champs ou en
   * retirant leur puce. Le bouton de la liste vide et celui de la feuille
   * partagent ce sens ; la feuille n'a donc pas de variante.
   */
  const reset = useCallback(() => {
    set(Object.fromEntries(CLES_FILTRES.map((cle) => [cle, undefined])) as Modifs)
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
  }
}

export type PaymentJournal = ReturnType<typeof usePaymentFilters>
