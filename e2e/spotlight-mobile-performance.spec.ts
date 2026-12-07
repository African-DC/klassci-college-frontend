import { writeFileSync } from "node:fs"
import { expect, test, type Locator, type Page } from "@playwright/test"
import { loginAs, TEST_USERS } from "./helpers/auth"

test.skip(process.env.E2E_SPOTLIGHT_REMOTE !== "true", "Requires disposable paired Spotlight CI")

// Measure in the browser, not across Playwright RPC or assertion polling.
// The two animation frames approximate a painted result, not physical display timing.
async function armMeasurement(input: Locator, target: "local" | "remote") {
  await input.evaluate((element, kind) => {
    const state = window as Window & { __spotlightMeasure?: Promise<number> }
    state.__spotlightMeasure = new Promise<number>((resolve, reject) => {
      const dialog = element.closest('[role="dialog"]')
      if (!dialog) { reject(new Error("Missing Spotlight dialog")); return }
      let start = 0
      let observer: MutationObserver | undefined
      let timer: ReturnType<typeof setTimeout>
      const cleanup = () => {
        clearTimeout(timer)
        observer?.disconnect()
        element.removeEventListener("input", begin, true)
      }
      const check = () => {
        const options = Array.from(dialog.querySelectorAll<HTMLElement>('[role="option"]'))
        const match = options.find(option => {
          if (!option.getClientRects().length || option.closest('[hidden], [aria-hidden="true"]')) return false
          return kind === "remote"
            ? option.dataset.value === "student-910001"
            : Array.from(option.querySelectorAll("span")).some(span => span.textContent?.trim() === "Élèves")
        })
        if (!match || !start) return
        cleanup()
        requestAnimationFrame(() => requestAnimationFrame(() => resolve(performance.now() - start)))
      }
      const begin = () => {
        start = performance.now()
        observer = new MutationObserver(check)
        observer.observe(dialog, { childList: true, subtree: true, attributes: true, characterData: true })
        requestAnimationFrame(check)
      }
      timer = setTimeout(() => { cleanup(); reject(new Error("Spotlight measurement timed out")) }, 10_000)
      element.addEventListener("input", begin, { once: true, capture: true })
    })
  }, target)
}

async function measured(page: Page) {
  return page.evaluate(async () => {
    const state = window as Window & { __spotlightMeasure?: Promise<number> }
    if (!state.__spotlightMeasure) throw new Error("Missing measurement")
    return await state.__spotlightMeasure
  })
}

function p95(samples: number[]) {
  return Math.round([...samples].sort((a, b) => a - b)[Math.ceil(samples.length * 0.95) - 1] * 100) / 100
}

test("mobile visible latency on a defined weak network", async ({ page }) => {
  test.setTimeout(120_000)
  await page.setViewportSize({ width: 375, height: 820 })
  await loginAs(page, TEST_USERS.admin.email, TEST_USERS.admin.password)
  await page.getByRole("button", { name: "Rechercher dans KLASSCI" }).click()
  const dialog = page.getByRole("dialog", { name: "Spotlight", exact: true })
  const input = dialog.getByRole("combobox", { name: "Rechercher dans KLASSCI" })
  const student = dialog.getByRole("option").and(dialog.locator('[data-value="student-910001"]'))
  await input.fill("SPOTALPHA01")
  await expect(student).toBeVisible()
  await input.fill("")
  await expect(student).toHaveCount(0)

  const cdp = await page.context().newCDPSession(page)
  const profile = { offline: false, latency: 150, downloadThroughput: 200_000, uploadThroughput: 93_750 }
  const local: number[] = []
  const remote: number[] = []
  await cdp.send("Network.enable")
  await cdp.send("Network.emulateNetworkConditions", profile)
  try {
    for (let index = 0; index < 10; index++) {
      // No stale result is permitted at the beginning of a measured query.
      await input.fill("")
      await expect(student).toHaveCount(0)
      await armMeasurement(input, "local")
      await input.fill("élèves")
      local.push(await measured(page))
      await input.fill("")
      await expect(student).toHaveCount(0)

      const query = index % 2 === 0 ? "SPOTALPHA01" : "Spotalpha Fictif"
      const response = page.waitForResponse(res => res.url().endsWith("/admin/search")
        && res.request().method() === "POST"
        && res.request().postDataJSON()?.q?.toLowerCase() === query.toLowerCase())
      await armMeasurement(input, "remote")
      await input.fill(query)
      const duration = await measured(page)
      expect((await response).status()).toBe(200)
      await expect(student).toBeVisible()
      remote.push(duration)
    }
  } finally {
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1,
    })
    await cdp.detach()
    const report = {
      profile: { viewport: [375, 820], latency_ms: profile.latency,
        download_bytes_per_second: profile.downloadThroughput, upload_bytes_per_second: profile.uploadThroughput },
      measurement: "warm palette input to visible option plus two animation frames",
      local_ms: local, remote_ms: remote,
      local_p95_ms: local.length ? p95(local) : null,
      remote_p95_ms: remote.length ? p95(remote) : null,
      local_target_met: local.length === 10 && p95(local) < 100,
      remote_target_met: remote.length === 10 && p95(remote) <= 700,
    }
    writeFileSync("spotlight-mobile-performance.json", JSON.stringify(report, null, 2) + "\n")
    console.log("SPOTLIGHT_MOBILE " + JSON.stringify(report))
  }
  expect(local).toHaveLength(10)
  expect(remote).toHaveLength(10)
})
