import { useAcademicYears } from "./useAcademicYears"

interface AnneeConnue {
  id: number
  is_current: boolean
}

/**
 * L'année à servir pour un choix donné, ou `undefined` si on ne peut pas la
 * garantir.
 *
 * Sans choix, c'est l'année que l'établissement a marquée comme courante, ou
 * la première si rien ne l'est. Avec un choix, il n'est servi que s'il figure
 * dans la liste : une année absente n'est jamais interrogée, et n'est jamais
 * remplacée en silence par une autre. Tant que la liste n'est pas connue, un
 * choix non vérifié ne sert rien non plus.
 */
export function resoudreAnnee(
  override: number | undefined,
  years: AnneeConnue[] | undefined,
): number | undefined {
  if (override != null) {
    return years?.some((y) => y.id === override) ? override : undefined
  }
  return years?.find((y) => y.is_current)?.id ?? years?.[0]?.id
}

/**
 * L'annee sur laquelle un ecran doit s'ouvrir.
 *
 * L'annee courante est celle que l'etablissement a marquee comme telle, pas la
 * premiere de la liste. Les deux different des qu'une annee suivante est creee
 * pour preparer les inscriptions : l'ecran s'ouvrait alors sur une annee sans
 * donnees, sous un en-tete qui en annoncait une autre, et on croyait l'ecran
 * casse. Le repli sur la premiere ne sert qu'a un etablissement qui n'a rien
 * marque du tout.
 *
 * `override` est le choix explicite de l'utilisateur. Par défaut il est servi
 * tel quel, comme avant : les écrans qui le lisent (inscriptions, bilans,
 * registre des frais) ne reçoivent pas de changement de comportement.
 *
 * `verifiee` est réservé à l'écran qui ne doit jamais montrer une période
 * fausse, le journal des paiements : il ne sert le choix que s'il est dans la
 * liste, et `anneeInconnue` le signale pour que l'écran l'affiche.
 */
export function useCurrentAcademicYearId(override?: number, { verifiee = false }: { verifiee?: boolean } = {}) {
  const { data, isLoading } = useAcademicYears()
  const years = data?.items
  return {
    academicYearId: verifiee ? resoudreAnnee(override, years) : override ?? resoudreAnnee(undefined, years),
    anneeInconnue: override != null && years !== undefined && !years.some((y) => y.id === override),
    years,
    isLoading,
  }
}
