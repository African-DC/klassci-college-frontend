import { expect, test } from "@playwright/test"
import { TEST_USERS, loginAs } from "./helpers/auth"

test("Spotlight suggests authorized daily workflows without a search", async ({ page }) => {
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  const trigger = page.getByRole("button", { name: "Rechercher dans KLASSCI" })
  await trigger.click()
  const dialog = page.getByRole("dialog", { name: "Spotlight" })
  await expect(dialog.getByText("À portée de main", { exact: true })).toBeVisible()
  const suggestion = dialog.getByRole("option").filter({ hasText: "Vérifier les absences du jour" })
  await expect(suggestion).toBeVisible()
  const input = dialog.getByRole("combobox", { name: "Rechercher dans KLASSCI" })
  await input.fill("élèves")
  await expect(suggestion).toHaveCount(0)
  await input.clear()
  await suggestion.click()
  await expect(page).toHaveURL(/\/admin\/attendance\?view=absences-today$/)
  await expect(page.getByRole("tab", { name: "Historique" })).toHaveAttribute("aria-selected", "true")
})
