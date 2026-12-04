/**
 * All the copy of the portfolio lives here.
 * Edit this file to change the name, skills, projects and links.
 */

export const profile = {
  firstLine: "Nguyen",
  secondLine: "Huu Nhan",
  fullName: "Nguyen Huu Nhan",
  initials: "NHN",
  jobTitle: "Software engineer",
  location: "Vietnam",
  tagline:
    "Builds fast, friendly web apps with React and TypeScript — and adds a third dimension whenever it makes the experience better.",
  // TODO: replace with your real contact details
  email: "nguyenhuunhan.dev@gmail.com",
}

export const skills = [
  "React & React Router",
  "TypeScript",
  "Three.js / WebGL",
  "Tailwind CSS & shadcn/ui",
  "Node.js & REST APIs",
]

export type Project = {
  title: string
  description: string
  tags: string[]
  href: string
  /** Two colors used to generate the cover art */
  colors: [string, string]
}

// TODO: replace these placeholders with your real projects
export const projects: Project[] = [
  {
    title: "Project One",
    description: "Admin dashboard with data tables",
    tags: ["React", "shadcn/ui"],
    href: "#",
    colors: ["#263c70", "#34bfff"],
  },
  {
    title: "Project Two",
    description: "Interactive 3D product viewer",
    tags: ["Three.js", "WebGL"],
    href: "#",
    colors: ["#ff6b4a", "#ffc46b"],
  },
  {
    title: "Project Three",
    description: "Realtime collaboration tool",
    tags: ["Node.js", "WebSocket"],
    href: "#",
    colors: ["#1f8a70", "#a8e0c8"],
  },
  {
    title: "Project Four",
    description: "Open-source learning project",
    tags: ["TypeScript", "Vite"],
    href: "#",
    colors: ["#2d2a24", "#c9b79c"],
  },
]

export type SocialKind = "github" | "linkedin" | "mail"

// TODO: replace with your real profiles
export const socials: { kind: SocialKind; label: string; href: string }[] = [
  { kind: "github", label: "GitHub", href: "https://github.com/" },
  { kind: "linkedin", label: "LinkedIn", href: "https://www.linkedin.com/" },
  { kind: "mail", label: "Email", href: `mailto:${profile.email}` },
]
