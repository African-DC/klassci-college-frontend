/**
 * Mots-clés de la palette, par destination (chemin sans paramètres).
 * Langue de l'école et de la caisse : une secrétaire cherche « impayés »,
 * « reçu », « mairie » ou « corbeille », pas le nom de la page.
 * Ajouter ici une page du menu ; les permissions restent celles du menu.
 */
export const PAGE_KEYWORDS: Readonly<Record<string, string>> = {
  "/admin/dashboard": "accueil tableau de bord synthese resume",
  "/admin/enrollments": "inscription inscrire reinscription reinscrire nouvelle inscription admission eleve ajouter eleve",
  "/admin/enrollments/saisie-classe": "saisie classe lot groupe inscriptions",
  "/admin/enrollments/renseignements": "fiche renseignements niveau anterieur lv2 art qualite",
  "/admin/promotions": "promotion passage classe superieure fin annee",
  "/admin/students": "eleve eleves ajouter eleve creer eleve inscrire matricule photo fiche dossier supprimer",
  "/admin/parents": "parent parents tuteur contact telephone famille",
  "/admin/teachers": "enseignant enseignants professeur prof",
  "/admin/staff": "personnel secretaire secretariat comptable directeur",
  "/admin/academic-years": "annee scolaire rentree trimestre",
  "/admin/levels": "niveau niveaux serie series 6e 3e seconde",
  "/admin/classes": "classe classes 6eme 6e 6 a salle effectif",
  "/admin/rooms": "salle salles labo laboratoire",
  "/admin/subjects": "matiere matieres cours coefficient",
  "/admin/fees": "frais scolarite tarif tarifs montant categorie variante option",
  "/admin/cash": "encaisser encaissement versement recevoir argent guichet ma caisse ouvrir caisse session recu point de caisse cloture cloturer",
  "/admin/cash-point": "point de caisse point journalier cloture cloturer fermeture journee caisse",
  "/admin/installments": "tranche tranches echeance echeancier en plusieurs fois retard impaye impayes",
  "/admin/payments": "versement versements paiement paiements recu recus encaisser encaissement journal historique rembourser",
  "/admin/payments/soldes": "impayes impaye qui n a pas paye reste a payer relance relancer solde soldes dette retard categorie",
  "/admin/timetable": "edt emploi du temps planning horaire cours calendrier classe",
  "/admin/grades": "notes note saisir saisie evaluation evaluations devoir dictee composition",
  "/admin/attendance": "absence absences absent absents appel presence presences pointage retard",
  "/admin/summons": "convocation convocations convoquer parents rendez vous",
  "/admin/retakes": "reprise autorisation autorisations rattrapage zero",
  "/admin/reports": "bulletin bulletins moyenne moyennes releve rang appreciation fin trimestre",
  "/admin/performance": "performance bilan statistiques stats",
  "/admin/leave": "conge conges absence personnel",
  "/admin/notifications": "notification alerte alertes message",
  "/admin/support": "assistance aide support probleme incident",
  "/admin/roles": "role roles permission permissions droits acces",
  "/admin/audit": "audit journal historique tracabilite trace",
  "/admin/archive": "corbeille supprimer supprime restaurer purger archive eleve eleves",
  "/admin/settings": "parametres reglages configuration etablissement organisme financeur financeurs mairie prise en charge",
  "/admin/profile": "mot de passe mdp compte profil securite identifiant",
}

/** Mots-clés d'une destination du menu, ou chaîne vide. */
export function pageKeywords(href: string): string {
  const path = href.split("?")[0] ?? href
  return PAGE_KEYWORDS[path] ?? ""
}
