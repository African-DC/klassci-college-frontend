import { estUnGroupe, filterAdminNavigation } from "@/lib/navigation/adminNav"
import type { Route } from "next"
import { pageKeywords } from "./keywords"
import { rankSpotlightItems } from "./matcher"

export interface SpotlightPage {
  label: string
  href: Route
  section: string
  group: string
  iconName: string
}

/** Toutes les pages du menu autorisées, dans l'ordre du menu ; avec une requête, classées par pertinence. */
export function spotlightPages(permissions: Iterable<string> | null | undefined, query: string): SpotlightPage[] {
  const pages = filterAdminNavigation(permissions).flatMap(section =>
    section.items.flatMap(item =>
      (estUnGroupe(item) ? item.children : [item]).map(link => ({
        label: link.label, href: link.href, section: section.title,
        group: estUnGroupe(item) ? item.label : "", iconName: link.iconName,
      })),
    ),
  )
  if (!query.trim()) return pages
  const indexed = pages.map(page => ({
    page,
    label: page.label,
    section: `${page.section} ${page.group}`,
    keywords: pageKeywords(page.href),
  }))
  return rankSpotlightItems(indexed, query).map(entry => entry.page)
}
