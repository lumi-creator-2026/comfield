import { useGLTF } from '@react-three/drei'

/** Chargement d'un modèle GLB compressé Draco (décodeur auto-hébergé dans /draco/). */
export function ScannedBoiler({ url }: { url: string }) {
  const { scene } = useGLTF(url, '/draco/')
  return <primitive object={scene} />
}
