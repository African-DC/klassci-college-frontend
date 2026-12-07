import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useSpotlightSuggestions } from "./useSpotlightSuggestions"

const { suggestions } = vi.hoisted(() => ({ suggestions: vi.fn() }))
vi.mock("@/lib/api/search", () => ({ searchApi: { suggestions } }))
const base = { open: true, ready: true, permissions: ["enrollments:read", "enrollments:validate"], userId: "1", role: "admin", tenantId: "a", accessToken: "test-a" }
type Props = Parameters<typeof useSpotlightSuggestions>[0]

function setup(props: Props) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => <QueryClientProvider client={client}>{children}</QueryClientProvider>
  return { client, ...renderHook((p: Props) => useSpotlightSuggestions(p), { initialProps: props, wrapper }) }
}

describe("Spotlight dynamic suggestions", () => {
  beforeEach(() => { vi.stubEnv("NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH", "true"); suggestions.mockReset() })
  afterEach(() => vi.unstubAllEnvs())
  it("does not load without both rights or while closed", () => {
    const { result, rerender, unmount, client } = setup({ ...base, open: false })
    rerender({ ...base, permissions: ["enrollments:read"] })
    expect(result.current.reviewCount).toBeNull()
    expect(suggestions).not.toHaveBeenCalled()
    unmount()
    client.clear()
  })
  it("isolates tenant switches and preserves a confirmed zero", async () => {
    suggestions.mockResolvedValueOnce({ enrollment_review_count: 12 })
    suggestions.mockResolvedValueOnce({ enrollment_review_count: 0 })
    const { result, rerender, unmount, client } = setup(base)
    await waitFor(() => expect(result.current.reviewCount).toBe(12))
    rerender({ ...base, tenantId: "b", accessToken: "test-b" })
    expect(result.current.reviewCount).toBeNull()
    await waitFor(() => expect(result.current.reviewCount).toBe(0))
    expect(suggestions.mock.calls[1]?.[1]).toBe("test-b")
    rerender({ ...base, tenantId: "b", accessToken: "test-b", ready: false })
    expect(result.current.reviewCount).toBeNull()
    unmount()
    client.clear()
  })
  it("isolates the two aggregate scopes and hides revoked counts immediately", async () => {
    const permissions = [...base.permissions, "attendance:read", "admin:students:read"]
    suggestions.mockResolvedValueOnce({ enrollment_review_count: 12, attendance_absent_count: 3 })
    suggestions.mockResolvedValueOnce({ enrollment_review_count: null, attendance_absent_count: 0 })
    const { result, rerender, unmount, client } = setup({ ...base, permissions })
    await waitFor(() => expect(result.current.absenceCount).toBe(3))
    expect(result.current.reviewCount).toBe(12)
    rerender({ ...base, permissions: ["attendance:read", "admin:students:read"] })
    expect(result.current.reviewCount).toBeNull()
    expect(result.current.absenceCount).toBeNull()
    await waitFor(() => expect(result.current.absenceCount).toBe(0))
    rerender({ ...base, permissions: ["attendance:read"] })
    expect(result.current.absenceCount).toBeNull()
    expect(suggestions).toHaveBeenCalledTimes(2)
    unmount()
    client.clear()
  })
  it("requires school-wide grade scope and hides revoked counts", async () => {
    const permissions = ["grades:read", "grades:write", "admin:students:read"]
    suggestions.mockResolvedValueOnce({ enrollment_review_count: null, attendance_absent_count: null, pending_evaluation_count: 2 })
    const { result, rerender, unmount, client } = setup({ ...base, permissions })
    await waitFor(() => expect(result.current.pendingEvaluationCount).toBe(2))
    expect(result.current.reviewCount).toBeNull()
    expect(result.current.absenceCount).toBeNull()
    rerender({ ...base, permissions: ["grades:read", "grades:write"] })
    expect(result.current.pendingEvaluationCount).toBeNull()
    expect(suggestions).toHaveBeenCalledTimes(1)
    unmount()
    client.clear()
  })
  it("requires both financial rights and clears the count on revocation", async () => {
    const permissions = ["payments:read", "payments:read:all"]
    suggestions.mockResolvedValueOnce({ unpaid_fee_line_count: 2 })
    const { result, rerender, unmount, client } = setup({ ...base, permissions })
    await waitFor(() => expect(result.current.unpaidFeeLineCount).toBe(2))
    rerender({ ...base, permissions: ["payments:read"] })
    expect(result.current.unpaidFeeLineCount).toBeNull()
    expect(suggestions).toHaveBeenCalledTimes(1)
    unmount()
    client.clear()
  })
  it("hides failures rather than inventing zero", async () => {
    suggestions.mockRejectedValue(new Error("offline"))
    const { result, unmount, client } = setup(base)
    await waitFor(() => expect(suggestions).toHaveBeenCalledTimes(1))
    expect(result.current.reviewCount).toBeNull()
    unmount()
    client.clear()
  })
})
