import { z } from "zod"
import type { AgingFilters } from "./receivables"

export const ReminderPolicySchema = z.object({
  auto_enabled: z.boolean(),
  min_days_late: z.number().int(),
  min_amount: z.number().int(),
  gap_days: z.number().int(),
  send_from_hour: z.number().int(),
  send_until_hour: z.number().int(),
  message: z.string(),
  whatsapp_template_key: z.string().nullish(),
})

const REASONS = [
  "disputed", "promised", "contact_planned", "too_recent", "small_amount", "already_reminded", "payment_pending", "no_contact",
] as const

export const ReminderPreviewSchema = z.object({
  blocked: z.string().nullish(),
  students: z.number().int(),
  emails: z.number().int(),
  whatsapps: z.number().int(),
  amount: z.number(),
  exclusions: z.array(z.object({ reason: z.enum(REASONS), families: z.number().int() })),
  sample: z.string().nullish(),
})

export const ReminderQueuedSchema = z.object({ students: z.number().int(), messages: z.number().int() })

export const ReminderListSchema = z.object({
  items: z.array(z.object({
    id: z.number(),
    enrollment_id: z.number(),
    student_name: z.string(),
    parent_name: z.string(),
    channel: z.enum(["email", "whatsapp"]),
    status: z.enum(["queued", "sent", "skipped", "failed"]),
    amount: z.number(),
    outcome: z.string().nullish(),
    automatic: z.boolean(),
    created_at: z.string(),
    finished_at: z.string().nullish(),
  })),
  total: z.number().int(),
  page: z.number().int(),
  size: z.number().int(),
})

export type ReminderPolicy = z.infer<typeof ReminderPolicySchema>
export type ReminderPreview = z.infer<typeof ReminderPreviewSchema>
export type ReminderQueued = z.infer<typeof ReminderQueuedSchema>
export type ReminderList = z.infer<typeof ReminderListSchema>
export type ReminderRow = ReminderList["items"][number]
export type ReminderFilters = Omit<AgingFilters, "scope">

export const EXCLUSION_LABELS: Record<(typeof REASONS)[number], string> = {
  disputed: "Créance contestée",
  promised: "Promesse en cours",
  contact_planned: "Rappel déjà prévu",
  too_recent: "Retard trop récent",
  small_amount: "Montant sous le seuil",
  already_reminded: "Déjà relancé récemment",
  payment_pending: "Versement en attente de validation",
  no_contact: "Aucun responsable joignable",
}

export const REMINDER_STATUS_LABELS: Record<ReminderRow["status"], string> = {
  queued: "En file",
  sent: "Transmise",
  skipped: "Non envoyée",
  failed: "Échec",
}
