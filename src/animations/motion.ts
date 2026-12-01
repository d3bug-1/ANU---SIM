import type { Transition, Variants } from 'framer-motion'

export const EASE_PREMIUM: [number, number, number, number] = [0.22, 1, 0.36, 1]

export const TRANSITION_SMOOTH: Transition = {
  duration: 0.5,
  ease: EASE_PREMIUM,
}

export const TRANSITION_FAST: Transition = {
  duration: 0.28,
  ease: EASE_PREMIUM,
}

export const fadeUpVariants: Variants = {
  hidden: { opacity: 0, y: 12 },
  visible: (delay = 0) => ({
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.48,
      delay,
      ease: EASE_PREMIUM,
    },
  }),
}
