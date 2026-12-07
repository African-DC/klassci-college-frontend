import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vitest"

const mocks = vi.hoisted(() => ({ allowed: false, fetch: vi.fn() }))
vi.mock("next-auth/react", () => ({
  useSession: () => ({
    status: "authenticated",
    data: { tenantId: "local", user: { id: "42", role: "super_admin" }, accessToken: "synthetic" },
  }),
}))
vi.mock("@/lib/hooks/usePermissions", () => ({
  usePermissions: () => ({ has: () => mocks.allowed, isLoading: false, isFetching: false }),
}))
vi.mock("@/lib/api/client", async importOriginal => ({
  ...await importOriginal<typeof import("@/lib/api/client")>(),
  apiFetch: mocks.fetch,
}))

import { SpotlightPilotCard } from "./SpotlightPilotCard"

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return { client, ...render(<QueryClientProvider client={client}><SpotlightPilotCard slug="school-a" /></QueryClientProvider>) }
}

describe("Spotlight pilot confirmation", () => {
  beforeEach(() => {
    mocks.allowed = false
    mocks.fetch.mockReset()
  })

  it("does not read configuration without the dedicated permission", () => {
    const view = setup()
    expect(screen.queryByText("Spotlight 360")).not.toBeInTheDocument()
    expect(mocks.fetch).not.toHaveBeenCalled()
    view.unmount()
    view.client.clear()
  })

  it("requires explicit confirmation with the expected state and a reason", async () => {
    mocks.allowed = true
    mocks.fetch.mockResolvedValueOnce({ remote_enabled: false })
    mocks.fetch.mockResolvedValue({ remote_enabled: true })
    const view = setup()
    fireEvent.click(await screen.findByRole("button", { name: "Activer Spotlight" }))
    const confirm = screen.getByRole("button", { name: "Confirmer" })
    expect(confirm).toBeDisabled()
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    fireEvent.change(screen.getByLabelText("Motif de la modification"), { target: { value: "Pilot approved" } })
    fireEvent.click(confirm)
    await waitFor(() => expect(mocks.fetch).toHaveBeenCalledWith("/super-admin/tenants/school-a/spotlight", expect.objectContaining({
      method: "PATCH",
      body: JSON.stringify({ expected_enabled: false, remote_enabled: true, reason: "Pilot approved" }),
      headers: { Authorization: "Bearer synthetic" },
    })))
    await screen.findByRole("button", { name: "Désactiver Spotlight" })
    view.unmount()
    view.client.clear()
  })
})
