import { LandingHero } from "@/components/landing-hero"
import { StickyFooter } from "@/components/sticky-footer"
import { auth } from "@clerk/nextjs/server"

export default async function LandingPage() {
  const { userId } = await auth()
  return (
    <>
      <LandingHero signedIn={Boolean(userId)} />
      <StickyFooter />
    </>
  )
}
