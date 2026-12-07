"use client"

import { useState } from "react"
import { Building2, Plus, Tags } from "lucide-react"
import { toast } from "sonner"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { DataError } from "@/components/shared/DataError"
import { usePermissions } from "@/lib/hooks/usePermissions"
import { useDebounce } from "@/lib/hooks/useDebounce"
import { useScrollSentinel } from "@/lib/hooks/useScrollSentinel"
import { useFundingCategories, useFundingMutations, useFundingOrganizations } from "@/lib/hooks/useFundingCatalog"
import type { FundingEntry, FundingKind, FundingOrganization } from "@/lib/contracts/funding"
import { FundingCategorySelect } from "./FundingCategorySelect"
import { FundingCategoryForm, FundingOrganizationForm } from "./FundingForms"

function isOrganization(entry: FundingEntry): entry is FundingOrganization {
  return "category_id" in entry
}

function CatalogList({ kind }: { kind: FundingKind }) {
  const { has } = usePermissions()
  const [search, setSearch] = useState("")
  const [status, setStatus] = useState("all")
  const [categoryId, setCategoryId] = useState<number | null>(null)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<FundingEntry | null>(null)
  const [details, setDetails] = useState<FundingEntry | null>(null)
  const [statusTarget, setStatusTarget] = useState<FundingEntry | null>(null)
  const [error, setError] = useState<string | null>(null)
  const q = useDebounce(search.trim())
  const active = status === "all" ? undefined : status === "active"
  const organizations = kind === "organizations"
  const categoryQuery = useFundingCategories({ q, active }, !organizations && has("funding:read"))
  const organizationQuery = useFundingOrganizations({ q, active, category_id: categoryId ?? undefined }, organizations && has("funding:read"))
  const query = organizations ? organizationQuery : categoryQuery
  const rows: FundingEntry[] = (query.data?.pages ?? []).flatMap((page) => [...page.items])
  const actions = useFundingMutations()
  const pending = actions.saveCategory.isPending || actions.saveOrganization.isPending
  const sentinel = useScrollSentinel({
    actif: Boolean(query.hasNextPage && !query.isFetchingNextPage && !query.isError),
    onApproche: () => { void query.fetchNextPage() },
  })

  function begin(entry: FundingEntry | null) {
    setEditing(entry)
    setError(null)
    setFormOpen(true)
  }

  async function submit(save: () => Promise<unknown>) {
    setError(null)
    try {
      await save()
      toast.success("Catalogue mis à jour")
      setFormOpen(false)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible")
    }
  }

  async function changeStatus() {
    if (!statusTarget) return
    try {
      await actions.setActive.mutateAsync({ kind, id: statusTarget.id, active: !statusTarget.active })
      toast.success(statusTarget.active ? "Entrée archivée" : "Entrée réactivée")
      setStatusTarget(null)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Modification impossible")
    }
  }

  if (!has("funding:read")) return null
  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <CardTitle className="flex items-center gap-2 text-lg">
                {organizations ? <Building2 aria-hidden className="size-5 text-primary" /> : <Tags aria-hidden className="size-5 text-primary" />}
                {organizations ? "Organismes financeurs" : "Catégories de financeurs"}
              </CardTitle>
              <CardDescription>
                {organizations ? "Répertoriez les partenaires de votre établissement." : "Créez vos propres catégories, sans liste imposée."}
              </CardDescription>
            </div>
            {has("funding:create") && <Button className="h-11" onClick={() => begin(null)}>
              <Plus aria-hidden className="mr-2 size-4" /> {organizations ? "Nouvel organisme" : "Nouvelle catégorie"}
            </Button>}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Input aria-label="Rechercher dans le catalogue" placeholder="Nom ou code…" maxLength={100}
              value={search} onChange={(e) => setSearch(e.target.value)} className="h-11" />
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger aria-label="Filtrer par statut" className="h-11"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Tous les statuts</SelectItem>
                <SelectItem value="active">Actifs</SelectItem>
                <SelectItem value="archived">Archivés</SelectItem>
              </SelectContent>
            </Select>
            {organizations && <FundingCategorySelect value={categoryId} onChange={setCategoryId} allowAll />}
          </div>
          {query.isLoading ? <Skeleton className="h-48 w-full" /> : query.isError ? (
            <DataError message="Impossible de charger le catalogue." onRetry={() => query.refetch()} />
          ) : (
            <>
              {!rows.length && <p className="py-8 text-center text-sm text-muted-foreground">Aucune entrée ne correspond à la recherche.</p>}
              <div className="divide-y rounded-lg border">
                {rows.map((entry) => (
                  <div key={entry.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-medium">{entry.name}</p>
                      <p className="break-words text-sm text-muted-foreground">
                        {entry.code}{isOrganization(entry) ? ` · ${entry.category_name ?? `Catégorie n° ${entry.category_id}`}` : ""}
                      </p>
                    </div>
                    <Badge variant={entry.active ? "default" : "secondary"}>{entry.active ? "Actif" : "Archivé"}</Badge>
                    <div className="flex flex-wrap gap-2">
                      <Button variant="ghost" className="h-11" onClick={() => setDetails(entry)}>Consulter</Button>
                      {has("funding:update") && <Button variant="outline" className="h-11" onClick={() => begin(entry)}>Modifier</Button>}
                      {has("funding:archive") && <Button variant="outline" className="h-11" onClick={() => setStatusTarget(entry)}>{entry.active ? "Archiver" : "Réactiver"}</Button>}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-sm text-muted-foreground">{rows.length} affichés sur {query.data?.pages[0]?.total ?? 0}</p>
              <div ref={sentinel} aria-hidden />
              {query.hasNextPage && <Button variant="outline" disabled={query.isFetchingNextPage} onClick={() => query.fetchNextPage()}>
                {query.isFetchingNextPage ? "Chargement…" : "Charger plus"}
              </Button>}
            </>
          )}
        </CardContent>
      </Card>
      <Dialog open={formOpen} onOpenChange={(v) => { if (!pending) setFormOpen(v) }}>
        <DialogContent onInteractOutside={(e) => e.preventDefault()} className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{editing ? "Modifier" : "Créer"} {organizations ? "un organisme" : "une catégorie"}</DialogTitle>
            <DialogDescription>Les changements sont enregistrés dans le catalogue de cet établissement.</DialogDescription>
          </DialogHeader>
          {organizations ? <FundingOrganizationForm key={editing?.id ?? "new"} entry={editing && isOrganization(editing) ? editing : undefined}
            pending={pending} error={error} onSubmit={(data) => void submit(() => actions.saveOrganization.mutateAsync({ data, id: editing?.id }))} />
            : <FundingCategoryForm key={editing?.id ?? "new"} entry={editing ?? undefined} pending={pending} error={error}
              onSubmit={(data) => void submit(() => actions.saveCategory.mutateAsync({ data, id: editing?.id }))} />}
        </DialogContent>
      </Dialog>
      <Dialog open={details !== null} onOpenChange={(v) => { if (!v) setDetails(null) }}>
        <DialogContent>
          <DialogHeader><DialogTitle>{details?.name}</DialogTitle><DialogDescription>Informations du catalogue</DialogDescription></DialogHeader>
          {details && <dl className="space-y-3 text-sm">
            <div><dt className="text-muted-foreground">Code</dt><dd>{details.code}</dd></div>
            <div><dt className="text-muted-foreground">Statut</dt><dd>{details.active ? "Actif" : "Archivé"}</dd></div>
            {isOrganization(details) && <>
              <div><dt className="text-muted-foreground">Catégorie</dt><dd>{details.category_name ?? details.category_id}</dd></div>
              {([["Responsable", details.contact_name], ["Téléphone", details.phone], ["E-mail", details.email], ["Adresse", details.address], ["Observations", details.notes]] as const).map(([label, value]) => (
                <div key={label}><dt className="text-muted-foreground">{label}</dt><dd className="whitespace-pre-wrap break-words">{value || "Non renseigné"}</dd></div>
              ))}
            </>}
          </dl>}
        </DialogContent>
      </Dialog>
      <AlertDialog open={statusTarget !== null} onOpenChange={(v) => { if (!v && !actions.setActive.isPending) setStatusTarget(null) }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{statusTarget?.active ? "Archiver" : "Réactiver"} cette entrée ?</AlertDialogTitle>
            <AlertDialogDescription>
              {statusTarget?.name} — {statusTarget?.active ? "La fiche est conservée dans l’historique et ne sera plus proposée pour de nouvelles affectations." : "Cette entrée sera à nouveau disponible."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={actions.setActive.isPending}>Annuler</AlertDialogCancel>
            <AlertDialogAction disabled={actions.setActive.isPending} onClick={(e) => { e.preventDefault(); void changeStatus() }}>Confirmer</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export function FundingCatalogSection() {
  return (
    <Tabs defaultValue="organizations" className="space-y-4">
      <TabsList className="h-auto flex-wrap">
        <TabsTrigger value="organizations">Organismes</TabsTrigger>
        <TabsTrigger value="categories">Catégories</TabsTrigger>
      </TabsList>
      <TabsContent value="organizations"><CatalogList kind="organizations" /></TabsContent>
      <TabsContent value="categories"><CatalogList kind="categories" /></TabsContent>
    </Tabs>
  )
}
