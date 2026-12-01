const DEFAULT_HEADER_HEIGHT_PX = 80

/**
 * Resolves the active `--header-height` CSS custom property in pixels.
 */
export function getHeaderHeightPx(): number {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return DEFAULT_HEADER_HEIGHT_PX
  }

  const root = document.documentElement
  const rootStyle = window.getComputedStyle(root)
  const rawValue = rootStyle.getPropertyValue('--header-height').trim()
  if (!rawValue) return DEFAULT_HEADER_HEIGHT_PX

  const parsed = Number.parseFloat(rawValue)
  if (!Number.isFinite(parsed) || parsed <= 0) return DEFAULT_HEADER_HEIGHT_PX

  if (rawValue.endsWith('rem')) {
    const rootFontSize = Number.parseFloat(rootStyle.fontSize) || 16
    return Math.round(parsed * rootFontSize)
  }

  return Math.round(parsed)
}

/**
 * Shared scroll-to-top navigation used by the header "Go back" action and floating BackToTop control.
 */
export function scrollToTop(reducedMotion: boolean): void {
  if (typeof window === 'undefined') return
  window.scrollTo({
    top: 0,
    behavior: reducedMotion ? 'auto' : 'smooth',
  })
}

/**
 * Smoothly scrolls to the program overview shell unless reduced motion is preferred.
 */
export function scrollToOverview(reducedMotion: boolean): void {
  if (typeof document === 'undefined') return
  const element = document.getElementById('overview-shell')
  if (!element) return
  element.scrollIntoView({
    behavior: reducedMotion ? 'auto' : 'smooth',
    block: 'start',
  })
}
