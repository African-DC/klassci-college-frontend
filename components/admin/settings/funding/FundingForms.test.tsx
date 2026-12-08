/**
 * Formulaires du catalogue : ordre des champs, code généré et normalisé,
 * conflit de code avec proposition, et catégorie créée sans perdre la saisie.
 */

import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import type { ReactElement } from "react"
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest"
import { FundingCategoryForm, FundingOrganizationForm } from "./FundingForms"

function withClient(ui: ReactElement) {
  return <QueryClientProvider client={new QueryClient({ defaultOptions: { mutations: { retry: false } } })}>{ui}</QueryClientProvider>
}

const h = vi.hoisted(() => ({
  categories: [] as { id: number; name: string; active: boolean }[],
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
  }
})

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
  h.saveCategory.mockReset()
})

function organisme(onSubmit = vi.fn().mockResolvedValue(undefined)) {
  render(withClient(<FundingOrganizationForm pending={false} canCreateCategory onSubmit={onSubmit} />))
  return { onSubmit, nom: screen.getByLabelText(/Nom de l/) as HTMLInputElement }
}

/** Ouvre la section « Code (avancé) » et renvoie son champ. */
function champCode() {
  fireEvent.click(screen.getByRole("button", { name: /Code \(avancé\)/ }))
  return screen.getByLabelText("Code stable") as HTMLInputElement
}

function choisirCategorie(nom: string) {
  fireEvent.click(screen.getByRole("combobox"))
  fireEvent.click(screen.getByRole("option", { name: nom }))
}

describe("FundingOrganizationForm", () => {
  it("place Nom, puis Catégorie, puis les coordonnées facultatives", () => {
    const { nom } = organisme()
    const categorie = screen.getByRole("combobox")
    const coordonnees = screen.getByRole("button", { name: /Coordonnées \(facultatif\)/ })
    expect(nom.compareDocumentPosition(categorie) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(categorie.compareDocumentPosition(coordonnees) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(coordonnees).toHaveAttribute("aria-expanded", "false")
  })

  it("génère le code depuis le nom pendant la saisie", () => {
    const { nom } = organisme()
    fireEvent.change(nom, { target: { value: "Mairie de Abidjan" } })
    expect(champCode()).toHaveValue("mairie-de-abidjan")
  })

  it("normalise une saisie en majuscules ou avec espaces sans la refuser", () => {
    organisme()
    const code = champCode()
    fireEvent.change(code, { target: { value: "Mairie SUD" } })
    expect(code).toHaveValue("mairie-sud")
  })

  it("cesse de suivre le nom dès que le code a été modifié à la main", () => {
    const { nom } = organisme()
    const code = champCode()
    fireEvent.change(code, { target: { value: "custom-code" } })
    fireEvent.change(nom, { target: { value: "Autre nom" } })
    expect(code).toHaveValue("custom-code")
  })

  it("envoie le nom, la catégorie et le code normalisé", async () => {
    const { nom, onSubmit } = organisme()
    fireEvent.change(nom, { target: { value: "Mairie" } })
    choisirCategorie("Mairie")
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1))
    expect(onSubmit.mock.calls[0][0]).toMatchObject({ name: "Mairie", code: "mairie", category_id: 1 })
  })

  it("demande une catégorie avant l'envoi", async () => {
    const { nom, onSubmit } = organisme()
    fireEvent.change(nom, { target: { value: "Mairie" } })
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))
    expect(await screen.findByText("Choisissez une catégorie.")).toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it("montre le conflit de code et propose le suivant, qui se remplace d'un clic", async () => {
    const onSubmit = vi.fn().mockRejectedValue({ status: 409, message: "Ce code existe déjà dans le catalogue." })
    const { nom } = organisme(onSubmit)
    fireEvent.change(nom, { target: { value: "Mairie" } })
    choisirCategorie("Mairie")
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))
    const alerte = await screen.findByRole("alert")
    expect(alerte).toHaveTextContent("Le code « mairie » est déjà utilisé")
    expect(alerte).toHaveTextContent("mairie-2")
    fireEvent.click(screen.getByRole("button", { name: "Utiliser « mairie-2 »" }))
    expect(screen.getByLabelText("Code stable")).toHaveValue("mairie-2")
    expect(screen.queryByRole("alert")).toBeNull()
  })

  it("affiche une autre erreur d'enregistrement dans le pied du formulaire", async () => {
    const onSubmit = vi.fn().mockRejectedValue(new Error("Serveur indisponible"))
    const { nom } = organisme(onSubmit)
    fireEvent.change(nom, { target: { value: "Mairie" } })
    choisirCategorie("Mairie")
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Serveur indisponible")
  })

  it("garde le nom et le code saisis quand une catégorie est créée sur place", async () => {
    h.saveCategory.mockResolvedValue({ id: 9, name: "Collectivités", code: "collectivites", active: true })
    const { nom } = organisme()
    fireEvent.change(nom, { target: { value: "Mairie de Bouaké" } })
    fireEvent.click(screen.getByRole("combobox"))
    fireEvent.change(screen.getByLabelText("Rechercher une catégorie"), { target: { value: "Collectivités" } })
    fireEvent.click(await screen.findByRole("option", { name: 'Créer "Collectivités"' }))
    await waitFor(() => expect(screen.getByRole("combobox")).toHaveTextContent("Collectivités"))
    expect(nom).toHaveValue("Mairie de Bouaké")
    expect(champCode()).toHaveValue("mairie-de-bouake")
  })
  it("efface le conflit précédent quand le nom remplace le code généré", async () => {
    const onSubmit = vi.fn().mockRejectedValue({ status: 409, message: "Ce code existe déjà dans le catalogue." })
    const { nom } = organisme(onSubmit)
    fireEvent.change(nom, { target: { value: "Mairie" } })
    choisirCategorie("Mairie")
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))
    await screen.findByRole("alert")
    fireEvent.change(nom, { target: { value: "Mairie Sud" } })
    expect(screen.queryByRole("alert")).toBeNull()
    expect(screen.getByLabelText("Code stable")).toHaveValue("mairie-sud")
  })
})

describe("FundingCategoryForm", () => {
  it("génère le code du nom de la catégorie", () => {
    render(withClient(<FundingCategoryForm pending={false} onSubmit={vi.fn().mockResolvedValue(undefined)} />))
    fireEvent.change(screen.getByLabelText("Nom de la catégorie"), { target: { value: "Collectivités locales" } })
    expect(champCode()).toHaveValue("collectivites-locales")
  })
})
