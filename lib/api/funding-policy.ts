import { FundingPolicySchema, type FundingPolicy } from "@/lib/contracts/funding-policy"
import { apiFetch, safeValidate } from "./client"

const path = "/admin/funding/policy"

export const fundingPolicyApi = {
  get: async (): Promise<FundingPolicy> =>
    safeValidate(FundingPolicySchema, await apiFetch<unknown>(path), `GET ${path}`),
  update: async (data: FundingPolicy): Promise<FundingPolicy> =>
    safeValidate(FundingPolicySchema, await apiFetch<unknown>(path, {
      method: "PUT",
      body: JSON.stringify(FundingPolicySchema.parse(data)),
    }), `PUT ${path}`),
}
