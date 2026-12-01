import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

export const COIN_DIMENSIONS = {
  radius: 1.46,
  thickness: 0.22,
  bevelRadius: 0.024,
  faceRadius: 1.385,
  faceOffsetZ: 0.098,
} as const

/** Single source of truth for the coin's uniform 3D scale (increased 5% from 1.0). */
export const COIN_HERO_SCALE = 1.05

export function useCoinGeometries() {
  const geometries = useMemo(() => {
    const { radius, thickness, bevelRadius, faceRadius } = COIN_DIMENSIONS

    // Outer cylindrical rim (open-ended so faces sit cleanly inside beveled rings)
    const rimGeometry = new THREE.CylinderGeometry(radius, radius, thickness - bevelRadius * 1.4, 128, 1, true)

    // Front & back chamfered metallic bezels
    const bezelGeometry = new THREE.TorusGeometry(radius - bevelRadius * 0.72, bevelRadius, 24, 128)

    // Stepped inner flange ring framing the enamel face
    const flangeGeometry = new THREE.RingGeometry(faceRadius - 0.01, radius - bevelRadius * 0.4, 128)

    // Front & back circular coin face discs
    const faceGeometry = new THREE.CircleGeometry(faceRadius, 128)

    return {
      rimGeometry,
      bezelGeometry,
      flangeGeometry,
      faceGeometry,
    }
  }, [])

  useEffect(() => {
    return () => {
      geometries.rimGeometry.dispose()
      geometries.bezelGeometry.dispose()
      geometries.flangeGeometry.dispose()
      geometries.faceGeometry.dispose()
    }
  }, [geometries])

  return geometries
}
