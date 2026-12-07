import type { Route } from "next"
import { CalendarDays, ClipboardList, Gauge, LayoutDashboard, UserCheck, type LucideIcon } from "lucide-react"
import { matchesSearch, normalizeText } from "@/lib/utils/list-search"

interface TeacherShortcut {
  label: string
  title: string
  description: string
  keywords: string
  href: Route
  icon: LucideIcon
}

// Same destinations as the established teacher navigation, not admin routes.
export const teacherNavigation: readonly TeacherShortcut[] = [
  { label: "Accueil", title: "Mon accueil", description: "Retrouver mes cours et mes tâches", keywords: "tableau de bord dashboard", href: "/teacher/dashboard", icon: LayoutDashboard },
  { label: "Mon EDT", title: "Mon emploi du temps", description: "Consulter mes cours", keywords: "edt horaire calendrier semaine", href: "/teacher/timetable", icon: CalendarDays },
  { label: "Notes", title: "Saisir mes notes", description: "Ouvrir mes évaluations", keywords: "notes a saisir evaluation devoir dictee", href: "/teacher/grades", icon: ClipboardList },
  { label: "Appel", title: "Faire l’appel", description: "Enregistrer les présences de mes classes", keywords: "absence absent presence retard pointage appel", href: "/teacher/attendance", icon: UserCheck },
  { label: "Ma perf", title: "Mes performances", description: "Consulter mon suivi pédagogique", keywords: "performance statistiques bilan", href: "/teacher/performance", icon: Gauge },
]

export function teacherSpotlightPages(query: string, authorized: boolean): TeacherShortcut[] {
  if (!authorized) return []
  const q = normalizeText(query)
  const score = (item: TeacherShortcut) => {
    const title = normalizeText(item.title)
    const label = normalizeText(item.label)
    return title === q || label === q ? 3 : title.startsWith(q) || label.startsWith(q) ? 2 : 1
  }
  return teacherNavigation.filter(item =>
    matchesSearch([item.label, item.title, item.description, item.keywords], q),
  ).sort((a, b) => q ? score(b) - score(a) : 0)
}
