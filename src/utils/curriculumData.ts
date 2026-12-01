import rawDataset from '../data/courses.json'
import type {
  CourseCategory,
  CourseRecord,
  CourseType,
  CurriculumDataset,
  ProgramMetadata,
  ValidatedCurriculum,
} from '../types/curriculum'

const VALID_TYPES = new Set<CourseType>(['Core', 'Elective'])
const VALID_CATEGORIES = new Set<CourseCategory>([
  'faculty',
  'university',
  'program-mandatory',
  'program-elective',
])

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function assertProgramMetadata(program: unknown): ProgramMetadata {
  if (!program || typeof program !== 'object') {
    throw new Error('Invalid courses.json: missing "program" object.')
  }
  const p = program as Record<string, unknown>

  if (!isNonEmptyString(p.university) || !isNonEmptyString(p.name) || !isNonEmptyString(p.abbreviation)) {
    throw new Error('Invalid courses.json: program university, name, and abbreviation must be non-empty strings.')
  }
  if (!isNonEmptyString(p.description)) {
    throw new Error('Invalid courses.json: program description must be a non-empty string.')
  }
  if (
    typeof p.listedCourses !== 'number' ||
    !Number.isFinite(p.listedCourses) ||
    typeof p.coreHours !== 'number' ||
    !Number.isFinite(p.coreHours) ||
    typeof p.electiveHours !== 'number' ||
    !Number.isFinite(p.electiveHours)
  ) {
    throw new Error('Invalid courses.json: program numeric fields must be valid numbers.')
  }

  return {
    university: p.university.trim(),
    name: p.name.trim(),
    abbreviation: p.abbreviation.trim(),
    description: p.description.trim(),
    listedCourses: p.listedCourses,
    coreHours: p.coreHours,
    electiveHours: p.electiveHours,
  }
}

export function validateAndNormalizeCurriculum(input: unknown): ValidatedCurriculum {
  if (!input || typeof input !== 'object') {
    throw new Error('Invalid courses.json: root value must be an object.')
  }

  const data = input as Partial<CurriculumDataset>
  const program = assertProgramMetadata(data.program)

  if (!Array.isArray(data.courses)) {
    throw new Error('Invalid courses.json: "courses" must be an array.')
  }

  const seenIds = new Set<string>()
  const seenCodes = new Set<string>()
  const normalizedCourses: CourseRecord[] = []
  const warnings: string[] = []

  for (let index = 0; index < data.courses.length; index++) {
    const raw = data.courses[index] as unknown
    if (!raw || typeof raw !== 'object') {
      throw new Error(`Invalid course entry at index ${index}: expected an object.`)
    }

    const entry = raw as Record<string, unknown>
    const id = isNonEmptyString(entry.id) ? entry.id.trim() : isNonEmptyString(entry.code) ? entry.code.trim() : ''
    const code = isNonEmptyString(entry.code) ? entry.code.trim() : id

    if (!id || !code) {
      throw new Error(`Invalid course entry at index ${index}: missing "id" or "code".`)
    }
    if (seenIds.has(id)) {
      throw new Error(`Duplicate course id "${id}" in courses.json.`)
    }
    if (seenCodes.has(code)) {
      throw new Error(`Duplicate course code "${code}" in courses.json.`)
    }

    if (!isNonEmptyString(entry.title)) {
      throw new Error(`Invalid course "${code}": title must be a non-empty string.`)
    }

    if (typeof entry.creditHours !== 'number' || !Number.isFinite(entry.creditHours) || entry.creditHours <= 0) {
      throw new Error(`Invalid course "${code}": creditHours must be a positive number.`)
    }

    if (typeof entry.type !== 'string' || !VALID_TYPES.has(entry.type as CourseType)) {
      throw new Error(`Invalid course "${code}": type must be "Core" or "Elective".`)
    }

    let category: CourseCategory | undefined
    if (entry.category !== undefined) {
      if (
        typeof entry.category !== 'string' ||
        !VALID_CATEGORIES.has(entry.category as CourseCategory)
      ) {
        throw new Error(
          `Invalid course "${code}": category must be one of "faculty", "university", "program-mandatory", or "program-elective".`
        )
      }
      category = entry.category as CourseCategory
    }

    if (!Array.isArray(entry.prerequisites)) {
      throw new Error(`Invalid course "${code}": prerequisites must be an array.`)
    }

    const prerequisites: string[] = []
    for (const prereq of entry.prerequisites) {
      if (!isNonEmptyString(prereq)) {
        throw new Error(`Invalid course "${code}": prerequisite code must be a non-empty string.`)
      }
      const trimmed = prereq.trim()
      if (trimmed === code || trimmed === id) {
        throw new Error(`Invalid course "${code}": course cannot list itself as a prerequisite.`)
      }
      if (!prerequisites.includes(trimmed)) {
        prerequisites.push(trimmed)
      }
    }

    seenIds.add(id)
    seenCodes.add(code)

    normalizedCourses.push({
      id,
      code,
      title: entry.title.trim(),
      creditHours: entry.creditHours,
      type: entry.type as CourseType,
      ...(category ? { category } : {}),
      prerequisites,
    })
  }

  const coursesById = new Map<string, CourseRecord>()
  const coursesByCode = new Map<string, CourseRecord>()
  for (const course of normalizedCourses) {
    coursesById.set(course.id, course)
    coursesByCode.set(course.code, course)
  }

  // Validate prerequisite references and normalize to stable course IDs
  const dependentsById = new Map<string, CourseRecord[]>()
  for (const course of normalizedCourses) {
    dependentsById.set(course.id, [])
  }

  for (const course of normalizedCourses) {
    course.prerequisites = course.prerequisites.map((ref) => {
      const target = coursesById.get(ref) ?? coursesByCode.get(ref)
      if (!target) {
        throw new Error(`Invalid course "${course.code}": prerequisite "${ref}" does not exist in courses.json.`)
      }
      dependentsById.get(target.id)?.push(course)
      return target.id
    })
  }

  if (normalizedCourses.length !== program.listedCourses) {
    warnings.push(
      `Program metadata lists ${program.listedCourses} courses, while courses array contains ${normalizedCourses.length}.`
    )
  }

  const coreCourses = normalizedCourses.filter((c) => c.type === 'Core')
  const electiveCourses = normalizedCourses.filter((c) => c.type === 'Elective')

  return {
    program,
    courses: normalizedCourses,
    coursesById,
    dependentsById,
    coreCourses,
    electiveCourses,
    stats: {
      totalCourses: normalizedCourses.length,
      coreCount: coreCourses.length,
      electiveCount: electiveCourses.length,
      computedCoreHours: coreCourses.reduce((sum, c) => sum + c.creditHours, 0),
      computedElectiveHours: electiveCourses.reduce((sum, c) => sum + c.creditHours, 0),
    },
    warnings,
  }
}

let cachedCurriculum: ValidatedCurriculum | null = null

export function getCurriculumData(): ValidatedCurriculum {
  if (!cachedCurriculum) {
    cachedCurriculum = validateAndNormalizeCurriculum(rawDataset)
  }
  return cachedCurriculum
}
