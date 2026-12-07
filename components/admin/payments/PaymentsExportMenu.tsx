"use client"

import { ChevronDown, Download, Eye, FileSpreadsheet, Loader2, Receipt } from "lucide-react"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { heroGlassBtn } from "@/components/shared/PageHero"
import { cn } from "@/lib/utils"
import type { ExportEnCours } from "@/lib/hooks/usePaymentsExports"

interface PaymentsExportMenuProps {
  /** Rien à exporter, ou périmètre incomplet. */
  desactive: boolean
  enCours: ExportEnCours
  onExporter: (format: "pdf" | "xlsx" | "csv") => void
  onApercu: () => void
  /** Présent seulement pour un périmètre « jour » : le bordereau de caisse. */
  bordereau?: { libelle: string; onBordereau: () => void; desactive: boolean }
}

/**
 * Les quatre exports du journal et le bordereau de caisse, groupés sous un
 * seul bouton. Ils étaient quatre boutons de verre dans le bandeau ; un seul
 * suffit à l'œil, et le téléphone n'en affiche plus une rangée entière.
 */
export function PaymentsExportMenu({ desactive, enCours, onExporter, onApercu, bordereau }: PaymentsExportMenuProps) {
  const occupe = enCours !== null
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          className={cn(heroGlassBtn, "h-11 px-2.5 sm:h-9 sm:px-3.5 disabled:cursor-not-allowed disabled:opacity-50")}
          disabled={desactive || occupe}
          aria-label="Exporter le journal des paiements"
        >
          {occupe ? <Loader2 className="animate-spin" aria-hidden="true" /> : <Download aria-hidden="true" />}
          Exporter
          <ChevronDown className="hidden sm:block" aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuItem className="min-h-11 gap-2 sm:min-h-9" onSelect={() => onExporter("xlsx")}>
          <FileSpreadsheet aria-hidden="true" /> Excel, journal des versements
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-11 gap-2 sm:min-h-9" onSelect={() => onExporter("csv")} title="Une ligne par catégorie imputée ; montant validé séparé">
          <FileSpreadsheet aria-hidden="true" /> CSV, imputations détaillées
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-11 gap-2 sm:min-h-9" onSelect={() => onExporter("pdf")}>
          <Download aria-hidden="true" /> PDF, journal des versements
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-11 gap-2 sm:min-h-9" onSelect={onApercu}>
          <Eye aria-hidden="true" /> Aperçu avant impression
        </DropdownMenuItem>
        {bordereau && (
          <DropdownMenuItem
            className="min-h-11 gap-2 sm:min-h-9"
            disabled={bordereau.desactive}
            onSelect={bordereau.onBordereau}
            title="Bordereau complet de la date, disponible sans filtre complémentaire"
          >
            <Receipt aria-hidden="true" /> {bordereau.libelle}
          </DropdownMenuItem>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
