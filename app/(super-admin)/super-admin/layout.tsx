import type { Metadata } from "next"
import type { Route } from "next"
import Image from "next/image"
import Link from "next/link"
import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { SuperAdminMobileBar } from "@/components/super-admin/SuperAdminMobileBar"
import { SUPER_ADMIN_NAV } from "@/components/super-admin/navigation"

export const dynamic = "force-dynamic"

export const metadata: Metadata = {
  title: "Super Admin · KLASSCI",
}

export default async function SuperAdminLayout({ children }: { children: React.ReactNode }) {
  const session = await auth()
  if (!session?.user?.id) {
    redirect("/login?callbackUrl=/super-admin/tenants")
  }
  if (session.user.role !== "super_admin") {
    redirect("/admin/dashboard")
  }

  return (
    <div className="min-h-screen bg-muted/20">
      {/* Téléphone : une seule ligne, le menu ouvre les pages du portail. */}
      <div className="sticky top-0 z-30 lg:hidden">
        <SuperAdminMobileBar />
      </div>

      {/* Bureau : inchangé. */}
      <header className="sticky top-0 z-30 hidden border-b bg-background/95 backdrop-blur lg:block">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-4 py-3 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex min-w-0 items-center justify-between gap-4">
            <Link href={"/super-admin/tenants" as Route} className="flex min-w-0 items-center gap-3">
              <div className="flex flex-col items-center w-fit">
                <Image src="/images/logo_klassci.png" alt="KLASSCI" width={90} height={24} priority />
                <span className="font-serif text-[9px] -mt-1.5 text-muted-foreground">College</span>
              </div>
              <span className="rounded-md bg-primary px-2 py-1 text-xs font-medium text-primary-foreground">
                Super Admin
              </span>
            </Link>
          </div>
          <nav className="-mx-1 flex gap-1 overflow-x-auto px-1 pb-1 lg:mx-0 lg:pb-0">
            {SUPER_ADMIN_NAV.map((item) => {
              const Icon = item.icon
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="inline-flex h-11 shrink-0 items-center gap-2 rounded-lg px-3 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground lg:h-9"
                >
                  <Icon className="h-4 w-4" aria-hidden="true" />
                  {item.label}
                </Link>
              )
            })}
          </nav>
          <div className="hidden text-sm text-muted-foreground lg:block">{session.user.email}</div>
        </div>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-5 sm:px-6 lg:py-8">{children}</main>
    </div>
  )
}
