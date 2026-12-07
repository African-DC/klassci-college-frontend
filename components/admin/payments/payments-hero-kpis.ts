import { AlertCircle, Banknote, TrendingUp, Wallet } from "lucide-react"
import type { HeroKpi } from "@/components/shared/PageHero"
import type { useFinancialSummary } from "@/lib/hooks/usePayments"

type Resume = NonNullable<ReturnType<typeof useFinancialSummary>["data"]>

export interface EtatIndicateurs {
  summary: Resume | undefined
  /** Le serveur ne renvoie que la caisse de la personne connectée. */
  cloisonne: boolean
  /** Vrai sur le périmètre « toutes années » : le recouvrement n'y a pas de sens. */
  allYears: boolean
  /** Une restriction réduit la liste : les totaux le disent sur chaque carte. */
  filtre: boolean
}

/**
 * Les quatre chiffres du bandeau. Les libellés et les valeurs sont ceux de
 * l'écran d'avant : seul le lieu change (une seule ligne au bureau).
 */
export function construireIndicateurs({ summary, cloisonne, allYears, filtre }: EtatIndicateurs): HeroKpi[] | undefined {
  if (!summary) return undefined
  const surLeFiltre = filtre ? "sur le filtre actif" : undefined
  const horsFiltre = allYears ? "Recouvrement annuel non applicable" : filtre ? "toute l'année, hors filtre" : undefined
  const avec = (base: string | undefined, mention: string | undefined) =>
    [base, mention].filter(Boolean).join(" · ") || undefined

  return [
    {
      label: "Attendu",
      // Une caissière ne lit pas le recouvrement de l'établissement : le tiret
      // dit « pas de votre ressort », là où un 0 F dirait « rien n'est dû ».
      value: cloisonne || allYears || summary.total_expected == null ? "—" : `${summary.total_expected.toLocaleString("fr-FR")} F`,
      icon: Banknote,
      hint: horsFiltre,
    },
    {
      label: cloisonne ? "Encaissé par vous" : "Total encaissé",
      value: summary.total_collected == null ? "—" : `${summary.total_collected.toLocaleString("fr-FR")} F`,
      icon: Wallet,
      // Cloisonné, ce montant est la recette de la personne et suit le filtre.
      hint: `${summary.payment_count} paiement(s) · même périmètre que le journal`,
    },
    {
      label: "En attente",
      value: `${summary.total_pending.toLocaleString("fr-FR")} F`,
      icon: AlertCircle,
      hint: surLeFiltre,
    },
    {
      label: "Taux de recouvrement",
      value: cloisonne || allYears || summary.completion_rate == null ? "—" : `${summary.completion_rate.toFixed(1)}%`,
      icon: TrendingUp,
      hint: avec(
        summary.total_cancelled > 0
          ? `${summary.total_cancelled.toLocaleString("fr-FR")} FCFA annulés`
          : undefined,
        horsFiltre,
      ),
    },
  ]
}
