// @vitest-environment jsdom
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { getCurriculumData } from '../../utils/curriculumData'

describe('Footer social links rendering', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(async () => {
    await act(async () => {
      root.unmount()
    })
    container.remove()
    vi.resetModules()
  })

  it('renders university and developer groups with divider and safe external links when URLs are configured', async () => {
    vi.doMock('../../data/socials', () => ({
      SOCIAL_PLACEHOLDER: 'TODO_ADD_URL',
      AUTHOR_CREDIT: { name: 'Mohamed Nady', portfolioUrl: 'https://0xd3bug.me/' },
      getValidHttpsUrl: (url?: string | null) =>
        typeof url === 'string' && /^https:\/\//i.test(url.trim()) ? url.trim() : null,
      isConfiguredSocialUrl: (url: string) => /^https?:\/\//i.test(url),
      SOCIAL_LINKS: [
        {
          id: 'anu-ig',
          platform: 'instagram',
          label: 'Alexandria National University on Instagram',
          url: 'https://instagram.com/example-anu',
          group: 'university',
        },
        {
          id: 'anu-broken',
          platform: 'x',
          label: 'Unconfigured link',
          url: 'TODO_ADD_URL',
          group: 'university',
        },
        {
          id: 'dev-gh',
          platform: 'github',
          label: 'Mohamed on GitHub',
          url: 'https://github.com/example-dev',
          group: 'developer',
        },
      ],
    }))

    const { Footer } = await import('./Footer')
    const { program } = getCurriculumData()

    await act(async () => {
      root.render(<Footer program={program} />)
    })

    const socialLinks = Array.from(
      container.querySelectorAll('[aria-label$="social links"] a[target="_blank"]')
    )
    expect(socialLinks).toHaveLength(2)

    expect(socialLinks[0].getAttribute('aria-label')).toBe(
      'Alexandria National University on Instagram'
    )
    expect(socialLinks[0].getAttribute('rel')).toBe('noopener noreferrer')
    expect(socialLinks[1].getAttribute('aria-label')).toBe('Mohamed on GitHub')
    expect(socialLinks[1].getAttribute('rel')).toBe('noopener noreferrer')

    const portfolioLink = container.querySelector('a[href="https://0xd3bug.me/"]')
    expect(portfolioLink).not.toBeNull()
    expect(portfolioLink?.textContent).toBe('Mohamed Nady')
    expect(portfolioLink?.getAttribute('target')).toBe('_blank')
    expect(portfolioLink?.getAttribute('rel')).toBe('noopener noreferrer')
    expect(portfolioLink?.getAttribute('aria-label')).toBe(
      'Mohamed Nady, portfolio (opens in a new tab)'
    )

    expect(
      container.querySelector('[aria-label="University social links"]')
    ).not.toBeNull()
    expect(
      container.querySelector('[aria-label="Developer social links"]')
    ).not.toBeNull()
    expect(container.textContent).toContain('Designed & developed by Mohamed Nady')
    expect(container.textContent).not.toContain('Back to top')
    expect(container.textContent).not.toContain('60 Listed Courses')
  })

  it('omits empty group and stray divider when only one social group is configured', async () => {
    vi.resetModules()
    vi.doMock('../../data/socials', () => ({
      SOCIAL_PLACEHOLDER: 'TODO_ADD_URL',
      AUTHOR_CREDIT: { name: 'Mohamed Nady', portfolioUrl: undefined },
      getValidHttpsUrl: () => null,
      isConfiguredSocialUrl: (url: string) => /^https?:\/\//i.test(url),
      SOCIAL_LINKS: [
        {
          id: 'dev-gh',
          platform: 'github',
          label: 'Mohamed on GitHub',
          url: 'https://github.com/example-dev',
          group: 'developer',
        },
      ],
    }))

    const { Footer } = await import('./Footer')
    const { program } = getCurriculumData()

    await act(async () => {
      root.render(<Footer program={program} />)
    })

    expect(
      container.querySelector('[aria-label="University social links"]')
    ).toBeNull()
    expect(
      container.querySelector('[aria-label="Developer social links"]')
    ).not.toBeNull()
    // Exactly one hairline before credit, zero extra divider between groups
    expect(container.querySelectorAll('footer span[aria-hidden="true"]')).toHaveLength(1)
    // Missing portfolioUrl renders plain name cleanly without an anchor
    expect(container.querySelector('p a')).toBeNull()
    expect(container.textContent).toContain('Designed & developed by Mohamed Nady')
  })

  it('validates portfolio URL safely with getValidHttpsUrl and omits link on invalid or non-https URLs', async () => {
    const actualSocials = await vi.importActual<typeof import('../../data/socials')>(
      '../../data/socials'
    )
    expect(actualSocials.getValidHttpsUrl('https://0xd3bug.me/')).toBe('https://0xd3bug.me/')
    expect(actualSocials.getValidHttpsUrl(undefined)).toBeNull()
    expect(actualSocials.getValidHttpsUrl('')).toBeNull()
    expect(actualSocials.getValidHttpsUrl('TODO_ADD_URL')).toBeNull()
    expect(actualSocials.getValidHttpsUrl('http://0xd3bug.me/')).toBeNull()
    expect(actualSocials.getValidHttpsUrl('javascript:alert(1)')).toBeNull()
    expect(actualSocials.getValidHttpsUrl('not a valid url')).toBeNull()

    vi.resetModules()
    vi.doMock('../../data/socials', () => ({
      SOCIAL_PLACEHOLDER: 'TODO_ADD_URL',
      AUTHOR_CREDIT: { name: 'Mohamed Nady', portfolioUrl: 'http://insecure.invalid' },
      getValidHttpsUrl: actualSocials.getValidHttpsUrl,
      isConfiguredSocialUrl: actualSocials.isConfiguredSocialUrl,
      SOCIAL_LINKS: [],
    }))

    const { Footer } = await import('./Footer')
    const { program } = getCurriculumData()

    await act(async () => {
      root.render(<Footer program={program} />)
    })

    expect(container.querySelector('footer a')).toBeNull()
    expect(container.textContent).toContain('Designed & developed by Mohamed Nady')
  })
})
