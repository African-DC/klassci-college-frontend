"use client"

import { useMemo } from "react"
import { construireIndicateurs } from "@/components/admin/payments/payments-hero-kpis"
import { useClassChoice } from "@/lib/hooks/useClassChoice"
import { useCurrentAcademicYearId } from "@/lib/hooks/useCurrentAcademicYear"
import { useFeeCategories } from "@/lib/hooks/useFees"
import { useCashiers, useFinancialSummary, useInfinitePayments } from "@/lib/hooks/usePayments"
import { usePaymentFundingSummary } from "@/lib/hooks/usePaymentFundingSummary"
import { usePaymentFilters } from "@/lib/hooks/usePaymentFilters"
import { useScrollSentinel } from "@/lib/hooks/useScrollSentinel"
import { todayLocal } from "@/lib/payment-accounting-scope"
import {
  CLES_PERIODE,
  construirePuces,
  nombreFiltresFeuille,
  paramsJournal,
  type LibellesJournal,
} from "@/lib/payment-journal-url"

/**
 * Où en est le périmètre : sans lui, aucune liste n'a de sens à afficher.
 * `annee-inconnue` : l'année demandée par l'adresse n'existe pas, et rien ne
 * la remplace en silence.
 */
export type EtatPerimetre = "pret" | "chargement" | "sans-annee" | "annee-inconnue"

/**
 * Tout ce que le journal affiche, dérivé de l'adresse et des requêtes.
 *
 * La page n'a plus qu'à composer ; ce hook tient l'ordre des choses : l'année
 * d'abord, puis le périmètre, puis la liste et les totaux qui en dépendent.
 * Une requête n'est jamais lancée tant que son périmètre n'est pas complet.
 */
export function usePaymentsJournal() {
  const journal = usePaymentFilters()
  const { etat, filters, scope } = journal
  const allYears = scope !== "current_year"

  const { academicYearId, anneeInconnue, years, isLoading: loadingYears } = useCurrentAcademicYearId(
    journal.pickedYearId,
    { verifiee: true },
  )
  const selectedYear = years?.find((y) => y.id === academicYearId)
  const anneeHorsCourante = !!selectedYear && !selectedYear.is_current
  const scopeReady = allYears || academicYearId != null
  const anneeIntrouvable = !allYears && anneeInconnue
  const perimetre: EtatPerimetre = scopeReady
    ? "pret"
    : anneeIntrouvable
      ? "annee-inconnue"
      : loadingYears
        ? "chargement"
        : "sans-annee"

  const anneeFiltre = allYears ? undefined : academicYearId
  const scopedParams = useMemo(
    () => paramsJournal(etat, anneeFiltre, todayLocal()),
    [etat, anneeFiltre],
  )

  const liste = useInfinitePayments(scopedParams, scopeReady && allYears)
  const { data: rawSummary } = useFinancialSummary(anneeFiltre, scopedParams, scopeReady && allYears)
  const summary = scopeReady ? rawSummary : undefined
  const financement = usePaymentFundingSummary(anneeFiltre, scopedParams, scopeReady)
  const organismes = useMemo(() => financement.data?.organizations ?? [], [financement.data])

  const { data: feeCategories } = useFeeCategories()
  const { data: cashiers } = useCashiers()
  const { classes } = useClassChoice()

  const payments = useMemo(
    () => (scopeReady ? liste.data?.pages.flatMap((page) => page.items) ?? [] : []),
    [liste.data, scopeReady],
  )
  const total = scopeReady ? liste.data?.pages[0]?.total ?? 0 : 0
  const sentinelle = useScrollSentinel({
    actif: Boolean(liste.hasNextPage) && !liste.isFetchingNextPage,
    onApproche: () => void liste.fetchNextPage(),
  })

  // Les noms ne se relisent pas dans l'adresse : on les prend où le serveur les donne.
  const libelles = useMemo<LibellesJournal>(() => ({
    classe: classes.find((c) => c.id === filters.classId)?.name,
    financeur: organismes.find((o) => o.funding_organization_id === filters.fundingOrganization)?.name,
    categorie: feeCategories?.find((c) => c.id === filters.category)?.name,
    encaisseur: cashiers?.find((c) => c.id === filters.cashier)?.name,
    annee: selectedYear?.name,
  }), [classes, organismes, feeCategories, cashiers, filters, selectedYear])

  const puces = useMemo(
    () => construirePuces(etat, libelles, { anneeHorsCourante, anneeInconnue: anneeIntrouvable }),
    [etat, libelles, anneeHorsCourante, anneeIntrouvable],
  )
  // Le compte « Filtres (n) » inclut le périmètre et l'année : ce sont des réglages
  // de la feuille. Seuls les filtres restrictifs comptent pour les chiffres du bandeau.
  const restrictifs = puces.filter((p) => !CLES_PERIODE.includes(p.cle))

  const sousTitre = scope === "current_year" && selectedYear
    ? `Suivi des paiements et tableau de bord financier · Année ${selectedYear.name}`
    : "Suivi des paiements et tableau de bord financier"

  // Le serveur ne sert pas le recouvrement à qui ne lit que sa propre caisse : son absence est le signal.
  const cloisonne = summary?.total_expected === null
  const indicateurs = construireIndicateurs({ summary, cloisonne, allYears, filtre: restrictifs.length > 0 })

  return {
    journal,
    scope,
    accountingDate: etat.accountingDate,
    sousTitre,
    indicateurs,
    scopeReady,
    scopedParams,
    perimetre,
    years,
    academicYearId,
    selectedYear,
    allYears,
    liste,
    payments,
    /** Le compte que l'on annonce : `undefined` tant qu'il n'est pas sûr. */
    total: scopeReady && !liste.isLoading && !liste.isError ? total : undefined,
    sentinelle,
    summary,
    /** Le serveur ne renvoie que la caisse de la personne connectée. */
    cloisonne,
    financement,
    organismes,
    feeCategories,
    cashiers,
    puces,
    nombreFiltres: nombreFiltresFeuille(puces),
    /** Une restriction réduit la liste (hors périmètre et année). */
    filtre: restrictifs.length > 0,
  }
}
