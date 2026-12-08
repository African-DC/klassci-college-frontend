import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { ReminderSheet } from "./ReminderSheet"

const api = vi.hoisted(() => ({ preview: vi.fn(), queue: vi.fn(), list: vi.fn() }))
vi.mock("@/lib/api/reminders", () => ({ remindersApi: api }))

const filters = { academic_year_id: 7, class_id: 2 }
const preview = {
  blocked: null, students: 2, emails: 2, whatsapps: 1, amount: 150000, sample: "Bonjour",
  exclusions: [{ reason: "promised", families: 4 }],
}

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(
    <QueryClientProvider client={client}>
      <ReminderSheet filters={filters} scopeLabel="6e A" onClose={vi.fn()} />
    </QueryClientProvider>,
  )
}

beforeEach(() => {
  vi.clearAllMocks()
  api.preview.mockResolvedValue(preview)
  api.queue.mockResolvedValue({ students: 2, messages: 3 })
  api.list.mockResolvedValue({ items: [], total: 0, page: 1, size: 20 })
})

describe("ReminderSheet", () => {
  it("sends nothing until the button is pressed, then uses the same filters", async () => {
    show()
    const send = await screen.findByRole("button", { name: "Envoyer 3 message(s)" }, { timeout: 5000 })
    expect(screen.getByText("Promesse en cours")).toBeTruthy()
    expect(api.queue).not.toHaveBeenCalled()
    fireEvent.click(send)
    await waitFor(() => expect(api.queue.mock.calls[0][0]).toEqual(filters))
  })

  it("explains why sending is blocked and disables the button", async () => {
    api.preview.mockResolvedValue({ ...preview, blocked: "MailPulse n'est pas configuré." })
    show()
    expect(await screen.findByText(/MailPulse n'est pas configuré/)).toBeTruthy()
    expect(screen.getByRole("button", { name: /Envoyer/ }).hasAttribute("disabled")).toBe(true)
  })
})
