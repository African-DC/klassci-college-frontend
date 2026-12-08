import { describe, expect, it } from "vitest"
import { render, screen } from "@testing-library/react"
import type { ArchiveEntry } from "@/lib/contracts/archive"
import { ArchiveFate } from "./ArchiveFate"

const fiche: ArchiveEntry = {
  entity_type: "student",
  entity_id: 3,
  label: "Aminata Traoré",
  archived_at: "2026-12-01T09:00:00",
  archived_by: 1,
  archived_by_name: "Sophie Yao",
  archive_reason: null,
}

describe("ArchiveFate", () => {
  it("annonce la suppression automatique à la date fixée", () => {
    render(<ArchiveFate entry={{ ...fiche, auto_delete_at: "2027-03-12" }} />)

    expect(screen.getByText("Suppression automatique le 12 mars 2027")).toBeInTheDocument()
  })

  it("montre la raison de garder, qui l'emporte sur la date", () => {
    render(
      <ArchiveFate
        entry={{ ...fiche, auto_delete_at: "2027-03-12", kept_reason: "Des notes sont enregistrées" }}
      />,
    )

    expect(screen.getByText("Des notes sont enregistrées")).toBeInTheDocument()
    expect(screen.queryByText(/Suppression automatique/)).toBeNull()
  })

  it("une raison vide ne masque pas la date de suppression", () => {
    render(<ArchiveFate entry={{ ...fiche, auto_delete_at: "2027-03-12", kept_reason: "" }} />)

    expect(screen.getByText("Suppression automatique le 12 mars 2027")).toBeInTheDocument()
  })

  it("ne rend rien sans information du serveur", () => {
    const { container } = render(<ArchiveFate entry={fiche} />)

    expect(container).toBeEmptyDOMElement()
  })
})
