/**
 * Les écritures d'adresse se composent, même envoyées avant le prochain rendu.
 *
 * Le routeur est remplacé par une adresse qui ne change qu'au « commit », comme
 * le vrai routeur de Next : entre deux écritures, rien n'est encore visible.
 */

import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { useFiltresUrl } from "./useFiltresUrl"

const routeur = vi.hoisted(() => ({
  adresse: "",
  ecrites: [] as string[],
  push: vi.fn(),
  replace: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/payments/test",
  useRouter: () => ({
    push: (url: string, options?: unknown) => {
      routeur.ecrites.push(url)
      routeur.push(url, options)
    },
    replace: (url: string, options?: unknown) => {
      routeur.ecrites.push(url)
      routeur.replace(url, options)
    },
  }),
  useSearchParams: () => new URLSearchParams(routeur.adresse),
}))

const CLES = ["q", "statut", "classe"] as const

/** Le routeur rend enfin la nouvelle adresse : on le fait à la main. */
function commit(url: string) {
  routeur.adresse = url.split("?")[1] ?? ""
}

beforeEach(() => {
  routeur.adresse = ""
  routeur.ecrites = []
  routeur.push.mockClear()
  routeur.replace.mockClear()
})

describe("useFiltresUrl : écritures composées", () => {
  it("compose deux écritures envoyées avant un nouveau rendu", () => {
    const rendu = renderHook(() => useFiltresUrl(CLES))
    act(() => {
      rendu.result.current.set({ q: "Aminata" }, { historique: false })
      rendu.result.current.set({ statut: "completed" })
    })
    // Sans la composition, la seconde partait de l'adresse vide et perdait `q`.
    expect(routeur.ecrites).toEqual([
      "/admin/payments/test?q=Aminata",
      "/admin/payments/test?q=Aminata&statut=completed",
    ])
    expect(routeur.replace).toHaveBeenCalledTimes(1)
    expect(routeur.push).toHaveBeenCalledTimes(1)
  })

  it("compose aussi dans l'autre sens : un statut puis une recherche", () => {
    const rendu = renderHook(() => useFiltresUrl(CLES))
    act(() => {
      rendu.result.current.set({ statut: "pending" })
      rendu.result.current.set({ q: "Koné" }, { historique: false })
    })
    expect(routeur.ecrites.at(-1)).toBe("/admin/payments/test?statut=pending&q=Kon%C3%A9")
  })

  it("repart de l'adresse affichée une fois qu'elle a rejoint l'écriture", () => {
    const rendu = renderHook(() => useFiltresUrl(CLES))
    act(() => {
      rendu.result.current.set({ q: "Aminata" }, { historique: false })
      rendu.result.current.set({ statut: "completed" })
    })
    commit(routeur.ecrites.at(-1) ?? "")
    rendu.rerender()
    expect(rendu.result.current.valeurs).toMatchObject({ q: "Aminata", statut: "completed" })

    act(() => rendu.result.current.set({ classe: "4" }))
    expect(routeur.ecrites.at(-1)).toBe("/admin/payments/test?q=Aminata&statut=completed&classe=4")
  })

  it("oublie les écritures en attente quand une adresse étrangère arrive (retour arrière)", () => {
    const rendu = renderHook(() => useFiltresUrl(CLES))
    act(() => rendu.result.current.set({ q: "Aminata" }, { historique: false }))
    commit("/admin/payments/test?q=Aminata")
    rendu.rerender()

    // Le navigateur revient à une adresse qu'on n'a pas écrite : elle fait foi.
    commit("/admin/payments/test?statut=pending")
    rendu.rerender()
    act(() => rendu.result.current.set({ classe: "2" }))
    expect(routeur.ecrites.at(-1)).toBe("/admin/payments/test?statut=pending&classe=2")
  })

  it("ne ressuscite pas une écriture abandonnée par un retour arrière", () => {
    const rendu = renderHook(() => useFiltresUrl(CLES))
    act(() => rendu.result.current.set({ q: "Aminata" }))
    // Retour avant que l'adresse n'ait changé : elle reste vide, et le reste.
    act(() => { window.dispatchEvent(new PopStateEvent("popstate")) })
    act(() => rendu.result.current.set({ statut: "pending" }))
    expect(routeur.ecrites.at(-1)).toBe("/admin/payments/test?statut=pending")
  })

  it("ne touche pas aux paramètres qui ne sont pas à lui, même en écritures composées", () => {
    routeur.adresse = "utm=bulletin"
    const rendu = renderHook(() => useFiltresUrl(CLES))
    act(() => {
      rendu.result.current.set({ q: "Aminata" }, { historique: false })
      rendu.result.current.set({ statut: "failed" })
    })
    expect(routeur.ecrites.at(-1)).toBe("/admin/payments/test?utm=bulletin&q=Aminata&statut=failed")
  })
})
