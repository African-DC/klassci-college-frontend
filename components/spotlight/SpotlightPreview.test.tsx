import { fireEvent, render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { SpotlightPreview } from "./SpotlightPreview"

const item = { type: "student" as const, id: 7, label: "Nom fictif" }
const data = { ...item, fields: [{ label: "Matricule", value: "SP07" }] }

describe("SpotlightPreview", () => {
  it("renders confirmed fields and explicit navigation", () => {
    const onOpen = vi.fn()
    const onBack = vi.fn()
    render(<SpotlightPreview item={item} data={data} pending={false} failed={false} onBack={onBack} onRetry={vi.fn()} onOpen={onOpen} />)
    expect(screen.getByText("SP07")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Ouvrir la fiche" }))
    expect(onOpen).toHaveBeenCalledOnce()
    fireEvent.click(screen.getByRole("button", { name: "Retour aux résultats" }))
    expect(onBack).toHaveBeenCalledOnce()
  })

  it("does not render stale or mismatched fields after a denied request", () => {
    const { rerender } = render(<SpotlightPreview item={item} data={data} pending={false} failed onBack={vi.fn()} onRetry={vi.fn()} onOpen={vi.fn()} />)
    expect(screen.queryByText("SP07")).toBeNull()
    expect(screen.queryByRole("button", { name: "Ouvrir la fiche" })).toBeNull()
    rerender(<SpotlightPreview item={item} data={{ ...data, id: 8 }} pending={false} failed={false} onBack={vi.fn()} onRetry={vi.fn()} onOpen={vi.fn()} />)
    expect(screen.queryByText("SP07")).toBeNull()
    expect(screen.queryByRole("button", { name: "Ouvrir la fiche" })).toBeNull()
  })
})
