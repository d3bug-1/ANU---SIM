import { motion } from 'framer-motion'
import { ArrowDown } from 'lucide-react'
import { type RefObject, useLayoutEffect } from 'react'
import {
  applyControllerDomStyles,
  type CoinMotionController,
  type TransitionMode,
  updateMotionLayoutMetrics,
} from '../../animations/coinMotionController'
import { EASE_PREMIUM } from '../../animations/motion'
import type { ExperiencePhase, ProgramMetadata } from '../../types/curriculum'
import { UniversityCoin } from '../UniversityCoin/UniversityCoin'

interface HeroProps {
  program: ProgramMetadata
  phase: ExperiencePhase
  controllerRef: RefObject<CoinMotionController>
  heroSectionRef: RefObject<HTMLElement | null>
  coinAnchorRef: RefObject<HTMLDivElement | null>
  coinStageRef: RefObject<HTMLDivElement | null>
  heroCopyRef: RefObject<HTMLDivElement | null>
  coinButtonRef?: RefObject<HTMLButtonElement | null>
  onToggleExpand: () => void
  onTransitionComplete: (mode: TransitionMode) => void
  onCanvasReady?: () => void
  onNavigateOverview: () => void
}

export function Hero({
  program,
  phase,
  controllerRef,
  heroSectionRef,
  coinAnchorRef,
  coinStageRef,
  heroCopyRef,
  coinButtonRef,
  onToggleExpand,
  onTransitionComplete,
  onCanvasReady,
  onNavigateOverview,
}: HeroProps) {
  const isHeroResting = phase === 'hero'

  useLayoutEffect(() => {
    const ctrl = controllerRef.current
    ctrl.dom.coinStageEl = coinStageRef.current
    ctrl.dom.heroCopyEl = heroCopyRef.current
    updateMotionLayoutMetrics(ctrl, coinAnchorRef.current)
    applyControllerDomStyles(ctrl)
    return () => {
      ctrl.dom.coinStageEl = null
      ctrl.dom.heroCopyEl = null
    }
  }, [controllerRef, coinAnchorRef, coinStageRef, heroCopyRef])

  return (
    <section
      ref={heroSectionRef}
      id="top"
      aria-label="Alexandria National University SIM Coin"
      className="hero-viewport-height relative mx-auto flex w-full max-w-[1440px] scroll-mt-[var(--header-height)] flex-col items-center justify-center px-4 py-3 sm:px-6 sm:py-6 lg:px-8 [@media(max-height:520px)]:py-2"
    >
      {/* Unified Hero Composition: Coin + Title + SIM Branding + Overview Control */}
      <div ref={coinAnchorRef} className="pointer-events-none relative z-[26] w-full">
        <div ref={coinStageRef} className="pointer-events-none w-full">
          <UniversityCoin
            phase={phase}
            controllerRef={controllerRef}
            onToggle={onToggleExpand}
            onTransitionComplete={onTransitionComplete}
            onCanvasReady={onCanvasReady}
            buttonRef={coinButtonRef}
          />
        </div>
      </div>

      {/* Hero Editorial Typography: stays in flow so Hero height never shifts across phases */}
      <div
        ref={heroCopyRef}
        aria-hidden={!isHeroResting}
        className={`flex max-w-2xl flex-col items-center text-center ${
          isHeroResting ? '' : 'pointer-events-none select-none'
        }`}
      >
        <div className="flex flex-col items-center pt-1.5 pb-4 sm:pt-2.5 sm:pb-6 md:pb-8 [@media(max-height:520px)]:pt-0.5 [@media(max-height:520px)]:pb-1">
          <p className="text-[10.5px] font-medium tracking-[0.18em] text-[#7daaff] uppercase sm:text-xs sm:tracking-[0.26em]">
            {program.university}
          </p>

          <h1 className="mt-2.5 text-[22px] font-semibold tracking-tight text-white sm:mt-3 sm:text-4xl [@media(max-height:520px)]:mt-1 [@media(max-height:520px)]:text-xl">
            {program.name}
          </h1>

          {/* Subtle center-outward SIM brand signature */}
          <div className="mt-3.5 flex items-center justify-center gap-3.5 sm:mt-4 sm:gap-5 [@media(max-height:520px)]:mt-2">
            <motion.span
              aria-hidden="true"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{
                scaleX: 1,
                opacity: 1,
                transition: { duration: 0.55, delay: 0.14, ease: EASE_PREMIUM },
              }}
              style={{ transformOrigin: 'right center' }}
              className="h-px w-10 bg-gradient-to-r from-transparent via-slate-400/35 to-[#5c94ff]/60 sm:w-20"
            />
            <motion.span
              initial={{ opacity: 0 }}
              animate={{
                opacity: 1,
                transition: { duration: 0.45, delay: 0.08, ease: EASE_PREMIUM },
              }}
              className="text-xs font-medium tracking-[0.34em] text-slate-200 uppercase sm:text-sm"
            >
              {program.abbreviation}
            </motion.span>
            <motion.span
              aria-hidden="true"
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{
                scaleX: 1,
                opacity: 1,
                transition: { duration: 0.55, delay: 0.14, ease: EASE_PREMIUM },
              }}
              style={{ transformOrigin: 'left center' }}
              className="h-px w-10 bg-gradient-to-l from-transparent via-slate-400/35 to-[#5c94ff]/60 sm:w-20"
            />
          </div>

          {/* Single understated Overview navigation control */}
          <button
            type="button"
            tabIndex={isHeroResting ? 0 : -1}
            onClick={onNavigateOverview}
            className="group mt-5 inline-flex cursor-pointer items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-medium tracking-[0.22em] text-slate-400 uppercase transition-colors duration-300 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5c94ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06090f] sm:mt-7 sm:text-xs [@media(max-height:520px)]:mt-2"
          >
            <span>Overview</span>
            <ArrowDown
              aria-hidden="true"
              className="h-3.5 w-3.5 text-[#5c94ff]/80 transition-transform duration-300 group-hover:translate-y-0.5 group-hover:text-[#5c94ff]"
            />
          </button>
        </div>
      </div>
    </section>
  )
}
