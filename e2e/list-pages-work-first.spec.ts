import { expect, test, type Page, type Route, type TestInfo } from '@playwright/test'
import { TEST_USERS, loginAs } from './helpers/auth'

/**
 * Les pages de liste passent la liste avant tout. Règles : `.claude/rules/list-pages-work-first.md`.
 *
 * Ajouter une page : une ligne dans `PAGES`, avec sa première ligne et sa barre
 * d'outils. Le dossier `e2e/` entier est exécuté par le job `e2e` de la CI.
 *
 * La liste et les prises en charge sont fixées (30 organismes, 50 versements) :
 * leur contenu ne dépend ni de la base, ni de l'ordre des données. Les années
 * scolaires aussi : la base du job n'en a aucune, et sans année la page
 * n'interroge pas les versements.
 */

const PAGES = [
  {
    chemin: '/admin/payments',
    nom: 'journal des paiements',
    premiereLigne: { bureau: '[data-testid="paiement-ligne"]', telephone: '[data-testid="paiement-carte"]' },
    barreOutils: '[data-toolbar="paiements"]',
  },
  {
    chemin: '/admin/receivables',
    nom: 'balance âgée',
    premiereLigne: { bureau: '[data-testid="creance-ligne"]', telephone: '[data-testid="creance-carte"]' },
    barreOutils: '[data-toolbar="creances"]',
  },
] as const

const VUES = [
  { nom: 'bureau 1366 × 768', taille: { width: 1366, height: 768 }, mode: 'bureau' as const },
  { nom: 'téléphone 360 × 800', taille: { width: 360, height: 800 }, mode: 'telephone' as const },
]

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': '*',
  'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
}

function versement(i: number) {
  return {
    id: 1000 + i,
    enrollment_id: 1,
    amount: 15000 + i * 100,
    method: 'cash',
    status: 'completed',
    reference: `REC-${1000 + i}`,
    received_by: 1,
    received_by_name: 'Sophie Yao',
    funding_organization_id: null,
    funding_organization_name: null,
    created_at: `2026-08-${String((i % 28) + 1).padStart(2, '0')}T10:00:00`,
    updated_at: '2026-08-01T10:00:00',
    student_name: `Élève ${i + 1}`,
    fee_name: 'Scolarité T1',
    allocations: [],
  }
}

function montants(i: number) {
  return {
    payment_count: 2,
    total_recorded: 100000 + i * 1000,
    total_pending: (i % 5) * 1000,
    total_validated: 90000,
    total_rejected: 0,
    total_cancelled: 0,
  }
}

const ANNEES = {
  items: [
    { id: 1, name: '2026-2027', start_date: '2026-09-01', end_date: '2027-07-15', is_current: true },
    { id: 2, name: '2025-2026', start_date: '2025-09-01', end_date: '2026-07-15', is_current: false },
  ],
  total: 2,
  page: 1,
  size: 100,
}

const LISTE = { items: Array.from({ length: 50 }, (_, i) => versement(i)), total: 50, page: 1, size: 50 }

const PRISES_EN_CHARGE = {
  organizations: Array.from({ length: 30 }, (_, i) => ({
    funding_organization_id: i + 1,
    name: `Organisme ${String(i + 1).padStart(2, '0')}`,
    category_name: null,
    ...montants(i),
  })),
  totals: { ...montants(0), payment_count: 60, total_pending: 60000 },
}

const MONTANTS_CREANCE = {
  remaining: 120000,
  overdue: 90000,
  buckets: [30000, 0, 0, 60000, 0],
  not_due: 30000,
  unscheduled: 0,
}

const BALANCE_AGEE = {
  computed_at: '2026-12-08T09:30:00',
  has_grid: true,
  bucket_labels: ['0 à 30 j', '31 à 60 j', '61 à 90 j', '91 à 180 j', 'Plus de 180 j'],
  items: Array.from({ length: 20 }, (_, i) => ({
    enrollment_id: i + 1,
    student_id: i + 1,
    follow_up: 'promise_open',
    follow_up_on: '2026-12-20',
    student_name: `Élève au nom plutôt long ${i + 1}`,
    matricule: `TEST-${i + 1}`,
    class_id: 1,
    class_name: '6ème A',
    oldest_due_date: '2026-08-10',
    days_overdue: 120,
    ...MONTANTS_CREANCE,
  })),
  by_class: [{ class_id: 1, class_name: '6ème A', enrollments: 45, overdue_enrollments: 45, ...MONTANTS_CREANCE }],
  totals: { enrollments: 45, overdue_enrollments: 45, ...MONTANTS_CREANCE },
  total: 45,
  page: 1,
  size: 20,
}

async function repondre(route: Route, corps: unknown) {
  if (route.request().method() === 'OPTIONS') {
    return route.fulfill({ status: 204, headers: CORS })
  }
  return route.fulfill({ status: 200, headers: CORS, contentType: 'application/json', body: JSON.stringify(corps) })
}

/** L'API et les pages partagent des chemins (`/admin/academic-years`) : on distingue par l'origine. */
const API = new URL(process.env.NEXT_PUBLIC_API_URL ?? 'http://127.0.0.1:8000').origin
const api = (chemin: string) => (url: URL) => url.origin === API && url.pathname === chemin

/**
 * Fixe les années, la liste, les prises en charge et la balance âgée. `requetes` garde les adresses appelées.
 */
async function mockPaiements(page: Page, requetes: string[] = [], echec = false) {
  await page.route(api('/admin/academic-years'), (route) => repondre(route, ANNEES))
  await page.route(api('/admin/receivables/aging'), (route) => repondre(route, BALANCE_AGEE))
  await page.route(api('/payments/funding-summary'), (route) => repondre(route, PRISES_EN_CHARGE))
  await page.route(api('/payments'), (route) => {
    requetes.push(route.request().url())
    if (echec && route.request().method() !== 'OPTIONS') return route.abort()
    return repondre(route, LISTE)
  })
}

/** Joint l'écran au rapport : une ergonomie se juge à l'œil, pas seulement au pixel. */
async function capturer(page: Page, info: TestInfo, nom: string) {
  // Laisse finir les volets qui glissent.
  await page.waitForTimeout(700)
  await info.attach(nom, { body: await page.screenshot(), contentType: 'image/png' })
}

test.describe('Pages de liste : la liste passe avant tout', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  })

  for (const cible of PAGES) {
    for (const vue of VUES) {
      test.describe(`${cible.nom}, ${vue.nom}`, () => {
        test.use({ viewport: vue.taille })

        const premiere = vue.mode === 'bureau' ? cible.premiereLigne.bureau : cible.premiereLigne.telephone

        test('la première ligne est entière dans l’écran, sans défilement', async ({ page }, info) => {
          await mockPaiements(page)
          await page.goto(cible.chemin)

          const ligne = page.locator(`${premiere}:visible`).first()
          await expect(ligne).toBeVisible({ timeout: 15_000 })
          await capturer(page, info, `${cible.nom}, ${vue.nom}`)
          const boite = await ligne.boundingBox()
          const ecran = page.viewportSize()
          expect(boite).not.toBeNull()
          expect(ecran).not.toBeNull()
          expect(boite!.y).toBeGreaterThanOrEqual(0)
          expect(boite!.y + boite!.height).toBeLessThanOrEqual(ecran!.height)
          expect(await page.evaluate(() => window.scrollY)).toBe(0)
        })

        if (vue.mode === 'telephone') {
          test('la barre compte au plus quatre commandes, toutes à 44 px', async ({ page }) => {
            await mockPaiements(page)
            await page.goto(cible.chemin)
            await expect(page.locator(`${premiere}:visible`).first()).toBeVisible({ timeout: 15_000 })

            const commandes = page.locator(`${cible.barreOutils} button:visible, ${cible.barreOutils} input:visible`)
            const nombre = await commandes.count()
            expect(nombre).toBeLessThanOrEqual(4)
            for (let i = 0; i < nombre; i++) {
              const boite = await commandes.nth(i).boundingBox()
              expect(boite?.height ?? 0).toBeGreaterThanOrEqual(44)
              // Une commande écrasée par ses voisines garde sa hauteur, mais ne se lit plus.
              expect(boite?.width ?? 0).toBeGreaterThanOrEqual(64)
            }
          })

          test('pas de défilement horizontal', async ({ page }) => {
            await mockPaiements(page)
            await page.goto(cible.chemin)
            await expect(page.locator(`${premiere}:visible`).first()).toBeVisible({ timeout: 15_000 })

            const deborde = await page.evaluate(
              () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
            )
            expect(deborde).toBe(false)
          })
        }
      })
    }
  }
})

test.describe('Journal des paiements : comportements', () => {
  test.beforeEach(async ({ page }) => {
    await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  })

  test('une requête en échec affiche « Réessayer », jamais « Aucun paiement trouvé »', async ({ page }) => {
    test.setTimeout(60_000)
    await mockPaiements(page, [], true)
    await page.goto('/admin/payments')

    await expect(page.getByText('Impossible de charger les paiements.')).toBeVisible({ timeout: 40_000 })
    await expect(page.getByRole('button', { name: /réessayer/i })).toBeVisible()
    await expect(page.getByText('Aucun paiement trouvé')).toHaveCount(0)
  })

  test('une autre année que la courante se voit, et « Effacer les filtres » ne la change pas', async ({ page }, info) => {
    await page.setViewportSize({ width: 360, height: 800 })
    const requetes: string[] = []
    await mockPaiements(page, requetes)
    await page.goto('/admin/payments?annee=2&statut=pending')

    await expect(page.locator('[data-testid="paiement-carte"]:visible').first()).toBeVisible({ timeout: 15_000 })
    await expect(page.getByText(/2025-2026.*pas l.année en cours/i).first()).toBeVisible()
    await capturer(page, info, 'année non courante, téléphone')
    await page.getByRole('button', { name: 'Effacer les filtres' }).click()
    await expect(page).not.toHaveURL(/statut=/)
    await expect(page).toHaveURL(/annee=2/)
    expect(requetes.every((url) => url.includes('academic_year_id=2'))).toBe(true)
  })

  test('les filtres survivent au rechargement', async ({ page }) => {
    const requetes: string[] = []
    await mockPaiements(page, requetes)
    await page.goto('/admin/payments?statut=pending')

    const statut = page.getByRole('combobox', { name: 'Statut des paiements' })
    await expect(statut).toContainText('En attente')
    await page.reload()
    await expect(page).toHaveURL(/statut=pending/)
    await expect(statut).toContainText('En attente')
    await expect.poll(() => requetes.some((url) => url.includes('status=pending'))).toBe(true)
  })

  test('un clic sur un financeur filtre la liste et referme la feuille', async ({ page }, info) => {
    const requetes: string[] = []
    await mockPaiements(page, requetes)
    await page.goto('/admin/payments')

    await page.getByRole('button', { name: /Prises en charge \(30\)/ }).click()
    const feuille = page.getByRole('dialog')
    const organisme = feuille.getByRole('button', { name: /Voir ses versements/ }).first()
    await expect(organisme).toBeVisible()
    await capturer(page, info, 'prises en charge, bureau')
    await page.setViewportSize({ width: 360, height: 800 })
    await capturer(page, info, 'prises en charge, téléphone')
    await organisme.click()

    await expect(feuille).toBeHidden()
    await expect(page).toHaveURL(/financeur=\d+/)
    await expect.poll(() => requetes.some((url) => /funding_organization_id=\d+/.test(url))).toBe(true)
  })
})

const DOSSIER = {
  student_id: 1,
  student_name: 'Élève au nom plutôt long 1',
  total_remaining: 150000,
  years: [
    { enrollment_id: 1, academic_year: '2026-2027', remaining: 120000 },
    { enrollment_id: 2, academic_year: '2025-2026', remaining: 30000 },
  ],
  siblings: [{ student_id: 2, name: 'Élève Cadet', remaining: 45000 }],
  guardians: [{ name: 'Parent de test', relationship: 'mother', phone: '0700000000' }],
  events: [
    { id: 1, kind: 'promise', amount: 50000, due_on: '2026-12-20', created_at: '2026-12-08T10:00:00', promise_state: 'open' },
  ],
}

test('Balance âgée : « Suivre » ouvre le dossier, sans débordement au téléphone', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  await mockPaiements(page)
  await page.route(api('/admin/receivables/students/1'), (route) => repondre(route, DOSSIER))
  await page.goto('/admin/receivables')

  await page.getByRole('button', { name: /^Suivre/ }).first().click()
  const dossier = page.getByRole('dialog')
  await expect(dossier.getByText('Parent de test')).toBeVisible()
  await expect(page).toHaveURL(/dossier=1/)
  await capturer(page, info, 'dossier de recouvrement, téléphone')
  expect(await dossier.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(false)
  await dossier.getByRole('button', { name: 'Promesse', exact: true }).scrollIntoViewIfNeeded()
  await capturer(page, info, 'dossier de recouvrement, saisie')
})

test('Balance âgée : « Relancer » montre qui sera relancé, sans rien envoyer', async ({ page }, info) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  await mockPaiements(page)
  let envois = 0
  await page.route(api('/admin/reminders/preview'), (route) => repondre(route, {
    blocked: null,
    students: 12,
    emails: 9,
    whatsapps: 7,
    amount: 840000,
    sample: 'Bonjour, sauf erreur de notre part, 70 000 FCFA restent à régler pour Awa.',
    exclusions: [{ reason: 'promised', families: 4 }, { reason: 'payment_pending', families: 1 }],
  }))
  await page.route(api('/admin/reminders'), (route) => {
    if (route.request().method() === 'POST') envois += 1
    return repondre(route, { items: [], total: 0, page: 1, size: 20 })
  })
  await page.goto('/admin/receivables')

  await page.getByRole('button', { name: 'Relancer' }).click()
  const feuille = page.getByRole('dialog')
  await expect(feuille.getByRole('button', { name: 'Envoyer 16 message(s)' })).toBeVisible()
  await capturer(page, info, 'relances, téléphone')
  expect(await feuille.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(false)
  expect(envois).toBe(0)
})
