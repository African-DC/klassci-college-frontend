import type { Route } from "next"
import type { SearchResult } from "@/lib/contracts/search"
import { rankSpotlightItems } from "./matcher"

export interface SpotlightAction {
  id: string
  label: string
  description: string
  href: Route
}

type ActionDefinition = SpotlightAction & { allOf: readonly string[]; aliases: string }

// Destinations de la palette qui ne sont pas des pages du menu : un filtre du
// journal, un onglet des paramètres, une action de guichet. Chaque href reste
// une page existante ; les permissions restent celles de la page cible.
const ACTIONS: readonly ActionDefinition[] = [
  { id: "enroll", label: "Nouvelle inscription", description: "Ouvrir le formulaire d’inscription", href: "/admin/enrollments?action=create" as Route, allOf: ["enrollments:read", "enrollments:create"], aliases: "inscrire réinscrire réinscription élève ajouter élève inscription admission" },
  { id: "cash", label: "Ouvrir ma caisse", description: "Accéder au guichet et à ses opérations", href: "/admin/cash" as Route, allOf: ["cash-session:manage"], aliases: "encaisser encaissement versement recevoir paiement guichet caisse argent" },
  { id: "grades", label: "Accéder aux évaluations et saisies", description: "Choisir une classe et une évaluation", href: "/admin/grades", allOf: ["grades:read", "grades:write"], aliases: "saisir notes note évaluation dictée devoir moyenne" },
  { id: "grades-todo", label: "Notes à saisir", description: "Évaluations dont les notes restent à entrer", href: "/admin/grades?tab=todo" as Route, allOf: ["grades:read", "grades:write"], aliases: "notes à saisir à saisir évaluations à saisir saisir notes manquantes" },
  { id: "attendance", label: "Accéder au pointage", description: "Choisir une classe et un créneau", href: "/admin/attendance", allOf: ["attendance:read"], aliases: "appel absences absence présence pointage absent retard" },
  { id: "attendance-today", label: "Absences d’aujourd’hui", description: "Absences enregistrées aujourd’hui", href: "/admin/attendance?view=absences-today" as Route, allOf: ["attendance:read", "admin:students:read"], aliases: "absents aujourd’hui absence jour qui est absent" },
  { id: "reports", label: "Consulter les bulletins", description: "Ouvrir les bulletins scolaires", href: "/admin/reports", allOf: ["reports:read"], aliases: "bulletin bulletins relevé moyenne rang résultats notes" },
  { id: "payments", label: "Consulter le journal des versements", description: "Accéder aux versements autorisés", href: "/admin/payments", allOf: ["payments:read"], aliases: "paiement versements versement reçu reçus recu journal encaissements" },
  { id: "payments-today", label: "Journal : versements d’aujourd’hui", description: "Journal limité à la journée", href: "/admin/payments?perimetre=today" as Route, allOf: ["payments:read"], aliases: "versements du jour reçus du jour aujourd’hui caisse du jour" },
  { id: "payments-pending", label: "Journal : versements en attente", description: "Journal filtré sur les versements à valider", href: "/admin/payments?statut=pending" as Route, allOf: ["payments:read"], aliases: "en attente validation valider versement attente" },
  { id: "payments-refunded", label: "Journal : remboursements", description: "Journal filtré sur les versements remboursés", href: "/admin/payments?statut=refunded" as Route, allOf: ["payments:read"], aliases: "rembourser remboursé remboursement annulé annulation" },
  { id: "unpaid", label: "Qui n’a pas payé ?", description: "Soldes et impayés par catégorie", href: "/admin/payments/soldes?etat=impayes" as Route, allOf: ["payments:read"], aliases: "impayés impayé reste à payer relance relancer dette solde soldes qui n a pas payé" },
  { id: "funders", label: "Organismes financeurs", description: "Paramètres, onglet des organismes qui financent les élèves", href: "/admin/settings?tab=funding" as Route, allOf: ["funding:read", "admin:academic-years:read"], aliases: "mairie financeur financeurs organisme organismes bailleur partenaire prise en charge" },
  { id: "funding-policy", label: "Validation des prises en charge", description: "Paramètres, règles de validation des financements", href: "/admin/settings?tab=funding-policy" as Route, allOf: ["funding:policy:read", "admin:academic-years:read"], aliases: "prise en charge validation mairie financeur organisme" },
  { id: "account-password", label: "Changer mon mot de passe", description: "Mon profil, sécurité du compte", href: "/admin/profile" as Route, allOf: [], aliases: "mot de passe mdp compte sécurité identifiant" },
]

function allowed(permissions: readonly string[], required: readonly string[]) {
  return required.every(permission => permissions.includes(permission))
}

/** Actions autorisées, avec leurs mots-clés (sans recherche). */
export function allowedSpotlightActions(permissions: readonly string[] | undefined): Array<SpotlightAction & { keywords: string }> {
  if (!permissions) return []
  return ACTIONS.filter(action => allowed(permissions, action.allOf))
    .map(({ id, label, description, href, aliases }) => ({ id, label, description, href, keywords: aliases }))
}

export function spotlightActions(permissions: readonly string[] | undefined, query: string): SpotlightAction[] {
  const visible = allowedSpotlightActions(permissions)
  const ranked = query.trim()
    ? rankSpotlightItems(visible.map(action => ({ ...action, section: action.description })), query)
    : visible
  return ranked.map(({ id, label, description, href }) => ({ id, label, description, href }))
}

export function contextualActions(item: Pick<SearchResult, "type" | "id">, permissions: readonly string[]): SpotlightAction[] {
  if (!Number.isSafeInteger(item.id) || item.id <= 0) return []
  const id = item.id
  if (item.type === "student") {
    const actions: SpotlightAction[] = []
    if (allowed(permissions, ["admin:students:read", "enrollments:read", "enrollments:create"])) {
      actions.push({ id: "enroll-student", label: "Inscrire / réinscrire cet élève", description: "Élève présélectionné dans le formulaire existant", href: `/admin/enrollments?action=create&student_id=${id}` as Route })
    }
    // Navigation only: the existing document screen rechecks release and access.
    if (permissions.includes("admin:students:read") && ["documents:certificate", "documents:attendance", "documents:school-file-request"].some(permission => permissions.includes(permission))) {
      actions.push({ id: "student-documents", label: "Consulter les documents de cet élève", description: "Ouvrir les documents autorisés de la fiche", href: `/admin/students/${id}?tab=documents` as Route })
    }
    return actions
  }
  if (item.type === "class" && allowed(permissions, ["admin:classes:read", "attendance:read", "timetable:read"])) {
    return [{ id: "attendance-class", label: "Présences de cette classe", description: "Choisir la date et le créneau", href: `/admin/attendance?class_id=${id}` as Route }]
  }
  if (item.type === "enrollment" && allowed(permissions, ["enrollments:read", "payments:read"])) {
    return [{ id: "enrollment-payments", label: "Consulter les paiements", description: "Ouvrir l’onglet paiements de cette inscription", href: `/admin/enrollments/${id}?tab=paiements` as Route }]
  }
  return []
}
