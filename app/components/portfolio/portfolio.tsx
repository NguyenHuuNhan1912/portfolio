import { useGSAP } from "@gsap/react"
import gsap from "gsap"
import { ScrollTrigger } from "gsap/ScrollTrigger"
import Lenis from "lenis"
import "lenis/dist/lenis.css"
import { Suspense, lazy, useEffect, useRef, useState } from "react"

import "@fontsource-variable/jetbrains-mono"
import "@fontsource-variable/urbanist"

import "./portfolio.css"
import {
  AboutHud,
  Contact,
  Footer,
  Header,
  Hero,
  Preloader,
  Projects,
  ScrollHint,
} from "./sections"
import { sound } from "./sound"
import { COLORS, canvasReady, clamp01, store } from "./store"

gsap.registerPlugin(useGSAP, ScrollTrigger)

// three.js is only needed in the browser, so it gets its own chunk
const Experience = lazy(() => import("./three/experience"))

const pad = (value: number) => String(Math.round(value)).padStart(3, "0")
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export function Portfolio() {
  const root = useRef<HTMLDivElement>(null)
  const cursor = useRef<HTMLDivElement>(null)
  const lenis = useRef<Lenis | null>(null)
  const [mounted, setMounted] = useState(false)
  const [entered, setEntered] = useState(false)

  useEffect(() => setMounted(true), [])

  // smooth scrolling, pointer tracking, page background
  useEffect(() => {
    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)"
    ).matches
    const instance = new Lenis({ anchors: true, lerp: reduceMotion ? 1 : 0.1 })
    lenis.current = instance
    instance.on("scroll", ScrollTrigger.update)
    const raf = (time: number) => instance.raf(time * 1000)
    gsap.ticker.add(raf)
    gsap.ticker.lagSmoothing(0)
    instance.stop() // released once the preloader is gone

    const onPointerMove = (event: PointerEvent) => {
      store.pointerX = (event.clientX / window.innerWidth) * 2 - 1
      store.pointerY = (event.clientY / window.innerHeight) * 2 - 1
    }
    window.addEventListener("pointermove", onPointerMove)

    // every button / link gives a little click while the sound is on
    const onClick = (event: MouseEvent) => {
      const target = event.target as Element | null
      if (target?.closest?.("a, button, [data-cursor]")) sound.click()
    }
    window.addEventListener("click", onClick)

    const html = document.documentElement
    const previousBackground = html.style.backgroundColor
    html.style.backgroundColor = COLORS.cream

    return () => {
      window.removeEventListener("pointermove", onPointerMove)
      window.removeEventListener("click", onClick)
      sound.dispose()
      gsap.ticker.remove(raf)
      instance.destroy()
      lenis.current = null
      html.style.backgroundColor = previousBackground
      document.body.style.cursor = ""
    }
  }, [])

  useGSAP(
    () => {
      let cancelled = false
      const header = root.current?.querySelector<HTMLElement>(".pf-header")
      const percent = root.current?.querySelector(".pf-hud-percent")
      const status = root.current?.querySelector(".pf-hud-status")
      const stage = root.current?.querySelector<HTMLElement>(".pf-stage")
      const projectsSection = root.current?.querySelector("#projects")
      const contactSection = root.current?.querySelector("#contact")

      // ── preloader → entrance ─────────────────────────────────
      gsap.set(".pf-hero-line", { yPercent: 115 })
      gsap.set([".pf-header", ".pf-scroll-hint"], { autoAlpha: 0 })

      const loading = { value: 0 }
      const showProgress = () => {
        gsap.set(".pf-preloader-count", { textContent: pad(loading.value) })
        gsap.set(".pf-preloader .pf-logo-fill", {
          clipPath: `inset(${100 - loading.value}% 0 0 0)`,
        })
      }
      const firstPart = gsap.to(loading, {
        value: 85,
        duration: 1.1,
        ease: "power1.out",
        onUpdate: showProgress,
      })

      Promise.all([
        // never let a missing WebGL context block the page
        Promise.race([canvasReady, wait(5000)]),
        Promise.race([document.fonts.ready, wait(3000)]),
        firstPart.then(),
      ]).then(() => {
        if (cancelled) return
        gsap
          .timeline()
          .to(loading, {
            value: 100,
            duration: 0.35,
            ease: "power1.inOut",
            onUpdate: showProgress,
          })
          .to(".pf-preloader", {
            yPercent: -100,
            duration: 0.8,
            ease: "power3.inOut",
            delay: 0.15,
          })
          .set(".pf-preloader", { display: "none" })
          .add(() => {
            lenis.current?.start()
            setEntered(true)
          }, "-=0.45")
          .to(store, { reveal: 1, duration: 2.4, ease: "none" }, "-=0.5")
          .to(
            ".pf-hero-line",
            { yPercent: 0, duration: 0.9, ease: "power3.out", stagger: 0.1 },
            "<0.1"
          )
          .to(".pf-header", { autoAlpha: 1, duration: 0.5 }, "<0.3")
          .to(".pf-scroll-hint", { autoAlpha: 1, duration: 0.5 }, "<0.6")
      })

      // ── scroll journey: hero → monitor → hologram scan ───────
      // 1 timeline unit = 100svh of scrolling
      const media = gsap.matchMedia()
      media.add(
        {
          stacked: "(orientation: landscape) and (min-height: 620px)",
          single: "(orientation: portrait), (max-height: 619px)",
        },
        (context) => {
          const stacked = context.conditions?.stacked
          const timeline = gsap.timeline({
            defaults: { ease: "none" },
            scrollTrigger: {
              trigger: ".pf-journey",
              start: "top top",
              end: () => "+=" + (stage?.offsetHeight ?? window.innerHeight) * 5,
              invalidateOnRefresh: true,
              scrub: true,
            },
            onUpdate: () => {
              const scan = clamp01(store.about / 0.88) * 100
              if (percent) percent.textContent = pad(scan)
              if (status)
                status.textContent =
                  scan >= 100 ? "Scan complete" : "Scanning profile"
              gsap.set(".pf-hud-bar-fill", { scaleX: scan / 100 })
            },
          })

          timeline
            .to(store, { intro: 1, duration: 2 }, 0)
            .to(".pf-scroll-hint-wrap", { autoAlpha: 0, duration: 0.25 }, 0)
            .to(
              ".pf-hero-copy",
              { autoAlpha: 0, xPercent: -8, duration: 0.7, ease: "power1.in" },
              0.05
            )
            .fromTo(
              ".pf-about",
              { autoAlpha: 0 },
              { autoAlpha: 1, duration: 0.14 },
              1.86
            )
            .to(store, { about: 1, duration: 3 }, 2)

          const boxes = gsap.utils.toArray<HTMLElement>(".pf-hud-box")
          boxes.forEach((box, i) => {
            const start = 2.05 + i * 0.85
            timeline.fromTo(
              box,
              { autoAlpha: 0, y: 24 },
              { autoAlpha: 1, y: 0, duration: 0.3, ease: "power2.out" },
              start
            )
            if (!stacked && i < boxes.length - 1)
              timeline.to(
                box,
                { autoAlpha: 0, y: -24, duration: 0.25, ease: "power2.in" },
                start + 0.6
              )
          })
        }
      )

      // ── projects cover the canvas → swap to the contact scene ─
      // Derived every frame from where the projects section is, so it is
      // right no matter how the page got to this scroll position.
      const syncChrome = () => {
        if (!projectsSection) return
        const top = projectsSection.getBoundingClientRect().top
        store.covered = top <= -60
        if (contactSection) {
          const bottom = contactSection.getBoundingClientRect().bottom
          store.contactLift =
            Math.max(0, window.innerHeight - bottom) / window.innerHeight
        }
        if (header)
          header.dataset.theme =
            top > 60 && store.intro > 0.77 ? "dark" : "light"
      }
      gsap.ticker.add(syncChrome)

      // ── reveal on scroll ─────────────────────────────────────
      gsap.set(".pf-card", { autoAlpha: 0, y: 60 })
      ScrollTrigger.batch(".pf-card", {
        start: "top 90%",
        once: true,
        onEnter: (batch) =>
          gsap.to(batch, {
            autoAlpha: 1,
            y: 0,
            duration: 0.9,
            ease: "power3.out",
            stagger: 0.12,
          }),
      })
      gsap.fromTo(
        ".pf-contact-copy > *",
        { autoAlpha: 0, y: 40 },
        {
          autoAlpha: 1,
          y: 0,
          duration: 0.8,
          ease: "power3.out",
          stagger: 0.12,
          scrollTrigger: { trigger: "#contact", start: "top 45%" },
        }
      )

      // ── cursor follower ──────────────────────────────────────
      const follower = cursor.current
      if (follower && window.matchMedia("(pointer: fine)").matches) {
        const moveX = gsap.quickTo(follower, "x", {
          duration: 0.35,
          ease: "power3",
        })
        const moveY = gsap.quickTo(follower, "y", {
          duration: 0.35,
          ease: "power3",
        })
        const onMove = (event: PointerEvent) => {
          moveX(event.clientX)
          moveY(event.clientY)
          const hovering = (event.target as Element | null)?.closest?.(
            "[data-cursor]"
          )
          gsap.to(follower, {
            autoAlpha: 1,
            scale: hovering ? 1.9 : 1,
            duration: 0.25,
            overwrite: "auto",
          })
        }
        window.addEventListener("pointermove", onMove)
        return () => {
          cancelled = true
          gsap.ticker.remove(syncChrome)
          window.removeEventListener("pointermove", onMove)
        }
      }

      return () => {
        cancelled = true
        gsap.ticker.remove(syncChrome)
      }
    },
    { scope: root }
  )

  return (
    <div ref={root} id="top" className="pf-root relative">
      <div className="fixed inset-0 z-0">
        {mounted && (
          <Suspense fallback={null}>
            <Experience eventSource={root} />
          </Suspense>
        )}
      </div>

      <Preloader />
      <Header />
      <div ref={cursor} className="pf-cursor" />

      <main>
        {/* hero + about share one sticky stage while the camera travels */}
        <div className="pf-journey relative h-[700svh]">
          <div id="about" className="absolute top-[255svh]" />
          <div className="pf-stage sticky top-0 h-svh overflow-hidden">
            <Hero play={entered} />
            <div className="pf-scroll-hint-wrap">
              <ScrollHint />
            </div>
            <AboutHud />
          </div>
        </div>

        <Projects />
        <Contact />
      </main>
      <Footer />
    </div>
  )
}
