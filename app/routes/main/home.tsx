import { Portfolio } from "~/components/portfolio/portfolio"
import { profile } from "~/components/portfolio/data"

export function meta() {
  return [
    { title: `${profile.fullName} — ${profile.jobTitle}` },
    {
      name: "description",
      content: `${profile.fullName}, ${profile.jobTitle}. ${profile.tagline}`,
    },
    { name: "theme-color", content: "#f5efe6" },
  ]
}

export default function Home() {
  return <Portfolio />
}
