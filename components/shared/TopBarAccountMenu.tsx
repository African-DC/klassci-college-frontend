"use client"

import Link from "next/link"
import type { Route } from "next"
import { useTheme } from "next-themes"
import { AlertTriangle, ChevronDown, GraduationCap, LogOut, Moon, Sparkles, Sun, User } from "lucide-react"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { logout } from "@/lib/utils/logout"

/** Année scolaire, vue depuis le menu du compte (administration seulement). */
export interface AnneeMenu {
  /** Nom de l'année courante, ou null si aucune n'est définie. */
  libelle: string | null
  enChargement: boolean
  /** Lien de configuration : fourni uniquement quand la personne peut agir. */
  configurerHref?: Route
}

/** Nouveautés, avec la pastille quand il y a du neuf à lire. */
export interface NouveautesMenu {
  duNeuf: boolean
  onOuvrir: () => void
}

interface TopBarAccountMenuProps {
  nom: string
  roleLabel: string
  initiales: string
  photoSrc?: string
  profilHref?: Route
  /** Le nom et le rôle s'affichent à côté de l'avatar, dès le bureau. */
  montrerNom: boolean
  /** Classes du déclencheur : permet de le masquer hors bureau. */
  className?: string
  nouveautes?: NouveautesMenu
  annee?: AnneeMenu
}

/**
 * Le compte, au bout de la barre : avatar, pastille de ce qui demande un
 * regard, et tout ce qui ne tient plus sur une ligne de téléphone (thème,
 * nouveautés, année scolaire, profil, déconnexion).
 *
 * La pastille rouge dit qu'une année scolaire manque. Elle reste visible sans
 * ouvrir le menu, parce qu'un établissement sans année courante ne doit pas
 * passer inaperçu.
 */
export function TopBarAccountMenu({
  nom,
  roleLabel,
  initiales,
  photoSrc,
  profilHref,
  montrerNom,
  className,
  nouveautes,
  annee,
}: TopBarAccountMenuProps) {
  const { resolvedTheme, setTheme } = useTheme()
  const sombre = resolvedTheme === "dark"
  const manquante = !!annee && !annee.enChargement && !annee.libelle
  const alerte = manquante || !!nouveautes?.duNeuf

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Compte de ${nom}${alerte ? ", un point à regarder" : ""}`}
          className={cn(
            "relative flex h-11 w-11 items-center justify-center gap-2 rounded-lg outline-none transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring",
            montrerNom && "lg:h-auto lg:w-auto lg:justify-start lg:px-2 lg:py-1.5",
            className,
          )}
        >
          <Avatar className="h-8 w-8">
            {photoSrc ? <AvatarImage src={photoSrc} alt="" className="object-cover" /> : null}
            <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">
              {initiales}
            </AvatarFallback>
          </Avatar>
          {alerte && (
            <span
              aria-hidden
              className={cn(
                "absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full ring-2 ring-card",
                manquante ? "bg-destructive" : "bg-accent",
              )}
            />
          )}
          {montrerNom && (
            <div className="hidden max-w-36 truncate text-left lg:block">
              <p className="text-sm font-medium leading-none">{nom}</p>
              <p className="text-xs text-muted-foreground">{roleLabel}</p>
            </div>
          )}
          {montrerNom && <ChevronDown className="hidden h-4 w-4 text-muted-foreground lg:block" />}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="font-normal">
          <p className="truncate text-sm font-medium">{nom}</p>
          <p className="text-xs text-muted-foreground">{roleLabel}</p>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />

        {annee && (
          <div className="flex items-start gap-2.5 px-2 py-2 text-sm">
            {manquante ? (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-destructive" aria-hidden />
            ) : (
              <GraduationCap className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden />
            )}
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">Année scolaire</p>
              {annee.enChargement ? (
                <p className="text-muted-foreground">Chargement…</p>
              ) : manquante ? (
                <p className="font-medium text-destructive">Aucune année définie</p>
              ) : (
                <p className="font-medium">{annee.libelle}</p>
              )}
              {manquante && annee.configurerHref && (
                <Link
                  href={annee.configurerHref}
                  className="mt-1 inline-flex h-11 items-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                >
                  Configurer l’année
                </Link>
              )}
            </div>
          </div>
        )}

        {nouveautes && (
          <DropdownMenuItem className="min-h-11" onSelect={nouveautes.onOuvrir}>
            <Sparkles className="mr-2 h-4 w-4" aria-hidden />
            Quoi de neuf
            {nouveautes.duNeuf && (
              <>
                <span aria-hidden className="ml-auto h-2 w-2 rounded-full bg-accent" />
                <span className="sr-only">, du neuf à lire</span>
              </>
            )}
          </DropdownMenuItem>
        )}

        <DropdownMenuItem className="min-h-11" onSelect={() => setTheme(sombre ? "light" : "dark")}>
          {sombre ? <Sun className="mr-2 h-4 w-4" aria-hidden /> : <Moon className="mr-2 h-4 w-4" aria-hidden />}
          {sombre ? "Thème clair" : "Thème sombre"}
        </DropdownMenuItem>

        {profilHref && (
          <DropdownMenuItem asChild className="min-h-11">
            <Link href={profilHref}>
              <User className="mr-2 h-4 w-4" aria-hidden />
              Profil
            </Link>
          </DropdownMenuItem>
        )}

        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="min-h-11 text-destructive focus:text-destructive"
          onSelect={() => void logout()}
        >
          <LogOut className="mr-2 h-4 w-4" aria-hidden />
          Déconnexion
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
