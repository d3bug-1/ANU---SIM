// @vitest-environment jsdom
import { describe, expect, it, vi, afterEach, beforeEach } from 'vitest'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import {
  CLOSING_TOTAL_MS,
  computeCloseTargetYaw,
  computeOpenTargetYaw,
  evalVelocityMatchedFlip,
  OPENING_TOTAL_MS,
} from './animations/coinMotionController'
import App from './App'
import { isConfiguredSocialUrl, SOCIAL_LINKS, SOCIAL_PLACEHOLDER } from './data/socials'
import { COIN_HERO_SCALE } from './three/CoinGeometry/useCoinGeometries'

class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}

type ObserverCallback = (entries: IntersectionObserverEntry[]) => void

const observerCallbacks = new Map<Element, ObserverCallback>()

class MockIntersectionObserver {
  private cb: ObserverCallback
  constructor(cb: ObserverCallback) {
    this.cb = cb
  }
  observe(el: Element) {
    observerCallbacks.set(el, this.cb)
  }
  unobserve(el: Element) {
    observerCallbacks.delete(el)
  }
  disconnect() {}
}

describe('App branding, Overview navigation, coin affordance, Footer, and state machine', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    vi.useFakeTimers()
    observerCallbacks.clear()
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    globalThis.ResizeObserver = MockResizeObserver as unknown as typeof ResizeObserver
    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver
    window.scrollTo = vi.fn()
    Element.prototype.scrollIntoView = vi.fn()
    window.history.replaceState(null, '', '/')
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))

    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
    vi.useRealTimers()
  })

  it('uses COIN_HERO_SCALE = 1.05 and displays refined Footer without placeholder social links', async () => {
    expect(COIN_HERO_SCALE).toBe(1.05)

    await act(async () => {
      root.render(<App />)
    })

    const footer = container.querySelector('footer')
    expect(footer).not.toBeNull()
    expect(footer?.textContent).toContain('Alexandria National University')
    expect(footer?.textContent).toContain('Software Industry & Multimedia (SIM)')
    expect(footer?.textContent).toContain('Designed & developed by Mohamed Nady')
    expect(footer?.textContent).not.toContain('Back to top')
    expect(footer?.textContent).not.toContain('60 Listed Courses')

    expect(SOCIAL_LINKS.length).toBeGreaterThan(0)
    expect(isConfiguredSocialUrl(SOCIAL_PLACEHOLDER)).toBe(false)
    expect(isConfiguredSocialUrl('https://github.com/example')).toBe(true)
    expect(footer?.querySelectorAll('[aria-label$="social links"] a').length).toBe(0)
    const portfolioAnchor = footer?.querySelector('a[href="https://0xd3bug.me/"]')
    expect(portfolioAnchor).not.toBeNull()
    expect(portfolioAnchor?.textContent).toBe('Mohamed Nady')
    expect(portfolioAnchor?.getAttribute('target')).toBe('_blank')
    expect(portfolioAnchor?.getAttribute('rel')).toBe('noopener noreferrer')
  })

  it('supports #overview hash on initial load and manages focus across open/close', async () => {
    window.history.replaceState(null, '', '#overview')

    await act(async () => {
      root.render(<App />)
    })
    await act(async () => {
      vi.advanceTimersByTime(32)
    })

    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    })

    const getCoinButton = () =>
      container.querySelector(
        'button[aria-label*="interactive curriculum"]'
      ) as HTMLButtonElement | null

    await act(async () => {
      getCoinButton()?.click()
    })
    await act(async () => {
      vi.advanceTimersByTime(OPENING_TOTAL_MS + 40)
    })

    const treeSection = container.querySelector(
      'section[aria-label="Course Pre-requisite Diagram for Software Industry and Multimedia"]'
    )
    expect(document.activeElement).toBe(treeSection)

    await act(async () => {
      getCoinButton()?.click()
    })
    await act(async () => {
      vi.advanceTimersByTime(CLOSING_TOTAL_MS + 40)
    })

    expect(document.activeElement).toBe(getCoinButton())
  })

  it('shows standalone BackToTop only when Overview is in view during hero phase and scrolls to top', async () => {
    await act(async () => {
      root.render(<App />)
    })

    const getBackToTop = () =>
      container.querySelector(
        'button[aria-label="Back to top"]'
      ) as HTMLButtonElement | null

    expect(getBackToTop()?.getAttribute('aria-hidden')).toBe('true')
    expect(getBackToTop()?.tabIndex).toBe(-1)
    expect(getBackToTop()?.style.right).toContain('clamp(16px, 2.5vw, 40px)')

    await act(async () => {
      const overviewShell = container.querySelector('#overview-shell')
      expect(overviewShell).not.toBeNull()
      observerCallbacks.get(overviewShell!)?.([
        {
          isIntersecting: true,
          intersectionRatio: 0.45,
        } as IntersectionObserverEntry,
      ])
    })

    const backToTopBtn = getBackToTop()
    expect(backToTopBtn?.getAttribute('aria-hidden')).toBe('false')
    expect(backToTopBtn?.tabIndex).toBe(0)

    await act(async () => {
      backToTopBtn?.click()
    })
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })

    const coinBtn = container.querySelector(
      'button[aria-label*="interactive curriculum"]'
    ) as HTMLButtonElement | null
    await act(async () => {
      coinBtn?.click()
    })
    expect(getBackToTop()?.getAttribute('aria-hidden')).toBe('true')
    expect(getBackToTop()?.tabIndex).toBe(-1)
    expect(getBackToTop()?.style.right).toContain('clamp(16px, 2.5vw, 40px)')
  })

  it('displays exact SIM branding, Overview control, and enforces monotonic open/close + ignore interrupt policy across 20 cycles', async () => {
    await act(async () => {
      root.render(<App />)
    })

    const hero = container.querySelector('#top')
    expect(hero).not.toBeNull()
    expect(hero?.textContent).toContain('Software Industry & Multimedia')
    expect(hero?.textContent).toContain('SIM')
    expect(container.textContent).not.toContain('OSIM')
    expect(container.textContent).not.toContain('Click the coin to reveal curriculum')

    // Math invariants for single-arrival flip and velocity-matched monotonic curve
    for (let m0 = 0; m0 <= 2.5; m0 += 0.25) {
      let prev = 0
      for (let i = 1; i <= 100; i++) {
        const val = evalVelocityMatchedFlip(i / 100, m0)
        expect(val).toBeGreaterThanOrEqual(prev - 1e-12)
        expect(val).toBeLessThanOrEqual(1 + 1e-12)
        prev = val
      }
      expect(prev).toBeCloseTo(1, 8)
    }
    const openYaw = computeOpenTargetYaw(0.35)
    expect(openYaw).toBeCloseTo(Math.PI, 8)
    expect(computeCloseTargetYaw(openYaw)).toBeCloseTo(0.35, 8)

    const heroOverviewBtn = hero?.querySelector(
      'button:not([aria-label*="curriculum"])'
    ) as HTMLButtonElement | null
    expect(heroOverviewBtn?.textContent).toContain('Overview')
    await act(async () => {
      heroOverviewBtn?.click()
    })
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledWith({
      behavior: 'smooth',
      block: 'start',
    })

    const getCoinButton = () =>
      container.querySelector(
        'button[aria-label*="interactive curriculum"]'
      ) as HTMLButtonElement | null

    // Ignore triggers during active opening (10 rapid triggers collapse to a single clean open)
    await act(async () => {
      for (let i = 0; i < 10; i++) {
        getCoinButton()?.click()
      }
    })
    expect(getCoinButton()?.getAttribute('aria-busy')).toBe('true')
    await act(async () => {
      vi.advanceTimersByTime(250)
      getCoinButton()?.click()
    })
    expect(getCoinButton()?.getAttribute('aria-busy')).toBe('true')
    await act(async () => {
      vi.advanceTimersByTime(OPENING_TOTAL_MS)
    })
    expect(getCoinButton()?.getAttribute('aria-busy')).toBe('false')
    expect(container.textContent).toContain('Computer Programming')
    expect(container.textContent).toContain('Faculty Requirements')
    expect(container.textContent).toContain('36 Hr.')
    expect(container.querySelectorAll('button[data-course-id]').length).toBe(60)
    expect(container.querySelectorAll('[data-diagram-node-id]').length).toBe(64)

    // Keyboard & SelectionBar check: select Computer Programming, verify SelectionBar + Escape flow
    const compProgBtn = container.querySelector(
      'button[data-course-id="4170108N"]'
    ) as HTMLButtonElement | null
    expect(compProgBtn).not.toBeNull()
    await act(async () => {
      compProgBtn?.click()
    })
    expect(container.querySelector('aside[aria-label*="Computer Programming"]')).not.toBeNull()

    // First Escape clears selection while keeping Diagram open
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(container.querySelector('aside[aria-label*="Computer Programming"]')).toBeNull()
    expect(container.textContent).toContain('Computer Programming')

    // Second Escape closes back to hero
    await act(async () => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    await act(async () => {
      vi.advanceTimersByTime(CLOSING_TOTAL_MS + 40)
    })
    expect(hero?.textContent).toContain('SIM')

    // 20 consecutive complete cycles with invariant Hero viewport height class & scroll lock
    for (let cycle = 0; cycle < 20; cycle++) {
      expect(hero?.className).toContain('hero-viewport-height')
      await act(async () => {
        getCoinButton()?.click()
      })
      expect(hero?.className).toContain('hero-viewport-height')
      await act(async () => {
        vi.advanceTimersByTime(OPENING_TOTAL_MS + 40)
      })
      expect(hero?.className).toContain('hero-viewport-height')
      expect(container.querySelectorAll('button[data-course-id]').length).toBe(60)
      expect(document.documentElement.style.overflow).toBe('hidden')

      await act(async () => {
        getCoinButton()?.click()
      })
      expect(hero?.className).toContain('hero-viewport-height')
      await act(async () => {
        vi.advanceTimersByTime(CLOSING_TOTAL_MS + 40)
      })
      expect(hero?.className).toContain('hero-viewport-height')
      expect(hero?.textContent).toContain('SIM')
      expect(document.documentElement.style.overflow).toBe('')
    }
  })

  it('refines Header navigation across hero scroll hysteresis and curriculum close-to-overview flow while preserving button focus', async () => {
    await act(async () => {
      root.render(<App />)
    })

    const header = container.querySelector('header')
    expect(header).not.toBeNull()
    expect(header?.textContent).not.toContain('Curriculum')
    expect(header?.textContent).not.toContain('Return to Coin')
    expect(header?.textContent).not.toContain('Reset')

    const nav = header?.querySelector('nav')
    const heroSlot = nav?.children[0] as HTMLElement | undefined
    const curriculumSlot = nav?.children[1] as HTMLElement | undefined
    expect(heroSlot?.getAttribute('aria-hidden')).toBe('false')
    expect(curriculumSlot?.getAttribute('aria-hidden')).toBe('true')

    const heroNavBtn = heroSlot?.querySelector('button') as HTMLButtonElement | null
    expect(heroNavBtn?.getAttribute('aria-label')).toBe('Overview')
    heroNavBtn?.focus()
    expect(document.activeElement).toBe(heroNavBtn)

    // Trigger Hero IntersectionObserver hysteresis: stays Overview in 0.45..0.55 deadband until < 0.45
    const heroEl = container.querySelector('#top')!
    const triggerHeroIO = async (ratio: number) => {
      await act(async () => {
        observerCallbacks.get(heroEl)?.([
          {
            isIntersecting: ratio > 0,
            intersectionRatio: ratio,
          } as IntersectionObserverEntry,
        ])
      })
    }

    await triggerHeroIO(0.5)
    expect(heroNavBtn?.getAttribute('aria-label')).toBe('Overview')

    await triggerHeroIO(0.4)
    expect(heroNavBtn?.getAttribute('aria-label')).toBe('Go back')
    // Single persistent button retains keyboard focus across scroll swaps
    expect(document.activeElement).toBe(heroNavBtn)

    // Deadband at 0.50 while coming back up keeps 'Go back'
    await triggerHeroIO(0.5)
    expect(heroNavBtn?.getAttribute('aria-label')).toBe('Go back')

    // Click 'Go back' in Hero state -> scrolls to top
    await act(async () => {
      heroNavBtn?.click()
    })
    expect(window.scrollTo).toHaveBeenCalledWith({ top: 0, behavior: 'smooth' })

    // Above 0.55 returns cleanly to 'Overview'
    await triggerHeroIO(0.6)
    expect(heroNavBtn?.getAttribute('aria-label')).toBe('Overview')
    expect(document.activeElement).toBe(heroNavBtn)

    // Open Curriculum -> Header swaps to Curriculum cluster with "Overview" + "Go back"
    const getCoinButton = () =>
      container.querySelector(
        'button[aria-label*="interactive curriculum"]'
      ) as HTMLButtonElement | null
    await act(async () => {
      getCoinButton()?.click()
    })
    await act(async () => {
      vi.advanceTimersByTime(OPENING_TOTAL_MS + 40)
    })

    expect(heroSlot?.getAttribute('aria-hidden')).toBe('true')
    expect(curriculumSlot?.getAttribute('aria-hidden')).toBe('false')
    const curriculumButtons = Array.from(curriculumSlot?.querySelectorAll('button') ?? [])
    expect(curriculumButtons.map((b) => b.textContent?.trim())).toEqual(['Overview', 'Go back'])

    // Clicking Overview during curriculum phase closes cleanly first, then scrolls to overview once settled
    const overviewCallCountBefore = (Element.prototype.scrollIntoView as ReturnType<typeof vi.fn>)
      .mock.calls.length
    await act(async () => {
      curriculumButtons[0].click()
    })
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(overviewCallCountBefore)
    await act(async () => {
      vi.advanceTimersByTime(CLOSING_TOTAL_MS + 40)
    })
    expect(Element.prototype.scrollIntoView).toHaveBeenCalledTimes(overviewCallCountBefore + 1)
    expect(heroSlot?.getAttribute('aria-hidden')).toBe('false')
  })

  it('fades Overview card via opacity-only IntersectionObserver with clean offscreen reset and reduced-motion bypass', async () => {
    await act(async () => {
      root.render(<App />)
    })

    const overviewCard = container.querySelector('#program-overview > div') as HTMLElement | null
    expect(overviewCard).not.toBeNull()
    expect(overviewCard?.style.opacity).toBe('0')
    expect(overviewCard?.style.transition).toContain('opacity 600ms')

    const triggerCardIO = async (isIntersecting: boolean, ratio: number) => {
      await act(async () => {
        observerCallbacks.get(overviewCard!)?.([
          {
            isIntersecting,
            intersectionRatio: ratio,
          } as IntersectionObserverEntry,
        ])
      })
    }

    await triggerCardIO(true, 0.2)
    expect(overviewCard?.style.opacity).toBe('1')
    expect(overviewCard?.style.willChange).toBe('opacity')

    // Never fades out while still partially in viewport
    await triggerCardIO(true, 0.05)
    expect(overviewCard?.style.opacity).toBe('1')

    // Resets only once completely outside viewport so next entry replays cleanly
    await triggerCardIO(false, 0)
    expect(overviewCard?.style.opacity).toBe('0')

    await triggerCardIO(true, 0.25)
    expect(overviewCard?.style.opacity).toBe('1')

    // Unmount and re-render under prefers-reduced-motion: reduce
    await act(async () => {
      root.unmount()
    })
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-reduced-motion: reduce)',
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }))
    root = createRoot(container)
    await act(async () => {
      root.render(<App />)
    })

    const reducedCard = container.querySelector('#program-overview > div') as HTMLElement | null
    expect(reducedCard?.style.opacity).toBe('1')
    expect(reducedCard?.style.transition).toBe('none')
  })
})
