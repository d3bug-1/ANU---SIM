import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import coinBumpUrl from '../../assets/anu-sim-coin-bump.png'
import coinFaceUrl from '../../assets/anu-sim-coin-face.png'

function createReededEdgeBumpTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 64
  const ctx = canvas.getContext('2d')

  if (ctx) {
    ctx.fillStyle = '#808080'
    ctx.fillRect(0, 0, canvas.width, canvas.height)

    // Vertical milled grooves along the coin perimeter
    const ridges = 64
    const step = canvas.width / ridges
    for (let i = 0; i < ridges; i++) {
      const x = i * step
      const grad = ctx.createLinearGradient(x, 0, x + step, 0)
      grad.addColorStop(0, '#303030')
      grad.addColorStop(0.35, '#d8d8d8')
      grad.addColorStop(0.65, '#d8d8d8')
      grad.addColorStop(1, '#303030')
      ctx.fillStyle = grad
      ctx.fillRect(x, 4, step, canvas.height - 8)
    }

    // Subtle top/bottom machined border bands
    ctx.fillStyle = '#b4b4b4'
    ctx.fillRect(0, 0, canvas.width, 4)
    ctx.fillRect(0, canvas.height - 4, canvas.width, 4)
  }

  const texture = new THREE.CanvasTexture(canvas)
  texture.wrapS = THREE.RepeatWrapping
  texture.wrapT = THREE.ClampToEdgeWrapping
  texture.repeat.set(3, 1)
  texture.needsUpdate = true
  return texture
}

export function useCoinMaterials() {
  const resources = useMemo(() => {
    const loader = new THREE.TextureLoader()

    const faceColorMap = loader.load(coinFaceUrl)
    faceColorMap.colorSpace = THREE.SRGBColorSpace
    faceColorMap.anisotropy = 8

    const faceBumpMap = loader.load(coinBumpUrl)
    faceBumpMap.anisotropy = 4

    const edgeBumpMap = createReededEdgeBumpTexture()

    // Brushed dark graphite metallic edge
    const edgeMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#3b4454'),
      metalness: 0.88,
      roughness: 0.34,
      bumpMap: edgeBumpMap,
      bumpScale: 0.018,
    })

    // Brushed silver-graphite chamfered bezel
    const bezelMaterial = new THREE.MeshStandardMaterial({
      color: new THREE.Color('#9aa6b8'),
      metalness: 0.9,
      roughness: 0.24,
    })

    // Shared front/back face material preserving the exact ANU/SIM emblem artwork on both sides
    const faceMaterial = new THREE.MeshPhysicalMaterial({
      map: faceColorMap,
      bumpMap: faceBumpMap,
      bumpScale: 0.01,
      transparent: true,
      alphaTest: 0.05,
      side: THREE.FrontSide,
      metalness: 0.14,
      roughness: 0.34,
      clearcoat: 0.32,
      clearcoatRoughness: 0.24,
    })

    return {
      textures: [faceColorMap, faceBumpMap, edgeBumpMap],
      materials: {
        edgeMaterial,
        bezelMaterial,
        faceMaterial,
      },
    }
  }, [])

  useEffect(() => {
    return () => {
      resources.textures.forEach((t) => t.dispose())
      resources.materials.edgeMaterial.dispose()
      resources.materials.bezelMaterial.dispose()
      resources.materials.faceMaterial.dispose()
    }
  }, [resources])

  return resources.materials
}
