import { COIN_DIMENSIONS, COIN_HERO_SCALE } from '../three/CoinGeometry/useCoinGeometries'
import type { ExperiencePhase } from '../types/curriculum'

export const TWO_PI = Math.PI * 2
export const COIN_HERO_REST_ANGLE = 0.35
export const COIN_DOCKED_SCALE = 0.84
export const COIN_IDLE_BASE_SPEED = 0.44
export const COIN_IDLE_HOVER_SPEED = 0.26
export const COIN_IDLE_RAMP_SEC = 0.6

// Hover affordance tuning (~140ms exponential response, subtle damped tilt toward pointer)
export const HOVER_DAMP_RATE = 14
export const HOVER_MAX_TILT_X = 0.095
export const HOVER_MAX_TILT_Y = 0.115

// Coarse-pointer one-time touch hint (~600ms gentle tilt after idle period)
export const TOUCH_HINT_DURATION_SEC = 0.62

// Minimum sweep before landing on a face-on angle so clicks near a face still execute a clean turn
const MIN_FLIP_SWEEP_RAD = Math.PI * 0.28

// Unified choreography durations (ms)
export const OPENING_COIN_MS = 950
export const OPENING_HERO_TEXT_MS = 280
export const OPENING_CURRICULUM_DELAY_MS = 500
export const OPENING_CURRICULUM_FADE_MS = 240
export const OPENING_TOTAL_MS = 1320

export const CLOSING_TREE_EXIT_MS = 280
export const CLOSING_COIN_DELAY_MS = 120
export const CLOSING_COIN_DURATION_MS = 950
export const CLOSING_HERO_TEXT_DELAY_MS = 700
export const CLOSING_HERO_TEXT_DURATION_MS = 350
export const CLOSING_TOTAL_MS = CLOSING_COIN_DELAY_MS + CLOSING_COIN_DURATION_MS // 1070 ms

export const REDUCED_MOTION_DURATION_MS = 200

export type TransitionMode = 'opening' | 'closing'

export interface CoinTransitionState {
  active: boolean
  mode: TransitionMode
  startMs: number
  totalDurationMs: number
  reducedMotion: boolean
  fromYaw: number
  toYaw: number
  m0: number
  fromX: number
  fromZ: number
  fromY: number
  fromScale: number
  toScale: number
  scrollTopAtStart: number
}

export interface CoinMotionController {
  phase: ExperiencePhase
  yaw: number
  rotX: number
  rotZ: number
  appliedRotX: number
  appliedRotY: number
  appliedRotZ: number
  scale: number
  translateY: number
  dockedTranslateY: number
  coinBottomPx: number
  stageHeightPx: number
  idleOmega: number
  idleRampElapsedSec: number
  tiltTimeSec: number
  hoverActive: boolean
  hoverTargetX: number
  hoverTargetY: number
  hoverTiltX: number
  hoverTiltY: number
  touchHintActive: boolean
  touchHintElapsedSec: number
  heroCopyOpacity: number
  heroCopyY: number
  curriculumOpacity: number
  lastTickNowMs: number
  transition: CoinTransitionState
  dom: {
    coinStageEl: HTMLElement | null
    heroCopyEl: HTMLElement | null
    curriculumOverlayEl: HTMLElement | null
  }
}

export function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

export function evalCubicIn(u: number): number {
  const c = clamp(u, 0, 1)
  return c * c * c
}

export function evalCubicOut(u: number): number {
  const c = clamp(u, 0, 1)
  const inv = 1 - c
  return 1 - inv * inv * inv
}

export function evalPower3InOut(u: number): number {
  const c = clamp(u, 0, 1)
  return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2
}

/**
 * Velocity-matched strictly monotonic polynomial spline on [0, 1]:
 *   s(0) = 0, s(0.5) = 0.5, s(1) = 1
 *   s'(0) = m0, s'(1) = 0, s''(1) = 0
 * Strictly increasing (s'(u) >= 0) across [0, 1] for all 0 <= m0 <= 4,
 * and reduces identically to C2 quintic smoothstep when m0 === 0.
 */
export function evalVelocityMatchedFlip(u: number, m0: number): number {
  const t = clamp(u, 0, 1)
  const m = clamp(m0, 0, 4)
  const inv = 1 - t
  const k1 = 3 - m
  const k2 = 6 + 2 * m
  return 1 - inv * inv * inv * (1 + k1 * t + k2 * t * t)
}

/**
 * Next face-on angle (k * PI) strictly ahead in the positive spin direction,
 * guaranteeing at least MIN_FLIP_SWEEP_RAD rotation and zero mid-flight second turn.
 */
export function computeOpenTargetYaw(fromYaw: number): number {
  const k = Math.ceil((fromYaw + MIN_FLIP_SWEEP_RAD) / Math.PI)
  return k * Math.PI
}

/**
 * Mirror return target in the negative spin direction landing on the exact
 * visual hero rest orientation (m * PI + COIN_HERO_REST_ANGLE).
 */
export function computeCloseTargetYaw(fromYaw: number): number {
  const m = Math.floor((fromYaw - MIN_FLIP_SWEEP_RAD - COIN_HERO_REST_ANGLE) / Math.PI)
  return m * Math.PI + COIN_HERO_REST_ANGLE
}

export function createCoinMotionController(): CoinMotionController {
  return {
    phase: 'hero',
    yaw: COIN_HERO_REST_ANGLE,
    rotX: 0,
    rotZ: 0,
    appliedRotX: 0,
    appliedRotY: COIN_HERO_REST_ANGLE,
    appliedRotZ: 0,
    scale: COIN_HERO_SCALE,
    translateY: 0,
    dockedTranslateY: -220,
    coinBottomPx: 256,
    stageHeightPx: 328,
    idleOmega: COIN_IDLE_BASE_SPEED,
    idleRampElapsedSec: COIN_IDLE_RAMP_SEC,
    tiltTimeSec: 0,
    hoverActive: false,
    hoverTargetX: 0,
    hoverTargetY: 0,
    hoverTiltX: 0,
    hoverTiltY: 0,
    touchHintActive: false,
    touchHintElapsedSec: 0,
    heroCopyOpacity: 1,
    heroCopyY: 0,
    curriculumOpacity: 0,
    lastTickNowMs: 0,
    transition: {
      active: false,
      mode: 'opening',
      startMs: 0,
      totalDurationMs: OPENING_TOTAL_MS,
      reducedMotion: false,
      fromYaw: COIN_HERO_REST_ANGLE,
      toYaw: Math.PI,
      m0: 0,
      fromX: 0,
      fromZ: 0,
      fromY: 0,
      fromScale: COIN_HERO_SCALE,
      toScale: COIN_DOCKED_SCALE,
      scrollTopAtStart: 0,
    },
    dom: {
      coinStageEl: null,
      heroCopyEl: null,
      curriculumOverlayEl: null,
    },
  }
}

/**
 * Single source of truth for the coin's curriculum-state docked position and
 * exact rendered lower outer bezel Y (CSS pixels relative to Header bottom).
 * Uses front-bezel perspective projection matching ResponsiveCamera + useCoinGeometries.
 */
export function updateMotionLayoutMetrics(
  ctrl: CoinMotionController,
  coinAnchorEl: HTMLElement | null
): void {
  if (!coinAnchorEl || typeof window === 'undefined') return
  const stageHeight = coinAnchorEl.offsetHeight
  const anchorTop = coinAnchorEl.offsetTop
  if (stageHeight <= 0) return

  const { radius, thickness, bevelRadius } = COIN_DIMENSIONS
  const outerBezelWorldRadius = (radius + bevelRadius * 0.28) * COIN_DOCKED_SCALE
  const frontBezelWorldZ = (thickness / 2 - bevelRadius * 0.78) * COIN_DOCKED_SCALE

  const cameraZ = window.innerWidth < 640 ? 6.5 : window.innerWidth < 1024 ? 5.85 : 5.35
  const halfTanFov = Math.tan((18 * Math.PI) / 180)
  const projectedRadiusPx =
    (stageHeight * 0.5 * outerBezelWorldRadius) / ((cameraZ - frontBezelWorldZ) * halfTanFov)
  const dockedDiameter = projectedRadiusPx * 2

  const dockTopGap = window.innerWidth < 640 ? 14 : 20
  const desiredCenterY = dockTopGap + projectedRadiusPx
  const restCenterY = anchorTop + stageHeight * 0.5

  ctrl.stageHeightPx = stageHeight
  ctrl.dockedTranslateY = desiredCenterY - restCenterY
  ctrl.coinBottomPx = Math.round((dockTopGap + dockedDiameter) * 100) / 100
  document.documentElement.style.setProperty('--coin-docked-bottom', `${ctrl.coinBottomPx}px`)
}

export function startOpeningTransition(
  ctrl: CoinMotionController,
  nowMs: number,
  reducedMotion: boolean
): void {
  // Fold active hover offset + any active coarse-pointer touch hint seamlessly into opening start
  const hintPitch = ctrl.touchHintActive
    ? Math.sin(clamp(ctrl.touchHintElapsedSec / TOUCH_HINT_DURATION_SEC, 0, 1) * Math.PI) * 0.085
    : 0
  const hintRoll = ctrl.touchHintActive
    ? Math.sin(clamp(ctrl.touchHintElapsedSec / TOUCH_HINT_DURATION_SEC, 0, 1) * Math.PI * 2) *
      Math.sin(clamp(ctrl.touchHintElapsedSec / TOUCH_HINT_DURATION_SEC, 0, 1) * Math.PI) *
      0.045
    : 0
  const currentYaw = ctrl.yaw + ctrl.hoverTiltY
  const currentX = ctrl.rotX + ctrl.hoverTiltX + hintPitch
  const currentZ = ctrl.rotZ + hintRoll
  ctrl.hoverActive = false
  ctrl.hoverTargetX = 0
  ctrl.hoverTargetY = 0
  ctrl.hoverTiltX = 0
  ctrl.hoverTiltY = 0
  ctrl.touchHintActive = false
  ctrl.touchHintElapsedSec = 0

  ctrl.phase = 'opening'
  ctrl.lastTickNowMs = -1

  if (reducedMotion) {
    ctrl.yaw = 0
    ctrl.rotX = 0
    ctrl.rotZ = 0
    ctrl.scale = COIN_DOCKED_SCALE
    ctrl.translateY = ctrl.dockedTranslateY
    ctrl.transition = {
      active: true,
      mode: 'opening',
      startMs: nowMs,
      totalDurationMs: REDUCED_MOTION_DURATION_MS,
      reducedMotion: true,
      fromYaw: 0,
      toYaw: 0,
      m0: 0,
      fromX: 0,
      fromZ: 0,
      fromY: ctrl.dockedTranslateY,
      fromScale: COIN_DOCKED_SCALE,
      toScale: COIN_DOCKED_SCALE,
      scrollTopAtStart: 0,
    }
    return
  }

  const toYaw = computeOpenTargetYaw(currentYaw)
  const deltaYaw = Math.max(0.001, toYaw - currentYaw)
  const v0 = Math.max(0, ctrl.idleOmega)
  const m0 = clamp((v0 * (OPENING_COIN_MS / 1000)) / deltaYaw, 0, 3)

  ctrl.transition = {
    active: true,
    mode: 'opening',
    startMs: nowMs,
    totalDurationMs: OPENING_TOTAL_MS,
    reducedMotion: false,
    fromYaw: currentYaw,
    toYaw,
    m0,
    fromX: currentX,
    fromZ: currentZ,
    fromY: 0,
    fromScale: COIN_HERO_SCALE,
    toScale: COIN_DOCKED_SCALE,
    scrollTopAtStart: 0,
  }
}

export function startClosingTransition(
  ctrl: CoinMotionController,
  nowMs: number,
  reducedMotion: boolean
): void {
  const currentScrollTop = ctrl.dom.curriculumOverlayEl?.scrollTop ?? 0
  ctrl.hoverActive = false
  ctrl.hoverTargetX = 0
  ctrl.hoverTargetY = 0
  ctrl.hoverTiltX = 0
  ctrl.hoverTiltY = 0
  ctrl.touchHintActive = false

  ctrl.phase = 'closing'
  ctrl.lastTickNowMs = -1

  if (reducedMotion) {
    ctrl.yaw = COIN_HERO_REST_ANGLE
    ctrl.rotX = 0
    ctrl.rotZ = 0
    ctrl.scale = COIN_HERO_SCALE
    ctrl.translateY = 0
    if (ctrl.dom.curriculumOverlayEl) {
      ctrl.dom.curriculumOverlayEl.scrollTop = 0
    }
    ctrl.transition = {
      active: true,
      mode: 'closing',
      startMs: nowMs,
      totalDurationMs: REDUCED_MOTION_DURATION_MS,
      reducedMotion: true,
      fromYaw: COIN_HERO_REST_ANGLE,
      toYaw: COIN_HERO_REST_ANGLE,
      m0: 0,
      fromX: 0,
      fromZ: 0,
      fromY: 0,
      fromScale: COIN_HERO_SCALE,
      toScale: COIN_HERO_SCALE,
      scrollTopAtStart: 0,
    }
    return
  }

  const fromYaw = ctrl.yaw
  const toYaw = computeCloseTargetYaw(fromYaw)

  const currentFromY = ctrl.dockedTranslateY - currentScrollTop
  // If scrolled deeply past the coin offscreen above the header, start smoothly right from above the header bar
  const clampedStartY = Math.max(-ctrl.stageHeightPx - 80, currentFromY)

  ctrl.transition = {
    active: true,
    mode: 'closing',
    startMs: nowMs,
    totalDurationMs: CLOSING_TOTAL_MS,
    reducedMotion: false,
    fromYaw,
    toYaw,
    m0: 0,
    fromX: ctrl.rotX,
    fromZ: ctrl.rotZ,
    fromY: clampedStartY,
    fromScale: ctrl.scale,
    toScale: COIN_HERO_SCALE,
    scrollTopAtStart: currentScrollTop,
  }
}

export function settleTransitionToEnd(ctrl: CoinMotionController, mode: TransitionMode): void {
  const tr = ctrl.transition
  tr.active = false

  if (mode === 'opening') {
    ctrl.phase = 'curriculum'
    ctrl.yaw = tr.toYaw
    ctrl.rotX = 0
    ctrl.rotZ = 0
    ctrl.appliedRotX = 0
    ctrl.appliedRotY = tr.toYaw
    ctrl.appliedRotZ = 0
    ctrl.scale = COIN_DOCKED_SCALE
    const scrollTop = ctrl.dom.curriculumOverlayEl?.scrollTop ?? 0
    ctrl.translateY = ctrl.dockedTranslateY - scrollTop
    ctrl.heroCopyOpacity = 0
    ctrl.heroCopyY = -8
    ctrl.curriculumOpacity = 1
  } else {
    ctrl.phase = 'hero'
    ctrl.yaw = tr.toYaw
    ctrl.rotX = 0
    ctrl.rotZ = 0
    ctrl.appliedRotX = 0
    ctrl.appliedRotY = tr.toYaw
    ctrl.appliedRotZ = 0
    ctrl.scale = COIN_HERO_SCALE
    ctrl.translateY = 0
    ctrl.idleOmega = 0
    ctrl.idleRampElapsedSec = 0
    ctrl.tiltTimeSec = 0
    ctrl.heroCopyOpacity = 1
    ctrl.heroCopyY = 0
    ctrl.curriculumOpacity = 0
  }
}

/**
 * Single-owner frame evaluation function: updates unwrapped coin yaw/tilt/scale/Y,
 * hero copy opacity/Y, and curriculum shell opacity/Y from one timestamp & delta.
 * Returns transition mode just completed if wall clock reached duration this frame.
 */
export function stepMotionController(
  ctrl: CoinMotionController,
  rawDeltaSec: number,
  nowMs: number,
  reducedMotion: boolean
): TransitionMode | null {
  // Deduplicate if both a fallback callback and R3F run inside the same millisecond tick
  if (nowMs === ctrl.lastTickNowMs && !ctrl.transition.active) {
    return null
  }
  ctrl.lastTickNowMs = nowMs

  const delta = clamp(rawDeltaSec, 0, 0.05)

  // Reduced-motion path: zero idle rotation, zero flip/travel, clean 200ms crossfade
  if (reducedMotion && !ctrl.transition.active) {
    const scrollTop = ctrl.dom.curriculumOverlayEl?.scrollTop ?? 0
    const expanded = ctrl.phase === 'curriculum' || ctrl.phase === 'opening'
    ctrl.yaw = expanded ? 0 : COIN_HERO_REST_ANGLE
    ctrl.rotX = 0
    ctrl.rotZ = 0
    ctrl.appliedRotX = 0
    ctrl.appliedRotY = ctrl.yaw
    ctrl.appliedRotZ = 0
    ctrl.idleOmega = 0
    ctrl.hoverTiltX = 0
    ctrl.hoverTiltY = 0
    ctrl.touchHintActive = false
    ctrl.scale = expanded ? COIN_DOCKED_SCALE : COIN_HERO_SCALE
    ctrl.translateY = expanded ? ctrl.dockedTranslateY - scrollTop : 0
    ctrl.heroCopyOpacity = expanded ? 0 : 1
    ctrl.heroCopyY = 0
    ctrl.curriculumOpacity = expanded ? 1 : 0
    return null
  }

  if (ctrl.transition.active && (ctrl.transition.reducedMotion || reducedMotion)) {
    const elapsedMs = Math.max(0, nowMs - ctrl.transition.startMs)
    const p = clamp(elapsedMs / ctrl.transition.totalDurationMs, 0, 1)
    if (ctrl.transition.mode === 'opening') {
      ctrl.yaw = 0
      ctrl.rotX = 0
      ctrl.rotZ = 0
      ctrl.appliedRotX = 0
      ctrl.appliedRotY = 0
      ctrl.appliedRotZ = 0
      ctrl.idleOmega = 0
      ctrl.scale = COIN_DOCKED_SCALE
      ctrl.translateY = ctrl.dockedTranslateY
      ctrl.heroCopyOpacity = 1 - p
      ctrl.heroCopyY = 0
      ctrl.curriculumOpacity = p
      if (p >= 1) {
        settleTransitionToEnd(ctrl, 'opening')
        return 'opening'
      }
    } else {
      ctrl.yaw = COIN_HERO_REST_ANGLE
      ctrl.rotX = 0
      ctrl.rotZ = 0
      ctrl.appliedRotX = 0
      ctrl.appliedRotY = COIN_HERO_REST_ANGLE
      ctrl.appliedRotZ = 0
      ctrl.idleOmega = 0
      ctrl.scale = COIN_HERO_SCALE
      ctrl.translateY = 0
      ctrl.heroCopyOpacity = p
      ctrl.heroCopyY = 0
      ctrl.curriculumOpacity = 1 - p
      if (p >= 1) {
        settleTransitionToEnd(ctrl, 'closing')
        return 'closing'
      }
    }
    return null
  }

  // Active opening timeline (0 - 1320 ms)
  if (ctrl.transition.active && ctrl.transition.mode === 'opening') {
    const tr = ctrl.transition
    const elapsedMs = Math.max(0, nowMs - tr.startMs)

    const coinU = clamp(elapsedMs / OPENING_COIN_MS, 0, 1)
    const yawEase = evalVelocityMatchedFlip(coinU, tr.m0)
    const motionEase = evalPower3InOut(coinU)

    ctrl.yaw = lerp(tr.fromYaw, tr.toYaw, yawEase)
    const bankArc = Math.sin(coinU * Math.PI) * 0.14
    ctrl.rotX = lerp(tr.fromX, 0, motionEase) + bankArc
    ctrl.rotZ = lerp(tr.fromZ, 0, motionEase)
    ctrl.appliedRotX = ctrl.rotX
    ctrl.appliedRotY = ctrl.yaw
    ctrl.appliedRotZ = ctrl.rotZ
    ctrl.scale = lerp(tr.fromScale, tr.toScale, motionEase)
    ctrl.translateY = lerp(tr.fromY, ctrl.dockedTranslateY, motionEase)

    // Hero text exit: 0 - 280 ms (opacity -> 0, y -> -8px, ease-in)
    const heroU = clamp(elapsedMs / OPENING_HERO_TEXT_MS, 0, 1)
    const heroEase = evalCubicIn(heroU)
    ctrl.heroCopyOpacity = 1 - heroEase
    ctrl.heroCopyY = lerp(0, -8, heroEase)

    // Curriculum overlay wrapper stays opacity 1 cleanly while internal Spine Tree stages fade in opacity-only
    ctrl.curriculumOpacity = 1

    if (elapsedMs >= tr.totalDurationMs) {
      settleTransitionToEnd(ctrl, 'opening')
      return 'opening'
    }
    return null
  }

  // Active closing timeline (0 - 1070 ms)
  if (ctrl.transition.active && ctrl.transition.mode === 'closing') {
    const tr = ctrl.transition
    const elapsedMs = Math.max(0, nowMs - tr.startMs)

    // Curriculum layer exit: 0 - 280 ms opacity fade out with zero positional shift
    const treeU = clamp(elapsedMs / CLOSING_TREE_EXIT_MS, 0, 1)
    ctrl.curriculumOpacity = 1 - evalCubicIn(treeU)

    // Coin return overlaps tree exit starting at 120 ms through 1070 ms
    const coinU = clamp((elapsedMs - CLOSING_COIN_DELAY_MS) / CLOSING_COIN_DURATION_MS, 0, 1)
    const coinEase = evalVelocityMatchedFlip(coinU, 0)
    const motionEase = evalPower3InOut(coinU)

    ctrl.yaw = lerp(tr.fromYaw, tr.toYaw, coinEase)
    const bankArc = Math.sin(coinU * Math.PI) * -0.14
    ctrl.rotX = lerp(tr.fromX, 0, motionEase) + bankArc
    ctrl.rotZ = lerp(tr.fromZ, 0, motionEase)
    ctrl.appliedRotX = ctrl.rotX
    ctrl.appliedRotY = ctrl.yaw
    ctrl.appliedRotZ = ctrl.rotZ
    ctrl.scale = lerp(tr.fromScale, COIN_HERO_SCALE, motionEase)
    ctrl.translateY = lerp(tr.fromY, 0, motionEase)

    // Hero text arrives with the landing coin: 700 - 1050 ms
    const heroU = clamp(
      (elapsedMs - CLOSING_HERO_TEXT_DELAY_MS) / CLOSING_HERO_TEXT_DURATION_MS,
      0,
      1
    )
    const heroEase = evalCubicOut(heroU)
    ctrl.heroCopyOpacity = heroEase
    ctrl.heroCopyY = lerp(8, 0, heroEase)

    if (elapsedMs >= tr.totalDurationMs) {
      settleTransitionToEnd(ctrl, 'closing')
      return 'closing'
    }
    return null
  }

  // Resting settled Curriculum state
  if (ctrl.phase === 'curriculum') {
    const scrollTop = ctrl.dom.curriculumOverlayEl?.scrollTop ?? 0
    ctrl.rotX = 0
    ctrl.rotZ = 0
    ctrl.appliedRotX = 0
    ctrl.appliedRotY = ctrl.yaw
    ctrl.appliedRotZ = 0
    ctrl.scale = COIN_DOCKED_SCALE
    ctrl.translateY = ctrl.dockedTranslateY - scrollTop
    ctrl.heroCopyOpacity = 0
    ctrl.heroCopyY = -8
    ctrl.curriculumOpacity = 1
    return null
  }

  // Resting Hero idle state: continuous unwrapped yaw with smooth 600ms 0 -> omega velocity ramp
  ctrl.idleRampElapsedSec = Math.min(COIN_IDLE_RAMP_SEC, ctrl.idleRampElapsedSec + delta)
  const rampU = ctrl.idleRampElapsedSec / COIN_IDLE_RAMP_SEC
  const rampFactor = 1 - (1 - rampU) * (1 - rampU) // easeOutQuad 0 -> 1

  const desiredBase = ctrl.hoverActive ? COIN_IDLE_HOVER_SPEED : COIN_IDLE_BASE_SPEED
  const targetOmega = desiredBase * rampFactor
  const speedAlpha = 1 - Math.exp(-8 * delta)
  ctrl.idleOmega = lerp(ctrl.idleOmega, targetOmega, speedAlpha)

  ctrl.yaw += delta * ctrl.idleOmega
  ctrl.tiltTimeSec += delta * rampFactor

  const targetX = Math.sin(ctrl.tiltTimeSec * 0.65) * 0.05 * rampFactor
  const targetZ = Math.sin(ctrl.tiltTimeSec * 0.48) * 0.02 * rampFactor
  const baseAlpha = 1 - Math.exp(-5 * delta)
  ctrl.rotX = lerp(ctrl.rotX, targetX, baseAlpha)
  ctrl.rotZ = lerp(ctrl.rotZ, targetZ, baseAlpha)

  const hoverAlpha = 1 - Math.exp(-HOVER_DAMP_RATE * delta)
  const desiredHoverX = ctrl.hoverActive ? -ctrl.hoverTargetY * HOVER_MAX_TILT_X : 0
  const desiredHoverY = ctrl.hoverActive ? ctrl.hoverTargetX * HOVER_MAX_TILT_Y : 0
  ctrl.hoverTiltX = lerp(ctrl.hoverTiltX, desiredHoverX, hoverAlpha)
  ctrl.hoverTiltY = lerp(ctrl.hoverTiltY, desiredHoverY, hoverAlpha)

  let hintPitch = 0
  let hintRoll = 0
  if (ctrl.touchHintActive) {
    ctrl.touchHintElapsedSec += delta
    const p = clamp(ctrl.touchHintElapsedSec / TOUCH_HINT_DURATION_SEC, 0, 1)
    const env = Math.sin(p * Math.PI)
    hintPitch = env * 0.085
    hintRoll = Math.sin(p * TWO_PI) * env * 0.045
    if (p >= 1) {
      ctrl.touchHintActive = false
      ctrl.touchHintElapsedSec = 0
    }
  }

  ctrl.appliedRotX = ctrl.rotX + ctrl.hoverTiltX + hintPitch
  ctrl.appliedRotY = ctrl.yaw + ctrl.hoverTiltY
  ctrl.appliedRotZ = ctrl.rotZ + hintRoll
  ctrl.scale = COIN_HERO_SCALE
  ctrl.translateY = 0
  ctrl.heroCopyOpacity = 1
  ctrl.heroCopyY = 0
  ctrl.curriculumOpacity = 0

  return null
}

/**
 * Push GPU-only DOM transforms and opacity directly to registered containers
 * without React re-renders. Manages `will-change` only during active transitions.
 */
export function applyControllerDomStyles(ctrl: CoinMotionController): void {
  const isTransitioning = ctrl.phase === 'opening' || ctrl.phase === 'closing'
  const willChangeTransformOpacity = isTransitioning ? 'transform, opacity' : ''
  const willChangeTransform = isTransitioning ? 'transform' : ''

  const { coinStageEl, heroCopyEl, curriculumOverlayEl } = ctrl.dom

  if (coinStageEl) {
    coinStageEl.style.willChange = willChangeTransform
    coinStageEl.style.transform = `translate3d(0, ${ctrl.translateY.toFixed(3)}px, 0)`
  }

  if (heroCopyEl) {
    heroCopyEl.style.willChange = willChangeTransformOpacity
    heroCopyEl.style.opacity = `${ctrl.heroCopyOpacity}`
    heroCopyEl.style.transform = `translate3d(0, ${ctrl.heroCopyY.toFixed(3)}px, 0)`
  }

  if (curriculumOverlayEl) {
    curriculumOverlayEl.style.willChange = isTransitioning ? 'opacity' : ''
    curriculumOverlayEl.style.opacity = `${ctrl.curriculumOpacity}`
  }
}
