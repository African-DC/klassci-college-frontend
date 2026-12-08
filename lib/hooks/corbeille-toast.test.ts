import { beforeEach, describe, expect, it, vi } from "vitest"

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }))
vi.mock("sonner", () => ({ toast }))

import { DUREE_ANNULATION_MS, notifierMiseACorbeille } from "./corbeille-toast"

/** Le toast qui suit une mise à la corbeille propose d'annuler, et de voir la corbeille. */
describe("notifierMiseACorbeille", () => {
  beforeEach(() => {
    toast.success.mockClear()
  })

  it("confirme la mise à la corbeille et laisse le temps de revenir en arrière", () => {
    notifierMiseACorbeille({ onAnnuler: vi.fn(), onOuvrirCorbeille: vi.fn() })

    expect(toast.success).toHaveBeenCalledWith(
      "Dossier mis à la corbeille",
      expect.objectContaining({ duration: DUREE_ANNULATION_MS }),
    )
  })

  it("le bouton Annuler rétablit la fiche", () => {
    const onAnnuler = vi.fn()
    notifierMiseACorbeille({ onAnnuler, onOuvrirCorbeille: vi.fn() })

    const options = toast.success.mock.calls[0][1] as { action: { label: string; onClick: () => void } }
    expect(options.action.label).toBe("Annuler")
    options.action.onClick()

    expect(onAnnuler).toHaveBeenCalledTimes(1)
  })

  it("le second bouton ouvre la corbeille", () => {
    const onOuvrirCorbeille = vi.fn()
    notifierMiseACorbeille({ onAnnuler: vi.fn(), onOuvrirCorbeille })

    const options = toast.success.mock.calls[0][1] as { cancel: { label: string; onClick: () => void } }
    expect(options.cancel.label).toBe("Ouvrir la corbeille")
    options.cancel.onClick()

    expect(onOuvrirCorbeille).toHaveBeenCalledTimes(1)
  })
})
