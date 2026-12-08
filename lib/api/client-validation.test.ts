import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

vi.mock("next-auth/react", () => ({
  getSession: vi.fn(async () => null),
  signOut: vi.fn(async () => undefined),
}))

/**
 * Exécute le vrai `apiFetch` contre une réponse 422 de FastAPI : c'est le
 * message que l'écran affichera, jamais le texte anglais du serveur.
 */
describe("apiFetch : erreur 422", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_API_URL", "http://api.test")
  })

  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.resetModules()
  })

  async function appeler(corps: unknown, statut = 422) {
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(JSON.stringify(corps), {
          status: statut,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    )
    const { apiFetch } = await import("./client")
    return apiFetch("/admin/students/3/archive", { method: "DELETE" }).catch((e: Error) => e)
  }

  it("ne montre jamais « Field required »", async () => {
    const erreur = (await appeler({
      detail: [{ type: "missing", loc: ["body", "reason"], msg: "Field required", input: {} }],
    })) as Error
    expect(erreur.message).toBe("Ce champ est obligatoire.")
    expect(erreur.message).not.toMatch(/Field required/)
  })

  it("garde le message français du serveur", async () => {
    const erreur = (await appeler({
      detail: [{ type: "value_error", loc: ["body", "prenom"], msg: "Le prénom est requis" }],
    })) as Error
    expect(erreur.message).toBe("Le prénom est requis")
  })

  it("garde le détail d'une erreur métier en chaîne française", async () => {
    const erreur = (await appeler({ detail: "Cette inscription porte déjà des versements." }, 409)) as Error
    expect(erreur.message).toBe("Cette inscription porte déjà des versements.")
  })
})
