"use client"

import { Button } from "@/components/ui/button"

export function FundingSaveFooter({ pending, error }: { pending: boolean; error: string | null }) {
  return (
    <div className="space-y-3">
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      <Button type="submit" disabled={pending} className="h-11 w-full sm:w-auto">
        {pending ? "Enregistrement…" : "Enregistrer"}
      </Button>
    </div>
  )
}
