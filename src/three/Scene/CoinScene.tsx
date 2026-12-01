import { Canvas, events as createPointerEvents } from '@react-three/fiber'
import { type RefObject, Suspense } from 'react'
import * as THREE from 'three'
import type { CoinMotionController, TransitionMode } from '../../animations/coinMotionController'
import type { ExperiencePhase } from '../../types/curriculum'
import { ResponsiveCamera } from '../Camera/ResponsiveCamera'
import { CoinLighting } from '../Lighting/CoinLighting'
import { CoinMesh } from './CoinMesh'

interface CoinSceneProps {
  phase: ExperiencePhase
  reducedMotion: boolean
  controllerRef: RefObject<CoinMotionController>
  eventSource: RefObject<HTMLDivElement | null>
  onActivate: () => void
  onHoverChange: (hovered: boolean) => void
  onReady: () => void
  onTransitionComplete: (mode: TransitionMode) => void
}

export function CoinScene({
  phase,
  reducedMotion,
  controllerRef,
  eventSource,
  onActivate,
  onHoverChange,
  onReady,
  onTransitionComplete,
}: CoinSceneProps) {
  return (
    <Canvas
      dpr={[1, 2]}
      camera={{ position: [0, 0, 5.35], fov: 36, near: 0.1, far: 50 }}
      eventSource={eventSource}
      events={(store) => ({
        ...createPointerEvents(store),
        compute(event, state) {
          const rect = state.gl.domElement.getBoundingClientRect()
          if (rect.width === 0 || rect.height === 0) return
          const x = event.clientX - rect.left
          const y = event.clientY - rect.top
          state.pointer.set((x / rect.width) * 2 - 1, -(y / rect.height) * 2 + 1)
          state.raycaster.setFromCamera(state.pointer, state.camera)
        },
      })}
      gl={{
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
        toneMapping: THREE.ACESFilmicToneMapping,
        toneMappingExposure: 1.05,
      }}
      onCreated={onReady}
      className="h-full w-full pointer-events-none"
    >
      <Suspense fallback={null}>
        <ResponsiveCamera reducedMotion={reducedMotion} />
        <CoinLighting />
        <CoinMesh
          phase={phase}
          reducedMotion={reducedMotion}
          controllerRef={controllerRef}
          onActivate={onActivate}
          onHoverChange={onHoverChange}
          onTransitionComplete={onTransitionComplete}
        />
      </Suspense>
    </Canvas>
  )
}
