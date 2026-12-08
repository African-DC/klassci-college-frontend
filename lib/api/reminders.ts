import {
  ReminderListSchema,
  ReminderPolicySchema,
  ReminderPreviewSchema,
  ReminderQueuedSchema,
  type ReminderFilters,
  type ReminderList,
  type ReminderPolicy,
  type ReminderPreview,
  type ReminderQueued,
} from "@/lib/contracts/reminder"
import { apiFetch, safeValidate } from "./client"

const BASE = "/admin/reminders"

export const remindersApi = {
  policy: async (): Promise<ReminderPolicy> =>
    safeValidate(ReminderPolicySchema, await apiFetch<unknown>(`${BASE}/policy`), "GET /admin/reminders/policy"),

  updatePolicy: async (policy: ReminderPolicy): Promise<ReminderPolicy> => {
    const json = await apiFetch<unknown>(`${BASE}/policy`, { method: "PUT", body: JSON.stringify(policy) })
    return safeValidate(ReminderPolicySchema, json, "PUT /admin/reminders/policy")
  },

  preview: async (filters: ReminderFilters): Promise<ReminderPreview> => {
    const json = await apiFetch<unknown>(`${BASE}/preview`, { method: "POST", body: JSON.stringify(filters) })
    return safeValidate(ReminderPreviewSchema, json, "POST /admin/reminders/preview")
  },

  queue: async (filters: ReminderFilters): Promise<ReminderQueued> => {
    const json = await apiFetch<unknown>(BASE, { method: "POST", body: JSON.stringify(filters) })
    return safeValidate(ReminderQueuedSchema, json, "POST /admin/reminders")
  },

  list: async (studentId?: number): Promise<ReminderList> => {
    const json = await apiFetch<unknown>(`${BASE}?size=20${studentId ? `&student_id=${studentId}` : ""}`)
    return safeValidate(ReminderListSchema, json, "GET /admin/reminders")
  },
}
