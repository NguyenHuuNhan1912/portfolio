import gsap from "gsap"
import { Mail } from "lucide-react"
import { useEffect, useRef, useState } from "react"

import { cn } from "~/lib/utils"

import { profile, type SocialKind } from "./data"

/** Monogram logo: an "N" inside a rounded square. */
export function Logo({
  className,
  fill = 1,
}: {
  className?: string
  /** 0..1 — how much of the logo is drawn solid (used by the preloader) */
  fill?: number
}) {
  const path =
    "M10 0h36a10 10 0 0 1 10 10v36a10 10 0 0 1-10 10H10A10 10 0 0 1 0 46V10A10 10 0 0 1 10 0Zm6 14v28h7V26.5L34.5 42H40V14h-7v15.5L21.5 14Z"
  return (
    <svg viewBox="0 0 56 56" className={className} aria-hidden="true">
      <path d={path} fill="currentColor" fillRule="evenodd" opacity={0.2} />
      <path
        d={path}
        fill="currentColor"
        fillRule="evenodd"
        style={{
          clipPath: `inset(${(1 - fill) * 100}% 0 0 0)`,
        }}
        className="pf-logo-fill"
      />
    </svg>
  )
}

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
const glyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]

/**
 * Tilted label whose text "decodes" itself.
 * `play` starts the animation; with `inView` it starts when scrolled into view.
 */
export function Banner({
  text,
  play = false,
  inView = false,
  className,
}: {
  text: string
  play?: boolean
  inView?: boolean
  className?: string
}) {
  const root = useRef<HTMLDivElement>(null)
  const background = useRef<HTMLDivElement>(null)
  const [value, setValue] = useState("")
  const [seen, setSeen] = useState(false)
  const active = play || seen

  useEffect(() => {
    if (!inView || !root.current) return
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true)
          observer.disconnect()
        }
      },
      { threshold: 0.6 }
    )
    observer.observe(root.current)
    return () => observer.disconnect()
  }, [inView])

  useEffect(() => {
    if (!active) return
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setValue(text)
      gsap.set(background.current, { scaleX: 1 })
      return
    }
    const state = { progress: 0 }
    const tween = gsap.to(state, {
      progress: 1,
      duration: 0.8,
      ease: "none",
      onUpdate: () => {
        const done = Math.floor(state.progress * text.length)
        const noise = Math.min(2, text.length - done)
        setValue(
          text.slice(0, done) + Array.from({ length: noise }, glyph).join("")
        )
      },
      onComplete: () => setValue(text),
    })
    const grow = gsap.fromTo(
      background.current,
      { scaleX: 0 },
      { scaleX: 1, duration: 0.8, ease: "power2.out" }
    )
    return () => {
      tween.kill()
      grow.kill()
    }
  }, [active, text])

  return (
    <div ref={root} className={cn("pf-banner", className)}>
      <div
        ref={background}
        className="pf-banner-bg"
        style={{ transform: "scaleX(0)" }}
      />
      <p className="pf-banner-text">
        <span aria-hidden="true">{value}</span>
        <span className="invisible">{text}</span>
      </p>
    </div>
  )
}

/** lucide dropped brand icons, so GitHub / LinkedIn are inlined here. */
export function SocialIcon({
  kind,
  className,
}: {
  kind: SocialKind
  className?: string
}) {
  if (kind === "mail") return <Mail className={className} />
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      {kind === "github" ? (
        <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
      ) : (
        <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />
      )}
    </svg>
  )
}

/** Deterministic abstract cover for a project card. */
export function ProjectCover({
  index,
  colors,
}: {
  index: number
  colors: [string, string]
}) {
  const id = `pf-cover-${index}`
  const number = String(index + 1).padStart(2, "0")
  const flip = index % 2 === 0
  return (
    <svg viewBox="0 0 400 250" preserveAspectRatio="xMidYMid slice" role="img">
      <title>{`Cover art ${number}`}</title>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={colors[0]} />
          <stop offset="1" stopColor={colors[1]} />
        </linearGradient>
        <pattern
          id={`${id}-dots`}
          width="16"
          height="16"
          patternUnits="userSpaceOnUse"
        >
          <circle cx="2" cy="2" r="1.4" fill="#fff" opacity="0.35" />
        </pattern>
      </defs>
      <rect width="400" height="250" fill={`url(#${id})`} />
      <rect
        x={flip ? 0 : 210}
        y="0"
        width="190"
        height="250"
        fill={`url(#${id}-dots)`}
      />
      <circle
        cx={flip ? 300 : 100}
        cy={index % 3 === 0 ? 120 : 150}
        r="78"
        fill="#fff"
        opacity="0.16"
      />
      <circle
        cx={flip ? 330 : 70}
        cy={index % 3 === 0 ? 90 : 180}
        r="34"
        fill={colors[1]}
        opacity="0.9"
      />
      <rect
        x={flip ? 232 : 110}
        y={index % 3 === 0 ? 150 : 60}
        width="74"
        height="74"
        rx="18"
        fill="#fff"
        opacity="0.85"
        transform={`rotate(${flip ? 14 : -12} ${flip ? 269 : 147} ${
          index % 3 === 0 ? 187 : 97
        })`}
      />
      <text
        x={flip ? 28 : 372}
        y="216"
        textAnchor={flip ? "start" : "end"}
        fontFamily="'Urbanist Variable', sans-serif"
        fontWeight="900"
        fontSize="112"
        fill="#fff"
        opacity="0.92"
      >
        {number}
      </text>
    </svg>
  )
}

export const year = new Date().getFullYear()
export const copyright = `© ${year} ${profile.fullName}`
