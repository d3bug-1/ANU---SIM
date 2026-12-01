import { DIAGRAM_CONFIG, type DiagramClusterId } from '../data/curriculumDiagram'
import type {
  ComputedConnectorPath,
  ComputedDiagramSvgOverlay,
} from '../components/CurriculumTree/DiagramOverlaySvg'
import { snapPx } from '../components/CurriculumTree/DiagramOverlaySvg'
import type { CurriculumDiagramModel } from './curriculumDiagramModel'

export interface PositionedNodeBox {
  id: string
  x: number
  y: number
  width: number
  height: number
}

export interface ComputedDiagramLayout {
  canvasWidth: number
  canvasHeight: number
  nodes: Map<string, PositionedNodeBox>
  clusterBounds: Map<DiagramClusterId, { left: number; top: number; right: number; bottom: number }>
  legendRect: { x: number; y: number; width: number; height: number }
  svgOverlay: ComputedDiagramSvgOverlay
}

export const FAITHFUL_CANVAS_MIN_WIDTH = 1440

/**
 * Pure width derivation per node so first paint wraps titles at exact final column width
 * before height readback, eliminating post-layout height drift or double reflow.
 */
export function getDiagramSlotWidth(id: string, canvasWidth: number): number {
  const u = canvasWidth / 1480
  const sidePad = Math.max(4, Math.round(6 * u))
  const usableW = canvasWidth - sidePad * 2
  const colGap = Math.max(5, Math.round(7 * u))
  const colW = (usableW - colGap * 14) / 15
  const stackIndent = Math.max(6, Math.min(12, Math.round(colGap * 0.95)))
  const parentShift = Math.round(stackIndent * 0.4)
  const colX = (colIndex: number) => sidePad + colIndex * (colW + colGap)

  if (
    id === 'diagram-math-0' ||
    id === '4170101N' || id === '4170102N' || id === '4170201N' || id === '4170202N' ||
    id === '4170103N' || id === '4170104N' || id === '4170211N' ||
    id === '4170105N' || id === '4170106N' ||
    id === '4170107N' || id === '4170301N' || id === '4170302N'
  ) {
    return Math.round(Math.max(colW, Math.round(colW * 1.05)))
  }
  if (id === '4170108N') return Math.round(colW * 1.18)
  if (id === '4170203N' || id === '4170204N') return Math.round(colW * 1.12)
  if (id === '4170205N' || id === '4170206N') return Math.round(colW * 1.04)
  if (id === '4170409N' || id === '4170410N') return Math.round(colW * 1.15)
  if (id === '4170207N' || id === '4170304N' || id === '4170315N' || id === '4170210N') {
    const algRight = colX(3) + (stackIndent - parentShift) + colW
    const mmLeft = colX(9) - parentShift
    return Math.round(Math.min(Math.round(colW * 1.24), Math.floor((mmLeft - algRight - 56) / 3)))
  }
  if (
    id === '4170212N' || id === '4170313N' || id === '4170317N' ||
    id === '4170214N' || id === '4170318N'
  ) {
    return Math.round(colW)
  }
  if (
    id === 'HUM-4-SIMN' || id === 'HUM-3-SIMN' || id === 'diagram-human-rights' ||
    id === 'diagram-free-elective-1' || id === 'HUM-2-SIMN' || id === 'HUM-5-SIMN' ||
    id === 'HUM-6-SIMN' || id === 'diagram-free-elective-2'
  ) {
    const osRight = colX(2) + (stackIndent - parentShift) + colW
    const fLeft = osRight + Math.max(20, Math.round(28 * u))
    const fRight = colX(9) + colW + (stackIndent - parentShift)
    const fAvail = Math.max(colW * 4, fRight - fLeft)
    const fGap = Math.max(8, Math.round(11 * u))
    return Math.round(Math.min(Math.round(colW * 1.18), Math.floor((fAvail - fGap * 3) / 4)))
  }
  return Math.round(colW)
}

interface ComputeInput {
  canvasWidth: number
  measuredHeights: Map<string, number>
  legendSize: { width: number; height: number }
  model: CurriculumDiagramModel
  activeCourseId: string | null
  hasMeasured?: boolean
}

function getH(map: Map<string, number>, id: string, fallback: number): number {
  return Math.max(44, map.get(id) ?? fallback)
}

function addBounds(
  bounds: Map<DiagramClusterId, { left: number; top: number; right: number; bottom: number }>,
  clusterId: DiagramClusterId,
  box: { x: number; y: number; width: number; height: number }
) {
  const prev = bounds.get(clusterId)
  if (!prev) {
    bounds.set(clusterId, {
      left: box.x,
      top: box.y,
      right: box.x + box.width,
      bottom: box.y + box.height,
    })
  } else {
    prev.left = Math.min(prev.left, box.x)
    prev.top = Math.min(prev.top, box.y)
    prev.right = Math.max(prev.right, box.x + box.width)
    prev.bottom = Math.max(prev.bottom, box.y + box.height)
  }
}

/**
 * Pure deterministic tidy-tree + official-cluster layout calculator.
 * Consumes actual measured DOM card heights so zero titles wrap into neighbors,
 * equal tree depths stay horizontally aligned, and all SVG connectors sit strictly
 * in clear orthogonal gutters between cards.
 */
export function computeFaithfulDiagramLayout({
  canvasWidth,
  measuredHeights,
  legendSize,
  model,
  activeCourseId,
}: ComputeInput): ComputedDiagramLayout {
  const nodes = new Map<string, PositionedNodeBox>()
  const clusterBounds = new Map<
    DiagramClusterId,
    { left: number; top: number; right: number; bottom: number }
  >()

  const u = canvasWidth / 1480
  const sidePad = Math.max(4, Math.round(6 * u))
  const usableW = canvasWidth - sidePad * 2

  // 15 leaf columns across Cluster B cleanly fit longest words while preserving official proportions
  const colGap = Math.max(5, Math.round(7 * u))
  const colW = (usableW - colGap * 14) / 15
  const stackIndent = Math.max(6, Math.min(12, Math.round(colGap * 0.95)))
  const parentShift = Math.round(stackIndent * 0.4)
  const colX = (colIndex: number) => sidePad + colIndex * (colW + colGap)
  const colCenter = (colIndex: number) => colX(colIndex) + colW * 0.5

  const defaultH = Math.max(48, Math.round(52 * u))
  const chainGap = Math.max(10, Math.round(13 * u))
  const rowBusGap = Math.max(18, Math.round(24 * u))
  const stackRowGap = Math.max(9, Math.round(12 * u))
  const clusterGap = Math.max(18, Math.round(22 * u))

  const placeNode = (
    clusterId: DiagramClusterId,
    id: string,
    x: number,
    y: number,
    width: number,
    height: number
  ): PositionedNodeBox => {
    const box: PositionedNodeBox = {
      id,
      x: Math.round(x),
      y: Math.round(y),
      width: Math.round(width),
      height: Math.round(height),
    }
    nodes.set(id, box)
    addBounds(clusterBounds, clusterId, box)
    return box
  }

  // =========================================================================
  // CLUSTER A (Top-Left Band: A1, A2, A3, A4)
  // =========================================================================
  const topY = Math.round(16 * u)
  const aColW = Math.max(colW, Math.round(colW * 1.05))
  const aGap = Math.max(14, Math.round(16 * u))

  // A1: Math 0 -> I -> II -> III -> IV (indented elbow)
  let a1Y = topY
  const a1X = sidePad + Math.round(6 * u)
  DIAGRAM_CONFIG.A1.forEach((step, idx) => {
    const h = getH(measuredHeights, step.idOrCode, defaultH)
    const indentX = step.connectorFromPrev === 'elbow' ? Math.round(18 * u) : 0
    placeNode('A1', step.idOrCode, a1X + indentX, a1Y, aColW, h)
    a1Y +=
      h +
      (idx === DIAGRAM_CONFIG.A1.length - 1
        ? 0
        : step.connectorFromPrev === 'elbow'
          ? stackRowGap
          : chainGap)
  })

  // Shared horizontal baseline for Math. II / Math for CS / Physics I / Intro Probability / Numerical Computation
  const math2Top = nodes.get('4170102N')?.y ?? topY + (defaultH + chainGap) * 2
  const a2Item1H = getH(measuredHeights, DIAGRAM_CONFIG.A2[0].idOrCode, defaultH)
  const a2X = a1X + aColW + Math.round(24 * u)
  const a2Top = Math.max(topY + Math.round((defaultH + chainGap) * 0.85), math2Top - a2Item1H - chainGap)
  let a2Y = a2Top
  DIAGRAM_CONFIG.A2.forEach((step, idx) => {
    const h = getH(measuredHeights, step.idOrCode, defaultH)
    const indentX = step.connectorFromPrev === 'elbow' ? Math.round(16 * u) : 0
    placeNode('A2', step.idOrCode, a2X + indentX, a2Y, aColW, h)
    a2Y += h + (idx === DIAGRAM_CONFIG.A2.length - 1 ? 0 : chainGap)
  })

  // A3: Physics (1) -> Physics (II) aligned cleanly on the A2 middle baseline
  const a3X = a2X + aColW + Math.round(24 * u)
  const midABaselineY = nodes.get('4170104N')?.y ?? math2Top
  const p1H = getH(measuredHeights, DIAGRAM_CONFIG.A3[0].idOrCode, defaultH)
  const p2H = getH(measuredHeights, DIAGRAM_CONFIG.A3[1].idOrCode, defaultH)
  placeNode('A3', DIAGRAM_CONFIG.A3[0].idOrCode, a3X, midABaselineY, aColW, p1H)
  placeNode('A3', DIAGRAM_CONFIG.A3[1].idOrCode, a3X, midABaselineY + p1H + chainGap, aColW, p2H)

  // A4: Intro Probability + Linear Algebra stacked vertically (unconnected); Numerical Computation right
  const a4Col1X = a3X + aColW + aGap
  const a4Col2X = a4Col1X + aColW + aGap
  const probH = getH(measuredHeights, DIAGRAM_CONFIG.A4.leftStackCodes[0], defaultH)
  const linH = getH(measuredHeights, DIAGRAM_CONFIG.A4.leftStackCodes[1], defaultH)
  const numH = getH(measuredHeights, DIAGRAM_CONFIG.A4.rightCode, defaultH)
  const a4Row1H = Math.max(probH, numH)
  placeNode('A4', DIAGRAM_CONFIG.A4.leftStackCodes[0], a4Col1X, midABaselineY, aColW, a4Row1H)
  placeNode('A4', DIAGRAM_CONFIG.A4.leftStackCodes[1], a4Col1X, midABaselineY + a4Row1H + chainGap, aColW, linH)
  placeNode('A4', DIAGRAM_CONFIG.A4.rightCode, a4Col2X, midABaselineY, aColW, a4Row1H)

  const clusterAMaxBottom = Math.max(
    clusterBounds.get('A1')?.bottom ?? 0,
    clusterBounds.get('A2')?.bottom ?? 0,
    clusterBounds.get('A3')?.bottom ?? 0,
    clusterBounds.get('A4')?.bottom ?? 0
  )

  // =========================================================================
  // CLUSTER B (Main Tidy Tree: Computer Programming -> OOP & CDS -> Leaves)
  // =========================================================================
  const c0X = colCenter(0) // Computer Animation
  const c1X = colCenter(1) // AI for Game / Game Design
  const c2X = colCenter(2) // OS stack
  const c8X = colCenter(8) // E-Business Technology
  const c12X = colCenter(12) // Web Programming
  const c13X = colCenter(13) // Database / Large-Scale DB
  const c14X = colCenter(14) // HCI / Cyber Crime

  const gameProgCenter = (c0X + c1X) * 0.5
  const dataStructCenter = (c2X + c8X) * 0.5
  const oopCenter = (gameProgCenter + c12X) * 0.5
  const cdsCenter = (c13X + c14X) * 0.5
  const cpCenter = (oopCenter + cdsCenter) * 0.5

  const parentBoxW = Math.round(colW * 1.12)
  const rootBoxW = Math.round(colW * 1.18)

  // Depth B0 (Computer Programming) aligns vertically with the bottom of Physics I / Math III row just like the official figure
  const cpH = getH(measuredHeights, '4170108N', defaultH)
  const b0Y = Math.max(midABaselineY + p1H - Math.round(16 * u), topY + Math.round(180 * u))
  placeNode('B', '4170108N', cpCenter - rootBoxW * 0.5, b0Y, rootBoxW, cpH)

  // Depth B1 (OOP, Computational Tools for Data Science) — aligned equal depth AND strictly below Cluster A
  const oopH = getH(measuredHeights, '4170203N', defaultH)
  const cdsH = getH(measuredHeights, '4170204N', defaultH)
  const b1H = Math.max(oopH, cdsH)
  const b1Y = Math.max(b0Y + cpH + rowBusGap, clusterAMaxBottom + Math.round(18 * u))
  placeNode('B', '4170203N', oopCenter - parentBoxW * 0.5, b1Y, parentBoxW, b1H)
  placeNode('B', '4170204N', cdsCenter - parentBoxW * 0.5, b1Y, parentBoxW, b1H)

  // Depth B2 (8 synchronized nodes: Game Prog, Data Structures, Multimedia, UI Design, Intelligent Sys, Web Prog, Database, HCI)
  const b2Configs: Array<{ id: string; x: number; w: number }> = [
    { id: '4170205N', x: gameProgCenter - colW * 0.52, w: Math.round(colW * 1.04) },
    { id: '4170206N', x: dataStructCenter - colW * 0.52, w: Math.round(colW * 1.04) },
    { id: '4170208N', x: colX(9) - parentShift, w: colW },
    { id: '4170309N', x: colX(10), w: colW },
    { id: '4170312N', x: colX(11), w: colW },
    { id: '4170403N', x: colX(12), w: colW },
    { id: '4170305N', x: colX(13) - parentShift, w: colW },
    { id: '4170308N', x: colX(14) - parentShift, w: colW },
  ]
  const b2H = Math.max(...b2Configs.map((cfg) => getH(measuredHeights, cfg.id, defaultH)))
  const b2Y = b1Y + b1H + rowBusGap
  for (const cfg of b2Configs) {
    placeNode('B', cfg.id, cfg.x, b2Y, cfg.w, b2H)
  }

  // Depth B3 (9 OOP grandchildren row + 2 CDS stack/elbow children: Large-Scale DB & Cyber Crime)
  const b3Configs: Array<{ id: string; x: number; w: number }> = [
    { id: '4170213N', x: colX(0), w: colW },
    { id: '4170306N', x: colX(1) - parentShift, w: colW },
    { id: '4170303N', x: colX(2) - parentShift, w: colW },
    { id: '4170307N', x: colX(3) - parentShift, w: colW },
    { id: '4170319N', x: colX(4), w: colW },
    { id: '4170320N', x: colX(5), w: colW },
    { id: '4170406N', x: colX(6), w: colW },
    { id: '4170408N', x: colX(7), w: colW },
    { id: '4170411N', x: colX(8), w: colW },
    { id: '4170412N', x: colX(13) + (stackIndent - parentShift), w: colW },
    { id: '4170414N', x: colX(14) + (stackIndent - parentShift), w: colW },
  ]
  const b3H = Math.max(...b3Configs.map((cfg) => getH(measuredHeights, cfg.id, defaultH)))
  const b3Y = b2Y + b2H + rowBusGap
  for (const cfg of b3Configs) {
    placeNode('B', cfg.id, cfg.x, b3Y, cfg.w, b3H)
  }

  // Synchronized Stack Levels S1..S4 across Game Design, OS stack, Algorithms stack & Multimedia stack
  const childShiftX = (colIdx: number) => colX(colIdx) + (stackIndent - parentShift)
  const s1Ids = ['4170402N', '4170316N', '4170310N', '4170311N'] as const
  const s1H = Math.max(...s1Ids.map((id) => getH(measuredHeights, id, defaultH)))
  const s1Y = b3Y + b3H + stackRowGap + Math.round(4 * u)
  placeNode('B', '4170402N', childShiftX(1), s1Y, colW, s1H)
  placeNode('B', '4170316N', childShiftX(2), s1Y, colW, s1H)
  placeNode('B', '4170310N', childShiftX(3), s1Y, colW, s1H)
  placeNode('B', '4170311N', childShiftX(9), s1Y, colW, s1H)

  const s2Ids = ['4170321N', '4170413N', '4170401N'] as const
  const s2H = Math.max(...s2Ids.map((id) => getH(measuredHeights, id, defaultH)))
  const s2Y = s1Y + s1H + stackRowGap
  placeNode('B', '4170321N', childShiftX(2), s2Y, colW, s2H)
  placeNode('B', '4170413N', childShiftX(3), s2Y, colW, s2H)
  placeNode('B', '4170401N', childShiftX(9), s2Y, colW, s2H)

  const s3Ids = ['4170404N', '4170405N'] as const
  const s3H = Math.max(...s3Ids.map((id) => getH(measuredHeights, id, defaultH)))
  const s3Y = s2Y + s2H + stackRowGap
  placeNode('B', '4170404N', childShiftX(2), s3Y, colW, s3H)
  placeNode('B', '4170405N', childShiftX(9), s3Y, colW, s3H)

  const s4H = getH(measuredHeights, '4170407N', defaultH)
  const s4Y = s3Y + s3H + stackRowGap
  placeNode('B', '4170407N', childShiftX(2), s4Y, colW, s4H)

  // =========================================================================
  // CLUSTER D (Projects: Cols 10..11 below UI Design & Intelligent Systems)
  // =========================================================================
  const projBoxW = Math.round(colW * 1.15)
  const projX = (colX(10) + colX(11) + colW - projBoxW) * 0.5
  const proj1H = getH(measuredHeights, '4170409N', defaultH)
  const proj2H = getH(measuredHeights, '4170410N', defaultH)
  const proj1Y = Math.max(b2Y + b2H + Math.round(36 * u), b3Y + Math.round(b3H * 0.45))
  const proj2Y = proj1Y + proj1H + chainGap
  placeNode('D', '4170409N', projX, proj1Y, projBoxW, proj1H)
  placeNode('D', '4170410N', projX, proj2Y, projBoxW, proj2H)

  // =========================================================================
  // CLUSTER C (Software Engineering tree: Cols 4..8 centered between Alg stack & MM stack)
  // =========================================================================
  const algRightEdge = childShiftX(3) + colW
  const mmLeftEdge = colX(9) - parentShift
  const alcMid = (algRightEdge + mmLeftEdge) * 0.5
  const cNodeW = Math.min(Math.round(colW * 1.24), Math.floor((mmLeftEdge - algRightEdge - 56) / 3))
  const cChildGap = Math.max(12, Math.round(16 * u))
  const cSpanW = cNodeW * 3 + cChildGap * 2
  const cStartX = alcMid - cSpanW * 0.5
  const cRootH = getH(measuredHeights, '4170207N', defaultH)
  const cRootY = b3Y + b3H + Math.round(24 * u)
  placeNode('C', '4170207N', alcMid - cNodeW * 0.5, cRootY, cNodeW, cRootH)

  const cChildren = DIAGRAM_CONFIG.C.children ?? []
  const cChildH = Math.max(...cChildren.map((ch) => getH(measuredHeights, ch.code, defaultH)))
  const cChildY = cRootY + cRootH + rowBusGap
  cChildren.forEach((ch, idx) => {
    placeNode('C', ch.code, cStartX + idx * (cNodeW + cChildGap), cChildY, cNodeW, cChildH)
  })

  // =========================================================================
  // CLUSTER E (Program Electives No Prereqs: bottom-left below Game Prog cols 0..1)
  // =========================================================================
  const eStartY = Math.max(
    s1Y + s1H + Math.round(24 * u),
    (nodes.get('4170213N')?.y ?? b3Y) + b3H + Math.round(28 * u)
  )
  const eColW = Math.round(colW)
  const eX1 = sidePad + Math.round(4 * u)
  const eX2 = eX1 + eColW + Math.max(10, Math.round(12 * u))
  const eRowGap = Math.max(10, Math.round(13 * u))

  const e0H = getH(measuredHeights, DIAGRAM_CONFIG.E.column1Codes[0], defaultH)
  const e1H = Math.max(
    getH(measuredHeights, DIAGRAM_CONFIG.E.column1Codes[1], defaultH),
    getH(measuredHeights, DIAGRAM_CONFIG.E.column2Codes[0], defaultH)
  )
  const e2H = Math.max(
    getH(measuredHeights, DIAGRAM_CONFIG.E.column1Codes[2], defaultH),
    getH(measuredHeights, DIAGRAM_CONFIG.E.column2Codes[1], defaultH)
  )

  placeNode('E', DIAGRAM_CONFIG.E.column1Codes[0], eX1, eStartY, eColW, e0H)
  placeNode('E', DIAGRAM_CONFIG.E.column1Codes[1], eX1, eStartY + e0H + eRowGap, eColW, e1H)
  placeNode('E', DIAGRAM_CONFIG.E.column1Codes[2], eX1, eStartY + e0H + eRowGap + e1H + eRowGap, eColW, e2H)
  placeNode('E', DIAGRAM_CONFIG.E.column2Codes[0], eX2, eStartY + e0H + eRowGap, eColW, e1H)
  placeNode('E', DIAGRAM_CONFIG.E.column2Codes[1], eX2, eStartY + e0H + eRowGap + e1H + eRowGap, eColW, e2H)

  // =========================================================================
  // CLUSTER F (University Requirements + Free Electives 4x2 grid below Cluster C)
  // =========================================================================
  const osRightEdge = childShiftX(2) + colW
  const fLeftBound = osRightEdge + Math.max(20, Math.round(28 * u))
  const fRightBound = colX(9) + colW + (stackIndent - parentShift)
  const fAvailW = Math.max(colW * 4, fRightBound - fLeftBound)
  const fGap = Math.max(8, Math.round(11 * u))
  const fBoxW = Math.min(Math.round(colW * 1.18), Math.floor((fAvailW - fGap * 3) / 4))
  const fGridTotalW = fBoxW * 4 + fGap * 3
  const fStartX = (fLeftBound + fRightBound - fGridTotalW) * 0.5

  const mmBottom = s3Y + s3H
  const cBottom = cChildY + cChildH
  // Place Cluster F strictly below Cluster C and safely clear of Multimedia Systems bottom
  const fRow1Y = Math.max(cBottom + clusterGap, mmBottom + Math.round(16 * u))
  const fRow1H = Math.max(
    ...DIAGRAM_CONFIG.F.row1.map((id) => getH(measuredHeights, id, defaultH))
  )
  const fRow2H = Math.max(
    ...DIAGRAM_CONFIG.F.row2.map((id) => getH(measuredHeights, id, defaultH))
  )
  const fRow2Y = fRow1Y + fRow1H + Math.max(10, Math.round(13 * u))

  DIAGRAM_CONFIG.F.row1.forEach((id, idx) => {
    placeNode('F', id, fStartX + idx * (fBoxW + fGap), fRow1Y, fBoxW, fRow1H)
  })
  DIAGRAM_CONFIG.F.row2.forEach((id, idx) => {
    placeNode('F', id, fStartX + idx * (fBoxW + fGap), fRow2Y, fBoxW, fRow2H)
  })

  // =========================================================================
  // LEGEND (Bottom-right, cleanly below D and CDS leaves and right of F)
  // =========================================================================
  const legendMinLeft = fStartX + fGridTotalW + Math.max(20, Math.round(28 * u))
  const legendMaxW = Math.max(240, canvasWidth - sidePad - legendMinLeft)
  const legendW = Math.min(legendMaxW, Math.max(270, Math.round(canvasWidth * 0.24)))
  const legendH = Math.max(150, Math.round(legendSize.height || 176 * u))
  const legendX = canvasWidth - sidePad - legendW
  const cdsLeafBottom = Math.max(
    (nodes.get('4170412N')?.y ?? b3Y) + (nodes.get('4170412N')?.height ?? b3H),
    (nodes.get('4170414N')?.y ?? b3Y) + (nodes.get('4170414N')?.height ?? b3H)
  )
  const legendY = Math.max(
    proj2Y + proj2H + Math.round(20 * u),
    cdsLeafBottom + Math.round(24 * u)
  )
  clusterBounds.set('legend', {
    left: legendX,
    top: legendY,
    right: legendX + legendW,
    bottom: legendY + legendH,
  })

  const maxBottom = Math.max(
    ...Array.from(nodes.values()).map((n) => n.y + n.height),
    legendY + legendH
  )
  const canvasHeight = Math.round(maxBottom + Math.round(20 * u))

  // =========================================================================
  // SVG CONNECTOR PATHS (batched pure geometry from computed node boxes)
  // =========================================================================
  const activeAncestors = activeCourseId
    ? model.ancestorsById.get(activeCourseId) ?? new Set<string>()
    : new Set<string>()
  const activeDescendants = activeCourseId
    ? model.descendantsById.get(activeCourseId) ?? new Set<string>()
    : new Set<string>()
  const ancestorSetWithActive = activeCourseId
    ? new Set<string>([activeCourseId, ...activeAncestors])
    : null
  const descendantSetWithActive = activeCourseId
    ? new Set<string>([activeCourseId, ...activeDescendants])
    : null

  const rowChildrenByParent = new Map<string, PositionedNodeBox[]>()
  for (const edge of model.drawnConnectors) {
    if (edge.kind === 'row') {
      const child = nodes.get(edge.toId)
      if (!child) continue
      const arr = rowChildrenByParent.get(edge.fromId)
      if (arr) arr.push(child)
      else rowChildrenByParent.set(edge.fromId, [child])
    }
  }

  const paths: ComputedConnectorPath[] = []

  const resolveEdgeState = (
    edgeIdFrom: string,
    edgeIdTo: string,
    isDiagramOnly?: boolean
  ): ComputedConnectorPath['state'] => {
    if (!activeCourseId) return 'default'
    if (isDiagramOnly) return 'dimmed'
    if (
      ancestorSetWithActive?.has(edgeIdFrom) &&
      ancestorSetWithActive?.has(edgeIdTo)
    ) {
      return 'ancestor'
    }
    if (
      descendantSetWithActive?.has(edgeIdFrom) &&
      descendantSetWithActive?.has(edgeIdTo)
    ) {
      return 'descendant'
    }
    return 'dimmed'
  }

  for (const edge of model.drawnConnectors) {
    const fromBox = nodes.get(edge.fromId)
    const toBox = nodes.get(edge.toId)
    if (!fromBox || !toBox) continue

    const state = resolveEdgeState(edge.fromId, edge.toId, edge.isDiagramOnlyEdge)

    if (edge.kind === 'chain-straight') {
      const x = snapPx(fromBox.x + fromBox.width * 0.5)
      const y1 = fromBox.y + fromBox.height
      const y2 = toBox.y - 1
      const tipY = y2
      const arrowPts = `${(x - 3).toFixed(1)},${(tipY - 4.5).toFixed(1)} ${(x + 3).toFixed(1)},${(tipY - 4.5).toFixed(1)} ${x.toFixed(1)},${tipY.toFixed(1)}`
      paths.push({
        id: edge.id,
        clusterId: edge.clusterId,
        fromId: edge.fromId,
        toId: edge.toId,
        d: `M ${x} ${y1.toFixed(1)} L ${x} ${(tipY - 4).toFixed(1)}`,
        arrowPoints: arrowPts,
        state,
        dashed: Boolean(edge.isDiagramOnlyEdge),
      })
    } else if (edge.kind === 'chain-elbow' || edge.kind === 'stack') {
      // Spine drops cleanly from bottom of parent left-badge region (strictly left of indented child box)
      const spineX = snapPx(Math.min(toBox.x - Math.max(6, stackIndent * 0.65), fromBox.x + 8))
      const startY = fromBox.y + fromBox.height
      const endY = snapPx(toBox.y + toBox.height * 0.5)
      const endX = toBox.x - 1
      const d = `M ${spineX} ${startY.toFixed(1)} L ${spineX} ${endY} L ${endX.toFixed(1)} ${endY}`
      paths.push({
        id: edge.id,
        clusterId: edge.clusterId,
        fromId: edge.fromId,
        toId: edge.toId,
        d,
        state,
        dashed: Boolean(edge.isDiagramOnlyEdge),
      })
    } else if (edge.kind === 'row') {
      const siblings = rowChildrenByParent.get(edge.fromId) ?? [toBox]
      const minChildTop = Math.min(...siblings.map((b) => b.y))
      const px = snapPx(fromBox.x + fromBox.width * 0.5)
      const py = fromBox.y + fromBox.height
      const busY = snapPx((py + minChildTop) * 0.5)
      const cx = snapPx(toBox.x + toBox.width * 0.5)
      const cy = toBox.y - 1
      const d = `M ${px} ${py.toFixed(1)} L ${px} ${busY} L ${cx} ${busY} L ${cx} ${cy.toFixed(1)}`
      paths.push({
        id: edge.id,
        clusterId: edge.clusterId,
        fromId: edge.fromId,
        toId: edge.toId,
        d,
        state,
        dashed: false,
      })
    }
  }

  // Extra JSON-only prerequisites not present on the figure: shown ONLY as dashed edges while selected
  if (activeCourseId) {
    const extras = model.extraJsonEdgesByCourseId.get(activeCourseId) ?? []
    for (const extra of extras) {
      const fromBox = nodes.get(extra.fromId)
      const toBox = nodes.get(extra.toId)
      if (!fromBox || !toBox) continue
      const x1 = snapPx(fromBox.x + fromBox.width * 0.5)
      const y1 = snapPx(fromBox.y + fromBox.height)
      const x2 = snapPx(toBox.x + toBox.width * 0.5)
      const y2 = snapPx(toBox.y)
      const midY = snapPx((y1 + y2) * 0.5)
      const state = extra.toId === activeCourseId ? 'ancestor' : 'descendant'
      paths.push({
        id: extra.id,
        clusterId: model.courseClusterById.get(extra.toId) ?? 'B',
        fromId: extra.fromId,
        toId: extra.toId,
        d: `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`,
        state,
        dashed: true,
      })
    }
  }

  // Sort SVG paths so dimmed lines render underneath highlighted ancestor/descendant lines
  paths.sort((a, b) => {
    const rank = (s: ComputedConnectorPath['state']) =>
      s === 'dimmed' ? 0 : s === 'default' ? 1 : s === 'descendant' ? 2 : 3
    return rank(a.state) - rank(b.state)
  })

  return {
    canvasWidth,
    canvasHeight,
    nodes,
    clusterBounds,
    legendRect: { x: Math.round(legendX), y: Math.round(legendY), width: legendW, height: legendH },
    svgOverlay: {
      width: canvasWidth,
      height: canvasHeight,
      paths,
    },
  }
}
