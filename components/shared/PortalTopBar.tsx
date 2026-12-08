"use client"

import { useState } from "react"
import Image from "next/image"
import Link from "next/link"
import type { Route } from "next"
import { useTheme } from "next-themes"
import { useSession } from "next-auth/react"
import { Menu, Moon, Sun } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Separator } from "@/components/ui/separator"
import { AcademicYearBadge } from "@/components/shared/AcademicYearBadge"
import { NotificationBell } from "@/components/shared/NotificationBell"
import { TopBarAccountMenu } from "@/components/shared/TopBarAccountMenu"
import { WhatsNewModal } from "@/components/shared/WhatsNewModal"
import { useAcademicYearStore } from "@/lib/stores/useAcademicYearStore"
import { useMyProfile } from "@/lib/hooks/useProfile"
import { useWhatsNew } from "@/lib/hooks/useWhatsNew"
import { getUploadUrl, cn } from "@/lib/utils"
import { displayName, roleLabel } from "@/lib/utils/session-identity"

export type TopBarPortail = "admin" | "teacher" | "parent" | "student" | "super-admin"

const ACCUEIL: Record<TopBarPortail, Route> = {
  admin: "/admin/dashboard" as Route,
  teacher: "/teacher/dashboard" as Route,
  parent: "/parent/dashboard" as Route,
  student: "/student/dashboard" as Route,
  "super-admin": "/super-admin/tenants" as Route,
}

interface PortalTopBarProps {
  portail: TopBarPortail
  /** Libellé du portail, affiché à côté du logo dès le bureau. */
  libelle?: string
  /** Présent : le bouton menu apparaît sous le bureau. */
  onMenuClick?: () => void
  /** Déclencheur de recherche (Spotlight) : une icône sous le bureau, un champ au-delà. */
  search?: React.ReactNode
  /** Navigation affichée au centre, au bureau seulement. */
  centre?: React.ReactNode
}

/**
 * La barre haute de tous les portails.
 *
 * Sous le point de rupture du bureau (lg), une seule ligne de 56 px :
 * menu, logo, recherche, cloche, compte. Le thème, les nouveautés et l'année
 * scolaire passent dans le menu du compte. Au bureau, la barre garde ce
 * qu'elle affichait avant : rien n'y est retiré.
 *
 * Les éléments qui n'existent que sur téléphone portent `lg:hidden` ; ceux du
 * bureau portent `hidden lg:…`. Un seul élément par fonction, donc un seul
 * nom accessible et un seul point de focus.
 */
export function PortalTopBar({ portail, libelle, onMenuClick, search, centre }: PortalTopBarProps) {
  const admin = portail === "admin"
  const { data: session } = useSession()
  const { theme, setTheme } = useTheme()
  const { data: profil } = useMyProfile()
  const { lignes, duNeuf } = useWhatsNew()
  const [nouveautesOuvertes, setNouveautesOuvertes] = useState(false)
  const { currentYear, isLoading: anneeEnChargement } = useAcademicYearStore()

  const nom = displayName(session?.user) || session?.user?.email || "Mon compte"
  const role = session?.user?.role
  const photoSrc = getUploadUrl(profil?.photo_url)
  const profilHref = portail === "super-admin" ? undefined : (`/${portail}/profile` as Route)
  const anneeMenu = admin
    ? {
        libelle: currentYear?.name ?? null,
        enChargement: anneeEnChargement,
        configurerHref: "/admin/academic-years" as Route,
      }
    : undefined

  return (
    <header
      className={cn(
        "flex h-[calc(3.5rem_+_env(safe-area-inset-top))] shrink-0 items-center gap-1 border-b bg-card pt-[env(safe-area-inset-top)] pl-[max(0.75rem,env(safe-area-inset-left))] pr-[max(0.75rem,env(safe-area-inset-right))] lg:h-16 lg:gap-3 lg:px-6 lg:pt-0",
      )}
    >
      {onMenuClick && (
        <Button
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0 lg:hidden"
          aria-label="Ouvrir le menu"
          onClick={onMenuClick}
        >
          <Menu className="h-5 w-5" />
        </Button>
      )}

      <Link
        href={ACCUEIL[portail]}
        className={cn(
          "flex h-11 shrink-0 items-center rounded-md px-1 outline-none focus-visible:ring-2 focus-visible:ring-ring",
          admin && "lg:hidden",
        )}
      >
        <span className="rounded-md dark:bg-white dark:px-1">
          <Image
            src="/images/logo_klassci.png"
            alt="KLASSCI"
            width={73}
            height={28}
            sizes="73px"
            priority
            className="h-7 w-auto"
          />
        </span>
      </Link>

      {libelle && (
        <span className="hidden text-[10px] tracking-widest text-muted-foreground uppercase lg:inline">
          {libelle}
        </span>
      )}

      <div className="min-w-0 flex-1 lg:hidden" aria-hidden />

      {centre}

      {search && <div className="flex shrink-0 items-center lg:min-w-0 lg:flex-1">{search}</div>}

      {admin && (
        <div className="hidden shrink-0 lg:block [&>div]:max-w-[140px] [&>div]:truncate">
          <AcademicYearBadge />
        </div>
      )}

      <div className="flex shrink-0 items-center gap-0.5 lg:gap-2">
        {admin && (
          <Button
            variant="ghost"
            size="icon"
            className="hidden lg:inline-flex"
            onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          >
            <Sun className="h-5 w-5 text-muted-foreground rotate-0 scale-100 transition-transform dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-5 w-5 text-muted-foreground rotate-90 scale-0 transition-transform dark:rotate-0 dark:scale-100" />
            <span className="sr-only">Changer le thème</span>
          </Button>
        )}

        <WhatsNewModal triggerClassName="hidden lg:flex" />

        {portail !== "super-admin" && (
          <NotificationBell
            className={admin ? undefined : "lg:hidden"}
            toutesHref={admin ? "/admin/notifications" : null}
          />
        )}

        {admin && <Separator orientation="vertical" className="mx-1 hidden h-8 lg:block" />}

        <TopBarAccountMenu
          nom={nom}
          roleLabel={roleLabel(role)}
          initiales={nom.slice(0, 2).toUpperCase()}
          photoSrc={photoSrc}
          profilHref={profilHref}
          montrerNom={admin}
          className={admin ? undefined : "lg:hidden"}
          nouveautes={lignes.length > 0 ? { duNeuf, onOuvrir: () => setNouveautesOuvertes(true) } : undefined}
          annee={anneeMenu}
        />
      </div>

      {lignes.length > 0 && (
        <WhatsNewModal
          declencheur={false}
          ouvert={nouveautesOuvertes}
          onOuvertChange={setNouveautesOuvertes}
        />
      )}
    </header>
  )
}
