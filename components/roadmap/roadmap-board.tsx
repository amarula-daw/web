"use client"

import Link from "next/link"
import {
  useActionState,
  useId,
  useRef,
  useState,
  useTransition,
  type KeyboardEvent,
  type ReactNode,
} from "react"
import { flushSync } from "react-dom"
import { ChevronUp, Search } from "lucide-react"

import {
  suggestFeature,
  toggleRoadmapVote,
  type SuggestState,
} from "@/app/roadmap/actions"
import {
  BODY_MAX,
  featureTarget,
  suggestionTarget,
  TITLE_MAX,
  type SuggestionStatus,
} from "@/convex/roadmapRules"
import {
  featureStatuses,
  statusLabels,
  type FeatureStatus,
  type RoadmapFeature,
} from "@/lib/roadmap"
import type { RoadmapOverview, RoadmapSuggestion } from "@/lib/roadmap-votes"
import styles from "./roadmap.module.css"

export type RoadmapTab = "features" | "suggestions"
export type SuggestionSort = "top" | "new"
export type RoadmapView = {
  tab: RoadmapTab
  area: string
  query: string
  sort: SuggestionSort
}

const SIGN_IN_HREF = "/sign-in?redirect_url=%2Froadmap"

const suggestionLabels: Record<SuggestionStatus, string> = {
  open: "Open",
  planned: "Planned",
  declined: "Declined",
  shipped: "Shipped",
}

const dateFormat = new Intl.DateTimeFormat("en", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
})

/** The view as query parameters, leaving out the defaults. */
function viewUrl(view: RoadmapView) {
  const params = new URLSearchParams()
  if (view.tab !== "features") params.set("tab", view.tab)
  if (view.area) params.set("area", view.area)
  if (view.query) params.set("q", view.query)
  if (view.sort !== "top") params.set("sort", view.sort)
  const search = params.toString()
  return `${window.location.pathname}${search ? `?${search}` : ""}`
}

const matches = (query: string, ...fields: string[]) => {
  const needle = query.trim().toLowerCase()
  return !needle || fields.some((field) => field.toLowerCase().includes(needle))
}

type VoteState = { votes: number; voted: boolean }

export function RoadmapBoard({
  features,
  areas,
  overview,
  signedIn,
  initialView,
}: {
  features: RoadmapFeature[]
  areas: string[]
  overview: RoadmapOverview | null
  signedIn: boolean
  initialView: RoadmapView
}) {
  const [view, setView] = useState(initialView)
  // The latest view, for updates that finish after other changes (a posted
  // suggestion, say).
  const latestView = useRef(initialView)
  const [message, setMessage] = useState("")
  // This visit's vote results, over the counts the page loaded with. Each is
  // at least as new as the user's own vote, so they outlive a data refresh.
  const [results, setResults] = useState<Record<string, VoteState>>({})

  const voted = new Set(overview?.voted ?? [])
  const voteState = (target: string, loaded: number): VoteState =>
    results[target] ?? { votes: loaded, voted: voted.has(target) }

  const update = (change: Partial<RoadmapView>) => {
    const next = { ...latestView.current, ...change }
    latestView.current = next
    setView(next)
    window.history.replaceState(window.history.state, "", viewUrl(next))
  }

  const onVoted = (target: string, state: VoteState) =>
    setResults((previous) => ({ ...previous, [target]: state }))

  /** A suggestion's linked feature: shown on the features tab. */
  const showFeature = (id: string) => {
    flushSync(() => update({ tab: "features", area: "", query: "" }))
    const card = document.getElementById(`feature-${id}`)
    if (!card) return
    const details = card.closest("details")
    if (details) details.open = true
    card.scrollIntoView({
      block: "center",
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    })
    card.focus({ preventScroll: true })
  }

  const featureTitles = new Map(features.map((f) => [f.id, f.title]))
  const suggestions = overview?.suggestions ?? []
  const tabsId = useId()

  const onTabKey = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return
    event.preventDefault()
    const tab: RoadmapTab =
      event.key === "Home"
        ? "features"
        : event.key === "End"
          ? "suggestions"
          : view.tab === "features"
            ? "suggestions"
            : "features"
    update({ tab })
    document.getElementById(`${tabsId}-${tab}`)?.focus()
  }

  return (
    <div className={styles.board}>
      <div className={styles.toolbar}>
        <div role="tablist" aria-label="Roadmap" className={styles.tabs}>
          {(["features", "suggestions"] as const).map((tab) => (
            <button
              key={tab}
              id={`${tabsId}-${tab}`}
              type="button"
              role="tab"
              aria-selected={view.tab === tab}
              aria-controls={`${tabsId}-${tab}-panel`}
              tabIndex={view.tab === tab ? 0 : -1}
              onClick={() => update({ tab })}
              onKeyDown={onTabKey}
            >
              {tab === "features" ? "Features" : "Suggestions"}
              <span className={styles.tabCount}>
                {tab === "features" ? features.length : suggestions.length}
              </span>
            </button>
          ))}
        </div>
        <div className={styles.filters}>
          <label className={styles.search}>
            <span className={styles.visuallyHidden}>
              Search {view.tab === "features" ? "features" : "suggestions"}
            </span>
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              value={view.query}
              maxLength={120}
              placeholder="Search"
              onChange={(event) => update({ query: event.target.value })}
            />
          </label>
          {view.tab === "features" ? (
            <label className={styles.select}>
              <span className={styles.visuallyHidden}>Area</span>
              <select
                value={view.area}
                onChange={(event) => update({ area: event.target.value })}
              >
                <option value="">All areas</option>
                {areas.map((area) => (
                  <option key={area}>{area}</option>
                ))}
              </select>
            </label>
          ) : (
            <label className={styles.select}>
              <span className={styles.visuallyHidden}>Sort suggestions</span>
              <select
                value={view.sort}
                onChange={(event) =>
                  update({ sort: event.target.value as SuggestionSort })
                }
              >
                <option value="top">Top</option>
                <option value="new">New</option>
              </select>
            </label>
          )}
        </div>
      </div>

      <p className={styles.notice} role="status" aria-live="polite">
        {message}
      </p>
      {!overview && (
        <p className={styles.notice}>
          Votes and suggestions aren&apos;t available right now. The roadmap is
          still here.
        </p>
      )}

      <div
        id={`${tabsId}-features-panel`}
        role="tabpanel"
        aria-labelledby={`${tabsId}-features`}
        hidden={view.tab !== "features"}
      >
        <FeatureGroups
          features={features.filter(
            (feature) =>
              (!view.area || feature.area === view.area) &&
              matches(view.query, feature.title, feature.summary, feature.area)
          )}
          renderVote={(feature) => {
            const target = featureTarget(feature.id)
            return (
              <VoteButton
                target={target}
                label={feature.title}
                state={voteState(
                  target,
                  overview?.featureVotes[feature.id] ?? 0
                )}
                signedIn={signedIn}
                available={overview !== null}
                onVoted={onVoted}
                onError={setMessage}
              />
            )
          }}
        />
      </div>

      <div
        id={`${tabsId}-suggestions-panel`}
        role="tabpanel"
        aria-labelledby={`${tabsId}-suggestions`}
        hidden={view.tab !== "suggestions"}
      >
        <SuggestionList
          suggestions={suggestions.filter((suggestion) =>
            matches(view.query, suggestion.title, suggestion.body)
          )}
          sort={view.sort}
          featureTitles={featureTitles}
          onShowFeature={showFeature}
          renderVote={(suggestion) => {
            const target = suggestionTarget(suggestion.id)
            return (
              <VoteButton
                target={target}
                label={suggestion.title}
                state={voteState(target, suggestion.votes)}
                signedIn={signedIn}
                available={overview !== null}
                onVoted={onVoted}
                onError={setMessage}
              />
            )
          }}
        />
        {overview && (
          <SuggestForm
            signedIn={signedIn}
            onPosted={() => update({ sort: "new", query: "" })}
          />
        )}
      </div>
    </div>
  )
}

function FeatureGroups({
  features,
  renderVote,
}: {
  features: RoadmapFeature[]
  renderVote: (feature: RoadmapFeature) => ReactNode
}) {
  if (features.length === 0)
    return <p className={styles.empty}>No features match.</p>
  const byStatus = (status: FeatureStatus) =>
    features.filter((feature) => feature.status === status)
  return (
    <div className={styles.groups}>
      {featureStatuses.map((status) => {
        const group = byStatus(status)
        if (group.length === 0) return null
        const list = (
          <ul className={styles.cards}>
            {group.map((feature) => (
              <li
                key={feature.id}
                id={`feature-${feature.id}`}
                tabIndex={-1}
                className={styles.card}
              >
                <div className={styles.cardBody}>
                  <h3>{feature.title}</h3>
                  {feature.summary && <p>{feature.summary}</p>}
                  <div className={styles.meta}>
                    <span className={styles.badge}>{feature.area}</span>
                    {feature.experimental && (
                      <span
                        className={styles.badge}
                        title="May not work as intended. It ships off, for you to turn on."
                      >
                        Experimental
                      </span>
                    )}
                    {feature.phaseName && <span>{feature.phaseName}</span>}
                  </div>
                </div>
                {renderVote(feature)}
              </li>
            ))}
          </ul>
        )
        const heading = (
          <>
            {statusLabels[status]}
            <span className={styles.groupCount}>{group.length}</span>
          </>
        )
        // Built is long and settled, so it starts folded away.
        return status === "done" ? (
          <details key={status} className={styles.group}>
            <summary>
              <h2>{heading}</h2>
              <span className={styles.groupHint}>
                Built, and coming with the first public release
              </span>
            </summary>
            {list}
          </details>
        ) : (
          <section key={status} className={styles.group}>
            <h2>{heading}</h2>
            {list}
          </section>
        )
      })}
    </div>
  )
}

function SuggestionList({
  suggestions,
  sort,
  featureTitles,
  onShowFeature,
  renderVote,
}: {
  suggestions: RoadmapSuggestion[]
  sort: SuggestionSort
  featureTitles: Map<string, string>
  onShowFeature: (id: string) => void
  renderVote: (suggestion: RoadmapSuggestion) => ReactNode
}) {
  if (suggestions.length === 0)
    return (
      <p className={styles.empty}>
        No suggestions yet. What should Amarula do next?
      </p>
    )
  const sorted = [...suggestions].sort((a, b) =>
    sort === "top" && b.votes !== a.votes
      ? b.votes - a.votes
      : b.createdAt - a.createdAt
  )
  return (
    <ul className={styles.cards}>
      {sorted.map((suggestion) => {
        const feature = suggestion.featureId
          ? featureTitles.get(suggestion.featureId)
          : undefined
        return (
          <li key={suggestion.id} className={styles.card}>
            <div className={styles.cardBody}>
              <h3>{suggestion.title}</h3>
              {suggestion.body && (
                <p className={styles.suggestionBody}>{suggestion.body}</p>
              )}
              <div className={styles.meta}>
                <span className={styles.badge} data-status={suggestion.status}>
                  {suggestionLabels[suggestion.status]}
                </span>
                <span>
                  {suggestion.mine ? "You" : suggestion.authorName} ·{" "}
                  <time dateTime={new Date(suggestion.createdAt).toISOString()}>
                    {dateFormat.format(suggestion.createdAt)}
                  </time>
                </span>
                {feature && suggestion.featureId && (
                  <a
                    href={`#feature-${suggestion.featureId}`}
                    onClick={(event) => {
                      event.preventDefault()
                      onShowFeature(suggestion.featureId!)
                    }}
                  >
                    On the roadmap: {feature}
                  </a>
                )}
              </div>
            </div>
            {renderVote(suggestion)}
          </li>
        )
      })}
    </ul>
  )
}

function VoteButton({
  target,
  label,
  state,
  signedIn,
  available,
  onVoted,
  onError,
}: {
  target: string
  label: string
  state: VoteState
  signedIn: boolean
  available: boolean
  onVoted: (target: string, state: VoteState) => void
  onError: (message: string) => void
}) {
  const [pending, startTransition] = useTransition()
  const count = (
    <>
      <ChevronUp size={15} aria-hidden="true" />
      <span className={styles.voteCount}>{available ? state.votes : "–"}</span>
    </>
  )
  if (!signedIn)
    return (
      <Link
        className={styles.vote}
        href={SIGN_IN_HREF}
        aria-label={`Sign in to vote for ${label}${available ? ` (${state.votes} votes)` : ""}`}
      >
        {count}
      </Link>
    )
  return (
    <button
      type="button"
      className={styles.vote}
      aria-pressed={state.voted}
      aria-label={`${state.voted ? "Remove your vote for" : "Vote for"} ${label}${available ? ` (${state.votes} votes)` : ""}`}
      disabled={!available || pending}
      aria-busy={pending || undefined}
      onClick={() =>
        startTransition(async () => {
          const result = await toggleRoadmapVote(target)
          if (result.ok) {
            onVoted(target, { votes: result.votes, voted: result.voted })
            onError("")
          } else onError(result.error)
        })
      }
    >
      {count}
    </button>
  )
}

const initialSuggest: SuggestState = { ok: false, error: null }

function SuggestForm({
  signedIn,
  onPosted,
}: {
  signedIn: boolean
  onPosted: () => void
}) {
  const [title, setTitle] = useState("")
  const [body, setBody] = useState("")
  const [state, action, pending] = useActionState(
    async (previous: SuggestState, form: FormData) => {
      const next = await suggestFeature(previous, form)
      if (next.ok) {
        setTitle("")
        setBody("")
        onPosted()
      }
      return next
    },
    initialSuggest
  )
  const id = useId()

  if (!signedIn)
    return (
      <div className={styles.suggest}>
        <h2>Suggest a feature</h2>
        <p>
          <Link href={SIGN_IN_HREF}>Sign in</Link> to suggest a feature or vote
          for the ones you want.
        </p>
      </div>
    )

  return (
    <form className={styles.suggest} action={action}>
      <h2>Suggest a feature</h2>
      <p>
        Tell us what you&apos;d like Amarula to do. Others can vote for it, and
        we link it here when it makes the roadmap. It&apos;s posted with your
        username, or your first name if you haven&apos;t set one.
      </p>
      <label htmlFor={`${id}-title`}>
        Title
        <span className={styles.counter} aria-hidden="true">
          {[...title].length}/{TITLE_MAX}
        </span>
      </label>
      <input
        id={`${id}-title`}
        name="title"
        required
        maxLength={TITLE_MAX}
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        placeholder="Sidechain from any track"
      />
      <label htmlFor={`${id}-body`}>
        Details <span className={styles.optional}>(optional)</span>
        <span className={styles.counter} aria-hidden="true">
          {[...body].length}/{BODY_MAX}
        </span>
      </label>
      <textarea
        id={`${id}-body`}
        name="body"
        rows={4}
        maxLength={BODY_MAX}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        placeholder="What would you use it for?"
      />
      <div className={styles.formFooter}>
        <button type="submit" className={styles.submit} disabled={pending}>
          {pending ? "Posting…" : "Post suggestion"}
        </button>
        <p role="status" aria-live="polite" className={styles.formStatus}>
          {state.error ??
            (state.ok ? "Thanks! Your suggestion is posted." : "")}
        </p>
      </div>
    </form>
  )
}
