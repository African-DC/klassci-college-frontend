/**
 * Un champ lié à l'adresse ne doit ni perdre la frappe en cours, ni la réécrire.
 */

import { act, renderHook } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { useBrouillonUrl } from "./useBrouillonUrl"

beforeEach(() => { vi.useFakeTimers() })
afterEach(() => { vi.useRealTimers() })

describe("useBrouillonUrl", () => {
  it("n'écrit dans l'adresse qu'après la pause de frappe", () => {
    const enregistrer = vi.fn()
    const { result } = renderHook(() => useBrouillonUrl("", enregistrer))

    act(() => { result.current[1]("Ami") })
    act(() => { vi.advanceTimersByTime(200) })
    act(() => { result.current[1]("Amina") })
    act(() => { vi.advanceTimersByTime(299) })
    expect(enregistrer).not.toHaveBeenCalled()

    act(() => { vi.advanceTimersByTime(1) })
    expect(enregistrer).toHaveBeenCalledTimes(1)
    expect(enregistrer).toHaveBeenCalledWith("Amina")
  })

  it("garde le brouillon quand l'adresse rattrape la valeur saisie", () => {
    // La valeur écrite revient de l'adresse : elle ne doit pas écraser ce qui suit.
    const enregistrer = vi.fn()
    const { result, rerender } = renderHook(
      ({ url }: { url: string }) => useBrouillonUrl(url, enregistrer),
      { initialProps: { url: "" } },
    )
    act(() => { result.current[1]("Aminata") })
    act(() => { vi.advanceTimersByTime(300) })
    rerender({ url: "Aminata" })
    act(() => { result.current[1]("Aminata K") })
    expect(result.current[0]).toBe("Aminata K")
  })

  it("suit l'adresse quand elle change de l'extérieur, retour arrière compris", () => {
    const enregistrer = vi.fn()
    const { result, rerender } = renderHook(
      ({ url }: { url: string }) => useBrouillonUrl(url, enregistrer),
      { initialProps: { url: "" } },
    )
    rerender({ url: "Kone" })
    expect(result.current[0]).toBe("Kone")
  })
})
