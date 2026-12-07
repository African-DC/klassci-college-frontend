import { z } from "zod"
import { FamilyPaymentRawSchema, familyPaymentDetails } from "@/lib/contracts/family-payment"
import { UpcomingEnrollmentFeesSchema } from "@/lib/contracts/upcoming-enrollment"
import { normalizeScheduleEvent } from "@/lib/api/schedule-events"
import { dayToFr } from "@/lib/timetable/days"
import type { ScheduleEvent } from "@/lib/contracts/schedule-events"
import { apiFetch, apiFetchBlob, safeValidate } from "./client"
import { cashRemaining } from "@/lib/contracts/payment"
import { mapFeeStatus } from "./student-portal"
import {
  ParentDashboardSchema,
  ParentChildGradesResponseSchema,
  ParentChildBulletinsResponseSchema,
  type ParentDashboard,
  type ParentChildGradesResponse,
  type ParentChildFeesResponse,
  type ParentChildBulletinsResponse,
} from "@/lib/contracts/parent-portal"

// Le BE /parent/children/{id}/fees renvoie {student_id, enrollment_id,
// total_due, total_paid, fees:[{id, category_name, amount, status, payments}]}.
// On valide cette forme puis on la normalise vers le contrat UI.
const ParentFeeRawSchema = z.object({
  id: z.number(),
  category_name: z.string(),
  amount: z.coerce.number(),
  status: z.string(),
  paid_amount: z.coerce.number().nullish(),
  payments: z.array(FamilyPaymentRawSchema).default([]),
})
const ParentChildFeesRawSchema = z.object({
  student_id: z.number(),
  enrollment_id: z.number().nullable().optional(),
  total_due: z.coerce.number(),
  total_paid: z.coerce.number(),
  fees: z.array(ParentFeeRawSchema).default([]),
  upcoming: z.array(UpcomingEnrollmentFeesSchema).default([]),
})

const ChildTimetableRawSchema = z.object({
  student_id: z.number(),
  class_name: z.string(),
  slots: z.array(z.object({
    id: z.number(),
    day: z.string(),
    start_time: z.string(),
    end_time: z.string(),
    subject_name: z.string(),
    teacher_name: z.string(),
    room_name: z.string().nullish(),
  })),
  events: z.array(z.unknown()).nullish(),
})

export interface ChildTimetableSlot {
  id: number
  day: string
  start_time: string
  end_time: string
  subject_name: string
  teacher_name: string
  room_name: string | null
}

export interface ChildTimetableResponse {
  student_id: number
  class_name: string
  slots: ChildTimetableSlot[]
  events?: ScheduleEvent[]
}

// Extrait l'item de la réponse API, qu'elle soit { data: T } ou T directement
function unwrapResponse<T>(res: unknown): T {
  if (res !== null && typeof res === "object" && "data" in res && (res as Record<string, unknown>).data !== undefined) {
    return (res as Record<string, unknown>).data as T
  }
  return res as T
}

export const parentPortalApi = {
  // Dashboard — résumé de tous les enfants
  getDashboard: async (): Promise<ParentDashboard> => {
    const res = await apiFetch<unknown>("/parent/dashboard")
    return safeValidate(ParentDashboardSchema, unwrapResponse(res), "GET /parent/dashboard")
  },

  // Notes d'un enfant par trimestre
  getChildGrades: async (childId: number, trimester?: string): Promise<ParentChildGradesResponse> => {
    const params = trimester ? `?${new URLSearchParams({ trimester })}` : ""
    const res = await apiFetch<unknown>(`/parent/children/${childId}/grades${params}`)
    return safeValidate(ParentChildGradesResponseSchema, unwrapResponse(res), `GET /parent/children/${childId}/grades`)
  },

  // Frais d'un enfant — normalise la réponse BE vers le contrat UI.
  getChildFees: async (childId: number): Promise<ParentChildFeesResponse> => {
    const res = await apiFetch<unknown>(`/parent/children/${childId}/fees`)
    const raw = safeValidate(ParentChildFeesRawSchema, unwrapResponse(res), `GET /parent/children/${childId}/fees`)
    const fees = (raw.fees ?? []).map((f) => {
      const { paid, funding } = familyPaymentDetails(f.payments, f.paid_amount)
      return {
        id: f.id,
        category_name: f.category_name,
        total_amount: f.amount,
        paid_amount: paid,
        funding_payments: funding,
        remaining: cashRemaining(f.status, f.amount, paid),
        status: mapFeeStatus(f.status),
        last_payment_date: null,
      }
    })
    return {
      child_name: null,
      class_name: null,
      academic_year: null,
      total_expected: raw.total_due,
      total_paid: raw.total_paid,
      total_remaining: fees.reduce((sum, f) => sum + f.remaining, 0),
      fees,
      upcoming: raw.upcoming,
    }
  },

  // Bulletins d'un enfant
  getChildBulletins: async (childId: number): Promise<ParentChildBulletinsResponse> => {
    const res = await apiFetch<unknown>(`/parent/children/${childId}/bulletins`)
    return safeValidate(ParentChildBulletinsResponseSchema, unwrapResponse(res), `GET /parent/children/${childId}/bulletins`)
  },

  /**
   * Télécharger le bulletin d'un enfant en PDF.
   *
   * Passe par le portail parent, pas par `/reports/bulletins/{id}/pdf` :
   * cette route-là est gardée par `reports:read`, un droit qui ouvre les
   * bulletins de toute l'école et qu'un parent n'a pas. Le téléchargement
   * répondait donc 403 alors que le bulletin s'affichait bien. Ici, la garde
   * est le lien de filiation, d'où l'identifiant de l'enfant dans l'adresse.
   */
  downloadChildBulletinPdf: async (childId: number, bulletinId: number): Promise<Blob> => {
    return apiFetchBlob(`/parent/children/${childId}/bulletins/${bulletinId}/pdf`)
  },

  // Emploi du temps d'un enfant
  getChildTimetable: async (childId: number): Promise<ChildTimetableResponse> => {
    const res = await apiFetch<unknown>(`/parent/children/${childId}/timetable`)
    const raw = safeValidate(ChildTimetableRawSchema, unwrapResponse(res), `GET /parent/children/${childId}/timetable`)
    return {
      student_id: raw.student_id,
      class_name: raw.class_name,
      slots: raw.slots.map(slot => ({
        ...slot,
        day: dayToFr(slot.day),
        start_time: slot.start_time.slice(0, 5),
        end_time: slot.end_time.slice(0, 5),
        room_name: slot.room_name ?? null,
      })),
      events: (raw.events ?? []).map(normalizeScheduleEvent),
    }
  },
}
