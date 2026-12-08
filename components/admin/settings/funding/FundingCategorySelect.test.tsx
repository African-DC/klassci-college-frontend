/**
 * Sélecteur de catégorie : recherche, création sur place, états et erreurs.
 * Le réseau est remplacé par les hooks de TanStack Query ; le rendu et le
 * comportement de cmdk et de Radix Popover restent ceux de la prod.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactElement } from "react"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { FundingCategorySelect } from "./FundingCategorySelect"

function withClient(ui: ReactElement) {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{ui}</QueryClientProvider>
}

const h = vi.hoisted(() => ({
  categories: [] as { id: number; name: string; active: boolean }[],
  filters: [] as { q?: string }[],
  saveCategory: vi.fn(),
}))

vi.mock("@/components/shared/DataError", () => ({
  DataError: ({ message }: { message: string }) => <p role="alert">{message}</p>,
}))

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }))

vi.mock("@/lib/hooks/useScrollSentinel", () => ({ useScrollSentinel: () => () => {} }))

vi.mock("@/lib/hooks/useFundingCatalog", async () => {
  const { useMutation } = await import("@tanstack/react-query")
  const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
  return {
    useFundingCategories: (filters: { q?: string; active?: boolean }) => {
      h.filters.push(filters)
      const q = fold(filters.q ?? "")
      const items = h.categories.filter((c) => fold(c.name).includes(q) && (filters.active === undefined || c.active === filters.active))
      return {
        data: { pages: [{ items, total: items.length, page: 1, size: 25 }] },
        isLoading: false,
        isError: false,
        isFetching: false,
        hasNextPage: false,
        isFetchingNextPage: false,
        refetch: vi.fn(),
        fetchNextPage: vi.fn(),
      }
    },
    useFundingMutations: () => ({
      saveCategory: useMutation({ mutationFn: (args: unknown) => h.saveCategory(args) }),
      saveOrganization: { mutateAsync: vi.fn(), isPending: false },
      setActive: { mutateAsync: vi.fn(), isPending: false },
    }),
  }})

beforeAll(() => {
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver
  Element.prototype.scrollIntoView = vi.fn()
})

beforeEach(() => {
  h.categories = [{ id: 1, name: "Mairie", active: true }]
  h.filters = []
  h.saveCategory.mockReset()
})

function rendre(props: Partial<Parameters<typeof FundingCategorySelect>[0]> = {}) {
  const onChange = vi.fn()
  render(withClient(<FundingCategorySelect value={null} onChange={onChange} creatable {...props} />))
  const trigger = screen.getByRole("combobox")
  fireEvent.click(trigger)
  return { onChange, trigger, search: screen.getByLabelText("Rechercher une catégorie") }
}

/** Attend que la recherche différée ait rejoint la saisie : c'est là que « Créer » peut apparaître. */
async function attendreRecherche(texte: string) {
  await waitFor(() => expect(h.filters.at(-1)?.q).toBe(texte))
}

describe("FundingCategorySelect", () => {
  it("explique quoi taper quand aucune saisie n'est faite", () => {
    h.categories = []
    rendre()
    expect(screen.getByText("Tapez un nom pour créer une catégorie.")).toBeInTheDocument()
  })

  it("propose de créer la catégorie tapée et la sélectionne aussitôt", async () => {
    h.saveCategory.mockResolvedValue({ id: 9, name: "Collectivités", code: "collectivites", active: true })
    const { onChange, search } = rendre()
    fireEvent.change(search, { target: { value: "Collectivités" } })
    const creer = await screen.findByRole("option", { name: 'Créer "Collectivités"' })
    fireEvent.click(creer)
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(9, "Collectivités"))
    expect(h.saveCategory).toHaveBeenCalledWith({ data: { code: "collectivites", name: "Collectivités" } })
  })

  it("ne propose pas de créer quand une catégorie active porte déjà ce nom, accents ou casse ignorés", async () => {
    const { search } = rendre()
    fireEvent.change(search, { target: { value: "mairie" } })
    await attendreRecherche("mairie")
    expect(screen.getByRole("option", { name: "Mairie" })).toBeInTheDocument()
    expect(screen.queryByRole("option", { name: /^Créer/ })).toBeNull()
  })

  it("ne propose pas de créer sans le droit de création", async () => {
    const { search } = rendre({ creatable: false })
    fireEvent.change(search, { target: { value: "Collectivités" } })
    await attendreRecherche("Collectivités")
    expect(screen.queryByRole("option", { name: /^Créer/ })).toBeNull()
    expect(screen.getByText("Aucune catégorie ne correspond à « Collectivités ».")).toBeInTheDocument()
  })

  it("montre l'état d'attente pendant la création et bloque le second envoi", async () => {
    h.saveCategory.mockReturnValue(new Promise(() => {}))
    const { search } = rendre()
    fireEvent.change(search, { target: { value: "Collectivités" } })
    fireEvent.click(await screen.findByRole("option", { name: 'Créer "Collectivités"' }))
    expect(await screen.findByText('Création de "Collectivités"…')).toBeInTheDocument()
    expect(screen.getByRole("option", { name: /Création de/ })).toHaveAttribute("aria-busy", "true")
  })

  it("relance avec un suffixe après un conflit de code, puis sélectionne", async () => {
    h.saveCategory
      .mockRejectedValueOnce({ status: 409, message: "Ce code existe déjà dans le catalogue." })
      .mockResolvedValueOnce({ id: 10, name: "Collectivités", code: "collectivites-2", active: true })
    const { onChange, search } = rendre()
    fireEvent.change(search, { target: { value: "Collectivités" } })
    fireEvent.click(await screen.findByRole("option", { name: 'Créer "Collectivités"' }))
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(10, "Collectivités"))
    expect(h.saveCategory.mock.calls.map(([arg]) => arg.data.code)).toEqual(["collectivites", "collectivites-2"])
  })

  it("affiche un message clair quand le code reste pris après les essais", async () => {
    h.saveCategory.mockRejectedValue({ status: 409, message: "Ce code existe déjà dans le catalogue." })
    const { onChange, search } = rendre()
    fireEvent.change(search, { target: { value: "Collectivités" } })
    fireEvent.click(await screen.findByRole("option", { name: 'Créer "Collectivités"' }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Ce code existe déjà dans le catalogue")
    expect(h.saveCategory).toHaveBeenCalledTimes(3)
    expect(onChange).not.toHaveBeenCalled()
  })

  it("affiche une erreur de création sans conflit, sans relancer", async () => {
    h.saveCategory.mockRejectedValue(new Error("Serveur indisponible"))
    const { search } = rendre()
    fireEvent.change(search, { target: { value: "Collectivités" } })
    fireEvent.click(await screen.findByRole("option", { name: 'Créer "Collectivités"' }))
    expect(await screen.findByRole("alert")).toHaveTextContent("La catégorie n’a pas pu être créée. Réessayez.")
    expect(h.saveCategory).toHaveBeenCalledTimes(1)
  })

  it("n'offre pas de créer pour un nom déjà pris par une catégorie archivée, et le dit", async () => {
    h.categories = [{ id: 2, name: "Collectivités", active: false }]
    const { search } = rendre()
    fireEvent.change(search, { target: { value: "Collectivités" } })
    await attendreRecherche("Collectivités")
    expect(await screen.findByText(/Une catégorie archivée porte ce nom/)).toBeInTheDocument()
    expect(screen.queryByRole("option", { name: /^Créer/ })).toBeNull()
    expect(h.saveCategory).not.toHaveBeenCalled()
  })
})
