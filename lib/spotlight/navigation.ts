import { estUnGroupe, filterAdminNavigation } from "@/lib/navigation/adminNav"
import { matchesSearch, normalizeText } from "@/lib/utils/list-search"
import type { Route } from "next"

export interface SpotlightPage {
  label: string
  href: Route
  section: string
  group: string
  iconName: string
}

export function spotlightPages(permissions: Iterable<string> | null | undefined, query: string): SpotlightPage[] {
  const pages = filterAdminNavigation(permissions).flatMap(section =>
    section.items.flatMap(item =>
      (estUnGroupe(item) ? item.children : [item]).map(link => ({
        label: link.label, href: link.href, section: section.title,
        group: estUnGroupe(item) ? item.label : "", iconName: link.iconName,
      })),
    ),
  )
  const q = normalizeText(query)
  if (!q) return pages
  const score = (page: SpotlightPage) => {
    const label = normalizeText(page.label)
    return label === q ? 3 : label.startsWith(q) ? 2 : label.includes(q) ? 1 : 0
  }
  return pages.filter(page => matchesSearch([page.label, page.section, page.group], q))
    .sort((a, b) => score(b) - score(a))
}
