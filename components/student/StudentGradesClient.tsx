"use client"

import { useState } from "react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { groupOwnGrades } from "@/lib/spotlight/student-own-grades"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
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
import { useStudentGrades } from "@/lib/hooks/useStudentPortal"
import { DataError } from "@/components/shared/DataError"
import type { StudentOwnGrade } from "@/lib/contracts/student-portal"

const TYPE_LABELS: Record<string, string> = {
  controle: "Contrôle",
  interro: "Interrogation",
  composition: "Composition",
  devoir: "Devoir",
  examen: "Examen",
  oral: "Oral",
}

export function StudentGradesClient({ spotlightEvaluationId }: { spotlightEvaluationId?: number } = {}) {
  const [trimester, setTrimester] = useState<string | undefined>(undefined)
  const [selectedId, setSelectedId] = useState(spotlightEvaluationId)
  const { data, isLoading, isError, refetch } = useStudentGrades(trimester)
  const groups = groupOwnGrades(data?.items ?? [], selectedId)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-xl tracking-tight">Mes notes</h1>
        <p className="text-sm text-muted-foreground">Résultats par matière et trimestre</p>
      </div>

      {selectedId !== undefined && <Button variant="outline" className="min-h-11" onClick={() => setSelectedId(undefined)}>Afficher toutes mes notes</Button>}

      {/* Filtre trimestre */}
      <div className="flex items-center gap-3">
        <Select
          value={trimester ?? "all"}
          onValueChange={(v) => { setTrimester(v === "all" ? undefined : v); setSelectedId(undefined) }}
        >
          <SelectTrigger
            aria-label="Filtrer par trimestre"
            className="h-11 w-full sm:h-10 sm:w-44"
          >
            <SelectValue placeholder="Trimestre" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les trimestres</SelectItem>
            <SelectItem value="1">1er trimestre</SelectItem>
            <SelectItem value="2">2ème trimestre</SelectItem>
            <SelectItem value="3">3ème trimestre</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {isLoading ? (
        <GradesSkeleton />
      ) : isError ? (
        <DataError message="Impossible de charger les notes." onRetry={() => refetch()} />
      ) : !data ? (
        <div className="rounded-lg border bg-muted/30 py-12 text-center">
          <p className="text-sm text-muted-foreground">Aucune note disponible.</p>
          <p className="mt-1 text-xs text-muted-foreground/80">
            Vos résultats apparaîtront ici dès que vos enseignants saisiront les notes.
          </p>
        </div>
      ) : (
        groups.length === 0 ? (
          <p role="status" className="py-8 text-center text-sm text-muted-foreground">
            {selectedId !== undefined ? "Aucune évaluation correspondante dans votre espace." : "Aucune note pour ce trimestre."}
          </p>
        ) : (
          <div className="space-y-4">
            {groups.map(group => <SubjectCard key={group.subject} subject={group.subject} grades={group.grades} />)}
          </div>
        )
      )}
    </div>
  )
}

function SubjectCard({ subject, grades }: { subject: string; grades: StudentOwnGrade[] }) {
  return (
    <Card className="border-0 shadow-sm ring-1 ring-border">
      <CardHeader className="pb-2">
        <CardTitle className="text-sm font-medium">{subject}</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="text-xs">Évaluation</TableHead>
              <TableHead className="text-xs">Type</TableHead>
              <TableHead className="text-xs text-right">Note</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {grades.map(grade => (
              <TableRow key={grade.id}>
                <TableCell className="text-xs py-2">
                  <span className="font-medium">{grade.evaluation.title}</span>
                  <span className="block text-muted-foreground text-[10px]">
                    {new Date(grade.evaluation.date).toLocaleDateString("fr-FR")} · T{grade.evaluation.trimester} · Coef. {grade.evaluation.coefficient}
                  </span>
                </TableCell>
                <TableCell className="text-xs py-2">
                  <Badge variant="outline" className="text-[10px]">{TYPE_LABELS[grade.evaluation.type] ?? grade.evaluation.type}</Badge>
                </TableCell>
                <TableCell className="text-right py-2">
                  {grade.value !== null ? (
                    <span className={`text-sm font-semibold ${grade.value >= 10 ? "text-emerald-600 dark:text-emerald-400" : "text-destructive"}`}>{grade.value}/20</span>
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </CardContent>
    </Card>
  )
}

function GradesSkeleton() {
  return (
    <div className="space-y-4">
      <Skeleton className="h-20 rounded-lg" />
      {Array.from({ length: 4 }).map((_, i) => (
        <Skeleton key={i} className="h-32 rounded-lg" />
      ))}
    </div>
  )
}
