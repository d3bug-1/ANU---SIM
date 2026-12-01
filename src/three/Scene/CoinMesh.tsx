import { type ThreeEvent, useFrame } from '@react-three/fiber'
import { type RefObject, useEffect, useLayoutEffect, useRef } from 'react'
import * as THREE from 'three'
import {
  applyControllerDomStyles,
  type CoinMotionController,
  stepMotionController,
  type TransitionMode,
} from '../../animations/coinMotionController'
import type { ExperiencePhase } from '../../types/curriculum'
import {
  COIN_DIMENSIONS,
  useCoinGeometries,
} from '../CoinGeometry/useCoinGeometries'
import { useCoinMaterials } from '../CoinMaterial/useCoinMaterials'

interface CoinMeshProps {
  phase: ExperiencePhase
  reducedMotion: boolean
  controllerRef: RefObject<CoinMotionController>
  onActivate: () => void
  onHoverChange: (hovered: boolean) => void
  onTransitionComplete: (mode: TransitionMode) => void
}

// Coarse-pointer one-time touch hint delay before scheduling gentle wobble
const TOUCH_HINT_DELAY_MS = 2200
const TOUCH_HINT_STORAGE_KEY = 'sim-coin-touch-hint-seen'

function isCoarsePointerDevice(): boolean {
  if (typeof window === 'undefined' || !window.matchMedia) return false
  return (
    window.matchMedia('(hover: none) and (pointer: coarse)').matches ||
    window.matchMedia('(pointer: coarse)').matches
  )
}

function readHintSeenSafely(): boolean {
  try {
    return window.sessionStorage.getItem(TOUCH_HINT_STORAGE_KEY) === '1'
  } catch {
    return false
  }
}

function markHintSeenSafely(): void {
  try {
    window.sessionStorage.setItem(TOUCH_HINT_STORAGE_KEY, '1')
  } catch {
    // Fallback gracefully when sessionStorage is unavailable
  }
}

export function CoinMesh({
  phase,
  reducedMotion,
  controllerRef,
  onActivate,
  onHoverChange,
  onTransitionComplete,
}: CoinMeshProps) {
  const groupRef = useRef<THREE.Group>(null)
  const geometries = useCoinGeometries()
  const materials = useCoinMaterials()

  const phaseRef = useRef<ExperiencePhase>(phase)
  phaseRef.current = phase
  const isHoveredRef = useRef(false)
  const touchHintShownInMemoryRef = useRef(false)
  const onTransitionCompleteRef = useRef(onTransitionComplete)
  onTransitionCompleteRef.current = onTransitionComplete

  // Apply initial transform once on mount; never pass inline array literals on <group>
  // so React reconciler re-renders cannot overwrite the single frame owner.
  useLayoutEffect(() => {
    const group = groupRef.current
    const ctrl = controllerRef.current
    if (!group) return
    group.position.set(0, 0, 0)
    group.rotation.set(ctrl.appliedRotX, ctrl.appliedRotY, ctrl.appliedRotZ)
    group.scale.setScalar(ctrl.scale)
  }, [controllerRef])

  useEffect(() => {
    const ctrl = controllerRef.current
    if (phase !== 'hero') {
      ctrl.hoverActive = false
      ctrl.hoverTargetX = 0
      ctrl.hoverTargetY = 0
      ctrl.touchHintActive = false
      if (isHoveredRef.current) {
        isHoveredRef.current = false
        onHoverChange(false)
      }
    }
  }, [phase, controllerRef, onHoverChange])

  // Schedule one-time coarse-pointer touch hint on initial hero view
  useEffect(() => {
    if (phase !== 'hero' || reducedMotion) return
    if (!isCoarsePointerDevice()) return
    if (touchHintShownInMemoryRef.current || readHintSeenSafely()) return

    const timerId = window.setTimeout(() => {
      if (phaseRef.current !== 'hero') return
      touchHintShownInMemoryRef.current = true
      markHintSeenSafely()
      controllerRef.current.touchHintActive = true
      controllerRef.current.touchHintElapsedSec = 0
    }, TOUCH_HINT_DELAY_MS)

    return () => window.clearTimeout(timerId)
  }, [phase, reducedMotion, controllerRef])

  // Ensure hover cursor resets if component unmounts mid-hover
  useEffect(() => {
    return () => {
      controllerRef.current.hoverActive = false
      if (isHoveredRef.current) {
        isHoveredRef.current = false
        onHoverChange(false)
      }
    }
  }, [controllerRef, onHoverChange])

  useFrame((_, rawDelta) => {
    const group = groupRef.current
    if (!group) return

    const ctrl = controllerRef.current
    const completed = stepMotionController(ctrl, rawDelta, performance.now(), reducedMotion)

    group.rotation.set(ctrl.appliedRotX, ctrl.appliedRotY, ctrl.appliedRotZ)
    group.scale.setScalar(ctrl.scale)
    applyControllerDomStyles(ctrl)

    if (completed) {
      onTransitionCompleteRef.current(completed)
    }
  })

  const handlePointerOverOrMove = (event: ThreeEvent<PointerEvent>) => {
    event.stopPropagation()
    if (phase !== 'hero') return
    const ctrl = controllerRef.current
    ctrl.hoverActive = true
    ctrl.hoverTargetX = THREE.MathUtils.clamp(event.pointer.x, -1, 1)
    ctrl.hoverTargetY = THREE.MathUtils.clamp(event.pointer.y, -1, 1)
    if (!isHoveredRef.current) {
      isHoveredRef.current = true
      onHoverChange(true)
    }
  }

  const handlePointerOut = () => {
    const ctrl = controllerRef.current
    ctrl.hoverActive = false
    ctrl.hoverTargetX = 0
    ctrl.hoverTargetY = 0
    if (isHoveredRef.current) {
      isHoveredRef.current = false
      onHoverChange(false)
    }
  }

  const handleMeshClick = (event: ThreeEvent<MouseEvent>) => {
    event.stopPropagation()
    onActivate()
  }

  const { thickness, bevelRadius, faceOffsetZ } = COIN_DIMENSIONS
  const bezelZ = thickness / 2 - bevelRadius * 0.78

  return (
    <group
      ref={groupRef}
      onPointerOver={handlePointerOverOrMove}
      onPointerMove={handlePointerOverOrMove}
      onPointerOut={handlePointerOut}
      onClick={handleMeshClick}
    >
      {/* Machined reeded cylindrical edge */}
      <mesh
        geometry={geometries.rimGeometry}
        material={materials.edgeMaterial}
        rotation={[Math.PI / 2, 0, 0]}
      />

      {/* Front beveled metallic rim & stepped flange */}
      <mesh
        geometry={geometries.bezelGeometry}
        material={materials.bezelMaterial}
        position={[0, 0, bezelZ]}
      />
      <mesh
        geometry={geometries.flangeGeometry}
        material={materials.edgeMaterial}
        position={[0, 0, faceOffsetZ - 0.004]}
      />

      {/* Back beveled metallic rim & stepped flange */}
      <mesh
        geometry={geometries.bezelGeometry}
        material={materials.bezelMaterial}
        position={[0, 0, -bezelZ]}
      />
      <mesh
        geometry={geometries.flangeGeometry}
        material={materials.edgeMaterial}
        position={[0, 0, -(faceOffsetZ - 0.004)]}
        rotation={[0, Math.PI, 0]}
      />

      {/* Front face: original ANU / SIM circular emblem */}
      <mesh
        geometry={geometries.faceGeometry}
        material={materials.faceMaterial}
        position={[0, 0, faceOffsetZ]}
      />

      {/* Back face: identical ANU / SIM circular emblem rotated 180deg around Y */}
      <mesh
        geometry={geometries.faceGeometry}
        material={materials.faceMaterial}
        position={[0, 0, -faceOffsetZ]}
        rotation={[0, Math.PI, 0]}
      />
    </group>
  )
}
