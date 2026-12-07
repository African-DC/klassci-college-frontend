import type { PaymentListParams, PaymentMethod, PaymentStatus } from "@/lib/contracts/payment"
import { ALL_PAYMENT_METHODS } from "@/lib/payment-methods"
import { buildAccountingScope, isValidAccountingDate, type PaymentScope } from "@/lib/payment-accounting-scope"

/**
 * L'état du journal des versements, lu depuis l'adresse et rendu vers elle.
 *
 * Ce module ne parle ni à React ni au réseau : il traduit des chaînes d'URL en
 * filtres, puis en paramètres serveur. Les noms des paramètres d'URL sont en
 * français et courts, pour qu'un lien partagé se lise. Les paramètres envoyés
 * à l'API, eux, ne changent pas.
 */

export const PERIMETRES = ["current_year", "today", "date", "week", "all"] as const satisfies readonly PaymentScope[]

const STATUTS = ["pending", "completed", "failed", "refunded", "cancelled"] as const satisfies readonly PaymentStatus[]

export const CLES_JOURNAL = [
  "q", "statut", "methode", "financeur", "classe", "eleve", "categorie",
  "encaisseur", "du", "au", "perimetre", "date", "annee",
] as const

export type CleJournal = (typeof CLES_JOURNAL)[number]
export type ValeursJournal = Record<CleJournal, string>

/** Les filtres de versement, tels que l'écran les manipule. */
export interface PaymentFilters {
  search: string
  status?: PaymentStatus
  method?: PaymentMethod
  category?: string
  cashier?: string
  fundingOrganization?: number
  classId?: number
  studentId?: number
  dateFrom: string
  dateTo: string
}

export interface EtatJournal {
  filters: PaymentFilters
  scope: PaymentScope
  /** `undefined` tant qu'aucune année n'a été choisie : l'écran suit l'année courante. */
  pickedYearId?: number
  /** Jour comptable du périmètre « date » ou « semaine ». */
  accountingDate: string
}

function entierPositif(valeur: string): number | undefined {
  const nombre = Number(valeur)
  return valeur !== "" && Number.isInteger(nombre) && nombre > 0 ? nombre : undefined
}

function dateOuVide(valeur: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(valeur) ? valeur : ""
}

function choisir<T extends string>(liste: readonly T[], valeur: string): T | undefined {
  return (liste as readonly string[]).includes(valeur) ? (valeur as T) : undefined
}

/**
 * Lit l'adresse. Une valeur inconnue retombe sur le défaut : une adresse
 * bricolée à la main ne doit jamais produire un écran qui ment sur son
 * périmètre.
 */
export function lireEtatJournal(valeurs: ValeursJournal, aujourdhui: string): EtatJournal {
  const scope = choisir(PERIMETRES, valeurs.perimetre) ?? "current_year"
  return {
    filters: {
      search: valeurs.q,
      status: choisir(STATUTS, valeurs.statut),
      method: choisir(ALL_PAYMENT_METHODS, valeurs.methode),
      category: valeurs.categorie || undefined,
      cashier: valeurs.encaisseur || undefined,
      fundingOrganization: entierPositif(valeurs.financeur),
      classId: entierPositif(valeurs.classe),
      studentId: entierPositif(valeurs.eleve),
      dateFrom: dateOuVide(valeurs.du),
      dateTo: dateOuVide(valeurs.au),
    },
    scope,
    pickedYearId: entierPositif(valeurs.annee),
    accountingDate: isValidAccountingDate(valeurs.date) ? valeurs.date : aujourdhui,
  }
}

/** Les paramètres de la liste et des totaux, pour les filtres seuls. */
export function paramsFiltres(filters: PaymentFilters): PaymentListParams {
  return {
    ...(filters.status && { status: filters.status }),
    ...(filters.method && { method: filters.method }),
    ...(filters.search && { search: filters.search }),
    ...(filters.category && { fee_category_id: Number(filters.category) }),
    ...(filters.cashier && { received_by: Number(filters.cashier) }),
    ...(filters.fundingOrganization && { funding_organization_id: filters.fundingOrganization }),
    ...(filters.classId && { class_id: filters.classId }),
    ...(filters.studentId && { student_id: filters.studentId }),
    ...(filters.dateFrom && { date_from: `${filters.dateFrom}T00:00:00` }),
    ...(filters.dateTo && { date_to: `${filters.dateTo}T23:59:59` }),
  }
}

/**
 * Les paramètres envoyés au serveur pour un état complet : filtres, puis
 * périmètre. Le périmètre « année » garde la période du formulaire ; les
 * autres périmètres portent leur propre intervalle de dates.
 */
export function paramsJournal(
  etat: EtatJournal,
  academicYearId: number | undefined,
  aujourdhui: string,
): PaymentListParams {
  const { filters, scope, accountingDate } = etat
  // « Aujourd'hui » ignore le jour saisi : il prend le jour réel de la caisse.
  const jour = scope === "today" ? aujourdhui : accountingDate
  return {
    ...paramsFiltres(filters),
    ...(scope !== "current_year" ? { date_from: undefined, date_to: undefined } : {}),
    ...buildAccountingScope(scope, academicYearId, jour),
  }
}

export interface PuceJournal {
  cle: CleJournal
  libelle: string
}

/** Les noms qu'on ne peut pas relire de l'adresse seule : classe, élève, etc. */
export interface LibellesJournal {
  classe?: string
  eleve?: string
  financeur?: string
  categorie?: string
  encaisseur?: string
  annee?: string
}

/** Le libellé de chaque périmètre, pour le sélecteur comme pour la puce. */
export const LIBELLE_PERIMETRE: Record<PaymentScope, string> = {
  current_year: "Année sélectionnée",
  today: "Aujourd'hui, toutes années",
  date: "Date précise, toutes années",
  week: "Semaine, toutes années",
  all: "Tous les paiements",
}

/** Une date ISO `2026-08-03` s'écrit `03/08/2026` dans l'écran. */
function dateFr(iso: string): string {
  const [annee, mois, jour] = iso.split("-")
  return `${jour}/${mois}/${annee}`
}

/**
 * Les puces qui disent, sur l'écran, ce qui restreint la liste. Une puce absente
 * signifie « pas de restriction » : c'est pourquoi les totaux restent fiables
 * même quand la barre de filtres est repliée.
 */
export function construirePuces(
  etat: EtatJournal,
  libelles: LibellesJournal,
  anneeHorsCourante: boolean,
): PuceJournal[] {
  const f = etat.filters
  const puces: PuceJournal[] = []
  if (f.search) puces.push({ cle: "q", libelle: `Recherche : « ${f.search} »` })
  if (f.status) puces.push({ cle: "statut", libelle: `Statut : ${LIBELLE_STATUT[f.status]}` })
  if (etat.scope !== "current_year") {
    const detail = etat.scope === "date" || etat.scope === "week" ? ` · ${dateFr(etat.accountingDate)}` : ""
    puces.push({ cle: "perimetre", libelle: `Périmètre : ${LIBELLE_PERIMETRE[etat.scope]}${detail}` })
  }
  if (anneeHorsCourante) {
    puces.push({ cle: "annee", libelle: `Année ${libelles.annee ?? "choisie"} · pas l'année en cours` })
  }
  if (f.dateFrom || f.dateTo) {
    const de = f.dateFrom ? `du ${dateFr(f.dateFrom)}` : "depuis le début"
    const a = f.dateTo ? `au ${dateFr(f.dateTo)}` : "jusqu'à aujourd'hui"
    puces.push({ cle: "du", libelle: `Période ${de} ${a}` })
  }
  if (f.method) puces.push({ cle: "methode", libelle: `Méthode : ${f.method}` })
  if (f.fundingOrganization) puces.push({ cle: "financeur", libelle: `Financeur : ${libelles.financeur ?? `n° ${f.fundingOrganization}`}` })
  if (f.classId) puces.push({ cle: "classe", libelle: `Classe : ${libelles.classe ?? `n° ${f.classId}`}` })
  if (f.studentId) puces.push({ cle: "eleve", libelle: `Élève : ${libelles.eleve ?? `n° ${f.studentId}`}` })
  if (f.category) puces.push({ cle: "categorie", libelle: `Catégorie : ${libelles.categorie ?? `n° ${f.category}`}` })
  if (f.cashier) puces.push({ cle: "encaisseur", libelle: `Encaissé par : ${libelles.encaisseur ?? `n° ${f.cashier}`}` })
  return puces
}

/** Les puces qui relèvent de la feuille « Filtres » : tout sauf la recherche et le statut. */
export function nombreFiltresFeuille(puces: PuceJournal[]): number {
  return puces.filter((p) => p.cle !== "q" && p.cle !== "statut").length
}

const LIBELLE_STATUT: Record<PaymentStatus, string> = {
  pending: "En attente",
  completed: "Validé",
  failed: "Échoué",
  refunded: "Remboursé",
  cancelled: "Annulé",
}
