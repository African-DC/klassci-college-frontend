"use client"

import { useState } from "react"
import { useSession } from "next-auth/react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { z } from "zod"
import { Search } from "lucide-react"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog"
import { Textarea } from "@/components/ui/textarea"
import { usePermissions } from "@/lib/hooks/usePermissions"
import { apiFetch, safeValidate } from "@/lib/api/client"

const permission = "super-admin:tenants:spotlight:write"
const State = z.object({ remote_enabled: z.boolean() })

export function SpotlightPilotCard({ slug }: { slug: string }) {
  const { data: session, status } = useSession()
  const { has, isLoading, isFetching } = usePermissions()
  if (status !== "authenticated" || session?.error || !session?.accessToken
      || !session.tenantId || !session.user?.id || isLoading || isFetching || !has(permission)) return null
  const identity = [session.tenantId, session.user.id, session.user.role, slug]
  return <PilotControl key={JSON.stringify(identity)} slug={slug} identity={identity} token={session.accessToken} />
}

function PilotControl({ slug, identity, token }: { slug: string; identity: string[]; token: string }) {
  const client = useQueryClient()
  const key = ["spotlight-pilot-admin", ...identity]
  const path = `/super-admin/tenants/${encodeURIComponent(slug)}/spotlight`
  const headers = { Authorization: `Bearer ${token}` }
  const state = useQuery({
    queryKey: key,
    queryFn: async ({ signal }) => safeValidate(State, await apiFetch<unknown>(path, {
      headers, signal, cache: "no-store",
    }), path),
    staleTime: 0, gcTime: 0, retry: false, placeholderData: undefined,
  })
  const [expected, setExpected] = useState<boolean | null>(null)
  const [reason, setReason] = useState("")
  const change = useMutation({
    mutationFn: async (data: { expected_enabled: boolean; remote_enabled: boolean; reason: string }) =>
      safeValidate(State, await apiFetch<unknown>(path, {
        method: "PATCH", headers, cache: "no-store", body: JSON.stringify(data),
      }), path),
    onSuccess: () => { setExpected(null); setReason("") },
    onSettled: () => client.invalidateQueries({ queryKey: key, exact: true }),
  })
  const known = state.isSuccess && !state.isFetching
  const active = state.data?.remote_enabled
  const validReason = reason.trim().length >= 5 && reason.trim().length <= 300 && !Array.from(reason.trim()).some(char => char.charCodeAt(0) < 32)
  const canConfirm = known && expected !== null && active === expected && validReason && !change.isPending

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          <Search className="h-4 w-4 text-primary" aria-hidden="true" /> Spotlight 360
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        <p className="text-sm text-muted-foreground">Contrôle du pilote distant pour cet établissement. Les raccourcis locaux restent disponibles.</p>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Badge variant="secondary">{!known ? "État non confirmé" : active ? "Activé" : "Désactivé"}</Badge>
          {known && typeof active === "boolean" && (
            <Button variant={active ? "destructive" : "default"} disabled={change.isPending} onClick={() => {
              change.reset(); setReason(""); setExpected(active)
            }}>{active ? "Désactiver Spotlight" : "Activer Spotlight"}</Button>
          )}
          {state.isError && <Button variant="outline" onClick={() => void state.refetch()}>Réessayer</Button>}
        </div>
        {state.isError && <p role="alert" className="text-sm text-destructive">Impossible de vérifier la configuration.</p>}
        <Dialog open={expected !== null} onOpenChange={open => { if (!open && !change.isPending) { setExpected(null); setReason(""); change.reset() } }}>
          <DialogContent>
            <DialogTitle>{expected ? "Désactiver" : "Activer"} Spotlight</DialogTitle>
            <DialogDescription>Établissement : {slug}. Cette modification sera journalisée. Le coupe-circuit global du frontend reste applicable.</DialogDescription>
            <label htmlFor="spotlight-pilot-reason" className="text-sm font-medium">Motif de la modification</label>
            <Textarea id="spotlight-pilot-reason" value={reason} maxLength={300} onChange={event => setReason(event.target.value)} disabled={change.isPending} />
            {known && expected !== active && <p role="alert" className="text-sm text-destructive">L’état a changé. Fermez puis vérifiez avant de confirmer.</p>}
            {change.isError && <p role="alert" className="text-sm text-destructive">Modification non confirmée. Vérifiez l’état avant de réessayer.</p>}
            <div className="flex flex-wrap justify-end gap-2">
              <Button variant="outline" disabled={change.isPending} onClick={() => { setExpected(null); setReason(""); change.reset() }}>Annuler</Button>
              <Button disabled={!canConfirm} variant={expected ? "destructive" : "default"} onClick={() => {
                if (!canConfirm || expected === null) return
                change.mutate({ expected_enabled: expected, remote_enabled: !expected, reason: reason.trim() })
              }}>{change.isPending ? "Enregistrement…" : "Confirmer"}</Button>
            </div>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}
