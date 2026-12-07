import { beforeEach, describe, expect, it, vi } from "vitest"

const apiFetch = vi.fn()
vi.mock("./client", async (importOriginal) => {
  const reel = await importOriginal<typeof import("./client")>()
  return { ...reel, apiFetch: (...args: unknown[]) => apiFetch(...args) }
})

import { paymentFundingSummaryApi } from "./payments-funding-summary"

const REPONSE = {
  organizations: [],
  totals: {
    payment_count: 0,
    total_recorded: 0,
    total_pending: 0,
    total_validated: 0,
    total_rejected: 0,
    total_cancelled: 0,
  },
}

describe("paymentFundingSummaryApi.get", () => {
  beforeEach(() => {
    apiFetch.mockReset()
    apiFetch.mockResolvedValue(REPONSE)
  })

  it("envoie l'année et les filtres du journal, sans pagination", async () => {
    await paymentFundingSummaryApi.get(12, {
      status: "completed",
      funding_organization_id: 4,
      fee_category_id: 9,
      date_from: "2026-10-01T00:00:00",
      page: 3,
      size: 25,
    })
    const url = apiFetch.mock.calls[0][0] as string
    const query = new URLSearchParams(url.split("?")[1])
    expect(url.startsWith("/payments/funding-summary?")).toBe(true)
    expect(query.get("academic_year_id")).toBe("12")
    expect(query.get("status")).toBe("completed")
    expect(query.get("funding_organization_id")).toBe("4")
    expect(query.get("fee_category_id")).toBe("9")
    expect(query.has("page")).toBe(false)
    expect(query.has("size")).toBe(false)
  })

  it("ignore les valeurs vides et omet l'année quand elle est absente", async () => {
    await paymentFundingSummaryApi.get(undefined, { search: "", status: undefined, class_id: 2 })
    const url = apiFetch.mock.calls[0][0] as string
    expect(url).toBe("/payments/funding-summary?class_id=2")
  })

  it("valide la réponse avant de la rendre", async () => {
    apiFetch.mockResolvedValueOnce({ organizations: [], totals: { payment_count: "x" } })
    await expect(paymentFundingSummaryApi.get(1, {})).rejects.toBeDefined()
  })
})
