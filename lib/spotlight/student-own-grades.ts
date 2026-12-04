import type { StudentOwnGrade } from "@/lib/contracts/student-portal"

// Filter the authenticated response only. Never fetch a grade by URL ID.
export function groupOwnGrades(items: StudentOwnGrade[], evaluationId?: number) {
  const groups = new Map<string, StudentOwnGrade[]>()
  for (const grade of items) {
    if (evaluationId !== undefined && grade.evaluation.id !== evaluationId) continue
    const subject = grade.evaluation.subject_name
    const group = groups.get(subject) ?? []
    group.push(grade)
    groups.set(subject, group)
  }
  return Array.from(groups, ([subject, grades]) => ({ subject, grades }))
}
