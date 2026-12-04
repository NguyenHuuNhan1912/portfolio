/**
 * Plain mutable state shared between the DOM (GSAP / ScrollTrigger writes it)
 * and the three.js scene (useFrame reads it). Deliberately not React state:
 * it changes every frame and must never trigger a re-render.
 */
export const store = {
  /** 0 → 1 while the hero scrolls: the character leaves the desk and rides down to the lab */
  intro: 0,
  /** 0 → 1 while the about section scrolls: hologram scan */
  about: 0,
  /** true once the projects section fully covers the canvas → contact scene */
  covered: false,
  /** how far the footer has pushed the contact section up, in viewport heights */
  contactLift: 0,
  /** 0 → 1 pop-in of the room after the preloader */
  reveal: 0,
  /** pointer position, -1..1 */
  pointerX: 0,
  pointerY: 0,
}

export const COLORS = {
  cream: "#f5efe6",
  lab: "#04113f",
  holo: "#34bfff",
}

let resolveCanvasReady: () => void = () => {}
export const canvasReady = new Promise<void>((resolve) => {
  resolveCanvasReady = resolve
})
export const markCanvasReady = () => resolveCanvasReady()

export const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
export const smoothstep = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a))
  return t * t * (3 - 2 * t)
}
