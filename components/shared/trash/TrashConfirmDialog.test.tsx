import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { TrashConfirmDialog } from "./TrashConfirmDialog"

/**
 * La confirmation de mise à la corbeille : un nom, une phrase, deux issues, et
 * un motif facultatif qui reste replié tant qu'on ne le demande pas.
 */
describe("TrashConfirmDialog", () => {
  it("nomme la personne dans le titre et explique la corbeille", () => {
    render(<TrashConfirmDialog nom="Aminata Traoré" onClose={vi.fn()} onConfirm={vi.fn()} />)

    expect(screen.getByRole("heading", { name: "Supprimer Aminata Traoré ?" })).toBeInTheDocument()
    expect(
      screen.getByText("Le dossier va dans la corbeille. Vous pourrez le restaurer."),
    ).toBeInTheDocument()
  })

  it("ne rend rien quand aucune fiche n'est visée", () => {
    render(<TrashConfirmDialog nom={null} onClose={vi.fn()} onConfirm={vi.fn()} />)

    expect(screen.queryByRole("dialog")).toBeNull()
  })

  it("garde le motif replié tant qu'on ne le demande pas", () => {
    render(<TrashConfirmDialog nom="Aminata Traoré" onClose={vi.fn()} onConfirm={vi.fn()} />)

    expect(screen.queryByRole("textbox")).toBeNull()
    expect(screen.getByRole("button", { name: "Ajouter un motif (facultatif)" })).toBeInTheDocument()
  })

  it("confirme sans motif quand le champ reste vide", () => {
    const onConfirm = vi.fn()
    render(<TrashConfirmDialog nom="Aminata Traoré" onClose={vi.fn()} onConfirm={onConfirm} />)

    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }))

    expect(onConfirm).toHaveBeenCalledWith(undefined)
  })

  it("transmet le motif saisi, sans espaces superflus", () => {
    const onConfirm = vi.fn()
    render(<TrashConfirmDialog nom="Aminata Traoré" onClose={vi.fn()} onConfirm={onConfirm} />)

    fireEvent.click(screen.getByRole("button", { name: "Ajouter un motif (facultatif)" }))
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "  doublon  " } })
    fireEvent.click(screen.getByRole("button", { name: "Supprimer" }))

    expect(onConfirm).toHaveBeenCalledWith("doublon")
  })

  it("ferme sans rien supprimer quand on annule", () => {
    const onClose = vi.fn()
    const onConfirm = vi.fn()
    render(<TrashConfirmDialog nom="Aminata Traoré" onClose={onClose} onConfirm={onConfirm} />)

    fireEvent.click(screen.getByRole("button", { name: "Annuler" }))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it("bloque les deux boutons pendant la requête", () => {
    render(
      <TrashConfirmDialog nom="Aminata Traoré" isPending onClose={vi.fn()} onConfirm={vi.fn()} />,
    )

    expect(screen.getByRole("button", { name: "Supprimer" })).toBeDisabled()
    expect(screen.getByRole("button", { name: "Annuler" })).toBeDisabled()
  })
})
