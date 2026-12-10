import Image from "next/image"
import { siteConfig } from "@/config/site"

/** The logo and name, as the header, the footer and the docs show them. */
export function SiteLogo({ priority = false }: { priority?: boolean }) {
  return (
    <>
      <Image
        src="/logo-icon.png"
        alt=""
        width={26}
        height={26}
        className="rounded-[7px]"
        priority={priority}
      />
      <span className="text-foreground font-semibold">{siteConfig.name}</span>
    </>
  )
}
