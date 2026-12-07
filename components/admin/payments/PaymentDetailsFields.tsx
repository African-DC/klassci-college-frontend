"use client"

import { type Control, useFormContext, useWatch } from "react-hook-form"
import {
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form"
import { Input } from "@/components/ui/input"
import { Textarea } from "@/components/ui/textarea"
import { PaymentMethodSelect } from "@/components/admin/payments/PaymentMethodSelect"
import type { EnrollmentPaymentCreate } from "@/lib/contracts/payment"
import { INSTITUTIONAL_FUNDING } from "@/lib/payment-methods"
import { FundingOrganizationSelect } from "./FundingOrganizationSelect"

/**
 * Le pied de la saisie d'un versement : moyen, référence, note interne.
 *
 * Les deux guichets (assistant de l'écran des versements, fiche de l'élève)
 * demandent exactement la même chose. Les dupliquer laissait deux formulaires
 * dériver l'un de l'autre au premier champ ajouté.
 */
export function PaymentDetailsFields({
  control,
}: {
  control: Control<EnrollmentPaymentCreate>
}) {
  const { setValue } = useFormContext<EnrollmentPaymentCreate>()
  const institutional = useWatch({ control, name: "method" }) === INSTITUTIONAL_FUNDING
  return (
    <>
      <FormField
        control={control}
        name="method"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Mode de paiement *</FormLabel>
            <FormControl>
              <PaymentMethodSelect
                value={field.value}
                allowInstitutional
                onChange={(v) => {
                  if (v !== INSTITUTIONAL_FUNDING) setValue("funding_organization_id", null, { shouldValidate: true })
                  field.onChange(v as EnrollmentPaymentCreate["method"])
                }}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      {institutional && <FormField
        control={control}
        name="funding_organization_id"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Organisme financeur *</FormLabel>
            <FormControl>
              <FundingOrganizationSelect value={field.value ?? null} onChange={field.onChange} />
            </FormControl>
            <FormMessage />
            <p className="text-xs text-muted-foreground">Seuls les organismes et catégories actifs sont proposés.</p>
          </FormItem>
        )}
      />}

      <FormField
        control={control}
        name="reference"
        render={({ field }) => (
          <FormItem>
            <FormLabel>{institutional ? "Référence justificative *" : "Référence"}</FormLabel>
            <FormControl>
              <Input
                className="h-11"
                placeholder={institutional ? "Référence du règlement confirmé" : "Numéro de reçu ou de transaction (optionnel)"}
                maxLength={institutional ? 100 : undefined}
                {...field}
                value={field.value ?? ""}
              />
            </FormControl>
            <FormMessage />
          </FormItem>
        )}
      />

      <FormField
        control={control}
        name="notes"
        render={({ field }) => (
          <FormItem>
            <FormLabel>Notes</FormLabel>
            <FormControl>
              <Textarea
                rows={2}
                placeholder="Note interne (optionnel)"
                {...field}
                value={field.value ?? ""}
              />
            </FormControl>
          </FormItem>
        )}
      />
    </>
  )
}
