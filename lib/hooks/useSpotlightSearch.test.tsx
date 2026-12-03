import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useSpotlightSearch } from "./useSpotlightSearch"

const { find } = vi.hoisted(() => ({ find: vi.fn() }))
vi.mock("@/lib/api/search", () => ({ searchApi: { find } }))

const base = {
  query: "6e A", open: true, ready: true,
  permissions: ["admin:classes:read", "admin:students:read"],
  userId: "1", role: "admin", tenantId: "school-a", accessToken: "fake-a",
}
type Props = Parameters<typeof useSpotlightSearch>[0]

function setup(props: Props) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, ...renderHook((p: Props) => useSpotlightSearch(p), { initialProps: props, wrapper }) }
}

describe("Spotlight remote scope and lifecycle", () => {
  beforeEach(() => { vi.stubEnv("NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH", "true"); find.mockReset() })
  afterEach(() => vi.unstubAllEnvs())

  it("sends only the requested class scope and suppresses unauthorized requests", async () => {
    find.mockResolvedValue({ results: [] })
    const { rerender, unmount, client } = setup({ ...base, types: ["class"] })
    await waitFor(() => expect(find).toHaveBeenCalledTimes(1))
    expect(find.mock.calls[0]?.[0]).toBe("6e A")
    expect(find.mock.calls[0]?.[2]).toBe("fake-a")
    expect(find.mock.calls[0]?.[3]).toEqual(["class"])
    rerender({ ...base, types: ["class"], permissions: ["admin:students:read"] })
    expect(find).toHaveBeenCalledTimes(1)
    unmount()
    client.clear()
  })

  it("cancels an obsolete request while debouncing the next search", async () => {
    let oldSignal: AbortSignal | undefined
    find.mockImplementationOnce((_q: string, signal: AbortSignal) => {
      oldSignal = signal
      return new Promise(() => {})
    })
    find.mockResolvedValueOnce({ results: [] })
    const { result, rerender, unmount, client } = setup(base)
    await waitFor(() => expect(oldSignal).toBeDefined())
    rerender({ ...base, query: "3e B" })
    expect(result.current.waiting).toBe(true)
    expect(find).toHaveBeenCalledTimes(1)
    await waitFor(() => expect(oldSignal?.aborted).toBe(true))
    await waitFor(() => expect(find).toHaveBeenCalledTimes(2))
    expect(find.mock.calls[1]?.[0]).toBe("3e B")
    unmount()
    client.clear()
  })

  it("does not query when remote search is disabled", () => {
    vi.stubEnv("NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH", "false")
    const { result, unmount, client } = setup(base)
    expect(result.current.enabled).toBe(false)
    expect(find).not.toHaveBeenCalled()
    unmount()
    client.clear()
  })
})
