"use client"

import { useState } from "react"
import { ShieldCheck } from "lucide-react"
import { toast } from "sonner"
import { useForm } from "react-hook-form"
import { zodResolver } from "@hookform/resolvers/zod"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form"
import { Switch } from "@/components/ui/switch"
import { Skeleton } from "@/components/ui/skeleton"
import { DataError } from "@/components/shared/DataError"
import { FundingPolicySchema, type FundingPolicy } from "@/lib/contracts/funding-policy"
import { useFundingPolicy } from "@/lib/hooks/useFundingPolicy"
import { usePermissions } from "@/lib/hooks/usePermissions"

function PolicyForm({ current, canEdit, pending, onSave }: {
  current: FundingPolicy
  canEdit: boolean
  pending: boolean
  onSave: (policy: FundingPolicy) => Promise<void>
}) {
  const [error, setError] = useState<string | null>(null)
  const form = useForm<FundingPolicy>({
    resolver: zodResolver(FundingPolicySchema),
    defaultValues: current,
  })
  const required = form.watch("funding_validation_required")
  const readOnly = pending || !canEdit

  async function submit(policy: FundingPolicy) {
    if (readOnly) return
    setError(null)
    try {
      await onSave(policy)
      form.reset(policy)
      toast.success("Politique enregistrée")
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible")
    }
  }

  return (
    <Form {...form}>
      <form className="space-y-4" onSubmit={form.handleSubmit(submit)}>
        <FormField control={form.control} name="funding_enabled" render={({ field }) => (
          <FormItem className="rounded-lg border p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <FormLabel>Activer les prises en charge</FormLabel>
                <p className="text-sm text-muted-foreground">Autoriser ce moyen dans les parcours compatibles, après attribution explicite des droits par profil.</p>
              </div>
              <FormControl>
                <Switch checked={field.value} disabled={readOnly} onCheckedChange={field.onChange} />
              </FormControl>
            </div>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="funding_validation_required" render={({ field }) => (
          <FormItem className="rounded-lg border p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <FormLabel>Validation obligatoire (Maker-Checker)</FormLabel>
                <p className="text-sm text-muted-foreground">
                  Un autre utilisateur autorisé contrôle la saisie avant le règlement définitif.
                </p>
              </div>
              <FormControl>
                <Switch checked={field.value} disabled={readOnly} onCheckedChange={(value) => {
                  field.onChange(value)
                  if (!value) form.setValue("funding_allow_self_validation", false, { shouldDirty: true, shouldValidate: true })
                }} />
              </FormControl>
            </div>
            <FormMessage />
          </FormItem>
        )} />
        <FormField control={form.control} name="funding_allow_self_validation" render={({ field }) => (
          <FormItem className="rounded-lg border p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-1">
                <FormLabel>Dérogation d’auto-validation</FormLabel>
                <p className="text-sm text-muted-foreground">
                  Exception réservée aux utilisateurs disposant aussi du droit funding:validate:self.
                  Désactivée par défaut.
                </p>
              </div>
              <FormControl>
                <Switch checked={field.value} disabled={readOnly || !required} onCheckedChange={field.onChange} />
              </FormControl>
            </div>
            <FormMessage />
          </FormItem>
        )} />
        <p className="rounded-lg border bg-muted/40 p-3 text-sm text-muted-foreground">
          Le moyen est désactivé par défaut. Une fois activé, seuls les profils autorisés dans
          Moyens de paiement peuvent saisir un règlement confirmé. Une promesse de financement n’est pas un versement.
        </p>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
        {!canEdit && <p className="text-sm text-muted-foreground">Consultation uniquement.</p>}
        {canEdit && <Button type="submit" className="h-11" disabled={pending || !form.formState.isDirty}>
          {pending ? "Enregistrement…" : "Enregistrer la politique"}
        </Button>}
      </form>
    </Form>
  )
}

export function FundingPolicySection() {
  const { has } = usePermissions()
  const canRead = has("funding:policy:read")
  const { query, update } = useFundingPolicy(canRead)
  if (!canRead) return null
  if (query.isLoading) return <Skeleton className="h-56 w-full" />
  if (query.isError) return <DataError message="Politique de validation indisponible." onRetry={() => query.refetch()} />
  if (!query.data) return null
  const policy = query.data
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <ShieldCheck aria-hidden className="size-5 text-primary" /> Validation des prises en charge
        </CardTitle>
        <CardDescription>Définissez les contrôles financiers propres à votre établissement.</CardDescription>
      </CardHeader>
      <CardContent>
        <PolicyForm key={`${policy.funding_enabled}-${policy.funding_validation_required}-${policy.funding_allow_self_validation}`}
          current={policy} canEdit={has("funding:policy:update")} pending={update.isPending}
          onSave={async (data) => { await update.mutateAsync(data) }} />
      </CardContent>
    </Card>
  )
}
