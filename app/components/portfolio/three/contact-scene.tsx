import { Float, RoundedBox } from "@react-three/drei"
import { useFrame, type ThreeElements } from "@react-three/fiber"
import { useMemo, useRef } from "react"
import * as THREE from "three"

import { store } from "../store"
import {
  Character,
  createPose,
  wavePose,
  type CharacterHandle,
} from "./character"
import { M } from "./materials"

const paper = new THREE.MeshStandardMaterial({
  color: "#ffffff",
  roughness: 0.8,
  side: THREE.DoubleSide,
  flatShading: true,
})

function usePlaneGeometry() {
  return useMemo(() => {
    const nose = [0, 0, 0.55]
    const left = [-0.36, 0.03, -0.4]
    const right = [0.36, 0.03, -0.4]
    const top = [0, 0, -0.4]
    const keel = [0, -0.16, -0.4]
    const triangles = [
      [nose, top, left],
      [nose, right, top],
      [nose, keel, top],
    ]
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute(
      "position",
      new THREE.BufferAttribute(new Float32Array(triangles.flat(2)), 3)
    )
    geometry.computeVertexNormals()
    return geometry
  }, [])
}

function PaperPlane() {
  const ref = useRef<THREE.Mesh>(null)
  const geometry = usePlaneGeometry()
  const next = useMemo(() => new THREE.Vector3(), [])

  const at = (t: number, out: THREE.Vector3) =>
    out.set(
      0.2 + Math.cos(t) * 2.1,
      2.45 + Math.sin(t * 2) * 0.28,
      Math.sin(t) * 1.3
    )

  useFrame(({ clock }) => {
    const plane = ref.current
    if (!plane) return
    const t = clock.elapsedTime * 0.7
    at(t, plane.position)
    plane.lookAt(at(t + 0.08, next))
    plane.rotateZ(Math.sin(t * 2) * 0.35 - 0.3)
  })

  return (
    <mesh
      ref={ref}
      geometry={geometry}
      material={paper}
      scale={0.75}
      castShadow
    />
  )
}

function Envelope(props: ThreeElements["group"]) {
  const flap = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(-0.27, 0.18)
    shape.lineTo(0.27, 0.18)
    shape.lineTo(0, -0.03)
    shape.closePath()
    return new THREE.ShapeGeometry(shape)
  }, [])
  return (
    <group {...props}>
      <RoundedBox
        args={[0.58, 0.4, 0.035]}
        radius={0.015}
        smoothness={2}
        material={M.white}
        castShadow
      />
      <mesh position={[0, 0, 0.019]} geometry={flap} material={M.cream} />
      <mesh position={[0, -0.02, 0.022]} material={M.coral}>
        <circleGeometry args={[0.045, 20]} />
      </mesh>
    </group>
  )
}

function Mailbox(props: ThreeElements["group"]) {
  const flag = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    if (flag.current)
      flag.current.rotation.x = -0.15 + Math.sin(clock.elapsedTime * 2) * 0.12
  })
  return (
    <group {...props}>
      <mesh position={[0, 0.5, 0]} material={M.wood} castShadow>
        <cylinderGeometry args={[0.07, 0.09, 1, 14]} />
      </mesh>
      <mesh position={[0, 0.03, 0]} material={M.woodDark} castShadow>
        <cylinderGeometry args={[0.22, 0.26, 0.06, 20]} />
      </mesh>
      <group position={[0, 1.24, 0]}>
        <RoundedBox
          args={[0.56, 0.5, 0.86]}
          radius={0.2}
          smoothness={5}
          material={M.navy}
          castShadow
        />
        {/* door + slot */}
        <RoundedBox
          args={[0.44, 0.38, 0.04]}
          radius={0.015}
          smoothness={3}
          position={[0, 0, 0.425]}
          material={M.sky}
        />
        <mesh position={[0, 0.06, 0.447]} material={M.darker}>
          <boxGeometry args={[0.28, 0.035, 0.01]} />
        </mesh>
        <Envelope
          position={[0, 0.09, 0.5]}
          rotation={[Math.PI / 2 - 0.15, 0, 0.08]}
          scale={0.5}
        />
        {/* flag */}
        <group ref={flag} position={[0.29, -0.05, 0.1]}>
          <mesh position={[0, 0.17, 0]} material={M.coral} castShadow>
            <boxGeometry args={[0.03, 0.36, 0.04]} />
          </mesh>
          <mesh position={[0, 0.3, 0.07]} material={M.coral} castShadow>
            <boxGeometry args={[0.03, 0.12, 0.16]} />
          </mesh>
        </group>
      </group>
    </group>
  )
}

export function ContactScene() {
  const root = useRef<THREE.Group>(null)
  const character = useRef<CharacterHandle>(null)
  const pose = useMemo(() => createPose(), [])

  useFrame(({ clock }) => {
    if (root.current) root.current.visible = store.covered
    if (store.covered)
      character.current?.apply(wavePose(pose, clock.elapsedTime))
  })

  return (
    <group ref={root} visible={false}>
      <mesh position={[0.2, 0.01, 0]} material={M.matchaPale} receiveShadow>
        <cylinderGeometry args={[2.3, 2.3, 0.02, 64]} />
      </mesh>
      <Character
        handle={character}
        position={[-0.55, 0.02, 0.2]}
        rotation={[0, 0.3, 0]}
      />
      <Mailbox position={[1.05, 0.02, -0.1]} rotation={[0, -0.35, 0]} />
      <PaperPlane />
      <Float speed={2} rotationIntensity={0.7} floatIntensity={0.9}>
        <Envelope position={[-1.5, 2.55, -0.6]} rotation={[0.2, 0.5, -0.25]} />
      </Float>
      <Float speed={1.6} rotationIntensity={0.9} floatIntensity={1.1}>
        <Envelope
          position={[1.9, 2.85, -0.9]}
          rotation={[-0.1, -0.5, 0.3]}
          scale={0.8}
        />
      </Float>
    </group>
  )
}
