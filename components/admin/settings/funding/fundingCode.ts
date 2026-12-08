/**
 * Codes stables des organismes et des catégories, dérivés du nom.
 *
 * Le serveur accepte `^[a-z0-9][a-z0-9_-]{0,63}$` en minuscules. Plutôt que de
 * refuser une majuscule ou un espace, on normalise au fil de la saisie : la
 * personne qui tape « Mairie Sud » obtient `mairie-sud` sans message d'erreur.
 */

export const FUNDING_CODE_MAX = 64

/**
 * Normalise une saisie au fil de la frappe : accents retirés, minuscules, tout
 * caractère hors `a-z 0-9 _ -` devient un tiret. Les tirets de fin sont gardés
 * pour qu'on puisse taper « mairie- » puis « sud » sans perdre le séparateur.
 */
export function normalizeFundingCode(raw: string): string {
  const folded = raw
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[^a-z0-9]+/, "")
  return folded.slice(0, FUNDING_CODE_MAX)
}

/** Forme envoyée au serveur : les séparateurs de fin sont retirés. */
export function finalizeFundingCode(raw: string): string {
  return normalizeFundingCode(raw).replace(/[-_]+$/, "")
}

/** Code proposé pour un nom saisi. Vide si le nom ne contient aucune lettre ni chiffre. */
export function codeFromName(name: string): string {
  return finalizeFundingCode(name)
}

/** `base-n`, tronqué pour rester dans la limite. Vide si la base est vide. */
export function withCodeSuffix(base: string, n: number): string {
  const suffix = `-${n}`
  const root = finalizeFundingCode(base).slice(0, FUNDING_CODE_MAX - suffix.length)
  const trimmed = root.replace(/[-_]+$/, "")
  return trimmed ? `${trimmed}${suffix}` : ""
}

/** Prochain code à proposer après un conflit : `mairie` puis `mairie-2`, puis `mairie-3`. */
export function suggestNextCode(code: string): string {
  const numbered = /^(.+)-(\d+)$/.exec(code)
  if (numbered) return withCodeSuffix(numbered[1], Number(numbered[2]) + 1)
  return withCodeSuffix(code, 2)
}

/** Vrai pour la réponse 409 du serveur : ce code existe déjà dans le catalogue. */
export function isCodeConflict(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { status?: unknown }).status === 409
}
