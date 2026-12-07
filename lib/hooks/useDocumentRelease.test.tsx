import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"

const { useSession, status } = vi.hoisted(() => ({
  useSession: vi.fn(),
  status: vi.fn(),
}))
vi.mock("next-auth/react", () => ({ useSession }))
vi.mock("@/lib/api/document-release", () => ({ documentReleaseApi: { status } }))

import { documentReleaseKeys, useDocumentReleaseStatus } from "./useDocumentRelease"

describe("document release session scope", () => {
  it("does not reuse release amounts for identical pupil IDs in other tenants", async () => {
    const session = (tenantId: string) => ({
      status: "authenticated",
      data: { tenantId, user: { id: "1", role: "admin" }, accessToken: tenantId },
    })
    useSession.mockReturnValue(session("school-a"))
    status.mockReset()
    status.mockResolvedValueOnce({ blocked: true, late_amount: 75000 })
    let resolveSecond: (value: unknown) => void = () => {}
    status.mockImplementationOnce(() => new Promise(resolve => { resolveSecond = resolve }))
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { result, rerender, unmount } = renderHook(() => useDocumentReleaseStatus(42), { wrapper })
    await waitFor(() => expect(result.current.data?.late_amount).toBe(75000))
    useSession.mockReturnValue(session("school-b"))
    rerender()
    expect(result.current.data).toBeUndefined()
    await waitFor(() => expect(status).toHaveBeenCalledTimes(2))
    expect(status.mock.calls[1][1]).toBe("school-b")
    expect(status.mock.calls[1][2]).toBeInstanceOf(AbortSignal)
    resolveSecond({ blocked: false, late_amount: 0 })
    await waitFor(() => expect(result.current.data?.late_amount).toBe(0))
    expect(documentReleaseKeys.session(42, "school-b", "1", "admin").slice(0, 2)).toEqual(documentReleaseKeys.status(42))
    unmount()
    client.clear()
  })
})
