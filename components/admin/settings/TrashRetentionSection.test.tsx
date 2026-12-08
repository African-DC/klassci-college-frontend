import { beforeEach, describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { pickSelectOption } from "@/tests/radix-select"

const state = vi.hoisted(() => ({
  jours: 90 as number | null | undefined,
  peut: true,
  mutate: vi.fn(),
}))

vi.mock("@/lib/hooks/useArchive", () => ({
  useTrashRetention: () => ({
    data: { trash_retention_days: state.jours, trash_retention_since: null },
    isLoading: false,
    isError: false,
  }),
  useUpdateTrashRetention: () => ({ mutate: state.mutate, isPending: false }),
}))
vi.mock("@/lib/hooks/usePermissions", () => ({
  usePermissions: () => ({ has: () => state.peut }),
}))

import { TrashRetentionSection } from "./TrashRetentionSection"

/**
 * Le délai de la corbeille : trois mois par défaut, « Jamais » à part, et un envoi
 * qui transporte null quand on choisit de ne jamais vider. Seule la direction le change.
 */
describe("TrashRetentionSection", () => {
  beforeEach(() => {
    state.jours = 90
    state.peut = true
    state.mutate.mockClear()
  })

  it("propose trois mois quand le serveur n'a pas de valeur", () => {
    state.jours = undefined
    render(<TrashRetentionSection />)

    expect(screen.getByRole("combobox")).toHaveTextContent("3 mois (par défaut)")
  })

  it("affiche Jamais quand la valeur enregistrée est null", () => {
    state.jours = null
    render(<TrashRetentionSection />)

    expect(screen.getByRole("combobox")).toHaveTextContent("Jamais")
  })

  it("ne propose d'enregistrer qu'après un changement", () => {
    render(<TrashRetentionSection />)

    expect(screen.getByRole("button", { name: "Enregistrer" })).toBeDisabled()
  })

  it("envoie null pour « Jamais »", () => {
    render(<TrashRetentionSection />)

    pickSelectOption(screen.getByRole("combobox"), "Jamais")
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))

    expect(state.mutate).toHaveBeenCalledWith({ trash_retention_days: null })
  })

  it("envoie le nombre de jours pour un délai choisi", () => {
    render(<TrashRetentionSection />)

    pickSelectOption(screen.getByRole("combobox"), "1 an")
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))

    expect(state.mutate).toHaveBeenCalledWith({ trash_retention_days: 365 })
  })

  it("est en lecture seule sans le droit de purge", () => {
    state.peut = false
    render(<TrashRetentionSection />)

    expect(screen.getByRole("combobox")).toBeDisabled()
    expect(screen.queryByRole("button", { name: "Enregistrer" })).toBeNull()
    expect(screen.getByText("Lecture seule : réservé à la direction.")).toBeInTheDocument()
  })

  it("explique que les dossiers liés à des paiements, des notes ou des documents restent", () => {
    render(<TrashRetentionSection />)

    expect(
      screen.getByText(/paiements, des notes ou des documents ne sont jamais supprimés automatiquement/),
    ).toBeInTheDocument()
  })
})
