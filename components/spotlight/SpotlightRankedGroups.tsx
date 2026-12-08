"use client"

import { ArrowUpRight, Search, Zap } from "lucide-react"
import { CommandGroup, CommandItem } from "@/components/ui/command"
import { NAV_ICONS, type NavIconName } from "@/lib/navigation/icons"
import type { Destination, RankedDestination, RecordSearchOffer } from "@/lib/spotlight/destinations"

/** Valeur stable d'une destination classée (unique dans la palette). */
export function rankedValue(destination: Destination): string {
  return destination.kind === "page" ? `ranked-page:${destination.page.href}` : `ranked-action:${destination.action.id}`
}

export function offerValue(offer: RecordSearchOffer): string {
  return `offer-${offer.id}`
}

interface RankedGroupProps {
  items: readonly RankedDestination[]
  offers: readonly RecordSearchOffer[]
  onSelect: (destination: Destination) => void
  onOffer: (offer: RecordSearchOffer) => void
}

/** Pages et actions classées pour la requête, puis les ouvertures de liste proposées pour un nom. */
export function SpotlightRankedGroups({ items, offers, onSelect, onOffer }: RankedGroupProps) {
  return (
    <>
      {items.length > 0 && (
        <CommandGroup heading="Pages et actions">
          {items.map(({ destination }) => {
            if (destination.kind === "page") {
              const Icon = NAV_ICONS[destination.page.iconName as NavIconName]
              return (
                <CommandItem key={rankedValue(destination)} value={rankedValue(destination)} className="min-h-12 gap-3 px-3" onSelect={() => onSelect(destination)}>
                  {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{destination.page.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{destination.page.section}{destination.page.group ? " / " + destination.page.group : ""}</span>
                  </span>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                </CommandItem>
              )
            }
            return (
              <CommandItem key={rankedValue(destination)} value={rankedValue(destination)} className="min-h-12 gap-3 px-3" onSelect={() => onSelect(destination)}>
                <Zap className="h-4 w-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{destination.action.label}</span>
                  <span className="block truncate text-xs text-muted-foreground">{destination.action.description}</span>
                </span>
                <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
              </CommandItem>
            )
          })}
        </CommandGroup>
      )}
      {offers.length > 0 && (
        <CommandGroup heading="Dans les listes">
          {offers.map(offer => (
            <CommandItem key={offerValue(offer)} value={offerValue(offer)} className="min-h-12 gap-3 px-3" onSelect={() => onOffer(offer)}>
              <Search className="h-4 w-4 shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate font-medium">{offer.label}</span>
              <ArrowUpRight className="h-4 w-4 shrink-0 text-muted-foreground" />
            </CommandItem>
          ))}
        </CommandGroup>
      )}
    </>
  )
}
