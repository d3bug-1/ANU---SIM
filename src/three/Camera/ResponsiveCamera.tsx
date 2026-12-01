import { useFrame, useThree } from '@react-three/fiber'
import { useRef } from 'react'
import * as THREE from 'three'

interface ResponsiveCameraProps {
  reducedMotion: boolean
}

export function ResponsiveCamera({ reducedMotion }: ResponsiveCameraProps) {
  const { camera, size } = useThree()
  const targetPos = useRef(new THREE.Vector3(0, 0, 5.45))

  useFrame((_, delta) => {
    const isMobile = size.width < 640
    const isTablet = size.width >= 640 && size.width < 1024

    // Invariant camera distance per viewport tier so opening/closing never scales the coin
    const targetZ = isMobile ? 6.5 : isTablet ? 5.85 : 5.35
    targetPos.current.set(0, 0, targetZ)

    if (reducedMotion) {
      camera.position.copy(targetPos.current)
    } else {
      const alpha = 1 - Math.exp(-8 * Math.min(delta, 0.05))
      camera.position.lerp(targetPos.current, alpha)
    }
    camera.lookAt(0, 0, 0)
  })

  return null
}
