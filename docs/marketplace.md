# Marketplace

## Built

- **Catalog in Convex** (`convex/marketplace.ts`): `products` (listing fields, image and downloads in Convex file storage, `purchase` = free or an external store URL, `sellerId` for later sellers) and `library` (what each user has gotten). Secret-gated like the rest (`CONVEX_SERVER_SECRET`).
- **Amarula's own listings** are in `lib/marketplace/seed.ts`, pushed with `bun scripts/marketplace-seed.ts [folder of zips]` (uses `.env.local`'s Convex URL and secret). A free product is listed once its zip (or folder, zipped by the script) is in the folder; unchanged files aren't re-uploaded.
- `/marketplace` and `/marketplace/[slug]` read the catalog. Paid products link to their maker's store; free ones point to the app.
- **Desktop API:** `GET /api/marketplace/products` (public catalog) and `POST /api/marketplace/products/:slug/download { platform }` → `{ url, sha256, byteLength, install, … }` for free products. With the app's Clerk OAuth token the product is added to the user's library; without one it still downloads.
- **The app** (`marketplace.*` host commands) checks size and SHA-256, unzips (refusing entries outside the target), and moves kits into `~/Music/Amarula/Marketplace/<Title>` (a browser folder) and `.vst3`/`.component` bundles into `~/Library/Audio/Plug-Ins`. Nothing in a download is executed; `.pkg` installers aren't supported.

## Not built yet

- **Sellers:** `/dashboard?section=seller` drafts are local only. Publishing needs seller accounts, review, and payouts (separate from Amarula's own Stripe and Clerk Billing).
- **Paid products in the app:** ownership comes only from verified payment events, never a browser redirect.
- **Releases per platform:** each artifact names its format, platform and architectures, size and SHA-256. AU and VST3 on macOS doesn't imply anything on Windows. Presets name the plugin and versions they need; kits can carry tempo and key.
- **"Download into Amarula" on the website:** only once the app has a link handler. The link carries a product reference, never a token or a permanent download URL; the app asks for its own download.
