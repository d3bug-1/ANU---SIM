import { Environment, Lightformer } from '@react-three/drei'

export function CoinLighting() {
  return (
    <>
      <ambientLight intensity={0.48} color="#d6e2f5" />

      {/* Key studio softbox light (upper-left) */}
      <directionalLight position={[3.6, 4.4, 5.2]} intensity={1.75} color="#f5f8ff" />

      {/* Cool silver fill light (right) */}
      <directionalLight position={[-4.2, -1.4, 3.6]} intensity={0.78} color="#9db8e8" />

      {/* Subtle university-blue rim light from behind to define metallic edges */}
      <pointLight position={[0, 1.8, -4.2]} intensity={16} distance={12} color="#2468ed" />
      <pointLight position={[-2.6, -2.2, -2.8]} intensity={6} distance={10} color="#6b8cb8" />

      {/* Procedural studio HDRI reflections — zero external network calls */}
      <Environment resolution={256} frames={1}>
        <Lightformer
          form="rect"
          intensity={2.2}
          color="#eef4ff"
          position={[3, 4, 4]}
          scale={[6, 2.2, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="rect"
          intensity={1.1}
          color="#b7ccf0"
          position={[-4, 1, 3]}
          scale={[4, 3, 1]}
          target={[0, 0, 0]}
        />
        <Lightformer
          form="ring"
          intensity={0.95}
          color="#2468ed"
          position={[0, -3.5, -3]}
          scale={[5, 5, 1]}
          target={[0, 0, 0]}
        />
      </Environment>
    </>
  )
}
