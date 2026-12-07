"use client"

import { forwardRef, useState } from "react"
import { Check, ChevronsUpDown } from "lucide-react"
import { useInfiniteQuery } from "@tanstack/react-query"
import { useSession } from "next-auth/react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Skeleton } from "@/components/ui/skeleton"
import { DataError } from "@/components/shared/DataError"
import { useDebounce } from "@/lib/hooks/useDebounce"
import { useScrollSentinel } from "@/lib/hooks/useScrollSentinel"
import { pageSuivante } from "@/lib/hooks/pagination"
import { paymentsApi } from "@/lib/api/payments"

interface Props {
  value: number | null
  onChange: (value: number) => void
  id?: string
  historical?: boolean
  "aria-label"?: string
  "aria-invalid"?: boolean
  "aria-describedby"?: string
}

export const FundingOrganizationSelect = forwardRef<HTMLButtonElement, Props>(
  function FundingOrganizationSelect({ value, onChange, historical = false, ...props }, ref) {
    const [open, setOpen] = useState(false)
    const [search, setSearch] = useState("")
    const [selected, setSelected] = useState<{ id: number; name: string } | null>(null)
    const { data: session, status } = useSession()
    const q = useDebounce(search.trim())
    const query = useInfiniteQuery({
      queryKey: ["funding-payment-options", session?.tenantId, session?.user?.id, historical, q],
      queryFn: ({ pageParam }) => paymentsApi.fundingOptions(q, pageParam, historical),
      initialPageParam: 1,
      getNextPageParam: (last, pages) => pageSuivante(last, pages.length),
      enabled: open && status === "authenticated" && !!session?.tenantId && !session?.error,
      gcTime: 0,
    })
    const rows = query.data?.pages.flatMap((page) => page.items) ?? []
    const sentinel = useScrollSentinel({
      actif: open && !!query.hasNextPage && !query.isFetchingNextPage && !query.isError,
      onApproche: () => { void query.fetchNextPage() },
    })
    const name = rows.find((row) => row.id === value)?.name ??
      (selected && selected.id === value ? selected.name : null)
    const label = name ? (historical ? `${name} · n° ${value}` : name) :
      (value ? `Organisme n° ${value}` : historical ? "Tous les financeurs" : "Sélectionner un financeur")
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button {...props} ref={ref} type="button" variant="outline" role="combobox"
            aria-expanded={open} className="h-11 w-full justify-between font-normal">
            <span className="truncate">{label}</span>
            <ChevronsUpDown aria-hidden className="size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[--radix-popover-trigger-width] p-2">
          <Input aria-label="Rechercher un financeur" placeholder="Nom de l’organisme…" maxLength={100}
            value={search} onChange={(e) => setSearch(e.target.value)} className="h-11" />
          <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
            {query.isLoading ? <Skeleton className="h-24 w-full" /> : query.isError ? (
              <DataError message="Financeurs indisponibles." onRetry={() => query.refetch()} />
            ) : <>
              {rows.map((row) => <Button key={row.id} type="button" variant="ghost"
                className="h-auto min-h-11 w-full justify-between py-2"
                onClick={() => { setSelected(row); onChange(row.id); setOpen(false); setSearch("") }}>
                <span className="min-w-0 text-left">
                  <span className="block truncate">{row.name}{historical ? ` · n° ${row.id}` : ""}</span>
                  <span className="block truncate text-xs text-muted-foreground">{row.category_name}</span>
                </span>
                {value === row.id && <Check aria-hidden className="size-4 shrink-0" />}
              </Button>)}
              {!rows.length && <p className="p-2 text-sm text-muted-foreground">{historical ? "Aucun financeur dans votre journal." : "Aucun financeur actif disponible."}</p>}
              <div ref={sentinel} aria-hidden />
              {query.hasNextPage && <Button type="button" variant="outline" className="w-full"
                disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
                {query.isFetchingNextPage ? "Chargement…" : "Charger plus"}
              </Button>}
            </>}
          </div>
        </PopoverContent>
      </Popover>
    )
  },
)
