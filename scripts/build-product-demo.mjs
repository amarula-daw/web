import { createRequire } from "node:module"
import { dirname, resolve } from "node:path"
import { copyFile } from "node:fs/promises"
import { pathToFileURL } from "node:url"

// Regenerate the checked-in demo from the sibling app; normal website builds
// only serve public/demo and do not need the app checkout or native engine.
const website = resolve(import.meta.dirname, "..")
const app = resolve(website, process.env.AMARULA_APP_ROOT || "../desktop")
const fromApp = createRequire(resolve(app, "apps/web/package.json"))
const load = (name) => import(pathToFileURL(fromApp.resolve(name)).href)
const { build } = await load("vite")
const { default: react } = await load("@vitejs/plugin-react")
const { default: tailwind } = await load("@tailwindcss/vite")
const appSource = resolve(app, "apps/web/src")

await build({
  configFile: false,
  root: resolve(website, "demo"),
  base: "./",
  plugins: [
    {
      name: "demo-source-roots",
      enforce: "pre",
      transform(code, id) {
        if (id === resolve(website, "demo/styles.css"))
          return code.replaceAll("../../desktop", app)
      },
    },
    react(),
    tailwind(),
  ],
  resolve: {
    alias: [
      {
        find: "@workspace/bridge",
        replacement: resolve(website, "demo/bridge.js"),
      },
      {
        find: "@workspace/protocol",
        replacement: resolve(app, "packages/protocol/src/index.ts"),
      },
      {
        find: "@workspace/ui/lib/code-highlight",
        replacement: resolve(website, "demo/code-highlight.js"),
      },
      { find: "@workspace/ui", replacement: resolve(app, "packages/ui/src") },
      { find: "@/", replacement: `${appSource}/` },
      ...["react", "react-dom", "zustand"].map((name) => ({
        find: name,
        replacement: dirname(fromApp.resolve(`${name}/package.json`)),
      })),
    ],
  },
  build: {
    outDir: resolve(website, "public/demo"),
    emptyOutDir: true,
    sourcemap: false,
  },
})

await copyFile(
  resolve(app, "packages/ui/node_modules/@fontsource-variable/inter/LICENSE"),
  resolve(website, "public/demo/Inter-OFL.txt")
)
