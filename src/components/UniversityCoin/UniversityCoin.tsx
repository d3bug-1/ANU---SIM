import {
  Component,
  lazy,
  type MouseEvent,
  type ErrorInfo,
  type ReactNode,
  type RefObject,
  Suspense,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react'
import type {
  CoinMotionController,
  TransitionMode,
} from '../../animations/coinMotionController'
import coinFaceUrl from '../../assets/anu-sim-coin-face.png'
import { usePrefersReducedMotion } from '../../hooks/usePrefersReducedMotion'
import { useWebGLSupport } from '../../hooks/useWebGLSupport'
import type { ExperiencePhase } from '../../types/curriculum'

const CoinScene = lazy(() =>
  import('../../three/Scene/CoinScene').then((mod) => ({ default: mod.CoinScene }))
)

interface ErrorBoundaryProps {
  fallback: ReactNode
  children: ReactNode
  onError?: () => void
}

interface ErrorBoundaryState {
  hasError: boolean
}

class CanvasErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false }

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    this.props.onError?.()
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback
    }
    return this.props.children
  }
}

interface UniversityCoinProps {
  phase: ExperiencePhase
  controllerRef: RefObject<CoinMotionController>
  onToggle: () => void
  onTransitionComplete: (mode: TransitionMode) => void
  onCanvasReady?: () => void
  buttonRef?: RefObject<HTMLButtonElement | null>
}

function CoinFallback() {
  return (
    <div className="flex h-full w-full items-center justify-center">
      <div
        className="relative flex h-[84%] aspect-square items-center justify-center rounded-full p-2.5 shadow-[0_24px_60px_rgba(0,0,0,0.65)] ring-1 ring-slate-300/25"
        style={{
          background: 'linear-gradient(145deg, #a6b4c8 0%, #3a4454 45%, #1d2432 100%)',
        }}
      >
        <img
          src={coinFaceUrl}
          alt="Alexandria National University — SIM crest"
          className="h-full w-full rounded-full object-cover"
        />
      </div>
    </div>
  )
}

export function UniversityCoin({
  phase,
  controllerRef,
  onToggle,
  onTransitionComplete,
  onCanvasReady,
  buttonRef,
}: UniversityCoinProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [isMeshHovered, setIsMeshHovered] = useState(false)
  const [canvasInteractive, setCanvasInteractive] = useState(false)
  const webglSupported = useWebGLSupport()
  const reducedMotion = usePrefersReducedMotion()

  const isExpanded = phase === 'opening' || phase === 'curriculum'
  const isTransitioning = phase === 'opening' || phase === 'closing'
  const showPointerCursor = phase === 'hero' && isMeshHovered

  useEffect(() => {
    if (phase !== 'hero') {
      setIsMeshHovered(false)
    }
  }, [phase])

  const handleCanvasReady = useCallback(() => {
    setCanvasInteractive(true)
    onCanvasReady?.()
  }, [onCanvasReady])

  const handleCanvasError = useCallback(() => {
    setCanvasInteractive(false)
  }, [])

  const handleButtonClick = (event: MouseEvent<HTMLButtonElement>) => {
    // When WebGL is mounted, real pointer clicks (detail >= 1) are raycast against the 3D coin mesh
    // so clicks outside the tilted coin mesh do not trigger; keyboard/synthetic clicks (detail === 0)
    // and fallback mode always activate directly here with zero duplicate calls.
    if (!canvasInteractive || event.detail === 0) {
      onToggle()
    }
  }

  return (
    <div
      ref={containerRef}
      onPointerLeave={() => setIsMeshHovered(false)}
      style={{ cursor: showPointerCursor ? 'pointer' : undefined }}
      className={`coin-stage-size relative mx-auto flex w-full items-center justify-center ${
        phase === 'hero' ? 'pointer-events-auto' : 'pointer-events-none'
      }`}
    >
      {/* Subtle atmospheric radial halo behind the coin — restrained, never glowing neon */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute rounded-full ${
          isExpanded
            ? 'h-[68%] aspect-square bg-[#2468ed]/10 opacity-85 blur-3xl'
            : 'h-[82%] aspect-square bg-[#2468ed]/14 opacity-100 blur-3xl'
        }`}
      />

      {webglSupported ? (
        <div className="pointer-events-none relative z-0 h-full w-full [&_canvas]:!pointer-events-none [&_div]:!pointer-events-none">
          <CanvasErrorBoundary fallback={<CoinFallback />} onError={handleCanvasError}>
            <Suspense fallback={<CoinFallback />}>
              <CoinScene
                phase={phase}
                reducedMotion={reducedMotion}
                controllerRef={controllerRef}
                eventSource={containerRef}
                onActivate={onToggle}
                onHoverChange={setIsMeshHovered}
                onReady={handleCanvasReady}
                onTransitionComplete={onTransitionComplete}
              />
            </Suspense>
          </CanvasErrorBoundary>
        </div>
      ) : (
        <CoinFallback />
      )}

      {/* Accessible keyboard & screen-reader button overlaid cleanly on the coin silhouette */}
      <button
        ref={buttonRef}
        type="button"
        onClick={handleButtonClick}
        aria-expanded={isExpanded}
        aria-busy={isTransitioning}
        aria-label={
          isExpanded ? 'Close interactive curriculum' : 'Open interactive curriculum'
        }
        style={{ cursor: 'inherit' }}
        className="group pointer-events-auto absolute left-1/2 top-1/2 z-20 h-[84.5%] aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#5c94ff] focus-visible:ring-offset-4 focus-visible:ring-offset-[#06090f]"
      >
        <span className="sr-only">
          {isExpanded ? 'Close interactive curriculum' : 'Open interactive curriculum'}
        </span>
      </button>
    </div>
  )
}
