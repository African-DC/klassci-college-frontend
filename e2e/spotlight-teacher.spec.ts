import { expect, test } from "@playwright/test"
import { TEST_USERS, loginAs } from "./helpers/auth"

test.describe("Spotlight enseignant", () => {
  for (const width of [320, 1440]) {
    test(`navigation locale à ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 820 })
      await loginAs(page, TEST_USERS.teacher.email, TEST_USERS.teacher.password)
      const adminSearch: string[] = []
      page.on("request", request => {
        if (request.url().includes("/admin/search")) adminSearch.push(request.url())
      })
      const trigger = page.getByRole("button", { name: "Rechercher dans mon espace enseignant" })
      await expect(trigger).toBeVisible()
      if (width === 1440) await page.keyboard.press("Control+k")
      else await trigger.click()
      const dialog = page.getByRole("dialog", { name: "Spotlight enseignant" })
      await expect(dialog).toBeVisible()
      const input = dialog.getByRole("combobox", { name: "Rechercher dans mon espace enseignant" })
      await input.fill("paiements")
      await expect(dialog.getByText("Aucun résultat.", { exact: false })).toBeVisible()
      await input.fill("notes a saisir")
      await expect(dialog.getByRole("option")).toHaveCount(1)
      const bounds = await dialog.boundingBox()
      expect(bounds).not.toBeNull()
      expect(bounds!.x).toBeGreaterThanOrEqual(-2)
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 2)
      await dialog.getByRole("option").filter({ hasText: "Saisir mes notes" }).click()
      await expect(page).toHaveURL(/\/teacher\/grades$/)
      await expect(dialog).not.toBeVisible()
      expect(adminSearch).toEqual([])
    })
  }
})
