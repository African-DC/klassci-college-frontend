import { act, renderHook, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactNode } from "react"
import { describe, expect, it, vi } from "vitest"
import { permissionKeys, usePermissions } from "./usePermissions"

const { useSession, myPermissions } = vi.hoisted(() => ({
  useSession: vi.fn(),
  myPermissions: vi.fn(),
}))
vi.mock("next-auth/react", () => ({ useSession }))
vi.mock("@/lib/api/auth", () => ({ authApi: { myPermissions } }))

function session(tenantId: string, id: string, role = "admin") {
  return { status: "authenticated", data: { tenantId, user: { id, role }, accessToken: `token-${tenantId}-${id}-${role}` } }
}

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  return { client, ...renderHook(() => usePermissions(), { wrapper }) }
}

describe("session-scoped permissions", () => {
  it("separates tenants with the same user ID and cancels abandoned requests", async () => {
    myPermissions.mockReset()
    useSession.mockReturnValue(session("school-a", "1"))
    myPermissions.mockResolvedValueOnce(["admin:students:read"])
    const { result, rerender, unmount, client } = setup()
    await waitFor(() => expect(result.current.has("admin:students:read")).toBe(true))
    let signal: AbortSignal | undefined
    let resolveOld: (value: string[]) => void = () => {}
    myPermissions.mockImplementationOnce((_token: string, s: AbortSignal) => {
      signal = s
      return new Promise<string[]>(resolve => { resolveOld = resolve })
    })
    act(() => { void client.invalidateQueries({ queryKey: permissionKeys.current }) })
    await waitFor(() => expect(signal).toBeDefined())
    useSession.mockReturnValue(session("school-b", "1"))
    myPermissions.mockResolvedValueOnce(["attendance:read"])
    rerender()
    expect(result.current.permissions).toEqual([])
    await waitFor(() => expect(result.current.has("attendance:read")).toBe(true))
    expect(signal?.aborted).toBe(true)
    act(() => resolveOld(["admin:students:read"]))
    expect(result.current.has("admin:students:read")).toBe(false)
    expect(myPermissions.mock.calls.at(-1)?.[0]).toBe("token-school-b-1-admin")
    unmount()
    client.clear()
  })

  it("isolates accounts and roles, fails closed after session errors", async () => {
    myPermissions.mockReset()
    useSession.mockReturnValue(session("school-a", "1"))
    myPermissions.mockResolvedValueOnce(["payments:read"])
    const { result, rerender, unmount, client } = setup()
    await waitFor(() => expect(result.current.has("payments:read")).toBe(true))
    useSession.mockReturnValue(session("school-a", "2", "teacher"))
    myPermissions.mockResolvedValueOnce(["grades:read"])
    rerender()
    expect(result.current.has("payments:read")).toBe(false)
    await waitFor(() => expect(result.current.has("grades:read")).toBe(true))
    useSession.mockReturnValue({ status: "authenticated", data: { ...session("school-a", "2", "teacher").data, error: "RefreshTokenError" } })
    rerender()
    expect(result.current.permissions).toEqual([])
    expect(myPermissions).toHaveBeenCalledTimes(2)
    unmount()
    client.clear()
  })

  it("keeps the invalidation prefix and never includes the token", () => {
    expect(permissionKeys.session("a", "42", "teacher")).toEqual([...permissionKeys.current, "a", "42", "teacher"])
  })
})
