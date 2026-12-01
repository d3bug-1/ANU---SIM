import { describe, expect, it } from 'vitest'
import { DIAGRAM_LEGEND, DIAGRAM_ONLY_NODES } from '../data/curriculumDiagram'
import { getCurriculumData } from './curriculumData'
import { buildCurriculumDiagramModel } from './curriculumDiagramModel'

describe('buildCurriculumDiagramModel', () => {
  it('places all 60 JSON courses once, matches category counts/hours, and validates every prerequisite edge', () => {
    const data = getCurriculumData()
    const model = buildCurriculumDiagramModel(data)

    expect(model.orderedCourseIds).toHaveLength(60)
    expect(new Set(model.orderedCourseIds).size).toBe(60)
    expect(model.unplacedJsonCourseIds).toEqual([])
    expect(model.missingConfigCourseIds).toEqual([])

    expect(model.categoryStats.faculty).toEqual({ count: 11, hours: 26 })
    expect(model.categoryStats['program-mandatory']).toEqual({ count: 20, hours: 60 })
    expect(model.categoryStats['program-elective']).toEqual({ count: 24, hours: 69 })
    expect(model.categoryStats.university).toEqual({ count: 5, hours: 10 })

    // Diagram-only reference items remain excluded from real course count
    expect(Object.keys(DIAGRAM_ONLY_NODES)).toHaveLength(4)
    expect(DIAGRAM_LEGEND.reduce((s, item) => s + item.hours, 0)).toBe(142)

    // Every JSON prerequisite edge appears in drawnConnectors (no silent omissions)
    for (const course of data.courses) {
      for (const prereqId of course.prerequisites) {
        expect(model.drawnEdgesByPairKey.has(`${prereqId}->${course.id}`)).toBe(true)
      }
    }

    // Extra non-diagram JSON prerequisite tracking stays empty on current dataset
    expect(model.extraJsonEdgesByCourseId.size).toBe(0)

    // Deep chain check: Computer Programming -> OOP -> Data Structure -> Operating systems -> Mobile App Dev
    const osAncestors = model.ancestorsById.get('4170303N')!
    const osDescendants = model.descendantsById.get('4170303N')!
    expect(osAncestors.has('4170108N')).toBe(true)
    expect(osAncestors.has('4170203N')).toBe(true)
    expect(osAncestors.has('4170206N')).toBe(true)
    expect(osDescendants.has('4170404N')).toBe(true)
    expect(osDescendants.has('4170407N')).toBe(true)

    // Independent BFS transitive closure parity across all 60 courses
    for (const c of data.courses) {
      const expectedAncestors = new Set<string>()
      const aq = [...c.prerequisites]
      while (aq.length > 0) {
        const p = aq.pop()!
        if (!expectedAncestors.has(p)) {
          expectedAncestors.add(p)
          const pCourse = data.coursesById.get(p)
          if (pCourse) aq.push(...pCourse.prerequisites)
        }
      }
      expect(model.ancestorsById.get(c.id)).toEqual(expectedAncestors)

      const expectedDescendants = new Set<string>()
      const dq = [...(data.dependentsById.get(c.id)?.map((d) => d.id) ?? [])]
      while (dq.length > 0) {
        const dep = dq.pop()!
        if (!expectedDescendants.has(dep)) {
          expectedDescendants.add(dep)
          const nextDeps = data.dependentsById.get(dep) ?? []
          for (const nd of nextDeps) dq.push(nd.id)
        }
      }
      expect(model.descendantsById.get(c.id)).toEqual(expectedDescendants)
    }
  })

  it('tracks undrawn extra JSON prerequisites separately for selection-time dashed display', () => {
    const base = getCurriculumData()
    const hackedCourses = base.courses.map((c) =>
      c.id === '4170319N'
        ? { ...c, prerequisites: [...c.prerequisites, '4170107N'] }
        : c
    )
    const hacked = {
      ...base,
      courses: hackedCourses,
      coursesById: new Map(hackedCourses.map((c) => [c.id, c])),
    }

    const model = buildCurriculumDiagramModel(hacked)
    const extraForMining = model.extraJsonEdgesByCourseId.get('4170319N') ?? []
    expect(extraForMining).toHaveLength(1)
    expect(extraForMining[0]).toMatchObject({ fromId: '4170107N', toId: '4170319N' })
    expect(model.ancestorsById.get('4170319N')?.has('4170107N')).toBe(true)
  })
})
