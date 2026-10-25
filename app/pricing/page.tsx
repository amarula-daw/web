import type { Metadata } from "next"
import Link from "next/link"
import { ChevronDown } from "lucide-react"
import { auth } from "@clerk/nextjs/server"
import { StickyFooter } from "@/components/sticky-footer"
import {
  awmaPack,
  dawCurrency,
  dawLicense,
  dawPlans,
} from "@/lib/daw-subscription"
import page from "@/components/releases/releases.module.css"
import styles from "@/components/marketing/information.module.css"
import { CLOUD_LIMIT_BYTES } from "@/convex/cloudRules"

export const metadata: Metadata = {
  title: "Pricing · Amarula",
  description:
    "Own Amarula with a lifetime license. Add Awma + Cloud with an optional monthly or yearly subscription.",
  alternates: { canonical: "https://amarula.app/pricing" },
  openGraph: {
    title: "Pricing · Amarula",
    description:
      "A lifetime license for Amarula. An optional subscription for Awma + Cloud.",
    type: "website",
    url: "https://amarula.app/pricing",
  },
}

const currencyFormatter = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: dawCurrency,
  maximumFractionDigits: 0,
})
const money = (cents: number) => currencyFormatter.format(cents / 100)

export default async function PricingPage() {
  const { userId } = await auth()
  const accountHref = userId ? "/dashboard?section=subscription" : "/waitlist"
  const accountLabel = userId ? "Manage in your account" : "Join the waitlist"

  return (
    <>
      <main id="main" className={page.page}>
        <header className={page.heading}>
          <h1>
            Your DAW to keep.
            <br />
            An agent when you need one.
          </h1>
          <p>
            Own Amarula with a one-time purchase. Add Awma + Cloud when you want
            help with the next idea.
          </p>
          <span className={page.muted}>
            In closed alpha. All prices in {dawCurrency}.
          </span>
        </header>
        <div className={styles.pricingGrid}>
          <section className={styles.plan} aria-labelledby="amarula-plan">
            <h2 id="amarula-plan">{dawLicense.name}</h2>
            <p className={styles.price}>
              {money(dawLicense.priceCents)} <span>once</span>
            </p>
            <p>
              A lifetime license for the DAW. Make music on your Mac, online or
              offline.
            </p>
            <ul>
              <li>Audio and MIDI recording, arranging, and mixing</li>
              <li>Your samples, VST3 instruments, and Audio Unit plugins</li>
              <li>Open your saved projects</li>
              <li>Free updates through version 1.x</li>
            </ul>
            <Link className={page.downloadButton} href={accountHref}>
              {accountLabel}
            </Link>
          </section>
          {dawPlans.map((plan) => (
            <section
              className={styles.plan}
              key={plan.key}
              aria-labelledby={`${plan.key}-plan`}
            >
              <h2 id={`${plan.key}-plan`}>{plan.name}</h2>
              <p className={styles.price}>
                {money(plan.monthlyCents)} <span>/ month</span>
              </p>
              <p>
                Or {money(plan.annualCents)} a year. An optional subscription,
                separate from the DAW license.
              </p>
              <ul>
                <li>Awma’s help inside your session</li>
                <li>
                  {CLOUD_LIMIT_BYTES / 1024 ** 3} GB of cloud projects, with
                  version history, on all your computers
                </li>
                <li>
                  {money(plan.awmaBudgetMicros / 10_000)} of AI usage each month
                </li>
                <li>Top up with Awma packs when you need more</li>
              </ul>
              <Link className={page.downloadButton} href={accountHref}>
                {accountLabel}
              </Link>
            </section>
          ))}
        </div>
        <section className={styles.pack} aria-labelledby="awma-pack">
          <div>
            <h2 id="awma-pack">{awmaPack.name}</h2>
            <p>
              {money(awmaPack.awmaMicros / 10_000)} of extra AI usage for Awma +
              Cloud subscribers. Used after your monthly allowance, and kept
              until you use it.
            </p>
          </div>
          <p className={styles.packPrice}>
            {money(awmaPack.priceCents)} <span>once</span>
          </p>
        </section>
        <section
          id="faq"
          className={styles.questions}
          aria-labelledby="faq-title"
        >
          <h2 id="faq-title">Frequently asked questions</h2>
          <div className={styles.faqList}>
            <details name="pricing-faq">
              <summary>
                Can I try Amarula first?
                <ChevronDown size={16} aria-hidden="true" />
              </summary>
              <p>
                Yes. The free trial lets you make and save projects. A license
                lets you reopen saved projects. Downloads are available when
                you’re signed in with an early access account.
              </p>
            </details>
            <details name="pricing-faq">
              <summary>
                Do I need an Awma subscription?
                <ChevronDown size={16} aria-hidden="true" />
              </summary>
              <p>
                Only for Awma and the online features. Your Amarula license
                works independently, including offline.
              </p>
            </details>
            <details name="pricing-faq">
              <summary>
                How do I get access?
                <ChevronDown size={16} aria-hidden="true" />
              </summary>
              <p>
                Amarula is in closed alpha.{" "}
                <Link href="/waitlist">Join the waitlist</Link>, or{" "}
                <Link href="/sign-in">sign in</Link> if you already have an
                account. Available purchases and subscriptions appear in your
                dashboard.
              </p>
            </details>
          </div>
        </section>
      </main>
      <StickyFooter />
    </>
  )
}
