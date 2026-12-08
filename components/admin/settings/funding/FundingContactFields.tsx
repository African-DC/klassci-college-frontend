"use client"

import { useFormContext } from "react-hook-form"
import { FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import type { FundingOrganizationInput } from "@/lib/contracts/funding"

const CONTACT_FIELDS = [
  ["contact_name", "Responsable", 255],
  ["phone", "Téléphone", 50],
  ["email", "E-mail", 254],
  ["address", "Adresse", 255],
] as const

/** Coordonnées facultatives et observations, rendues dans la section repliable. */
export function FundingContactFields() {
  const { control } = useFormContext<FundingOrganizationInput>()
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2">
        {CONTACT_FIELDS.map(([name, label, max]) => (
          <FormField key={name} control={control} name={name} render={({ field }) => (
            <FormItem>
              <FormLabel>{label}</FormLabel>
              <FormControl>
                <Input {...field} value={field.value ?? ""} maxLength={max} autoComplete="off" className="h-11" />
              </FormControl>
              <FormMessage />
            </FormItem>
          )} />
        ))}
      </div>
      <FormField control={control} name="notes" render={({ field }) => (
        <FormItem>
          <FormLabel>Observations</FormLabel>
          <FormControl>
            <Textarea {...field} value={field.value ?? ""} maxLength={4000} />
          </FormControl>
          <FormMessage />
        </FormItem>
      )} />
    </>
  )
}
