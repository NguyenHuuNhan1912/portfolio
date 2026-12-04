import { useFrame } from "@react-three/fiber"
import { useMemo, useRef } from "react"
import * as THREE from "three"

import { COLORS, clamp01, store } from "../store"
import { CHARACTER_HEIGHT } from "./character"
import { LAB_ORIGIN, LAYOUT, stage } from "./stage"

const PLATFORM_TOP = LAYOUT.platformTop

const gridVertex = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`

const gridFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uOpacity;
  varying vec2 vUv;

  void main() {
    vec2 coord = vUv * 44.0;
    coord.y += uTime * 0.25;
    vec2 cell = abs(fract(coord) - 0.5);

    // thin lines + a brighter dot on every crossing
    float lines = 1.0 - smoothstep(0.0, 0.025, min(cell.x, cell.y));
    float dots = 1.0 - smoothstep(0.03, 0.075, length(cell));
    float pattern = lines * 0.22 + dots;

    float dist = distance(vUv, vec2(0.5));
    float fade = 1.0 - smoothstep(0.06, 0.42, dist);

    gl_FragColor = vec4(uColor, pattern * fade * uOpacity);
  }
`

const beamFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uOpacity;
  varying vec2 vUv;
  void main() {
    float alpha = pow(1.0 - vUv.y, 2.2) * 0.32;
    gl_FragColor = vec4(uColor, alpha * uOpacity);
  }
`

const additive = (color: string, opacity = 1) =>
  new THREE.MeshBasicMaterial({
    color,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
    side: THREE.DoubleSide,
  })

const PARTICLES = 260

/**
 * The lab below the room: grid floor, light beam, rings and dust.
 * The character and the pad it stands on arrive from above (see Actor).
 */
export function Lab() {
  const root = useRef<THREE.Group>(null)
  const scanRing = useRef<THREE.Mesh>(null)
  const rings = useRef<THREE.Group>(null)
  const points = useRef<THREE.Points>(null)

  const mats = useMemo(() => {
    const color = new THREE.Color(COLORS.holo)
    return {
      grid: new THREE.ShaderMaterial({
        vertexShader: gridVertex,
        fragmentShader: gridFragment,
        uniforms: {
          uColor: { value: color },
          uTime: { value: 0 },
          uOpacity: { value: 0 },
        },
        transparent: true,
        depthWrite: false,
      }),
      beam: new THREE.ShaderMaterial({
        vertexShader: gridVertex,
        fragmentShader: beamFragment,
        uniforms: { uColor: { value: color }, uOpacity: { value: 0 } },
        transparent: true,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      }),
      glow: additive(COLORS.holo),
      ring: additive(COLORS.holo, 0.5),
      particles: new THREE.PointsMaterial({
        color: COLORS.holo,
        size: 0.045,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
      }),
    }
  }, [])

  const particleGeometry = useMemo(() => {
    const positions = new Float32Array(PARTICLES * 3)
    for (let i = 0; i < PARTICLES; i++) {
      const radius = 1.6 + Math.random() * 7
      const angle = Math.random() * Math.PI * 2
      positions[i * 3] = Math.cos(angle) * radius
      positions[i * 3 + 1] = Math.random() * 6
      positions[i * 3 + 2] = Math.sin(angle) * radius
    }
    const geometry = new THREE.BufferGeometry()
    geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
    return geometry
  }, [])

  useFrame(({ clock }, delta) => {
    const group = root.current
    if (!group) return
    const s = stage(store.intro)
    // the grid shows up a little earlier than the rest, as a landing strip
    const arriving = clamp01((s.descent - 0.45) / 0.45)
    const visible = !store.covered && arriving > 0
    group.visible = visible
    if (!visible) return

    const t = clock.elapsedTime
    const fade = s.lab
    const scan = clamp01(store.about / 0.88)

    mats.grid.uniforms.uTime.value = t
    mats.grid.uniforms.uOpacity.value = arriving * 0.75
    mats.beam.uniforms.uOpacity.value = fade
    mats.glow.opacity = fade
    mats.ring.opacity = fade * 0.45
    mats.particles.opacity = arriving * 0.8

    if (scanRing.current) {
      scanRing.current.visible = scan > 0.001 && scan < 0.999
      scanRing.current.position.y = PLATFORM_TOP + scan * CHARACTER_HEIGHT
      scanRing.current.scale.setScalar(1 + Math.sin(t * 6) * 0.03)
    }
    if (rings.current) {
      rings.current.children[0].rotation.z = t * 0.25
      rings.current.children[1].rotation.z = -t * 0.18
    }
    if (points.current) {
      const position = points.current.geometry.attributes.position
      for (let i = 0; i < PARTICLES; i++) {
        const y = position.getY(i) + delta * (0.12 + (i % 5) * 0.03)
        position.setY(i, y > 6 ? 0 : y)
      }
      position.needsUpdate = true
      points.current.rotation.y = t * 0.02
    }
  })

  return (
    <group ref={root} position={LAB_ORIGIN} visible={false}>
      {/* floor */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} material={mats.grid}>
        <planeGeometry args={[70, 70]} />
      </mesh>
      <mesh
        position={[0, 0.01, 0]}
        rotation={[-Math.PI / 2, 0, 0]}
        material={mats.ring}
      >
        <ringGeometry args={[1.5, 1.515, 96]} />
      </mesh>

      {/* light beam above the pad */}
      <mesh position={[0, PLATFORM_TOP + 1.5, 0]} material={mats.beam}>
        <cylinderGeometry args={[1.45, 1.02, 3, 64, 1, true]} />
      </mesh>

      <mesh ref={scanRing} rotation={[-Math.PI / 2, 0, 0]} material={mats.glow}>
        <ringGeometry args={[0.92, 0.96, 96]} />
      </mesh>

      {/* orbiting rings */}
      <group ref={rings} position={[0, 0.95, 0]}>
        <group rotation={[Math.PI / 2 - 0.35, 0.2, 0]}>
          <mesh material={mats.ring}>
            <torusGeometry args={[1.55, 0.006, 6, 120, Math.PI * 1.5]} />
          </mesh>
        </group>
        <group rotation={[Math.PI / 2 + 0.3, -0.25, 0]}>
          <mesh material={mats.ring}>
            <torusGeometry args={[1.85, 0.005, 6, 120, Math.PI * 1.2]} />
          </mesh>
        </group>
      </group>

      <points
        ref={points}
        geometry={particleGeometry}
        material={mats.particles}
      />
    </group>
  )
}
