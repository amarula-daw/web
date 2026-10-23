import type { MouseEvent } from "react"

/** Reset same-page navigation too, including repeated clicks after scrolling. */
export function returnToLandingTop(
  event: MouseEvent<HTMLAnchorElement>,
  pathname: string
) {
  if (
    event.button !== 0 ||
    event.metaKey ||
    event.ctrlKey ||
    event.shiftKey ||
    event.altKey ||
    (pathname !== "/landing" && pathname !== "/")
  )
    return
  event.preventDefault()
  if (window.location.hash)
    window.history.replaceState(
      window.history.state,
      "",
      `${window.location.pathname}${window.location.search}`
    )
  window.scrollTo({ top: 0, behavior: "instant" })
}
