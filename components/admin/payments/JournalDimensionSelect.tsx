"use client"

import { useState } from "react"
import { Check, ChevronsUpDown, X } from "lucide-react"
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
  kind: "classes" | "students"
  value?: number
  onChange: (id?: number) => void
  academicYearId?: number
  linkedYearOnly?: boolean
  classId?: number
}

export function JournalDimensionSelect({ kind, value, onChange, academicYearId, linkedYearOnly, classId }: Props) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState("")
  const [selected, setSelected] = useState<{ id: number; name: string } | null>(null)
  const { data: session, status } = useSession()
  const q = useDebounce(search.trim())
  const student = kind === "students"
  const singular = student ? "élève" : "classe"
  const query = useInfiniteQuery({
    queryKey: ["journal-dimensions", session?.tenantId, session?.user?.id, kind, academicYearId, linkedYearOnly, classId, q],
    queryFn: ({ pageParam }) => paymentsApi.journalDimensions(kind, q, pageParam,
      { academic_year_id: academicYearId, linked_year_only: linkedYearOnly, class_id: classId }),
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
    (selected?.id === value ? selected?.name : undefined)
  const label = value ? `${name ?? singular} · n° ${value}` : student ? "Tous les élèves" : "Toutes les classes"
  return (
    <div className="flex w-full items-center gap-1 sm:w-[230px]">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" role="combobox" aria-expanded={open}
            aria-label={`Filtrer par ${singular}`} className="h-11 min-w-0 flex-1 justify-between font-normal">
            <span className="truncate">{label}</span>
            <ChevronsUpDown aria-hidden className="size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-[--radix-popover-trigger-width] min-w-[220px] p-2">
          <Input aria-label={`Rechercher par ${singular}`} placeholder={student ? "Nom ou matricule…" : "Nom de classe…"}
            maxLength={100} value={search} onChange={(e) => setSearch(e.target.value)} className="h-11" />
          <div className="mt-2 max-h-64 space-y-1 overflow-y-auto">
            {query.isLoading ? <Skeleton className="h-24 w-full" /> : query.isError ? (
              <DataError message="Options indisponibles." onRetry={() => query.refetch()} />
            ) : <>
              {rows.map((row) => <Button key={row.id} type="button" variant="ghost"
                className="h-auto min-h-11 w-full justify-between py-2"
                onClick={() => { setSelected(row); onChange(row.id); setOpen(false); setSearch("") }}>
                <span className="min-w-0 text-left">
                  <span className="block truncate">{row.name} · n° {row.id}</span>
                  {row.detail && <span className="block truncate text-xs text-muted-foreground">{row.detail}</span>}
                </span>
                {value === row.id && <Check aria-hidden className="size-4 shrink-0" />}
              </Button>)}
              {!rows.length && <p className="p-2 text-sm text-muted-foreground">Aucun résultat dans votre journal.</p>}
              <div ref={sentinel} aria-hidden />
              {query.hasNextPage && <Button type="button" variant="outline" className="w-full"
                disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
                {query.isFetchingNextPage ? "Chargement…" : "Charger plus"}
              </Button>}
            </>}
          </div>
        </PopoverContent>
      </Popover>
      {value != null && <Button type="button" variant="ghost" size="icon"
        aria-label={`Effacer le filtre ${singular}`} onClick={() => { onChange(undefined); setSelected(null) }}>
        <X className="h-4 w-4" />
      </Button>}
    </div>
  )
}
