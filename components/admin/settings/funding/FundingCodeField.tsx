"use client"

import { useFormContext } from "react-hook-form"
import { Button } from "@/components/ui/button"
import { FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { normalizeFundingCode, suggestNextCode } from "./fundingCode"

/**
 * Champ code, dans le formulaire parent. Une saisie est normalisée à l'instant ;
 * après un conflit, le serveur a déjà ce code : on propose le suivant.
 */
export function FundingCodeField({ readOnly, taken, onCodeChange }: {
  readOnly: boolean
  taken: string | null
  onCodeChange: () => void
}) {
  const { control, setValue } = useFormContext<{ code: string }>()
  const suggestion = taken ? suggestNextCode(taken) : ""
  return (
    <FormField control={control} name="code" render={({ field }) => (
      <FormItem>
        <FormLabel>Code stable</FormLabel>
        <FormControl>
          <Input {...field} readOnly={readOnly} maxLength={64} autoComplete="off" autoCapitalize="none" spellCheck={false}
            className="h-11 font-mono"
            onChange={(e) => {
              field.onChange(normalizeFundingCode(e.target.value))
              onCodeChange()
            }} />
        </FormControl>
        <FormDescription>
          {readOnly ? "Le code identifie l’entrée et ne peut plus être modifié." : "Généré depuis le nom. Lettres sans accent, chiffres, tirets."}
        </FormDescription>
        <FormMessage />
        {taken && (
          <div role="alert" className="space-y-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm">
            <p>Le code « {taken} » est déjà utilisé dans le catalogue. Essayez un autre code, par exemple « {suggestion} ».</p>
            <Button type="button" variant="outline" className="h-11 w-full sm:w-auto"
              onClick={() => { setValue("code", suggestion, { shouldValidate: true }); onCodeChange() }}>
              Utiliser « {suggestion} »
            </Button>
          </div>
        )}
      </FormItem>
    )} />
  )
}
