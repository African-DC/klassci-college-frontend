import { normalizeText } from "@/lib/utils/list-search"

/**
 * Pertinence de Spotlight, propre à la palette : elle ne modifie pas
 * `matchesSearch`, partagé avec les listes. Une requête se découpe en mots
 * (sans accents, sans apostrophes), les mots vides tombent, et chaque mot
 * restant doit trouver un mot du libellé ou des mots-clés de la destination.
 */

// Articles, prépositions, pronoms et verbes de consigne : ils ne décident de rien.
const STOP_WORDS: ReadonlySet<string> = new Set([
  "a", "au", "aux", "ce", "ces", "cet", "cette", "dans", "de", "des", "du", "en",
  "est", "et", "il", "j", "l", "la", "le", "les", "ma", "mes", "moi", "mon", "n",
  "ou", "par", "pas", "pour", "qu", "que", "quel", "quels", "quelle", "quelles",
  "qui", "sa", "ses", "son", "sont", "sur", "ta", "tes", "ton", "un", "une", "d",
  "s", "c", "m", "t", "y", "voir", "afficher",
])

export const MATCH_TIER = {
  exact: 6,
  prefix: 5,
  words: 4,
  keyword: 3,
  typoLabel: 2,
  typoKeyword: 1,
} as const

export interface SpotlightSearchable {
  label: string
  /** Mots-clés de la langue de l'école : « encaisser », « reste à payer »… */
  keywords?: string
  /** Rubrique d'appartenance, comptée comme mot-clé. */
  section?: string
}

/** Mots normalisés (minuscules, sans accents ni apostrophes). */
export function spotlightWords(text: string): string[] {
  return normalizeText(text)
    .replace(/[’']/g, " ")
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
}

/** Mots de la requête, sans mots vides. Une requête faite seulement de mots vides garde ses mots. */
export function spotlightQueryTokens(query: string): string[] {
  const text = normalizeText(query).replace(/[’']/g, " ").replace(/\bn a pas\b/g, " ")
  const words = spotlightWords(text)
  const meaningful = words.filter((word) => !STOP_WORDS.has(word))
  return meaningful.length > 0 ? meaningful : words
}

/** Pluriel français courant : « élèves », « reçus », « classes ». */
export function stemWord(word: string): string {
  if (word.length > 3 && word.endsWith("s") && !word.endsWith("ss")) return word.slice(0, -1)
  if (word.length > 3 && word.endsWith("x")) return word.slice(0, -1)
  return word
}

/** Distance d'édition restreinte (transposition comptée pour une), bornée à `limit + 1`. */
function editDistance(a: string, b: string, limit: number): number {
  if (Math.abs(a.length - b.length) > limit) return limit + 1
  let previous2: number[] | null = null
  let previous = Array.from({ length: b.length + 1 }, (_, j) => j)
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i]
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      let value = Math.min(previous[j] + 1, current[j - 1] + 1, previous[j - 1] + cost)
      if (previous2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, previous2[j - 2] + 1)
      }
      current.push(value)
    }
    if (Math.min(...current) > limit) return limit + 1
    previous2 = previous
    previous = current
  }
  return previous[b.length]
}

type WordHit = "exact" | "start" | "typo"

/**
 * Un mot de requête contre une liste de mots. Le début de mot seul compte
 * (« no » trouve « notes », jamais « annotation »). La faute de frappe n'est
 * admise qu'à partir de 5 lettres, à une seule lettre près.
 */
function hitWord(token: string, words: readonly string[], allowTypo: boolean): WordHit | null {
  const stem = stemWord(token)
  let hit: WordHit | null = null
  for (const word of words) {
    const wordStem = stemWord(word)
    if (word === token || wordStem === stem) return "exact"
    if (word.startsWith(token) || wordStem.startsWith(stem)) hit = hit ?? "start"
  }
  if (hit || !allowTypo || token.length < 5) return hit
  for (const word of words) {
    if (editDistance(token, word, 1) <= 1 || editDistance(stem, stemWord(word), 1) <= 1) return "typo"
  }
  return null
}

/** Niveau de pertinence d'une destination (0 = pas de correspondance). */
export function spotlightMatchScore(item: SpotlightSearchable, query: string): number {
  const tokens = spotlightQueryTokens(query)
  if (tokens.length === 0) return 0
  const label = spotlightWords(item.label)
  const labelKey = label.filter((word) => !STOP_WORDS.has(word)).map(stemWord).join(" ")
  const queryKey = tokens.map(stemWord).join(" ")
  if (labelKey === queryKey) return MATCH_TIER.exact
  if (labelKey.startsWith(queryKey)) return MATCH_TIER.prefix
  if (tokens.every((token) => hitWord(token, label, false))) return MATCH_TIER.words
  const pool = [...label, ...spotlightWords(`${item.section ?? ""} ${item.keywords ?? ""}`)]
  if (tokens.every((token) => hitWord(token, pool, false))) return MATCH_TIER.keyword
  if (tokens.every((token) => hitWord(token, label, true))) return MATCH_TIER.typoLabel
  if (tokens.every((token) => hitWord(token, pool, true))) return MATCH_TIER.typoKeyword
  return 0
}

/** Destinations pertinentes avec leur score, triées par pertinence décroissante. */
export function rankSpotlightScored<T extends SpotlightSearchable>(items: readonly T[], query: string): Array<{ item: T; score: number }> {
  return items
    .map((item, index) => ({ item, index, score: spotlightMatchScore(item, query) }))
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score || a.item.label.length - b.item.label.length || a.index - b.index)
    .map(({ item, score }) => ({ item, score }))
}

/** Trie par pertinence décroissante, puis libellé le plus court, puis ordre d'entrée. */
export function rankSpotlightItems<T extends SpotlightSearchable>(items: readonly T[], query: string): T[] {
  return rankSpotlightScored(items, query).map((entry) => entry.item)
}
