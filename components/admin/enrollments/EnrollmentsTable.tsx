"use client"

import { useCallback, useMemo, useState } from "react"
import { useRouter } from "next/navigation"
import type { Route } from "next"
import {
  useBulkValidateEnrollments,
  useDeleteEnrollment,
  useEnrollmentAssignmentCounts,
  useInfiniteEnrollments,
  useValidateEnrollment,
} from "@/lib/hooks/useEnrollments"
import { enrollmentStatusView } from "@/lib/enrollment/status"
import { prochaineEtape, selectionVisible } from "@/lib/enrollment/selection"
import { EnrollmentNextAction } from "@/components/admin/enrollments/EnrollmentNextAction"
import { EnrollmentCheckoutDialog } from "@/components/admin/payments/checkout/EnrollmentCheckoutDialog"
import { checkoutTarget } from "@/components/admin/payments/checkout/checkout-target"
import { usePermissions } from "@/lib/hooks/usePermissions"
import { BulkValidateBar } from "@/components/admin/enrollments/BulkValidateBar"
import { StudentInitialsAvatar, colonnesInscriptions } from "@/components/admin/enrollments/enrollment-columns"
import type { AssignmentPill, Enrollment } from "@/lib/contracts/enrollment"
import { Badge } from "@/components/ui/badge"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { CrudTable } from "@/components/shared/CrudTable"
import { DirectoryFiltersBar } from "@/components/shared/list/DirectoryFiltersBar"
import { MobileEntityListItem } from "@/components/shared/MobileEntityListItem"
import { TrashConfirmDialog } from "@/components/shared/trash/TrashConfirmDialog"
import { useSuppressionFiche } from "@/components/shared/trash/useSuppressionFiche"
import { AssignmentStatusBadge } from "@/components/shared/AssignmentStatusBadge"
import { useDebounce } from "@/lib/hooks/useDebounce"
import { useCurrentAcademicYearId } from "@/lib/hooks/useCurrentAcademicYear"
import { useClasses } from "@/lib/hooks/useClasses"
import { cn } from "@/lib/utils"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

// Cohorte « À valider » = prospect + en_validation. La sémantique queue : c'est
// ce que l'admin doit traiter activement à la rentrée.
/** Reexporte pour les filtres locaux ; la source est `lib/enrollment/selection`. */


const PAGE_SIZE = 20

// Avatar inline avec initiales — pas de photo (les enrollments n'en exposent
// pas, l'admin verra la photo dans la fiche élève).

// Chip de filtre cohorte — duplication locale du pattern StudentsTable. À
// extraire dans `components/shared/FilterChip.tsx` au 3e consommateur (rule
// 3-strikes, redesign-premium.md §architecture).
function FilterChip({
  label,
  count,
  isActive,
  onClick,
  tone = "default",
}: {
  label: string
  /** Absent tant que le serveur n'a pas répondu : on n'affiche pas un faux zéro. */
  count: number | undefined
  isActive: boolean
  onClick: () => void
  tone?: "default" | "warning"
}) {
  const baseClasses =
    "inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-3 text-sm font-medium transition-colors"
  const activeClasses = isActive
    ? tone === "warning"
      ? "border-amber-500 bg-amber-100 text-amber-900"
      : "border-primary bg-primary text-primary-foreground"
    : "border-border bg-muted/40 text-foreground hover:bg-muted"
  return (
    <button type="button" onClick={onClick} className={cn(baseClasses, activeClasses)}>
      <span>{label}</span>
      <span
        className={cn(
          "rounded-full px-1.5 text-[11px] font-semibold tabular-nums",
          isActive
            ? tone === "warning"
              ? "bg-amber-200 text-amber-900"
              : "bg-primary-foreground/20 text-primary-foreground"
            : "bg-background text-muted-foreground",
        )}
      >
        {count ?? "…"}
      </span>
    </button>
  )
}


interface EnrollmentsTableProps {
  /** Année choisie dans le filtre ; partagée avec le bandeau de la page. */
  pickedYearId: number | undefined
  onPickYear: (yearId: number | undefined) => void
}

/** Une inscription se nomme par son élève ; sans lui, par sa seule désignation. */
const nomInscription = (e: { student_first_name?: string | null; student_last_name?: string | null }) =>
  e.student_first_name && e.student_last_name ? `${e.student_first_name} ${e.student_last_name}` : "cette inscription"

export function EnrollmentsTable({ pickedYearId, onPickYear }: EnrollmentsTableProps) {
  const router = useRouter()
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState<string>("a_valider")
  const [classId, setClassId] = useState<string>("")
  const [assignmentChip, setAssignmentChip] = useState<AssignmentPill>("tous")
  const [validateTarget, setValidateTarget] = useState<Enrollment | null>(null)
  const [aEncaisser, setAEncaisser] = useState<Enrollment | null>(null)
  // Les boutons suivent les droits de CETTE école, jamais un nom de rôle :
  // un établissement confie la caisse au secrétariat, un autre à un caissier.
  const { has } = usePermissions()
  const peutValider = has("enrollments:validate")
  const peutEncaisser = has("payments:create")
  const debouncedSearch = useDebounce(search)
  const { academicYearId, years } = useCurrentAcademicYearId(pickedYearId)
  const { data: classesData } = useClasses({ size: 100 })
  const classes = classesData?.items ?? []

  const params = useMemo(
    () => ({
      size: PAGE_SIZE,
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(status ? { status } : {}),
      ...(classId ? { class_id: Number(classId) } : {}),
      ...(academicYearId != null ? { academic_year_id: academicYearId } : {}),
      ...(assignmentChip !== "tous" ? { assignment: assignmentChip } : {}),
    }),
    [debouncedSearch, status, classId, academicYearId, assignmentChip],
  )
  // Les pastilles comptent toute la sélection, côté serveur : la liste se
  // charge par pages, et compter les lignes affichées sous-estimait tout.
  const countFilters = useMemo(
    () => ({
      ...(debouncedSearch ? { search: debouncedSearch } : {}),
      ...(status ? { status } : {}),
      ...(classId ? { class_id: Number(classId) } : {}),
      ...(academicYearId != null ? { academic_year_id: academicYearId } : {}),
    }),
    [debouncedSearch, status, classId, academicYearId],
  )
  const { data: assignmentCounts } = useEnrollmentAssignmentCounts(countFilters)

  const { data, isLoading, isError, error, refetch, scrollInfini } = useInfiniteEnrollments(params)
  const deleteMutation = useDeleteEnrollment()
  const suppression = useSuppressionFiche<Enrollment>(deleteMutation, nomInscription)
  const validateMutation = useValidateEnrollment()
  const bulkValidate = useBulkValidateEnrollments()
  // Les cases cochees. Ce qui part au serveur est `selectionVisible`, son
  // intersection avec la page affichee : voir plus bas.
  const [selection, setSelection] = useState<Set<number>>(new Set())

  const allItems = data?.items ?? []

  // Le filtre d'affectation est appliqué par le serveur : la page chargée
  // est déjà la bonne sélection.
  const filteredItems = allItems


  const handleSearchChange = useCallback((value: string) => {
    setSearch(value)
  }, [])

  const handleAssignmentChipClick = useCallback((key: AssignmentPill) => {
    setAssignmentChip(key)
  }, [])

  const handleValidate = useCallback(() => {
    if (!validateTarget) return
    validateMutation.mutate(validateTarget.id, {
      onSettled: () => setValidateTarget(null),
    })
  }, [validateMutation, validateTarget])

  // Une liste vide à cause du filtre d'affectation n'est pas une absence de
  // données : sans cette nuance l'admin croit avoir perdu ses inscriptions.
  const emptyMessage =
    assignmentChip === "tous"
      ? "Aucune inscription trouvée"
      : "Aucune inscription ne correspond à cette affectation"

  /** Les lignes affichees qu'on peut valider maintenant : versement recu, et droit de le faire. */
  const validables = useMemo(
    () => (peutValider ? filteredItems.filter((e) => prochaineEtape(e) === "valider") : []),
    [filteredItems, peutValider],
  )
  // Ce qui partira au serveur : voir `lib/enrollment/selection.ts`, ou le
  // calcul est teste.
  const aEnvoyer = useMemo(
    () => selectionVisible(filteredItems, selection),
    [filteredItems, selection],
  )
  const toutSelectionne = validables.length > 0 && validables.length === aEnvoyer.length

  const basculer = useCallback((id: number) => {
    setSelection((prec) => {
      const suivant = new Set(prec)
      if (suivant.has(id)) suivant.delete(id)
      else suivant.add(id)
      return suivant
    })
  }, [])

  const columns = useMemo(
    () =>
      colonnesInscriptions({
        selection,
        basculer,
        toutSelectionne,
        validables,
        onValider: setValidateTarget,
        onEncaisser: setAEncaisser,
        peutEncaisser,
        peutValider,
        onToutSelectionner: (tout: boolean) =>
          setSelection(tout ? new Set(validables.map((e) => e.id)) : new Set()),
      }),
    // Sans ces dependances, cocher une case ne redessine pas les cellules :
    // l'etat change, l'ecran ne bouge pas.
    [basculer, selection, toutSelectionne, validables, peutEncaisser, peutValider],
  )

  const extraFilterCount = [status !== "a_valider", classId, pickedYearId != null].filter(Boolean).length

  return (
    <div className="space-y-4">
      <DirectoryFiltersBar
        search={search}
        onSearchChange={handleSearchChange}
        placeholder="Rechercher un élève..."
        activeCount={extraFilterCount}
        onReset={() => {
          setStatus("a_valider")
          setClassId("")
          onPickYear(undefined)
        }}
      >
        <Select
          value={status || "all"}
          onValueChange={(v) => setStatus(v === "all" ? "" : v)}
        >
          <SelectTrigger className="h-10 w-[170px]" aria-label="Filtrer par statut">
            <SelectValue placeholder="Statut" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Tous les statuts</SelectItem>
            <SelectItem value="a_valider">À valider</SelectItem>
            <SelectItem value="valide">Validées</SelectItem>
            <SelectItem value="prospect">Dossier ouvert</SelectItem>
            <SelectItem value="en_validation">En attente de validation</SelectItem>
            <SelectItem value="rejete">Rejetées</SelectItem>
            <SelectItem value="annule">Annulées</SelectItem>
          </SelectContent>
        </Select>
        <Select
          value={classId || "all"}
          onValueChange={(v) => setClassId(v === "all" ? "" : v)}
        >
          <SelectTrigger className="h-10 w-[160px]" aria-label="Filtrer par classe">
            <SelectValue placeholder="Classe" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Toutes les classes</SelectItem>
            {classes.map((c) => (
              <SelectItem key={c.id} value={String(c.id)}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Select
          value={academicYearId ? String(academicYearId) : undefined}
          onValueChange={(v) => onPickYear(Number(v))}
        >
          <SelectTrigger className="h-10 w-[160px]" aria-label="Année scolaire">
            <SelectValue placeholder="Année scolaire" />
          </SelectTrigger>
          <SelectContent>
            {(years ?? []).map((y) => (
              <SelectItem key={y.id} value={String(y.id)}>
                {y.name}
                {y.is_current ? " (en cours)" : ""}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </DirectoryFiltersBar>

      {/* Second axe : l'affectation. Séparé du pipeline de validation parce
          qu'il répond à une autre question — non pas « que dois-je traiter »
          mais « qui l'État subventionne », ce que le comptable croise avec la
          grille tarifaire. */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-x-visible">
        <span className="shrink-0 text-xs font-medium text-muted-foreground">Affectation</span>
        <FilterChip
          label="Tous"
          count={assignmentCounts?.tous}
          isActive={assignmentChip === "tous"}
          onClick={() => handleAssignmentChipClick("tous")}
        />
        <FilterChip
          label="Affectés"
          count={assignmentCounts?.affectes}
          isActive={assignmentChip === "affectes"}
          onClick={() => handleAssignmentChipClick("affectes")}
        />
        <FilterChip
          label="Non affectés"
          count={assignmentCounts?.non_affectes}
          isActive={assignmentChip === "non_affectes"}
          onClick={() => handleAssignmentChipClick("non_affectes")}
        />
        <FilterChip
          label="Non renseigné"
          count={assignmentCounts?.non_renseigne}
          isActive={assignmentChip === "non_renseigne"}
          onClick={() => handleAssignmentChipClick("non_renseigne")}
        />
      </div>

      {/* La barre n'apparait qu'une fois quelque chose de selectionne : une
          barre vide en permanence occupe la hauteur d'une ligne pour ne rien
          dire, sur un ecran ou la liste est deja longue. */}
      <BulkValidateBar
        nombre={aEnvoyer.length}
        enCours={bulkValidate.isPending}
        onAnnuler={() => setSelection(new Set())}
        onValider={() =>
          bulkValidate.mutate(aEnvoyer.map((e) => e.id), {
            // On vide apres coup : les statuts ont change, garder la
            // selection proposerait de valider ce qui vient de l'etre.
            onSuccess: () => setSelection(new Set()),
          })
        }
      />

      {/* Desktop : table dense via CrudTable. Mobile : liste minimaliste +
          bouton Valider distinct (Wave-style — la zone tap-to-drill n'avale
          pas l'action). */}
      <div className="hidden md:block">
        <CrudTable<Enrollment>
          data={{
            items: filteredItems,
            // `total` vient du serveur : les puces retirent des lignes de
            // l'affichage, elles ne changent pas ce que la base contient.
            total: data?.total ?? filteredItems.length,
            size: data?.size ?? PAGE_SIZE,
            page: 1,
            total_pages: 1,
          }}
          columns={columns}
          isLoading={isLoading}
          isError={isError}
          error={error}
          refetch={refetch}
          deleteMutation={deleteMutation}
          onRowClick={(item) => router.push(`/admin/enrollments/${item.id}`)}
          renderEditModal={() => null}
          getItemLabel={(e) => `#${e.id}`}
          emptyMessage={emptyMessage}
          errorMessage="Impossible de charger les inscriptions"
          corbeille={{ nomDe: nomInscription }}
          scrollInfini={scrollInfini}
        />
      </div>

      <TrashConfirmDialog
        nom={suppression.nom}
        isPending={suppression.isPending}
        onClose={suppression.fermer}
        onConfirm={suppression.confirmer}
      />

      <div className="space-y-2 md:hidden">
        {isLoading && (
          <p className="rounded-lg border bg-muted/30 p-4 text-center text-sm text-muted-foreground">
            Chargement…
          </p>
        )}
        {!isLoading && filteredItems.length === 0 && (
          <p className="rounded-lg border bg-muted/30 p-6 text-center text-sm text-muted-foreground">
            {emptyMessage}
          </p>
        )}
        {filteredItems.map((e) => (
          <div key={e.id} className="space-y-2">
            <MobileEntityListItem
              href={`/admin/enrollments/${e.id}` as Route}
              onSupprimer={() => suppression.ouvrir(e)}
              libelleSuppression={`Supprimer ${nomInscription(e)}`}
              avatar={
                <StudentInitialsAvatar
                  firstName={e.student_first_name}
                  lastName={e.student_last_name}
                  size="sm"
                />
              }
              primary={
                <span>
                  {e.student_first_name} {e.student_last_name}
                </span>
              }
              secondary={`${e.class_name ?? `#${e.class_id}`} · ${e.academic_year_name}`}
              status={
                <div className="flex flex-col items-end gap-1">
                  <Badge variant="secondary" className="text-[10px]">
                    {enrollmentStatusView(e.status).label}
                  </Badge>
                  <AssignmentStatusBadge status={e.assignment_status} className="text-[10px]" />
                </div>
              }
            />
            <EnrollmentNextAction
              enrollment={e}
              peutEncaisser={peutEncaisser}
              peutValider={peutValider}
              onEncaisser={setAEncaisser}
              onValider={setValidateTarget}
              wide
            />
          </div>
        ))}
      </div>

      <AlertDialog
        open={validateTarget !== null}
        onOpenChange={(open) => !open && setValidateTarget(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Valider l&apos;inscription ?</AlertDialogTitle>
            <AlertDialogDescription>
              Vous êtes sur le point de valider l&apos;inscription de{" "}
              <strong>
                {validateTarget?.student_first_name} {validateTarget?.student_last_name}
              </strong>{" "}
              en {validateTarget?.class_name ?? "—"} pour {validateTarget?.academic_year_name}. L&apos;inscription
              passera au statut « validé ».
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={validateMutation.isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleValidate}
              disabled={validateMutation.isPending}
              className="bg-emerald-600 hover:bg-emerald-700 focus:ring-emerald-600"
            >
              {validateMutation.isPending ? "Validation…" : "Valider"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <EnrollmentCheckoutDialog
        target={aEncaisser ? checkoutTarget(aEncaisser) : null}
        onClose={() => setAEncaisser(null)}
      />
    </div>
  )
}
