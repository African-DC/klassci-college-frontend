import type { Route } from "next"
import { allowedSpotlightActions, type SpotlightAction } from "./actions"
import { pageKeywords } from "./keywords"
import { MATCH_TIER, rankSpotlightScored, spotlightQueryTokens } from "./matcher"
import { spotlightPages, type SpotlightPage } from "./navigation"

export type Destination =
  | { kind: "page"; page: SpotlightPage }
  | { kind: "action"; action: SpotlightAction }

export interface RankedDestination {
  destination: Destination
  score: number
}

/**
 * Pages et actions autorisées, classées par pertinence pour la requête.
 * Une requête vide ne classe rien : la palette garde ses groupes d'accueil.
 */
export function rankDestinations(permissions: readonly string[] | undefined, query: string): RankedDestination[] {
  const entries = [
    ...spotlightPages(permissions, "").map(page => ({
      destination: { kind: "page", page } as Destination,
      label: page.label,
      section: `${page.section} ${page.group}`,
      keywords: pageKeywords(page.href),
    })),
    ...allowedSpotlightActions(permissions).map(action => ({
      destination: { kind: "action", action } as Destination,
      label: action.label,
      section: action.description,
      keywords: action.keywords,
    })),
  ]
  // Une même adresse ne figure qu'une fois : on garde la meilleure entrée, à score égal l'action (libellé plus précis).
  const ranked = rankSpotlightScored(entries, query)
  const hrefOf = (destination: Destination) => (destination.kind === "page" ? destination.page.href : destination.action.href)
  const bestByHref = new Map<string, number>()
  ranked.forEach((entry, index) => {
    const href = hrefOf(entry.item.destination)
    const current = bestByHref.get(href)
    if (current === undefined) { bestByHref.set(href, index); return }
    const incumbent = ranked[current]
    if (entry.score > incumbent.score || (entry.score === incumbent.score && entry.item.destination.kind === "action" && incumbent.item.destination.kind === "page")) {
      bestByHref.set(href, index)
    }
  })
  return ranked
    .filter((_, index) => bestByHref.get(hrefOf(ranked[index].item.destination)) === index)
    .map(({ item, score }) => ({ destination: item.destination, score }))
}

export interface RecordSearchOffer {
  id: "students" | "payments"
  label: string
  href: Route
}

/**
 * Quand la recherche des dossiers est désactivée, un nom tapé ne peut pas être
 * cherché ici. On propose d'ouvrir la liste qui sait le chercher, avec ce texte
 * comme recherche. N'apparaît que si aucune page ni action ne correspond.
 */
export function recordSearchOffers(
  permissions: readonly string[] | undefined,
  query: string,
  localScores: readonly number[],
): RecordSearchOffer[] {
  const term = query.trim().replace(/\s+/g, " ")
  if (!permissions || term.length < 3 || term.length > 100) return []
  if (!/\p{L}{2}/u.test(term) || spotlightQueryTokens(term).length === 0) return []
  if (localScores.some(score => score >= MATCH_TIER.keyword)) return []
  const encoded = encodeURIComponent(term)
  const offers: RecordSearchOffer[] = []
  if (permissions.includes("admin:students:read")) {
    offers.push({ id: "students", label: `Chercher « ${term} » dans Élèves`, href: `/admin/students?q=${encoded}` as Route })
  }
  if (permissions.includes("payments:read")) {
    offers.push({ id: "payments", label: `Chercher « ${term} » dans les versements`, href: `/admin/payments?q=${encoded}` as Route })
  }
  return offers
}
