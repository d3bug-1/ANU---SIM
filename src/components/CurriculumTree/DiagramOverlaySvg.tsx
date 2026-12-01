import { memo } from 'react'
import type { DiagramClusterId } from '../../data/curriculumDiagram'

export interface ComputedConnectorPath {
  id: string
  clusterId: DiagramClusterId
  fromId: string
  toId: string
  d: string
  arrowPoints?: string
  state: 'default' | 'ancestor' | 'descendant' | 'dimmed'
  dashed: boolean
}

export interface ComputedDiagramSvgOverlay {
  width: number
  height: number
  paths: ComputedConnectorPath[]
}

interface DiagramOverlaySvgProps {
  overlay: ComputedDiagramSvgOverlay | null
  revealedClusters: Set<DiagramClusterId>
  clusterRevealDelays: Map<DiagramClusterId, number>
  firstViewportReady: boolean
  firstViewportClusters: Set<DiagramClusterId>
  reducedMotion: boolean
}

export function snapPx(value: number): number {
  return Math.round(value) + 0.5
}

export const DiagramOverlaySvg = memo(function DiagramOverlaySvg({
  overlay,
  revealedClusters,
  clusterRevealDelays,
  firstViewportReady,
  firstViewportClusters,
  reducedMotion,
}: DiagramOverlaySvgProps) {
  if (!overlay || overlay.width <= 0 || overlay.height <= 0) return null

  const byCluster = new Map<DiagramClusterId, ComputedConnectorPath[]>()
  for (const p of overlay.paths) {
    const arr = byCluster.get(p.clusterId)
    if (arr) arr.push(p)
    else byCluster.set(p.clusterId, [p])
  }

  return (
    <svg
      aria-hidden="true"
      width={overlay.width}
      height={overlay.height}
      viewBox={`0 0 ${overlay.width} ${overlay.height}`}
      className="pointer-events-none absolute inset-0 z-0 overflow-visible"
    >
      {Array.from(byCluster.entries()).map(([clusterId, paths]) => {
        const isFirstVp = firstViewportClusters.has(clusterId)
        const visible = reducedMotion || (isFirstVp ? firstViewportReady : revealedClusters.has(clusterId))
        const delayMs = !reducedMotion && isFirstVp && !firstViewportReady
          ? (clusterRevealDelays.get(clusterId) ?? 0)
          : 0

        return (
          <g
            key={clusterId}
            style={{
              opacity: visible ? 1 : 0,
              transition: reducedMotion ? 'none' : 'opacity 220ms ease-out',
              transitionDelay: `${delayMs}ms`,
            }}
          >
            {paths.map((item) => {
              let stroke = 'rgba(148, 163, 184, 0.42)'
              let strokeWidth = 1
              let opacity = 1

              if (item.state === 'ancestor') {
                stroke = '#5c94ff'
                strokeWidth = 1.6
              } else if (item.state === 'descendant') {
                stroke = '#8fb0d8'
                strokeWidth = 1.5
              } else if (item.state === 'dimmed') {
                stroke = 'rgba(148, 163, 184, 0.42)'
                opacity = 0.16
              }

              return (
                <g
                  key={item.id}
                  style={{
                    opacity,
                    transition: reducedMotion ? 'none' : 'opacity 150ms ease-out',
                  }}
                >
                  <path
                    d={item.d}
                    fill="none"
                    stroke={stroke}
                    strokeWidth={strokeWidth}
                    vectorEffect="non-scaling-stroke"
                    strokeDasharray={item.dashed ? '4 3' : undefined}
                    strokeLinecap="square"
                    strokeLinejoin="miter"
                  />
                  {item.arrowPoints && (
                    <polygon points={item.arrowPoints} fill={stroke} />
                  )}
                </g>
              )
            })}
          </g>
        )
      })}
    </svg>
  )
})
