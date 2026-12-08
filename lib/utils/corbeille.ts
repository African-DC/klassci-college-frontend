/**
 * Ce que la corbeille affiche sur une ligne, à partir des dates du serveur.
 */

const MOIS_ISO = /^(\d{4})-(\d{2})-(\d{2})/

/**
 * « Suppression automatique le 12 mars 2027 », ou `null` si la date manque ou
 * n'est pas lisible. Seule la partie jour compte : une date servie à minuit UTC
 * ne doit pas reculer d'un jour sur un poste situé à l'ouest de Greenwich.
 */
export function formaterSuppressionAuto(iso: string | null | undefined): string | null {
  if (!iso) return null
  const trouve = MOIS_ISO.exec(iso)
  if (!trouve) return null
  const date = new Date(Date.UTC(Number(trouve[1]), Number(trouve[2]) - 1, Number(trouve[3])))
  if (Number.isNaN(date.getTime())) return null
  const jour = new Intl.DateTimeFormat("fr-FR", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(date)
  return `Suppression automatique le ${jour}`
}
