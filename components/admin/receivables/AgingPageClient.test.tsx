import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { AgingPageClient } from "./AgingPageClient"

const mocks = vi.hoisted(() => ({ aging: vi.fn(), has: vi.fn(), url: "" }))

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  usePathname: () => "/admin/receivables",
  useSearchParams: () => new URLSearchParams(mocks.url),
}))
vi.mock("@/lib/api/receivables", () => ({ receivablesApi: { aging: mocks.aging } }))
vi.mock("@/lib/hooks/usePermissions", () => ({ usePermissions: () => ({ has: mocks.has, isLoading: false }) }))
vi.mock("@/lib/hooks/useClasses", () => ({ useClasses: () => ({ data: { items: [] } }) }))
vi.mock("@/lib/hooks/useAcademicYears", () => ({
  useAcademicYears: () => ({ isSuccess: true, data: { items: [{ id: 7, name: "2026-2027", is_current: true }] } }),
}))

const amounts = { remaining: 80000, overdue: 50000, buckets: [0, 50000], not_due: 30000, unscheduled: 0 }
const response = {
  computed_at: "2026-12-08T09:30:00",
  has_grid: true,
  bucket_labels: ["0 à 30 j", "Plus de 30 j"],
  items: [{
    enrollment_id: 3, student_id: 3, student_name: "KONÉ Awa", matricule: null, class_id: 1, class_name: "6e A",
    oldest_due_date: "2026-10-24", days_overdue: 45, ...amounts,
  }],
  by_class: [],
  totals: { enrollments: 1, overdue_enrollments: 1, ...amounts },
  total: 1, page: 1, size: 20,
}

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  render(<QueryClientProvider client={client}><AgingPageClient /></QueryClientProvider>)
}

beforeEach(() => {
  mocks.url = ""
  mocks.aging.mockReset().mockResolvedValue(response)
  mocks.has.mockReset().mockReturnValue(true)
})

describe("AgingPageClient", () => {
  it("shows the late family and asks for the current year by default", async () => {
    show()
    expect((await screen.findAllByText("45 j de retard")).length).toBeGreaterThan(0)
    expect(mocks.aging).toHaveBeenCalledWith({ academic_year_id: 7, scope: "overdue" }, 1, 20)
  })

  it("reads every filter from the address", async () => {
    mocks.url = "annee=5&classe=2&q=awa&vue=open&page=3"
    show()
    await screen.findAllByText("KONÉ Awa")
    expect(mocks.aging).toHaveBeenCalledWith(
      { academic_year_id: 5, scope: "open", class_id: 2, search: "awa" }, 3, 20,
    )
  })

  it("never calls the API without the school-wide payment permission", () => {
    mocks.has.mockReturnValue(false)
    show()
    expect(screen.getByText(/réservée aux comptes/)).toBeTruthy()
    expect(mocks.aging).not.toHaveBeenCalled()
  })

  it("does not present a failure as an empty list", async () => {
    mocks.aging.mockRejectedValue(new Error("Serveur indisponible"))
    show()
    expect(await screen.findByRole("button", { name: "Réessayer" }, { timeout: 5000 })).toBeTruthy()
    expect(screen.queryByText("Aucune famille n'est en retard.")).toBeNull()
  })

  it("explains that nothing can be late without a grid", async () => {
    mocks.aging.mockResolvedValue({ ...response, has_grid: false, items: [], total: 0 })
    show()
    expect(await screen.findByRole("link", { name: "Définir les tranches" })).toBeTruthy()
  })
})
