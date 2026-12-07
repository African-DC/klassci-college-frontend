import { describe, expect, it } from "vitest"
import { teacherRecordAction, teacherRecordKey, type TeacherRecord } from "./teacher-record-action"

describe("teacherRecordAction", () => {
  const pupil: TeacherRecord = { type: "student", id: 51, class_id: 8, label: "Élève fictif" }

  it("opens only the assigned class, without putting pupil identity in the URL", () => {
    expect(teacherRecordAction(pupil)?.href).toBe("/teacher/classes?spotlightClass=8")
    expect(teacherRecordAction({ ...pupil, class_id: undefined })).toBeNull()
    expect(teacherRecordAction({ ...pupil, class_id: -1 })).toBeNull()
  })

  it("uses fixed personal routes and validates numeric identifiers", () => {
    expect(teacherRecordAction({ type: "evaluation", id: 9, label: "Devoir" })?.href).toBe("/teacher/grades?spotlightEvaluation=9")
    expect(teacherRecordAction({ type: "class", id: 8, label: "6e" })?.href).toBe("/teacher/classes?spotlightClass=8")
    expect(teacherRecordAction({ type: "course", id: 3, label: "Mathématiques" })?.href).toBe("/teacher/timetable")
    expect(teacherRecordAction({ ...pupil, id: Number.MAX_SAFE_INTEGER + 1 })).toBeNull()
    expect(teacherRecordKey(pupil)).toBe("student-51")
  })
})
