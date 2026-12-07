"use client"

import { useInfiniteQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { fundingApi } from "@/lib/api/funding"
import type {
  FundingCategoryInput,
  FundingFilters,
  FundingKind,
  FundingOrganizationInput,
} from "@/lib/contracts/funding"
import { pageSuivante } from "./pagination"

export const fundingKeys = {
  all: ["funding-catalog"] as const,
  categories: (filters: FundingFilters) => ["funding-catalog", "categories", filters] as const,
  organizations: (filters: FundingFilters) => ["funding-catalog", "organizations", filters] as const,
}

export function useFundingCategories(filters: FundingFilters, enabled = true) {
  return useInfiniteQuery({
    queryKey: fundingKeys.categories(filters),
    queryFn: ({ pageParam }) => fundingApi.categories(filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => pageSuivante(last, pages.length),
    enabled,
  })
}

export function useFundingOrganizations(filters: FundingFilters, enabled = true) {
  return useInfiniteQuery({
    queryKey: fundingKeys.organizations(filters),
    queryFn: ({ pageParam }) => fundingApi.organizations(filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last, pages) => pageSuivante(last, pages.length),
    enabled,
  })
}

export function useFundingMutations() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: fundingKeys.all })
  const saveCategory = useMutation({
    mutationFn: ({ data, id }: { data: FundingCategoryInput; id?: number }) =>
      fundingApi.saveCategory(data, id),
    onSuccess: refresh,
  })
  const saveOrganization = useMutation({
    mutationFn: ({ data, id }: { data: FundingOrganizationInput; id?: number }) =>
      fundingApi.saveOrganization(data, id),
    onSuccess: refresh,
  })
  const setActive = useMutation({
    mutationFn: ({ kind, id, active }: { kind: FundingKind; id: number; active: boolean }) =>
      fundingApi.setActive(kind, id, active),
    onSuccess: refresh,
  })
  return { saveCategory, saveOrganization, setActive }
}
