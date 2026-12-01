import { RotateCcw } from 'lucide-react'
import { forwardRef } from 'react'
import coinFaceUrl from '../../assets/anu-sim-coin-face.png'
import type { ExperiencePhase } from '../../types/curriculum'

export type HeroNavMode = 'overview' | 'go-back'

interface HeaderProps {
  university: string
  abbreviation: string
  phase: ExperiencePhase
  heroNavMode: HeroNavMode
  onCloseCurriculum: () => void
  onNavigateOverview: () => void
  onGoBackToTop: () => void
}

const NAV_LINK_CLASS =
  'relative inline-flex min-h-[44px] min-w-[44px] cursor-pointer items-center justify-center whitespace-nowrap px-2.5 text-[13px] font-medium tracking-wide text-slate-300 transition-colors duration-200 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5c94ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06090f] after:absolute after:bottom-2.5 after:left-2.5 after:right-2.5 after:h-px after:origin-center after:scale-x-0 after:bg-[#5c94ff]/80 after:transition-transform after:duration-200 hover:after:scale-x-100 motion-reduce:transition-none sm:px-3.5 sm:after:left-3.5 sm:after:right-3.5 lg:text-sm'

export const Header = forwardRef<HTMLElement, HeaderProps>(function Header(
  {
    university,
    abbreviation,
    phase,
    heroNavMode,
    onCloseCurriculum,
    onNavigateOverview,
    onGoBackToTop,
  },
  ref
) {
  const isExpanded = phase === 'opening' || phase === 'curriculum'
  const isTransitioning = phase === 'opening' || phase === 'closing'
  const isHeroGoBack = heroNavMode === 'go-back'

  return (
    <header
      ref={ref}
      className="site-header sticky top-0 z-30 border-b border-slate-400/10 bg-[#06090f]/80 backdrop-blur-xl"
    >
      <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="group flex min-h-[44px] items-center gap-3 rounded-lg pr-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5c94ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06090f] sm:gap-3.5"
        >
          <img
            src={coinFaceUrl}
            alt={`${university} ${abbreviation} emblem`}
            className="h-9 w-9 rounded-full ring-1 ring-slate-300/20 sm:h-10 sm:w-10 lg:h-11 lg:w-11"
          />
          <div className="flex flex-col leading-tight">
            <span className="text-xs font-semibold tracking-[0.14em] text-white uppercase sm:text-[13px] lg:text-sm">
              {abbreviation}
            </span>
            <span className="hidden text-[11.5px] text-slate-400 transition-colors duration-200 group-hover:text-slate-300 sm:inline lg:text-xs">
              {university}
            </span>
          </div>
        </a>

        <nav aria-label="Primary navigation" className="grid items-center justify-items-end">
          {/* Hero navigation slot: persistent single button swapping smoothly between Overview and Go back */}
          <div
            aria-hidden={isExpanded}
            className={`col-start-1 row-start-1 flex items-center justify-end transition-opacity duration-200 ease-out motion-reduce:transition-none ${
              isExpanded ? 'pointer-events-none opacity-0' : 'opacity-100'
            }`}
          >
            <button
              type="button"
              tabIndex={isExpanded ? -1 : 0}
              aria-label={isHeroGoBack ? 'Go back' : 'Overview'}
              onClick={isHeroGoBack ? onGoBackToTop : onNavigateOverview}
              className={NAV_LINK_CLASS}
            >
              <span className="inline-grid items-center justify-items-center">
                <span
                  aria-hidden={isHeroGoBack}
                  className={`col-start-1 row-start-1 transition-opacity duration-200 ease-out motion-reduce:transition-none ${
                    isHeroGoBack ? 'opacity-0' : 'opacity-100'
                  }`}
                >
                  Overview
                </span>
                <span
                  aria-hidden={!isHeroGoBack}
                  className={`col-start-1 row-start-1 transition-opacity duration-200 ease-out motion-reduce:transition-none ${
                    isHeroGoBack ? 'opacity-100' : 'opacity-0'
                  }`}
                >
                  Go back
                </span>
              </span>
            </button>
          </div>

          {/* Curriculum navigation slot: Overview + Go back return control */}
          <div
            aria-hidden={!isExpanded}
            className={`col-start-1 row-start-1 flex items-center gap-1 transition-opacity duration-200 ease-out motion-reduce:transition-none sm:gap-2 lg:gap-4 ${
              isExpanded ? 'opacity-100' : 'pointer-events-none opacity-0'
            }`}
          >
            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              onClick={onNavigateOverview}
              className={NAV_LINK_CLASS}
            >
              Overview
            </button>

            <button
              type="button"
              tabIndex={isExpanded ? 0 : -1}
              onClick={onCloseCurriculum}
              aria-busy={isTransitioning}
              className="ml-1 inline-flex min-h-[44px] shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#2468ed]/40 bg-[#2468ed]/12 px-3 py-2 text-xs font-medium text-[#8bb4ff] transition-colors duration-200 hover:border-[#5c94ff]/70 hover:bg-[#2468ed]/20 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5c94ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#06090f] sm:px-3.5 lg:text-[13px]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Go back</span>
            </button>
          </div>
        </nav>
      </div>
    </header>
  )
})
