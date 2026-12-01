import { describe, expect, it } from 'vitest'
import { getCurriculumData, validateAndNormalizeCurriculum } from './curriculumData'

describe('curriculumData validation', () => {
  it('loads and validates all 60 courses from courses.json', () => {
    const data = getCurriculumData()
    expect(data.program.university).toBe('Alexandria National University')
    expect(data.program.abbreviation).toBe('SIM')
    expect(data.program.listedCourses).toBe(60)
    expect(data.program.coreHours).toBe(90)
    expect(data.program.electiveHours).toBe(42)
    expect(data.courses).toHaveLength(60)
    expect(data.warnings).toHaveLength(0)

    for (const course of data.courses) {
      expect(course.category).toBeTruthy()
      for (const prereqId of course.prerequisites) {
        expect(data.coursesById.has(prereqId)).toBe(true)
      }
    }
  })

  it('rejects duplicate course IDs', () => {
    const base = getCurriculumData()
    expect(() =>
      validateAndNormalizeCurriculum({
        program: base.program,
        courses: [base.courses[0], { ...base.courses[0] }],
      })
    ).toThrow(/Duplicate course/)
  })

  it('rejects unknown prerequisite references', () => {
    const base = getCurriculumData()
    expect(() =>
      validateAndNormalizeCurriculum({
        program: base.program,
        courses: [{ ...base.courses[0], prerequisites: ['UNKNOWN-999'] }],
      })
    ).toThrow(/does not exist/)
  })
})
