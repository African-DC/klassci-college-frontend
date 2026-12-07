import { z } from "zod"
import { apiFetch, apiFetchBlob, safeValidate } from "./client"
import {
  AllocationPreviewSchema,
  PaymentMethodListSchema,
  CashierOptionSchema,
  FinancialSummarySchema,
  PaymentSchema,
  type AllocationPreview,
  type CashierOption,
  type EnrollmentPaymentCreate,
  type FinancialSummary,
  type Payment,
  type PaymentCreate,
  type PaymentListParams,
  type PaymentAllocationInput,
  type PaymentReallocate,
  type PaymentMethodOption,
} from "@/lib/contracts/payment"
import { PaginatedResponseSchema, type PaginatedResponse } from "@/lib/contracts"

const PaginatedPaymentSchema = PaginatedResponseSchema(PaymentSchema)
const PaymentArraySchema = z.array(PaymentSchema)
const CashierArraySchema = z.array(CashierOptionSchema)
const JournalDimensionPageSchema = z.object({
  items: z.array(z.object({ id: z.number(), name: z.string(), detail: z.string().nullish() })),
  total: z.number(), page: z.number(), size: z.number(),
})
const FundingOptionPageSchema = z.object({
  items: z.array(z.object({ id: z.number(), name: z.string(), category_name: z.string() })),
  total: z.number(), page: z.number(), size: z.number(),
})

/** Sérialise les filtres d'écran en query string, en ignorant les vides. */
function toQuery(params: Record<string, string | number | boolean | undefined>): string {
  const query = new URLSearchParams(
    Object.entries(params)
      .filter(([, value]) => value !== undefined && value !== "")
      .map(([key, value]) => [key, String(value)]),
  ).toString()
  return query ? `?${query}` : ""
}

function unwrap(json: unknown): unknown {
  if (json !== null && typeof json === "object") {
    const obj = json as Record<string, unknown>
    if (obj.data !== undefined) return obj.data
    if (obj.items !== undefined) return obj.items
  }
  return json
}

function unwrapPayment(json: unknown): unknown {
  if (json !== null && typeof json === "object") {
    const obj = json as Record<string, unknown>
    if (obj.data !== undefined) return obj.data
  }
  return json
}

export const paymentsApi = {
  journalDimensions: async (kind: "classes" | "students", q: string, page: number,
    scope: { academic_year_id?: number; linked_year_only?: boolean; class_id?: number } = {}) => {
    const url = `/payments/journal-dimensions/${kind}${toQuery({ q, page, size: 25, ...scope })}`
    return safeValidate(JournalDimensionPageSchema, await apiFetch<unknown>(url), url)
  },
  fundingOptions: async (q: string, page: number, historical = false) => {
    const endpoint = historical ? "journal-funding-organizations" : "funding-organizations"
    const url = `/payments/${endpoint}${toQuery({ q, page, size: 25 })}`
    return safeValidate(FundingOptionPageSchema, await apiFetch<unknown>(url), url)
  },
  fundingDecision: async (id: number, decision: "validate" | "reject", reason: string): Promise<Payment> => {
    const url = `/payments/${id}/funding-${decision}`
    return safeValidate(PaymentSchema, unwrapPayment(await apiFetch<unknown>(url, {
      method: "POST", body: JSON.stringify({ reason }),
    })), url)
  },
  // Les moyens de paiement que l'utilisateur courant peut reellement saisir.
  // Croise ce que l'ecole accepte et ce que son profil autorise : le selecteur
  // se remplit d'ici plutot que d'une liste figee, pour ne jamais proposer un
  // choix qui sera refuse a l'enregistrement.
  myMethods: async (): Promise<PaymentMethodOption[]> => {
    const json = await apiFetch<unknown>("/payments/methods")
    return safeValidate(PaymentMethodListSchema, json, "GET /payments/methods").items
  },

  // Liste paginée des paiements
  list: async (params: PaymentListParams = {}): Promise<PaginatedResponse<Payment>> => {
    const json = await apiFetch<unknown>(`/payments${toQuery(params)}`)
    if (Array.isArray(json)) {
      const arr = safeValidate(PaymentArraySchema, json, "GET /payments")
      return { items: arr, total: arr.length, page: 1, size: arr.length, total_pages: 1 }
    }
    return safeValidate(
      PaginatedPaymentSchema,
      json,
      "GET /payments",
    ) as PaginatedResponse<Payment>
  },

  // LEGACY — Créer un paiement ciblant un frais spécifique
  // Préférer `recordOnEnrollment` (auto-allocation prioritaire).
  create: async (data: PaymentCreate): Promise<Payment> => {
    const json = await apiFetch<unknown>("/payments", {
      method: "POST",
      body: JSON.stringify(data),
    })
    return safeValidate(PaymentSchema, unwrapPayment(json), "POST /payments")
  },

  // NEW — Versement caissier Wave-style (auto-alloué par priorité)
  //
  // `allocations` ne part que s'il porte quelque chose. Une liste vide dirait
  // au serveur « le caissier a nommé les frais » alors qu'il n'a rien nommé :
  // on laisse le champ absent pour garder la cascade automatique par défaut.
  recordOnEnrollment: async (
    enrollmentId: number,
    data: EnrollmentPaymentCreate,
  ): Promise<Payment> => {
    const { allocations, ...reste } = data
    const body =
      allocations && allocations.length > 0 ? { ...reste, allocations } : reste
    const json = await apiFetch<unknown>(`/enrollments/${enrollmentId}/payments`, {
      method: "POST",
      body: JSON.stringify(body),
    })
    return safeValidate(
      PaymentSchema,
      unwrapPayment(json),
      `POST /enrollments/${enrollmentId}/payments`,
    )
  },

  // NEW — Preview de l'allocation avant submit (read-only)
  //
  // POST sur une lecture : la répartition est une liste, elle appartient au
  // corps. Rien n'est écrit. C'est ce même appel qui calcule la répartition
  // nommée par le caissier : l'écran affiche la réponse au lieu de refaire le
  // calcul de son côté.
  previewAllocation: async (
    enrollmentId: number,
    amount: number,
    allocations?: PaymentAllocationInput[],
  ): Promise<AllocationPreview> => {
    const json = await apiFetch<unknown>(
      `/enrollments/${enrollmentId}/payments/preview`,
      {
        method: "POST",
        body: JSON.stringify({
          amount,
          ...(allocations && allocations.length > 0 ? { allocations } : {}),
        }),
      },
    )
    return safeValidate(
      AllocationPreviewSchema,
      unwrap(json),
      `POST /enrollments/${enrollmentId}/payments/preview`,
    )
  },

  // NEW — Historique paiements d'une inscription (Payment.enrollment_id direct)
  listByEnrollment: async (enrollmentId: number): Promise<Payment[]> => {
    const json = await apiFetch<unknown>(`/enrollments/${enrollmentId}/payments`)
    const arr = Array.isArray(json) ? json : []
    return safeValidate(
      PaymentArraySchema,
      arr,
      `GET /enrollments/${enrollmentId}/payments`,
    )
  },

  // Récupérer un paiement par ID
  getById: async (id: number): Promise<Payment> => {
    const json = await apiFetch<unknown>(`/payments/${id}`)
    return safeValidate(PaymentSchema, unwrapPayment(json), `GET /payments/${id}`)
  },

  // LEGACY — paiements d'un élève via /payments/student/{enrollment_id}
  // Préférer `listByEnrollment` qui utilise le nouveau path REST nested.
  getStudentPayments: async (enrollmentId: number): Promise<Payment[]> => {
    const json = await apiFetch<unknown>(`/payments/student/${enrollmentId}`)
    const arr = Array.isArray(json) ? json : []
    return safeValidate(
      PaymentArraySchema,
      arr,
      `GET /payments/student/${enrollmentId}`,
    )
  },

  // Valider un paiement (pending → completed)
  validate: async (id: number): Promise<Payment> => {
    const json = await apiFetch<unknown>(`/payments/${id}/validate`, { method: "POST" })
    return safeValidate(
      PaymentSchema,
      unwrapPayment(json),
      `POST /payments/${id}/validate`,
    )
  },

  // Annuler un paiement (cascade DELETE allocations + recompute fees)
  cancel: async (id: number, reason: string): Promise<Payment> => {
    const json = await apiFetch<unknown>(`/payments/${id}/cancel`, {
      method: "POST",
      body: JSON.stringify({ reason }),
    })
    return safeValidate(
      PaymentSchema,
      unwrapPayment(json),
      `POST /payments/${id}/cancel`,
    )
  },

  /**
   * Deplacer une imputation vers le bon frais, sans toucher au versement.
   *
   * Le versement garde son montant, sa date et son caissier : la caisse n'est
   * pas touchee. C'est ce qui distingue ce geste de l'annulation, et ce qui
   * fait qu'il n'a pas a etre aussi rare qu'elle.
   */
  reallocate: async (id: number, body: PaymentReallocate): Promise<Payment> => {
    const json = await apiFetch<unknown>(`/payments/${id}/reallocate`, {
      method: "POST",
      body: JSON.stringify(body),
    })
    return safeValidate(PaymentSchema, unwrapPayment(json), `POST /payments/${id}/reallocate`)
  },

  // Résumé financier (KPIs dashboard)
  /**
   * Les chiffres du bandeau, sur le perimetre de l'ecran.
   *
   * Les memes criteres que la liste : sans eux, filtrer sur « Annule »
   * laissait le bandeau annoncer tout l'argent de l'annee au-dessus d'un
   * tableau qui en montrait trois.
   */
  getSummary: async (
    academicYearId?: number,
    filtres?: PaymentListParams,
  ): Promise<FinancialSummary> => {
    const p = new URLSearchParams()
    if (academicYearId) p.set("academic_year_id", String(academicYearId))
    for (const [cle, valeur] of Object.entries(filtres ?? {})) {
      if (valeur !== undefined && valeur !== null && valeur !== "") p.set(cle, String(valeur))
    }
    const query = p.toString() ? `?${p.toString()}` : ""
    const json = await apiFetch<unknown>(`/payments/summary${query}`)
    return safeValidate(
      FinancialSummarySchema,
      unwrapPayment(json),
      "GET /payments/summary",
    )
  },

  // Télécharger le reçu PDF
  downloadReceipt: async (id: number): Promise<Blob> => {
    return apiFetchBlob(`/payments/${id}/receipt`)
  },

  // Les encaisseurs proposables dans le filtre « Encaissé par ».
  // Un caissier cloisonné ne reçoit que lui-même : le filtre ne peut de toute
  // façon rien lui montrer des autres guichets.
  listCashiers: async (): Promise<CashierOption[]> => {
    const json = await apiFetch<unknown>("/payments/cashiers")
    return safeValidate(CashierArraySchema, unwrap(json), "GET /payments/cashiers")
  },

  // Bordereau comptable de la date, toutes années scolaires confondues.
  // Ce document signé est DISTINCT de l'export filtrable du journal.
  downloadDailyCashBook: (day: string): Promise<Blob> =>
    apiFetchBlob(`/payments/daily-cash-book${toQuery({ date: day })}`),

  // Journal des versements, mêmes filtres que la liste affichée. Le
  // cloisonnement est appliqué par le serveur : l'export ne peut pas montrer
  // plus que l'écran.
  downloadJournal: (
    params: PaymentListParams = {},
    format: "pdf" | "xlsx" | "csv" = "pdf",
  ): Promise<Blob> => {
    // La pagination reste à l'écran : un journal se lit en entier, et un
    // document qui ne couvrirait que la page affichée annoncerait un total
    // faux sans le dire.
    const filters: Record<string, string | number | boolean | undefined> = { format }
    for (const [key, value] of Object.entries(params)) {
      if (key !== "page" && key !== "size") filters[key] = value as string | number | boolean | undefined
    }
    return apiFetchBlob(`/payments/export${toQuery(filters)}`)
  },
}
