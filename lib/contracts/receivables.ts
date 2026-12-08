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
  student_name: z.string(),
  matricule: z.string().nullish(),
  class_id: z.number(),
  class_name: z.string(),
  oldest_due_date: z.string().nullish(),
  days_overdue: z.number().int(),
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
export type AgingScope = "overdue" | "open"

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
