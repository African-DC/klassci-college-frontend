import type { FundingSummaryRow } from "@/lib/contracts/payment-funding-summary"

/** Au-delà de ce nombre d'organismes, la feuille propose une recherche. */
export const SEUIL_RECHERCHE_ORGANISMES = 8

/**
 * Les organismes où il reste de l'argent à encaisser d'abord, puis par nom.
 * Le montant en attente est ce qui demande une action du secrétariat : il ne
 * doit pas se cacher au milieu d'une liste de vingt noms.
 */
export function trierOrganismes(lignes: FundingSummaryRow[]): FundingSummaryRow[] {
  return [...lignes].sort(
    (a, b) => b.total_pending - a.total_pending || a.name.localeCompare(b.name, "fr"),
  )
}

/** Minuscules et sans accents : « Éducation » trouve « education ». */
export function normaliserRecherche(texte: string): string {
  return texte.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim()
}

export function filtrerOrganismes(lignes: FundingSummaryRow[], requete: string): FundingSummaryRow[] {
  const cherche = normaliserRecherche(requete)
  if (!cherche) return lignes
  return lignes.filter((ligne) =>
    normaliserRecherche(`${ligne.name} ${ligne.category_name ?? ""}`).includes(cherche),
  )
}
