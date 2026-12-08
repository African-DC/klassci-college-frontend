import { z } from "zod"

export const CollectionEventSchema = z.object({
  id: z.number(),
  kind: z.enum(["contact", "promise", "dispute"]),
  channel: z.enum(["call", "whatsapp", "meeting", "letter"]).nullish(),
  note: z.string().nullish(),
  amount: z.number().nullish(),
  due_on: z.string().nullish(),
  closed_at: z.string().nullish(),
  created_at: z.string(),
  author: z.string().nullish(),
  promise_state: z.enum(["open", "kept", "broken", "withdrawn"]).nullish(),
})

export const CollectionFileSchema = z.object({
  student_id: z.number(),
  student_name: z.string(),
  total_remaining: z.number(),
  years: z.array(z.object({ enrollment_id: z.number(), academic_year: z.string(), remaining: z.number() })),
  siblings: z.array(z.object({ student_id: z.number(), name: z.string(), remaining: z.number() })),
  guardians: z.array(z.object({ name: z.string(), relationship: z.string(), phone: z.string().nullish() })),
  events: z.array(CollectionEventSchema),
})

export type CollectionEvent = z.infer<typeof CollectionEventSchema>
export type CollectionFile = z.infer<typeof CollectionFileSchema>
export type CollectionKind = CollectionEvent["kind"]
export type CollectionChannel = NonNullable<CollectionEvent["channel"]>

export interface CollectionEventInput {
  kind: CollectionKind
  channel?: CollectionChannel
  note?: string
  amount?: number
  due_on?: string
}

export const CHANNEL_LABELS: Record<CollectionChannel, string> = {
  call: "Appel",
  whatsapp: "WhatsApp",
  meeting: "Rencontre",
  letter: "Courrier",
}

export const PROMISE_LABELS: Record<NonNullable<CollectionEvent["promise_state"]>, string> = {
  open: "En cours",
  kept: "Tenue",
  broken: "Non tenue",
  withdrawn: "Retirée",
}

const RELATIONSHIPS: Record<string, string> = { father: "Père", mother: "Mère", guardian: "Tuteur" }

export function relationshipLabel(value: string): string {
  return RELATIONSHIPS[value] ?? "Responsable"
}

/** Date ISO en jj/mm/aaaa, sans passer par un fuseau horaire. */
export function frenchDate(iso: string): string {
  return iso.slice(0, 10).split("-").reverse().join("/")
}
