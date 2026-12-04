import { RoundedBox } from "@react-three/drei"
import { useFrame } from "@react-three/fiber"
import { useMemo, useRef } from "react"
import * as THREE from "three"

import { DESK_LOOP, sound } from "../sound"
import { COLORS, clamp01, smoothstep, store } from "../store"
import {
  CHARACTER_HEIGHT,
  Character,
  createPose,
  mixPose,
  scanPlane,
  standPose,
  walkPose,
  type CharacterHandle,
  type Pose,
} from "./character"
import { M, hologramMaterial, hologramUniforms } from "./materials"
import { CUE, DESK, LAYOUT, actorState, stage } from "./stage"

const lerp = THREE.MathUtils.lerp
const backOut = (t: number) => {
  const c = 1.70158
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2)
}
/** 1 at `at`, falling to 0 within `width` on both sides */
const bump = (t: number, at: number, width: number) =>
  Math.max(0, 1 - Math.abs(t - at) / width)

// ── desk behaviour, timed to the recording ───────────────────
/** key strokes in the desk loop (seconds) */
const STROKES = [
  1.2, 1.32, 1.4, 1.6, 1.7, 1.78, 1.98, 2.1, 2.24, 2.34, 2.42, 2.52, 2.88, 3.1,
  3.24, 3.34, 3.48, 3.6, 3.7, 3.9,
]
const GREET_YAW = 0.62 // facing the camera
const GREET_END = 3.8 // seconds

const SEAT_HIP = DESK.seatTop + 0.11
const HAND_Y = DESK.y + 0.085

const tmpVector = new THREE.Vector3()

/** world → character-local, for a character at the chair turned by `yaw` */
function toLocal(
  out: THREE.Vector3,
  x: number,
  y: number,
  z: number,
  yaw: number
) {
  const dx = x - LAYOUT.chair[0]
  const dz = z - LAYOUT.chair[1]
  const cos = Math.cos(yaw)
  const sin = Math.sin(yaw)
  return out.set(dx * cos - dz * sin, y, dx * sin + dz * cos)
}

function seatedBase(out: Pose, time: number) {
  out.hipY = SEAT_HIP
  out.hipZ = 0
  out.lean = 0.2
  out.twist = 0
  out.headYaw = 0
  out.headPitch = 0.05
  out.headRoll = 0
  out.footL.set(0.12, 0.14 + Math.sin(time * 1.3) * 0.01, 0.36)
  out.footR.set(-0.12, 0.14 + Math.sin(time * 1.3 + 2) * 0.01, 0.36)
  out.toeL = 0.12
  out.toeR = 0.12
  return out
}

/** Seated, hands resting on the knees. */
function lapPose(out: Pose, time: number) {
  seatedBase(out, time)
  out.lean = 0.06
  out.handL.set(0.15, 0.62, 0.3)
  out.handR.set(-0.15, 0.62, 0.3)
  return out
}

/** Seated, turned to the camera and waving. */
function greetPose(out: Pose, time: number) {
  lapPose(out, time)
  const swing = Math.sin(time * 8)
  out.handR.set(-0.47 - swing * 0.1, 1.4 + Math.abs(swing) * 0.02, 0.2)
  out.headRoll = -0.1 + swing * 0.025
  out.headPitch = -0.04
  out.twist = -0.05
  return out
}

/**
 * Working at the desk at loop time `t`: mail arrives → look left and type →
 * reach for the mouse → click. Returns the chair yaw.
 */
function workPose(out: Pose, t: number, time: number) {
  seatedBase(out, time)

  const left = smoothstep(0.05, 0.55, t) - smoothstep(3.8, 4.35, t)
  const right = smoothstep(3.9, 4.45, t) - smoothstep(8.3, 9.0, t)
  const yaw = LAYOUT.deskYaw + left * 0.2 - right * 0.17

  out.twist = left * 0.1 - right * 0.12
  out.headYaw =
    left * 0.38 - right * 0.3 + Math.sin(time * 0.7) * 0.03 * (1 - left)
  out.headPitch = 0.06 + bump(t, 2.6, 0.5) * 0.12

  // ── keyboard ──
  const typing = smoothstep(0.95, 1.2, t) - smoothstep(3.9, 4.1, t)
  let nearest = 0
  let nearestDistance = Infinity
  STROKES.forEach((stroke, i) => {
    const distance = Math.abs(t - stroke)
    if (distance < nearestDistance) {
      nearestDistance = distance
      nearest = i
    }
  })
  const strike = Math.max(0, 1 - nearestDistance / 0.055)
  actorState.keyDown = strike
  actorState.keyIndex = nearest

  const [keyboardX, keyboardZ] = DESK.keyboard
  for (const side of [1, -1] as const) {
    // the character's left hand (side 1) is on the world -x side at the desk
    let x = keyboardX - side * 0.16
    let y = HAND_Y + typing * 0.02
    let z = keyboardZ + 0.03
    // each hand hovers over "its" next key and dips on the stroke
    const mine = nearest % 2 === (side === 1 ? 0 : 1)
    if (mine) {
      const reach = typing * smoothstep(0.3, 0.04, nearestDistance)
      x += (((nearest * 37) % 7) / 7 - 0.5) * 0.15 * reach
      z += (((nearest * 13) % 5) / 5 - 0.5) * 0.09 * reach
      y -= strike * 0.03 * typing
    }
    toLocal(side === 1 ? out.handL : out.handR, x, y, z, yaw)
  }

  // ── mouse ──
  const onMouse = smoothstep(3.95, 4.42, t) - smoothstep(8.25, 8.85, t)
  const slide =
    smoothstep(4.44, 4.6, t) * 0.35 +
    smoothstep(5.6, 5.9, t) * 0.65 -
    smoothstep(6.82, 7.02, t) * 1.25 +
    smoothstep(8.3, 8.8, t) * 0.25
  actorState.mouseX = slide * -0.09
  actorState.mouseZ = slide * -0.06
  if (onMouse > 0) {
    const click = bump(t, 8.03, 0.07) + bump(t, 5.82, 0.06) * 0.5
    const x = DESK.mouse[0] + actorState.mouseX
    const z = DESK.mouse[1] + actorState.mouseZ + 0.02
    // lifts in an arc while travelling between keyboard and mouse
    const y = DESK.y + 0.125 - click * 0.014 + onMouse * (1 - onMouse) * 0.22
    out.handR.lerp(toLocal(tmpVector, x, y, z, yaw), onMouse)
  }

  actorState.mail = smoothstep(0, 0.14, t) - smoothstep(3.7, 4.0, t)
  return yaw
}

function Chair({ swivel }: { swivel: React.Ref<THREE.Group> }) {
  return (
    <group>
      <group ref={swivel}>
        <RoundedBox
          args={[0.8, 0.1, 0.74]}
          radius={0.045}
          smoothness={3}
          position={[0, DESK.seatTop - 0.07, 0]}
          material={M.white}
          castShadow
        />
        <RoundedBox
          args={[0.7, 0.06, 0.64]}
          radius={0.03}
          smoothness={3}
          position={[0, DESK.seatTop - 0.02, 0]}
          material={M.matchaSoft}
        />
        {/* backrest sits behind the passenger (-z of the seat) */}
        <RoundedBox
          args={[0.74, 0.74, 0.1]}
          radius={0.05}
          smoothness={3}
          position={[0, 0.86, -0.39]}
          rotation={[-0.1, 0, 0]}
          material={M.white}
          castShadow
        />
        <RoundedBox
          args={[0.6, 0.58, 0.05]}
          radius={0.025}
          smoothness={3}
          position={[0, 0.87, -0.345]}
          rotation={[-0.1, 0, 0]}
          material={M.matchaSoft}
        />
        <mesh position={[0, 0.5, -0.4]} material={M.metal} castShadow>
          <cylinderGeometry args={[0.03, 0.03, 0.36, 10]} />
        </mesh>
      </group>
      <mesh position={[0, 0.17, 0]} material={M.metal} castShadow>
        <cylinderGeometry args={[0.045, 0.045, 0.24, 12]} />
      </mesh>
      {Array.from({ length: 5 }, (_, i) => (
        <group key={i} rotation={[0, (i / 5) * Math.PI * 2, 0]}>
          <mesh
            position={[0, 0.07, 0.2]}
            rotation={[Math.PI / 2, 0, 0]}
            material={M.metal}
            castShadow
          >
            <capsuleGeometry args={[0.028, 0.36, 4, 8]} />
          </mesh>
          <mesh position={[0, 0.04, 0.39]} material={M.dark} castShadow>
            <sphereGeometry args={[0.042, 10, 8]} />
          </mesh>
        </group>
      ))}
    </group>
  )
}

/**
 * The main character and everything that moves with it: the swivel chair,
 * the teleporter pad and the hologram twin used by the scan.
 */
export function Actor() {
  const solid = useRef<CharacterHandle>(null)
  const twin = useRef<CharacterHandle>(null)
  const chair = useRef<THREE.Group>(null)
  const swivel = useRef<THREE.Group>(null)
  const pad = useRef<THREE.Group>(null)
  const clocks = useRef({ greet: -1, loop: 0 })
  const poses = useMemo(
    () => ({
      out: createPose(),
      desk: createPose(),
      script: createPose(),
      a: createPose(),
      b: createPose(),
    }),
    []
  )
  const padMaterials = useMemo(
    () => ({
      body: new THREE.MeshBasicMaterial({
        color: "#0a2a7d",
        toneMapped: false,
      }),
      top: new THREE.MeshBasicMaterial({ color: "#061c5c", toneMapped: false }),
      glow: new THREE.MeshBasicMaterial({
        color: COLORS.holo,
        toneMapped: false,
      }),
    }),
    []
  )

  useFrame(({ clock }, delta) => {
    // real time, only guarding against the jump after a background tab
    const dt = Math.min(delta, 0.25)
    const time = clock.elapsedTime
    const p = store.intro
    const s = stage(p)
    const c = clocks.current
    const visible = !store.covered

    // ── time-driven part: greet once, then the work loop ──
    if (c.greet < 0 && store.reveal > 0.62) c.greet = 0
    if (c.greet >= 0) c.greet += dt
    const greeting = c.greet >= 0 && c.greet < GREET_END
    const working = c.greet >= GREET_END

    let deskYaw = LAYOUT.deskYaw
    if (working) {
      const atDesk = visible && s.script < 0.02
      if (atDesk) c.loop = (c.loop + dt) % DESK_LOOP
      const audible = sound.desk(atDesk, c.loop)
      if (audible >= 0) {
        // the recording is the master clock; only correct real drift
        const drift = Math.abs(audible - c.loop)
        if (drift > 0.12 && drift < DESK_LOOP - 0.12) c.loop = audible
      }
      deskYaw = workPose(poses.desk, c.loop, time)
    } else {
      sound.desk(false, 0)
      actorState.mail = 0
      actorState.keyDown = 0
      actorState.mouseX = 0
      actorState.mouseZ = 0
      // hands on the keyboard, waiting
      seatedBase(poses.desk, time)
      const [keyboardX, keyboardZ] = DESK.keyboard
      const z = keyboardZ + 0.03
      toLocal(poses.desk.handL, keyboardX - 0.16, HAND_Y, z, Math.PI)
      toLocal(poses.desk.handR, keyboardX + 0.16, HAND_Y, z, Math.PI)
      if (greeting) {
        const g = c.greet
        const turned = smoothstep(0.1, 0.8, g) - smoothstep(2.95, 3.75, g)
        const hands = smoothstep(0.05, 0.45, g) - smoothstep(3.3, 3.75, g)
        deskYaw = lerp(LAYOUT.deskYaw, GREET_YAW, turned)
        mixPose(poses.desk, poses.desk, greetPose(poses.a, time), hands)
      }
    }

    // ── scroll-driven part: hop off, walk, ride the pad down ──
    const script = poses.script
    if (s.script > 0) {
      standPose(poses.a, time)
      if (s.walking > 0)
        mixPose(poses.a, poses.a, walkPose(poses.b, s.walked), s.walking)

      // in the air: arms up, knees tucked; then a little squat on landing
      const air = s.hop < 1 ? Math.sin(s.hop * Math.PI) : 0
      const landing =
        smoothstep(0.8, 1, s.hop) *
        (1 - smoothstep(CUE.jump, CUE.jump + 0.04, p))
      poses.a.hipY -= landing * 0.08
      poses.a.lean += landing * 0.12
      poses.a.handL.y += air * 0.3
      poses.a.handR.y += air * 0.3
      poses.a.handL.x += air * 0.08
      poses.a.handR.x -= air * 0.08
      poses.a.footL.y += air * 0.07
      poses.a.footR.y += air * 0.07

      // riding down: look up at the room drifting away, arms out for balance
      const ride = Math.sin(s.descent * Math.PI)
      poses.a.headPitch -= ride * 0.22
      poses.a.handL.x += ride * 0.06
      poses.a.handR.x -= ride * 0.06
      // stand still while being scanned
      const still = 1 - smoothstep(CUE.downEnd, 1, p)
      poses.a.headYaw *= still
      poses.a.headPitch *= still

      mixPose(script, poses.a, lapPose(poses.b, time), s.sit)
    }

    const pose = mixPose(poses.out, poses.desk, script, s.script)
    const turnOut = lerp(
      LAYOUT.deskYaw,
      LAYOUT.outYaw,
      smoothstep(0, CUE.turn, p)
    )
    const yaw = lerp(deskYaw, s.yaw, s.script)
    const chairYaw = lerp(deskYaw, turnOut, s.script)

    // pop-in together with the rest of the room
    const pop = clamp01((store.reveal * 2.4 - 3 * 0.08) / 0.6)
    const scale = pop >= 1 ? 1 : Math.max(0.001, backOut(pop))

    for (const handle of [solid.current, twin.current]) {
      const group = handle?.group
      if (!handle || !group) continue
      group.position.set(s.x, s.y, s.z)
      group.rotation.y = yaw
      group.scale.setScalar(scale)
      handle.apply(pose)
    }
    if (solid.current?.group) solid.current.group.visible = visible && pop > 0
    if (twin.current?.group)
      twin.current.group.visible = visible && p >= CUE.downEnd - 0.02

    if (chair.current) {
      chair.current.visible = visible && pop > 0 && s.descent < 0.8
      chair.current.scale.setScalar(scale)
    }
    // the chair faces the same way as its passenger
    if (swivel.current) swivel.current.rotation.y = chairYaw

    if (pad.current) {
      pad.current.visible = visible && s.pad > 0
      pad.current.position.y = -s.descent * LAYOUT.depth
      pad.current.scale.setScalar(Math.max(0.001, s.pad))
    }

    // ── hologram scan: the solid body is cut away as the scan rises ──
    const feet = -LAYOUT.depth + LAYOUT.platformTop
    const scan = clamp01(store.about / 0.88)
    const scanning = visible && p >= CUE.downEnd
    scanPlane.constant = scanning
      ? -(feet + scan * CHARACTER_HEIGHT * 1.03)
      : 1e6
    hologramUniforms.uTime.value = time
    hologramUniforms.uOpacity.value = s.lab
    hologramUniforms.uScan.value = scan * 1.03
    hologramUniforms.uBase.value = feet
    hologramUniforms.uHeight.value = CHARACTER_HEIGHT
  })

  return (
    <>
      <group ref={chair} position={[LAYOUT.chair[0], 0, LAYOUT.chair[1]]}>
        <Chair swivel={swivel} />
      </group>

      <Character handle={solid} />
      <Character handle={twin} override={hologramMaterial} visible={false} />

      {/* teleporter pad */}
      <group position={[LAYOUT.pad[0], 0, LAYOUT.pad[1]]}>
        <group ref={pad} visible={false}>
          <mesh
            position={[0, LAYOUT.platformTop / 2, 0]}
            material={padMaterials.body}
          >
            <cylinderGeometry args={[1.2, 1.35, LAYOUT.platformTop, 64]} />
          </mesh>
          <mesh
            position={[0, LAYOUT.platformTop + 0.002, 0]}
            rotation={[-Math.PI / 2, 0, 0]}
            material={padMaterials.top}
          >
            <circleGeometry args={[1.2, 64]} />
          </mesh>
          {[
            [1.02, 1.07],
            [0.7, 0.715],
          ].map(([inner, outer]) => (
            <mesh
              key={inner}
              position={[0, LAYOUT.platformTop + 0.006, 0]}
              rotation={[-Math.PI / 2, 0, 0]}
              material={padMaterials.glow}
            >
              <ringGeometry args={[inner, outer, 96]} />
            </mesh>
          ))}
        </group>
      </group>
    </>
  )
}
