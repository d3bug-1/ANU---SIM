import coinFaceUrl from '../../assets/anu-sim-coin-face.png'
import {
  AUTHOR_CREDIT,
  getValidHttpsUrl,
  isConfiguredSocialUrl,
  SOCIAL_LINKS,
  type SocialLinkEntry,
  type SocialPlatform,
} from '../../data/socials'
import type { ProgramMetadata } from '../../types/curriculum'

interface FooterProps {
  program: ProgramMetadata
}

function SocialIcon({ platform }: { platform: SocialPlatform }) {
  const common = {
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.65,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className: 'h-[18px] w-[18px]',
    'aria-hidden': true as const,
  }

  switch (platform) {
    case 'facebook':
      return (
        <svg {...common}>
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      )
    case 'instagram':
      return (
        <svg {...common}>
          <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
        </svg>
      )
    case 'linkedin':
      return (
        <svg {...common}>
          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
          <rect width="4" height="12" x="2" y="9" />
          <circle cx="4" cy="4" r="2" />
        </svg>
      )
    case 'x':
      return (
        <svg {...common}>
          <path d="M4 4l16 16" />
          <path d="M20 4L4 20" />
        </svg>
      )
    case 'youtube':
      return (
        <svg {...common}>
          <path d="M2.5 17a24.12 24.12 0 0 1 0-10 2 2 0 0 1 1.4-1.4 49.56 49.56 0 0 1 16.2 0A2 2 0 0 1 21.5 7a24.12 24.12 0 0 1 0 10 2 2 0 0 1-1.4 1.4 49.55 49.55 0 0 1-16.2 0A2 2 0 0 1 2.5 17" />
          <path d="m10 15 5-3-5-3v6z" />
        </svg>
      )
    case 'github':
      return (
        <svg {...common}>
          <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
          <path d="M9 18c-4.51 2-5-2-7-2" />
        </svg>
      )
  }
}

function SocialGroup({ label, links }: { label: string; links: SocialLinkEntry[] }) {
  return (
    <div role="group" aria-label={label} className="flex items-center">
      <ul className="flex items-center gap-[var(--space-1)]">
        {links.map((item) => (
          <li key={item.id}>
            <a
              href={item.url}
              target="_blank"
              rel="noopener noreferrer"
              aria-label={item.label}
              className="hover-brighten inline-flex h-11 w-11 items-center justify-center rounded-lg text-[var(--text-secondary)] transition-colors duration-200 focus-visible:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5c94ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#05080d] sm:h-10 sm:w-10 [@media(pointer:coarse)]:h-11 [@media(pointer:coarse)]:w-11"
            >
              <SocialIcon platform={item.platform} />
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

export function Footer({ program }: FooterProps) {
  const configuredLinks = SOCIAL_LINKS.filter((item) => isConfiguredSocialUrl(item.url))
  const universityLinks = configuredLinks.filter((item) => item.group === 'university')
  const developerLinks = configuredLinks.filter((item) => item.group === 'developer')
  const hasUniversity = universityLinks.length > 0
  const hasDeveloper = developerLinks.length > 0
  const hasSocials = hasUniversity || hasDeveloper
  const currentYear = new Date().getFullYear()
  const portfolioHref = getValidHttpsUrl(AUTHOR_CREDIT.portfolioUrl)

  return (
    <footer className="border-t border-[var(--border-subtle)] bg-[#05080d]/90">
      <div
        className="mx-auto flex max-w-[1440px] flex-col items-center justify-between gap-[var(--space-4)] px-4 pt-[var(--space-6)] pb-[calc(var(--space-6)+env(safe-area-inset-bottom,0px))] text-center sm:px-6 md:flex-row md:flex-wrap md:text-left lg:flex-nowrap lg:px-8 lg:pt-[var(--space-8)] lg:pb-[calc(var(--space-8)+env(safe-area-inset-bottom,0px))]"
      >
        {/* Left: university mark + two-line identity */}
        <div className="flex flex-col items-center gap-[var(--space-3)] sm:flex-row">
          <img
            src={coinFaceUrl}
            alt={`${program.university} ${program.abbreviation} crest`}
            className="h-7 w-7 shrink-0 rounded-full ring-1 ring-slate-300/20"
          />
          <div className="leading-snug">
            <p className="text-[13px] font-medium tracking-wide text-[var(--text-primary)]">
              {program.university}
            </p>
            <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
              {program.name} ({program.abbreviation})
            </p>
          </div>
        </div>

        {/* Right cluster: socials (when configured) + credit */}
        <div className="flex flex-col items-center gap-[var(--space-3)] sm:flex-row sm:flex-wrap sm:justify-center sm:gap-[var(--space-4)] lg:justify-end">
          {hasSocials && (
            <div className="flex flex-col items-center gap-[var(--space-2)] sm:flex-row sm:gap-[var(--space-3)]">
              {hasUniversity && (
                <SocialGroup label="University social links" links={universityLinks} />
              )}
              {hasUniversity && hasDeveloper && (
                <span
                  aria-hidden="true"
                  className="h-px w-10 bg-[var(--border-subtle)] sm:h-4 sm:w-px"
                />
              )}
              {hasDeveloper && (
                <SocialGroup label="Developer social links" links={developerLinks} />
              )}
            </div>
          )}

          {hasSocials && (
            <span
              aria-hidden="true"
              className="hidden h-4 w-px bg-[var(--border-subtle)] sm:block"
            />
          )}

          <p className="text-xs tracking-wide text-[var(--text-secondary)]">
            Designed &amp; developed by{' '}
            {portfolioHref ? (
              <a
                href={portfolioHref}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${AUTHOR_CREDIT.name}, portfolio (opens in a new tab)`}
                className="inline-block whitespace-nowrap rounded-[3px] px-[2px] -mx-[2px] py-[2px] -my-[2px] text-[var(--text-primary)]/90 underline decoration-transparent decoration-1 [text-underline-offset:3px] transition-[color,opacity,text-decoration-color] duration-150 ease-out motion-reduce:transition-none [@media(hover:hover)]:hover:text-[var(--text-primary)] [@media(hover:hover)]:hover:decoration-[#5c94ff]/85 focus-visible:text-[var(--text-primary)] focus-visible:decoration-[#5c94ff]/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5c94ff] focus-visible:ring-offset-2 focus-visible:ring-offset-[#05080d] [@media(pointer:coarse)]:py-[14px] [@media(pointer:coarse)]:-my-[14px]"
              >
                {AUTHOR_CREDIT.name}
              </a>
            ) : (
              AUTHOR_CREDIT.name
            )}{' '}
            · {currentYear}
          </p>
        </div>
      </div>
    </footer>
  )
}
