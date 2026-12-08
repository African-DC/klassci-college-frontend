import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("next-auth/react", () => ({
  getSession: vi.fn(async () => null),
  signOut: vi.fn(async () => undefined),
}))

/**
 * Ce que le client envoie réellement au serveur pour la corbeille : l'adresse,
 * le verbe, et un corps qui ne porte un motif que s'il y en a un.
 */
describe("corbeille : appels HTTP", () => {
  const appels: { url: string; init: RequestInit }[] = []

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test")
    appels.length = 0
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string, init: RequestInit) => {
        appels.push({ url, init })
        return new Response(null, { status: 204 })
      }),
    )
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  it("met une fiche à la corbeille sans motif : corps vide, jamais de champ vide", async () => {
    const { archiveApi } = await import("./archive")
    await archiveApi.archive("student", 3)

    expect(appels[0].url).toBe("http://api.test/admin/students/3/archive")
    expect(appels[0].init.method).toBe("POST")
    expect(JSON.parse(String(appels[0].init.body))).toEqual({})
  })

  it("transmet le motif quand il est saisi", async () => {
    const { archiveApi } = await import("./archive")
    await archiveApi.archive("enrollment", 9, "Doublon")

    expect(appels[0].url).toBe("http://api.test/enrollments/9/archive")
    expect(JSON.parse(String(appels[0].init.body))).toEqual({ reason: "Doublon" })
  })

  it("rétablit une fiche par son adresse de restauration", async () => {
    const { archiveApi } = await import("./archive")
    await archiveApi.restore("parent", 4)

    expect(appels[0].url).toBe("http://api.test/admin/parents/4/restore")
    expect(appels[0].init.method).toBe("POST")
  })

  it("garde le motif de la suppression définitive dans le corps, jamais dans l'adresse", async () => {
    const { archiveApi } = await import("./archive")
    await archiveApi.purge("staff", 7, "Fraude avérée")

    expect(appels[0].url).toBe("http://api.test/admin/staff/7")
    expect(appels[0].init.method).toBe("DELETE")
    expect(JSON.parse(String(appels[0].init.body))).toEqual({ reason: "Fraude avérée" })
  })

  it("une fiche avec corbeille envoie son remove à l'archivage, jamais à un DELETE", async () => {
    const { createCrudApi } = await import("./createCrudApi")
    const { z } = await import("zod")
    const api = createCrudApi("/admin/students", z.object({ id: z.number() }), { corbeille: "student" })

    await api.remove(3)
    expect(appels[0].url).toBe("http://api.test/admin/students/3/archive")
    expect(appels[0].init.method).toBe("POST")
  })

  it("une ressource sans corbeille garde sa suppression définitive", async () => {
    const { createCrudApi } = await import("./createCrudApi")
    const { z } = await import("zod")
    const api = createCrudApi("/admin/classes", z.object({ id: z.number() }))

    expect(api.corbeille).toBeUndefined()
    await api.remove(12)
    expect(appels[0].url).toBe("http://api.test/admin/classes/12")
    expect(appels[0].init.method).toBe("DELETE")
  })
})
