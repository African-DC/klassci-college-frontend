"use client"

import { useState } from "react"
import { Download, Loader2, School, Send } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet"
import { receivablesApi } from "@/lib/api/receivables"
import type { AgingClassRow, AgingFilters } from "@/lib/contracts/receivables"
import { downloadBlob } from "@/lib/utils"
import { formatFcfa } from "@/lib/utils/money"

interface AgingActionsProps {
  filters: AgingFilters | null
  classes: AgingClassRow[]
  onPickClass: (classId: number) => void
  /** Absent sans le droit de relancer. */
  onRemind?: () => void
}

/** Le point par classe, dans un volet, et les exports. */
export function AgingActions({ filters, classes, onPickClass, onRemind }: AgingActionsProps) {
  const [open, setOpen] = useState(false)
  const [exporting, setExporting] = useState(false)
  const empty = !filters || classes.length === 0

  async function download(format: "pdf" | "xlsx") {
    if (!filters) return
    setExporting(true)
    try {
      downloadBlob(await receivablesApi.exportAging(filters, format), `balance-agee-${filters.academic_year_id}.${format}`)
      toast.success("Balance âgée téléchargée")
    } catch (err) {
      toast.error("Export impossible", { description: err instanceof Error ? err.message : "Veuillez réessayer." })
    } finally {
      setExporting(false)
    }
  }

  return (
    <>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>
          <Button variant="secondary" className="h-11 flex-1 px-2 sm:flex-none sm:px-4" disabled={empty}>
            <School aria-hidden="true" className="mr-2 hidden h-4 w-4 sm:block" /> Par classe
          </Button>
        </SheetTrigger>
        <SheetContent className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader>
            <SheetTitle>Créances par classe</SheetTitle>
            <SheetDescription>Touchez une classe pour n&apos;afficher que ses élèves.</SheetDescription>
          </SheetHeader>
          <ul className="mt-4 divide-y rounded-xl border">
            {classes.map((item) => (
              <li key={item.class_id}>
                <button
                  type="button"
                  className="flex min-h-14 w-full items-center justify-between gap-3 p-3 text-left hover:bg-muted/50"
                  onClick={() => {
                    onPickClass(item.class_id)
                    setOpen(false)
                  }}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-medium">{item.class_name}</span>
                    <span className="text-xs text-muted-foreground">{item.overdue_enrollments} élève(s) en retard</span>
                  </span>
                  <span className="shrink-0 text-right text-sm tabular-nums">
                    <span className="block font-semibold">{formatFcfa(item.overdue)} échus</span>
                    <span className="text-xs text-muted-foreground">sur {formatFcfa(item.remaining)} dus</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </SheetContent>
      </Sheet>

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="secondary" className="h-11 flex-1 px-2 sm:flex-none sm:px-4" disabled={empty || exporting}>
            {exporting
              ? <Loader2 aria-hidden="true" className="mr-2 h-4 w-4 animate-spin" />
              : <Download aria-hidden="true" className="mr-2 hidden h-4 w-4 sm:block" />}
            Exporter
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="min-h-11" onSelect={() => void download("xlsx")}>Excel, par élève et par classe</DropdownMenuItem>
          <DropdownMenuItem className="min-h-11" onSelect={() => void download("pdf")}>PDF à imprimer</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

      {onRemind && (
        <Button className="h-11 flex-1 bg-accent px-2 text-accent-foreground hover:bg-accent/90 sm:flex-none sm:px-4" disabled={!filters} onClick={onRemind}>
          <Send aria-hidden="true" className="mr-2 hidden h-4 w-4 sm:block" /> Relancer
        </Button>
      )}
    </>
  )
}
