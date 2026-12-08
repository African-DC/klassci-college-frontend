"use client"

import { useState } from "react"
import { useForm, type FieldErrors } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { type FundingOrganization, type FundingOrganizationInput } from "@/lib/contracts/funding"
import { FundingCategorySelect } from "./FundingCategorySelect"
import { FundingCodeField } from "./FundingCodeField"
import { FundingContactFields } from "./FundingContactFields"
import { FundingDisclosure } from "./FundingDisclosure"
import { organizationFormSchema } from "./fundingFormSchemas"
import { FundingSaveFooter } from "./FundingSaveFooter"
import { useFundingForm } from "./useFundingForm"

const CONTACT_KEYS = ["contact_name", "phone", "email", "address", "notes"] as const

function organizationDefaults(entry?: FundingOrganization): FundingOrganizationInput {
  return {
    code: entry?.code ?? "",
    name: entry?.name ?? "",
    category_id: entry?.category_id ?? 0,
    contact_name: entry?.contact_name ?? "",
    phone: entry?.phone ?? "",
    email: entry?.email ?? "",
    address: entry?.address ?? "",
    notes: entry?.notes ?? "",
  }
}

function hasContactDetails(entry?: FundingOrganization): boolean {
  return Boolean(entry && (entry.contact_name || entry.phone || entry.email || entry.address || entry.notes))
}

export function FundingOrganizationForm({ entry, onSubmit, pending, canCreateCategory }: {
  entry?: FundingOrganization
  onSubmit: (data: FundingOrganizationInput) => Promise<void>
  pending: boolean
  /** Ouvre la création de catégorie sur place (droit `funding:create`). */
  canCreateCategory: boolean
}) {
  const form = useForm<FundingOrganizationInput>({
    resolver: zodResolver(organizationFormSchema),
    defaultValues: organizationDefaults(entry),
  })
  const [contactOpen, setContactOpen] = useState(hasContactDetails(entry))
  const state = useFundingForm<FundingOrganizationInput>({
    isNew: !entry,
    onSubmit,
    setCode: (code) => form.setValue("code", code),
  })
  const codeValue = form.watch("code")

  function openInvalidSections(errors: FieldErrors<FundingOrganizationInput>) {
    if (errors.code) state.setCodeOpen(true)
    if (CONTACT_KEYS.some((key) => errors[key])) setContactOpen(true)
  }

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(state.save, openInvalidSections)} className="space-y-4">
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem>
            <FormLabel>Nom de l’organisme</FormLabel>
            <FormControl>
              <Input {...field} maxLength={255} autoComplete="off" className="h-11"
                onChange={(e) => { field.onChange(e); state.syncCode(e.target.value) }} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="category_id" render={({ field }) => (
          <FormItem>
            <FormLabel>Catégorie</FormLabel>
            <FormControl>
              <FundingCategorySelect value={field.value} selectedName={entry?.category_name ?? undefined}
                onChange={(id) => field.onChange(id ?? 0)} disabled={pending} creatable={canCreateCategory} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FundingDisclosure id="funding-coordonnees" title="Coordonnées (facultatif)" open={contactOpen}
          onToggle={() => setContactOpen(!contactOpen)}>
          <FundingContactFields />
        </FundingDisclosure>
        <FundingDisclosure id="funding-code" title="Code (avancé)" hint={codeValue || undefined}
          open={state.codeOpen} onToggle={() => state.setCodeOpen(!state.codeOpen)}>
          <FundingCodeField readOnly={Boolean(entry)} taken={state.taken} onCodeChange={state.changeCode} />
        </FundingDisclosure>
        <FundingSaveFooter pending={pending} error={state.error} />
      </form>
    </Form>
  )
}
