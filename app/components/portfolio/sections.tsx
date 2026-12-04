import { ArrowUp, ArrowUpRight, MapPin, Volume2, VolumeX } from "lucide-react"

import { Button } from "~/components/ui/button"

import { profile, projects, skills, socials } from "./data"
import { sound, useSoundOn } from "./sound"
import { Banner, Logo, ProjectCover, SocialIcon, copyright } from "./ui"

export function Preloader() {
  return (
    <div className="pf-preloader" role="status" aria-label="Loading">
      <Logo className="pf-preloader-logo size-16" fill={0} />
      <p className="font-hud text-xs font-bold tracking-[0.2em]">
        <span className="pf-preloader-count">000</span>%
      </p>
    </div>
  )
}

/** Same switch as the speaker on the desk. */
function SoundToggle() {
  const on = useSoundOn()
  return (
    <button
      type="button"
      className="pf-icon-button"
      aria-pressed={on}
      aria-label={on ? "Turn sound off" : "Turn sound on"}
      title={on ? "Sound on" : "Sound off"}
      onClick={() => sound.toggle()}
      data-cursor
    >
      {on ? <Volume2 className="size-5" /> : <VolumeX className="size-5" />}
      <span className="pf-sound-bars" data-on={on} aria-hidden="true">
        <i />
        <i />
        <i />
      </span>
    </button>
  )
}

export function Header() {
  return (
    <header
      data-theme="light"
      className="pf-header fixed inset-x-0 top-0 z-40 flex h-[72px] items-center justify-between px-5 md:h-24 md:px-10"
    >
      <a href="#top" aria-label="Back to top" data-cursor>
        <Logo className="size-10 md:size-11" />
      </a>
      <nav className="flex items-center gap-1 md:gap-2">
        <a href="#about" className="pf-nav-link hidden md:block" data-cursor>
          About
        </a>
        <a href="#projects" className="pf-nav-link hidden md:block" data-cursor>
          Projects
        </a>
        <SoundToggle />
        <Button
          nativeButton={false}
          render={<a href="#contact" data-cursor />}
          variant="outline"
          className="pf-cta ml-1"
        >
          Get in touch
        </Button>
      </nav>
    </header>
  )
}

export function Hero({ play }: { play: boolean }) {
  return (
    <div className="pf-hero-copy pointer-events-none absolute inset-0 flex items-start px-6 pt-[17svh] landscape:items-center landscape:px-[7vw] landscape:pt-0">
      <div className="relative w-fit">
        <h1 className="text-[clamp(3.1rem,14vw,4.75rem)] leading-[0.98] font-black tracking-[0.01em] landscape:text-[clamp(2.75rem,6.6vw,6.75rem)]">
          <span className="block overflow-hidden pb-[0.08em]">
            <span className="pf-hero-line block">{profile.firstLine}</span>
          </span>
          <span className="block overflow-hidden pb-[0.12em]">
            <span className="pf-hero-line block">{profile.secondLine}</span>
          </span>
        </h1>
        <Banner
          text={profile.jobTitle}
          play={play}
          className="absolute right-[-12px] bottom-0 translate-y-[70%] -rotate-[5deg] text-sm md:right-[-28px] md:text-lg"
        />
      </div>
    </div>
  )
}

export function ScrollHint() {
  return (
    <div className="pf-scroll-hint pointer-events-none absolute inset-x-0 bottom-6 flex flex-col items-center gap-2 text-ink">
      <div className="pf-mouse" />
      <span className="font-hud text-[11px] font-bold tracking-[0.2em] uppercase">
        Scroll
      </span>
    </div>
  )
}

export function AboutHud() {
  return (
    <div className="pf-hud pf-about pointer-events-none invisible absolute inset-0">
      <div className="pf-hud-boxes">
        <section className="pf-hud-box" data-box="0">
          <p className="pf-hud-label">
            <span>ID // Profile</span>
            <span>01/03</span>
          </p>
          <h2 className="text-xl font-bold text-white">{profile.fullName}</h2>
          <p className="text-holo-dim">{profile.jobTitle}</p>
          <p className="mt-2 flex items-center gap-1.5">
            <MapPin className="size-4 text-holo" />
            {profile.location}
          </p>
        </section>

        <section className="pf-hud-box" data-box="1">
          <p className="pf-hud-label">
            <span>About</span>
            <span>02/03</span>
          </p>
          <p>{profile.tagline}</p>
        </section>

        <section className="pf-hud-box" data-box="2">
          <p className="pf-hud-label">
            <span>Skills</span>
            <span>03/03</span>
          </p>
          <ul>
            {skills.map((skill, i) => (
              <li key={skill} className="flex gap-3">
                <span className="text-holo">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {skill}
              </li>
            ))}
          </ul>
        </section>
      </div>

      <div className="pf-hud-count">
        <p className="flex justify-between">
          <span className="pf-hud-status">Scanning profile</span>
          <span>
            <span className="pf-hud-percent">000</span>%
          </span>
        </p>
        <div className="pf-hud-bar">
          <div className="pf-hud-bar-fill" />
        </div>
      </div>
    </div>
  )
}

export function Projects() {
  return (
    <section
      id="projects"
      className="relative z-10 -mt-[100svh] rounded-t-[32px] bg-cream px-6 pt-24 pb-28 md:rounded-t-[56px] md:px-10 md:pt-32 md:pb-36"
    >
      <div className="mx-auto max-w-6xl">
        <div className="relative mb-14 w-fit md:mb-20">
          <Banner
            text="Selected"
            inView
            className="absolute -top-1 -left-2 -translate-y-full -rotate-[4deg] text-xs md:text-sm"
          />
          <h2 className="text-[clamp(2.75rem,8vw,4.5rem)] leading-none font-black tracking-[0.01em]">
            Projects
          </h2>
        </div>

        <div className="grid gap-x-10 gap-y-14 md:grid-cols-2 md:gap-y-20">
          {projects.map((project, i) => (
            <a
              key={project.title}
              href={project.href}
              className="pf-card"
              data-cursor
            >
              <div className="pf-card-cover">
                <ProjectCover index={i} colors={project.colors} />
              </div>
              <div className="mt-5 flex items-start justify-between gap-4 px-1">
                <div>
                  <h3 className="text-2xl font-black md:text-[28px]">
                    {project.title}
                  </h3>
                  <p className="mt-1 text-ink-soft">{project.description}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {project.tags.map((tag) => (
                      <span key={tag} className="pf-tag">
                        {tag}
                      </span>
                    ))}
                  </div>
                </div>
                <span className="pf-card-arrow">
                  <ArrowUpRight className="size-5" />
                </span>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}

export function Contact() {
  return (
    <section
      id="contact"
      className="pointer-events-none relative z-10 flex min-h-svh items-end px-6 pb-16 landscape:items-center landscape:px-[7vw] landscape:pt-[16svh] landscape:pb-0"
    >
      <div className="pf-contact-copy pointer-events-auto">
        <h2 className="text-[clamp(2.75rem,11vw,3.5rem)] leading-[1.02] font-black tracking-[0.01em] landscape:text-[clamp(2.5rem,5.4vw,4.75rem)]">
          Let&apos;s work
          <br />
          together!
        </h2>
        <div className="mt-8 flex flex-wrap items-center gap-3">
          {socials.map((social) => (
            <a
              key={social.kind}
              href={social.href}
              target={social.kind === "mail" ? undefined : "_blank"}
              rel="noreferrer"
              aria-label={social.label}
              className="pf-round"
              data-cursor
            >
              <SocialIcon kind={social.kind} className="size-6" />
            </a>
          ))}
        </div>
        {/* wrapper: GSAP animates it, not the Button (which has its own transitions) */}
        <div className="mt-6">
          <Button
            nativeButton={false}
            render={<a href={`mailto:${profile.email}`} data-cursor />}
            className="h-12 rounded-full bg-ink px-6 font-display text-base font-bold text-cream hover:bg-navy"
          >
            {profile.email}
            <ArrowUpRight className="size-5" />
          </Button>
        </div>
      </div>
    </section>
  )
}

export function Footer() {
  return (
    <footer
      className="relative z-10 rounded-t-[32px] bg-ink px-6 pt-16 pb-8 text-cream md:rounded-t-[56px] md:px-10"
      style={
        {
          "--pf-round-hover-bg": "var(--color-cream)",
          "--pf-round-hover-fg": "var(--color-ink)",
        } as React.CSSProperties
      }
    >
      <div className="mx-auto flex max-w-6xl flex-col gap-12">
        <div className="flex flex-wrap items-center justify-between gap-6">
          <div className="flex items-center gap-3">
            <Logo className="size-11" />
            <div>
              <p className="text-lg leading-tight font-black">
                {profile.fullName}
              </p>
              <p className="font-hud text-xs tracking-[0.12em] text-cream/60 uppercase">
                {profile.jobTitle}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {socials.map((social) => (
              <a
                key={social.kind}
                href={social.href}
                target={social.kind === "mail" ? undefined : "_blank"}
                rel="noreferrer"
                aria-label={social.label}
                className="pf-round"
                data-cursor
              >
                <SocialIcon kind={social.kind} className="size-5" />
              </a>
            ))}
            <a
              href="#top"
              aria-label="Back to top"
              className="pf-round ml-2 bg-cream text-ink"
              data-cursor
            >
              <ArrowUp className="size-5" />
            </a>
          </div>
        </div>
        <div className="flex flex-wrap justify-between gap-2 border-t border-cream/15 pt-6 font-hud text-xs text-cream/60">
          <p>{copyright}</p>
          <p>Built with React, Three.js &amp; shadcn/ui</p>
        </div>
      </div>
    </footer>
  )
}
