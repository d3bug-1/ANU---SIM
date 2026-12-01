import {
  DIAGRAM_CONFIG,
  DIAGRAM_ONLY_NODES,
  type ChainStepSpec,
  type DiagramClusterId,
  type TreeBranchSpec,
} from '../data/curriculumDiagram'
import type { CourseCategory, CourseRecord, ValidatedCurriculum } from '../types/curriculum'

export type DiagramConnectorKind = 'chain-straight' | 'chain-elbow' | 'row' | 'stack'

export interface DrawnDiagramConnector {
  id: string
  clusterId: DiagramClusterId
  kind: DiagramConnectorKind
  fromId: string
  toId: string
  isDiagramOnlyEdge?: boolean
}

export interface ExtraJsonEdge {
  id: string
  fromId: string
  toId: string
}

export interface CategorySummary {
  count: number
  hours: number
}

export interface CurriculumDiagramModel {
  directPrereqsById: Map<string, CourseRecord[]>
  directDependentsById: Map<string, CourseRecord[]>
  ancestorsById: Map<string, Set<string>>
  descendantsById: Map<string, Set<string>>
  drawnConnectors: DrawnDiagramConnector[]
  drawnEdgesByPairKey: Set<string>
  extraJsonEdgesByCourseId: Map<string, ExtraJsonEdge[]>
  orderedCourseIds: string[]
  courseClusterById: Map<string, DiagramClusterId>
  categoryStats: Record<CourseCategory, CategorySummary>
  unplacedJsonCourseIds: string[]
  missingConfigCourseIds: string[]
}

function computeTransitiveClosure(
  startId: string,
  adjacency: Map<string, string[]>
): Set<string> {
  const visited = new Set<string>()
  const queue = [...(adjacency.get(startId) ?? [])]
  while (queue.length > 0) {
    const curr = queue.pop()
    if (!curr || visited.has(curr)) continue
    visited.add(curr)
    const nexts = adjacency.get(curr)
    if (nexts) {
      for (const n of nexts) {
        if (!visited.has(n)) queue.push(n)
      }
    }
  }
  return visited
}

function collectChainConnectors(
  clusterId: DiagramClusterId,
  steps: readonly ChainStepSpec[],
  coursesById: Map<string, CourseRecord>,
  drawnConnectors: DrawnDiagramConnector[],
  drawnPairs: Set<string>,
  orderedIds: string[],
  courseClusterById: Map<string, DiagramClusterId>,
  missingConfigCourseIds: string[]
) {
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i]
    const isDiagramOnly = Boolean(DIAGRAM_ONLY_NODES[step.idOrCode])
    if (!isDiagramOnly) {
      if (coursesById.has(step.idOrCode)) {
        orderedIds.push(step.idOrCode)
        courseClusterById.set(step.idOrCode, clusterId)
      } else {
        missingConfigCourseIds.push(step.idOrCode)
      }
    }

    if (i > 0 && step.connectorFromPrev) {
      const prev = steps[i - 1]
      const prevIsDiagramOnly = Boolean(DIAGRAM_ONLY_NODES[prev.idOrCode])
      drawnConnectors.push({
        id: `${clusterId}:${prev.idOrCode}->${step.idOrCode}`,
        clusterId,
        kind: step.connectorFromPrev === 'elbow' ? 'chain-elbow' : 'chain-straight',
        fromId: prev.idOrCode,
        toId: step.idOrCode,
        isDiagramOnlyEdge: prevIsDiagramOnly || isDiagramOnly,
      })
      if (!prevIsDiagramOnly && !isDiagramOnly) {
        drawnPairs.add(`${prev.idOrCode}->${step.idOrCode}`)
      }
    }
  }
}

function collectTreeConnectors(
  clusterId: DiagramClusterId,
  node: TreeBranchSpec,
  coursesById: Map<string, CourseRecord>,
  drawnConnectors: DrawnDiagramConnector[],
  drawnPairs: Set<string>,
  orderedIds: string[],
  courseClusterById: Map<string, DiagramClusterId>,
  missingConfigCourseIds: string[]
) {
  if (coursesById.has(node.code)) {
    orderedIds.push(node.code)
    courseClusterById.set(node.code, clusterId)
  } else {
    missingConfigCourseIds.push(node.code)
  }

  const children = node.children ?? []
  const kind: DiagramConnectorKind = node.childMode === 'stack' ? 'stack' : 'row'

  for (const child of children) {
    drawnConnectors.push({
      id: `${clusterId}:${node.code}->${child.code}`,
      clusterId,
      kind,
      fromId: node.code,
      toId: child.code,
    })
    drawnPairs.add(`${node.code}->${child.code}`)
    collectTreeConnectors(
      clusterId,
      child,
      coursesById,
      drawnConnectors,
      drawnPairs,
      orderedIds,
      courseClusterById,
      missingConfigCourseIds
    )
  }
}

/**
 * Builds the graph, category statistics, reading order, and drawn/undrawn prerequisite edge sets
 * from validated JSON courses paired with src/data/curriculumDiagram.ts.
 */
export function buildCurriculumDiagramModel(
  data: ValidatedCurriculum
): CurriculumDiagramModel {
  const coursesById = data.coursesById

  const prereqIdsMap = new Map<string, string[]>()
  const dependentIdsMap = new Map<string, string[]>()
  const directPrereqsById = new Map<string, CourseRecord[]>()
  const directDependentsById = new Map<string, CourseRecord[]>()

  for (const course of data.courses) {
    prereqIdsMap.set(course.id, [])
    dependentIdsMap.set(course.id, [])
    directPrereqsById.set(course.id, [])
    directDependentsById.set(course.id, [])
  }

  for (const course of data.courses) {
    for (const prereqId of course.prerequisites) {
      const prereqCourse = coursesById.get(prereqId)
      if (!prereqCourse) continue
      prereqIdsMap.get(course.id)!.push(prereqCourse.id)
      directPrereqsById.get(course.id)!.push(prereqCourse)
      dependentIdsMap.get(prereqCourse.id)!.push(course.id)
      directDependentsById.get(prereqCourse.id)!.push(course)
    }
  }

  const ancestorsById = new Map<string, Set<string>>()
  const descendantsById = new Map<string, Set<string>>()
  for (const course of data.courses) {
    ancestorsById.set(course.id, computeTransitiveClosure(course.id, prereqIdsMap))
    descendantsById.set(course.id, computeTransitiveClosure(course.id, dependentIdsMap))
  }

  const drawnConnectors: DrawnDiagramConnector[] = []
  const drawnEdgesByPairKey = new Set<string>()
  const orderedCourseIds: string[] = []
  const courseClusterById = new Map<string, DiagramClusterId>()
  const missingConfigCourseIds: string[] = []

  collectChainConnectors(
    'A1',
    DIAGRAM_CONFIG.A1,
    coursesById,
    drawnConnectors,
    drawnEdgesByPairKey,
    orderedCourseIds,
    courseClusterById,
    missingConfigCourseIds
  )
  collectChainConnectors(
    'A2',
    DIAGRAM_CONFIG.A2,
    coursesById,
    drawnConnectors,
    drawnEdgesByPairKey,
    orderedCourseIds,
    courseClusterById,
    missingConfigCourseIds
  )
  collectChainConnectors(
    'A3',
    DIAGRAM_CONFIG.A3,
    coursesById,
    drawnConnectors,
    drawnEdgesByPairKey,
    orderedCourseIds,
    courseClusterById,
    missingConfigCourseIds
  )

  for (const code of [
    ...DIAGRAM_CONFIG.A4.leftStackCodes,
    DIAGRAM_CONFIG.A4.rightCode,
  ]) {
    if (coursesById.has(code)) {
      orderedCourseIds.push(code)
      courseClusterById.set(code, 'A4')
    } else {
      missingConfigCourseIds.push(code)
    }
  }

  collectTreeConnectors(
    'B',
    DIAGRAM_CONFIG.B,
    coursesById,
    drawnConnectors,
    drawnEdgesByPairKey,
    orderedCourseIds,
    courseClusterById,
    missingConfigCourseIds
  )
  collectTreeConnectors(
    'C',
    DIAGRAM_CONFIG.C,
    coursesById,
    drawnConnectors,
    drawnEdgesByPairKey,
    orderedCourseIds,
    courseClusterById,
    missingConfigCourseIds
  )
  collectChainConnectors(
    'D',
    DIAGRAM_CONFIG.D,
    coursesById,
    drawnConnectors,
    drawnEdgesByPairKey,
    orderedCourseIds,
    courseClusterById,
    missingConfigCourseIds
  )

  for (const code of [
    ...DIAGRAM_CONFIG.E.column1Codes,
    ...DIAGRAM_CONFIG.E.column2Codes,
  ]) {
    if (coursesById.has(code)) {
      orderedCourseIds.push(code)
      courseClusterById.set(code, 'E')
    } else {
      missingConfigCourseIds.push(code)
    }
  }

  for (const code of [...DIAGRAM_CONFIG.F.row1, ...DIAGRAM_CONFIG.F.row2]) {
    if (DIAGRAM_ONLY_NODES[code]) continue
    if (coursesById.has(code)) {
      orderedCourseIds.push(code)
      courseClusterById.set(code, 'F')
    } else {
      missingConfigCourseIds.push(code)
    }
  }

  // Track any JSON prerequisites that are not represented by a drawn figure edge
  const extraJsonEdgesByCourseId = new Map<string, ExtraJsonEdge[]>()
  for (const course of data.courses) {
    for (const prereqId of course.prerequisites) {
      const pairKey = `${prereqId}->${course.id}`
      if (!drawnEdgesByPairKey.has(pairKey)) {
        const edge: ExtraJsonEdge = {
          id: `extra:${pairKey}`,
          fromId: prereqId,
          toId: course.id,
        }
        const forCourse = extraJsonEdgesByCourseId.get(course.id) ?? []
        forCourse.push(edge)
        extraJsonEdgesByCourseId.set(course.id, forCourse)

        const forPrereq = extraJsonEdgesByCourseId.get(prereqId) ?? []
        forPrereq.push(edge)
        extraJsonEdgesByCourseId.set(prereqId, forPrereq)
      }
    }
  }

  const placedSet = new Set(orderedCourseIds)
  const unplacedJsonCourseIds = data.courses
    .filter((c) => !placedSet.has(c.id))
    .map((c) => c.id)

  const categoryStats: Record<CourseCategory, CategorySummary> = {
    faculty: { count: 0, hours: 0 },
    university: { count: 0, hours: 0 },
    'program-mandatory': { count: 0, hours: 0 },
    'program-elective': { count: 0, hours: 0 },
  }

  for (const course of data.courses) {
    if (course.category && categoryStats[course.category]) {
      categoryStats[course.category].count += 1
      categoryStats[course.category].hours += course.creditHours
    }
  }

  return {
    directPrereqsById,
    directDependentsById,
    ancestorsById,
    descendantsById,
    drawnConnectors,
    drawnEdgesByPairKey,
    extraJsonEdgesByCourseId,
    orderedCourseIds,
    courseClusterById,
    categoryStats,
    unplacedJsonCourseIds,
    missingConfigCourseIds,
  }
}
