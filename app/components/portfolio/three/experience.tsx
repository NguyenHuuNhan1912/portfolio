import { Canvas, useFrame } from "@react-three/fiber"
import { useMemo, useRef } from "react"
import * as THREE from "three"

import { COLORS, markCanvasReady, smoothstep, store } from "../store"
import { Actor } from "./actor"
import { ContactScene } from "./contact-scene"
import { Lab } from "./lab"
import { Room } from "./room"
import { stage } from "./stage"

const FOV = 30

const lerp = THREE.MathUtils.lerp

const orbit = (
  out: THREE.Vector3,
  target: THREE.Vector3,
  azimuth: number,
  elevation: number,
  distance: number
) =>
  out
    .set(
      Math.sin(azimuth) * Math.cos(elevation),
      Math.sin(elevation),
      Math.cos(azimuth) * Math.cos(elevation)
    )
    .multiplyScalar(distance)
    .add(target)

/** Drives the camera, the background and the view offset from the scroll state. */
function Rig() {
  const floor = useRef<THREE.Mesh>(null)
  const v = useMemo(
    () => ({
      pos: new THREE.Vector3(),
      target: new THREE.Vector3(),
      actor: new THREE.Vector3(),
      roomTarget: new THREE.Vector3(0.1, 1.2, -0.1),
      contactTarget: new THREE.Vector3(0.2, 1.3, 0),
      cream: new THREE.Color(COLORS.cream),
      lab: new THREE.Color(COLORS.lab),
      pointer: new THREE.Vector2(),
    }),
    []
  )

  useFrame(({ camera, scene, size }, delta) => {
    const cam = camera as THREE.PerspectiveCamera
    const aspect = size.width / size.height
    const landscape = aspect >= 1
    const background = scene.background as THREE.Color

    const k = 1 - Math.exp(-delta * 4)
    v.pointer.x += (store.pointerX - v.pointer.x) * k
    v.pointer.y += (store.pointerY - v.pointer.y) * k
    const px = v.pointer.x
    const py = v.pointer.y

    // how far the scene is pushed away from the centre of the viewport
    let shiftX = 0
    let shiftY = 0
    let floorVisible = true

    if (store.covered) {
      // ── contact ─────────────────────────────────────────────
      const distance = landscape
        ? Math.max(9, 15 / aspect)
        : Math.max(11, 7.6 / aspect)
      orbit(v.pos, v.contactTarget, 0.3 + px * 0.06, 0.16 - py * 0.03, distance)
      v.target.copy(v.contactTarget)
      shiftX = landscape ? 0.2 : 0
      // the scene scrolls away together with the section when the footer comes in
      shiftY = landscape
        ? store.contactLift * 0.75
        : 0.17 + store.contactLift * 0.7
      background.copy(v.cream)
    } else {
      // ── room → follow the character → lab ───────────────────
      // One continuous orbit: the camera closes in on the character as it
      // leaves the chair, rides down with the pad and swings around it.
      const p = store.intro
      const a = store.about
      const s = stage(p)

      v.actor.set(s.x, s.y + lerp(1.1, 1.22, smoothstep(0.5, 1, p)), s.z)
      v.target.lerpVectors(v.roomTarget, v.actor, smoothstep(0, 0.3, p))

      const roomDistance = landscape
        ? Math.max(9.9, 18.4 / aspect)
        : Math.max(11, 9.6 / aspect)
      const labDistance = Math.max(7.4, 5.1 / aspect)
      const distance =
        lerp(roomDistance, labDistance, smoothstep(0.02, 0.6, p)) *
        lerp(1, 0.9, a)
      const azimuth =
        lerp(0.6, -0.6, smoothstep(0.55, 1, p)) + a * 1.1 + px * 0.07
      const elevation =
        lerp(0.4, 0.12, smoothstep(0.45, 1, p)) - a * 0.06 - py * 0.035
      orbit(v.pos, v.target, azimuth, elevation, distance)

      const hero = 1 - smoothstep(0, 0.45, p)
      const lab = smoothstep(0.6, 1, p)
      shiftX = landscape ? 0.19 * hero - 0.17 * lab : 0
      shiftY = landscape ? -0.02 * hero : -0.13 * hero + 0.14 * lab

      const night = smoothstep(0.2, 0.7, s.descent)
      background.lerpColors(v.cream, v.lab, night)
      floorVisible = night < 0.5
    }

    cam.position.copy(v.pos)
    cam.lookAt(v.target)
    cam.setViewOffset(
      size.width,
      size.height,
      -shiftX * size.width,
      shiftY * size.height,
      size.width,
      size.height
    )
    if (floor.current) floor.current.visible = floorVisible
  })

  return (
    <mesh ref={floor} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <planeGeometry args={[80, 80]} />
      <shadowMaterial transparent opacity={0.16} />
    </mesh>
  )
}

export default function Experience({
  eventSource,
}: {
  eventSource: React.RefObject<HTMLElement | null>
}) {
  return (
    <Canvas
      shadows
      dpr={[1, 2]}
      camera={{ fov: FOV, near: 0.05, far: 120, position: [8, 6, 10] }}
      gl={{
        antialias: true,
        powerPreference: "high-performance",
        toneMapping: THREE.NeutralToneMapping,
      }}
      eventSource={eventSource as React.RefObject<HTMLElement>}
      eventPrefix="client"
      onCreated={({ gl }) => {
        // the hologram scan cuts the character with a clipping plane
        gl.localClippingEnabled = true
        markCanvasReady()
      }}
    >
      <color attach="background" args={[COLORS.cream]} />
      <hemisphereLight args={["#ffffff", "#eadcc6", 2.1]} />
      <directionalLight
        position={[4.5, 8, 5.5]}
        intensity={2.2}
        castShadow
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0003}
        shadow-normalBias={0.03}
      >
        <orthographicCamera
          attach="shadow-camera"
          args={[-7, 7, 7, -7, 1, 30]}
        />
      </directionalLight>
      <directionalLight position={[-6, 4, 3]} intensity={0.5} color="#cfe3ff" />

      <Rig />
      <Room />
      <Actor />
      <Lab />
      <ContactScene />
    </Canvas>
  )
}
