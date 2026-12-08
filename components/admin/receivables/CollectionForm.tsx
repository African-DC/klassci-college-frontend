"use client"

import { useId, useState } from "react"
import { Loader2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { CHANNEL_LABELS, type CollectionChannel, type CollectionKind } from "@/lib/contracts/collection"
import { useAddCollectionEvent } from "@/lib/hooks/useCollection"

const KINDS: { value: CollectionKind; label: string; due?: string; note: string }[] = [
  { value: "contact", label: "Échange", due: "Rappeler le (facultatif)", note: "Ce qui s'est dit (facultatif)" },
  { value: "promise", label: "Promesse", due: "Paiement promis le", note: "Précision (facultatif)" },
  { value: "dispute", label: "Contestation", note: "Ce que la famille conteste" },
]

function Choices<T extends string>({ label, value, options, onChange }: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((option) => (
        <Button
          key={option.value}
          type="button"
          variant={option.value === value ? "default" : "outline"}
          aria-pressed={option.value === value}
          className="h-11 flex-1"
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </Button>
      ))}
    </div>
  )
}

/** Consigner un échange. Rien n'est envoyé à la famille, aucun solde ne change. */
export function CollectionForm({ studentId }: { studentId: number }) {
  const id = useId()
  const [kind, setKind] = useState<CollectionKind>("contact")
  const [channel, setChannel] = useState<CollectionChannel>("call")
  const [amount, setAmount] = useState("")
  const [dueOn, setDueOn] = useState("")
  const [note, setNote] = useState("")
  const add = useAddCollectionEvent(studentId)
  const fields = KINDS.find((entry) => entry.value === kind)!

  function submit(event: React.FormEvent) {
    event.preventDefault()
    add.mutate(
      {
        kind,
        ...(kind === "contact" ? { channel } : {}),
        ...(kind === "promise" ? { amount: Number(amount) } : {}),
        ...(fields.due && dueOn ? { due_on: dueOn } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
      },
      { onSuccess: () => { setAmount(""); setDueOn(""); setNote("") } },
    )
  }

  return (
    <form onSubmit={submit} className="space-y-3 rounded-xl border p-3">
      <Choices label="Type de suivi" value={kind} options={KINDS} onChange={(value) => { setKind(value); setDueOn("") }} />
      {kind === "contact" && (
        <Choices
          label="Moyen de contact"
          value={channel}
          options={(Object.keys(CHANNEL_LABELS) as CollectionChannel[]).map((value) => ({ value, label: CHANNEL_LABELS[value] }))}
          onChange={setChannel}
        />
      )}
      {kind === "promise" && (
        <div className="space-y-1">
          <Label htmlFor={`${id}-amount`}>Montant promis (FCFA)</Label>
          <Input id={`${id}-amount`} type="number" inputMode="numeric" min={1} step={1} required className="h-11" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </div>
      )}
      {fields.due && (
        <div className="space-y-1">
          <Label htmlFor={`${id}-due`}>{fields.due}</Label>
          <Input id={`${id}-due`} type="date" required={kind === "promise"} className="h-11" value={dueOn} onChange={(e) => setDueOn(e.target.value)} />
        </div>
      )}
      <div className="space-y-1">
        <Label htmlFor={`${id}-note`}>{fields.note}</Label>
        <Textarea id={`${id}-note`} rows={2} maxLength={500} required={kind === "dispute"} value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <Button type="submit" className="h-11 w-full" disabled={add.isPending}>
        {add.isPending && <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" />}
        Enregistrer
      </Button>
    </form>
  )
}
