"use client"

import Link from "next/link"
import type { Route } from "next"
import { useSession } from "next-auth/react"
import { useQuery } from "@tanstack/react-query"
import { ArrowLeft, Receipt } from "lucide-react"
import { Button } from "@/components/ui/button"
import { ReceiptDownload } from "@/components/shared/fees/ReceiptDownload"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { apiFetch, safeValidate } from "@/lib/api/client"
import { FamilyResultSchema } from "@/lib/hooks/useFamilySpotlightSearch"
import type { FamilyRole } from "@/lib/spotlight/family-navigation"

export function FamilyReceiptClient({ role, paymentId, backHref }: { role: FamilyRole; paymentId: number; backHref: Route }) {
  const { data: session, status } = useSession()
  const token = session?.accessToken
  const enabled = process.env.NEXT_PUBLIC_SPOTLIGHT_REMOTE_SEARCH === "true"
    && status === "authenticated" && !session?.error && session?.user?.role === role
    && Boolean(session?.tenantId && session?.user?.id && token)
  const result = useQuery({
    queryKey: ["family-receipt", role, session?.tenantId, session?.user?.id, paymentId],
    queryFn: async ({ signal }) => {
      if (!token) throw new Error("Session indisponible")
      const path = `/${role}/search/receipt`
      const data = await apiFetch<unknown>(path, {
        method: "POST",
        body: JSON.stringify({ id: paymentId }),
        headers: { Authorization: `Bearer ${token}` },
        signal,
        cache: "no-store",
      })
      const record = safeValidate(FamilyResultSchema, data, `POST ${path}`)
      if (record.type !== "receipt" || record.id !== paymentId) throw new Error("Reçu inattendu")
      return record
    },
    enabled,
    staleTime: 0,
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: true,
    placeholderData: undefined,
  })
  const record = enabled && !result.isFetching && !result.isError ? result.data : undefined
  return (
    <div className="space-y-4">
      <Button asChild variant="ghost" className="min-h-11 gap-2">
        <Link href={backHref}><ArrowLeft className="h-4 w-4" /> Retour à mon espace</Link>
      </Button>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2"><Receipt className="h-5 w-5" /> {record?.label ?? "Reçu de versement"}</CardTitle></CardHeader>
        <CardContent className="space-y-4">
          {status === "loading" || (enabled && result.isFetching) ? (
            <p role="status" className="text-sm text-muted-foreground">Vérification de l’accès…</p>
          ) : !record ? (
            <p role="status" className="text-sm text-muted-foreground">Reçu indisponible ou accès retiré.</p>
          ) : (
            <>
              <dl className="space-y-3 rounded-lg bg-muted/40 p-4">
                <div><dt className="text-xs text-muted-foreground">Date du versement</dt><dd>{record.subtitle ?? "—"}</dd></div>
                <div><dt className="text-xs text-muted-foreground">Statut</dt><dd>Encaissé</dd></div>
              </dl>
              {token && <ReceiptDownload key={JSON.stringify([role, session?.tenantId, session?.user?.id, paymentId])} portal={role} paymentId={paymentId} accessToken={token} />}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
