import * as THREE from "three"

import { COLORS } from "../store"

const clay = (color: string, roughness = 0.7) =>
  new THREE.MeshStandardMaterial({ color, roughness, metalness: 0 })

/** Soft "clay" materials shared by every prop in the scene. */
export const M = {
  white: clay("#fbf7f0", 0.6),
  cream: clay("#efe4d2"),
  wood: clay("#d9a36a"),
  woodDark: clay("#b9814d"),
  dark: clay("#33364a", 0.5),
  darker: clay("#23253a", 0.5),
  metal: clay("#b9bdc9", 0.4),
  navy: clay("#2f4a8f"),
  coral: clay("#ff7557"),
  peach: clay("#ffb38a"),
  sand: clay("#ffe0b0"),
  yellow: clay("#ffd24a", 0.55),
  orange: clay("#ff9a3c"),
  green: clay("#58b368"),
  greenDark: clay("#3d9457"),
  greenLight: clay("#8fd48a"),
  teal: clay("#2fa58e"),
  sky: clay("#8fc7ff"),
  pink: clay("#ffa8b8"),
  lilac: clay("#b9a8ff"),
  black: clay("#1c1b22", 0.4),
  // soft matcha greens (rug, chair cushion)
  matcha: clay("#8faa78", 0.9),
  matchaSoft: clay("#b4c99c", 0.9),
  matchaPale: clay("#d6e2c2", 0.9),
  leather: clay("#18181c", 0.45),
  leatherWhite: clay("#f4f1ea", 0.5),
  aluminium: clay("#d5d8df", 0.35),
}

/** Unlit material for glowing things (bulbs, screens' frames, …). */
export const basic = (color: string) =>
  new THREE.MeshBasicMaterial({ color, toneMapped: false })

const hologramVertex = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec4 worldPosition = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPosition.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPosition;
  }
`

const hologramFragment = /* glsl */ `
  uniform vec3 uColor;
  uniform float uTime;
  uniform float uScan;
  uniform float uOpacity;
  uniform float uBase;
  uniform float uHeight;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;

  void main() {
    vec3 normal = normalize(vWorldNormal);
    if (!gl_FrontFacing) normal = -normal;
    vec3 viewDir = normalize(cameraPosition - vWorldPos);

    // rim light + scan lines travelling upwards
    float fresnel = pow(1.0 - abs(dot(viewDir, normal)), 2.0);
    float stripes = pow(fract((vWorldPos.y - uTime * 0.12) * 24.0), 3.0);
    float glow = fresnel * 1.15 + stripes * fresnel + stripes * 0.07 + 0.05;
    glow *= smoothstep(1.0, 0.55, fresnel) * 0.6 + 0.4;

    // everything below the scan height is "materialised"
    float h = (vWorldPos.y - uBase) / uHeight;
    float revealed = 1.0 - smoothstep(uScan, uScan + 0.004, h);
    float band = 1.0 - smoothstep(0.0, 0.03, abs(h - uScan));
    band *= step(0.002, uScan) * step(uScan, 1.02);

    // above the scan line the solid body is still there, so stay dark
    float alpha = glow * revealed + band * 1.4;
    if (!gl_FrontFacing) alpha *= 0.4;

    gl_FragColor = vec4(uColor, clamp(alpha, 0.0, 1.0) * uOpacity);
  }
`

export const hologramUniforms = {
  uColor: { value: new THREE.Color(COLORS.holo) },
  uTime: { value: 0 },
  uScan: { value: 0 },
  uOpacity: { value: 0 },
  uBase: { value: 0 },
  uHeight: { value: 2 },
}

export const hologramMaterial = new THREE.ShaderMaterial({
  vertexShader: hologramVertex,
  fragmentShader: hologramFragment,
  uniforms: hologramUniforms,
  transparent: true,
  depthWrite: false,
  side: THREE.DoubleSide,
  blending: THREE.AdditiveBlending,
})
