import { expect, test } from "@playwright/test"
import { TEST_USERS, loginAs } from "./helpers/auth"

// Barre haute sous le point de rupture du bureau : une ligne de 56 px
// (menu, logo, recherche, cloche, compte), sans débordement horizontal.
const LARGEURS = [320, 360] as const

const PORTAILS = [
  { nom: "administration", email: TEST_USERS.admin.email, mdp: TEST_USERS.admin.password, recherche: "Rechercher dans KLASSCI" },
  { nom: "enseignant", email: TEST_USERS.teacher.email, mdp: TEST_USERS.teacher.password, recherche: "Rechercher dans mon espace enseignant" },
  { nom: "eleve", email: TEST_USERS.student.email, mdp: TEST_USERS.student.password, recherche: "Rechercher dans mon espace élève" },
  { nom: "parent", email: "parent.kone@klassci.com", mdp: TEST_USERS.student.password, recherche: "Rechercher dans mon espace parent" },
] as const

for (const largeur of LARGEURS) {
  for (const portail of PORTAILS) {
    test(`barre haute ${portail.nom} à ${largeur} px`, async ({ page }, testInfo) => {
      await page.setViewportSize({ width: largeur, height: 800 })
      await loginAs(page, portail.email, portail.mdp)

      const barre = page.locator("header").first()
      await expect(barre).toBeVisible()
      const hauteur = (await barre.boundingBox())?.height ?? Number.POSITIVE_INFINITY
      // 56 px plus la zone de sécurité du haut (0 en émulation).
      expect(hauteur).toBeLessThanOrEqual(56.5)

      // Le logo de la barre, pas celui du tiroir latéral (également dans le DOM).
      const logo = barre.getByRole("link", { name: "KLASSCI", exact: true })
      await expect(logo).toBeVisible()
      const logoImage = await logo.locator("img").boundingBox()
      expect(logoImage?.height ?? 0).toBeGreaterThanOrEqual(27)
      expect(logoImage?.height ?? 0).toBeLessThanOrEqual(29)

      const debordement = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      )
      expect(debordement).toBeLessThanOrEqual(0)

      const capture = testInfo.outputPath(`barre-${portail.nom}-${largeur}.png`)
      await page.screenshot({ path: capture, clip: { x: 0, y: 0, width: largeur, height: 120 } })
      await testInfo.attach(`barre-${portail.nom}-${largeur}`, { path: capture, contentType: "image/png" })

      const recherche = page.getByRole("button", { name: portail.recherche })
      const boiteRecherche = await recherche.boundingBox()
      expect(boiteRecherche?.width ?? 0).toBeGreaterThanOrEqual(43)
      await recherche.click()
      await expect(page.getByRole("dialog").first()).toBeVisible()
      await page.keyboard.press("Escape")
      await expect(page.getByRole("dialog")).toHaveCount(0)
    })
  }
}
