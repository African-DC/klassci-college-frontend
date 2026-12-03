import { expect, test } from "@playwright/test"
import { TEST_USERS, loginAs } from "./helpers/auth"

test("Spotlight opens today's recorded absences with the filters applied", async ({ page }) => {
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  await page.getByRole("button", { name: "Rechercher dans KLASSCI" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight" })
  await dialog.getByRole("combobox", { name: "Rechercher dans KLASSCI" }).fill("absents aujourd’hui")
  await dialog.getByRole("option").filter({ hasText: "Absences enregistrées aujourd’hui" }).click()
  await expect(page).toHaveURL(/\/admin\/attendance\?view=absences-today$/)
  await expect(page.getByRole("tab", { name: "Historique" })).toHaveAttribute("aria-selected", "true")
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Abidjan", year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(new Date())
  const date = ["year", "month", "day"].map(type => today.find(p => p.type === type)?.value).join("-")
  await expect(page.getByLabel("Date début")).toHaveValue(date)
  await expect(page.getByLabel("Date fin")).toHaveValue(date)
  await expect(page.getByRole("combobox").filter({ hasText: "Absent" })).toBeVisible()
})

test("Spotlight opens the notes-to-enter tab", async ({ page }) => {
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  await page.getByRole("button", { name: "Rechercher dans KLASSCI" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight" })
  await dialog.getByRole("combobox", { name: "Rechercher dans KLASSCI" }).fill("notes à saisir")
  await dialog.getByRole("option").filter({ hasText: "Évaluations à saisir" }).click()
  await expect(page).toHaveURL(/\/admin\/grades\?tab=todo$/)
  const todo = page.getByRole("tab", { name: /^À saisir/ })
  await expect(todo).toHaveAttribute("aria-selected", "true")
  await expect(todo).toContainText("—")
  await expect(page.getByText(/Choisissez d.abord une classe/)).toBeVisible()
})
