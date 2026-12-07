"use client"

import { forwardRef, useState } from "react"
import { Check, ChevronsUpDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { DataError } from "@/components/shared/DataError"
import { useDebounce } from "@/lib/hooks/useDebounce"
import { useFundingCategories } from "@/lib/hooks/useFundingCatalog"
import { useScrollSentinel } from "@/lib/hooks/useScrollSentinel"

interface Props {
  value: number | null
  selectedName?: string
  onChange: (id: number | null, name?: string) => void
  allowAll?: boolean
  disabled?: boolean
  id?: string
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}

export const FundingCategorySelect = forwardRef<HTMLButtonElement, Props>(
  function FundingCategorySelect({ value, selectedName, onChange, allowAll, disabled, ...props }, ref) {
    const [open, setOpen] = useState(false)
    const [search, setSearch] = useState("")
    const [chosen, setChosen] = useState<{ id: number; name: string } | null>(null)
    const q = useDebounce(search.trim())
    const query = useFundingCategories({ q, active: allowAll ? undefined : true }, open)
    const rows = query.data?.pages.flatMap((p) => p.items) ?? []
    const more = query.hasNextPage && !query.isFetchingNextPage
    const sentinel = useScrollSentinel({ actif: open && more, onApproche: () => { void query.fetchNextPage() } })
    const label = value === null || value === 0
      ? allowAll ? "Toutes les catégories" : "Choisir une catégorie"
      : rows.find((row) => row.id === value)?.name ?? (chosen?.id === value ? chosen.name : selectedName) ?? `Catégorie n° ${value}`

    function pick(id: number | null, name?: string) {
      setChosen(id !== null && name ? { id, name } : null)
      onChange(id, name)
      setOpen(false)
      setSearch("")
    }

    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button {...props} ref={ref} type="button" variant="outline" role="combobox"
            aria-expanded={open} disabled={disabled} className="h-11 w-full justify-between font-normal">
            <span className="truncate">{label}</span>
            <ChevronsUpDown aria-hidden className="ml-2 size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[--radix-popover-trigger-width] p-2">
          <Input aria-label="Rechercher une catégorie" placeholder="Rechercher…" value={search}
            maxLength={100} onChange={(e) => setSearch(e.target.value)} className="h-11" />
          <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
            {allowAll && <Button type="button" variant="ghost" className="w-full justify-start"
              onClick={() => pick(null)}>Toutes les catégories</Button>}
            {query.isLoading ? <Skeleton className="h-24 w-full" /> : query.isError ? (
              <DataError message="Catégories indisponibles" onRetry={() => query.refetch()} />
            ) : (
              <>
                {rows.map((row) => (
                  <Button key={row.id} type="button" variant="ghost" className="h-11 w-full justify-between"
                    onClick={() => pick(row.id, row.name)}>
                    <span className="truncate">{row.name}{!row.active && " (archivée)"}</span>
                    {row.id === value && <Check aria-hidden className="size-4 shrink-0" />}
                  </Button>
                ))}
                {!rows.length && <p className="p-2 text-sm text-muted-foreground">Aucune catégorie disponible.</p>}
                <div ref={sentinel} aria-hidden />
                {query.hasNextPage && <Button type="button" variant="outline" className="w-full"
                  disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
                  {query.isFetchingNextPage ? "Chargement…" : "Charger plus"}
                </Button>}
              </>
            )}
          </div>
        </PopoverContent>
      </Popover>
    )
  },
)
