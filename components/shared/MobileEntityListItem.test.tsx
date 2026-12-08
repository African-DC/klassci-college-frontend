import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import { MobileEntityListItem } from "./MobileEntityListItem"

/**
 * La fiche tactile : le lien mène à la fiche, et le bouton supprimer est un
 * geste à part, jamais imbriqué dans le lien.
 */
function carte(props: Partial<Parameters<typeof MobileEntityListItem>[0]> = {}) {
  return (
    <MobileEntityListItem
      href="/admin/students/3"
      avatar={<span>AT</span>}
      primary="Aminata Traoré"
      secondary="6e A"
      {...props}
    />
  )
}

describe("MobileEntityListItem", () => {
  it("reste un simple lien quand aucune suppression n'est proposée", () => {
    render(carte())

    expect(screen.getByRole("link", { name: /Aminata Traoré/ })).toHaveAttribute(
      "href",
      "/admin/students/3",
    )
    expect(screen.queryByRole("button")).toBeNull()
  })

  it("pose un bouton Supprimer de 44 px à côté du lien", () => {
    render(carte({ onSupprimer: vi.fn(), libelleSuppression: "Supprimer Aminata Traoré" }))

    const bouton = screen.getByRole("button", { name: "Supprimer Aminata Traoré" })
    expect(bouton.className).toMatch(/min-h-11/)
    expect(bouton.className).toMatch(/w-11/)
    expect(bouton.closest("a")).toBeNull()
  })

  it("déclenche la suppression sans suivre le lien", () => {
    const onSupprimer = vi.fn()
    render(carte({ onSupprimer, libelleSuppression: "Supprimer Aminata Traoré" }))

    fireEvent.click(screen.getByRole("button", { name: "Supprimer Aminata Traoré" }))

    expect(onSupprimer).toHaveBeenCalledTimes(1)
  })
})
