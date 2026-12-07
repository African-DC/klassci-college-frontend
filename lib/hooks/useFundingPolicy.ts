"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import { fundingPolicyApi } from "@/lib/api/funding-policy"
import type { FundingPolicy } from "@/lib/contracts/funding-policy"

export function useFundingPolicy(enabled: boolean) {
  const { data: session, status } = useSession()
  const client = useQueryClient()
  const tenant = session?.tenantId ?? ""
  const user = session?.user?.id ?? ""
  const key = ["funding-policy", tenant, user] as const
  const available = enabled && status === "authenticated" && !session?.error && Boolean(tenant && user)
  const query = useQuery({
    queryKey: key,
    queryFn: fundingPolicyApi.get,
    enabled: available,
    gcTime: 0,
    retry: false,
  })
  const update = useMutation({
    mutationFn: (data: FundingPolicy) => {
      if (!available) throw new Error("Session indisponible")
      return fundingPolicyApi.update(data)
    },
    onSuccess: (data) => {
      client.setQueryData(key, data)
      void client.invalidateQueries({ queryKey: key })
      void client.invalidateQueries({ queryKey: ["payment-methods"] })
    },
  })
  return { query, update }
}
