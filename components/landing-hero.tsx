import { LandingProgress } from "@/components/marketing/landing-progress"
import { ArrowDown } from "lucide-react"

import { WaitlistButton } from "@/components/waitlist-button"
import { HeroDemo } from "@/components/marketing/hero-demo"
import { ProductDemo } from "@/components/marketing/product-demo"
import styles from "@/components/marketing/marketing.module.css"

export function LandingHero({ signedIn = false }: { signedIn?: boolean }) {
  return (
    <main id="main" className={styles.page} data-landing-page>
      <LandingProgress />
      <section
        id="intro"
        className={styles.hero}
        aria-labelledby="landing-title"
      >
        <div className={styles.intro}>
          <h1 id="landing-title">
            A place to make music.
            <br />
            An agent to make it with.
          </h1>
          <p>
            Meet Amarula, a digital audio workstation for Mac. Record, arrange,
            and mix with Awma by your side.
          </p>
          <div className={styles.actions}>
            <WaitlistButton signedIn={signedIn} />
            <a className={styles.textLink} href="#product-demo">
              Explore Amarula <ArrowDown size={15} aria-hidden="true" />
            </a>
          </div>
          <p className={styles.availability}>
            In closed alpha. Made for macOS.
          </p>
        </div>
        <HeroDemo />
      </section>
      <section
        id="awma"
        className={styles.feature}
        aria-labelledby="awma-title"
      >
        <div className={styles.featureCopy}>
          <h2 id="awma-title">
            Stay in the music.
            <br />
            Awma handles the steps.
          </h2>
          <p>
            Go from “what if” to hearing it. Ask Awma to build a drum pattern,
            shape a sound, or help finish an arrangement, right inside your
            session.
          </p>
        </div>
        <div className={styles.featureStage}>
          <figure className={styles.detailPreview}>
            <ProductDemo view="awma" detail />
            <figcaption className={styles.placeholderNote}>
              Awma interface preview. No live AI requests.
            </figcaption>
          </figure>
        </div>
      </section>
      <section
        id="workflow"
        className={`${styles.feature} ${styles.featureReverse}`}
        aria-labelledby="workflow-title"
      >
        <div className={styles.featureCopy}>
          <h2 id="workflow-title">
            From the first loop
            <br />
            to the last detail.
          </h2>
          <p>
            Make room for the way you work. Audio and MIDI in one timeline, a
            hands-on mixer, and the VST3 and Audio Unit plugins you already
            know.
          </p>
        </div>
        <div className={styles.featureStage}>
          <div className={styles.detailPreview}>
            <ProductDemo view="mix" detail />
            <span className={styles.placeholderNote}>
              Mixer interface preview. Changes stay in this preview.
            </span>
          </div>
        </div>
      </section>
      <section
        id="midi"
        className={styles.feature}
        aria-labelledby="midi-title"
      >
        <div className={styles.featureCopy}>
          <h2 id="midi-title">
            Find the notes.
            <br />
            Make them yours.
          </h2>
          <p>
            Write a melody, shape a chord, or give a pattern a little more
            feeling. Bring your instruments and work out the details in the
            piano roll.
          </p>
        </div>
        <div className={styles.featureStage}>
          <figure className={styles.detailPreview}>
            <ProductDemo view="midi" detail />
            <figcaption className={styles.placeholderNote}>
              Piano roll preview. Try editing the notes.
            </figcaption>
          </figure>
        </div>
      </section>
      <section
        id="rhythm"
        className={`${styles.feature} ${styles.featureReverse}`}
        aria-labelledby="rhythm-title"
      >
        <div className={styles.featureCopy}>
          <h2 id="rhythm-title">
            Start with a pulse.
            <br />
            Find your groove.
          </h2>
          <p>
            Build a pattern one step at a time. Switch on a hit, change its
            velocity, and give each part its own rhythm in the step sequencer.
          </p>
        </div>
        <div className={styles.featureStage}>
          <figure className={styles.detailPreview}>
            <ProductDemo view="steps" detail />
            <figcaption className={styles.placeholderNote}>
              Step sequencer preview. Try adding and removing hits.
            </figcaption>
          </figure>
        </div>
      </section>
    </main>
  )
}
