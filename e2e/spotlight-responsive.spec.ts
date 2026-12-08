import { expect, test } from "@playwright/test"
import { TEST_USERS, loginAs } from "./helpers/auth"

test.describe("Spotlight — navigation responsive", () => {
  for (const width of [320, 375, 1440]) {
    test(`recherche accessible et navigation à ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 820 })
      await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
      const trigger = page.getByRole("button", { name: "Rechercher dans KLASSCI" })
      await expect(trigger).toBeVisible()
      if (width < 1024) {
        // Sous le bureau, le déclencheur est une icône de 44 px, sans texte visible.
        const boite = await trigger.boundingBox()
        expect(Math.round(boite?.width ?? 0)).toBe(44)
        expect(Math.round(boite?.height ?? 0)).toBe(44)
      }
      const header = await page.locator("header").first().evaluate(el => ({
        width: el.clientWidth,
        scroll: el.scrollWidth,
      }))
      expect(header.scroll).toBeLessThanOrEqual(header.width + 2)
      await trigger.click()
      const dialog = page.getByRole("dialog", { name: "Spotlight" })
      await expect(dialog).toBeVisible()
      const input = dialog.getByRole("combobox", { name: "Rechercher dans KLASSCI" })
      await input.fill("élèves")
      const students = dialog.getByRole("option").filter({ hasText: "Élèves" }).first()
      await expect(students).toBeVisible()
      const bounds = await dialog.boundingBox()
      expect(bounds).not.toBeNull()
      expect(bounds!.x).toBeGreaterThanOrEqual(-2)
      expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(width + 2)
      await page.keyboard.press("Escape")
      await expect(dialog).not.toBeVisible()
      if (width === 1440) {
        await page.keyboard.press("Control+k")
      } else {
        await trigger.click()
      }
      await expect(dialog).toBeVisible()
      await input.fill("élèves")
      await students.click()
      await expect(page).toHaveURL(/\/admin\/students(?:\?|$)/)
      await expect(dialog).not.toBeVisible()
    })
  }
})
