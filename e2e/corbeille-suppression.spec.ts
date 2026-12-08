import { expect, test, type Page, type Route } from '@playwright/test'
import { TEST_USERS, loginAs } from './helpers/auth'

/**
 * « Supprimer » d'un élève met le dossier dans la corbeille, et le toast propose
 * de revenir en arrière. Le parcours est joué sur ordinateur et sur téléphone
 * (360 × 800). L'API est fixée avec `page.route` : la base de démonstration n'est
 * jamais touchée, et l'état de la liste suit les appels de mise à la corbeille.
 */

const VUES = [
  { nom: 'bureau 1366 × 768', taille: { width: 1366, height: 768 }, mode: 'bureau' as const },
  { nom: 'téléphone 360 × 800', taille: { width: 360, height: 800 }, mode: 'telephone' as const },
]

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET,POST,PUT,DELETE,OPTIONS',
}

const API = new URL(process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:8000').origin
const api = (chemin: string) => (url: URL) => url.origin === API && url.pathname === chemin

const ELEVE = {
  id: 3,
  first_name: 'Aminata',
  last_name: 'Traoré',
  genre: 'F',
  enrollment_number: 'MAT-0003',
  user_id: null,
  current_enrollment: null,
}

const LISTE = (presents: boolean) => ({
  items: presents ? [ELEVE] : [],
  total: presents ? 1 : 0,
  page: 1,
  size: 25,
  total_pages: 1,
})

async function repondre(route: Route, corps: unknown, statut = 200) {
  if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
  if (statut === 204) return route.fulfill({ status: 204, headers: CORS })
  return route.fulfill({ status: statut, headers: CORS, contentType: 'application/json', body: JSON.stringify(corps) })
}

/** Simule le serveur : la fiche quitte la liste à la mise à la corbeille, y revient à la restauration. */
async function mockCorbeille(page: Page, appels: string[]) {
  let presente = true
  await page.route(api('/admin/students'), (route) => repondre(route, LISTE(presente)))
  await page.route(api('/admin/students/filters'), (route) =>
    repondre(route, { total: 1, by_class: [], no_current_enrollment_count: 0, current_academic_year_id: null }),
  )
  await page.route(api('/admin/students/3/archive'), (route) => {
    appels.push(`${route.request().method()} archive`)
    presente = false
    return repondre(route, null, 204)
  })
  await page.route(api('/admin/students/3/restore'), (route) => {
    appels.push(`${route.request().method()} restore`)
    presente = true
    return repondre(route, null, 204)
  })
}

test.describe('Élève : supprimer, puis annuler depuis la corbeille', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  })

  for (const vue of VUES) {
    test.describe(vue.nom, () => {
      test.use({ viewport: vue.taille })

      test('supprime l’élève, la liste le retire, Annuler le restaure', async ({ page }) => {
        const appels: string[] = []
        await mockCorbeille(page, appels)
        await page.goto('/admin/students')

        const bouton =
          vue.mode === 'bureau'
            ? page.getByRole('button', { name: 'Supprimer Traoré Aminata' })
            : page.getByRole('button', { name: 'Supprimer Aminata Traoré' })
        await expect(bouton).toBeVisible({ timeout: 15_000 })
        await bouton.click()

        const dialogue = page.getByRole('dialog')
        await expect(dialogue.getByRole('heading', { name: 'Supprimer Aminata Traoré ?' })).toBeVisible()
        await expect(dialogue.getByText('Le dossier va dans la corbeille. Vous pourrez le restaurer.')).toBeVisible()
        // Aucun maintien : une seule pression suffit.
        await dialogue.getByRole('button', { name: 'Supprimer', exact: true }).click()

        await expect(page.getByText('Dossier mis à la corbeille')).toBeVisible()
        await expect(page.getByText('Aminata Traoré')).toHaveCount(0)
        expect(appels).toEqual(['POST archive'])

        await expect(dialogue).toBeHidden()
        await page.locator('[data-sonner-toast]').getByRole('button', { name: 'Annuler', exact: true }).click()

        await expect(page.getByText('Dossier restauré')).toBeVisible()
        await expect(page.getByText('Aminata Traoré').first()).toBeVisible()
        expect(appels).toEqual(['POST archive', 'POST restore'])
      })

      test('aucun écran ne montre de texte anglais de validation', async ({ page }) => {
        const appels: string[] = []
        await mockCorbeille(page, appels)
        await page.goto('/admin/students')
        await expect(page.getByRole('button', { name: /Supprimer/ }).first()).toBeVisible({ timeout: 15_000 })
        expect(await page.locator('body').innerText()).not.toMatch(/Field required/)
      })
    })
  }
})
