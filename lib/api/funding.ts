import {
  FundingCategoryPageSchema,
  FundingCategorySchema,
  FundingOrganizationPageSchema,
  FundingOrganizationSchema,
  type FundingCategoryInput,
  type FundingFilters,
  type FundingKind,
  type FundingOrganizationInput,
} from "@/lib/contracts/funding"
import { apiFetch, safeValidate } from "./client"

function path(kind: FundingKind, filters: FundingFilters, page: number) {
  const params = new URLSearchParams({ page: String(page), size: "25" })
  if (filters.q) params.set("q", filters.q)
  if (filters.active !== undefined) params.set("active", String(filters.active))
  if (filters.category_id !== undefined) params.set("category_id", String(filters.category_id))
  return `/admin/funding/${kind}?${params}`
}

export const fundingApi = {
  categories: async (filters: FundingFilters, page: number) => {
    const url = path("categories", filters, page)
    return safeValidate(FundingCategoryPageSchema, await apiFetch<unknown>(url), url)
  },
  organizations: async (filters: FundingFilters, page: number) => {
    const url = path("organizations", filters, page)
    return safeValidate(FundingOrganizationPageSchema, await apiFetch<unknown>(url), url)
  },
  saveCategory: async (data: FundingCategoryInput, id?: number) => {
    const { code, ...changes } = data
    const url = id === undefined ? "/admin/funding/categories" : `/admin/funding/categories/${id}`
    const json = await apiFetch<unknown>(url, {
      method: id === undefined ? "POST" : "PUT",
      body: JSON.stringify(id === undefined ? { code, ...changes } : changes),
    })
    return safeValidate(FundingCategorySchema, json, url)
  },
  saveOrganization: async (data: FundingOrganizationInput, id?: number) => {
    const { code, ...changes } = data
    const url = id === undefined ? "/admin/funding/organizations" : `/admin/funding/organizations/${id}`
    const json = await apiFetch<unknown>(url, {
      method: id === undefined ? "POST" : "PUT",
      body: JSON.stringify(id === undefined ? { code, ...changes } : changes),
    })
    return safeValidate(FundingOrganizationSchema, json, url)
  },
  setActive: async (kind: FundingKind, id: number, active: boolean) => {
    const url = `/admin/funding/${kind}/${id}/status`
    const json = await apiFetch<unknown>(url, {
      method: "PATCH",
      body: JSON.stringify({ active }),
    })
    return kind === "categories"
      ? safeValidate(FundingCategorySchema, json, url)
      : safeValidate(FundingOrganizationSchema, json, url)
  },
}
