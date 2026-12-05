import { expect, test } from "@playwright/test"
import { TEST_USERS, loginAs } from "./helpers/auth"

test("student Spotlight navigates locally on mobile", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 820 })
  await loginAs(page, TEST_USERS.student.email, TEST_USERS.student.password)
  const searchRequests: string[] = []
  page.on("request", request => {
    if (/\/(admin|teacher)\/search/.test(request.url())) searchRequests.push(request.url())
  })
  await page.getByRole("button", { name: "Rechercher dans mon espace élève" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight élève" })
  await dialog.getByRole("combobox").fill("inscriptions")
  await expect(dialog.getByText("Aucun résultat.")).toBeVisible()
  await dialog.getByRole("combobox").fill("EDT")
  await dialog.getByRole("option").filter({ hasText: "Mon emploi du temps" }).click()
  await expect(page).toHaveURL(/\/student\/timetable$/)
  expect(searchRequests).toEqual([])
})
