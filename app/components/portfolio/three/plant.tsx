import { useFrame, type ThreeElements } from "@react-three/fiber"
import { useMemo, useRef } from "react"
import * as THREE from "three"

import { M } from "./materials"

const leafMaterials = ["#4fae5c", "#6cc46a", "#3d9a52", "#8ad27c"].map(
  (color) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness: 0.55,
      side: THREE.DoubleSide,
    })
)
const stemMaterial = new THREE.MeshStandardMaterial({
  color: "#4c8f4a",
  roughness: 0.7,
})

/**
 * A monstera leaf as a small grid mesh: heart-ish outline with the typical
 * slits cut in from the edge, folded along the midrib and drooping at the tip.
 * It grows along +y from the origin (where the stem ends).
 */
function createLeafGeometry(slits: number) {
  const rows = 44
  const columns = 8
  const positions: number[] = []
  const indices: number[] = []

  for (let r = 0; r <= rows; r++) {
    const v = r / rows
    // outline: wide near the base, pointed tip
    let width = Math.pow(Math.sin(Math.PI * (0.13 + 0.87 * v)), 0.62) * 0.5
    // slits
    for (let i = 0; i < slits; i++) {
      const at = 0.3 + (i / Math.max(1, slits - 1)) * 0.46
      const cut = Math.max(0, 1 - Math.abs(v - at) / 0.028)
      width *= 1 - cut * 0.55
    }
    for (let c = 0; c <= columns; c++) {
      const u = (c / columns) * 2 - 1
      const x = u * width
      const y = v
      // fold along the midrib + droop towards the tip
      const z = Math.abs(u) * width * 0.38 - v * v * 0.34
      positions.push(x, y - 0.04, z)
    }
  }
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < columns; c++) {
      const a = r * (columns + 1) + c
      const b = a + columns + 1
      indices.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute(
    "position",
    new THREE.Float32BufferAttribute(positions, 3)
  )
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

type Leaf = {
  angle: number
  /** how far the stem leans out, and how tall it is */
  out: number
  height: number
  size: number
  slits: number
  material: THREE.Material
  phase: number
}

// hand-placed so the silhouette is full but not symmetrical
const LEAVES: Omit<Leaf, "material" | "phase">[] = [
  { angle: 0.3, out: 0.55, height: 1.55, size: 0.62, slits: 4 },
  { angle: 1.5, out: 0.7, height: 1.2, size: 0.56, slits: 3 },
  { angle: 2.5, out: 0.5, height: 1.75, size: 0.66, slits: 4 },
  { angle: 3.6, out: 0.75, height: 1.05, size: 0.5, slits: 3 },
  { angle: 4.5, out: 0.55, height: 1.45, size: 0.6, slits: 4 },
  { angle: 5.5, out: 0.72, height: 0.95, size: 0.46, slits: 2 },
  { angle: 0.9, out: 0.28, height: 1.95, size: 0.5, slits: 3 },
  { angle: 3.1, out: 0.9, height: 0.7, size: 0.4, slits: 2 },
  { angle: 5.0, out: 0.2, height: 1.3, size: 0.3, slits: 0 }, // young leaf
]

/** Monstera in a planter on wooden legs. Every leaf sways on its own. */
export function Monstera(props: ThreeElements["group"]) {
  const stems = useRef<(THREE.Group | null)[]>([])

  const leaves = useMemo(
    () =>
      LEAVES.map((leaf, i) => {
        const tip = new THREE.Vector3(leaf.out, leaf.height, 0)
        const curve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(0, 0, 0),
          new THREE.Vector3(leaf.out * 0.12, leaf.height * 0.72, 0),
          tip
        )
        return {
          ...leaf,
          material: leafMaterials[i % leafMaterials.length],
          phase: i * 1.7,
          tip,
          stem: new THREE.TubeGeometry(curve, 14, 0.022, 6),
          blade: createLeafGeometry(leaf.slits),
        }
      }),
    []
  )

  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    stems.current.forEach((stem, i) => {
      if (!stem) return
      const leaf = leaves[i]
      // slow breathing sway plus a quicker flutter
      stem.rotation.z =
        Math.sin(t * 0.9 + leaf.phase) * 0.045 +
        Math.sin(t * 2.3 + leaf.phase * 2) * 0.012
      stem.rotation.x = Math.cos(t * 0.7 + leaf.phase) * 0.03
    })
  })

  return (
    <group {...props}>
      {/* planter stand */}
      {[0, 1, 2].map((i) => {
        const angle = (i / 3) * Math.PI * 2 + 0.5
        return (
          <mesh
            key={i}
            position={[Math.cos(angle) * 0.25, 0.15, Math.sin(angle) * 0.25]}
            rotation={[Math.sin(angle) * 0.2, 0, -Math.cos(angle) * 0.2]}
            material={M.wood}
            castShadow
          >
            <cylinderGeometry args={[0.03, 0.022, 0.32, 10]} />
          </mesh>
        )
      })}
      {/* pot */}
      <mesh position={[0, 0.5, 0]} material={M.white} castShadow>
        <cylinderGeometry args={[0.36, 0.27, 0.5, 32]} />
      </mesh>
      <mesh
        position={[0, 0.74, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={M.matchaPale}
        castShadow
      >
        <torusGeometry args={[0.355, 0.03, 10, 40]} />
      </mesh>
      <mesh position={[0, 0.725, 0]} material={M.woodDark}>
        <cylinderGeometry args={[0.34, 0.34, 0.03, 32]} />
      </mesh>

      {/* leaves */}
      <group position={[0, 0.73, 0]}>
        {leaves.map((leaf, i) => (
          <group key={i} rotation={[0, leaf.angle, 0]}>
            <group
              ref={(group) => {
                stems.current[i] = group
              }}
            >
              <mesh geometry={leaf.stem} material={stemMaterial} castShadow />
              <mesh
                geometry={leaf.blade}
                material={leaf.material}
                position={leaf.tip}
                // blade points outwards and tilts down like a real monstera
                rotation={[0.55, 0, -Math.PI / 2 + 0.55 - leaf.out * 0.5]}
                scale={leaf.size}
                castShadow
              />
            </group>
          </group>
        ))}
      </group>
    </group>
  )
}
