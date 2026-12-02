export type SocialGroup = 'university' | 'developer'

export type SocialPlatform =
  | 'facebook'
  | 'instagram'
  | 'linkedin'
  | 'x'
  | 'youtube'
  | 'github'

export interface SocialLinkEntry {
  id: string
  platform: SocialPlatform
  label: string
  url: string
  group: SocialGroup
}

export interface AuthorCreditConfig {
  name: string
  portfolioUrl?: string
}

export const SOCIAL_PLACEHOLDER = 'TODO_ADD_URL'

export const AUTHOR_CREDIT: AuthorCreditConfig = {
  name: 'Mohamed Nady',
  portfolioUrl: 'https://0xd3bug.me/',
}

export function isConfiguredSocialUrl(url: string): boolean {
  const trimmed = url.trim()
  if (!trimmed || trimmed === SOCIAL_PLACEHOLDER) return false
  return /^https?:\/\//i.test(trimmed)
}

/**
 * Safely parses a configured URL via the URL constructor and returns the trimmed string
 * only if it is a valid https:// URL with a hostname; otherwise returns null without throwing.
 */
export function getValidHttpsUrl(url?: string | null): string | null {
  if (typeof url !== 'string') return null
  const trimmed = url.trim()
  if (!trimmed || trimmed === SOCIAL_PLACEHOLDER) return null
  try {
    const parsed = new URL(trimmed)
    if (parsed.protocol !== 'https:' || !parsed.hostname) return null
    return trimmed
  } catch {
    return null
  }
}

/**
 * Replace any "TODO_ADD_URL" with an https:// URL to display that social link in the footer.
 * Entries without a valid URL are automatically omitted so no broken links ever render.
 */
export const SOCIAL_LINKS: SocialLinkEntry[] = [
  // Alexandria National University official accounts
  {
    id: 'anu-facebook',
    platform: 'facebook',
    label: 'Alexandria National University on Facebook',
    url: SOCIAL_PLACEHOLDER,
    group: 'university',
  },
  {
    id: 'anu-instagram',
    platform: 'instagram',
    label: 'Alexandria National University on Instagram',
    url: SOCIAL_PLACEHOLDER,
    group: 'university',
  },
  {
    id: 'anu-linkedin',
    platform: 'linkedin',
    label: 'Alexandria National University on LinkedIn',
    url: SOCIAL_PLACEHOLDER,
    group: 'university',
  },
  {
    id: 'anu-x',
    platform: 'x',
    label: 'Alexandria National University on X',
    url: SOCIAL_PLACEHOLDER,
    group: 'university',
  },
  {
    id: 'anu-youtube',
    platform: 'youtube',
    label: 'Alexandria National University on YouTube',
    url: SOCIAL_PLACEHOLDER,
    group: 'university',
  },

  // Developer accounts (Mohamed)
  {
    id: 'dev-linkedin',
    platform: 'linkedin',
    label: 'Mohamed on LinkedIn',
    url: SOCIAL_PLACEHOLDER,
    group: 'developer',
  },
  {
    id: 'dev-github',
    platform: 'github',
    label: 'Mohamed on GitHub',
    url: SOCIAL_PLACEHOLDER,
    group: 'developer',
  },
  {
    id: 'dev-instagram',
    platform: 'instagram',
    label: 'Mohamed on Instagram',
    url: SOCIAL_PLACEHOLDER,
    group: 'developer',
  },
]
