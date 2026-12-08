"use client"

import { forwardRef, useState, type ComponentPropsWithoutRef } from "react"
import { ChevronsUpDown } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Command, CommandInput, CommandList } from "@/components/ui/command"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { FundingCategoryOptions } from "./FundingCategoryOptions"
import { useFundingCategoryCreate } from "./useFundingCategoryCreate"
import { useFundingCategorySearch } from "./useFundingCategorySearch"

interface Props extends Omit<ComponentPropsWithoutRef<"button">, "value" | "onChange"> {
  value: number | null
  selectedName?: string
  onChange: (id: number | null, name?: string) => void
  allowAll?: boolean
  /** Propose « Créer … » quand la saisie ne correspond à aucune catégorie. */
  creatable?: boolean
}

export const FundingCategorySelect = forwardRef<HTMLButtonElement, Props>(
  function FundingCategorySelect({ value, selectedName, onChange, allowAll, creatable, ...props }, ref) {
    const [open, setOpen] = useState(false)
    const [chosen, setChosen] = useState<{ id: number; name: string } | null>(null)
    const search = useFundingCategorySearch({ open, allowAll, creatable })
    const creation = useFundingCategoryCreate(search.typed, (id, name) => pick(id, name))
    const label = value === null || value === 0
      ? allowAll ? "Toutes les catégories" : "Choisir une catégorie"
      : search.rows.find((row) => row.id === value)?.name ?? (chosen?.id === value ? chosen.name : selectedName) ?? `Catégorie n° ${value}`

    function changeOpen(next: boolean) {
      setOpen(next)
      if (!next) {
        search.reset()
        creation.clearError()
      }
    }

    function pick(id: number | null, name?: string) {
      setChosen(id !== null && name ? { id, name } : null)
      onChange(id, name)
      changeOpen(false)
    }

    return (
      <Popover open={open} onOpenChange={changeOpen}>
        <PopoverTrigger asChild>
          <Button {...props} ref={ref} type="button" variant="outline" role="combobox" aria-haspopup="listbox"
            aria-expanded={open} className="h-11 w-full justify-between font-normal">
            <span className="truncate">{label}</span>
            <ChevronsUpDown aria-hidden className="ml-2 size-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" collisionPadding={12}
          className="flex w-[--radix-popover-trigger-width] max-h-[min(22rem,var(--radix-popover-content-available-height))] flex-col overflow-hidden p-0">
          <Command shouldFilter={false} className="min-h-0 flex-1">
            <CommandInput aria-label="Rechercher une catégorie" placeholder="Rechercher ou créer…" maxLength={100}
              value={search.text} onValueChange={search.setText} />
            <CommandList className="max-h-none min-h-0 flex-1 p-1">
              <FundingCategoryOptions search={search} value={value} allowAll={allowAll} creating={creation.creating}
                onPick={pick} onCreate={() => void creation.create()} />
            </CommandList>
            {creation.error && <p role="alert" className="border-t px-3 py-2 text-sm text-destructive">{creation.error}</p>}
          </Command>
        </PopoverContent>
      </Popover>
    )
  },
)
