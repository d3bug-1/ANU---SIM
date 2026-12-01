import { AnimatePresence, MotionConfig } from 'framer-motion'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  applyControllerDomStyles,
  CLOSING_TOTAL_MS,
  type CoinMotionController,
  createCoinMotionController,
  OPENING_TOTAL_MS,
  REDUCED_MOTION_DURATION_MS,
  settleTransitionToEnd,
  startClosingTransition,
  startOpeningTransition,
  stepMotionController,
  type TransitionMode,
  updateMotionLayoutMetrics,
} from './animations/coinMotionController'
import { BackToTop } from './components/BackToTop/BackToTop'
import { CurriculumTree } from './components/CurriculumTree/CurriculumTree'
import { Footer } from './components/Footer/Footer'
import { Header } from './components/Header/Header'
import { Hero } from './components/Hero/Hero'
import { ProgramOverview } from './components/ProgramOverview/ProgramOverview'
import { usePrefersReducedMotion } from './hooks/usePrefersReducedMotion'
import type { ExperiencePhase } from './types/curriculum'
import { getCurriculumData } from './utils/curriculumData'
import {
  getHeaderHeightPx,
  scrollToOverview,
  scrollToTop,
} from './utils/scrollNavigation'

const SCROLL_TO_OPEN_TIMEOUT_MS = 750
const HERO_GO_BACK_THRESHOLD = 0.45
const HERO_OVERVIEW_THRESHOLD = 0.55

function computeHeroVisibilityRatio(
  heroEl: HTMLElement | null,
  headerHeightPx: number
): number | null {
  if (!heroEl || typeof window === 'undefined') return null
  const rect = heroEl.getBoundingClientRect()
  if (rect.height <= 0) return null

  const viewportTop = headerHeightPx
  const viewportBottom = window.innerHeight
  const viewportHeight = Math.max(1, viewportBottom - viewportTop)
  const visibleHeight = Math.max(
    0,
    Math.min(rect.bottom, viewportBottom) - Math.max(rect.top, viewportTop)
  )
  const effectiveHeight = Math.min(rect.height, viewportHeight)
  return effectiveHeight > 0 ? visibleHeight / effectiveHeight : 1
}

export function App() {
  const reducedMotion = usePrefersReducedMotion()
  const [phase, setPhase] = useState<ExperiencePhase>('hero')
  const [heroNavMode, setHeroNavMode] = useState<'overview' | 'go-back'>('overview')
  const [headerHeightPx, setHeaderHeightPx] = useState<number>(() => getHeaderHeightPx())
  const [canvasReady, setCanvasReady] = useState(false)
  const phaseRef = useRef<ExperiencePhase>('hero')
  const prevPhaseRef = useRef<ExperiencePhase>('hero')
  const transitionTimerRef = useRef<number | null>(null)
  const scrollToOpenCleanupRef = useRef<(() => void) | null>(null)
  const pendingOverviewAfterCloseRef = useRef(false)
  const headerRef = useRef<HTMLElement>(null)

  const [controllerInstance] = useState<CoinMotionController>(createCoinMotionController)
  const controllerRef = useRef<CoinMotionController>(controllerInstance)

  const heroSectionRef = useRef<HTMLElement>(null)
  const coinAnchorRef = useRef<HTMLDivElement>(null)
  const coinStageRef = useRef<HTMLDivElement>(null)
  const heroCopyRef = useRef<HTMLDivElement>(null)
  const coinButtonRef = useRef<HTMLButtonElement>(null)

  const curriculumOverlayRef = useRef<HTMLDivElement>(null)
  const curriculumContainerRef = useRef<HTMLElement>(null)

  const { curriculum, loadError } = useMemo(() => {
    try {
      return { curriculum: getCurriculumData(), loadError: null as string | null }
    } catch (error) {
      return {
        curriculum: null,
        loadError: error instanceof Error ? error.message : 'Failed to load curriculum data.',
      }
    }
  }, [])

  const clearPendingTimer = useCallback(() => {
    if (transitionTimerRef.current !== null) {
      window.clearTimeout(transitionTimerRef.current)
      transitionTimerRef.current = null
    }
  }, [])

  const cancelPendingScrollToOpen = useCallback(() => {
    scrollToOpenCleanupRef.current?.()
    scrollToOpenCleanupRef.current = null
  }, [])

  useEffect(() => {
    return () => {
      clearPendingTimer()
      cancelPendingScrollToOpen()
      document.documentElement.style.overflow = ''
    }
  }, [clearPendingTimer, cancelPendingScrollToOpen])

  const finalizeTransition = useCallback((mode: TransitionMode) => {
    if (mode === 'opening' && phaseRef.current !== 'opening') return
    if (mode === 'closing' && phaseRef.current !== 'closing') return

    clearPendingTimer()
    const ctrl = controllerRef.current
    if (ctrl.transition.active) {
      settleTransitionToEnd(ctrl, mode)
    }
    applyControllerDomStyles(ctrl)

    const nextPhase: ExperiencePhase = mode === 'opening' ? 'curriculum' : 'hero'
    phaseRef.current = nextPhase
    if (nextPhase === 'hero') {
      setHeroNavMode('overview')
    }
    setPhase(nextPhase)
  }, [clearPendingTimer])

  const beginOpening = useCallback(() => {
    if (phaseRef.current !== 'hero') return
    clearPendingTimer()

    const ctrl = controllerRef.current
    updateMotionLayoutMetrics(ctrl, coinAnchorRef.current)
    startOpeningTransition(ctrl, performance.now(), reducedMotion)
    applyControllerDomStyles(ctrl)

    phaseRef.current = 'opening'
    setPhase('opening')

    const delay = reducedMotion ? REDUCED_MOTION_DURATION_MS : OPENING_TOTAL_MS
    transitionTimerRef.current = window.setTimeout(() => {
      finalizeTransition('opening')
    }, delay + 24)
  }, [clearPendingTimer, finalizeTransition, reducedMotion])

  const openCurriculum = useCallback(() => {
    // Consistent ignore policy: ignore triggers while a transition or pre-open scroll is running
    if (phaseRef.current !== 'hero' || scrollToOpenCleanupRef.current !== null) return
    pendingOverviewAfterCloseRef.current = false

    if (typeof window !== 'undefined' && window.scrollY > 0.5) {
      if (reducedMotion) {
        window.scrollTo({ top: 0, behavior: 'auto' })
        beginOpening()
        return
      }

      window.scrollTo({ top: 0, behavior: 'smooth' })
      let rafId: number | null = null
      let postSnapRafId: number | null = null
      let cleanedUp = false

      const cleanup = () => {
        if (cleanedUp) return
        cleanedUp = true
        window.removeEventListener('scroll', checkScrollTop)
        if (rafId !== null) window.cancelAnimationFrame(rafId)
        if (postSnapRafId !== null) window.cancelAnimationFrame(postSnapRafId)
        window.clearTimeout(fallbackTimer)
        scrollToOpenCleanupRef.current = null
      }

      const completeScrollAndOpen = () => {
        cleanup()
        if (window.scrollY > 0) {
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
        }
        postSnapRafId = window.requestAnimationFrame(() => {
          postSnapRafId = null
          if (phaseRef.current === 'hero') {
            beginOpening()
          }
        })
      }

      const checkScrollTop = () => {
        if (window.scrollY <= 0.5) {
          completeScrollAndOpen()
        }
      }

      const pollScrollTop = () => {
        if (cleanedUp) return
        if (window.scrollY <= 0.5) {
          completeScrollAndOpen()
          return
        }
        rafId = window.requestAnimationFrame(pollScrollTop)
      }

      const fallbackTimer = window.setTimeout(() => {
        if (window.scrollY > 0.5) {
          window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior })
        }
        completeScrollAndOpen()
      }, SCROLL_TO_OPEN_TIMEOUT_MS)

      scrollToOpenCleanupRef.current = cleanup
      window.addEventListener('scroll', checkScrollTop, { passive: true })
      rafId = window.requestAnimationFrame(pollScrollTop)
      return
    }

    beginOpening()
  }, [beginOpening, reducedMotion])

  const closeCurriculum = useCallback((preservePendingOverview = false) => {
    cancelPendingScrollToOpen()
    if (!preservePendingOverview) {
      pendingOverviewAfterCloseRef.current = false
    }
    // Consistent ignore policy: only allow closing once settled in curriculum
    if (phaseRef.current !== 'curriculum') return
    clearPendingTimer()

    // Move focus out of any soon-to-be-hidden curriculum overlay or header close cluster synchronously
    const activeEl = document.activeElement
    if (
      activeEl instanceof HTMLElement &&
      (curriculumOverlayRef.current?.contains(activeEl) || headerRef.current?.contains(activeEl))
    ) {
      coinButtonRef.current?.focus({ preventScroll: true })
    }

    const ctrl = controllerRef.current
    updateMotionLayoutMetrics(ctrl, coinAnchorRef.current)
    startClosingTransition(ctrl, performance.now(), reducedMotion)
    applyControllerDomStyles(ctrl)

    phaseRef.current = 'closing'
    setPhase('closing')

    const delay = reducedMotion ? REDUCED_MOTION_DURATION_MS : CLOSING_TOTAL_MS
    transitionTimerRef.current = window.setTimeout(() => {
      finalizeTransition('closing')
    }, delay + 24)
  }, [cancelPendingScrollToOpen, clearPendingTimer, finalizeTransition, reducedMotion])

  const handleToggleCurriculum = useCallback(() => {
    // Ignore triggers during active opening or closing transitions
    if (phaseRef.current === 'opening' || phaseRef.current === 'closing') return
    if (phaseRef.current === 'hero') {
      openCurriculum()
    } else {
      closeCurriculum()
    }
  }, [openCurriculum, closeCurriculum])

  const showCurriculumOverlay =
    phase === 'opening' || phase === 'curriculum' || phase === 'closing'
  const isCurriculumInteractive = phase === 'curriculum'

  // Attach overlay DOM ref synchronously before paint so zero 1-frame flash occurs
  useLayoutEffect(() => {
    const ctrl = controllerRef.current
    if (!showCurriculumOverlay) {
      ctrl.dom.curriculumOverlayEl = null
      return
    }
    ctrl.dom.curriculumOverlayEl = curriculumOverlayRef.current
    if (curriculumOverlayRef.current) {
      curriculumOverlayRef.current.scrollTop = 0
    }
    applyControllerDomStyles(ctrl)

    return () => {
      ctrl.dom.curriculumOverlayEl = null
    }
  }, [showCurriculumOverlay])

  // Lock page scroll throughout opening, curriculum, and closing; CSS scrollbar-gutter: stable preserves 0px layout shift
  useLayoutEffect(() => {
    document.documentElement.style.overflow = showCurriculumOverlay ? 'hidden' : ''
  }, [showCurriculumOverlay])

  // Keep layout metrics synchronized on live viewport resize (no transition snap)
  useEffect(() => {
    const syncLayoutMetrics = () => {
      const ctrl = controllerRef.current
      updateMotionLayoutMetrics(ctrl, coinAnchorRef.current)
      if (!ctrl.transition.active && ctrl.phase === 'curriculum') {
        const scrollTop = ctrl.dom.curriculumOverlayEl?.scrollTop ?? 0
        ctrl.translateY = ctrl.dockedTranslateY - scrollTop
      }
      applyControllerDomStyles(ctrl)
    }

    let ro: ResizeObserver | undefined
    if (heroSectionRef.current && typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncLayoutMetrics)
      ro.observe(heroSectionRef.current)
    }
    window.addEventListener('resize', syncLayoutMetrics, { passive: true })

    return () => {
      ro?.disconnect()
      window.removeEventListener('resize', syncLayoutMetrics)
    }
  }, [])

  // Tab-hidden safety: sync immediately to wall-clock progress when tab becomes visible again
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return
      if (phaseRef.current !== 'opening' && phaseRef.current !== 'closing') return
      const ctrl = controllerRef.current
      const completed = stepMotionController(ctrl, 0.016, performance.now(), reducedMotion)
      applyControllerDomStyles(ctrl)
      if (completed) {
        finalizeTransition(completed)
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [finalizeTransition, reducedMotion])

  // Fallback rAF driver ONLY when WebGL CoinScene is not interactive (e.g. fallback mode)
  useEffect(() => {
    const isTransitioning = phase === 'opening' || phase === 'closing'
    if (!isTransitioning || canvasReady) return

    let rafId = 0
    let prevTime = performance.now()

    const tick = (now: number) => {
      const dt = (now - prevTime) / 1000
      prevTime = now
      const ctrl = controllerRef.current
      const completed = stepMotionController(ctrl, dt, now, reducedMotion)
      applyControllerDomStyles(ctrl)
      if (completed) {
        finalizeTransition(completed)
        return
      }
      rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [phase, canvasReady, reducedMotion, finalizeTransition])

  const handleOverlayScroll = useCallback(() => {
    if (phaseRef.current !== 'curriculum') return
    const ctrl = controllerRef.current
    const scrollTop = ctrl.dom.curriculumOverlayEl?.scrollTop ?? 0
    ctrl.translateY = ctrl.dockedTranslateY - scrollTop
    applyControllerDomStyles(ctrl)
  }, [])

  const handleCloseCurriculumFromUi = useCallback(() => {
    closeCurriculum(false)
  }, [closeCurriculum])

  // Move focus cleanly to curriculum container on open and return it to coin button on close
  useEffect(() => {
    const prev = prevPhaseRef.current
    if (phase === 'curriculum' && prev === 'opening') {
      curriculumContainerRef.current?.focus({ preventScroll: true })
    } else if (phase === 'hero' && prev === 'closing') {
      coinButtonRef.current?.focus({ preventScroll: true })
      if (pendingOverviewAfterCloseRef.current) {
        pendingOverviewAfterCloseRef.current = false
        scrollToOverview(reducedMotion)
      }
    }
    prevPhaseRef.current = phase
  }, [phase, reducedMotion])

  const handleNavigateOverview = useCallback(() => {
    cancelPendingScrollToOpen()
    if (phaseRef.current === 'hero') {
      scrollToOverview(reducedMotion)
      return
    }
    if (phaseRef.current === 'curriculum') {
      pendingOverviewAfterCloseRef.current = true
      closeCurriculum(true)
    }
  }, [cancelPendingScrollToOpen, closeCurriculum, reducedMotion])

  const handleGoBackToTop = useCallback(() => {
    cancelPendingScrollToOpen()
    pendingOverviewAfterCloseRef.current = false
    scrollToTop(reducedMotion)
  }, [cancelPendingScrollToOpen, reducedMotion])

  // Keep --header-height pixel metric synchronized across responsive breakpoints
  useLayoutEffect(() => {
    const syncHeaderHeight = () => {
      const next = getHeaderHeightPx()
      setHeaderHeightPx((prev) => (prev === next ? prev : next))
    }
    syncHeaderHeight()
    window.addEventListener('resize', syncHeaderHeight, { passive: true })
    return () => window.removeEventListener('resize', syncHeaderHeight)
  }, [])

  // Derive Hero Header control mode ("Overview" <-> "Go back") from Hero visibility below the sticky header with hysteresis
  useLayoutEffect(() => {
    const heroEl = heroSectionRef.current
    if (!heroEl || typeof window === 'undefined') return

    const syncModeImmediately = () => {
      if (phaseRef.current !== 'hero') return
      const ratio = computeHeroVisibilityRatio(heroEl, headerHeightPx)
      if (ratio !== null) {
        setHeroNavMode(ratio < 0.5 ? 'go-back' : 'overview')
      }
    }

    syncModeImmediately()
    window.addEventListener('popstate', syncModeImmediately)
    window.addEventListener('pageshow', syncModeImmediately)

    if (typeof IntersectionObserver === 'undefined') {
      return () => {
        window.removeEventListener('popstate', syncModeImmediately)
        window.removeEventListener('pageshow', syncModeImmediately)
      }
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (phaseRef.current !== 'hero') return
        const entry = entries[entries.length - 1]
        if (!entry) return

        let ratio = entry.intersectionRatio
        const rect = entry.boundingClientRect
        if (rect && rect.height > 0 && entry.intersectionRect) {
          const rootHeight =
            entry.rootBounds?.height ?? Math.max(1, window.innerHeight - headerHeightPx)
          const denominator = Math.min(rect.height, rootHeight)
          if (denominator > 0) {
            ratio = entry.intersectionRect.height / denominator
          }
        }

        setHeroNavMode((prev) => {
          if (ratio < HERO_GO_BACK_THRESHOLD) return 'go-back'
          if (ratio >= HERO_OVERVIEW_THRESHOLD) return 'overview'
          return prev
        })
      },
      {
        rootMargin: `-${headerHeightPx}px 0px 0px 0px`,
        threshold: [0, 0.2, 0.45, 0.5, 0.55, 0.8, 1],
      }
    )

    observer.observe(heroEl)

    return () => {
      observer.disconnect()
      window.removeEventListener('popstate', syncModeImmediately)
      window.removeEventListener('pageshow', syncModeImmediately)
    }
  }, [headerHeightPx])

  // Support direct page loads and browser Back/Forward hash changes (#overview, #overview-shell, #program-overview)
  useEffect(() => {
    if (typeof window === 'undefined') return

    let rafId: number | null = null
    const navigateToHashIfOverview = () => {
      const hash = window.location.hash.toLowerCase()
      if (
        hash !== '#overview' &&
        hash !== '#overview-shell' &&
        hash !== '#program-overview'
      ) {
        return
      }
      if (phaseRef.current !== 'hero') return
      if (rafId !== null) window.cancelAnimationFrame(rafId)
      rafId = window.requestAnimationFrame(() => {
        rafId = null
        scrollToOverview(reducedMotion)
      })
    }

    navigateToHashIfOverview()
    window.addEventListener('hashchange', navigateToHashIfOverview)

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId)
      window.removeEventListener('hashchange', navigateToHashIfOverview)
    }
  }, [reducedMotion])

  if (loadError || !curriculum) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#06090f] p-6 text-slate-200">
        <div className="max-w-lg rounded-2xl border border-red-400/30 bg-[#0b111d] p-6">
          <h1 className="text-lg font-semibold text-white">Curriculum Data Validation Error</h1>
          <p className="mt-2 text-sm text-slate-300">{loadError}</p>
        </div>
      </main>
    )
  }

  return (
    <MotionConfig reducedMotion="user">
      <div className="relative min-h-screen">
        {/* Subtle film grain texture across the dark canvas */}
        <div aria-hidden="true" className="noise-overlay fixed inset-0 z-10" />

        <div className="relative z-20 flex min-h-screen flex-col">
          <Header
            ref={headerRef}
            university={curriculum.program.university}
            abbreviation={curriculum.program.abbreviation}
            phase={phase}
            heroNavMode={heroNavMode}
            onCloseCurriculum={handleCloseCurriculumFromUi}
            onNavigateOverview={handleNavigateOverview}
            onGoBackToTop={handleGoBackToTop}
          />

          <main className="flex-1 [overflow-anchor:none]">
            <Hero
              program={curriculum.program}
              phase={phase}
              controllerRef={controllerRef}
              heroSectionRef={heroSectionRef}
              coinAnchorRef={coinAnchorRef}
              coinStageRef={coinStageRef}
              heroCopyRef={heroCopyRef}
              coinButtonRef={coinButtonRef}
              onToggleExpand={handleToggleCurriculum}
              onTransitionComplete={finalizeTransition}
              onCanvasReady={() => setCanvasReady(true)}
              onNavigateOverview={handleNavigateOverview}
            />

            <AnimatePresence>
              {showCurriculumOverlay && (
                <div
                  key="curriculum-overlay"
                  ref={curriculumOverlayRef}
                  onScroll={handleOverlayScroll}
                  aria-hidden={!isCurriculumInteractive}
                  className={`fixed inset-x-0 top-[var(--header-height)] bottom-0 z-25 overflow-y-auto overscroll-contain sleek-scroll ${
                    isCurriculumInteractive ? 'pointer-events-auto' : 'pointer-events-none'
                  }`}
                >
                  <CurriculumTree
                    curriculum={curriculum}
                    phase={phase}
                    scrollRootRef={curriculumOverlayRef}
                    containerRef={curriculumContainerRef}
                    onCollapse={handleCloseCurriculumFromUi}
                  />
                </div>
              )}
            </AnimatePresence>
          </main>

          <div
            id="overview-shell"
            className="overview-shell flex scroll-mt-[var(--header-height)] flex-col"
          >
            <ProgramOverview program={curriculum.program} reducedMotion={reducedMotion} />
            <Footer program={curriculum.program} />
          </div>

          <BackToTop phase={phase} reducedMotion={reducedMotion} />
        </div>
      </div>
    </MotionConfig>
  )
}

export default App
