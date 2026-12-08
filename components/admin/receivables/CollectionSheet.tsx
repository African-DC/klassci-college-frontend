"use client"

import Link from "next/link"
import { ContactActions } from "@/components/shared/ContactActions"
import { Button } from "@/components/ui/button"
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet"
import { Skeleton } from "@/components/ui/skeleton"
import { relationshipLabel, type CollectionFile } from "@/lib/contracts/collection"
import { useCollectionFile } from "@/lib/hooks/useCollection"
import { usePermissions } from "@/lib/hooks/usePermissions"
import { formatFcfa } from "@/lib/utils/money"
import { CollectionForm } from "./CollectionForm"
import { CollectionHistory } from "./CollectionHistory"
import { ReminderHistory } from "./ReminderHistory"

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h3 className="text-sm font-semibold">{title}</h3>
      {children}
    </section>
  )
}

function Line({ label, amount }: { label: React.ReactNode; amount: number }) {
  return (
    <li className="flex min-h-11 items-center justify-between gap-3 text-sm">
      <span className="min-w-0 truncate">{label}</span>
      <span className="shrink-0 font-medium tabular-nums">{formatFcfa(amount)}</span>
    </li>
  )
}

function FileBody({ file, onOpen }: { file: CollectionFile; onOpen: (studentId: number) => void }) {
  const canRemind = usePermissions().has("collections:remind")
  return (
    <>
      <Section title="Joindre la famille">
        {file.guardians.length === 0 && <p className="text-sm text-muted-foreground">Aucun responsable n&apos;est rattaché à cet élève.</p>}
        {file.guardians.map((guardian) => (
          <div key={`${guardian.name}-${guardian.phone}`} className="space-y-2 rounded-xl border p-3 text-sm">
            <p><span className="font-medium">{guardian.name}</span> · {relationshipLabel(guardian.relationship)}</p>
            {guardian.phone
              ? <><p className="tabular-nums">{guardian.phone}</p><ContactActions phone={guardian.phone} /></>
              : <p className="text-muted-foreground">Pas de téléphone enregistré.</p>}
          </div>
        ))}
      </Section>

      <Section title={`Dette totale : ${formatFcfa(file.total_remaining)}`}>
        <ul className="divide-y rounded-xl border px-3">
          {file.years.map((year) => (
            <Line
              key={year.enrollment_id}
              label={<Link className="underline" href={`/admin/enrollments/${year.enrollment_id}`}>{year.academic_year}</Link>}
              amount={year.remaining}
            />
          ))}
        </ul>
        <p className="text-xs text-muted-foreground">Toutes les années, frais facultatifs et échéances à venir compris.</p>
      </Section>

      {file.siblings.length > 0 && (
        <Section title="Frères et sœurs qui doivent aussi">
          <ul className="divide-y rounded-xl border px-3">
            {file.siblings.map((sibling) => (
              <Line
                key={sibling.student_id}
                label={<button type="button" className="min-h-11 underline" onClick={() => onOpen(sibling.student_id)}>{sibling.name}</button>}
                amount={sibling.remaining}
              />
            ))}
          </ul>
        </Section>
      )}

      <Section title="Consigner un suivi"><CollectionForm studentId={file.student_id} /></Section>
      <Section title="Historique"><CollectionHistory events={file.events} /></Section>
      {canRemind && <Section title="Relances"><ReminderHistory studentId={file.student_id} /></Section>}
    </>
  )
}

/** Le dossier d'une famille : qui appeler, pour combien, et ce qui a déjà été dit. */
export function CollectionSheet({ studentId, onOpen, onClose }: {
  studentId: number
  onOpen: (studentId: number) => void
  onClose: () => void
}) {
  const { data, isError, error, refetch } = useCollectionFile(studentId)
  return (
    <Sheet open onOpenChange={(open) => { if (!open) onClose() }}>
      <SheetContent className="w-full space-y-5 overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{data?.student_name ?? "Dossier de recouvrement"}</SheetTitle>
          <SheetDescription>Ce que vous notez ici n&apos;est pas envoyé à la famille.</SheetDescription>
        </SheetHeader>
        {isError && !data ? (
          <div role="alert" className="space-y-3 text-sm">
            <p>Impossible de charger le dossier. {error.message}</p>
            <Button variant="outline" className="h-11" onClick={() => void refetch()}>Réessayer</Button>
          </div>
        ) : data ? (
          <FileBody key={studentId} file={data} onOpen={onOpen} />
        ) : (
          <div aria-label="Chargement du dossier" className="space-y-3">
            <Skeleton className="h-24 rounded-xl" /><Skeleton className="h-40 rounded-xl" />
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
