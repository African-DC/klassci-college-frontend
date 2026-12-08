"use client"

import { useId, useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Textarea } from "@/components/ui/textarea"
import type { ReminderPolicy } from "@/lib/contracts/reminder"
import { usePermissions } from "@/lib/hooks/usePermissions"
import { useReminderPolicy, useUpdateReminderPolicy } from "@/lib/hooks/useReminders"

const NUMBERS = [
  { name: "min_days_late", label: "Relancer après (jours de retard)", min: 0, max: 365 },
  { name: "gap_days", label: "Délai entre deux relances (jours)", min: 1, max: 90 },
  { name: "min_amount", label: "Retard minimal (FCFA)", min: 0, max: undefined },
  { name: "send_from_hour", label: "Envoyer à partir de (heure)", min: 6, max: 20 },
  { name: "send_until_hour", label: "Envoyer jusqu'à (heure)", min: 7, max: 21 },
] as const

function PolicyForm({ policy }: { policy: ReminderPolicy }) {
  const id = useId()
  const [auto, setAuto] = useState(policy.auto_enabled)
  const update = useUpdateReminderPolicy()

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    const number = (name: string) => Number(form.get(name))
    update.mutate({
      auto_enabled: auto,
      min_days_late: number("min_days_late"),
      gap_days: number("gap_days"),
      min_amount: number("min_amount"),
      send_from_hour: number("send_from_hour"),
      send_until_hour: number("send_until_hour"),
      message: String(form.get("message")),
      whatsapp_template_key: String(form.get("whatsapp_template_key")).trim() || null,
    })
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <Label htmlFor={`${id}-auto`}>Relances automatiques</Label>
          <p className="text-xs text-muted-foreground">Une préparation par jour, sans validation. Désactivé, rien ne part sans un clic.</p>
        </div>
        <Switch id={`${id}-auto`} checked={auto} onCheckedChange={setAuto} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {NUMBERS.map(({ name, label, min, max }) => (
          <div key={name} className="space-y-1">
            <Label htmlFor={`${id}-${name}`}>{label}</Label>
            <Input id={`${id}-${name}`} name={name} type="number" required min={min} max={max} step={1} className="h-11" defaultValue={policy[name]} />
          </div>
        ))}
        <div className="space-y-1">
          <Label htmlFor={`${id}-template`}>Modèle WhatsApp approuvé</Label>
          <Input id={`${id}-template`} name="whatsapp_template_key" maxLength={100} className="h-11" defaultValue={policy.whatsapp_template_key ?? ""} />
          <p className="text-xs text-muted-foreground">Clé du modèle dans MailPulse, avec les variables eleve, montant et ecole. Vide : pas de WhatsApp.</p>
        </div>
      </div>
      <div className="space-y-1">
        <Label htmlFor={`${id}-message`}>Texte de l&apos;e-mail</Label>
        <Textarea id={`${id}-message`} name="message" required minLength={20} maxLength={600} rows={5} defaultValue={policy.message} />
        <p className="text-xs text-muted-foreground">{"{eleve}, {montant} et {ecole} sont remplacés à l'envoi. {montant} est obligatoire."}</p>
      </div>
      <Button type="submit" className="h-11" disabled={update.isPending}>Enregistrer les relances</Button>
    </form>
  )
}

/** Réglages des relances d'impayés, sous la configuration MailPulse dont elles dépendent. */
export function ReminderPolicyCard() {
  const { has } = usePermissions()
  const allowed = has("collections:remind") && has("mailpulse:manage")
  const { data, isError, refetch } = useReminderPolicy(allowed)
  if (!allowed) return null

  return (
    <Card>
      <CardHeader><CardTitle className="text-lg">Relances d&apos;impayés</CardTitle></CardHeader>
      <CardContent>
        {isError ? (
          <div role="alert" className="space-y-3 text-sm">
            <p>Impossible de lire les réglages des relances.</p>
            <Button variant="outline" className="h-11" onClick={() => void refetch()}>Réessayer</Button>
          </div>
        ) : data ? <PolicyForm policy={data} /> : <Skeleton className="h-64 rounded-xl" />}
      </CardContent>
    </Card>
  )
}
