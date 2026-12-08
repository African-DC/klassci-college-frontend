import { z } from "zod"
import {
  AssignmentCountsSchema,
  BulkValidateResultSchema,
  EnrollmentSchema,
  FeeRegenerationResultSchema,
  FeeVariantOptionSchema,
  NewStudentSuggestionSchema,
} from "@/lib/contracts/enrollment"
import type {
  AssignmentCounts,
  BulkValidateResult,
  Enrollment,
  EnrollmentCreate,
  EnrollmentUpdate,
  FeeRegenerationResult,
  FeeVariantOption,
  NewEnrollment,
  NewStudentSuggestion,
  ReEnrollment,
} from "@/lib/contracts/enrollment"
import {
  DepositableFeeListSchema,
  InKindRosterSchema,
  type DepositableFee,
  type InKindRoster,
} from "@/lib/contracts/in-kind-roster"
import { createCrudApi } from "./createCrudApi"
import { apiFetch, safeValidate } from "./client"

const FeeVariantOptionListSchema = z.array(FeeVariantOptionSchema)

/**
 * `undefined` ne doit jamais quitter le frontend sur ce champ.
 *
 * `JSON.stringify` supprime les clés `undefined` : le champ disparaîtrait du
 * corps, et le serveur déduirait le profil alors que l'écran promettait de ne
 * rien affirmer. `null` part explicitement et dit « personne n'a tranché ».
 */
function withExplicitProfile<T extends { is_new_student?: boolean | null }>(payload: T) {
  return { ...payload, is_new_student: payload.is_new_student ?? null }
}

/**
 * Le motif de dérogation, là où le serveur le lit : en paramètre de requête.
 *
 * Il n'est pas dans le corps parce que ce corps est partagé avec la promotion
 * de masse, qui ne dérogera jamais. Vide, il ne part pas du tout : envoyer un
 * motif blanc reviendrait à demander une dérogation sans la justifier, et le
 * serveur la refuserait de toute façon.
 */
function overrideQuery(reason?: string | null): string {
  const motif = (reason ?? "").trim()
  return motif ? `?override_reason=${encodeURIComponent(motif)}` : ""
}

export const enrollmentsApi = {
  ...createCrudApi<Enrollment, EnrollmentCreate, EnrollmentUpdate>(
    "/enrollments",
    EnrollmentSchema,
    { corbeille: "enrollment" },
  ),

  /** Totaux des pastilles « Affectation » pour les mêmes filtres que la liste. */
  assignmentCounts: async (filters: Record<string, string | number>): Promise<AssignmentCounts> => {
    const query = new URLSearchParams()
    Object.entries(filters).forEach(([key, value]) => query.set(key, String(value)))
    const qs = query.toString()
    const data = await apiFetch<unknown>(`/enrollments/assignment-counts${qs ? `?${qs}` : ""}`)
    return safeValidate(AssignmentCountsSchema, data, "GET /enrollments/assignment-counts")
  },

  /**
   * Ce que la case « nouvel élève » doit afficher avant que le guichet ne tranche.
   *
   * Rend `suggested: null` tant que l'établissement n'a pas déclaré son
   * historique exploitable : l'écran n'a alors rien à pré-cocher et doit le
   * dire. L'endpoint vit avec les inscriptions et non sous `/admin` : son
   * sujet est l'inscription, et sa permission est `enrollments:create`.
   */
  newStudentSuggestion: async (
    studentId: number,
    academicYearId: number,
  ): Promise<NewStudentSuggestion> => {
    const path = `/enrollments/new-student-suggestion?student_id=${studentId}&academic_year_id=${academicYearId}`
    const data = await apiFetch<unknown>(path)
    return safeValidate(NewStudentSuggestionSchema, data, "GET /enrollments/new-student-suggestion")
  },

  createWithStudent: async (data: NewEnrollment, overrideReason?: string) => {
    const { type, ...payload } = data
    const res = await apiFetch<unknown>(
      `/enrollments/with-student${overrideQuery(overrideReason)}`,
      {
        method: "POST",
        body: JSON.stringify(withExplicitProfile(payload)),
      },
    )
    return safeValidate(EnrollmentSchema, res, "POST /enrollments/with-student")
  },

  reEnroll: async (data: ReEnrollment, overrideReason?: string) => {
    const { type, ...payload } = data
    const res = await apiFetch<unknown>(`/enrollments/re-enroll${overrideQuery(overrideReason)}`, {
      method: "POST",
      body: JSON.stringify(withExplicitProfile(payload)),
    })
    return safeValidate(EnrollmentSchema, res, "POST /enrollments/re-enroll")
  },

  getFeeVariants: async (classId: number): Promise<FeeVariantOption[]> => {
    const res = await apiFetch<unknown>(`/enrollments/fee-variants?class_id=${classId}`)
    return safeValidate(
      FeeVariantOptionListSchema,
      res,
      `GET /enrollments/fee-variants?class_id=${classId}`,
    )
  },

  validate: async (id: number) => {
    return apiFetch<Enrollment>(`/enrollments/${id}/validate`, { method: "POST" })
  },

  /**
   * Refabrique les frais d'une inscription à partir des tarifs en vigueur.
   *
   * Le serveur remplace les lignes qui ne portent aucun versement et conserve
   * les autres : c'est lui qui compte, et sa phrase s'affiche telle quelle.
   */
  regenerateFees: async (enrollmentId: number): Promise<FeeRegenerationResult> => {
    const json = await apiFetch<unknown>(`/admin/enrollments/${enrollmentId}/regenerate-fees`, {
      method: "POST",
    })
    return safeValidate(
      FeeRegenerationResultSchema,
      json,
      `POST /admin/enrollments/${enrollmentId}/regenerate-fees`,
    )
  },

  depositInKind: async (enrollmentId: number, feeId: number) => {
    return apiFetch(`/enrollments/${enrollmentId}/fees/${feeId}/in-kind-deposit`, {
      method: "PATCH",
    })
  },

  /**
   * Le depot etait une erreur : la ligne redevient due.
   *
   * Ce geste manquait, et un depot pose par erreur devait etre corrige a la
   * main dans la base. C'est lui qui rend la saisie en lot acceptable : on
   * peut se tromper sur une case parmi quarante.
   */
  cancelInKindDeposit: async (enrollmentId: number, feeId: number) => {
    return apiFetch(`/enrollments/${enrollmentId}/fees/${feeId}/in-kind-deposit`, {
      method: "DELETE",
    })
  },

  /**
   * Les articles deposables de cette inscription, sans aucun montant.
   *
   * Ce que lit la fiche pour qui inscrit sans lire la caisse. Le detail des
   * frais est fait de sommes, donc ferme a l'educateur : la fiche lui montrait
   * une porte close la ou il a le droit de declarer un depot.
   */
  depositableFees: async (enrollmentId: number): Promise<DepositableFee[]> => {
    const json = await apiFetch<unknown>(`/enrollments/${enrollmentId}/in-kind-fees`)
    return safeValidate(
      DepositableFeeListSchema,
      json,
      `GET /enrollments/${enrollmentId}/in-kind-fees`,
    ).items
  },

  /** La classe entiere, avec ce qu'il reste a renseigner sur chaque eleve. */
  inKindRoster: async (classId: number, academicYearId: number): Promise<InKindRoster> => {
    const path = `/enrollments/in-kind-roster?class_id=${classId}&academic_year_id=${academicYearId}`
    const json = await apiFetch<unknown>(path)
    return safeValidate(InKindRosterSchema, json, "GET /enrollments/in-kind-roster")
  },

  /** Valide une liste d'inscriptions ; un refus n'arrete pas les autres. */
  bulkValidate: async (ids: number[]): Promise<BulkValidateResult> => {
    const res = await apiFetch<unknown>("/enrollments/bulk-validate", {
      method: "POST",
      body: JSON.stringify({ enrollment_ids: ids }),
    })
    return safeValidate(BulkValidateResultSchema, res, "POST /enrollments/bulk-validate")
  },
}
