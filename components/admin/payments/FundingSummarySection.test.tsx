/**
 * Les états du récapitulatif par organisme : invisible sans droit ni donnée,
 * erreur avec reprise, données, périmètre incomplet et caisse cloisonnée.
 *
 * Le service réseau est remplacé, pas le composant ni le hook : le rendu, la
 * requête et la validation Zod sont exécutés tels quels.
 */

import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, fireEvent, waitFor } from "@testing-library/react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { FundingSummarySection } from "./FundingSummarySection"
import { FundingSummarySchema } from "@/lib/contracts/payment-funding-summary"
import { paymentFundingSummaryApi } from "@/lib/api/payments-funding-summary"

vi.mock("next/navigation", () => ({ usePathname: () => "/admin/payments" }))
vi.mock("@/lib/api/payments-funding-summary", () => ({
  paymentFundingSummaryApi: { get: vi.fn() },
}))

const droits = vi.hoisted(() => ({ has: vi.fn((_droit: string) => true) }))
vi.mock("@/lib/hooks/usePermissions", () => ({ usePermissions: () => droits }))

const get = vi.mocked(paymentFundingSummaryApi.get)

const RESUME = FundingSummarySchema.parse({
  organizations: [
    {
      funding_organization_id: 1,
      name: "Mairie de Yamoussoukro",
      category_name: "Collectivité",
      payment_count: 2,
      total_recorded: 150000,
      total_pending: 50000,
      total_validated: 100000,
      total_rejected: 0,
      total_cancelled: 0,
    },
    {
      funding_organization_id: 2,
      name: "Fondation Saint-Augustin",
      category_name: null,
      payment_count: 1,
      total_recorded: 30000,
      total_pending: 0,
      total_validated: 0,
      total_rejected: 30000,
      total_cancelled: 0,
    },
  ],
  totals: {
    payment_count: 3,
    total_recorded: 180000,
    total_pending: 50000,
    total_validated: 100000,
    total_rejected: 30000,
    total_cancelled: 0,
  },
})

const VIDE = FundingSummarySchema.parse({
  organizations: [],
  totals: {
    payment_count: 0,
    total_recorded: 0,
    total_pending: 0,
    total_validated: 0,
    total_rejected: 0,
    total_cancelled: 0,
  },
})

function rendre(props: Partial<Parameters<typeof FundingSummarySection>[0]> = {}) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 } },
  })
  return render(
    <QueryClientProvider client={client}>
      <FundingSummarySection
        academicYearId={7}
        filtres={{}}
        enabled
        cloisonne={false}
        {...props}
      />
    </QueryClientProvider>,
  )
}

describe("FundingSummarySection", () => {
  beforeEach(() => {
    get.mockReset()
    droits.has.mockImplementation(() => true)
  })

  afterEach(() => {
    vi.clearAllMocks()
  })

  it("n'affiche rien quand aucune prise en charge n'existe", async () => {
    get.mockResolvedValue(VIDE)
    const { container } = rendre()
    await waitFor(() => expect(get).toHaveBeenCalled())
    expect(container.textContent).toBe("")
  })

  it("n'affiche et ne demande rien sans le droit funding:read", () => {
    droits.has.mockImplementation((droit: string) => droit !== "funding:read")
    const { container } = rendre()
    expect(get).not.toHaveBeenCalled()
    expect(container.textContent).toBe("")
  })

  it("affiche une erreur et relance la requête à la demande", async () => {
    get.mockRejectedValueOnce(new Error("Impossible de contacter le serveur"))
    get.mockResolvedValueOnce(RESUME)
    rendre()

    expect(await screen.findByText("Impossible de charger les prises en charge")).toBeTruthy()
    const reessayer = screen.getByRole("button", { name: /réessayer/i })
    fireEvent.click(reessayer)

    expect(await screen.findByRole("table", { name: "Prises en charge par organisme financeur" })).toBeTruthy()
    expect(get).toHaveBeenCalledTimes(2)
  })

  it("affiche chaque organisme avec sa catégorie et la ligne de total", async () => {
    get.mockResolvedValue(RESUME)
    rendre()

    const tableau = await screen.findByRole("table", { name: "Prises en charge par organisme financeur" })
    expect(tableau.textContent).toContain("Mairie de Yamoussoukro")
    expect(tableau.textContent).toContain("Collectivité")
    expect(tableau.textContent).toContain("Fondation Saint-Augustin")
    expect(tableau.textContent).toContain("Total")
    expect(screen.getByText(/Seul le montant Validé est définitivement encaissé/)).toBeTruthy()
    // Les montants passent par le formateur de l'écran : séparateurs français, sans décimales.
    expect(tableau.textContent).toContain("100\u202f000")
    expect(tableau.textContent).toContain("180\u202f000")
  })

  it("rend aussi les cartes du téléphone, avec le même total validé", async () => {
    get.mockResolvedValue(RESUME)
    rendre()
    await screen.findByRole("table", { name: "Prises en charge par organisme financeur" })

    const total = screen.getByRole("region", { name: "Total" })
    expect(total.textContent).toContain("Validé")
    expect(total.textContent).toContain("100\u202f000 FCFA")
    expect(screen.getAllByRole("article")).toHaveLength(2)
  })

  it("passe l'année et les critères du journal à la requête", async () => {
    get.mockResolvedValue(VIDE)
    rendre({ academicYearId: 7, filtres: { status: "completed", fee_category_id: 3 } })
    await waitFor(() => expect(get).toHaveBeenCalled())
    expect(get).toHaveBeenCalledWith(7, { status: "completed", fee_category_id: 3 })
  })

  it("ne lance rien quand le périmètre est incomplet", () => {
    const { container } = rendre({ enabled: false, academicYearId: undefined })
    expect(get).not.toHaveBeenCalled()
    expect(container.textContent).toBe("")
  })

  it("dit que les chiffres sont ceux de la caisse quand le serveur la cloisonne", async () => {
    get.mockResolvedValue(RESUME)
    rendre({ cloisonne: true })
    expect(await screen.findByText(/Vos versements uniquement/)).toBeTruthy()
  })
})
