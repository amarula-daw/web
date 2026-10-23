// Keep the app's safe React-rendered plain-code fallback. The website's
// example conversation doesn't need the native app's syntax highlighter.
export async function highlightCode() {
  throw new Error("Syntax highlighting is omitted in the website preview.")
}
