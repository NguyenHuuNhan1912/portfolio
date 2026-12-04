import { RoundedBox } from "@react-three/drei"
import { useFrame, useLoader, type ThreeElements } from "@react-three/fiber"
import { Suspense, useMemo, useRef, useState } from "react"
import * as THREE from "three"

import meUrl from "~/assets/images/me.jpg"

import { sound, useSoundOn } from "../sound"
import { clamp01, store } from "../store"
import { M, basic } from "./materials"
import { Monstera } from "./plant"
import {
  useCodeScreen,
  useLogoTexture,
  useMailTexture,
  useNoteTexture,
  usePreviewScreen,
} from "./screens"
import { DESK, actorState, stage } from "./stage"

const DESK_Y = DESK.y
const SCREEN_W = 1.36
const SCREEN_H = 0.8
const MONITOR_X = 0.77
const MONITOR_Z = -0.78
const MONITOR_TURN = 0.2

/** Props only react to the pointer while the hero is on screen. */
const interactive = () => store.intro < 0.04 && !store.covered

const backOut = (t: number) => {
  const c = 1.70158
  return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2)
}

/** Scales its children in with a little overshoot, staggered by `order`. */
function Pop({
  order,
  children,
  ...props
}: ThreeElements["group"] & { order: number }) {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    const group = ref.current
    if (!group) return
    const t = clamp01((store.reveal * 2.4 - order * 0.08) / 0.6)
    group.visible = t > 0
    group.scale.setScalar(t >= 1 ? 1 : Math.max(0.001, backOut(t)))
  })
  return (
    <group {...props}>
      <group ref={ref}>{children}</group>
    </group>
  )
}

const pointerHandlers = {
  onPointerOver: () => {
    if (interactive()) document.body.style.cursor = "pointer"
  },
  onPointerOut: () => {
    document.body.style.cursor = ""
  },
}

// ── desk ─────────────────────────────────────────────────────
function Monitor({
  map,
  children,
  ...props
}: ThreeElements["group"] & { map: THREE.Texture }) {
  const screen = useMemo(
    () => new THREE.MeshBasicMaterial({ map, toneMapped: false }),
    [map]
  )
  const led = useMemo(() => basic("#7dffb0"), [])
  const centre = 0.25 + SCREEN_H / 2
  return (
    <group {...props}>
      {/* slim bezel + screen */}
      <RoundedBox
        args={[SCREEN_W + 0.06, SCREEN_H + 0.06, 0.045]}
        radius={0.02}
        smoothness={3}
        position={[0, centre, 0]}
        material={M.darker}
        castShadow
      />
      <mesh position={[0, centre, 0.0235]} material={screen}>
        <planeGeometry args={[SCREEN_W, SCREEN_H]} />
      </mesh>
      {/* chin with power light */}
      <RoundedBox
        args={[SCREEN_W + 0.06, 0.07, 0.05]}
        radius={0.02}
        smoothness={3}
        position={[0, centre - SCREEN_H / 2 - 0.05, 0]}
        material={M.aluminium}
        castShadow
      />
      <mesh
        position={[SCREEN_W / 2 - 0.06, centre - SCREEN_H / 2 - 0.05, 0.027]}
        material={led}
      >
        <circleGeometry args={[0.012, 12]} />
      </mesh>
      {/* back housing */}
      <RoundedBox
        args={[SCREEN_W * 0.55, SCREEN_H * 0.5, 0.07]}
        radius={0.03}
        smoothness={3}
        position={[0, centre, -0.045]}
        material={M.dark}
      />
      {children}
      {/* aluminium stand */}
      <RoundedBox
        args={[0.11, 0.46, 0.035]}
        radius={0.015}
        smoothness={3}
        position={[0, 0.25, -0.09]}
        rotation={[0.12, 0, 0]}
        material={M.aluminium}
        castShadow
      />
      <RoundedBox
        args={[0.52, 0.03, 0.34]}
        radius={0.014}
        smoothness={3}
        position={[0, 0.015, -0.06]}
        material={M.aluminium}
        castShadow
      />
    </group>
  )
}

/** "New mail" toast that pops up on the left monitor. */
function MailToast(props: ThreeElements["group"]) {
  const ref = useRef<THREE.Mesh>(null)
  const map = useMailTexture()
  const material = useMemo(
    () =>
      new THREE.MeshBasicMaterial({
        map,
        transparent: true,
        toneMapped: false,
      }),
    [map]
  )
  useFrame(() => {
    const toast = ref.current
    if (!toast) return
    const shown = actorState.mail
    toast.visible = shown > 0.01
    toast.scale.setScalar(Math.max(0.001, backOut(clamp01(shown))))
  })
  return (
    <group {...props}>
      <mesh ref={ref} material={material} visible={false}>
        <planeGeometry args={[0.6, 0.2]} />
      </mesh>
    </group>
  )
}

function Keyboard(props: ThreeElements["group"]) {
  const keys = useRef<THREE.InstancedMesh>(null)
  const columns = 11
  const rows = 4
  const dummy = useMemo(() => new THREE.Object3D(), [])

  useFrame(() => {
    const mesh = keys.current
    if (!mesh) return
    const pressed = (actorState.keyIndex * 17 + 5) % (rows * columns)
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < columns; c++) {
        const i = r * columns + c
        const down = i === pressed ? actorState.keyDown : 0
        dummy.position.set(
          (c - (columns - 1) / 2) * 0.064,
          0.034 - down * 0.012,
          (r - (rows - 1) / 2) * 0.064
        )
        dummy.updateMatrix()
        mesh.setMatrixAt(i, dummy.matrix)
      }
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group {...props}>
      <RoundedBox
        args={[0.76, 0.04, 0.3]}
        radius={0.018}
        smoothness={3}
        position={[0, 0.02, 0]}
        material={M.dark}
        castShadow
      />
      <instancedMesh
        ref={keys}
        args={[undefined, undefined, columns * rows]}
        material={M.white}
      >
        <boxGeometry args={[0.052, 0.024, 0.052]} />
      </instancedMesh>
    </group>
  )
}

function Mouse() {
  const ref = useRef<THREE.Group>(null)
  useFrame(() => {
    ref.current?.position.set(
      DESK.mouse[0] + actorState.mouseX,
      DESK_Y + 0.012,
      DESK.mouse[1] + actorState.mouseZ
    )
  })
  return (
    <>
      {/* mouse pad */}
      <RoundedBox
        args={[0.56, 0.012, 0.44]}
        radius={0.005}
        smoothness={2}
        position={[DESK.mouse[0] + 0.03, DESK_Y + 0.006, DESK.mouse[1] - 0.02]}
        material={M.matcha}
        receiveShadow
      />
      <group ref={ref}>
        <mesh
          position={[0, 0.03, 0]}
          scale={[1, 0.62, 1.5]}
          material={M.white}
          castShadow
        >
          <sphereGeometry args={[0.075, 24, 16]} />
        </mesh>
        {/* button split + scroll wheel */}
        <mesh position={[0, 0.069, -0.05]} material={M.dark}>
          <boxGeometry args={[0.004, 0.012, 0.085]} />
        </mesh>
        <mesh
          position={[0, 0.073, -0.055]}
          rotation={[0, 0, Math.PI / 2]}
          material={M.matcha}
        >
          <cylinderGeometry args={[0.014, 0.014, 0.012, 12]} />
        </mesh>
      </group>
    </>
  )
}

function Mug(props: ThreeElements["group"]) {
  const steam = useRef<THREE.Group>(null)
  const steamMaterials = useMemo(
    () =>
      [0, 1, 2].map(
        () =>
          new THREE.MeshBasicMaterial({
            color: "#ffffff",
            transparent: true,
            depthWrite: false,
          })
      ),
    []
  )
  useFrame(({ clock }) => {
    steam.current?.children.forEach((puff, i) => {
      const t = (clock.elapsedTime * 0.35 + i / 3) % 1
      puff.position.set(Math.sin(t * 6 + i) * 0.03, 0.2 + t * 0.32, 0)
      puff.scale.setScalar(0.5 + t * 0.9)
      steamMaterials[i].opacity = Math.sin(t * Math.PI) * 0.55
    })
  })
  return (
    <group {...props}>
      <mesh position={[0, 0.085, 0]} material={M.matchaSoft} castShadow>
        <cylinderGeometry args={[0.085, 0.07, 0.17, 20]} />
      </mesh>
      <mesh position={[0, 0.165, 0]} material={M.woodDark}>
        <cylinderGeometry args={[0.072, 0.072, 0.012, 20]} />
      </mesh>
      <mesh position={[0.095, 0.09, 0]} material={M.matchaSoft} castShadow>
        <torusGeometry args={[0.045, 0.014, 8, 16]} />
      </mesh>
      <group ref={steam}>
        {steamMaterials.map((material, i) => (
          <mesh key={i} material={material}>
            <sphereGeometry args={[0.03, 10, 8]} />
          </mesh>
        ))}
      </group>
    </group>
  )
}

function Lamp(props: ThreeElements["group"]) {
  const [on, setOn] = useState(true)
  const bulb = useMemo(() => basic("#fff1b8"), [])
  bulb.color.set(on ? "#fff1b8" : "#8d8778")

  return (
    <group
      {...props}
      {...pointerHandlers}
      onClick={(event) => {
        if (!interactive()) return
        event.stopPropagation()
        sound.click()
        setOn((value) => !value)
      }}
    >
      <mesh position={[0, 0.025, 0]} material={M.navy} castShadow>
        <cylinderGeometry args={[0.17, 0.19, 0.05, 24]} />
      </mesh>
      <group rotation={[0, 0, -0.18]}>
        <mesh position={[0, 0.4, 0]} material={M.metal} castShadow>
          <cylinderGeometry args={[0.022, 0.022, 0.75, 10]} />
        </mesh>
        <group position={[0, 0.78, 0]} rotation={[0, 0, -0.95]}>
          <mesh position={[0, 0.17, 0]} material={M.metal} castShadow>
            <cylinderGeometry args={[0.02, 0.02, 0.36, 10]} />
          </mesh>
          <group position={[0, 0.36, 0]} rotation={[0, 0, -0.75]}>
            <mesh position={[0, -0.06, 0]} material={M.navy} castShadow>
              <cylinderGeometry args={[0.07, 0.2, 0.24, 24, 1, true]} />
            </mesh>
            <mesh position={[0, 0.06, 0]} material={M.navy}>
              <sphereGeometry
                args={[0.07, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]}
              />
            </mesh>
            <mesh position={[0, -0.1, 0]} material={bulb}>
              <sphereGeometry args={[0.075, 16, 12]} />
            </mesh>
            <pointLight
              position={[0, -0.2, 0]}
              color="#ffd9a0"
              intensity={on ? 1.6 : 0}
              distance={2.6}
              decay={1.6}
            />
          </group>
        </group>
      </group>
    </group>
  )
}

const RUBIK_COLORS = [
  "#ffffff", // up
  "#ffd500", // down
  "#c41e3a", // front
  "#ff5800", // back
  "#0051ba", // right
  "#009e60", // left
]
// normal, "right" and "up" axis of each face
const RUBIK_FACES: [number[], number[], number[]][] = [
  [
    [0, 1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
  [
    [0, -1, 0],
    [1, 0, 0],
    [0, 0, 1],
  ],
  [
    [0, 0, 1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  [
    [0, 0, -1],
    [1, 0, 0],
    [0, 1, 0],
  ],
  [
    [1, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
  ],
  [
    [-1, 0, 0],
    [0, 0, 1],
    [0, 1, 0],
  ],
]

/** Solved 3×3 cube. Hover it and it takes a spin. */
function Rubik(props: ThreeElements["group"]) {
  const spin = useRef<THREE.Group>(null)
  const turn = useRef(-1)
  const size = 0.3
  const cell = size / 3

  const setStickers = (mesh: THREE.InstancedMesh | null) => {
    if (!mesh) return
    const dummy = new THREE.Object3D()
    const color = new THREE.Color()
    const forward = new THREE.Vector3(0, 0, 1)
    let i = 0
    RUBIK_FACES.forEach(([normal, right, up], face) => {
      const n = new THREE.Vector3(...normal)
      const r = new THREE.Vector3(...right)
      const u = new THREE.Vector3(...up)
      color.set(RUBIK_COLORS[face])
      for (let a = -1; a <= 1; a++) {
        for (let b = -1; b <= 1; b++) {
          dummy.position
            .copy(n)
            .multiplyScalar(size / 2 + 0.004)
            .addScaledVector(r, a * cell)
            .addScaledVector(u, b * cell)
          dummy.quaternion.setFromUnitVectors(forward, n)
          dummy.updateMatrix()
          mesh.setMatrixAt(i, dummy.matrix)
          mesh.setColorAt(i, color)
          i++
        }
      }
    })
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  }

  useFrame((_, delta) => {
    const group = spin.current
    if (!group || turn.current < 0) return
    turn.current += delta * 1.6
    const t = Math.min(turn.current, 1)
    const eased = t * t * (3 - 2 * t)
    group.position.y = Math.sin(t * Math.PI) * 0.22
    group.rotation.set(eased * Math.PI, eased * Math.PI * 2, 0)
    if (turn.current >= 1) {
      turn.current = -1
      group.rotation.set(0, 0, 0)
    }
  })

  return (
    <group
      {...props}
      onPointerOut={pointerHandlers.onPointerOut}
      onPointerOver={() => {
        if (!interactive()) return
        document.body.style.cursor = "pointer"
        if (turn.current < 0) {
          turn.current = 0
          sound.click()
        }
      }}
    >
      <group position={[0, size / 2, 0]}>
        <group ref={spin}>
          <RoundedBox
            args={[size, size, size]}
            radius={0.018}
            smoothness={3}
            material={M.black}
            castShadow
          />
          <instancedMesh ref={setStickers} args={[undefined, undefined, 54]}>
            <planeGeometry args={[cell * 0.86, cell * 0.86]} />
            <meshStandardMaterial roughness={0.45} side={THREE.DoubleSide} />
          </instancedMesh>
        </group>
      </group>
    </group>
  )
}

/** Bookshelf speaker: click it to switch the sound on and off. */
function Speaker(props: ThreeElements["group"]) {
  const on = useSoundOn()
  const woofer = useRef<THREE.Group>(null)
  const notes = useRef<THREE.Group>(null)
  const noteMap = useNoteTexture()
  const led = useMemo(() => basic("#7dffb0"), [])
  led.color.set(on ? "#7dffb0" : "#5a5f6b")
  const noteMaterials = useMemo(
    () =>
      [0, 1, 2].map(
        () =>
          new THREE.SpriteMaterial({
            map: noteMap,
            transparent: true,
            depthWrite: false,
            opacity: 0,
          })
      ),
    [noteMap]
  )

  useFrame(({ clock }) => {
    const pulse = sound.pulse()
    if (woofer.current) woofer.current.scale.setScalar(1 + pulse * 0.1)
    notes.current?.children.forEach((note, i) => {
      const t = (clock.elapsedTime * 0.45 + i / 3) % 1
      note.position.set(
        0.12 + Math.sin(t * 5 + i * 2) * 0.1,
        0.5 + t * 0.6,
        0.1
      )
      note.scale.setScalar(0.12 + t * 0.06)
      noteMaterials[i].opacity = sound.isOn() ? Math.sin(t * Math.PI) * 0.95 : 0
    })
  })

  return (
    <group
      {...props}
      {...pointerHandlers}
      onClick={(event) => {
        if (!interactive()) return
        event.stopPropagation()
        sound.toggle()
        sound.click()
      }}
    >
      <RoundedBox
        args={[0.34, 0.5, 0.3]}
        radius={0.04}
        smoothness={3}
        position={[0, 0.25, 0]}
        material={M.wood}
        castShadow
      />
      {/* front baffle */}
      <RoundedBox
        args={[0.29, 0.45, 0.02]}
        radius={0.01}
        smoothness={3}
        position={[0, 0.25, 0.146]}
        material={M.darker}
      />
      {/* woofer */}
      <group ref={woofer} position={[0, 0.18, 0.158]}>
        <mesh material={M.aluminium}>
          <torusGeometry args={[0.095, 0.014, 10, 32]} />
        </mesh>
        <mesh material={M.black}>
          <circleGeometry args={[0.094, 28]} />
        </mesh>
        <mesh position={[0, 0, 0.002]} material={M.dark}>
          <sphereGeometry
            args={[0.036, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2]}
          />
        </mesh>
      </group>
      {/* tweeter */}
      <group position={[0, 0.385, 0.158]}>
        <mesh material={M.aluminium}>
          <torusGeometry args={[0.042, 0.009, 8, 24]} />
        </mesh>
        <mesh material={M.black}>
          <circleGeometry args={[0.04, 20]} />
        </mesh>
      </group>
      <mesh position={[0.11, 0.045, 0.158]} material={led}>
        <circleGeometry args={[0.011, 12]} />
      </mesh>
      <group ref={notes}>
        {noteMaterials.map((material, i) => (
          <sprite key={i} material={material} />
        ))}
      </group>
    </group>
  )
}

// ── wall ─────────────────────────────────────────────────────
function Glove({
  logo,
  mirror = 1,
  ...props
}: ThreeElements["group"] & { logo: THREE.Texture; mirror?: 1 | -1 }) {
  const patch = useMemo(
    () =>
      new THREE.MeshStandardMaterial({
        map: logo,
        transparent: true,
        roughness: 0.5,
      }),
    [logo]
  )
  return (
    <group {...props}>
      {/* cuff with a stripe */}
      <mesh position={[0, -0.1, 0]} material={M.leatherWhite} castShadow>
        <cylinderGeometry args={[0.105, 0.125, 0.2, 24]} />
      </mesh>
      <mesh
        position={[0, -0.1, 0]}
        rotation={[Math.PI / 2, 0, 0]}
        material={M.leather}
      >
        <torusGeometry args={[0.119, 0.013, 8, 28]} />
      </mesh>
      {/* fist */}
      <mesh
        position={[0, -0.36, 0.01]}
        scale={[1, 1.12, 0.86]}
        material={M.leather}
        castShadow
      >
        <sphereGeometry args={[0.19, 28, 22]} />
      </mesh>
      <mesh
        position={[0, -0.47, 0.035]}
        scale={[1.05, 0.8, 0.9]}
        material={M.leather}
        castShadow
      >
        <sphereGeometry args={[0.17, 24, 18]} />
      </mesh>
      {/* thumb */}
      <mesh
        position={[mirror * 0.17, -0.34, 0.06]}
        rotation={[0.2, 0, mirror * 0.35]}
        material={M.leather}
        castShadow
      >
        <capsuleGeometry args={[0.062, 0.13, 6, 14]} />
      </mesh>
      {/* white trim around the wrist opening */}
      <mesh
        position={[0, -0.215, 0.005]}
        rotation={[Math.PI / 2, 0, 0]}
        scale={[1, 0.88, 1]}
        material={M.leatherWhite}
      >
        <torusGeometry args={[0.135, 0.016, 8, 32]} />
      </mesh>
      {/* N logo */}
      <mesh
        position={[0, -0.39, 0.176]}
        rotation={[0.1, 0, 0]}
        material={patch}
      >
        <circleGeometry args={[0.1, 32]} />
      </mesh>
    </group>
  )
}

/** A pair of black & white boxing gloves hanging from a nail by their laces. */
function Gloves(props: ThreeElements["group"]) {
  const logo = useLogoTexture()
  const left = useRef<THREE.Group>(null)
  const right = useRef<THREE.Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (left.current) left.current.rotation.z = -0.2 + Math.sin(t * 1.1) * 0.035
    if (right.current)
      right.current.rotation.z = 0.24 + Math.sin(t * 1.1 + 1.4) * 0.035
  })
  return (
    <group {...props}>
      {/* nail */}
      <mesh rotation={[Math.PI / 2, 0, 0]} material={M.metal}>
        <cylinderGeometry args={[0.022, 0.022, 0.12, 10]} />
      </mesh>
      <mesh position={[0, 0, 0.06]} material={M.metal}>
        <sphereGeometry args={[0.035, 12, 10]} />
      </mesh>
      {/* each glove swings from the nail on its lace */}
      <group ref={left} position={[0, 0, 0.05]}>
        <mesh position={[0, -0.2, 0]} material={M.leatherWhite}>
          <cylinderGeometry args={[0.008, 0.008, 0.4, 6]} />
        </mesh>
        <Glove logo={logo} mirror={-1} position={[0, -0.38, 0]} />
      </group>
      <group ref={right} position={[0, 0, 0.09]}>
        <mesh position={[0, -0.27, 0]} material={M.leatherWhite}>
          <cylinderGeometry args={[0.008, 0.008, 0.54, 6]} />
        </mesh>
        <Glove logo={logo} position={[0, -0.52, 0]} rotation={[0, -0.25, 0]} />
      </group>
    </group>
  )
}

function Photo() {
  const map = useLoader(THREE.TextureLoader, meUrl)
  const material = useMemo(() => {
    map.colorSpace = THREE.SRGBColorSpace
    map.anisotropy = 8
    return new THREE.MeshStandardMaterial({ map, roughness: 0.75 })
  }, [map])
  return (
    <mesh position={[0, 0, 0.041]} material={material}>
      <planeGeometry args={[0.98, 0.98]} />
    </mesh>
  )
}

function PhotoFrame(props: ThreeElements["group"]) {
  return (
    <group {...props}>
      <RoundedBox
        args={[1.22, 1.22, 0.07]}
        radius={0.03}
        smoothness={3}
        material={M.white}
        castShadow
      />
      <RoundedBox
        args={[1.06, 1.06, 0.075]}
        radius={0.012}
        smoothness={2}
        material={M.matchaPale}
      />
      <Suspense fallback={null}>
        <Photo />
      </Suspense>
    </group>
  )
}

function Clock(props: ThreeElements["group"]) {
  const hour = useRef<THREE.Group>(null)
  const minute = useRef<THREE.Group>(null)
  const second = useRef<THREE.Group>(null)
  useFrame(() => {
    const now = new Date()
    const s = now.getSeconds() + now.getMilliseconds() / 1000
    const m = now.getMinutes() + s / 60
    const h = (now.getHours() % 12) + m / 60
    if (second.current) second.current.rotation.z = -(s / 60) * Math.PI * 2
    if (minute.current) minute.current.rotation.z = -(m / 60) * Math.PI * 2
    if (hour.current) hour.current.rotation.z = -(h / 12) * Math.PI * 2
  })
  return (
    <group {...props}>
      <mesh rotation={[Math.PI / 2, 0, 0]} material={M.navy} castShadow>
        <cylinderGeometry args={[0.4, 0.4, 0.07, 40]} />
      </mesh>
      <mesh
        position={[0, 0, 0.037]}
        rotation={[Math.PI / 2, 0, 0]}
        material={M.white}
      >
        <cylinderGeometry args={[0.34, 0.34, 0.01, 40]} />
      </mesh>
      {Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 2
        return (
          <mesh
            key={i}
            position={[Math.sin(angle) * 0.29, Math.cos(angle) * 0.29, 0.045]}
            material={i % 3 === 0 ? M.coral : M.metal}
          >
            <sphereGeometry args={[i % 3 === 0 ? 0.02 : 0.012, 8, 6]} />
          </mesh>
        )
      })}
      <group ref={hour} position={[0, 0, 0.05]}>
        <mesh position={[0, 0.08, 0]} material={M.black}>
          <boxGeometry args={[0.03, 0.18, 0.012]} />
        </mesh>
      </group>
      <group ref={minute} position={[0, 0, 0.058]}>
        <mesh position={[0, 0.12, 0]} material={M.black}>
          <boxGeometry args={[0.022, 0.26, 0.012]} />
        </mesh>
      </group>
      <group ref={second} position={[0, 0, 0.066]}>
        <mesh position={[0, 0.12, 0]} material={M.coral}>
          <boxGeometry args={[0.01, 0.28, 0.01]} />
        </mesh>
      </group>
      <mesh position={[0, 0, 0.07]} material={M.coral}>
        <sphereGeometry args={[0.025, 10, 8]} />
      </mesh>
    </group>
  )
}

// ── floor ────────────────────────────────────────────────────
/** Square rug in soft matcha greens. */
function Rug(props: ThreeElements["group"]) {
  const layers = useMemo(() => {
    const make = (size: number, radius: number) => {
      const half = size / 2
      const shape = new THREE.Shape()
      shape.moveTo(-half + radius, -half)
      shape.lineTo(half - radius, -half)
      shape.quadraticCurveTo(half, -half, half, -half + radius)
      shape.lineTo(half, half - radius)
      shape.quadraticCurveTo(half, half, half - radius, half)
      shape.lineTo(-half + radius, half)
      shape.quadraticCurveTo(-half, half, -half, half - radius)
      shape.lineTo(-half, -half + radius)
      shape.quadraticCurveTo(-half, -half, -half + radius, -half)
      return new THREE.ExtrudeGeometry(shape, {
        depth: 0.014,
        bevelEnabled: false,
        curveSegments: 10,
      })
    }
    return [
      { geometry: make(4.1, 0.38), material: M.matcha },
      { geometry: make(3.3, 0.3), material: M.matchaSoft },
      { geometry: make(2.5, 0.24), material: M.matchaPale },
    ]
  }, [])
  return (
    <group {...props}>
      {layers.map((layer, i) => (
        <mesh
          key={i}
          geometry={layer.geometry}
          material={layer.material}
          position={[0, 0.002 + i * 0.006, 0]}
          rotation={[-Math.PI / 2, 0, 0]}
          receiveShadow
        />
      ))}
    </group>
  )
}

function Cubes(props: ThreeElements["group"]) {
  return (
    <group {...props}>
      <RoundedBox
        args={[0.8, 0.7, 0.7]}
        radius={0.05}
        smoothness={3}
        position={[0, 0.35, 0]}
        material={M.navy}
        castShadow
      />
      <RoundedBox
        args={[0.62, 0.5, 0.56]}
        radius={0.05}
        smoothness={3}
        position={[-0.04, 0.95, 0.02]}
        rotation={[0, 0.25, 0]}
        material={M.sand}
        castShadow
      />
      <mesh position={[0, 1.34, 0]} material={M.sky} castShadow>
        <icosahedronGeometry args={[0.16, 0]} />
      </mesh>
    </group>
  )
}

export function Room() {
  const root = useRef<THREE.Group>(null)
  const code = useCodeScreen()
  const preview = usePreviewScreen()

  useFrame(() => {
    // gone once the pad has carried the character far enough down
    if (root.current)
      root.current.visible = !store.covered && stage(store.intro).descent < 0.8
  })

  return (
    <group ref={root}>
      <Pop order={0}>
        <Rug position={[0, 0, 0.3]} />
      </Pop>

      {/* desk */}
      <Pop order={1} position={[0, 0, -0.3]}>
        <RoundedBox
          args={[3.9, 0.1, 1.6]}
          radius={0.045}
          smoothness={4}
          position={[0, DESK_Y - 0.05, 0]}
          material={M.white}
          castShadow
          receiveShadow
        />
        {[
          [-1.75, -0.62],
          [1.75, -0.62],
          [-1.75, 0.62],
          [1.75, 0.62],
        ].map(([x, z], i) => (
          <mesh
            key={i}
            position={[x, (DESK_Y - 0.1) / 2, z]}
            material={M.wood}
            castShadow
          >
            <cylinderGeometry args={[0.07, 0.05, DESK_Y - 0.1, 14]} />
          </mesh>
        ))}
      </Pop>

      <Pop
        order={4}
        position={[-MONITOR_X, DESK_Y, MONITOR_Z]}
        rotation={[0, MONITOR_TURN, 0]}
      >
        <Monitor map={preview}>
          <MailToast position={[0.3, 0.25 + SCREEN_H - 0.17, 0.03]} />
        </Monitor>
      </Pop>
      <Pop
        order={5}
        position={[MONITOR_X, DESK_Y, MONITOR_Z]}
        rotation={[0, -MONITOR_TURN, 0]}
      >
        <Monitor map={code} />
      </Pop>

      <Pop order={6}>
        <Keyboard position={[DESK.keyboard[0], DESK_Y, DESK.keyboard[1]]} />
        <Mouse />
      </Pop>
      <Pop order={7} position={[-1.2, DESK_Y, 0.22]}>
        <Mug />
      </Pop>
      <Pop order={8} position={[-1.7, DESK_Y, -0.3]}>
        <Lamp />
      </Pop>
      <Pop order={9} position={[1.38, DESK_Y, 0.2]} rotation={[0, 0.55, 0]}>
        <Rubik />
      </Pop>
      <Pop order={10} position={[1.68, DESK_Y, -0.5]} rotation={[0, -0.5, 0]}>
        <Speaker />
      </Pop>

      {/* things on the (invisible) wall */}
      <Pop order={11} position={[-1.45, 2.95, -1.5]}>
        <Gloves />
      </Pop>
      <Pop order={12} position={[0.25, 2.66, -1.5]}>
        <PhotoFrame />
      </Pop>
      <Pop order={13} position={[1.85, 2.5, -1.5]}>
        <Clock />
      </Pop>

      {/* floor */}
      <Pop order={14} position={[2.6, 0, 1.15]}>
        <Monstera scale={0.68} />
      </Pop>
      <Pop order={15} position={[-2.6, 0, -0.35]} rotation={[0, 0.3, 0]}>
        <Cubes />
      </Pop>
    </group>
  )
}
