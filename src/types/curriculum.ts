export type CourseType = 'Core' | 'Elective'

export type CourseCategory =
  | 'faculty'
  | 'university'
  | 'program-mandatory'
  | 'program-elective'

export type DiagramCategory = CourseCategory | 'free-elective'

export interface ProgramMetadata {
  university: string
  name: string
  abbreviation: string
  description: string
  listedCourses: number
  coreHours: number
  electiveHours: number
}

export interface CourseRecord {
  id: string
  code: string
  title: string
  creditHours: number
  type: CourseType
  category?: CourseCategory
  prerequisites: string[]
}

export interface CurriculumDataset {
  program: ProgramMetadata
  courses: CourseRecord[]
}

export interface ValidatedCurriculum {
  program: ProgramMetadata
  courses: CourseRecord[]
  coursesById: Map<string, CourseRecord>
  dependentsById: Map<string, CourseRecord[]>
  coreCourses: CourseRecord[]
  electiveCourses: CourseRecord[]
  stats: {
    totalCourses: number
    coreCount: number
    electiveCount: number
    computedCoreHours: number
    computedElectiveHours: number
  }
  warnings: string[]
}

export type CurriculumFilter = 'All' | CourseType

export type ExperiencePhase = 'hero' | 'opening' | 'curriculum' | 'closing'
