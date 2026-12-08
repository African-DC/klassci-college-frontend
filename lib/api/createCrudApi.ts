import { z } from "zod"
import { apiFetch, safeValidate } from "./client"
import { PaginatedResponseSchema, type PaginatedResponse } from "@/lib/contracts"
import type { ArchivableEntity } from "@/lib/contracts/archive"
import { archiveApi } from "./archive"

export interface CrudApi<T, TCreate, TUpdate> {
  list: (params?: Record<string, unknown>) => Promise<PaginatedResponse<T>>
  getById: (id: number) => Promise<T>
  create: (data: TCreate) => Promise<T>
  update: (id: number, data: TUpdate) => Promise<T>
  /** Supprime, ou met à la corbeille pour une fiche qui en a une. Le motif est facultatif. */
  remove: (id: number, reason?: string) => Promise<void>
  /** Présent pour une fiche qui passe par la corbeille : l'écran le lit pour son message. */
  corbeille?: ArchivableEntity
}

export interface CrudApiOptions {
  corbeille?: ArchivableEntity
}

// Extrait l'item de la réponse API, qu'elle soit { data: T } ou T directement
function unwrapResponse<T>(res: unknown): T {
  if (res !== null && typeof res === "object" && "data" in res && (res as Record<string, unknown>).data !== undefined) {
    return (res as Record<string, unknown>).data as T
  }
  return res as T
}

export function createCrudApi<T, TCreate, TUpdate>(
  basePath: string,
  schema: z.ZodType<T>,
  options: CrudApiOptions = {},
): CrudApi<T, TCreate, TUpdate> {
  const PaginatedSchema = PaginatedResponseSchema(schema)
  const ArraySchema = z.array(schema)
  const { corbeille } = options

  return {
    list: async (params: Record<string, unknown> = {}): Promise<PaginatedResponse<T>> => {
      const query = new URLSearchParams()
      Object.entries(params).forEach(([key, value]) => {
        if (value !== undefined && value !== "") {
          query.set(key, String(value))
        }
      })
      const json = await apiFetch<PaginatedResponse<T> | T[]>(
        `${basePath}?${query.toString()}`,
      )
      if (Array.isArray(json)) {
        const data = safeValidate(ArraySchema, json, basePath)
        return { items: data, total: data.length, page: 1, size: data.length, total_pages: 1 }
      }
      return safeValidate(PaginatedSchema, json, basePath) as PaginatedResponse<T>
    },

    getById: async (id: number): Promise<T> => {
      const res = await apiFetch<unknown>(`${basePath}/${id}`)
      return safeValidate(schema, unwrapResponse<T>(res), `${basePath}/${id}`)
    },

    create: async (data: TCreate): Promise<T> => {
      const res = await apiFetch<unknown>(basePath, {
        method: "POST",
        body: JSON.stringify(data),
      })
      return safeValidate(schema, unwrapResponse<T>(res), `POST ${basePath}`)
    },

    update: async (id: number, data: TUpdate): Promise<T> => {
      const res = await apiFetch<unknown>(`${basePath}/${id}`, {
        method: "PATCH",
        body: JSON.stringify(data),
      })
      return safeValidate(schema, unwrapResponse<T>(res), `PATCH ${basePath}/${id}`)
    },

    // Une fiche qui a une corbeille n'a plus de suppression définitive ici : le
    // DELETE exigerait un motif que ce geste ne demande pas.
    remove: async (id: number, reason?: string): Promise<void> => {
      if (corbeille) {
        await archiveApi.archive(corbeille, id, reason)
        return
      }
      await apiFetch(`${basePath}/${id}`, { method: "DELETE" })
    },

    corbeille,
  }
}
