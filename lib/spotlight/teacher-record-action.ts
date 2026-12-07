import type { Route } from "next"

export type TeacherRecord = {
  type: "class" | "evaluation" | "student" | "course"
  id: number
  label: string
  subtitle?: string | null
  class_id?: number | null
}

export function teacherRecordKey(record: TeacherRecord) {
  return `${record.type}-${record.id}`
}

export function teacherRecordAction(record: TeacherRecord): { href: Route; label: string } | null {
  if (!Number.isSafeInteger(record.id) || record.id <= 0) return null
  switch (record.type) {
    case "class":
      return { href: `/teacher/classes?spotlightClass=${record.id}` as Route, label: "Ouvrir ma classe" }
    case "evaluation":
      return { href: `/teacher/grades?spotlightEvaluation=${record.id}` as Route, label: "Ouvrir mon évaluation" }
    case "student":
      if (!record.class_id || !Number.isSafeInteger(record.class_id) || record.class_id <= 0) return null
      return { href: `/teacher/classes?spotlightClass=${record.class_id}` as Route, label: "Ouvrir la classe de cet élève" }
    case "course":
      return { href: "/teacher/timetable", label: "Ouvrir mon emploi du temps" }
    default:
      return null
  }
}
