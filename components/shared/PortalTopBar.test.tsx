import { fireEvent, render, screen, within } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"
import { PortalTopBar } from "@/components/shared/PortalTopBar"
import { useAcademicYearStore } from "@/lib/stores/useAcademicYearStore"

const nouveautes = vi.fn()
const session = vi.fn()

vi.mock("next-auth/react", () => ({
  useSession: () => session(),
}))
vi.mock("next-themes", () => ({ useTheme: () => ({ theme: "light", resolvedTheme: "light", setTheme: vi.fn() }) }))
vi.mock("@/lib/hooks/useProfile", () => ({ useMyProfile: () => ({ data: undefined }) }))
vi.mock("@/lib/hooks/useWhatsNew", () => ({ useWhatsNew: () => nouveautes() }))
vi.mock("@/components/shared/NotificationBell", () => ({ NotificationBell: () => null }))
vi.mock("@/components/shared/WhatsNewModal", () => ({ WhatsNewModal: () => null }))
vi.mock("@/components/ui/avatar", () => ({
  Avatar: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  AvatarImage: () => null,
  AvatarFallback: ({ children }: { children: React.ReactNode }) => <span>{children}</span>,
}))

const ENFANT = {
  user: { firstName: "Mariam", lastName: "Koné", email: "parent@klassci.com", role: "parent" },
}

function ouvrirCompte() {
  const declencheur = screen.getByRole("button", { name: /^Compte de/ })
  fireEvent.keyDown(declencheur, { key: "Enter" })
  return declencheur
}

describe("PortalTopBar, sous le bureau", () => {
  beforeEach(() => {
    session.mockReturnValue({ data: ENFANT })
    nouveautes.mockReturnValue({ lignes: [], tronquees: 0, duNeuf: false, marquerVu: () => {} })
    useAcademicYearStore.setState({ currentYear: null, isLoading: false })
  })

  it("mène le logo à l'accueil du portail, avec le nom KLASSCI", () => {
    render(<PortalTopBar portail="parent" />)
    const lien = screen.getByRole("link", { name: "KLASSCI" })
    expect(lien.getAttribute("href")).toBe("/parent/dashboard")
  })

  it("affiche le bouton menu seulement quand un tiroir existe", () => {
    const { unmount } = render(<PortalTopBar portail="parent" />)
    expect(screen.queryByRole("button", { name: "Ouvrir le menu" })).toBeNull()
    unmount()
    render(<PortalTopBar portail="admin" onMenuClick={() => {}} />)
    expect(screen.getByRole("button", { name: "Ouvrir le menu" })).toBeTruthy()
  })

  it("range le thème, les nouveautés et l'année dans le menu du compte", () => {
    nouveautes.mockReturnValue({ lignes: [{ section: "Added", text: "x" }], tronquees: 0, duNeuf: true, marquerVu: () => {} })
    render(<PortalTopBar portail="parent" />)
    ouvrirCompte()
    const menu = screen.getByRole("menu")
    expect(within(menu).getByText("Thème sombre")).toBeTruthy()
    expect(within(menu).getByText("Quoi de neuf")).toBeTruthy()
    expect(within(menu).getByText("Déconnexion")).toBeTruthy()
  })

  it("signale les nouveautés non lues sur le compte", () => {
    nouveautes.mockReturnValue({ lignes: [{ section: "Added", text: "x" }], tronquees: 0, duNeuf: true, marquerVu: () => {} })
    render(<PortalTopBar portail="parent" />)
    expect(screen.getByRole("button", { name: /un point à regarder/ })).toBeTruthy()
  })

  it("garde visible l'alerte quand l'administration n'a pas d'année courante", () => {
    render(<PortalTopBar portail="admin" onMenuClick={() => {}} />)
    const declencheur = screen.getByRole("button", { name: /un point à regarder/ })
    expect(declencheur).toBeTruthy()
    fireEvent.keyDown(declencheur, { key: "Enter" })
    const menu = screen.getByRole("menu")
    expect(within(menu).getByText("Aucune année définie")).toBeTruthy()
    expect(within(menu).getByRole("link", { name: "Configurer l’année" }).getAttribute("href")).toBe("/admin/academic-years")
  })

  it("n'affiche pas de réglage d'année aux portails qui n'en ont pas", () => {
    render(<PortalTopBar portail="parent" />)
    ouvrirCompte()
    const menu = screen.getByRole("menu")
    expect(within(menu).queryByText("Année scolaire")).toBeNull()
    expect(within(menu).queryByRole("link", { name: "Configurer l’année" })).toBeNull()
  })
})
