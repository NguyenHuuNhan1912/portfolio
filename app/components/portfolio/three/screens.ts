import { useFrame } from "@react-three/fiber"
import { useMemo, useRef } from "react"
import * as THREE from "three"

import { profile } from "../data"

const W = 640
const H = 376
const BG = "#141a33"
const SYNTAX = [
  "#7dd3fc",
  "#f9a8d4",
  "#fde68a",
  "#a7f3d0",
  "#c4b5fd",
  "#e2e8f0",
]

type Line = { indent: number; tokens: { w: number; color: string }[] }

const randomLine = (): Line => {
  const indent = Math.floor(Math.random() * 4)
  const count = 1 + Math.floor(Math.random() * 4)
  return {
    indent,
    tokens: Array.from({ length: count }, () => ({
      w: 24 + Math.random() * 90,
      color: SYNTAX[Math.floor(Math.random() * SYNTAX.length)],
    })),
  }
}

const makeTexture = (canvas: HTMLCanvasElement) => {
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

const makeCanvas = () => {
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  return canvas
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
  ctx.fill()
}

/** Code editor that keeps "typing" coloured tokens. */
export function useCodeScreen() {
  const state = useRef({
    lines: Array.from({ length: 9 }, randomLine),
    typed: 0, // tokens typed on the last line
    acc: 0,
  })

  const { canvas, texture } = useMemo(() => {
    const canvas = makeCanvas()
    return { canvas, texture: makeTexture(canvas) }
  }, [])

  const draw = () => {
    const ctx = canvas.getContext("2d")
    if (!ctx) return
    const { lines, typed } = state.current
    ctx.fillStyle = BG
    ctx.fillRect(0, 0, W, H)

    // tab bar + sidebar
    ctx.fillStyle = "#0e1328"
    ctx.fillRect(0, 0, W, 34)
    ctx.fillRect(0, 34, 86, H)
    ctx.fillStyle = BG
    roundRect(ctx, 98, 6, 120, 28, 6)
    ctx.fillStyle = "#7dd3fc"
    roundRect(ctx, 110, 17, 60, 7, 3)
    ctx.fillStyle = "#33406e"
    roundRect(ctx, 232, 15, 70, 7, 3)
    ;["#ff6b4a", "#ffd24a", "#58b368"].forEach((c, i) => {
      ctx.fillStyle = c
      ctx.beginPath()
      ctx.arc(20 + i * 20, 17, 6, 0, Math.PI * 2)
      ctx.fill()
    })
    for (let i = 0; i < 7; i++) {
      ctx.fillStyle = i === 2 ? "#7dd3fc" : "#2a3560"
      roundRect(ctx, 14 + (i % 3) * 6, 52 + i * 24, 40 + ((i * 13) % 22), 7, 3)
    }

    // code
    const lineHeight = 30
    lines.forEach((line, i) => {
      const y = 56 + i * lineHeight
      ctx.fillStyle = "#3b4675"
      roundRect(ctx, 100, y, 14, 8, 3)
      let x = 132 + line.indent * 26
      const isLast = i === lines.length - 1
      const visible = isLast ? typed : line.tokens.length
      for (let t = 0; t < visible; t++) {
        const token = line.tokens[t]
        ctx.fillStyle = token.color
        roundRect(ctx, x, y, token.w, 9, 4)
        x += token.w + 12
      }
      if (isLast && Math.floor(performance.now() / 400) % 2 === 0) {
        ctx.fillStyle = "#ffffff"
        ctx.fillRect(x, y - 4, 3, 17)
      }
    })
    texture.needsUpdate = true
  }

  useFrame((_, delta) => {
    const s = state.current
    s.acc += delta
    if (s.acc < 0.16) return
    s.acc = 0
    const last = s.lines[s.lines.length - 1]
    if (s.typed < last.tokens.length) {
      s.typed++
    } else {
      s.lines.push(randomLine())
      if (s.lines.length > 10) s.lines.shift()
      s.typed = 0
    }
    draw()
  })

  return texture
}

/** Static "browser preview" for the second monitor. */
export function usePreviewScreen() {
  return useMemo(() => {
    const canvas = makeCanvas()
    const ctx = canvas.getContext("2d")
    if (ctx) {
      ctx.fillStyle = "#f5efe6"
      ctx.fillRect(0, 0, W, H)
      // browser chrome
      ctx.fillStyle = "#e3d8c6"
      ctx.fillRect(0, 0, W, 38)
      ctx.fillStyle = "#f5efe6"
      roundRect(ctx, 90, 8, 380, 22, 11)
      ;["#ff6b4a", "#ffd24a", "#58b368"].forEach((c, i) => {
        ctx.fillStyle = c
        ctx.beginPath()
        ctx.arc(22 + i * 20, 19, 6, 0, Math.PI * 2)
        ctx.fill()
      })
      // page
      ctx.fillStyle = "#2d2a24"
      ctx.font = "900 58px Arial, sans-serif"
      ctx.fillText(profile.firstLine, 40, 130)
      ctx.fillText(profile.secondLine, 40, 190)
      ctx.save()
      ctx.translate(46, 214)
      ctx.rotate(-0.07)
      ctx.fillStyle = "#263c70"
      ctx.fillRect(0, 0, 210, 34)
      ctx.fillStyle = "#ffffff"
      ctx.font = "700 18px monospace"
      ctx.fillText(profile.jobTitle.toUpperCase(), 14, 23)
      ctx.restore()
      // "3D" blob
      ctx.fillStyle = "#2fa58e"
      ctx.beginPath()
      ctx.arc(490, 190, 78, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#ffd24a"
      roundRect(ctx, 400, 230, 110, 80, 18)
      ctx.fillStyle = "#ff6b4a"
      ctx.beginPath()
      ctx.arc(560, 280, 40, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#d9cdb8"
      roundRect(ctx, 40, 300, 180, 10, 5)
      roundRect(ctx, 40, 322, 120, 10, 5)
    }
    return makeTexture(canvas)
  }, [])
}

const squareCanvas = (size: number) => {
  const canvas = document.createElement("canvas")
  canvas.width = size
  canvas.height = size
  return canvas
}

/** White round patch with a black "N" — the logo on the boxing gloves. */
export function useLogoTexture() {
  return useMemo(() => {
    const canvas = squareCanvas(256)
    const ctx = canvas.getContext("2d")
    if (ctx) {
      ctx.fillStyle = "#f6f3ec"
      ctx.beginPath()
      ctx.arc(128, 128, 126, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = "#18181c"
      ctx.lineWidth = 10
      ctx.beginPath()
      ctx.arc(128, 128, 106, 0, Math.PI * 2)
      ctx.stroke()
      // the N itself
      ctx.fillStyle = "#18181c"
      ctx.beginPath()
      ctx.moveTo(76, 186)
      ctx.lineTo(76, 70)
      ctx.lineTo(104, 70)
      ctx.lineTo(152, 142)
      ctx.lineTo(152, 70)
      ctx.lineTo(180, 70)
      ctx.lineTo(180, 186)
      ctx.lineTo(152, 186)
      ctx.lineTo(104, 114)
      ctx.lineTo(104, 186)
      ctx.closePath()
      ctx.fill()
    }
    return makeTexture(canvas)
  }, [])
}

/** "New mail" toast shown on the left monitor. */
export function useMailTexture() {
  return useMemo(() => {
    const canvas = document.createElement("canvas")
    canvas.width = 480
    canvas.height = 160
    const ctx = canvas.getContext("2d")
    if (ctx) {
      ctx.fillStyle = "#ffffff"
      roundRect(ctx, 4, 4, 472, 152, 30)
      ctx.strokeStyle = "#263c70"
      ctx.lineWidth = 6
      ctx.beginPath()
      ctx.roundRect(7, 7, 466, 146, 28)
      ctx.stroke()
      // envelope
      ctx.fillStyle = "#263c70"
      roundRect(ctx, 34, 44, 104, 72, 10)
      ctx.strokeStyle = "#ffffff"
      ctx.lineWidth = 7
      ctx.lineJoin = "round"
      ctx.beginPath()
      ctx.moveTo(42, 54)
      ctx.lineTo(86, 88)
      ctx.lineTo(130, 54)
      ctx.stroke()
      // unread badge
      ctx.fillStyle = "#ff6b4a"
      ctx.beginPath()
      ctx.arc(136, 46, 17, 0, Math.PI * 2)
      ctx.fill()
      ctx.fillStyle = "#ffffff"
      ctx.font = "700 24px Arial, sans-serif"
      ctx.textAlign = "center"
      ctx.fillText("1", 136, 55)
      // text
      ctx.textAlign = "left"
      ctx.fillStyle = "#2d2a24"
      ctx.font = "800 40px Arial, sans-serif"
      ctx.fillText("New mail", 172, 76)
      ctx.fillStyle = "#b9ae9c"
      roundRect(ctx, 172, 98, 250, 14, 7)
    }
    return makeTexture(canvas)
  }, [])
}

/** Music note sprite that floats out of the speaker. */
export function useNoteTexture() {
  return useMemo(() => {
    const canvas = squareCanvas(128)
    const ctx = canvas.getContext("2d")
    if (ctx) {
      ctx.fillStyle = "#263c70"
      ctx.strokeStyle = "#263c70"
      ctx.lineWidth = 9
      ctx.lineCap = "round"
      // two note heads joined by a beam
      for (const [x, y] of [
        [38, 96],
        [88, 84],
      ]) {
        ctx.beginPath()
        ctx.ellipse(x, y, 17, 13, -0.35, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.beginPath()
      ctx.moveTo(52, 94)
      ctx.lineTo(52, 30)
      ctx.lineTo(102, 18)
      ctx.lineTo(102, 82)
      ctx.stroke()
      ctx.lineWidth = 14
      ctx.beginPath()
      ctx.moveTo(52, 36)
      ctx.lineTo(102, 24)
      ctx.stroke()
    }
    return makeTexture(canvas)
  }, [])
}
