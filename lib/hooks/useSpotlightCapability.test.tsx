import { renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

const { useSession, apiFetch } = vi.hoisted(() => ({ useSession: vi.fn(), apiFetch: vi.fn() }))
vi.mock("next-auth/react", () => ({ useSession }))
vi.mock("@/lib/api/client", () => ({ apiFetch }))

import { useSpotlightCapability } from "./useSpotlightCapability"

const session = (tenantId: string) => ({
  status: "authenticated",
  data: { tenantId, user: { id: "1", role: "admin" }, accessToken: tenantId },
})

function setup(open = true) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  const hook = renderHook((value: boolean) => useSpotlightCapability(value), { initialProps: open, wrapper })
  return { ...hook, client, dispose: () => { hook.unmount(); client.clear() } }
}

describe("Spotlight tenant capability", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH", "true")
    useSession.mockReturnValue(session("school-a"))
    apiFetch.mockReset()
  })
  afterEach(() => vi.unstubAllEnvs())

  it("does not read when closed or globally disabled", () => {
    const closed = setup(false)
    expect(closed.result.current.remoteEnabled).toBe(false)
    closed.dispose()
    vi.stubEnv("NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH", "false")
    const globalOff = setup()
    expect(globalOff.result.current.remoteEnabled).toBe(false)
    expect(apiFetch).not.toHaveBeenCalled()
    globalOff.dispose()
  })

  it("does not carry an enabled flag across tenants or failed refresh", async () => {
    apiFetch.mockResolvedValueOnce({ remote_enabled: true })
    apiFetch.mockResolvedValueOnce({ remote_enabled: false })
    const hook = setup()
    await waitFor(() => expect(hook.result.current.remoteEnabled).toBe(true))
    useSession.mockReturnValue(session("school-b"))
    hook.rerender(true)
    expect(hook.result.current.remoteEnabled).toBe(false)
    await waitFor(() => expect(apiFetch).toHaveBeenCalledTimes(2))
    expect(apiFetch.mock.calls[1][1]).toMatchObject({
      headers: { Authorization: "Bearer school-b" }, cache: "no-store",
    })
    expect(apiFetch.mock.calls[1][1].signal).toBeInstanceOf(AbortSignal)
    await waitFor(() => expect(hook.client.isFetching()).toBe(0))
    expect(hook.result.current.remoteEnabled).toBe(false)
    apiFetch.mockResolvedValueOnce({ remote_enabled: true })
    await hook.client.invalidateQueries({ queryKey: ["spotlight-capability"] })
    await waitFor(() => expect(hook.result.current.remoteEnabled).toBe(true))
    apiFetch.mockRejectedValueOnce(new Error("Unavailable"))
    await hook.client.invalidateQueries({ queryKey: ["spotlight-capability"] })
    await waitFor(() => expect(hook.result.current.remoteEnabled).toBe(false))
    hook.dispose()
  })

  it("rejects non-boolean activation and cancels obsolete session reads", async () => {
    let signal: AbortSignal | undefined
    apiFetch.mockImplementationOnce((_path, options) => {
      signal = options.signal
      return new Promise(() => {})
    })
    apiFetch.mockResolvedValueOnce({ remote_enabled: "true" })
    const hook = setup()
    await waitFor(() => expect(signal).toBeDefined())
    useSession.mockReturnValue(session("school-b"))
    hook.rerender(true)
    await waitFor(() => expect(signal?.aborted).toBe(true))
    await waitFor(() => expect(hook.client.isFetching()).toBe(0))
    expect(hook.result.current.remoteEnabled).toBe(false)
    hook.dispose()
  })
})
