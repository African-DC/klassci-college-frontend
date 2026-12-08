"use client"

import { useEffect, useRef, useState } from "react"
import { Search } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"

interface Option { value: string; label: string }

function Choice({ label, value, options, onChange }: {
  label: string
  value: string
  options: Option[]
  onChange: (value: string) => void
}) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label} className="h-11 w-full min-w-0"><SelectValue placeholder={label} /></SelectTrigger>
      <SelectContent>
        {options.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}
      </SelectContent>
    </Select>
  )
}

interface AgingToolbarProps {
  search: string
  onSearch: (value: string) => void
  scope: string
  onScope: (value: string) => void
  classId: string
  classes: Option[]
  onClass: (value: string) => void
  yearId: string
  years: Option[]
  onYear: (value: string) => void
}

/** Quatre commandes, pas une de plus : la première créance doit rester visible au téléphone. */
export function AgingToolbar(props: AgingToolbarProps) {
  const { search, onSearch } = props
  const [typed, setTyped] = useState(search)

  const sent = useRef(search)

  // Retour arrière ou lien partagé : le champ suit l'adresse. Quand l'adresse
  // ne fait que rejoindre notre propre envoi, on garde ce qui a été tapé depuis.
  useEffect(() => {
    if (search !== sent.current) setTyped(search)
    sent.current = search
  }, [search])

  useEffect(() => {
    if (typed.trim() === search) return
    const timer = setTimeout(() => {
      sent.current = typed.trim()
      onSearch(sent.current)
    }, 350)
    return () => clearTimeout(timer)
  }, [typed, search, onSearch])

  return (
    <div data-toolbar="creances" className="grid grid-cols-2 gap-2 lg:grid-cols-[minmax(0,1fr)_13rem_13rem_12rem]">
      <div className="relative min-w-0">
        <Search aria-hidden="true" className="absolute left-3 top-3.5 h-4 w-4 text-muted-foreground" />
        <Input
          aria-label="Rechercher un élève ou un matricule"
          placeholder="Nom, matricule"
          className="h-11 pl-9"
          maxLength={100}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
        />
      </div>
      <Choice
        label="Familles affichées"
        value={props.scope}
        options={[{ value: "overdue", label: "En retard" }, { value: "open", label: "Tout reste à payer" }]}
        onChange={props.onScope}
      />
      <Choice
        label="Classe"
        value={props.classId || "all"}
        options={[{ value: "all", label: "Toutes les classes" }, ...props.classes]}
        onChange={(value) => props.onClass(value === "all" ? "" : value)}
      />
      <Choice label="Année scolaire" value={props.yearId} options={props.years} onChange={props.onYear} />
    </div>
  )
}
