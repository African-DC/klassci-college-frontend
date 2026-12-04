import { describe, expect, it } from "vitest"
import { familyRecordAction } from "./family-record-action"

describe("family record actions", () => {
  it("uses only personal portal destinations", () => {
    expect(familyRecordAction("parent", { type: "child", id: 7, label: "Enfant" })?.href).toBe("/parent/children?spotlightChild=7")
    expect(familyRecordAction("student", { type: "evaluation", id: 7, label: "Devoir" })?.href).toBe("/student/grades?spotlightEvaluation=7")
    expect(familyRecordAction("student", { type: "bulletin", id: 7, label: "Bulletin" })?.href).toBe("/student/bulletins?spotlightBulletin=7")
    expect(familyRecordAction("student", { type: "child", id: 7, label: "Enfant" })).toBeNull()
    expect(familyRecordAction("parent", { type: "bulletin", id: 7, label: "Bulletin" })).toBeNull()
    expect(familyRecordAction("parent", { type: "child", id: -1, label: "Enfant" })).toBeNull()
    expect(familyRecordAction("parent", { type: "child_bulletin", id: 99, child_id: 7, label: "Bulletin" })?.href).toBe("/parent/children/7/bulletins")
    expect(familyRecordAction("parent", { type: "child_bulletin", id: 99, label: "Bulletin" })).toBeNull()
    expect(familyRecordAction("parent", { type: "certificate", id: 7, label: "Certificat" })?.href).toBe("/parent/children/7/documents")
    expect(familyRecordAction("student", { type: "certificate", id: 7, label: "Certificat" })).toBeNull()
    expect(familyRecordAction("parent", { type: "receipt", id: 7, label: "Reçu" })?.href).toBe("/parent/receipts/7")
    expect(familyRecordAction("student", { type: "receipt", id: 7, label: "Reçu" })?.href).toBe("/student/receipts/7")
    expect(familyRecordAction("parent", { type: "receipt", id: -1, label: "Reçu" })).toBeNull()
  })
})
