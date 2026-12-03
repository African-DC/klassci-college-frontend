import { expect, test } from "@playwright/test"
import { TEST_USERS, loginAs } from "./helpers/auth"

test("teacher Spotlight searches only portal shortcuts on mobile and desktop", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 820 })
  await loginAs(page, TEST_USERS.teacher.email, TEST_USERS.teacher.password)
  const trigger = page.getByRole("button", { name: "Rechercher dans mon espace enseignant" })
  await expect(trigger).toBeVisible()
  await trigger.click()
  const dialog = page.getByRole("dialog", { name: "Spotlight enseignant" })
  const input = dialog.getByRole("combobox", { name: "Rechercher dans mon espace enseignant" })
  await expect(dialog).toBeVisible()
  const bounds = await dialog.boundingBox()
  expect(bounds?.x).toBeGreaterThanOrEqual(0)
  expect(bounds?.width).toBeLessThanOrEqual(375)
  await input.fill("/admin/students")
  await expect(dialog.getByText("Aucun raccourci trouvé.")).toBeVisible()
  await input.fill("evaluation")
  await dialog.getByRole("option").filter({ hasText: "Saisir mes notes" }).click()
  await expect(page).toHaveURL(/\/teacher\/grades$/)
  await page.setViewportSize({ width: 1440, height: 900 })
  await expect(trigger).toBeVisible()
  await page.locator("body").click({ position: { x: 260, y: 200 } })
  await page.keyboard.press("Control+k")
  await expect(dialog).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(dialog).not.toBeVisible()
})

test("student portal does not mount teacher Spotlight", async ({ page }) => {
  await loginAs(page, TEST_USERS.student.email, TEST_USERS.student.password)
  await expect(page.getByRole("button", { name: "Rechercher dans mon espace enseignant" })).toHaveCount(0)
})
