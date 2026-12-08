import { expect, test } from "@playwright/test"
import { loginAs, TEST_USERS } from "./helpers/auth"

const API = "http://127.0.0.1:8000"
const tenant = "klasscie2e"

test("institutional funding catalogue and default-off policy on real backend", async ({ page, request }) => {
  test.skip(
    process.env.CI !== "true" || process.env.LOCAL_TENANT_ID !== tenant ||
      process.env.NEXT_PUBLIC_API_URL !== API,
    "Requires the existing isolated CI test tenant",
  )

  const login = await request.post(`${API}/auth/login`, {
    headers: { "X-Tenant-Slug": tenant },
    data: TEST_USERS.admin,
  })
  expect(login.status()).toBe(200)
  const { access_token } = await login.json()
  const headers = { Authorization: `Bearer ${access_token}`, "X-Tenant-Slug": tenant }
  const policy = await request.get(`${API}/admin/funding/policy`, { headers })
  expect(policy.status()).toBe(200)
  expect(await policy.json()).toMatchObject({
    funding_enabled: false,
    funding_validation_required: true,
    funding_allow_self_validation: false,
    funding_surplus_policy: "refuser",
  })

  const code = `funding-ci-${Date.now()}`
  const name = `Mairie de recette ${code}`
  const category = await request.post(`${API}/admin/funding/categories`, {
    headers, data: { code, name: "Collectivité de recette" },
  })
  expect(category.status()).toBe(201)
  const { id: category_id } = await category.json()
  const organization = await request.post(`${API}/admin/funding/organizations`, {
    headers, data: { code, name, category_id },
  })
  expect(organization.status()).toBe(201)
  const { id } = await organization.json()

  try {
    await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password, tenant)
    await page.goto("/admin/settings")
    await page.getByRole("tab", { name: "Organismes financeurs", exact: true }).click()
    await page.getByRole("textbox", { name: "Rechercher dans le catalogue" }).fill(code)
    await expect(page.getByText(name, { exact: true }).first()).toBeVisible({ timeout: 15_000 })
    await page.getByRole("tab", { name: "Validation des prises en charge", exact: true }).click()
    const switches = page.getByRole("switch")
    await expect(switches).toHaveCount(3)
    await expect(switches.nth(0)).toHaveAttribute("aria-checked", "false")
    await expect(switches.nth(1)).toHaveAttribute("aria-checked", "true")
    await expect(switches.nth(2)).toHaveAttribute("aria-checked", "false")
    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.getByText("Activer les prises en charge", { exact: true })).toBeVisible()
  } finally {
    const archived = await request.patch(`${API}/admin/funding/organizations/${id}/status`, {
      headers, data: { active: false },
    })
    expect(archived.status()).toBe(200)
    const archivedCategory = await request.patch(`${API}/admin/funding/categories/${category_id}/status`, {
      headers, data: { active: false },
    })
    expect(archivedCategory.status()).toBe(200)
  }
})
