/**
 * La feuille des prises en charge : états, ordre, recherche, et clic qui filtre.
 *
 * Le composant reçoit sa requête déjà résolue par la page : le réseau n'est
 * pas touché, et le rendu comme la validation Zod restent ceux de la prod.
 */

import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { PaymentsFundingSheet, type RequeteFinancement } from "./PaymentsFundingSheet"
import { FundingSummarySchema, type FundingSummary } from "@/lib/contracts/payment-funding-summary"

vi.mock("next/navigation", () => ({ usePathname: () => "/admin/payments" }))

const MONTANTS_VIDES = {
  payment_count: 0,
  total_recorded: 0,
  total_pending: 0,
  total_validated: 0,
  total_rejected: 0,
  total_cancelled: 0,
}

function resume(orgs: { id: number; name: string; pending: number; validated?: number }[]): FundingSummary {
  return FundingSummarySchema.parse({
    organizations: orgs.map((o) => ({
      ...MONTANTS_VIDES,
      funding_organization_id: o.id,
      name: o.name,
      category_name: null,
      payment_count: 1,
      total_pending: o.pending,
      total_validated: o.validated ?? 0,
      total_recorded: o.pending + (o.validated ?? 0),
    })),
    totals: { ...MONTANTS_VIDES, payment_count: orgs.length, total_pending: orgs.reduce((s, o) => s + o.pending, 0), total_validated: 100000 },
  })
}

function requete(partiel: Partial<RequeteFinancement>): RequeteFinancement {
  return {
    data: undefined,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    ...partiel,
  }
}

function rendre(r: RequeteFinancement, props: { cloisonne?: boolean; onChoisir?: () => void } = {}) {
  return render(
    <PaymentsFundingSheet
      open
      onOpenChange={() => {}}
      requete={r}
      cloisonne={props.cloisonne ?? false}
      onChoisir={props.onChoisir ?? (() => {})}
    />,
  )
}

describe("PaymentsFundingSheet", () => {
  it("affiche une erreur avec Réessayer, jamais une liste vide", () => {
    const refetch = vi.fn()
    rendre(requete({ isError: true, error: new Error("Impossible de contacter le serveur"), refetch }))

    expect(screen.getByText("Impossible de charger les prises en charge")).toBeTruthy()
    expect(screen.queryByText(/Aucune prise en charge/)).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: /réessayer/i }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it("montre les montants en attente en tête de liste", () => {
    rendre(requete({
      data: resume([
        { id: 1, name: "Mairie", pending: 10000 },
        { id: 2, name: "Fondation", pending: 90000 },
        { id: 3, name: "Alpha", pending: 0 },
      ]),
    }))
    const noms = screen.getAllByRole("button", { name: /Voir ses versements/ }).map((b) => b.textContent ?? "")
    expect(noms[0]).toContain("Fondation")
    expect(noms[1]).toContain("Mairie")
    expect(noms[2]).toContain("Alpha")
  })

  it("transmet l'organisme choisi, identifiant et nom", () => {
    const onChoisir = vi.fn()
    rendre(requete({ data: resume([{ id: 42, name: "Fondation Saint-Augustin", pending: 5000 }]) }), { onChoisir })

    fireEvent.click(screen.getByRole("button", { name: /Fondation Saint-Augustin/ }))
    expect(onChoisir).toHaveBeenCalledWith({ id: 42, name: "Fondation Saint-Augustin" })
  })

  it("propose une recherche seulement au-delà de huit organismes", () => {
    const neuf = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, name: `Organisme ${i + 1}`, pending: 0 }))
    const { unmount } = rendre(requete({ data: resume(neuf) }))
    expect(screen.getByRole("searchbox", { name: "Rechercher un organisme" })).toBeTruthy()
    unmount()

    rendre(requete({ data: resume(neuf.slice(0, 8)) }))
    expect(screen.queryByRole("searchbox", { name: "Rechercher un organisme" })).toBeNull()
  })

  it("filtre la liste par la recherche, sans toucher au total", () => {
    const neuf = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, name: `Organisme ${i + 1}`, pending: 0 }))
    neuf[8] = { id: 9, name: "Éducation", pending: 0 }
    rendre(requete({ data: resume(neuf) }))

    fireEvent.change(screen.getByRole("searchbox", { name: "Rechercher un organisme" }), { target: { value: "education" } })
    expect(screen.getAllByRole("button", { name: /Voir ses versements/ })).toHaveLength(1)
    const total = screen.getByRole("region", { name: "Total des prises en charge" })
    // L'espace des milliers est insécable (fr-FR) ; `\s` couvre les deux espaces insécables.
    expect(within(total).getByText(/100\s000\sFCFA/)).toBeTruthy()
  })

  it("dit que les chiffres sont ceux de la caisse quand le serveur la cloisonne", () => {
    rendre(requete({ data: resume([{ id: 1, name: "Mairie", pending: 0 }]) }), { cloisonne: true })
    expect(screen.getByText(/Vos versements uniquement/)).toBeTruthy()
  })
})
