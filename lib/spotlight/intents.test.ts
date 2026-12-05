import { describe, expect, it } from "vitest"
import { canUseIntent, intentRoute, parseIntent, interpretSchoolQuestion } from "./intents"
import { positiveId } from "./route-params"

describe("deterministic school intents", () => {
  const cls = { type: "class" as const, id: 7, label: "6ème A" }
  it("recognizes bounded school syntax and not arbitrary instructions", () => {
    expect(parseIntent("Élèves de 6ème A")).toEqual({ kind: "students", classQuery: "6eme a" })
    expect(parseIntent("EDT 2nde C")).toEqual({ kind: "timetable", classQuery: "2nde c" })
    expect(parseIntent("notes à saisir")).toEqual({ kind: "grades", todo: true })
    expect(parseIntent("absents aujourd’hui")).toEqual({ kind: "attendance", absentToday: true })
    expect(parseIntent("élèves de 6e")).toBeNull()
    expect(parseIntent("élèves de 6e A supprimer")).toBeNull()
    expect(parseIntent("Kouassi Jean")).toBeNull()
  })
  it("requires all resource permissions and an authorized class result", () => {
    const intent = parseIntent("élèves de 6e A")!
    const perms = ["admin:classes:read", "admin:students:read", "timetable:read"]
    expect(canUseIntent(intent, perms.slice(0, 2))).toBe(false)
    expect(intentRoute(intent, perms)).toBeNull()
    expect(intentRoute(intent, perms, { ...cls, type: "student" })).toBeNull()
    expect(intentRoute(intent, perms, { ...cls, id: -1 })).toBeNull()
    expect(intentRoute(intent, perms, cls)).toBe("/admin/classes/7?tab=students")
  })
  it("distinguishes consolidated balances from own-cash payments", () => {
    const intent = parseIntent("impayés 6e A")!
    const perms = ["admin:classes:read", "payments:read"]
    expect(intentRoute(intent, perms, cls)).toBeNull()
    expect(intentRoute(intent, [...perms, "payments:read:all"], cls)).toBe("/admin/payments/soldes?classe=7&etat=impayes")
  })
  it("routes exact local intent to preselected view", () => {
    expect(intentRoute(parseIntent("absents aujourd'hui")!, ["attendance:read"])).toBeNull()
    expect(intentRoute(parseIntent("absents aujourd'hui")!, ["attendance:read", "admin:students:read"])).toBe("/admin/attendance?view=absences-today")
    expect(intentRoute(parseIntent("notes à saisir")!, ["grades:read", "grades:write"])).toBe("/admin/grades?tab=todo")
  })
  it("rejects invalid query IDs", () => {
    for (const id of ["0", "-1", "7abc", "9007199254740992", ["7", "8"], undefined]) expect(positiveId(id)).toBeUndefined()
    expect(positiveId("7")).toBe(7)
  })
})

describe("local conversational school assistant", () => {
  const cls = { type: "class" as const, id: 7, label: "6ème A" }
  it("interprets complete French questions using the existing intent contract", () => {
    expect(interpretSchoolQuestion("Qui est absent aujourd’hui ?")).toEqual({ kind: "attendance", absentToday: true })
    expect(interpretSchoolQuestion("Quelles notes restent à saisir ?")).toEqual({ kind: "grades", todo: true })
    expect(interpretSchoolQuestion("Montre-moi les élèves de la classe 6ème A")).toEqual({ kind: "students", classQuery: "6eme a" })
    expect(interpretSchoolQuestion("Quel est l’emploi du temps de la 2nde C ?")).toEqual({ kind: "timetable", classQuery: "2nde c" })
    expect(interpretSchoolQuestion("Quels sont les impayés de la classe 6e A ?")).toEqual({ kind: "balances", classQuery: "6e a" })
    expect(interpretSchoolQuestion("Afficher les notes à saisir en 3e B")).toEqual({ kind: "grades", classQuery: "3e b", todo: true })
    expect(interpretSchoolQuestion("Voir les présences de 6e A")).toEqual({ kind: "attendance", classQuery: "6e a" })
  })
  it("does not infer ambiguous classes, execute instructions or accept arbitrary destinations", () => {
    for (const input of [
      "Montre-moi les élèves de 6e",
      "Afficher les élèves de 6e A supprimer",
      "Supprimer les absences aujourd’hui",
      "Quels sont les impayés de toutes les écoles ?",
      "Montre-moi les élèves de 6e A https://example.test",
      "Kouassi Jean",
      "x".repeat(101),
    ]) expect(interpretSchoolQuestion(input)).toBeNull()
  })
  it("preserves permission checks and authorized class selection", () => {
    const intent = interpretSchoolQuestion("Quels sont les impayés de 6e A ?")!
    expect(intentRoute(intent, ["payments:read", "admin:classes:read"], cls)).toBeNull()
    const perms = ["payments:read", "payments:read:all", "admin:classes:read"]
    expect(intentRoute(intent, perms)).toBeNull()
    expect(intentRoute(intent, perms, cls)).toBe("/admin/payments/soldes?classe=7&etat=impayes")
  })
})
