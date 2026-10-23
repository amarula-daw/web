// The only bridge bundled into the website preview. No host, files, network,
// account tokens, microphone, plugin scanning, or agent requests are available.
let handler = () => {
  throw new Error("Available in the desktop app. This is a local UI preview.")
}
export const configureDemo = (next) => {
  handler = next
}
export const isHostAvailable = () => true
export const getPlatform = () => "linux"
export const invoke = async (name, params = {}) => handler(name, params)
export const subscribe = () => () => {}
export class HostUnavailableError extends Error {}
