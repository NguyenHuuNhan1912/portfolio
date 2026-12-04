import { clamp01, smoothstep } from "../store"

/**
 * Where things are, and the scroll-driven "script" of the intro:
 * the character turns the chair, hops off, walks to a teleporter pad
 * and rides it down into the lab.
 */
export const LAYOUT = {
  /** chair / seated character (x, z) */
  chair: [0, 0.85] as const,
  /** where the character lands after hopping off the chair */
  landing: [0.26, 1.57] as const,
  /** teleporter pad on the floor in front of the rug */
  pad: [0.9, 3.32] as const,
  /** how far below the room the lab is */
  depth: 9,
  platformTop: 0.14,
  deskYaw: Math.PI,
  /** facing out of the room, towards the walk direction */
  outYaw: 0.35,
}

/** Breakpoints of the intro scroll progress (0..1). */
export const CUE = {
  turn: 0.06,
  jump: 0.15,
  walkEnd: 0.5,
  padEnd: 0.62,
  downEnd: 0.92,
}

const easeInOut = (t: number) =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
const lerp = (a: number, b: number, t: number) => a + (b - a) * t

const WALK_LENGTH = Math.hypot(
  LAYOUT.pad[0] - LAYOUT.landing[0],
  LAYOUT.pad[1] - LAYOUT.landing[1]
)

export type Stage = {
  x: number
  y: number
  z: number
  yaw: number
  /** 0 = time-driven desk behaviour, 1 = fully scroll-driven */
  script: number
  /** 1 = seated pose, 0 = standing */
  sit: number
  /** 0..1 progress of the hop off the chair */
  hop: number
  /** distance walked so far (drives the walk cycle) */
  walked: number
  /** amplitude of the walk cycle */
  walking: number
  /** teleporter pad scale */
  pad: number
  /** 0..1 ride down to the lab */
  descent: number
  /** 0..1 lab decoration fade */
  lab: number
}

const out: Stage = {
  x: 0,
  y: 0,
  z: 0,
  yaw: 0,
  script: 0,
  sit: 1,
  hop: 0,
  walked: 0,
  walking: 0,
  pad: 0,
  descent: 0,
  lab: 0,
}

/** Pure function of the scroll progress. Returns a shared object — copy what you keep. */
export function stage(p: number): Stage {
  const hop = clamp01((p - CUE.turn) / (CUE.jump - CUE.turn))
  const hopEase = easeInOut(hop)
  const w = clamp01((p - CUE.jump - 0.01) / (CUE.walkEnd - CUE.jump - 0.01))
  const walk = w * w * (3 - 2 * w)

  out.script = smoothstep(0, 0.045, p)
  out.hop = hop
  out.sit = 1 - smoothstep(0.1, 0.7, hop)
  out.walked = walk * WALK_LENGTH
  out.walking = smoothstep(0, 0.1, w) * (1 - smoothstep(0.9, 1, w))
  out.pad = smoothstep(CUE.walkEnd - 0.05, CUE.padEnd - 0.02, p)
  out.descent = easeInOut(
    clamp01((p - CUE.padEnd) / (CUE.downEnd - CUE.padEnd))
  )
  out.lab = smoothstep(0.84, 1, p)

  out.x = lerp(
    lerp(LAYOUT.chair[0], LAYOUT.landing[0], hopEase),
    LAYOUT.pad[0],
    walk
  )
  out.z = lerp(
    lerp(LAYOUT.chair[1], LAYOUT.landing[1], hopEase),
    LAYOUT.pad[1],
    walk
  )
  out.y =
    0.8 * hop * (1 - hop) + // hop arc
    out.pad * LAYOUT.platformTop -
    out.descent * LAYOUT.depth

  const turn = smoothstep(0, CUE.turn, p)
  const face = smoothstep(CUE.walkEnd, CUE.padEnd, p)
  out.yaw = lerp(lerp(LAYOUT.deskYaw, LAYOUT.outYaw, turn), 0, face)
  return out
}

/** Things on the desk the character interacts with (world space). */
export const DESK = {
  y: 0.8,
  seatTop: 0.36,
  keyboard: [0, 0.33] as const,
  mouse: [0.56, 0.37] as const,
}

/** State the actor publishes every frame for the props around it. */
export const actorState = {
  /** mouse offset from its resting place */
  mouseX: 0,
  mouseZ: 0,
  /** 0..1 "new mail" toast on the left monitor */
  mail: 0,
  /** 0..1 a key is being pressed right now */
  keyDown: 0,
  /** which key (changes on every stroke) */
  keyIndex: 0,
}

/** Centre of the lab floor: straight below the pad. */
export const LAB_ORIGIN: [number, number, number] = [
  LAYOUT.pad[0],
  -LAYOUT.depth,
  LAYOUT.pad[1],
]
