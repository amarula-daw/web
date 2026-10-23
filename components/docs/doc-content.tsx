import Link from "next/link"

export function DocContent({
  slug,
  signedIn,
}: {
  slug: string
  signedIn: boolean
}) {
  switch (slug) {
    case "getting-started":
      return (
        <>
          <p>
            Amarula is currently available for Mac, with early access accounts
            provided to accepted testers.
          </p>
          <ol>
            <li>
              <Link
                href={
                  signedIn ? "/download" : "/sign-in?redirect_url=%2Fdownload"
                }
              >
                {signedIn ? "Open downloads" : "Sign in to your account"}
              </Link>{" "}
              and choose an installer for your Mac. If you’re waiting for
              access, <Link href="/waitlist">join the waitlist</Link>.
            </li>
            <li>
              Open the downloaded disk image and drag Amarula to Applications.
            </li>
            <li>
              Open Amarula from Applications. If macOS blocks the alpha build,
              allow it in System Settings → Privacy &amp; Security → Open
              Anyway.
            </li>
          </ol>
          <p>
            Choose a regular release for the more tested version. Nightly
            contains newer work in progress.
          </p>
        </>
      )
    case "account":
      return (
        <>
          <p>
            Use the same Amarula account on the website and in the app. In
            Amarula, open Settings → Account and sign in. A browser window opens
            to confirm the short code shown by the app.
          </p>
          <p>
            The trial can make and save projects. A lifetime license unlocks
            reopening saved projects; Awma + Cloud is a separate subscription.
            You can view available options on the{" "}
            <Link href="/pricing">pricing page</Link> and manage them in your
            account.
          </p>
        </>
      )
    case "audio":
      return (
        <>
          <p>
            Open Settings → Audio to choose your output device. If you’re
            recording a microphone or instrument, select your input device too
            and allow microphone access when macOS asks.
          </p>
          <p>
            If you can’t hear your session, check the output device, your Mac’s
            volume, and the track and master levels in the mixer.
          </p>
        </>
      )
    case "first-session":
      return (
        <>
          <ol>
            <li>Choose File → New Project.</li>
            <li>
              Add a folder to the browser with the + button, then drag an audio
              or MIDI file into the playlist.
            </li>
            <li>
              Press Space to start and stop playback. Set the tempo in the
              transport, and turn on the metronome when you need a reference.
            </li>
            <li>
              Choose File → Save to keep your project. Use File → Export Audio
              when you’re ready to render it.
            </li>
          </ol>
          <p>
            For recording, select an input and arm the track before recording.
            Audio recordings are stored in a Recordings folder beside the saved
            project.
          </p>
        </>
      )
    case "instruments":
      return (
        <>
          <p>
            Use your own VST3 and Audio Unit plugins. Open Settings → Plugins to
            scan for them, then choose an instrument or add effects to your mix.
          </p>
          <p>
            MIDI notes need a sound source. Choose a plugin instrument or load
            an audio sample into a sampler. Open a MIDI clip in the piano roll
            to draw, move, resize, and adjust the velocity of its notes.
          </p>
        </>
      )
    case "working-with-awma":
      return (
        <>
          <p>
            Awma is an assistant inside your session. It can work with tracks,
            clips, notes, and mixer settings. It works with your sounds and
            instruments; it does not generate audio.
          </p>
          <blockquote>
            Set the tempo to 90 and turn on the metronome.
          </blockquote>
          <p>
            Start with a specific request and review the actions shown in the
            panel. Destructive actions, such as deleting clips or overwriting a
            project, ask for your permission.
          </p>
          <p>
            Awma needs an internet connection and an Awma + Cloud subscription.
            Its panel shows your usage; extra Awma packs are used after your
            monthly allowance.
          </p>
        </>
      )
    case "updates":
      return (
        <>
          <p>
            Open Settings → Updates to check for newer versions. The{" "}
            <Link href="/changelog">changelog</Link> lists release notes for
            regular releases and nightlies.
          </p>
          <p>
            Use Help → Report a Bug or Help → Send Feedback to open a report.
            You can choose whether to include diagnostic information before
            submitting it.
          </p>
        </>
      )
    default:
      return null
  }
}
