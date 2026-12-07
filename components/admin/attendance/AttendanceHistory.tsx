"use client"

import { useState } from "react"
import { Skeleton } from "@/components/ui/skeleton"
import { Input } from "@/components/ui/input"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { AttendanceStatusBadge } from "./AttendanceStatusBadge"
import { useInfiniteAttendanceHistory } from "@/lib/hooks/useAttendance"
import { useScrollSentinel } from "@/lib/hooks/useScrollSentinel"
import type { AttendanceStatus, AttendanceHistoryParams } from "@/lib/contracts/attendance"

// Formater une date avec guard contre les valeurs invalides
function formatDate(raw: string): string {
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? "Date inconnue" : d.toLocaleDateString("fr-FR", { timeZone: "Africa/Abidjan" })
}

interface AttendanceHistoryProps {
  classId?: number
  absentToday?: boolean
}

export function AttendanceHistory({ classId, absentToday = false }: AttendanceHistoryProps) {
  // The school timezone is Côte d’Ivoire, independent of the workstation.
  const [today] = useState(() => {
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Abidjan", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date())
    return ["year", "month", "day"].map(type => parts.find(p => p.type === type)?.value).join("-")
  })
  const [dateFrom, setDateFrom] = useState(absentToday ? today : "")
  const [dateTo, setDateTo] = useState(absentToday ? today : "")
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | undefined>(absentToday ? "absent" : undefined)

  const params: AttendanceHistoryParams = {
    ...(classId && { class_id: classId }),
    ...(dateFrom && { date_from: dateFrom }),
    ...(dateTo && { date_to: dateTo }),
    ...(statusFilter && { status: statusFilter }),
  }

  const { data, isLoading, isError, forbidden, refetch, scrollInfini } = useInfiniteAttendanceHistory(params)

  const sentinelle = useScrollSentinel({
    actif: !forbidden && !isLoading && scrollInfini.resteAcharger && !scrollInfini.chargeEnCours,
    onApproche: scrollInfini.chargerSuite,
  })
  const records = data?.items ?? []
  if (forbidden) return <p role="alert" className="py-12 text-center text-sm text-muted-foreground">Vous n’avez pas accès à l’historique administratif des présences.</p>

  return (
    <div className="space-y-4">
      {/* Filtres */}
      <div className="flex flex-wrap items-end gap-3">
        <div className="space-y-1">
          <label htmlFor="history-date-from" className="text-xs text-muted-foreground">Date début</label>
          <Input
            id="history-date-from"
            type="date"
            value={dateFrom}
            onChange={(e) => { setDateFrom(e.target.value) }}
            className="w-40"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="history-date-to" className="text-xs text-muted-foreground">Date fin</label>
          <Input
            id="history-date-to"
            type="date"
            value={dateTo}
            onChange={(e) => { setDateTo(e.target.value) }}
            className="w-40"
          />
        </div>
        <Select
          value={statusFilter ?? "all"}
          onValueChange={(v) => { setStatusFilter(v === "all" ? undefined : (v as AttendanceStatus)) }}
        >
          <SelectTrigger className="w-40">
            <SelectValue placeholder="Statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les statuts</SelectItem>
            <SelectItem value="present">Présent</SelectItem>
            <SelectItem value="absent">Absent</SelectItem>
            <SelectItem value="late">Retard</SelectItem>
            <SelectItem value="excused">Excusé</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* Tableau */}
      {isLoading ? (
        <div className="space-y-2">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-12" />
          ))}
        </div>
      ) : isError ? (
        <div role="alert" className="py-12 text-center text-sm text-muted-foreground">
          <p>Impossible de charger l’historique des présences.</p>
          <button type="button" className="mt-2 min-h-11 underline" onClick={() => void refetch()}>Réessayer</button>
        </div>
      ) : records.length === 0 ? (
        <div className="py-12 text-center text-sm text-muted-foreground">
          Aucun enregistrement trouvé pour les filtres sélectionnés.
        </div>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Élève</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Statut</TableHead>
                <TableHead className="text-sm text-muted-foreground">Noté à</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {records.map((record) => (
                <TableRow key={record.id}>
                  <TableCell className="font-medium">#{record.student_id}</TableCell>
                  <TableCell>{formatDate(record.attendance_date)}</TableCell>
                  <TableCell>
                    <AttendanceStatusBadge status={record.status} />
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {record.time_in ?? "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Charger la suite en approchant du bas. Le compte distingue ce qui
          est affiché de ce que le serveur annonce : un registre d'appel
          couvre l'année, on n'en voit jamais le fond. */}
      <div ref={sentinelle} aria-hidden="true" className="h-px" />
      {records.length > 0 && (
        <p className="text-center text-xs text-muted-foreground" aria-live="polite">
          {scrollInfini.chargeEnCours
            ? "Chargement…"
            : scrollInfini.resteAcharger
              ? `${records.length} sur ${data?.total ?? records.length}`
              : `${records.length} enregistrement${records.length > 1 ? "s" : ""}, tout est affiché`}
        </p>
      )}
    </div>
  )
}
