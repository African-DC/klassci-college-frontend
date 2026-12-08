import { z } from "zod"

/** Servi uniquement avec `payments:read:all` : la dette se lit toutes caisses confondues. */
const amounts = {
  remaining: z.number(),
  overdue: z.number(),
  buckets: z.array(z.number()),
  not_due: z.number(),
  unscheduled: z.number(),
}

export const AgingRowSchema = z.object({
  enrollment_id: z.number(),
  student_id: z.number(),
  student_name: z.string(),
  matricule: z.string().nullish(),
  class_id: z.number(),
  class_name: z.string(),
  oldest_due_date: z.string().nullish(),
  days_overdue: z.number().int(),
  follow_up: z.enum(["to_contact", "promise_broken", "promise_open", "contact_planned", "disputed"]).nullish(),
  follow_up_on: z.string().nullish(),
  ...amounts,
})

const AgingClassRowSchema = z.object({
  class_id: z.number(),
  class_name: z.string(),
  enrollments: z.number().int(),
  overdue_enrollments: z.number().int(),
  ...amounts,
})

export const AgingResponseSchema = z.object({
  computed_at: z.string(),
  has_grid: z.boolean(),
  bucket_labels: z.array(z.string()),
  items: z.array(AgingRowSchema),
  by_class: z.array(AgingClassRowSchema),
  totals: z.object({
    enrollments: z.number().int(),
    overdue_enrollments: z.number().int(),
    ...amounts,
  }),
  total: z.number().int(),
  page: z.number().int(),
  size: z.number().int(),
})

export type AgingRow = z.infer<typeof AgingRowSchema>
export type AgingClassRow = z.infer<typeof AgingClassRowSchema>
export type AgingResponse = z.infer<typeof AgingResponseSchema>

export const AGING_SCOPES = [
  { value: "overdue", label: "En retard" },
  { value: "todo", label: "À contacter" },
  { value: "waiting", label: "Promesses, rappels" },
  { value: "disputed", label: "Contestés" },
  { value: "open", label: "Tout reste à payer" },
] as const
export type AgingScope = (typeof AGING_SCOPES)[number]["value"]

const FOLLOW_UP_LABELS: Record<NonNullable<AgingRow["follow_up"]>, string> = {
  to_contact: "À contacter",
  promise_broken: "Promesse non tenue",
  promise_open: "Promesse",
  contact_planned: "Rappel",
  disputed: "Contesté",
}

/** « Promesse le 15/01 » ; vide quand la famille n'est pas en retard. */
export function followUpLabel(row: Pick<AgingRow, "follow_up" | "follow_up_on">): string {
  if (!row.follow_up) return ""
  const label = FOLLOW_UP_LABELS[row.follow_up]
  if (!row.follow_up_on || row.follow_up === "promise_broken") return label
  const [, month, day] = row.follow_up_on.split("-")
  return `${label} le ${day}/${month}`
}

export interface AgingFilters {
  academic_year_id: number
  class_id?: number
  search?: string
  scope: AgingScope
}

/** Ancienneté du plus vieux retard, en clair. */
export function delayLabel(row: Pick<AgingRow, "overdue" | "days_overdue">): string {
  if (row.overdue <= 0) return "Pas en retard"
  return row.days_overdue === 0 ? "Échu aujourd'hui" : `${row.days_overdue} j de retard`
}
