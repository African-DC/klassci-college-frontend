import type { Route } from "next"
import { CalendarDays, ClipboardList, FileText, LayoutDashboard, UserCheck, UserRound, Users, Wallet, type LucideIcon } from "lucide-react"
import { matchesSearch } from "@/lib/utils/list-search"

export type FamilyRole = "parent" | "student"
type FamilyShortcut = { title: string; description: string; keywords: string; href: Route; icon: LucideIcon }

const catalog: Record<FamilyRole, readonly FamilyShortcut[]> = {
  parent: [
    { title: "Mon accueil", description: "Consulter mon espace parent", keywords: "tableau de bord", href: "/parent/dashboard", icon: LayoutDashboard },
    { title: "Mes enfants", description: "Choisir un enfant pour consulter son dossier", keywords: "enfant eleve notes bulletin frais paiement emploi du temps documents", href: "/parent/children", icon: Users },
    { title: "Mon profil", description: "Consulter mon compte", keywords: "compte profil", href: "/parent/profile", icon: UserRound },
  ],
  student: [
    { title: "Mon accueil", description: "Consulter mon espace élève", keywords: "tableau de bord", href: "/student/dashboard", icon: LayoutDashboard },
    { title: "Mon emploi du temps", description: "Consulter mes cours", keywords: "edt horaire cours calendrier", href: "/student/timetable", icon: CalendarDays },
    { title: "Mes notes", description: "Consulter mes résultats", keywords: "evaluation moyenne note devoir", href: "/student/grades", icon: ClipboardList },
    { title: "Mes frais", description: "Consulter mes frais scolaires", keywords: "paiement scolarite frais", href: "/student/fees", icon: Wallet },
    { title: "Mes bulletins", description: "Consulter mes bulletins disponibles", keywords: "bulletin document releve", href: "/student/bulletins", icon: FileText },
    { title: "Mes présences", description: "Consulter mon assiduité", keywords: "absence retard presence appel", href: "/student/attendance" as Route, icon: UserCheck },
    { title: "Mon profil", description: "Consulter mon compte", keywords: "profil compte", href: "/student/profile", icon: UserRound },
  ],
}

export function familySpotlightPages(role: FamilyRole, sessionRole: string | undefined, query: string): FamilyShortcut[] {
  if (sessionRole !== role) return []
  return catalog[role].filter(item => matchesSearch([item.title, item.description, item.keywords], query))
}
