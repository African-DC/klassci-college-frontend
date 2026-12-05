import { describe, expect, it } from "vitest"
import { StudentOwnGradesSchema } from "@/lib/contracts/student-portal"
import { groupOwnGrades } from "./student-own-grades"

const raw = {
  items: [
    { id: 21, value: "12.00", status: "entered", evaluation: { id: 91, title: "Devoir", type: "devoir", date: "2026-10-01", coefficient: 2, trimester: 1, subject_name: "Mathématiques" } },
    { id: 91, value: null, status: "pending", evaluation: { id: 92, title: "Interrogation", type: "interro", date: "2026-10-02", coefficient: 1, trimester: 1, subject_name: "Mathématiques" } },
  ],
  total: 2,
}

describe("student grade contract and Spotlight selection", () => {
  it("preserves distinct evaluation ids and null grades", () => {
    const data = StudentOwnGradesSchema.parse(raw)
    expect(data.items[0].value).toBe(12)
    expect(data.items[1].value).toBeNull()
    expect(groupOwnGrades(data.items, 91)[0].grades.map(g => g.id)).toEqual([21])
    expect(groupOwnGrades(data.items, 999)).toEqual([])
    expect(groupOwnGrades(data.items)[0].grades).toHaveLength(2)
  })
  it("rejects values outside the actual grade range", () => {
    expect(StudentOwnGradesSchema.safeParse({ ...raw, items: [{ ...raw.items[0], value: 25 }] }).success).toBe(false)
  })
})
