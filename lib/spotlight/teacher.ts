import type { Route } from "next"
import { matchesSearch, normalizeText } from "@/lib/utils/list-search"

export type TeacherShortcut = {
  label: string
  href: Route
  description: string
  keywords: string
}

// Fixed existing portal routes only. Never turn user input into a path.
const SHORTCUTS: readonly TeacherShortcut[] = [
  { label: "Saisir mes notes", href: "/teacher/grades", description: "Mes évaluations et feuilles de notes", keywords: "note devoir composition correction évaluation bulletin moyenne" },
  { label: "Faire l’appel", href: "/teacher/attendance", description: "Présences et absences de mes élèves", keywords: "appel présence absence retard assiduité pointage" },
  { label: "Mon emploi du temps", href: "/teacher/timetable", description: "Mes cours et créneaux", keywords: "edt planning horaire cours séance" },
  { label: "Mes classes", href: "/teacher/classes", description: "Mes classes et matières", keywords: "classe matière enseignement élèves affectation" },
  { label: "Mes disponibilités", href: "/teacher/availabilities", description: "Gérer mes créneaux disponibles", keywords: "horaire disponibilité créneau" },
  { label: "Mes performances", href: "/teacher/performance", description: "Mon suivi pédagogique", keywords: "statistiques performance indicateur" },
  { label: "Mon profil", href: "/teacher/profile", description: "Mes informations personnelles", keywords: "profil compte paramètres" },
  { label: "Tableau de bord", href: "/teacher/dashboard", description: "Retour à mon accueil", keywords: "accueil dashboard" },
]

export function teacherShortcuts(role: string | undefined, query: string): TeacherShortcut[] {
  if (role !== "teacher") return []
  const q = normalizeText(query).replace(/['’]/g, " ")
  if (!q.trim()) return [...SHORTCUTS]
  const score = (item: TeacherShortcut) => {
    const label = normalizeText(item.label)
    return label === q ? 3 : label.startsWith(q) ? 2 : label.includes(q) ? 1 : 0
  }
  return SHORTCUTS.filter(item => matchesSearch(
    [item.label.replace(/['’]/g, " "), item.description, item.keywords], q,
  )).sort((a, b) => score(b) - score(a))
}
