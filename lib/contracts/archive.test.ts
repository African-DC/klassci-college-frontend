import { describe, expect, it } from "vitest"
import { ArchiveListSchema } from "./archive"

/**
 * Un serveur plus ancien ne renvoie ni la date de suppression ni la raison de
 * garder : la corbeille doit quand même s'afficher.
 */
describe("ArchiveListSchema", () => {
  const base = {
    entity_type: "student",
    entity_id: 3,
    label: "Aminata Traoré",
    archived_at: "2026-12-01T09:00:00",
    archived_by: 1,
    archived_by_name: "Sophie Yao",
    archive_reason: null,
  }

  it("accepte une fiche sans date de suppression ni raison (serveur ancien)", () => {
    const page = ArchiveListSchema.parse({ items: [base], total: 1, page: 1, size: 50 })

    expect(page.items[0].auto_delete_at).toBeUndefined()
    expect(page.items[0].kept_reason).toBeUndefined()
  })

  it("accepte la date de suppression et la raison de garder", () => {
    const page = ArchiveListSchema.parse({
      items: [
        { ...base, auto_delete_at: "2027-03-12", kept_reason: null },
        { ...base, entity_id: 4, auto_delete_at: null, kept_reason: "Paiements enregistrés" },
      ],
      total: 2,
      page: 1,
      size: 50,
    })

    expect(page.items[0].auto_delete_at).toBe("2027-03-12")
    expect(page.items[1].kept_reason).toBe("Paiements enregistrés")
  })
})
