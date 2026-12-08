"use client"

import { Check, Loader2, Plus } from "lucide-react"
import { Button } from "@/components/ui/button"
import { CommandGroup, CommandItem } from "@/components/ui/command"
import { Skeleton } from "@/components/ui/skeleton"
import { DataError } from "@/components/shared/DataError"
import type { FundingCategory } from "@/lib/contracts/funding"
import type { CategorySearch } from "./useFundingCategorySearch"

const ALL_VALUE = "toutes-categories"
const CREATE_VALUE = "creer-categorie"

interface Props {
  search: CategorySearch
  value: number | null
  allowAll?: boolean
  creating: boolean
  onPick: (id: number | null, name?: string) => void
  onCreate: () => void
}

function CategoryRow({ row, selected, onPick }: { row: FundingCategory; selected: boolean; onPick: Props["onPick"] }) {
  return (
    <CommandItem value={`categorie-${row.id}`} className="h-11 justify-between" onSelect={() => onPick(row.id, row.name)}>
      <span className="truncate">{row.name}{!row.active && " (archivée)"}</span>
      {selected && <Check aria-hidden className="size-4 shrink-0" />}
    </CommandItem>
  )
}

/** Contenu de la liste du sélecteur : résultats, création, états et « Charger plus ». */
export function FundingCategoryOptions({ search, value, allowAll, creating, onPick, onCreate }: Props) {
  const { query, rows, typed, canCreate, archivedName, showEmpty, emptyMessage, sentinel } = search
  return (
    <>
      {allowAll && (
        <CommandGroup>
          <CommandItem value={ALL_VALUE} className="h-11" onSelect={() => onPick(null)}>Toutes les catégories</CommandItem>
        </CommandGroup>
      )}
      {query.isLoading ? (
        <div className="p-2"><Skeleton className="h-24 w-full" /></div>
      ) : query.isError ? (
        <div className="p-2"><DataError message="Catégories indisponibles" onRetry={() => query.refetch()} /></div>
      ) : (
        <>
          {rows.length > 0 && (
            <CommandGroup>
              {rows.map((row) => <CategoryRow key={row.id} row={row} selected={row.id === value} onPick={onPick} />)}
            </CommandGroup>
          )}
          {canCreate && (
            <CommandGroup>
              <CommandItem value={CREATE_VALUE} className="h-11" disabled={creating} aria-busy={creating} onSelect={onCreate}>
                {creating ? <Loader2 aria-hidden className="animate-spin" /> : <Plus aria-hidden />}
                <span className="truncate">{creating ? `Création de "${typed}"…` : `Créer "${typed}"`}</span>
              </CommandItem>
            </CommandGroup>
          )}
          {archivedName && (
            <p className="px-2 py-3 text-sm text-muted-foreground">
              Une catégorie archivée porte ce nom : réactivez-la dans l’onglet Catégories.
            </p>
          )}
          {showEmpty && <p className="px-2 py-6 text-center text-sm text-muted-foreground">{emptyMessage}</p>}
          <div ref={sentinel} aria-hidden />
          {query.hasNextPage && (
            <Button type="button" variant="outline" className="h-11 w-full" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
              {query.isFetchingNextPage ? "Chargement…" : "Charger plus"}
            </Button>
          )}
        </>
      )}
    </>
  )
}
