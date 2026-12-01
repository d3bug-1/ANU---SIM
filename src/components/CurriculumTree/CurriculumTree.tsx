import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type RefObject,
} from 'react'
import {
  CATEGORY_VISUAL_STYLES,
  CLUSTER_REVEAL_ORDER,
  DIAGRAM_CONFIG,
  DIAGRAM_LEGEND,
  DIAGRAM_ONLY_NODES,
  type DiagramClusterId,
  type TreeBranchSpec,
} from '../../data/curriculumDiagram'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import type { ExperiencePhase, ValidatedCurriculum } from '../../types/curriculum'
import { buildCurriculumDiagramModel } from '../../utils/curriculumDiagramModel'
import {
  computeFaithfulDiagramLayout,
  FAITHFUL_CANVAS_MIN_WIDTH,
  getDiagramSlotWidth,
  type ComputedDiagramLayout,
} from '../../utils/diagramLayoutEngine'
import { SelectionBar } from '../CourseDetails/SelectionBar'
import {
  CourseNode,
  DiagramOnlyNodeCard,
  type NodeRelation,
} from '../CourseNode/CourseNode'
import { DiagramOverlaySvg } from './DiagramOverlaySvg'

interface CurriculumTreeProps {
  curriculum: ValidatedCurriculum
  phase: ExperiencePhase
  onCollapse: () => void
  containerRef?: RefObject<HTMLElement | null>
  scrollRootRef?: RefObject<HTMLDivElement | null>
}

const OUTLINE_TWO_COL_MIN_WIDTH = 700

export function CurriculumTree({
  curriculum,
  phase,
  onCollapse,
  containerRef,
  scrollRootRef,
}: CurriculumTreeProps) {
  const reducedMotion = usePrefersReducedMotion()
  const model = useMemo(() => buildCurriculumDiagramModel(curriculum), [curriculum])

  const shellRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLDivElement>(null)
  const legendRef = useRef<HTMLElement>(null)
  const clusterRefs = useRef<Map<DiagramClusterId, HTMLElement>>(new Map())
  const nodeSlotRefs = useRef<Map<string, HTMLDivElement>>(new Map())
  const nodeButtonRefs = useRef<Map<string, HTMLButtonElement>>(new Map())

  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null)
  const [hoveredCourseId, setHoveredCourseId] = useState<string | null>(null)
  const [focusedCourseId, setFocusedCourseId] = useState<string | null>(
    () => model.orderedCourseIds[0] ?? null
  )

  const [shellWidth, setShellWidth] = useState<number>(() => {
    if (typeof window === 'undefined') return 1440
    return Math.min(1900, Math.max(288, window.innerWidth - 64))
  })

  const isFaithfulCanvas = shellWidth >= FAITHFUL_CANVAS_MIN_WIDTH
  const isOutlineTwoCol = !isFaithfulCanvas && shellWidth >= OUTLINE_TWO_COL_MIN_WIDTH

  // Cluster-ordered opacity reveal (first-viewport clusters animate inside opening choreo; below-fold on entry)
  const [firstViewportReady, setFirstViewportReady] = useState(reducedMotion)
  const [firstViewportClusters, setFirstViewportClusters] = useState<Set<DiagramClusterId>>(() =>
    reducedMotion ? new Set(CLUSTER_REVEAL_ORDER) : new Set(['A1', 'A2', 'A3', 'A4', 'B'])
  )
  const [clusterRevealDelays, setClusterRevealDelays] = useState<Map<DiagramClusterId, number>>(
    () => new Map()
  )
  const [revealedClusters, setRevealedClusters] = useState<Set<DiagramClusterId>>(() =>
    reducedMotion ? new Set(CLUSTER_REVEAL_ORDER) : new Set()
  )
  const revealedClustersRef = useRef(revealedClusters)
  revealedClustersRef.current = revealedClusters

  const [computedLayout, setComputedLayout] = useState<ComputedDiagramLayout | null>(null)

  const isInteractive = phase === 'curriculum'
  const activeCourseId = isInteractive ? (hoveredCourseId ?? selectedCourseId) : null

  const activeAncestors = useMemo(
    () =>
      activeCourseId
        ? model.ancestorsById.get(activeCourseId) ?? new Set<string>()
        : new Set<string>(),
    [activeCourseId, model]
  )
  const activeDescendants = useMemo(
    () =>
      activeCourseId
        ? model.descendantsById.get(activeCourseId) ?? new Set<string>()
        : new Set<string>(),
    [activeCourseId, model]
  )

  const selectedCourse = selectedCourseId
    ? curriculum.coursesById.get(selectedCourseId) ?? null
    : null
  const selectedPrerequisites = selectedCourse
    ? model.directPrereqsById.get(selectedCourse.id) ?? []
    : []
  const selectedDependents = selectedCourse
    ? model.directDependentsById.get(selectedCourse.id) ?? []
    : []

  const registerClusterRef = useCallback(
    (clusterId: DiagramClusterId, el: HTMLElement | null) => {
      if (el) clusterRefs.current.set(clusterId, el)
      else clusterRefs.current.delete(clusterId)
    },
    []
  )

  const registerNodeSlotRef = useCallback((id: string, el: HTMLDivElement | null) => {
    if (el) nodeSlotRefs.current.set(id, el)
    else nodeSlotRefs.current.delete(id)
  }, [])

  const registerButtonRef = useCallback((courseId: string, el: HTMLButtonElement | null) => {
    if (el) nodeButtonRefs.current.set(courseId, el)
    else nodeButtonRefs.current.delete(courseId)
  }, [])

  // Track container shell width smoothly via ResizeObserver
  useLayoutEffect(() => {
    const syncWidth = () => {
      const w = shellRef.current?.clientWidth ?? 0
      if (w > 0) {
        setShellWidth((prev) => (Math.abs(prev - w) < 1 ? prev : w))
      }
    }
    syncWidth()

    let ro: ResizeObserver | undefined
    if (typeof ResizeObserver !== 'undefined' && shellRef.current) {
      ro = new ResizeObserver(syncWidth)
      ro.observe(shellRef.current)
    }
    window.addEventListener('resize', syncWidth, { passive: true })
    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', syncWidth)
    }
  }, [])

  // Compute faithful canvas coordinates & SVG orthogonal overlay from batched DOM box heights
  const recomputeDiagramLayout = useCallback(() => {
    if (!isFaithfulCanvas || !shellRef.current) return
    const width = shellRef.current.clientWidth
    if (width <= 0) return

    // 1. Batched reads of real intrinsic content heights (unaffected by equal-row height normalization)
    const measuredHeights = new Map<string, number>()
    for (const [id, slotEl] of nodeSlotRefs.current.entries()) {
      const bodyEl = slotEl.querySelector('[data-body-el="true"]')
      const r = bodyEl ? bodyEl.getBoundingClientRect() : slotEl.getBoundingClientRect()
      if (r.height > 0) measuredHeights.set(id, Math.ceil(r.height) + 2)
    }

    const legendEl = legendRef.current
    const legendBox = legendEl?.getBoundingClientRect()
    const legendSize = {
      width: legendBox && legendBox.width > 0 ? Math.ceil(legendBox.width) : Math.round(width * 0.24),
      height: legendBox && legendBox.height > 0 ? Math.ceil(legendBox.height) : 172,
    }

    // 2. Pure geometric computation
    const nextLayout = computeFaithfulDiagramLayout({
      canvasWidth: width,
      measuredHeights,
      legendSize,
      model,
      activeCourseId,
    })

    // 3. Commit layout state cleanly
    setComputedLayout(nextLayout)
  }, [activeCourseId, isFaithfulCanvas, model])

  useLayoutEffect(() => {
    if (!isFaithfulCanvas) {
      setComputedLayout(null)
      return
    }

    let rafId = window.requestAnimationFrame(recomputeDiagramLayout)
    const schedule = () => {
      window.cancelAnimationFrame(rafId)
      rafId = window.requestAnimationFrame(recomputeDiagramLayout)
    }

    let ro: ResizeObserver | undefined
    if (typeof ResizeObserver !== 'undefined' && canvasRef.current) {
      ro = new ResizeObserver(schedule)
      ro.observe(canvasRef.current)
    }
    window.addEventListener('resize', schedule, { passive: true })

    let unmounted = false
    if (typeof document !== 'undefined' && document.fonts?.ready) {
      void document.fonts.ready.then(() => {
        if (!unmounted) schedule()
      })
    }

    return () => {
      unmounted = true
      window.cancelAnimationFrame(rafId)
      ro?.disconnect()
      window.removeEventListener('resize', schedule)
    }
  }, [isFaithfulCanvas, recomputeDiagramLayout, shellWidth])

  // Resolve an element with actual bounding geometry for cluster reveal detection (handles display:contents)
  const getClusterProbeElement = useCallback(
    (cid: DiagramClusterId): Element | null => {
      if (cid === 'legend') return legendRef.current
      const clusterEl = clusterRefs.current.get(cid)
      if (!clusterEl) return null
      if (!isFaithfulCanvas) return clusterEl
      return clusterEl.querySelector('[data-diagram-node-id]')
    },
    [isFaithfulCanvas]
  )

  // Opening opacity-only reveal: cluster-by-cluster in reading order, ~220ms fade, ~50ms stagger, <1s total
  useEffect(() => {
    if (reducedMotion) {
      setFirstViewportClusters(new Set(CLUSTER_REVEAL_ORDER))
      setClusterRevealDelays(new Map())
      setFirstViewportReady(true)
      setRevealedClusters(new Set(CLUSTER_REVEAL_ORDER))
      return
    }

    let startTimer = 0
    const rafId = window.requestAnimationFrame(() => {
      const scrollEl = scrollRootRef?.current
      const vpBottom = scrollEl ? scrollEl.getBoundingClientRect().bottom : window.innerHeight

      const inViewport: DiagramClusterId[] = []
      for (const cid of CLUSTER_REVEAL_ORDER) {
        const el = getClusterProbeElement(cid)
        if (!el) continue
        const r = el.getBoundingClientRect()
        if (r.height > 0 && r.top < vpBottom + 24) {
          inViewport.push(cid)
        }
      }

      const firstSet = new Set<DiagramClusterId>(
        inViewport.length > 0 ? inViewport : ['A1', 'A2', 'A3', 'A4', 'B']
      )
      const delays = new Map<DiagramClusterId, number>()
      CLUSTER_REVEAL_ORDER.filter((c) => firstSet.has(c)).forEach((cid, idx) => {
        delays.set(cid, idx * 50)
      })

      setFirstViewportClusters(firstSet)
      setClusterRevealDelays(delays)
      setRevealedClusters((prev) => {
        const next = new Set(prev)
        for (const cid of firstSet) next.add(cid)
        return next
      })

      startTimer = window.setTimeout(() => {
        setFirstViewportReady(true)
      }, 440)
    })

    return () => {
      window.cancelAnimationFrame(rafId)
      window.clearTimeout(startTimer)
    }
  }, [getClusterProbeElement, reducedMotion, scrollRootRef])

  // Below-the-fold clusters fade in once when first entering the scroll viewport
  useEffect(() => {
    if (reducedMotion || typeof IntersectionObserver === 'undefined') {
      setRevealedClusters(new Set(CLUSTER_REVEAL_ORDER))
      return
    }

    const probeToCluster = new Map<Element, DiagramClusterId>()
    const observer = new IntersectionObserver(
      (entries) => {
        const newlyVisible: DiagramClusterId[] = []
        for (const entry of entries) {
          if (!entry.isIntersecting) continue
          const cid = probeToCluster.get(entry.target)
          if (cid && !revealedClustersRef.current.has(cid)) {
            newlyVisible.push(cid)
          }
          observer.unobserve(entry.target)
        }
        if (newlyVisible.length > 0) {
          setRevealedClusters((prev) => {
            const next = new Set(prev)
            for (const cid of newlyVisible) next.add(cid)
            return next
          })
        }
      },
      {
        root: scrollRootRef?.current ?? null,
        threshold: 0.05,
      }
    )

    for (const cid of CLUSTER_REVEAL_ORDER) {
      if (!revealedClustersRef.current.has(cid)) {
        const el = getClusterProbeElement(cid)
        if (el) {
          probeToCluster.set(el, cid)
          observer.observe(el)
        }
      }
    }

    return () => observer.disconnect()
  }, [getClusterProbeElement, isFaithfulCanvas, reducedMotion, scrollRootRef])

  // Escape #1 clears selection, Escape #2 collapses diagram back to coin
  useEffect(() => {
    if (!isInteractive) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      if (selectedCourseId !== null) {
        setSelectedCourseId(null)
      } else {
        onCollapse()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isInteractive, onCollapse, selectedCourseId])

  const getRelation = useCallback(
    (courseId: string): NodeRelation => {
      if (!activeCourseId) return 'default'
      if (courseId === activeCourseId) return 'selected'
      if (activeAncestors.has(courseId)) return 'prerequisite'
      if (activeDescendants.has(courseId)) return 'dependent'
      return 'default'
    },
    [activeAncestors, activeCourseId, activeDescendants]
  )

  const handleSelectCourse = useCallback(
    (courseId: string, scrollIntoView = false) => {
      if (!isInteractive) return
      setSelectedCourseId(courseId)
      setFocusedCourseId(courseId)
      if (scrollIntoView) {
        const el = nodeButtonRefs.current.get(courseId)
        el?.focus({ preventScroll: true })
        el?.scrollIntoView({
          behavior: reducedMotion ? 'auto' : 'smooth',
          block: 'center',
        })
      }
    },
    [isInteractive, reducedMotion]
  )

  const handleHoverStart = useCallback(
    (courseId: string, pointerType: string) => {
      if (!isInteractive || pointerType === 'touch') return
      setHoveredCourseId(courseId)
    },
    [isInteractive]
  )

  const handleHoverEnd = useCallback((pointerType: string) => {
    if (pointerType === 'touch') return
    setHoveredCourseId(null)
  }, [])

  // Spatial arrow-key navigation across measured button rectangles + Home / End
  const handleNodeKeyDown = useCallback(
    (courseId: string, event: React.KeyboardEvent<HTMLButtonElement>) => {
      if (!isInteractive) return
      const key = event.key
      if (
        key !== 'ArrowUp' &&
        key !== 'ArrowDown' &&
        key !== 'ArrowLeft' &&
        key !== 'ArrowRight' &&
        key !== 'Home' &&
        key !== 'End'
      ) {
        return
      }
      event.preventDefault()

      if (key === 'Home') {
        const firstId = model.orderedCourseIds[0]
        if (firstId) {
          setFocusedCourseId(firstId)
          nodeButtonRefs.current.get(firstId)?.focus()
        }
        return
      }
      if (key === 'End') {
        const lastId = model.orderedCourseIds[model.orderedCourseIds.length - 1]
        if (lastId) {
          setFocusedCourseId(lastId)
          nodeButtonRefs.current.get(lastId)?.focus()
        }
        return
      }

      const currEl = nodeButtonRefs.current.get(courseId)
      if (!currEl) return
      const currRect = currEl.getBoundingClientRect()
      const currCx = (currRect.left + currRect.right) * 0.5
      const currCy = (currRect.top + currRect.bottom) * 0.5

      const candidates = model.orderedCourseIds
        .filter((id) => id !== courseId)
        .map((id) => {
          const el = nodeButtonRefs.current.get(id)
          if (!el) return null
          const r = el.getBoundingClientRect()
          return {
            id,
            el,
            cx: (r.left + r.right) * 0.5,
            cy: (r.top + r.bottom) * 0.5,
          }
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item))

      let best: { id: string; el: HTMLButtonElement } | null = null
      let bestScore = Infinity

      for (const cand of candidates) {
        const dx = cand.cx - currCx
        const dy = cand.cy - currCy

        if (key === 'ArrowDown' && dy > 10) {
          const score = dy + Math.abs(dx) * 3.2
          if (score < bestScore) {
            bestScore = score
            best = cand
          }
        } else if (key === 'ArrowUp' && dy < -10) {
          const score = -dy + Math.abs(dx) * 3.2
          if (score < bestScore) {
            bestScore = score
            best = cand
          }
        } else if (key === 'ArrowRight' && dx > 12) {
          const score = dx + Math.abs(dy) * 2.8
          if (score < bestScore) {
            bestScore = score
            best = cand
          }
        } else if (key === 'ArrowLeft' && dx < -12) {
          const score = -dx + Math.abs(dy) * 2.8
          if (score < bestScore) {
            bestScore = score
            best = cand
          }
        }
      }

      if (!best) {
        const idx = model.orderedCourseIds.indexOf(courseId)
        const nextIdx =
          key === 'ArrowDown' || key === 'ArrowRight'
            ? Math.min(model.orderedCourseIds.length - 1, idx + 1)
            : Math.max(0, idx - 1)
        const fallbackId = model.orderedCourseIds[nextIdx]
        const fallbackEl = nodeButtonRefs.current.get(fallbackId)
        if (fallbackId && fallbackEl) {
          best = { id: fallbackId, el: fallbackEl }
        }
      }

      if (best) {
        setFocusedCourseId(best.id)
        best.el.focus()
      }
    },
    [isInteractive, model.orderedCourseIds]
  )

  const getClusterRevealProps = (clusterId: DiagramClusterId) => {
    const isFirstVp = firstViewportClusters.has(clusterId)
    const revealed = reducedMotion || (isFirstVp ? firstViewportReady : revealedClusters.has(clusterId))
    const delayMs =
      !reducedMotion && isFirstVp && !firstViewportReady
        ? (clusterRevealDelays.get(clusterId) ?? 0)
        : 0
    return { revealed, delayMs }
  }

  const getSlotStyle = (nodeId: string, clusterId: DiagramClusterId): CSSProperties => {
    if (!isFaithfulCanvas) return {}
    const pos = computedLayout?.nodes.get(nodeId)
    const reveal = getClusterRevealProps(clusterId)
    if (!pos) {
      return {
        position: 'absolute',
        left: '0px',
        top: '0px',
        width: `${getDiagramSlotWidth(nodeId, shellWidth)}px`,
        opacity: 0,
        pointerEvents: 'none',
      }
    }
    return {
      position: 'absolute',
      left: `${pos.x}px`,
      top: `${pos.y}px`,
      width: `${pos.width}px`,
      height: `${pos.height}px`,
      opacity: reveal.revealed ? 1 : 0,
      transition: reducedMotion ? 'none' : 'opacity 220ms ease-out',
      transitionDelay: reveal.revealed ? `${reveal.delayMs}ms` : '0ms',
    }
  }

  const renderNodeById = (
    idOrCode: string,
    clusterId: DiagramClusterId,
    variant: 'diagram' | 'outline'
  ) => {
    const reveal = getClusterRevealProps(clusterId)
    const diagramOnly = DIAGRAM_ONLY_NODES[idOrCode]
    if (diagramOnly) {
      const isDimmed = activeCourseId !== null
      return (
        <div
          ref={variant === 'diagram' ? (el) => registerNodeSlotRef(idOrCode, el) : undefined}
          style={variant === 'diagram' ? getSlotStyle(idOrCode, clusterId) : undefined}
          className={variant === 'diagram' ? 'z-10' : ''}
        >
          <DiagramOnlyNodeCard
            node={diagramOnly}
            variant={variant}
            isDimmed={isDimmed}
            isRevealed={variant === 'diagram' ? true : reveal.revealed}
            revealDelayMs={variant === 'diagram' ? 0 : reveal.delayMs}
            reducedMotion={reducedMotion}
          />
        </div>
      )
    }

    const course = curriculum.coursesById.get(idOrCode)
    if (!course) return null

    const relation = getRelation(course.id)
    const isLineage =
      activeCourseId !== null &&
      (course.id === activeCourseId ||
        activeAncestors.has(course.id) ||
        activeDescendants.has(course.id))
    const isDimmed = activeCourseId !== null && !isLineage

    return (
      <div
        ref={variant === 'diagram' ? (el) => registerNodeSlotRef(course.id, el) : undefined}
        style={variant === 'diagram' ? getSlotStyle(course.id, clusterId) : undefined}
        className={variant === 'diagram' ? 'z-10' : ''}
      >
        <CourseNode
          course={course}
          variant={variant}
          relation={relation}
          isDimmed={isDimmed}
          isRevealed={variant === 'diagram' ? true : reveal.revealed}
          revealDelayMs={variant === 'diagram' ? 0 : reveal.delayMs}
          reducedMotion={reducedMotion}
          tabIndex={!isInteractive ? -1 : focusedCourseId === course.id ? 0 : -1}
          registerButtonRef={registerButtonRef}
          onSelect={(id) => handleSelectCourse(id, false)}
          onHoverStart={handleHoverStart}
          onHoverEnd={handleHoverEnd}
          onKeyDown={handleNodeKeyDown}
        />
      </div>
    )
  }

  // Recursive nested list renderer — guarantees valid semantic hierarchy in both Diagram & Outline DOM
  const renderTreeBranch = (
    branch: TreeBranchSpec,
    clusterId: DiagramClusterId,
    variant: 'diagram' | 'outline',
    depth = 0
  ) => {
    const children = branch.children ?? []
    const isIndentedOutlineChild = variant === 'outline' && depth > 0

    return (
      <li
        key={branch.code}
        className={
          variant === 'diagram'
            ? 'contents'
            : isIndentedOutlineChild
              ? 'relative pl-4 before:pointer-events-none before:absolute before:left-0 before:top-6 before:h-px before:w-3.5 before:bg-slate-400/30'
              : 'relative'
        }
      >
        {renderNodeById(branch.code, clusterId, variant)}
        {children.length > 0 && (
          <ul
            role="list"
            className={
              variant === 'diagram'
                ? 'contents'
                : 'mt-2.5 space-y-2.5 border-l border-slate-400/24 pl-3'
            }
          >
            {children.map((child) => renderTreeBranch(child, clusterId, variant, depth + 1))}
          </ul>
        )}
      </li>
    )
  }

  const renderChainOutlineList = (
    steps: readonly { idOrCode: string; connectorFromPrev: 'straight' | 'elbow' | null }[],
    clusterId: DiagramClusterId
  ) => (
    <ul role="list" className="space-y-2.5 border-l border-slate-400/24 pl-3.5">
      {steps.map((step, idx) => (
        <li
          key={step.idOrCode}
          className={`relative before:pointer-events-none before:absolute before:-left-3.5 before:top-6 before:h-px before:w-3.5 before:bg-slate-400/30 ${
            idx > 0 && step.connectorFromPrev === 'elbow' ? 'ml-3.5' : ''
          }`}
        >
          {renderNodeById(step.idOrCode, clusterId, 'outline')}
        </li>
      ))}
    </ul>
  )

  const renderLegendContent = (variant: 'diagram' | 'outline') => {
    const reveal = getClusterRevealProps('legend')
    const diagramPos = variant === 'diagram' ? computedLayout?.legendRect : undefined

    return (
      <section
        ref={(el) => {
          legendRef.current = el
          registerClusterRef('legend', el)
        }}
        data-cluster-id="legend"
        aria-label="Category legend"
        style={
          variant === 'diagram'
            ? {
                position: 'absolute',
                left: diagramPos ? `${diagramPos.x}px` : '0px',
                top: diagramPos ? `${diagramPos.y}px` : '0px',
                width: diagramPos ? `${diagramPos.width}px` : undefined,
                opacity: reveal.revealed ? 1 : 0,
                transition: reducedMotion ? 'none' : 'opacity 220ms ease-out',
                transitionDelay: reveal.revealed ? `${reveal.delayMs}ms` : '0ms',
              }
            : {
                opacity: reveal.revealed ? 1 : 0,
                transition: reducedMotion ? 'none' : 'opacity 220ms ease-out',
                transitionDelay: reveal.revealed ? `${reveal.delayMs}ms` : '0ms',
              }
        }
        className={`rounded-xl border border-slate-400/14 bg-[#080d17]/86 ${
          variant === 'diagram' ? 'z-10 min-w-[270px] px-4 py-3' : 'mt-2 px-4 py-3.5'
        }`}
      >
        <ul
          role="list"
          className={
            variant === 'diagram'
              ? 'space-y-1.5'
              : 'grid gap-x-6 gap-y-2 sm:grid-cols-2 md:grid-cols-3'
          }
        >
          {DIAGRAM_LEGEND.map((entry) => {
            const catStyle = CATEGORY_VISUAL_STYLES[entry.category]
            return (
              <li key={entry.category} className="flex items-center gap-2.5 text-[11.5px]">
                <span
                  aria-hidden="true"
                  className={`font-mono-code inline-flex min-w-[44px] items-center justify-center rounded-[5px] border px-1.5 py-0.5 text-[10.5px] font-medium whitespace-nowrap ${catStyle.legendSwatch}`}
                >
                  {entry.hours} Hr.
                </span>
                <span className="text-[#dce5f2]">{entry.label}</span>
              </li>
            )
          })}
        </ul>
      </section>
    )
  }

  return (
    <section
      ref={containerRef}
      tabIndex={-1}
      aria-label="Course Pre-requisite Diagram for Software Industry and Multimedia"
      onClick={() => {
        if (isInteractive && selectedCourseId !== null) {
          setSelectedCourseId(null)
        }
      }}
      className="relative mx-auto w-full max-w-[1900px] px-4 outline-none sm:px-6 lg:px-8"
    >
      <div
        ref={shellRef}
        className={`relative w-full transition-[padding] duration-150 ${
          selectedCourse ? 'pb-[210px] sm:pb-[160px]' : 'pb-14'
        }`}
      >
        {/* Docked Coin clearance above diagram forest — no lines from coin into diagram */}
        <div
          aria-hidden="true"
          style={{
            height:
              shellWidth < 768
                ? 'calc(var(--coin-docked-bottom, 180px) + 40px)'
                : 'calc(var(--coin-docked-bottom, 250px) + 52px)',
          }}
          className="pointer-events-none w-full shrink-0"
        />

        {isFaithfulCanvas ? (
          /* =================================================================
           * FAITHFUL DESKTOP DIAGRAM CANVAS (reading DOM order preserved)
           * ================================================================= */
          <div
            ref={canvasRef}
            data-diagram-mode="faithful"
            style={{
              height: computedLayout ? `${computedLayout.canvasHeight}px` : '860px',
            }}
            className="diagram-canvas-shell relative w-full select-none"
          >
            <DiagramOverlaySvg
              overlay={computedLayout?.svgOverlay ?? null}
              revealedClusters={revealedClusters}
              clusterRevealDelays={clusterRevealDelays}
              firstViewportReady={firstViewportReady}
              firstViewportClusters={firstViewportClusters}
              reducedMotion={reducedMotion}
            />

            {/* Cluster A1: Math chain */}
            <section
              ref={(el) => registerClusterRef('A1', el)}
              data-cluster-id="A1"
              aria-label="Faculty requirement chain: Mathematics"
              className="contents"
            >
              <ul role="list" className="contents">
                {DIAGRAM_CONFIG.A1.map((step) => (
                  <li key={step.idOrCode} className="contents">
                    {renderNodeById(step.idOrCode, 'A1', 'diagram')}
                  </li>
                ))}
              </ul>
            </section>

            {/* Cluster A2: Computing & CS Math chain */}
            <section
              ref={(el) => registerClusterRef('A2', el)}
              data-cluster-id="A2"
              aria-label="Prerequisite chain: Computing Technology to Theory of Computation"
              className="contents"
            >
              <ul role="list" className="contents">
                {DIAGRAM_CONFIG.A2.map((step) => (
                  <li key={step.idOrCode} className="contents">
                    {renderNodeById(step.idOrCode, 'A2', 'diagram')}
                  </li>
                ))}
              </ul>
            </section>

            {/* Cluster A3: Physics chain */}
            <section
              ref={(el) => registerClusterRef('A3', el)}
              data-cluster-id="A3"
              aria-label="Faculty requirement chain: Physics"
              className="contents"
            >
              <ul role="list" className="contents">
                {DIAGRAM_CONFIG.A3.map((step) => (
                  <li key={step.idOrCode} className="contents">
                    {renderNodeById(step.idOrCode, 'A3', 'diagram')}
                  </li>
                ))}
              </ul>
            </section>

            {/* Cluster A4: Faculty singles */}
            <section
              ref={(el) => registerClusterRef('A4', el)}
              data-cluster-id="A4"
              aria-label="Faculty requirement courses: Probability, Linear Algebra and Numerical Computation"
              className="contents"
            >
              <ul role="list" className="contents">
                {[...DIAGRAM_CONFIG.A4.leftStackCodes, DIAGRAM_CONFIG.A4.rightCode].map((code) => (
                  <li key={code} className="contents">
                    {renderNodeById(code, 'A4', 'diagram')}
                  </li>
                ))}
              </ul>
            </section>

            {/* Cluster B: Main Computer Programming prerequisite tree */}
            <section
              ref={(el) => registerClusterRef('B', el)}
              data-cluster-id="B"
              aria-label="Prerequisite tree: Computer Programming"
              className="contents"
            >
              <ul role="list" className="contents">
                {renderTreeBranch(DIAGRAM_CONFIG.B, 'B', 'diagram')}
              </ul>
            </section>

            {/* Cluster C: Software Engineering tree */}
            <section
              ref={(el) => registerClusterRef('C', el)}
              data-cluster-id="C"
              aria-label="Prerequisite tree: Software Engineering Theory"
              className="contents"
            >
              <ul role="list" className="contents">
                {renderTreeBranch(DIAGRAM_CONFIG.C, 'C', 'diagram')}
              </ul>
            </section>

            {/* Cluster D: Projects chain */}
            <section
              ref={(el) => registerClusterRef('D', el)}
              data-cluster-id="D"
              aria-label="Prerequisite chain: Project I and Project II"
              className="contents"
            >
              <ul role="list" className="contents">
                {DIAGRAM_CONFIG.D.map((step) => (
                  <li key={step.idOrCode} className="contents">
                    {renderNodeById(step.idOrCode, 'D', 'diagram')}
                  </li>
                ))}
              </ul>
            </section>

            {/* Cluster E: Program electives without prerequisites */}
            <section
              ref={(el) => registerClusterRef('E', el)}
              data-cluster-id="E"
              aria-label="Program elective courses without prerequisites"
              className="contents"
            >
              <ul role="list" className="contents">
                {[...DIAGRAM_CONFIG.E.column1Codes, ...DIAGRAM_CONFIG.E.column2Codes].map(
                  (code) => (
                    <li key={code} className="contents">
                      {renderNodeById(code, 'E', 'diagram')}
                    </li>
                  )
                )}
              </ul>
            </section>

            {/* Cluster F: University requirements & free electives */}
            <section
              ref={(el) => registerClusterRef('F', el)}
              data-cluster-id="F"
              aria-label="University requirements and free electives"
              className="contents"
            >
              <ul role="list" className="contents">
                {[...DIAGRAM_CONFIG.F.row1, ...DIAGRAM_CONFIG.F.row2].map((id) => (
                  <li key={id} className="contents">
                    {renderNodeById(id, 'F', 'diagram')}
                  </li>
                ))}
              </ul>
            </section>

            {/* Bottom-right Legend */}
            {renderLegendContent('diagram')}
          </div>
        ) : (
          /* =================================================================
           * RESPONSIVE OUTLINE TREES (< measured breakpoint: 2-col >=700px / 1-col <700px)
           * ================================================================= */
          <div data-diagram-mode="outline" className="space-y-6">
            <div
              className={`grid items-start gap-5 ${
                isOutlineTwoCol ? 'grid-cols-2' : 'grid-cols-1'
              }`}
            >
              <section
                ref={(el) => registerClusterRef('A1', el)}
                data-cluster-id="A1"
                aria-label="Faculty requirement chain: Mathematics"
              >
                {renderChainOutlineList(DIAGRAM_CONFIG.A1, 'A1')}
              </section>

              <section
                ref={(el) => registerClusterRef('A2', el)}
                data-cluster-id="A2"
                aria-label="Prerequisite chain: Computing Technology to Theory of Computation"
              >
                {renderChainOutlineList(DIAGRAM_CONFIG.A2, 'A2')}
              </section>

              <section
                ref={(el) => registerClusterRef('A3', el)}
                data-cluster-id="A3"
                aria-label="Faculty requirement chain: Physics"
              >
                {renderChainOutlineList(DIAGRAM_CONFIG.A3, 'A3')}
              </section>

              <section
                ref={(el) => registerClusterRef('A4', el)}
                data-cluster-id="A4"
                aria-label="Faculty requirement courses: Probability, Linear Algebra and Numerical Computation"
              >
                <ul role="list" className="space-y-2.5">
                  {[...DIAGRAM_CONFIG.A4.leftStackCodes, DIAGRAM_CONFIG.A4.rightCode].map(
                    (code) => (
                      <li key={code}>{renderNodeById(code, 'A4', 'outline')}</li>
                    )
                  )}
                </ul>
              </section>

              <section
                ref={(el) => registerClusterRef('B', el)}
                data-cluster-id="B"
                aria-label="Prerequisite tree: Computer Programming"
                className={isOutlineTwoCol ? 'col-span-2' : ''}
              >
                <ul role="list">{renderTreeBranch(DIAGRAM_CONFIG.B, 'B', 'outline')}</ul>
              </section>

              <section
                ref={(el) => registerClusterRef('C', el)}
                data-cluster-id="C"
                aria-label="Prerequisite tree: Software Engineering Theory"
              >
                <ul role="list">{renderTreeBranch(DIAGRAM_CONFIG.C, 'C', 'outline')}</ul>
              </section>

              <section
                ref={(el) => registerClusterRef('D', el)}
                data-cluster-id="D"
                aria-label="Prerequisite chain: Project I and Project II"
              >
                {renderChainOutlineList(DIAGRAM_CONFIG.D, 'D')}
              </section>

              <section
                ref={(el) => registerClusterRef('E', el)}
                data-cluster-id="E"
                aria-label="Program elective courses without prerequisites"
              >
                <ul role="list" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {[...DIAGRAM_CONFIG.E.column1Codes, ...DIAGRAM_CONFIG.E.column2Codes].map(
                    (code) => (
                      <li key={code}>{renderNodeById(code, 'E', 'outline')}</li>
                    )
                  )}
                </ul>
              </section>

              <section
                ref={(el) => registerClusterRef('F', el)}
                data-cluster-id="F"
                aria-label="University requirements and free electives"
                className={isOutlineTwoCol ? 'col-span-2' : ''}
              >
                <ul role="list" className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {[...DIAGRAM_CONFIG.F.row1, ...DIAGRAM_CONFIG.F.row2].map((id) => (
                    <li key={id}>{renderNodeById(id, 'F', 'outline')}</li>
                  ))}
                </ul>
              </section>
            </div>

            {renderLegendContent('outline')}
          </div>
        )}
      </div>

      <SelectionBar
        course={selectedCourse}
        prerequisites={selectedPrerequisites}
        dependents={selectedDependents}
        reducedMotion={reducedMotion}
        onSelectCourse={(id) => handleSelectCourse(id, true)}
        onClose={() => setSelectedCourseId(null)}
      />
    </section>
  )
}
