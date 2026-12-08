import type { FundingCategory, FundingCategoryInput } from "@/lib/contracts/funding"
import { codeFromName, isCodeConflict, withCodeSuffix } from "./fundingCode"

/** Le code d'origine, puis deux essais avec suffixe : `collectivites`, `-2`, `-3`. */
export const CATEGORY_CODE_ATTEMPTS = 3

/**
 * Crée une catégorie dont le code dérive du nom. Si le serveur répond 409
 * (code déjà pris, parfois par une catégorie archivée), on retente avec un
 * suffixe numérique. Toute autre erreur remonte immédiatement.
 */
export async function createCategoryWithCode(
  name: string,
  save: (input: FundingCategoryInput) => Promise<FundingCategory>,
): Promise<FundingCategory> {
  const trimmed = name.trim()
  const base = codeFromName(trimmed)
  if (!base) throw new Error("Ce nom ne contient ni lettre ni chiffre.")

  let lastConflict: unknown = null
  for (let attempt = 1; attempt <= CATEGORY_CODE_ATTEMPTS; attempt++) {
    const code = attempt === 1 ? base : withCodeSuffix(base, attempt)
    try {
      return await save({ code, name: trimmed })
    } catch (err) {
      if (!isCodeConflict(err)) throw err
      lastConflict = err
    }
  }
  throw lastConflict
}
