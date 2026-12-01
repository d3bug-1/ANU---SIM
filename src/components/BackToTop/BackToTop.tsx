import { ArrowUp } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import type { ExperiencePhase } from '../../types/curriculum'
import { scrollToTop } from '../../utils/scrollNavigation'

interface BackToTopProps {
  phase: ExperiencePhase
  reducedMotion: boolean
  observeTargetId?: string
}

const FOOTER_CLEARANCE_PX = 24

export function BackToTop({
  phase,
  reducedMotion,
  observeTargetId = 'overview-shell',
}: BackToTopProps) {
  const [hasScrolledPastHero, setHasScrolledPastHero] = useState(false)
  const [footerLiftPx, setFooterLiftPx] = useState(0)

  // Detect scrolling past the hero cleanly without polling scroll offsets while in hero
  useEffect(() => {
    const target = document.getElementById(observeTargetId)
    if (!target || typeof IntersectionObserver === 'undefined') return

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        setHasScrolledPastHero(entry.isIntersecting && entry.intersectionRatio >= 0.12)
      },
      {
        threshold: [0, 0.12, 0.25],
      }
    )

    observer.observe(target)
    return () => observer.disconnect()
  }, [observeTargetId])

  const measureFooterOverlap = useCallback((footerEl: HTMLElement) => {
    const rect = footerEl.getBoundingClientRect()
    const overlap = Math.max(0, window.innerHeight - rect.top)
    setFooterLiftPx((prev) => (Math.abs(prev - overlap) < 0.5 ? prev : overlap))
  }, [])

  // Clamp dynamically above the footer using IntersectionObserver + ResizeObserver
  useEffect(() => {
    const footerEl = document.querySelector('footer')
    if (!footerEl) return

    let rafId: number | null = null
    let isFooterVisible = false

    const scheduleMeasure = () => {
      if (rafId !== null) return
      rafId = window.requestAnimationFrame(() => {
        rafId = null
        measureFooterOverlap(footerEl)
      })
    }

    const onScrollOrResize = () => {
      if (isFooterVisible) scheduleMeasure()
    }

    let io: IntersectionObserver | undefined
    if (typeof IntersectionObserver !== 'undefined') {
      io = new IntersectionObserver(
        (entries) => {
          const entry = entries[0]
          if (!entry) return
          isFooterVisible = entry.isIntersecting
          if (entry.isIntersecting) {
            scheduleMeasure()
          } else {
            setFooterLiftPx(0)
          }
        },
        { threshold: 0 }
      )
      io.observe(footerEl)
    }

    let ro: ResizeObserver | undefined
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        if (isFooterVisible) scheduleMeasure()
      })
      ro.observe(footerEl)
    }

    window.addEventListener('scroll', onScrollOrResize, { passive: true })
    window.addEventListener('resize', onScrollOrResize, { passive: true })

    return () => {
      io?.disconnect()
      ro?.disconnect()
      window.removeEventListener('scroll', onScrollOrResize)
      window.removeEventListener('resize', onScrollOrResize)
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId)
      }
    }
  }, [measureFooterOverlap])

  // Hide while in hero or when the curriculum experience is active to prevent collisions
  const isVisible = phase === 'hero' && hasScrolledPastHero

  const handleScrollToTop = () => {
    scrollToTop(reducedMotion)
  }

  return (
    <button
      type="button"
      onClick={handleScrollToTop}
      aria-label="Back to top"
      aria-hidden={!isVisible}
      tabIndex={isVisible ? 0 : -1}
      style={{
        right: 'max(clamp(16px, 2.5vw, 40px), env(safe-area-inset-right, 0px))',
        bottom: `calc(${FOOTER_CLEARANCE_PX + footerLiftPx}px + env(safe-area-inset-bottom, 0px))`,
      }}
      className={`group fixed z-30 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--border-subtle)] bg-[#0a101c]/82 text-[#7daaff] shadow-[0_8px_24px_rgba(0,0,0,0.42)] backdrop-blur-md transition-[opacity,transform,border-color,background-color,color] ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5c94ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06090f] sm:h-12 sm:w-12 [@media(hover:hover)]:hover:border-[#5c94ff]/55 [@media(hover:hover)]:hover:bg-[#0f192d]/90 [@media(hover:hover)]:hover:text-[var(--text-primary)] ${
        reducedMotion ? 'duration-0' : 'duration-200'
      } ${
        isVisible
          ? 'pointer-events-auto translate-y-0 cursor-pointer opacity-100'
          : 'pointer-events-none translate-y-2 opacity-0'
      }`}
    >
      <ArrowUp
        aria-hidden="true"
        className="h-4 w-4 transition-transform duration-200 [@media(hover:hover)]:group-hover:-translate-y-0.5"
      />
    </button>
  )
}
