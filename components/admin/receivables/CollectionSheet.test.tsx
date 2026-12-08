import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { followUpLabel } from "@/lib/contracts/receivables"
import { CollectionSheet } from "./CollectionSheet"

const api = vi.hoisted(() => ({ file: vi.fn(), addEvent: vi.fn(), closeEvent: vi.fn() }))
vi.mock("@/lib/api/receivables", () => ({ receivablesApi: api }))
vi.mock("@/lib/hooks/usePermissions", () => ({ usePermissions: () => ({ has: () => false }) }))

const file = {
  student_id: 3,
  student_name: "TEST Awa",
  total_remaining: 80000,
  years: [{ enrollment_id: 9, academic_year: "2025-2026", remaining: 80000 }],
  siblings: [{ student_id: 4, name: "TEST Ali", remaining: 5000 }],
  guardians: [{ name: "TEST Parent", relationship: "mother", phone: "0700000000" }],
  events: [{ id: 7, kind: "promise", amount: 20000, due_on: "2026-12-20", created_at: "2026-12-08T10:00:00", promise_state: "open" }],
}

const onOpen = vi.fn()

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <CollectionSheet studentId={3} onOpen={onOpen} onClose={vi.fn()} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  api.file.mockResolvedValue(file)
  api.addEvent.mockResolvedValue(file)
  api.closeEvent.mockResolvedValue({ ...file, events: [{ ...file.events[0], promise_state: "withdrawn", closed_at: "2026-12-09T10:00:00" }] })
})

describe("CollectionSheet", () => {
  it("records a promise with only the fields a promise carries", async () => {
    show()
    fireEvent.click(await screen.findByRole("button", { name: "Promesse" }))
    fireEvent.change(screen.getByLabelText("Montant promis (FCFA)"), { target: { value: "25000" } })
    fireEvent.change(screen.getByLabelText("Paiement promis le"), { target: { value: "2026-12-24" } })
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))
    await waitFor(() => expect(api.addEvent).toHaveBeenCalledWith(3, { kind: "promise", amount: 25000, due_on: "2026-12-24" }))
  })

  it("drops the typed callback date when the family disputes the debt", async () => {
    show()
    fireEvent.change(await screen.findByLabelText("Rappeler le (facultatif)"), { target: { value: "2026-12-24" } })
    fireEvent.click(screen.getByRole("button", { name: "Contestation" }))
    fireEvent.change(screen.getByLabelText("Ce que la famille conteste"), { target: { value: "Déjà payé" } })
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }))
    await waitFor(() => expect(api.addEvent).toHaveBeenCalledWith(3, { kind: "dispute", note: "Déjà payé" }))
  })

  it("withdraws an open promise and shows the new state", async () => {
    show()
    fireEvent.click(await screen.findByRole("button", { name: "Retirer la promesse" }))
    expect(await screen.findByText("Retirée")).toBeTruthy()
    expect(api.closeEvent).toHaveBeenCalledWith(7)
  })

  it("opens a sibling's file", async () => {
    show()
    fireEvent.click(await screen.findByRole("button", { name: "TEST Ali" }))
    expect(onOpen).toHaveBeenCalledWith(4)
  })

  it("offers a retry when the file cannot be read", async () => {
    api.file.mockRejectedValue(new Error("Panne"))
    show()
    expect(await screen.findByRole("button", { name: "Réessayer" }, { timeout: 5000 })).toBeTruthy()
  })
})

describe("followUpLabel", () => {
  it("dates what the school is waiting for", () => {
    expect(followUpLabel({ follow_up: "promise_open", follow_up_on: "2026-12-20" })).toBe("Promesse le 20/12")
    expect(followUpLabel({ follow_up: "promise_broken", follow_up_on: "2026-12-01" })).toBe("Promesse non tenue")
    expect(followUpLabel({ follow_up: null, follow_up_on: null })).toBe("")
  })
})
