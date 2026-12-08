"use client"

import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { type FundingCategory, type FundingCategoryInput } from "@/lib/contracts/funding"
import { categoryFormSchema } from "./fundingFormSchemas"
import { FundingCodeField } from "./FundingCodeField"
import { FundingDisclosure } from "./FundingDisclosure"
import { FundingSaveFooter } from "./FundingSaveFooter"
import { useFundingForm } from "./useFundingForm"

export function FundingCategoryForm({ entry, onSubmit, pending }: {
  entry?: FundingCategory
  onSubmit: (data: FundingCategoryInput) => Promise<void>
  pending: boolean
}) {
  const form = useForm<FundingCategoryInput>({
    resolver: zodResolver(categoryFormSchema),
    defaultValues: { code: entry?.code ?? "", name: entry?.name ?? "" },
  })
  const state = useFundingForm<FundingCategoryInput>({
    isNew: !entry,
    onSubmit,
    setCode: (code) => form.setValue("code", code),
  })
  const codeValue = form.watch("code")

  return (
    <Form {...form}>
      <form onSubmit={form.handleSubmit(state.save, (errors) => { if (errors.code) state.setCodeOpen(true) })} className="space-y-4">
        <FormField control={form.control} name="name" render={({ field }) => (
          <FormItem>
            <FormLabel>Nom de la catégorie</FormLabel>
            <FormControl>
              <Input {...field} maxLength={150} autoComplete="off" className="h-11"
                onChange={(e) => { field.onChange(e); state.syncCode(e.target.value) }} />
            </FormControl>
            <FormMessage />
          </FormItem>
        )} />
        <FundingDisclosure id="funding-code" title="Code (avancé)" hint={codeValue || undefined}
          open={state.codeOpen} onToggle={() => state.setCodeOpen(!state.codeOpen)}>
          <FundingCodeField readOnly={Boolean(entry)} taken={state.taken} onCodeChange={state.changeCode} />
        </FundingDisclosure>
        <FundingSaveFooter pending={pending} error={state.error} />
      </form>
    </Form>
  )
}
