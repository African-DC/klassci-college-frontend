/**
 * Les filtres du journal vivent dans l'adresse : ils se testent contre elle.
 *
 * Le routeur est remplacé par une adresse en mémoire. Ce qui compte est ce
 * que la page envoie au serveur, et ce qu'elle écrit dans l'URL : une clé
 * oubliée ne casse rien à l'écran, elle renvoie les mauvais versements, ou
 * fait perdre un lien partagé.
 */

import { act, renderHook } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { usePaymentFilters } from "./usePaymentFilters"

const routeur = vi.hoisted(() => ({
  adresse: "",
  push: vi.fn(),
  replace: vi.fn(),
}))

vi.mock("next/navigation", () => ({
  usePathname: () => "/admin/payments",
  useRouter: () => ({
    push: (url: string, options?: unknown) => {
      routeur.push(url, options)
      routeur.adresse = url.split("?")[1] ?? ""
    },
    replace: (url: string, options?: unknown) => {
      routeur.replace(url, options)
      routeur.adresse = url.split("?")[1] ?? ""
    },
  }),
  useSearchParams: () => new URLSearchParams(routeur.adresse),
}))

/** Rend le hook, applique une action, puis relit l'état issu de l'adresse. */
function tenir() {
  const rendu = renderHook(() => usePaymentFilters())
  return {
    lire: () => rendu.result.current,
    agir: (action: (h: ReturnType<typeof usePaymentFilters>) => void) => {
      act(() => action(rendu.result.current))
      rendu.rerender()
    },
  }
}

beforeEach(() => {
  routeur.adresse = ""
  routeur.push.mockClear()
  routeur.replace.mockClear()
})

describe("les filtres du journal des versements", () => {
  it("ne demande rien au serveur tant qu'on n'a rien choisi", () => {
    const { lire } = tenir()
    expect(lire().params).toEqual({})
    expect(lire().scope).toBe("current_year")
  })

  it("borne la période sur la journée entière, pas sur minuit", () => {
    // Sans les heures, « au 21 août » exclurait tout ce qui a été encaissé ce jour-là.
    const { agir, lire } = tenir()
    agir((h) => h.setFiltre("dateFrom", "2026-08-21"))
    agir((h) => h.setFiltre("dateTo", "2026-08-21"))
    expect(lire().params).toMatchObject({
      date_from: "2026-08-21T00:00:00",
      date_to: "2026-08-21T23:59:59",
    })
  })

  it("lit en nombre ce que l'adresse porte en texte", () => {
    const { agir, lire } = tenir()
    agir((h) => h.setFiltre("category", 7))
    agir((h) => h.setFiltre("cashier", 55))
    expect(lire().params).toMatchObject({ fee_category_id: 7, received_by: 55 })
  })

  it("ignore une date impossible venue de l'adresse", () => {
    routeur.adresse = "du=2026-02-31"
    const { lire } = tenir()
    expect(lire().filters.dateFrom).toBe("")
    expect(lire().params).toEqual({})
  })

  it("écrit le filtre dans l'adresse, et l'adresse le relit", () => {
    const { agir, lire } = tenir()
    agir((h) => h.setFiltre("status", "completed"))
    expect(routeur.push).toHaveBeenLastCalledWith("/admin/payments?statut=completed", { scroll: false })
    expect(lire().filters.status).toBe("completed")
  })

  it("une frappe dans la recherche remplace l'entrée d'historique au lieu de l'empiler", () => {
    const { agir } = tenir()
    agir((h) => h.setFiltre("search", "Aminata", { historique: false }))
    expect(routeur.replace).toHaveBeenCalledWith("/admin/payments?q=Aminata", { scroll: false })
    expect(routeur.push).not.toHaveBeenCalled()
  })

  it("efface la clé de l'adresse quand on revient à « tous »", () => {
    // « Tous les statuts » passe undefined : la clé disparaît, elle ne reste pas vide.
    const { agir, lire } = tenir()
    agir((h) => h.setFiltre("status", "completed"))
    expect(lire().params).toHaveProperty("status")
    agir((h) => h.setFiltre("status", undefined))
    expect(routeur.adresse).toBe("")
    expect(lire().params).toEqual({})
  })

  it("garde les paramètres qui ne sont pas à lui", () => {
    // L'écran ne possède pas toute l'adresse : un paramètre étranger survit.
    routeur.adresse = "utm=bulletin"
    const { agir } = tenir()
    agir((h) => h.setFiltre("method", "cash"))
    expect(routeur.adresse).toContain("utm=bulletin")
    expect(routeur.adresse).toContain("methode=cash")
  })

  it("modifie un filtre sans effacer les autres", () => {
    const { agir, lire } = tenir()
    agir((h) => h.setFiltre("status", "completed"))
    agir((h) => h.setFiltre("method", "cash"))
    expect(lire().params).toMatchObject({ status: "completed", method: "cash" })
  })

  it("transmet l'identifiant exact du financeur, et le retire au reset", () => {
    const { agir, lire } = tenir()
    agir((h) => h.setFiltre("fundingOrganization", 42))
    expect(lire().params).toEqual({ funding_organization_id: 42 })
    agir((h) => h.reset())
    expect(lire().params).toEqual({})
    expect(routeur.adresse).toBe("")
  })

  it("efface l'élève choisi quand on change de classe", () => {
    const { agir, lire } = tenir()
    agir((h) => h.setFiltre("classId", 2))
    agir((h) => h.setFiltre("studentId", 42))
    expect(lire().params).toEqual({ class_id: 2, student_id: 42 })
    agir((h) => h.setFiltre("classId", 3))
    expect(lire().params).toEqual({ class_id: 3 })
  })

  it("garde l'élève quand on rechoisit la même classe", () => {
    const { agir, lire } = tenir()
    agir((h) => h.setFiltre("classId", 2))
    agir((h) => h.setFiltre("studentId", 42))
    agir((h) => h.setFiltre("classId", 2))
    expect(lire().params).toEqual({ class_id: 2, student_id: 42 })
  })

  it("retire une seule puce, et la date de fin avec celle de début", () => {
    const { agir, lire } = tenir()
    agir((h) => h.setFiltre("dateFrom", "2026-08-01"))
    agir((h) => h.setFiltre("dateTo", "2026-08-31"))
    agir((h) => h.setFiltre("status", "pending"))
    agir((h) => h.retirer("du"))
    expect(lire().filters.dateFrom).toBe("")
    expect(lire().filters.dateTo).toBe("")
    expect(lire().filters.status).toBe("pending")
  })

  it("passer à « toutes années » retire les dates qui ne s'y appliquent plus", () => {
    const { agir, lire } = tenir()
    agir((h) => h.setFiltre("dateFrom", "2026-08-01"))
    agir((h) => h.setPerimetre("all"))
    expect(lire().scope).toBe("all")
    expect(lire().filters.dateFrom).toBe("")
  })

  it("remet les filtres à zéro sans toucher au périmètre ni à l'année", () => {
    // Le bouton de la liste vide, « Effacer les filtres » et « Réinitialiser » de la feuille font tous ceci.
    const { agir, lire } = tenir()
    agir((h) => h.setFiltre("status", "completed"))
    agir((h) => h.setFiltre("method", "cash"))
    agir((h) => h.setPerimetre("today"))
    agir((h) => h.setAnnee(9))
    agir((h) => h.reset())
    expect(lire().params).toEqual({})
    expect(lire().scope).toBe("today")
    expect(lire().pickedYearId).toBe(9)
    expect(routeur.adresse).toBe("perimetre=today&annee=9")
  })

  it("garde le jour comptable du périmètre « date » quand on réinitialise les filtres", () => {
    routeur.adresse = "perimetre=date&date=2026-08-03&statut=pending"
    const { agir, lire } = tenir()
    agir((h) => h.reset())
    expect(lire().accountingDate).toBe("2026-08-03")
    expect(lire().scope).toBe("date")
    expect(lire().filters.status).toBeUndefined()
  })

  it("retirer la puce de périmètre revient à l'année courante, sans toucher aux filtres", () => {
    routeur.adresse = "perimetre=all&du=2026-08-01&statut=pending"
    const { agir, lire } = tenir()
    agir((h) => h.retirer("perimetre"))
    expect(lire().scope).toBe("current_year")
    expect(lire().filters.dateFrom).toBe("2026-08-01")
    expect(lire().filters.status).toBe("pending")
  })

  it("passer à « toutes années » puis revenir ne ressuscite pas les dates effacées", () => {
    const { agir, lire } = tenir()
    agir((h) => h.setFiltre("dateFrom", "2026-08-01"))
    agir((h) => h.setPerimetre("all"))
    agir((h) => h.setPerimetre("current_year"))
    expect(lire().filters.dateFrom).toBe("")
  })

  it("retirer la puce d'année la retire de l'adresse, sans toucher aux filtres", () => {
    const { agir, lire } = tenir()
    agir((h) => h.setAnnee(9))
    agir((h) => h.setFiltre("status", "completed"))
    agir((h) => h.retirer("annee"))
    expect(lire().pickedYearId).toBeUndefined()
    expect(lire().filters.status).toBe("completed")
  })
})
