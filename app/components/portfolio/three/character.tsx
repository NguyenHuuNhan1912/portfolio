import { RoundedBox } from "@react-three/drei"
import type { ThreeElements } from "@react-three/fiber"
import { useImperativeHandle, useMemo, useRef } from "react"
import * as THREE from "three"

/**
 * The avatar: black swept-up hair, navy blazer over a white shirt.
 * It is a small rig, not a fixed statue — arms and legs are solved with
 * two-bone IK from hand / foot targets, so any pose is just a `Pose`.
 *
 * Local space: the character faces +z, feet on y = 0.
 * "L" is the +x side, "R" the -x side (the character's right hand).
 */

// ── proportions ──────────────────────────────────────────────
const UPPER_ARM = 0.27
const FOREARM = 0.25
const THIGH = 0.31
const SHIN = 0.31
const ANKLE = 0.09 // ankle height above the sole
const SHOULDER_X = 0.265
const SHOULDER_Y = 0.5 // above the pelvis
const HIP_X = 0.115
const HEAD_Y = 0.955 // head centre above the pelvis
const HEAD_SCALE = 0.86
export const STAND_HIP = THIGH + SHIN + ANKLE - 0.015
export const CHARACTER_HEIGHT = STAND_HIP + HEAD_Y + 0.44

// ── materials ────────────────────────────────────────────────
/** Everything below this plane is cut away (hologram scan). */
export const scanPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 1e6)

const cloth = (color: string, roughness = 0.8) =>
  new THREE.MeshStandardMaterial({
    color,
    roughness,
    clippingPlanes: [scanPlane],
  })

const C = {
  skin: cloth("#eeb894", 0.72),
  skinShade: cloth("#e3a583", 0.75),
  hair: cloth("#1b181d", 0.82),
  hairSide: cloth("#221e25", 0.88),
  blazer: cloth("#1f2f5c", 0.85),
  lapel: cloth("#2b3f78", 0.8),
  shirt: cloth("#fdfcf9", 0.7),
  pants: cloth("#2a2d3c", 0.85),
  shoe: cloth("#fbfaf7", 0.6),
  sole: cloth("#cfd3dc", 0.7),
  eye: cloth("#16131a", 0.25),
  brow: cloth("#17141a", 0.7),
  mouth: cloth("#b45a55", 0.6),
  white: cloth("#ffffff", 0.3),
}

// ── pose ─────────────────────────────────────────────────────
export type Pose = {
  /** pelvis height / forward offset */
  hipY: number
  hipZ: number
  /** torso pitch (forward) and yaw */
  lean: number
  twist: number
  headYaw: number
  headPitch: number
  headRoll: number
  /** hand centres */
  handL: THREE.Vector3
  handR: THREE.Vector3
  /** ankles */
  footL: THREE.Vector3
  footR: THREE.Vector3
  /** shoe pitch (toes down > 0) */
  toeL: number
  toeR: number
}

export const createPose = (): Pose => ({
  hipY: STAND_HIP,
  hipZ: 0,
  lean: 0,
  twist: 0,
  headYaw: 0,
  headPitch: 0,
  headRoll: 0,
  handL: new THREE.Vector3(0.36, 0.72, 0.04),
  handR: new THREE.Vector3(-0.36, 0.72, 0.04),
  footL: new THREE.Vector3(HIP_X, ANKLE, 0),
  footR: new THREE.Vector3(-HIP_X, ANKLE, 0),
  toeL: 0,
  toeR: 0,
})

const NUMERIC = [
  "hipY",
  "hipZ",
  "lean",
  "twist",
  "headYaw",
  "headPitch",
  "headRoll",
  "toeL",
  "toeR",
] as const
const VECTORS = ["handL", "handR", "footL", "footR"] as const

export function copyPose(out: Pose, from: Pose) {
  for (const key of NUMERIC) out[key] = from[key]
  for (const key of VECTORS) out[key].copy(from[key])
  return out
}

/** out = a + (b - a) * t (out may be a) */
export function mixPose(out: Pose, a: Pose, b: Pose, t: number) {
  for (const key of NUMERIC) out[key] = a[key] + (b[key] - a[key]) * t
  for (const key of VECTORS) out[key].lerpVectors(a[key], b[key], t)
  return out
}

/** Relaxed standing pose with a little breathing. */
export function standPose(out: Pose, time: number) {
  const breathe = Math.sin(time * 1.6)
  out.hipY = STAND_HIP + breathe * 0.006
  out.hipZ = 0
  out.lean = 0.02
  out.twist = 0
  out.headYaw = Math.sin(time * 0.5) * 0.12
  out.headPitch = Math.sin(time * 0.7) * 0.03
  out.headRoll = 0
  out.handL.set(0.34, 0.71 + breathe * 0.006, 0.05)
  out.handR.set(-0.34, 0.71 + breathe * 0.006, 0.05)
  out.footL.set(HIP_X + 0.01, ANKLE, 0)
  out.footR.set(-HIP_X - 0.01, ANKLE, 0)
  out.toeL = 0
  out.toeR = 0
  return out
}

/** Standing and waving with the right hand. */
export function wavePose(out: Pose, time: number) {
  standPose(out, time)
  const swing = Math.sin(time * 7)
  out.handR.set(-0.5 - swing * 0.11, 1.56 + Math.abs(swing) * 0.02, 0.14)
  out.headRoll = -0.08 + swing * 0.02
  out.headYaw = 0
  out.twist = -0.06
  return out
}

/** Walk cycle; `distance` is how far the character has walked. */
export function walkPose(out: Pose, distance: number) {
  const phase = (distance / 0.7) * Math.PI * 2
  const s = Math.sin(phase)
  const c = Math.cos(phase)
  out.hipY = STAND_HIP - 0.03 + Math.abs(c) * 0.03
  out.hipZ = 0
  out.lean = 0.07
  out.twist = s * 0.12
  out.headYaw = -s * 0.06
  out.headPitch = 0
  out.headRoll = 0
  // feet: one swings forward in the air while the other pushes back
  out.footL.set(HIP_X, ANKLE + Math.max(0, c) * 0.12, s * 0.19)
  out.footR.set(-HIP_X, ANKLE + Math.max(0, -c) * 0.12, -s * 0.19)
  out.toeL = Math.max(0, c) * 0.5 - Math.max(0, -s) * 0.25
  out.toeR = Math.max(0, -c) * 0.5 - Math.max(0, s) * 0.25
  // arms swing against the legs
  out.handL.set(0.36, 0.8, -s * 0.22 + 0.03)
  out.handR.set(-0.36, 0.8, s * 0.22 + 0.03)
  return out
}

// ── IK helpers ───────────────────────────────────────────────
const UP = new THREE.Vector3(0, 1, 0)
const tmp = {
  direction: new THREE.Vector3(),
  perpendicular: new THREE.Vector3(),
  joint: new THREE.Vector3(),
  end: new THREE.Vector3(),
  root: new THREE.Vector3(),
  target: new THREE.Vector3(),
  pole: new THREE.Vector3(),
  quaternion: new THREE.Quaternion(),
  euler: new THREE.Euler(0, 0, 0, "YXZ"),
}

/** Two-bone IK. Writes the joint (elbow / knee) and the reachable end point. */
function solve(
  root: THREE.Vector3,
  target: THREE.Vector3,
  upper: number,
  lower: number,
  pole: THREE.Vector3,
  joint: THREE.Vector3,
  end: THREE.Vector3
) {
  const direction = tmp.direction.subVectors(target, root)
  const reach = THREE.MathUtils.clamp(
    direction.length(),
    Math.abs(upper - lower) + 0.01,
    upper + lower - 0.002
  )
  direction.normalize()
  const cos =
    (upper * upper + reach * reach - lower * lower) / (2 * upper * reach)
  const along = upper * cos
  const height = upper * Math.sqrt(Math.max(0, 1 - cos * cos))
  const perpendicular = tmp.perpendicular
    .copy(pole)
    .addScaledVector(direction, -pole.dot(direction))
  if (perpendicular.lengthSq() < 1e-6) perpendicular.set(0, 0, 1)
  perpendicular.normalize()
  joint
    .copy(root)
    .addScaledVector(direction, along)
    .addScaledVector(perpendicular, height)
  end.copy(root).addScaledVector(direction, reach)
}

/** Puts a capsule (built along +y) between two points. */
function place(
  mesh: THREE.Object3D | null,
  a: THREE.Vector3,
  b: THREE.Vector3
) {
  if (!mesh) return
  mesh.position.addVectors(a, b).multiplyScalar(0.5)
  tmp.direction.subVectors(b, a).normalize()
  mesh.quaternion.setFromUnitVectors(UP, tmp.direction)
}

// ── component ────────────────────────────────────────────────
export type CharacterHandle = {
  group: THREE.Group | null
  apply: (pose: Pose) => void
}

type CharacterProps = ThreeElements["group"] & {
  /** When set, every part is rendered with this material (hologram). */
  override?: THREE.Material
  handle?: React.Ref<CharacterHandle>
}

export function Character({ override, handle, ...props }: CharacterProps) {
  const group = useRef<THREE.Group>(null)
  const torso = useRef<THREE.Group>(null)
  const head = useRef<THREE.Group>(null)
  const pelvis = useRef<THREE.Mesh>(null)
  const parts = useRef<Record<string, THREE.Object3D | null>>({})
  const part = (name: string) => (object: THREE.Object3D | null) => {
    parts.current[name] = object
  }

  const mat = (material: THREE.Material) => override ?? material
  const casts = !override

  const shirtPanel = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(-0.14, 0.2)
    shape.lineTo(0.14, 0.2)
    shape.lineTo(0, -0.12)
    shape.closePath()
    return new THREE.ShapeGeometry(shape)
  }, [])
  // one lapel (the +x one); the other is the same shape mirrored
  const lapel = useMemo(() => {
    const shape = new THREE.Shape()
    shape.moveTo(0.012, -0.15) // where the two lapels meet
    shape.lineTo(0.078, 0.215) // along the shirt, up to the collar
    shape.lineTo(0.185, 0.2)
    shape.lineTo(0.205, 0.12) // notch
    shape.lineTo(0.15, 0.1)
    shape.lineTo(0.165, 0.03)
    shape.closePath()
    const geometry = new THREE.ExtrudeGeometry(shape, {
      depth: 0.018,
      bevelEnabled: false,
    })
    return geometry
  }, [])

  useImperativeHandle(
    handle,
    () => ({
      get group() {
        return group.current
      },
      apply(pose: Pose) {
        const p = parts.current
        const torsoGroup = torso.current
        if (!torsoGroup) return

        // pelvis + torso
        pelvis.current?.position.set(0, pose.hipY - 0.02, pose.hipZ)
        torsoGroup.position.set(0, pose.hipY, pose.hipZ)
        torsoGroup.rotation.set(pose.lean, pose.twist, 0, "YXZ")
        head.current?.rotation.set(
          pose.headPitch - pose.lean * 0.85,
          pose.headYaw,
          pose.headRoll,
          "YXZ"
        )

        // arms — solved in torso space
        tmp.quaternion.copy(torsoGroup.quaternion).invert()
        for (const side of [1, -1] as const) {
          const name = side === 1 ? "L" : "R"
          const target = tmp.target
            .copy(side === 1 ? pose.handL : pose.handR)
            .sub(torsoGroup.position)
            .applyQuaternion(tmp.quaternion)
          const root = tmp.root.set(side * SHOULDER_X, SHOULDER_Y, 0)
          // elbows point down, back and a little outwards
          const pole = tmp.pole.set(side * 0.55, -1, -0.75)
          solve(root, target, UPPER_ARM, FOREARM, pole, tmp.joint, tmp.end)
          place(p[`upperArm${name}`], root, tmp.joint)
          place(p[`foreArm${name}`], tmp.joint, tmp.end)
          const hand = p[`hand${name}`]
          if (hand) {
            hand.position.copy(tmp.end)
            tmp.direction.subVectors(tmp.end, tmp.joint).normalize()
            hand.quaternion.setFromUnitVectors(UP, tmp.direction.negate())
          }
        }

        // legs — solved in root space
        for (const side of [1, -1] as const) {
          const name = side === 1 ? "L" : "R"
          const root = tmp.root.set(side * HIP_X, pose.hipY - 0.03, pose.hipZ)
          const target = side === 1 ? pose.footL : pose.footR
          const pole = tmp.pole.set(side * 0.12, 0.25, 1)
          solve(root, target, THIGH, SHIN, pole, tmp.joint, tmp.end)
          place(p[`thigh${name}`], root, tmp.joint)
          place(p[`shin${name}`], tmp.joint, tmp.end)
          const shoe = p[`shoe${name}`]
          if (shoe) {
            shoe.position.copy(tmp.end)
            shoe.rotation.set(side === 1 ? pose.toeL : pose.toeR, 0, 0)
          }
        }
      },
    }),
    []
  )

  const limb = (
    name: string,
    radius: number,
    length: number,
    material: THREE.Material
  ) => (
    <mesh ref={part(name)} material={mat(material)} castShadow={casts}>
      <capsuleGeometry args={[radius, length, 6, 14]} />
    </mesh>
  )

  return (
    <group ref={group} {...props}>
      {/* ── legs (root space) ── */}
      <mesh
        ref={pelvis}
        scale={[1.12, 0.8, 0.85]}
        material={mat(C.pants)}
        castShadow={casts}
      >
        <sphereGeometry args={[0.2, 20, 14]} />
      </mesh>
      {(["L", "R"] as const).map((side) => (
        <group key={side}>
          {limb(`thigh${side}`, 0.105, THIGH, C.pants)}
          {limb(`shin${side}`, 0.095, SHIN, C.pants)}
          <group ref={part(`shoe${side}`)}>
            <RoundedBox
              args={[0.18, 0.11, 0.33]}
              radius={0.05}
              smoothness={3}
              position={[0, -0.03, 0.065]}
              material={mat(C.shoe)}
              castShadow={casts}
            />
            <RoundedBox
              args={[0.19, 0.035, 0.34]}
              radius={0.015}
              smoothness={2}
              position={[0, -0.073, 0.065]}
              material={mat(C.sole)}
            />
          </group>
        </group>
      ))}

      {/* ── torso (pivot at the pelvis) ── */}
      <group ref={torso}>
        {/* blazer body */}
        <mesh
          position={[0, 0.27, 0]}
          scale={[1.16, 1, 0.84]}
          material={mat(C.blazer)}
          castShadow={casts}
        >
          <capsuleGeometry args={[0.215, 0.26, 8, 22]} />
        </mesh>
        {/* hem flares out a little */}
        <mesh
          position={[0, 0.05, 0]}
          scale={[1.16, 1, 0.84]}
          material={mat(C.blazer)}
        >
          <cylinderGeometry args={[0.215, 0.235, 0.16, 22]} />
        </mesh>
        {/* shoulders */}
        {[1, -1].map((side) => (
          <mesh
            key={side}
            position={[side * 0.235, 0.485, 0]}
            scale={[1.05, 0.8, 0.95]}
            material={mat(C.blazer)}
            castShadow={casts}
          >
            <sphereGeometry args={[0.1, 16, 12]} />
          </mesh>
        ))}

        {!override && (
          <>
            {/* shirt in the open collar of the blazer */}
            <mesh
              geometry={shirtPanel}
              position={[0, 0.4, 0.192]}
              rotation={[-0.06, 0, 0]}
              material={C.shirt}
            />
            {/* notch lapels framing the shirt */}
            {[1, -1].map((side) => (
              <mesh
                key={side}
                geometry={lapel}
                position={[0, 0.4, 0.196]}
                rotation={[-0.06, side * 0.3, 0]}
                scale={[side, 1, 1]}
                material={C.lapel}
              />
            ))}
            {/* shirt collar */}
            {[1, -1].map((side) => (
              <RoundedBox
                key={side}
                args={[0.12, 0.055, 0.035]}
                radius={0.012}
                smoothness={2}
                position={[side * 0.068, 0.6, 0.112]}
                rotation={[-0.35, side * 0.55, side * -0.5]}
                material={C.shirt}
              />
            ))}
            {/* front seam + buttons */}
            <mesh position={[0, 0.12, 0.193]} material={C.lapel}>
              <boxGeometry args={[0.012, 0.3, 0.012]} />
            </mesh>
            {[0.2, 0.1].map((y) => (
              <mesh key={y} position={[0.03, y, 0.197]} material={C.eye}>
                <sphereGeometry args={[0.017, 10, 8]} />
              </mesh>
            ))}
          </>
        )}

        {/* neck */}
        <mesh position={[0, 0.64, 0]} material={mat(C.skinShade)}>
          <cylinderGeometry args={[0.085, 0.095, 0.14, 16]} />
        </mesh>

        {/* ── head ── */}
        <group ref={head} position={[0, HEAD_Y, 0]} scale={HEAD_SCALE}>
          <mesh
            scale={[0.98, 1.03, 0.96]}
            material={mat(C.skin)}
            castShadow={casts}
          >
            <sphereGeometry args={[0.4, 40, 30]} />
          </mesh>
          {/* ears */}
          {[1, -1].map((side) => (
            <mesh
              key={side}
              position={[side * 0.385, -0.05, -0.02]}
              scale={[0.5, 1, 0.75]}
              material={mat(C.skin)}
            >
              <sphereGeometry args={[0.085, 14, 12]} />
            </mesh>
          ))}

          {/* hair: short on the sides and back, hairline high on the forehead */}
          <mesh
            position={[0, 0.012, -0.012]}
            rotation={[-0.6, 0, 0]}
            scale={[1.035, 1.05, 1.04]}
            material={mat(C.hairSide)}
            castShadow={casts}
          >
            <sphereGeometry args={[0.4, 40, 20, 0, Math.PI * 2, 0, 1.6]} />
          </mesh>
          {/* …and the volume on top, swept up at the front and to one side */}
          {(
            [
              // x, y, z, radius, scale, rotation
              [0.0, 0.25, -0.05, 0.3, [1.08, 0.74, 1.15], [0.12, 0, 0]],
              [0.02, 0.36, 0.15, 0.2, [1.5, 0.6, 1.1], [-0.42, 0, 0.1]],
              [
                0.09,
                0.415,
                0.265,
                0.13,
                [1.75, 0.62, 0.85],
                [-0.75, 0.12, 0.16],
              ],
              [-0.15, 0.385, 0.24, 0.11, [1.5, 0.6, 0.85], [-0.7, -0.1, -0.05]],
              [0.25, 0.3, 0.1, 0.14, [0.75, 0.8, 1.5], [-0.25, 0, 0.3]],
              [-0.25, 0.3, 0.08, 0.14, [0.75, 0.8, 1.5], [-0.25, 0, -0.3]],
            ] as [number, number, number, number, number[], number[]][]
          ).map(([x, y, z, radius, scale, rotation], i) => (
            <mesh
              key={i}
              position={[x, y, z]}
              rotation={rotation as [number, number, number]}
              scale={scale as [number, number, number]}
              material={mat(C.hair)}
              castShadow={casts}
            >
              <sphereGeometry args={[radius, 24, 16]} />
            </mesh>
          ))}

          {!override && (
            <>
              {/* eyes */}
              {[1, -1].map((side) => (
                <group key={side} position={[side * 0.142, -0.035, 0.352]}>
                  <mesh scale={[0.95, 1.25, 0.5]} material={C.eye}>
                    <sphereGeometry args={[0.052, 16, 14]} />
                  </mesh>
                  <mesh
                    position={[side * -0.016, 0.026, 0.024]}
                    material={C.white}
                  >
                    <sphereGeometry args={[0.014, 8, 8]} />
                  </mesh>
                </group>
              ))}
              {/* eyebrows */}
              {[1, -1].map((side) => (
                <mesh
                  key={side}
                  position={[side * 0.148, 0.075, 0.365]}
                  rotation={[0, side * 0.3, Math.PI / 2 - side * 0.1]}
                  scale={[1, 1, 0.55]}
                  material={C.brow}
                >
                  <capsuleGeometry args={[0.017, 0.09, 4, 10]} />
                </mesh>
              ))}
              {/* nose */}
              <mesh position={[0, -0.105, 0.385]} material={C.skinShade}>
                <sphereGeometry args={[0.04, 12, 10]} />
              </mesh>
              {/* smile */}
              <mesh
                position={[0, -0.185, 0.343]}
                rotation={[-0.5, 0, Math.PI]}
                scale={[1, 1, 0.55]}
                material={C.mouth}
              >
                <torusGeometry args={[0.06, 0.0095, 8, 18, Math.PI]} />
              </mesh>
            </>
          )}
        </group>

        {/* ── arms (torso space) ── */}
        {(["L", "R"] as const).map((side) => (
          <group key={side}>
            {limb(`upperArm${side}`, 0.08, UPPER_ARM, C.blazer)}
            {limb(`foreArm${side}`, 0.073, FOREARM, C.blazer)}
            <group ref={part(`hand${side}`)}>
              {/* shirt cuff */}
              <mesh position={[0, 0.075, 0]} material={mat(C.shirt)}>
                <cylinderGeometry args={[0.078, 0.078, 0.03, 16]} />
              </mesh>
              <mesh material={mat(C.skin)} castShadow={casts}>
                <sphereGeometry args={[0.083, 16, 14]} />
              </mesh>
              <mesh
                position={[side === "L" ? -0.055 : 0.055, -0.01, 0.045]}
                material={mat(C.skin)}
              >
                <sphereGeometry args={[0.036, 10, 8]} />
              </mesh>
            </group>
          </group>
        ))}
      </group>
    </group>
  )
}
