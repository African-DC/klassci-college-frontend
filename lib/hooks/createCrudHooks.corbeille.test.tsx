import { beforeEach, describe, expect, it, vi } from "vitest"
import type { ReactNode } from "react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { act, renderHook, waitFor } from "@testing-library/react"
import { toast } from "sonner"
import type { CrudApi } from "@/lib/api/createCrudApi"
import { createCrudHooks } from "./createCrudHooks"
import { restaurerFiche } from "./useArchive"

const { push } = vi.hoisted(() => ({ push: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }))
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))
vi.mock("./useArchive", () => ({ invalidateCorbeille: vi.fn(), restaurerFiche: vi.fn(async () => undefined) }))
vi.mock("./useDashboard", () => ({ dashboardKeys: { summary: ["dashboard", "summary"] } }))

type Fiche = { id: number }

function apiDe(corbeille?: "student"): CrudApi<Fiche, unknown, unknown> {
  return {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    remove: vi.fn(async () => undefined),
    corbeille,
  }
}

function enveloppe() {
  const client = new QueryClient({ defaultOptions: { mutations: { retry: false } } })
  return function Enveloppe({ children }: { children: ReactNode }) {
    return (
    <QueryClientProvider client={client}>{children}</QueryClientProvider>
  )
  }
}

const libelles = { created: "Élève créé", updated: "Élève mis à jour", deleted: "Élève supprimé" }

/**
 * Le geste « Supprimer » d'une liste : avec corbeille, il met la fiche de côté et
 * propose d'annuler ; sans corbeille, il supprime et le dit simplement.
 */
describe("useDelete avec corbeille", () => {
  beforeEach(() => {
    vi.mocked(toast.success).mockClear()
    push.mockClear()
  })

  it("met la fiche à la corbeille et propose d'annuler", async () => {
    const api = apiDe("student")
    const { useDelete } = createCrudHooks<Fiche, unknown, unknown>("students", api, libelles)
    const { result } = renderHook(() => useDelete(), { wrapper: enveloppe() })

    await act(async () => {
      result.current.mutate({ id: 3 })
    })

    await waitFor(() =>
      expect(toast.success).toHaveBeenCalledWith("Dossier mis à la corbeille", expect.any(Object)),
    )
    expect(api.remove).toHaveBeenCalledWith(3, undefined)
  })

  it("le bouton Annuler restaure la fiche depuis la corbeille", async () => {
    const api = apiDe("student")
    const { useDelete } = createCrudHooks<Fiche, unknown, unknown>("students", api, libelles)
    const { result } = renderHook(() => useDelete(), { wrapper: enveloppe() })

    await act(async () => {
      result.current.mutate({ id: 3 })
    })
    await waitFor(() => expect(toast.success).toHaveBeenCalled())

    const options = vi.mocked(toast.success).mock.calls[0][1] as unknown as { action: { onClick: () => void } }
    options.action.onClick()

    expect(restaurerFiche).toHaveBeenCalledWith(expect.anything(), "student", 3)
  })

  it("le bouton Ouvrir la corbeille mène à l'écran de corbeille", async () => {
    const api = apiDe("student")
    const { useDelete } = createCrudHooks<Fiche, unknown, unknown>("students", api, libelles)
    const { result } = renderHook(() => useDelete(), { wrapper: enveloppe() })

    await act(async () => {
      result.current.mutate({ id: 3 })
    })
    await waitFor(() => expect(toast.success).toHaveBeenCalled())

    const options = vi.mocked(toast.success).mock.calls[0][1] as unknown as { cancel: { onClick: () => void } }
    options.cancel.onClick()

    expect(push).toHaveBeenCalledWith("/admin/archive")
  })

  it("sans corbeille, supprime et annonce une suppression simple", async () => {
    const api = apiDe()
    const { useDelete } = createCrudHooks<Fiche, unknown, unknown>("classes", api, {
      ...libelles,
      deleted: "Classe supprimée",
    })
    const { result } = renderHook(() => useDelete(), { wrapper: enveloppe() })

    await act(async () => {
      result.current.mutate({ id: 12 })
    })

    await waitFor(() => expect(toast.success).toHaveBeenCalledWith("Classe supprimée"))
    expect(api.remove).toHaveBeenCalledWith(12, undefined)
    expect(vi.mocked(toast.success).mock.calls.some((c) => String(c[0]).includes("corbeille"))).toBe(false)
  })
})
