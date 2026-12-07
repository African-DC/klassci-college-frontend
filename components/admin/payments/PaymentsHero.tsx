"use client"

import type { ReactNode } from "react"
import { CreditCard, Plus } from "lucide-react"
import { PageHero, heroAccentBtn, type HeroKpi } from "@/components/shared/PageHero"
import { cn } from "@/lib/utils"

interface PaymentsHeroProps {
  subtitle: string
  kpis: HeroKpi[] | undefined
  /** Le menu « Exporter », construit par la page : il dépend de ses données. */
  exporter: ReactNode
  onNouveauPaiement: () => void
}

/**
 * L'en-tête compact du journal : titre, année, un menu d'exports, l'unique
 * appel à l'action orange, et les quatre chiffres sur une ligne.
 */
export function PaymentsHero({ subtitle, kpis, exporter, onNouveauPaiement }: PaymentsHeroProps) {
  return (
    <PageHero
      variant="compact"
      icon={CreditCard}
      title="Paiements"
      subtitle={subtitle}
      kpis={kpis}
      actions={
        <>
          {exporter}
          <button
            type="button"
            className={cn(heroAccentBtn, "h-11 flex-1 whitespace-nowrap px-2.5 sm:h-9 sm:flex-none sm:px-3.5")}
            onClick={onNouveauPaiement}
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Nouveau paiement
          </button>
        </>
      }
    />
  )
}
