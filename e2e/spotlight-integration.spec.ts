import { expect, test, type APIRequestContext } from "@playwright/test"
import { TEST_USERS, loginAs } from "./helpers/auth"

test.skip(process.env.E2E_SPOTLIGHT_REMOTE !== "true", "Requires the paired Spotlight backend and two synthetic tenants")
const api = process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000"
const recordId = 910001

async function token(request: APIRequestContext, tenant: string, user: { email: string; password: string } = TEST_USERS.admin) {
  const response = await request.post(`${api}/auth/login`, {
    headers: { "X-Tenant-Slug": tenant },
    data: user,
  })
  expect(response.status()).toBe(200)
  const body = await response.json()
  expect(typeof body.access_token).toBe("string")
  return body.access_token as string
}

test("search and preview isolate tenants even when entity IDs overlap", async ({ request }) => {
  const a = await token(request, "klasscie2e")
  const b = await token(request, "klasscie2e2")
  const headers = (accessToken: string) => ({ Authorization: `Bearer ${accessToken}` })
  for (const [access, own, other, label] of [
    [a, "SPOTALPHA01", "SPOTBETA01", "Spotalpha Fictif"],
    [b, "SPOTBETA01", "SPOTALPHA01", "Spotbeta Fictif"],
  ]) {
    const search = await request.post(`${api}/admin/search`, {
      headers: headers(access), data: { q: own, types: ["student"] },
    })
    expect(search.status()).toBe(200)
    expect(search.headers()["cache-control"]).toContain("no-store")
    expect((await search.json()).results).toEqual([
      expect.objectContaining({ type: "student", id: recordId }),
    ])
    const foreign = await request.post(`${api}/admin/search`, {
      headers: headers(access), data: { q: other, types: ["student"] },
    })
    expect(foreign.status()).toBe(200)
    expect((await foreign.json()).results).toEqual([])
    const preview = await request.post(`${api}/admin/search/preview`, {
      headers: headers(access), data: { type: "student", id: recordId },
    })
    expect(preview.status()).toBe(200)
    expect(preview.headers()["cache-control"]).toContain("no-store")
    expect(await preview.json()).toEqual({
      type: "student", id: recordId, label,
      fields: [{ label: "Matricule", value: own }],
    })
  }
  // A conflicting header must not switch the authenticated user's database.
  const conflicting = await request.post(`${api}/admin/search`, {
    headers: { ...headers(a), "X-Tenant-Slug": "klasscie2e2" },
    data: { q: "SPOTBETA01", types: ["student"] },
  })
  if (conflicting.status() === 200) expect((await conflicting.json()).results).toEqual([])
  else expect([401, 403]).toContain(conflicting.status())
})

test("student portal cannot search or preview an administrative record", async ({ request }) => {
  const access = await token(request, "klasscie2e", TEST_USERS.student)
  const headers = { Authorization: `Bearer ${access}` }
  const search = await request.post(`${api}/admin/search`, { headers, data: { q: "SPOTALPHA01", types: ["student"] } })
  expect(search.status()).toBe(403)
  const preview = await request.post(`${api}/admin/search/preview`, { headers, data: { type: "student", id: recordId } })
  expect(preview.status()).toBe(403)
})

test("mobile search opens real preview and the filtered class tab", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 })
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  const trigger = page.getByRole("button", { name: "Rechercher dans KLASSCI" })
  await trigger.click()
  const dialog = page.getByRole("dialog", { name: "Spotlight" })
  const input = dialog.getByRole("combobox", { name: "Rechercher dans KLASSCI" })
  await input.fill("SPOTALPHA01")
  // The same person legitimately appears in both student and enrollment groups.
  const student = dialog.getByRole("option").and(dialog.locator('[data-value="student-910001"]'))
  await expect(dialog.getByRole("option").filter({ hasText: "Spotalpha Fictif" })).toHaveCount(2)
  await student.click()
  await expect(dialog.getByText("SPOTALPHA01", { exact: true })).toBeVisible()
  await expect(dialog.getByRole("button", { name: "Ouvrir la fiche" })).toBeVisible()
  await dialog.getByRole("button", { name: "Retour aux résultats" }).click()
  const classResponse = page.waitForResponse(response =>
    response.url().endsWith("/admin/search") &&
    response.request().method() === "POST" &&
    response.request().postDataJSON()?.types?.includes("class")
  )
  await input.fill("élèves de 6e Z9")
  const response = await classResponse
  expect(response.status()).toBe(200)
  expect(response.request().postDataJSON()).toEqual({ q: "6e z9", types: ["class"] })
  expect((await response.json()).results).toEqual([
    expect.objectContaining({ type: "class", id: recordId, label: "6ème Z9" }),
  ])
  await dialog.getByRole("option").filter({ hasText: "Élèves de la classe" }).filter({ hasText: "6ème Z9" }).click()
  await expect(page).toHaveURL(/\/admin\/classes\/910001\?tab=students$/)
  await expect(page.getByRole("tab", { name: "Élèves", exact: true })).toHaveAttribute("aria-selected", "true")
})


test("review aggregate is tenant-scoped and hidden from student portals", async ({ request, page }) => {
  for (const [tenant, expected] of [["klasscie2e", 1], ["klasscie2e2", 0]] as const) {
    const access = await token(request, tenant)
    const response = await request.get(`${api}/admin/search/suggestions`, { headers: { Authorization: `Bearer ${access}` } })
    expect(response.status()).toBe(200)
    expect(response.headers()["cache-control"]).toContain("no-store")
    expect(await response.json()).toEqual({ enrollment_review_count: expected, attendance_absent_count: expected, pending_evaluation_count: expected * 2, unpaid_fee_line_count: expected * 2 })
  }
  const student = await token(request, "klasscie2e", TEST_USERS.student)
  expect((await request.get(`${api}/admin/search/suggestions`, { headers: { Authorization: `Bearer ${student}` } })).status()).toBe(403)
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  await page.getByRole("button", { name: "Rechercher dans KLASSCI" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight" })
  await expect(dialog.getByRole("option").filter({ hasText: "Dossiers d’inscription à traiter" })).toContainText("1 dossier actif")
  await expect(dialog.getByRole("option").filter({ hasText: "Évaluations à compléter" })).toContainText("2 évaluations avec notes en attente")
  await expect(dialog.getByRole("option").filter({ hasText: "Suivre le recouvrement" })).toContainText("2 lignes de frais impayées")
  await dialog.getByRole("combobox", { name: "Rechercher dans KLASSCI" }).fill("élèves")
  await expect(dialog.getByText("1 dossier actif", { exact: false })).toHaveCount(0)
})


test("absence shortcut loads real history and isolates tenants", async ({ page, request }) => {
  const today = new Date().toISOString().slice(0, 10)
  const query = `date_from=${today}&date_to=${today}&status=absent`
  for (const [tenant, expected] of [["klasscie2e", 1], ["klasscie2e2", 0]] as const) {
    const access = await token(request, tenant)
    const response = await request.get(`${api}/attendance/history?${query}`, {
      headers: { Authorization: `Bearer ${access}` },
    })
    expect(response.status()).toBe(200)
    expect(response.headers()["cache-control"]).toContain("no-store")
    const body = await response.json()
    expect(body.total).toBe(expected)
    if (expected) expect(body.items[0]).toMatchObject({ student_id: 910001, status: "absent", attendance_date: today })
  }
  for (const user of [TEST_USERS.student, TEST_USERS.teacher]) {
    const access = await token(request, "klasscie2e", user)
    const headers = { Authorization: `Bearer ${access}` }
    expect((await request.get(`${api}/attendance/history?${query}`, { headers })).status()).toBe(403)
    expect((await request.get(`${api}/admin/search/suggestions`, { headers })).status()).toBe(403)
  }
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  await page.getByRole("button", { name: "Rechercher dans KLASSCI" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight" })
  await expect(dialog.getByRole("option").filter({ hasText: "Vérifier les absences du jour" })).toContainText("1 absence enregistrée aujourd’hui")
  await dialog.getByRole("combobox", { name: "Rechercher dans KLASSCI" }).fill("absents aujourd’hui")
  await dialog.getByRole("option").filter({ hasText: "Absences enregistrées aujourd’hui" }).click()
  await expect(page.getByRole("row").filter({ hasText: "#910001" })).toBeVisible()
  await expect(page.getByRole("alert").filter({ hasText: "Impossible de charger l’historique" })).toHaveCount(0)
})


test("grade suggestion opens the existing supervision filter", async ({ page }) => {
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  await page.getByRole("button", { name: "Rechercher dans KLASSCI" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight" })
  const option = dialog.getByRole("option").filter({ hasText: "Évaluations à compléter" })
  await expect(option).toContainText("2 évaluations avec notes en attente")
  await option.click()
  await expect(page).toHaveURL(/\/admin\/grades\?tab=todo$/)
  await expect(page.getByRole("tab", { name: /^À saisir/ })).toHaveAttribute("aria-selected", "true")
})


test("teacher search is personal and never exposes the admin directory", async ({ request, page }) => {
  for (const [tenant, label] of [["klasscie2e", "6ème Z9"], ["klasscie2e2", "5ème Z9"]] as const) {
    const access = await token(request, tenant, TEST_USERS.teacher)
    const response = await request.post(`${api}/teacher/search`, { headers: { Authorization: `Bearer ${access}` }, data: { q: "Spotlight evaluation A" } })
    expect(response.status()).toBe(200)
    expect(response.headers()["cache-control"]).toContain("no-store")
    expect((await response.json()).results).toEqual([
      expect.objectContaining({ type: "evaluation", id: 910001, subtitle: expect.stringContaining(label) }),
    ])
  }
  const student = await token(request, "klasscie2e", TEST_USERS.student)
  expect((await request.post(`${api}/teacher/search`, { headers: { Authorization: `Bearer ${student}` }, data: { q: "Spotlight" } })).status()).toBe(403)
  await loginAs(page, TEST_USERS.teacher.email, TEST_USERS.teacher.password)
  await page.getByRole("button", { name: "Rechercher dans mon espace enseignant" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight enseignant" })
  await dialog.getByRole("combobox").fill("Spotlight evaluation A")
  await dialog.getByRole("option").filter({ hasText: "Spotlight evaluation A" }).click()
  await expect(page).toHaveURL(/\/teacher\/grades\?spotlightEvaluation=910001$/)
  await expect(page.getByRole("button", { name: "Afficher toutes mes évaluations" })).toBeVisible()
})

test("teacher pupils and courses stay in their assigned current-year classes", async ({ request, page }) => {
  const a = await token(request, "klasscie2e", TEST_USERS.teacher)
  const b = await token(request, "klasscie2e2", TEST_USERS.teacher)
  const find = async (access: string, q: string) => {
    const response = await request.post(`${api}/teacher/search`, {
      headers: { Authorization: `Bearer ${access}` }, data: { q },
    })
    expect(response.status()).toBe(200)
    return (await response.json()).results
  }
  // Alpha is still a prospect; Beta is validated. Keep the financial and review fixtures unchanged.
  expect(await find(a, "SPOTALPHA01")).toEqual([])
  expect(await find(a, "SPOTBETA01")).toEqual([])
  expect(await find(b, "SPOTALPHA01")).toEqual([])
  expect(await find(b, "SPOTBETA01")).toEqual([
    expect.objectContaining({ type: "student", id: 910001, class_id: 910001, label: "Spotbeta Fictif", subtitle: "5ème Z9" }),
  ])
  const own = await find(a, "Spotlight evaluation fixture")
  expect(own).toContainEqual(expect.objectContaining({ type: "course", id: 910001, label: "Spotlight evaluation fixture · 6ème Z9", subtitle: "Lundi · 08:00–09:00" }))
  await page.setViewportSize({ width: 375, height: 820 })
  await loginAs(page, TEST_USERS.teacher.email, TEST_USERS.teacher.password)
  await page.getByRole("button", { name: "Rechercher dans mon espace enseignant" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight enseignant" })
  await dialog.getByRole("combobox").fill("Spotlight evaluation fixture")
  await dialog.getByRole("option").filter({ hasText: "Mon emploi du temps" }).click()
  await expect(page).toHaveURL(/\/teacher\/timetable$/)
})

test("teacher quick preview is explicit and clears when the query changes", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 })
  await loginAs(page, TEST_USERS.teacher.email, TEST_USERS.teacher.password)
  await page.getByRole("button", { name: "Rechercher dans mon espace enseignant" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight enseignant" })
  const input = dialog.getByRole("combobox")
  await dialog.getByRole("button", { name: "Mode aperçu" }).click()
  await input.fill("Spotlight evaluation A")
  await dialog.getByRole("option").filter({ hasText: "Spotlight evaluation A" }).click()
  const preview = dialog.getByRole("region", { name: "Aperçu du résultat" })
  await expect(preview).toContainText("Spotlight evaluation A")
  await expect(preview).toContainText("6ème Z9")
  await input.fill("paiements")
  await expect(preview).toHaveCount(0)
  await input.fill("Spotlight evaluation A")
  await dialog.getByRole("option").filter({ hasText: "Spotlight evaluation A" }).click()
  await preview.getByRole("button", { name: "Ouvrir mon évaluation" }).click()
  await expect(page).toHaveURL(/\/teacher\/grades\?spotlightEvaluation=910001$/)
  await expect(dialog).not.toBeVisible()
})

test("teacher suggestions are fresh, personal and hidden during a search", async ({ request, page }) => {
  for (const [tenant, count] of [["klasscie2e", 2], ["klasscie2e2", 0]] as const) {
    const access = await token(request, tenant, TEST_USERS.teacher)
    const response = await request.get(`${api}/teacher/search/suggestions`, {
      headers: { Authorization: `Bearer ${access}` },
    })
    expect(response.status()).toBe(200)
    expect(response.headers()["cache-control"]).toContain("no-store")
    expect((await response.json()).pending_evaluation_count).toBe(count)
  }
  const student = await token(request, "klasscie2e", TEST_USERS.student)
  expect((await request.get(`${api}/teacher/search/suggestions`, {
    headers: { Authorization: `Bearer ${student}` },
  })).status()).toBe(403)
  await loginAs(page, TEST_USERS.teacher.email, TEST_USERS.teacher.password)
  await page.getByRole("button", { name: "Rechercher dans mon espace enseignant" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight enseignant" })
  const priority = dialog.getByRole("option").filter({ hasText: "Évaluations avec notes en attente" })
  await expect(priority).toContainText("2")
  await dialog.getByRole("combobox").fill("Spotlight evaluation A")
  await expect(priority).toHaveCount(0)
  await dialog.getByRole("combobox").fill("")
  await expect(priority).toBeVisible()
  await priority.click()
  await expect(page).toHaveURL(/\/teacher\/grades$/)
})

test("family search is restricted to linked children and personal evaluations", async ({ request, page }) => {
  const parent = { email: "parent.kone@klassci.com", password: TEST_USERS.student.password }
  const parentToken = await token(request, "klasscie2e", parent)
  const studentToken = await token(request, "klasscie2e", TEST_USERS.student)
  const otherStudent = await token(request, "klasscie2e2", TEST_USERS.student)
  const find = async (access: string, portal: "parent" | "student", q: string) => {
    const response = await request.post(`${api}/${portal}/search`, {
      headers: { Authorization: `Bearer ${access}` }, data: { q },
    })
    expect(response.status()).toBe(200)
    expect(response.headers()["cache-control"]).toContain("no-store")
    return (await response.json()).results
  }
  const children = await find(parentToken, "parent", "E2E001")
  expect(children).toHaveLength(1)
  expect(children[0].type).toBe("child")
  expect(await find(parentToken, "parent", "SPOTALPHA01")).toEqual([])
  expect(await find(studentToken, "student", "Spotlight evaluation B")).toEqual([
    expect.objectContaining({ type: "evaluation", id: 910002, label: "Spotlight evaluation B" }),
  ])
  expect(await find(studentToken, "student", "Spotlight evaluation A")).toEqual([])
  expect(await find(otherStudent, "student", "Spotlight evaluation B")).toEqual([])
  expect((await request.post(`${api}/student/search`, { headers: { Authorization: `Bearer ${parentToken}` }, data: { q: "Spotlight" } })).status()).toBe(403)
  await loginAs(page, parent.email, parent.password)
  await page.getByRole("button", { name: "Rechercher dans mon espace parent" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight parent" })
  await dialog.getByRole("combobox").fill("E2E001")
  await dialog.getByRole("option").filter({ hasText: "Ouvrir mon enfant" }).click()
  await expect(page).toHaveURL(/\/parent\/children\?spotlightChild=\d+$/)
  await expect(page.getByRole("button", { name: "Afficher tous mes enfants" })).toBeVisible()
})

test("family quick preview clears on query change and opens owned child", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 })
  await loginAs(page, "parent.kone@klassci.com", TEST_USERS.student.password)
  await page.getByRole("button", { name: "Rechercher dans mon espace parent" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight parent" })
  const input = dialog.getByRole("combobox")
  await dialog.getByRole("button", { name: "Mode aperçu" }).click()
  await input.fill("E2E001")
  await dialog.getByRole("option").filter({ hasText: "Ouvrir mon enfant" }).click()
  const preview = dialog.getByRole("region", { name: "Aperçu du résultat" })
  await expect(preview).toBeVisible()
  await input.fill("SPOTALPHA01")
  await expect(preview).toHaveCount(0)
  await input.fill("E2E001")
  await dialog.getByRole("option").filter({ hasText: "Ouvrir mon enfant" }).click()
  await preview.getByRole("button", { name: "Ouvrir mon enfant" }).click()
  await expect(page).toHaveURL(/\/parent\/children\?spotlightChild=\d+$/)
  await expect(dialog).not.toBeVisible()
})

test("student bulletin filter never opens an arbitrary PDF", async ({ page }) => {
  await loginAs(page, TEST_USERS.student.email, TEST_USERS.student.password)
  const downloads: string[] = []
  page.on("request", request => {
    if (/\/student\/bulletins\/\d+\/pdf/.test(request.url())) downloads.push(request.url())
  })
  await page.goto("/student/bulletins?spotlightBulletin=9007199254740991")
  await expect(page.getByRole("button", { name: "Afficher tous mes bulletins" })).toBeVisible()
  await expect(page.getByRole("button", { name: /Télécharger le bulletin/ })).toHaveCount(0)
  await page.getByRole("button", { name: "Afficher tous mes bulletins" }).click()
  expect(downloads).toEqual([])
})

test("student Spotlight targets the evaluation ID in the owned grades response", async ({ page }) => {
  await loginAs(page, TEST_USERS.student.email, TEST_USERS.student.password)
  await page.getByRole("button", { name: "Rechercher dans mon espace élève" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight élève" })
  await dialog.getByRole("combobox").fill("Spotlight evaluation B")
  await dialog.getByRole("option").filter({ hasText: "Spotlight evaluation B" }).click()
  await expect(page).toHaveURL(/\/student\/grades\?spotlightEvaluation=910002$/)
  await expect(page.getByRole("row").filter({ hasText: "Spotlight evaluation B" })).toContainText("12/20")
  await expect(page.getByRole("button", { name: "Afficher toutes mes notes" })).toBeVisible()
  await page.goto("/student/grades?spotlightEvaluation=9007199254740991")
  await expect(page.getByText("Aucune évaluation correspondante dans votre espace.")).toBeVisible()
  await expect(page.getByRole("row").filter({ hasText: "Spotlight evaluation B" })).toHaveCount(0)
})

test("family priorities are scoped and hidden while searching", async ({ request, page }) => {
  const parent = { email: "parent.kone@klassci.com", password: TEST_USERS.student.password }
  const parentToken = await token(request, "klasscie2e", parent)
  const first = await token(request, "klasscie2e", TEST_USERS.student)
  const second = await token(request, "klasscie2e2", TEST_USERS.student)
  const suggestions = async (access: string, portal: "parent" | "student") => {
    const response = await request.get(`${api}/${portal}/search/suggestions`, {
      headers: { Authorization: `Bearer ${access}` },
    })
    expect(response.status()).toBe(200)
    expect(response.headers()["cache-control"]).toContain("no-store")
    return await response.json()
  }
  expect(await suggestions(parentToken, "parent")).toEqual(expect.objectContaining({
    today_course_count: null, upcoming_evaluation_count: null,
  }))
  const a = await suggestions(first, "student")
  const b = await suggestions(second, "student")
  expect(a.upcoming_evaluation_count).toBeGreaterThan(b.upcoming_evaluation_count)
  expect(a.today_absence_count).toBeNull()
  expect((await request.get(`${api}/student/search/suggestions`, { headers: { Authorization: `Bearer ${parentToken}` } })).status()).toBe(403)
  await loginAs(page, TEST_USERS.student.email, TEST_USERS.student.password)
  await page.getByRole("button", { name: "Rechercher dans mon espace élève" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight élève" })
  const priority = dialog.getByRole("option").filter({ hasText: "Évaluations prévues à partir d’aujourd’hui" })
  await expect(priority).toBeVisible()
  await dialog.getByRole("combobox").fill("Spotlight evaluation B")
  await expect(priority).toHaveCount(0)
  await dialog.getByRole("combobox").fill("")
  await expect(priority).toBeVisible()
  await priority.click()
  await expect(page).toHaveURL(/\/student\/grades$/)
})

test("parent document search keeps official delivery checks in the existing portal", async ({ page, request }) => {
  const parent = { email: "parent.kone@klassci.com", password: TEST_USERS.student.password }
  const access = await token(request, "klasscie2e", parent)
  const response = await request.post(`${api}/parent/search`, {
    headers: { Authorization: `Bearer ${access}` }, data: { q: "documents" },
  })
  expect(response.status()).toBe(200)
  const records = (await response.json()).results
  // The fixture may not have a validated current-year enrollment.
  for (const row of records) {
    expect(["child", "certificate", "attendance_certificate"]).toContain(row.type)
    expect(row).not.toHaveProperty("file_url")
    expect(row).not.toHaveProperty("token")
    expect(row).not.toHaveProperty("pdf_content")
  }
  await loginAs(page, parent.email, parent.password)
  const pdfRequests: string[] = []
  page.on("request", req => {
    if (/\/documents\/.*\.pdf/.test(req.url())) pdfRequests.push(req.url())
  })
  await page.getByRole("button", { name: "Rechercher dans mon espace parent" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight parent" })
  await dialog.getByRole("combobox").fill("documents")
  await expect(dialog.getByRole("option").filter({ hasText: "Mes enfants" })).toBeVisible()
  expect(pdfRequests).toEqual([])
})

test("receipt search and preview isolate tenant references without generating PDFs", async ({ request, page }) => {
  for (const [tenant, own, other] of [
    ["klasscie2e", "REC-SPOT-ALPHA", "REC-SPOT-BETA"],
    ["klasscie2e2", "REC-SPOT-BETA", "REC-SPOT-ALPHA"],
  ] as const) {
    const access = await token(request, tenant)
    const headers = { Authorization: `Bearer ${access}` }
    const response = await request.post(`${api}/admin/search`, { headers, data: { q: own, types: ["receipt"] } })
    expect(response.status()).toBe(200)
    expect(response.headers()["cache-control"]).toContain("no-store")
    expect((await response.json()).results).toEqual([expect.objectContaining({ type: "receipt", id: 910001, label: `Reçu · ${own}` })])
    const foreign = await request.post(`${api}/admin/search`, { headers, data: { q: other, types: ["receipt"] } })
    expect((await foreign.json()).results).toEqual([])
    const preview = await request.post(`${api}/admin/search/preview`, { headers, data: { type: "receipt", id: 910001 } })
    expect(preview.status()).toBe(200)
    expect((await preview.json()).label).toBe(`Reçu · ${own}`)
  }
  const student = await token(request, "klasscie2e", TEST_USERS.student)
  expect((await request.post(`${api}/admin/search`, { headers: { Authorization: `Bearer ${student}` }, data: { q: "REC-SPOT-ALPHA", types: ["receipt"] } })).status()).toBe(403)
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  const pdfs: string[] = []
  page.on("request", req => { if (/\/payments\/\d+\/receipt/.test(req.url())) pdfs.push(req.url()) })
  await page.getByRole("button", { name: "Rechercher dans KLASSCI" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight" })
  await dialog.getByRole("combobox").fill("REC-SPOT-ALPHA")
  await dialog.getByRole("option").filter({ hasText: "Reçu · REC-SPOT-ALPHA" }).click()
  await dialog.getByRole("button", { name: "Ouvrir le reçu" }).click()
  await expect(page).toHaveURL(/\/admin\/payments\/910001$/)
  await expect(page.getByText("Reçu · REC-SPOT-ALPHA", { exact: true })).toBeVisible()
  await expect(page.getByRole("button", { name: "Télécharger le reçu PDF" })).toBeVisible()
  expect(pdfs).toEqual([])
  await page.goto("/admin/payments/9007199254740991")
  await expect(page.getByText("Reçu indisponible ou accès retiré.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Télécharger le reçu PDF" })).toHaveCount(0)
  expect(pdfs).toEqual([])
})

test("family receipts recheck ownership and download only on explicit action", async ({ request, page }) => {
  const parent = { email: "parent.kone@klassci.com", password: TEST_USERS.student.password }
  const access = await token(request, "klasscie2e", parent)
  const student = await token(request, "klasscie2e", TEST_USERS.student)
  const other = await token(request, "klasscie2e2", TEST_USERS.student)
  const find = async (tokenValue: string, portal: "parent" | "student", q: string) => {
    const response = await request.post(`${api}/${portal}/search`, {
      headers: { Authorization: `Bearer ${tokenValue}` }, data: { q },
    })
    expect(response.status()).toBe(200)
    return (await response.json()).results
  }
  for (const [accessToken, portal] of [[access, "parent"], [student, "student"]] as const) {
    expect(await find(accessToken, portal, "REC-FAMILY-ALPHA")).toEqual([
      expect.objectContaining({ type: "receipt", id: 910002, label: "Reçu · REC-FAMILY-ALPHA" }),
    ])
    expect(await find(accessToken, portal, "REC-SPOT-ALPHA")).toEqual([])
    const preview = await request.post(`${api}/${portal}/search/receipt`, {
      headers: { Authorization: `Bearer ${accessToken}` }, data: { id: 910002 },
    })
    expect(preview.status()).toBe(200)
    expect(preview.headers()["cache-control"]).toContain("no-store")
    expect(await preview.json()).not.toHaveProperty("amount")
    const denied = await request.post(`${api}/${portal}/search/receipt`, {
      headers: { Authorization: `Bearer ${accessToken}` }, data: { id: 910001 },
    })
    expect(denied.status()).toBe(404)
    const deniedPdf = await request.post(`${api}/${portal}/search/receipt/pdf`, {
      headers: { Authorization: `Bearer ${accessToken}` }, data: { id: 910001 },
    })
    expect(deniedPdf.status()).toBe(404)
    const allowedPdf = await request.post(`${api}/${portal}/search/receipt/pdf`, {
      headers: { Authorization: `Bearer ${accessToken}` }, data: { id: 910002 },
    })
    expect(allowedPdf.status()).toBe(200)
    expect(allowedPdf.headers()["content-type"]).toContain("application/pdf")
    expect(allowedPdf.headers()["cache-control"]).toContain("no-store")
    expect((await allowedPdf.body()).subarray(0, 5).toString()).toBe("%PDF-")
  }
  expect(await find(other, "student", "REC-FAMILY-ALPHA")).toEqual([])
  expect(await find(other, "student", "REC-FAMILY-BETA")).toHaveLength(1)
  await loginAs(page, parent.email, parent.password)
  const pdfs: string[] = []
  page.on("request", req => { if (/\/payments\/\d+\/receipt|\/search\/receipt\/pdf/.test(req.url())) pdfs.push(req.url()) })
  await page.getByRole("button", { name: "Rechercher dans mon espace parent" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight parent" })
  await dialog.getByRole("combobox").fill("REC-FAMILY-ALPHA")
  await dialog.getByRole("option").filter({ hasText: "Reçu · REC-FAMILY-ALPHA" }).click()
  await expect(page).toHaveURL(/\/parent\/receipts\/910002$/)
  await expect(page.getByText("Reçu · REC-FAMILY-ALPHA", { exact: true })).toBeVisible()
  expect(pdfs).toEqual([])
  const download = page.waitForEvent("download")
  await page.getByRole("button", { name: "Télécharger le reçu PDF" }).click()
  expect((await download).suggestedFilename()).toBe("recu-910002.pdf")
  expect(pdfs).toHaveLength(1)
  expect(pdfs[0]).toContain("/parent/search/receipt/pdf")
  await page.goto("/parent/receipts/910001")
  await expect(page.getByText("Reçu indisponible ou accès retiré.")).toBeVisible()
  await expect(page.getByRole("button", { name: "Télécharger le reçu PDF" })).toHaveCount(0)
  expect(pdfs).toHaveLength(1)
})

test("school event search uses fresh timetable rights and tenant-local previews", async ({ request, page }) => {
  for (const [tenant, own, other] of [
    ["klasscie2e", "Pause Spotlight Alpha", "Pause Spotlight Beta"],
    ["klasscie2e2", "Pause Spotlight Beta", "Pause Spotlight Alpha"],
  ] as const) {
    const access = await token(request, tenant)
    const headers = { Authorization: `Bearer ${access}` }
    const result = await request.post(`${api}/admin/search`, { headers, data: { q: `événement ${own}` } })
    expect(result.status()).toBe(200)
    expect(result.headers()["cache-control"]).toContain("no-store")
    expect((await result.json()).results).toEqual([
      expect.objectContaining({ type: "event", id: 910001, label: own }),
    ])
    const foreign = await request.post(`${api}/admin/search`, { headers, data: { q: `événement ${other}` } })
    expect((await foreign.json()).results).toEqual([])
    const preview = await request.post(`${api}/admin/search/preview`, { headers, data: { type: "event", id: 910001 } })
    expect(preview.status()).toBe(200)
    expect(await preview.json()).toEqual(expect.objectContaining({
      label: own, fields: expect.arrayContaining([{ label: "Récurrence", value: "Chaque semaine" }]),
    }))
  }
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  await page.getByRole("button", { name: "Rechercher dans KLASSCI" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight" })
  await dialog.getByRole("combobox").fill("événement Pause Spotlight Alpha")
  await dialog.getByRole("option").filter({ hasText: "Pause Spotlight Alpha" }).click()
  await expect(dialog.getByText("Chaque semaine", { exact: true })).toBeVisible()
  await dialog.getByRole("button", { name: "Ouvrir l’emploi du temps" }).click()
  await expect(page).toHaveURL(/\/admin\/timetable$/)
})

test("conversational Spotlight resolves only supported questions and authorized classes", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 })
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  await page.getByRole("button", { name: "Rechercher dans KLASSCI" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight" })
  const input = dialog.getByRole("combobox", { name: "Rechercher dans KLASSCI" })
  const assistant = dialog.getByText("Assistant de recherche · action proposée", { exact: true })
  await input.fill("Qui est absent aujourd’hui ?")
  await expect(assistant).toBeVisible()
  await expect(dialog.getByRole("option").and(dialog.locator('[data-value="intent-local"]'))).toContainText("Absences enregistrées aujourd’hui")
  await input.fill("Montre-moi les élèves de 6e")
  await expect(assistant).toHaveCount(0)
  await expect(dialog.getByRole("option").and(dialog.locator('[data-value^="intent-"]'))).toHaveCount(0)
  const classResponse = page.waitForResponse(response =>
    response.url().endsWith("/admin/search") &&
    response.request().method() === "POST" &&
    response.request().postDataJSON()?.q === "6e z9"
  )
  await input.fill("Montre-moi les élèves de la classe 6e Z9")
  const response = await classResponse
  expect(response.status()).toBe(200)
  expect(response.request().postDataJSON()).toEqual({ q: "6e z9", types: ["class"] })
  expect((await response.json()).results).toEqual([
    expect.objectContaining({ type: "class", id: recordId, label: "6ème Z9" }),
  ])
  await expect(assistant).toBeVisible()
  await dialog.getByRole("option").and(dialog.locator('[data-value="intent-class-910001"]')).click()
  await expect(page).toHaveURL(/\/admin\/classes\/910001\?tab=students$/)
  await expect(page.getByRole("tab", { name: "Élèves", exact: true })).toHaveAttribute("aria-selected", "true")
})

test("Spotlight opens authorized student document tab without generating a PDF", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 })
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  const pdfRequests: string[] = []
  page.on("request", req => {
    if (/\/students\/\d+\/documents\/[^?]+\.pdf(?:\?|$)/.test(req.url())) pdfRequests.push(req.url())
  })
  await page.getByRole("button", { name: "Rechercher dans KLASSCI" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight" })
  await dialog.getByRole("combobox", { name: "Rechercher dans KLASSCI" }).fill("SPOTALPHA01")
  await dialog.getByRole("option").and(dialog.locator('[data-value="student-910001"]')).click()
  await dialog.getByRole("button", { name: /Consulter les documents de cet élève/ }).click()
  await expect(page).toHaveURL(/\/admin\/students\/910001\?tab=documents$/)
  await expect(page.getByRole("tab", { name: "Documents", exact: true })).toHaveAttribute("aria-selected", "true")
  await expect(page.getByText("Certificat de scolarité", { exact: true })).toBeVisible()
  expect(pdfRequests).toEqual([])
})

test("tenant Spotlight capability is authenticated and isolated", async ({ request }) => {
  const anonymous = await request.get(`${api}/auth/me/spotlight`)
  expect([401, 403]).toContain(anonymous.status())
  for (const [tenant, enabled] of [["klasscie2e", true], ["klasscie2e2", true], ["klasscie2e3", false]] as const) {
    for (const user of [TEST_USERS.admin, TEST_USERS.student]) {
      const access = await token(request, tenant, user)
      const response = await request.get(`${api}/auth/me/spotlight`, {
        headers: { Authorization: `Bearer ${access}` },
      })
      expect(response.status()).toBe(200)
      expect(response.headers()["cache-control"]).toContain("no-store")
      expect(await response.json()).toEqual({ remote_enabled: enabled })
    }
  }
})

test("disabled tenant refuses direct remote calls while ordinary portal remains accessible", async ({ request }) => {
  const tenant = "klasscie2e3"
  const admin = await token(request, tenant, TEST_USERS.admin)
  const teacher = await token(request, tenant, TEST_USERS.teacher)
  const student = await token(request, tenant, TEST_USERS.student)
  const checks = [
    [admin, "/admin/search", { q: "Test" }],
    [admin, "/admin/search/preview", { type: "student", id: recordId }],
    [admin, "/admin/search/suggestions", null],
    [teacher, "/teacher/search", { q: "Test" }],
    [teacher, "/teacher/search/suggestions", null],
    [student, "/student/search", { q: "Test" }],
    [student, "/student/search/receipt", { id: recordId }],
    [student, "/student/search/receipt/pdf", { id: recordId }],
    [student, "/student/search/suggestions", null],
    [admin, "/parent/search", { q: "Test" }],
    [admin, "/parent/search/receipt", { id: recordId }],
    [admin, "/parent/search/receipt/pdf", { id: recordId }],
    [admin, "/parent/search/suggestions", null],
  ] as const
  for (const [access, path, body] of checks) {
    const headers = { Authorization: `Bearer ${access}` }
    const response = body === null
      ? await request.get(`${api}${path}`, { headers })
      : await request.post(`${api}${path}`, { headers, data: body })
    expect(response.status(), path).toBe(403)
    expect((await response.json()).detail).toContain("Spotlight remote disabled")
  }
  const me = await request.get(`${api}/auth/me`, { headers: { Authorization: `Bearer ${student}` } })
  expect(me.status()).toBe(200)
  const classes = await request.get(`${api}/teacher/classes`, { headers: { Authorization: `Bearer ${teacher}` } })
  expect(classes.status()).toBe(200)
  const conflicting = await request.post(`${api}/admin/search`, {
    headers: { Authorization: `Bearer ${admin}`, "X-Tenant-Slug": "klasscie2e" },
    data: { q: "SPOTALPHA01" },
  })
  expect([401, 403]).toContain(conflicting.status())
})

for (const [user, trigger, title, query, shortcut, destination] of [
  [TEST_USERS.admin, "Rechercher dans KLASSCI", "Spotlight", "élèves", "Élèves", "/admin/students"],
  [TEST_USERS.teacher, "Rechercher dans mon espace enseignant", "Spotlight enseignant", "notes a saisir", "Saisir mes notes", "/teacher/grades"],
  [TEST_USERS.student, "Rechercher dans mon espace élève", "Spotlight élève", "EDT", "Mon emploi du temps", "/student/timetable"],
  [{ email: "parent.kone@klassci.com", password: TEST_USERS.student.password }, "Rechercher dans mon espace parent", "Spotlight parent", "enfants", "Mes enfants", "/parent/children"],
] as const) {
  test(`disabled tenant preserves local navigation — ${title}`, async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 820 })
    await loginAs(page, user.email, user.password, "klasscie2e3")
    const remoteCalls: string[] = []
    page.on("request", req => {
      if (/\/(admin|teacher|parent|student)\/search(?:[/?]|$)/.test(req.url())) remoteCalls.push(req.url())
    })
    const flagResponse = page.waitForResponse(res => res.url().endsWith("/auth/me/spotlight"))
    await page.getByRole("button", { name: trigger }).click()
    const capability = await flagResponse
    expect(capability.status()).toBe(200)
    expect(await capability.json()).toEqual({ remote_enabled: false })
    const dialog = page.getByRole("dialog", { name: title, exact: true })
    await dialog.getByRole("combobox").fill(query)
    const option = dialog.getByRole("option").filter({ has: page.getByText(shortcut, { exact: true }) }).first()
    await expect(option).toBeVisible()
    // Allow the normal 250 ms search debounce to expire; no remote request is permitted.
    await page.waitForTimeout(350)
    expect(remoteCalls).toEqual([])
    await option.click()
    await expect(page).toHaveURL(new RegExp(destination + "$"))
    expect(remoteCalls).toEqual([])
  })
}
