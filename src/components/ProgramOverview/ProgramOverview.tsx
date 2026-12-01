import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ProgramMetadata } from '../../types/curriculum'
import { getHeaderHeightPx } from '../../utils/scrollNavigation'

interface ProgramOverviewProps {
  program: ProgramMetadata
  reducedMotion?: boolean
}

const OVERVIEW_ENTER_RATIO = 0.15

export function ProgramOverview({ program, reducedMotion = false }: ProgramOverviewProps) {
  const cardRef = useRef<HTMLDivElement>(null)
  const observerUnsupported = typeof IntersectionObserver === 'undefined'
  const skipFade = reducedMotion || observerUnsupported

  const [hasEntered, setHasEntered] = useState<boolean>(skipFade)
  const [isFading, setIsFading] = useState<boolean>(false)
  const [headerHeightPx, setHeaderHeightPx] = useState<number>(() => getHeaderHeightPx())

  useLayoutEffect(() => {
    const syncHeaderHeight = () => {
      const next = getHeaderHeightPx()
      setHeaderHeightPx((prev) => (prev === next ? prev : next))
    }
    syncHeaderHeight()
    window.addEventListener('resize', syncHeaderHeight, { passive: true })
    return () => window.removeEventListener('resize', syncHeaderHeight)
  }, [])

  useEffect(() => {
    if (skipFade) {
      setHasEntered(true)
      setIsFading(false)
      return
    }

    const cardEl = cardRef.current
    if (!cardEl) return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[entries.length - 1]
        if (!entry) return

        if (!entry.isIntersecting) {
          setHasEntered(false)
          setIsFading(false)
          return
        }

        const rect = entry.boundingClientRect
        const rootHeight =
          entry.rootBounds?.height ?? Math.max(1, window.innerHeight - headerHeightPx)
        const visibleHeight = entry.intersectionRect?.height ?? 0
        const minTriggerHeight =
          rect && rect.height > 0
            ? Math.min(rect.height * OVERVIEW_ENTER_RATIO, rootHeight * OVERVIEW_ENTER_RATIO)
            : 0

        const meetsEnterThreshold =
          entry.intersectionRatio >= OVERVIEW_ENTER_RATIO ||
          (minTriggerHeight > 0 && visibleHeight >= minTriggerHeight)

        if (meetsEnterThreshold) {
          setHasEntered((prev) => {
            if (!prev) setIsFading(true)
            return true
          })
        }
      },
      {
        rootMargin: `-${headerHeightPx}px 0px 0px 0px`,
        threshold: [0, 0.15],
      }
    )

    observer.observe(cardEl)
    return () => observer.disconnect()
  }, [headerHeightPx, skipFade])

  useEffect(() => {
    if (!isFading) return
    const fallbackTimer = window.setTimeout(() => {
      setIsFading(false)
    }, 660)
    return () => window.clearTimeout(fallbackTimer)
  }, [isFading])

  const metrics = [
    {
      label: 'Listed Courses',
      value: program.listedCourses,
      detail: 'Core & Elective entries',
    },
    {
      label: 'Core Hours',
      value: program.coreHours,
      detail: 'Required credit hours',
    },
    {
      label: 'Elective Hours',
      value: program.electiveHours,
      detail: 'Specialized credit hours',
    },
  ]

  return (
    <section
      id="program-overview"
      aria-labelledby="overview-heading"
      className="overview-stage-padding mx-auto flex w-full max-w-[1160px] flex-1 flex-col justify-center"
    >
      <div
        ref={cardRef}
        onTransitionEnd={(event) => {
          if (event.target === event.currentTarget && event.propertyName === 'opacity') {
            setIsFading(false)
          }
        }}
        style={{
          opacity: skipFade || hasEntered ? 1 : 0,
          transition: skipFade
            ? 'none'
            : 'opacity 600ms cubic-bezier(0.22, 0.61, 0.36, 1)',
          willChange: isFading && !skipFade ? 'opacity' : 'auto',
        }}
        className="rounded-3xl border border-slate-400/14 bg-[#090e18]/85 p-7 shadow-[0_20px_60px_rgba(0,0,0,0.45)] sm:p-10 lg:p-12"
      >
        <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
          {/* Left editorial column */}
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full border border-[#2468ed]/30 bg-[#2468ed]/10 px-3 py-1 text-[11px] font-medium tracking-[0.14em] text-[#8bb4ff] uppercase">
              <span>{program.abbreviation}</span>
              <span className="text-slate-500">·</span>
              <span>Program Overview</span>
            </div>

            <h2
              id="overview-heading"
              className="mt-4 text-2xl font-semibold tracking-tight text-white sm:text-3xl"
            >
              {program.name}
            </h2>

            <p className="mt-4 text-sm leading-relaxed text-slate-300 sm:text-[15.5px]">
              {program.description}
            </p>
          </div>

          {/* Right metrics column */}
          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3 lg:col-span-5 lg:grid-cols-1">
            {metrics.map((metric) => (
              <div
                key={metric.label}
                className="flex items-center justify-between rounded-2xl border border-slate-400/12 bg-[#06090f]/80 px-5 py-4"
              >
                <div>
                  <div className="text-xs font-medium tracking-wider text-slate-400 uppercase">
                    {metric.label}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">{metric.detail}</div>
                </div>
                <div className="font-mono-code text-2xl font-semibold tracking-tight text-white sm:text-3xl">
                  {metric.value}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
