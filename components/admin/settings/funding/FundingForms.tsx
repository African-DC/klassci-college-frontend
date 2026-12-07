"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import {
  FundingCategoryInputSchema,
  FundingOrganizationInputSchema,
  type FundingCategory,
  type FundingCategoryInput,
  type FundingOrganization,
  type FundingOrganizationInput,
} from "@/lib/contracts/funding"
import { FundingCategorySelect } from "./FundingCategorySelect"

interface Shared {
  pending: boolean
  error: string | null
}

function SaveFooter({ pending, error }: Shared) {
  return (
    <div className="space-y-3">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={pending} className="h-11 w-full sm:w-auto">
        {pending ? "Enregistrement…" : "Enregistrer"}
      </Button>
    </div>
  )
}

export function FundingCategoryForm({ entry, onSubmit, ...state }: Shared & {
  entry?: FundingCategory
  onSubmit: (data: FundingCategoryInput) => void
}) {
  const form = useForm<FundingCategoryInput>({
    resolver: zodResolver(FundingCategoryInputSchema),
    defaultValues: { code: entry?.code ?? "", name: entry?.name ?? "" },
  })
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem><FormLabel>Nom de la catégorie</FormLabel><FormControl><Input {...field} maxLength={150} className="h-11" /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="code" render={({ field }) => (
          <FormItem><FormLabel>Code stable</FormLabel><FormControl><Input {...field} readOnly={!!entry} maxLength={64} className="h-11" /></FormControl><FormMessage /></FormItem>
        )} />
        <p className="text-sm text-muted-foreground">Le code identifie la catégorie et ne peut plus être modifié après création.</p>
        <SaveFooter {...state} />
      </form>
    </Form>
  )
}

const CONTACT_FIELDS = [
  ["contact_name", "Responsable", 255],
  ["phone", "Téléphone", 50],
  ["email", "E-mail", 254],
  ["address", "Adresse", 255],
] as const

export function FundingOrganizationForm({ entry, onSubmit, ...state }: Shared & {
  entry?: FundingOrganization
  onSubmit: (data: FundingOrganizationInput) => void
}) {
  const form = useForm<FundingOrganizationInput>({
    resolver: zodResolver(FundingOrganizationInputSchema),
    defaultValues: {
      code: entry?.code ?? "",
      name: entry?.name ?? "",
      category_id: entry?.category_id ?? 0,
      contact_name: entry?.contact_name ?? "",
      phone: entry?.phone ?? "",
      email: entry?.email ?? "",
      address: entry?.address ?? "",
      notes: entry?.notes ?? "",
    },
  })
  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem><FormLabel>Nom de l’organisme</FormLabel><FormControl><Input {...field} maxLength={255} className="h-11" /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="code" render={({ field }) => (
          <FormItem><FormLabel>Code stable</FormLabel><FormControl><Input {...field} readOnly={!!entry} maxLength={64} className="h-11" /></FormControl><FormMessage /></FormItem>
        )} />
        <FormField control={form.control} name="category_id" render={({ field }) => (
          <FormItem>
            <FormLabel>Catégorie</FormLabel>
            <FormControl>
              <FundingCategorySelect value={field.value} selectedName={entry?.category_name ?? undefined}
                onChange={(id) => field.onChange(id ?? 0)} disabled={state.pending} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <div className="grid gap-4 sm:grid-cols-2">
          {CONTACT_FIELDS.map(([name, label, max]) => (
            <FormField key={name} control={form.control} name={name} render={({ field }) => (
              <FormItem><FormLabel>{label}</FormLabel><FormControl><Input {...field} value={field.value ?? ""} maxLength={max} className="h-11" /></FormControl><FormMessage /></FormItem>
            )} />
          ))}
        </div>
        <FormField control={form.control} name="notes" render={({ field }) => (
          <FormItem><FormLabel>Observations</FormLabel><FormControl><Textarea {...field} value={field.value ?? ""} maxLength={4000} /></FormControl><FormMessage /></FormItem>
        )} />
        <SaveFooter {...state} />
      </form>
    </Form>
  )
}
