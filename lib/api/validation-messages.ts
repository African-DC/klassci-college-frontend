/**
 * Messages d'erreur de validation (422), rendus en français.
 *
 * FastAPI renvoie, pour chaque champ refusé, un `msg` écrit en anglais
 * (« Field required »). L'écran ne doit jamais afficher cette langue. Une
 * phrase déjà écrite en français côté serveur (« Le prénom est requis ») passe
 * telle quelle : c'est le serveur qui sait le mieux ce qu'il veut dire.
 */

const MESSAGES_CONNUS: Record<string, string> = {
  "Field required": "Ce champ est obligatoire.",
  "Input should be a valid integer": "Saisissez un nombre entier.",
  "Input should be a valid number": "Saisissez un nombre.",
  "Input should be a valid string": "Saisissez un texte.",
  "Input should be a valid boolean": "Choisissez oui ou non.",
  "Input should be a valid date": "Saisissez une date valide.",
  "Input should be a valid list": "Une liste est attendue.",
  "none is not an allowed value": "Ce champ ne peut pas être vide.",
}

const PATRONS: [RegExp, (m: RegExpMatchArray) => string][] = [
  [/^String should have at least (\d+) characters?$/, (m) => `Ce champ doit contenir au moins ${m[1]} caractères.`],
  [/^String should have at most (\d+) characters?$/, (m) => `Ce champ ne doit pas dépasser ${m[1]} caractères.`],
  [/^Input should be greater than or equal to (-?[\d.]+)$/, (m) => `La valeur doit être au moins ${m[1]}.`],
  [/^Input should be less than or equal to (-?[\d.]+)$/, (m) => `La valeur ne doit pas dépasser ${m[1]}.`],
  [/^Input should be greater than (-?[\d.]+)$/, (m) => `La valeur doit être supérieure à ${m[1]}.`],
  [/^Input should be less than (-?[\d.]+)$/, (m) => `La valeur doit être inférieure à ${m[1]}.`],
  [/^value is not a valid email address/, () => "Adresse e-mail invalide."],
  [/^String should match pattern/, () => "Le format saisi n'est pas valide."],
]

/** Par type d'erreur Pydantic, quand le texte anglais n'est pas reconnu. */
const PAR_TYPE: Record<string, string> = {
  missing: "Ce champ est obligatoire.",
  int_parsing: "Saisissez un nombre entier.",
  float_parsing: "Saisissez un nombre.",
  bool_parsing: "Choisissez oui ou non.",
  string_too_short: "Ce texte est trop court.",
  string_too_long: "Ce texte est trop long.",
  date_from_datetime_parsing: "Saisissez une date valide.",
  date_parsing: "Saisissez une date valide.",
  enum: "Choisissez une valeur dans la liste.",
}

export const MESSAGE_VALIDATION_GENERIQUE =
  "Certaines informations sont invalides. Vérifiez le formulaire."

/** Mots qui ne se trouvent pas dans une phrase française. */
const MOTS_ANGLAIS =
  /\b(should|must|field|input|required|valid|invalid|not|is|are|the|value|string|expected|allowed|missing|than|least|most|cannot)\b/i

/** Une phrase ASCII truffée de ces mots est de l'anglais de serveur. */
function ressembleAAnglais(texte: string): boolean {
  // Les accents ne viennent jamais d'un message généré par FastAPI : une phrase
  // accentuée a été écrite à la main, donc en français.
  return /^[\x00-\x7F]*$/.test(texte) && MOTS_ANGLAIS.test(texte)
}

/**
 * Le texte français d'une erreur de validation.
 *
 * Ordre : message connu, patron connu, phrase déjà française (rendue telle
 * quelle), puis type d'erreur, puis formule générique. L'anglais ne sort jamais.
 */
export function traduireMessageValidation(msg: unknown, type?: unknown): string {
  const texte = typeof msg === "string" ? msg.trim() : ""
  if (texte) {
    // `Object.hasOwn` : un texte comme « constructor » ne doit pas trouver une
    // méthode héritée de l'objet littéral.
    if (Object.hasOwn(MESSAGES_CONNUS, texte)) return MESSAGES_CONNUS[texte]
    for (const [patron, traduire] of PATRONS) {
      const trouve = texte.match(patron)
      if (trouve) return traduire(trouve)
    }
    if (!ressembleAAnglais(texte)) return texte
  }
  if (typeof type === "string" && Object.hasOwn(PAR_TYPE, type)) return PAR_TYPE[type]
  return MESSAGE_VALIDATION_GENERIQUE
}

/** Une entrée du tableau `detail` d'un 422 : `{ msg, type, loc, ... }`. */
export function messageDeValidation(erreur: unknown): string {
  if (erreur !== null && typeof erreur === "object") {
    const { msg, type } = erreur as { msg?: unknown; type?: unknown }
    return traduireMessageValidation(msg, type)
  }
  return MESSAGE_VALIDATION_GENERIQUE
}
