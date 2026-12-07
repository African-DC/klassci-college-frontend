/**
 * Les états de la liste des versements. Le plus important : une panne ne
 * ressemble jamais à une caisse vide, et « Réessayer » relance la requête.
 */

import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { PaymentsList } from "./PaymentsList"
import type { Payment } from "@/lib/contracts/payment"

vi.mock("next/navigation", () => ({ usePathname: () => "/admin/payments" }))

const VERSEMENT = {
  id: 501,
  amount: 25000,
  method: "cash",
  status: "completed",
  student_name: "Aminata Traoré",
  fee_name: "Scolarité T1",
  received_by_name: "Sophie Yao",
  created_at: "2026-08-03T09:15:00",
} as unknown as Payment

const rien = () => {}

function liste(partiel: Partial<Parameters<typeof PaymentsList>[0]> = {}) {
  return (
    <PaymentsList
      perimetre="pret"
      payments={[]}
      enChargement={false}
      filtre={false}
      horsDefaut={false}
      onReinitialiser={rien}
      downloadingId={null}
      onPreviewReceipt={rien}
      onValidate={rien}
      onCancel={rien}
      mayCheckFunding={false}
      {...partiel}
    />
  )
}

describe("PaymentsList", () => {
  it("dit qu'une requête en échec a échoué, et propose de réessayer", () => {
    const onRetry = vi.fn()
    render(liste({ erreur: { error: new Error("Impossible de contacter le serveur"), onRetry } }))

    expect(screen.getByText("Impossible de charger les paiements.")).toBeTruthy()
    expect(screen.queryByText("Aucun paiement trouvé")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: /réessayer/i }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })

  it("garde les versements déjà chargés quand une page suivante échoue", () => {
    render(liste({
      payments: [VERSEMENT],
      erreur: { error: new Error("Impossible de contacter le serveur"), onRetry: rien },
    }))
    expect(screen.getByText("Une partie de la liste n’a pas pu être chargée.")).toBeTruthy()
    expect(screen.getAllByTestId("paiement-ligne")).toHaveLength(1)
  })

  it("dit « aucun paiement » seulement quand il n'y en a vraiment pas", () => {
    render(liste())
    expect(screen.getByText("Aucun paiement trouvé")).toBeTruthy()
    expect(screen.getByText("Créez votre premier paiement.")).toBeTruthy()
  })

  it("distingue l'absence due aux filtres, et propose de les lever", () => {
    const onReinitialiser = vi.fn()
    render(liste({ filtre: true, onReinitialiser }))
    expect(screen.getByText("Aucun paiement ne correspond à ces filtres")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Réinitialiser les filtres" }))
    expect(onReinitialiser).toHaveBeenCalledTimes(1)
  })

  it("montre un squelette pendant le chargement, sans rien affirmer", () => {
    render(liste({ enChargement: true }))
    expect(screen.getByLabelText("Chargement des paiements")).toBeTruthy()
    expect(screen.queryByText("Aucun paiement trouvé")).toBeNull()
  })

  it("explique l'absence d'année au lieu de rester en attente", () => {
    render(liste({ perimetre: "sans-annee" }))
    expect(screen.getByText("Aucune année scolaire")).toBeTruthy()
  })

  it("rend chaque versement dans la vue tableau et dans la vue carte", () => {
    render(liste({ payments: [VERSEMENT] }))
    expect(screen.getAllByTestId("paiement-ligne")).toHaveLength(1)
    expect(screen.getAllByTestId("paiement-carte")).toHaveLength(1)
  })
})
