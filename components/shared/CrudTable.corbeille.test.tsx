import { describe, expect, it, vi } from "vitest"
import { fireEvent, render, screen } from "@testing-library/react"
import type { ColumnDef } from "@tanstack/react-table"
import { CrudTable } from "./CrudTable"

interface Personne {
  id: number
  first_name: string
  last_name: string
}

const colonnes: ColumnDef<Personne>[] = [
  { accessorKey: "last_name", header: "Nom" },
]

const donnees = {
  items: [{ id: 3, first_name: "Aminata", last_name: "Traoré" }],
  total: 1,
  page: 1,
  size: 1,
  total_pages: 1,
}

function tableau(props: Partial<Parameters<typeof CrudTable<Personne>>[0]> & { mutate: ReturnType<typeof vi.fn> }) {
  const { mutate, ...reste } = props
  return (
    <CrudTable<Personne>
      data={donnees}
      columns={colonnes}
      isLoading={false}
      isError={false}
      error={null}
      refetch={vi.fn()}
      deleteMutation={{ mutate, isPending: false }}
      renderEditModal={() => null}
      getItemLabel={(p) => `${p.last_name} ${p.first_name}`}
      emptyMessage="Aucun"
      errorMessage="Erreur"
      {...reste}
    />
  )
}

/**
 * Une table dont les fiches vont à la corbeille : le dialogue dit « corbeille »,
 * et l'envoi transporte l'id sans motif tant qu'on n'en écrit pas.
 */
describe("CrudTable avec corbeille", () => {
  it("nomme la personne dans le dialogue et parle de la corbeille", () => {
    render(
      tableau({
        mutate: vi.fn(),
        corbeille: { nomDe: (p) => `${p.first_name} ${p.last_name}` },
      }),
    )

    fireEvent.click(screen.getByRole("button", { name: "Supprimer Traoré Aminata" }))

    expect(screen.getByRole("heading", { name: "Supprimer Aminata Traoré ?" })).toBeInTheDocument()
    expect(screen.getByText(/va dans la corbeille/)).toBeInTheDocument()
  })

  it("met la fiche à la corbeille avec l'id et sans motif", () => {
    const mutate = vi.fn()
    render(
      tableau({
        mutate,
        corbeille: { nomDe: (p) => `${p.first_name} ${p.last_name}` },
      }),
    )

    fireEvent.click(screen.getByRole("button", { name: "Supprimer Traoré Aminata" }))
    fireEvent.click(screen.getByRole("button", { name: "Supprimer", exact: true }))

    expect(mutate).toHaveBeenCalledWith({ id: 3, reason: undefined }, expect.any(Object))
  })
})

/**
 * Sans corbeille, la suppression reste définitive : son dialogue ne doit jamais
 * mentionner une corbeille qui n'existe pas pour cette ressource.
 */
describe("CrudTable sans corbeille", () => {
  it("garde le dialogue de suppression définitive, sans parler de corbeille", () => {
    const mutate = vi.fn()
    render(tableau({ mutate }))

    fireEvent.click(screen.getByRole("button", { name: "Supprimer Traoré Aminata" }))

    expect(screen.getByRole("heading", { name: "Confirmer la suppression" })).toBeInTheDocument()
    expect(screen.getByText(/Cette action est irréversible/)).toBeInTheDocument()
    expect(document.body.textContent).not.toMatch(/corbeille/i)

    fireEvent.click(screen.getByRole("button", { name: "Supprimer", exact: true }))
    expect(mutate).toHaveBeenCalledWith({ id: 3 }, expect.any(Object))
  })
})
