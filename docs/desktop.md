# Desktop app: accounts and Awma

The desktop app is a free trial (it makes and saves projects but doesn't reopen saved ones) until it's signed in with this website's Clerk application and the account owns a license. Awma's requests to Claude go through this website, which checks the Awma + Cloud subscription and its limits and holds the Anthropic API key.

## Endpoints

These take the Clerk **OAuth access token** from the app's device flow, as `Authorization: Bearer`.

| Route                                     | What                                                                                                                                                                                                                  |
| ----------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/desktop/entitlement`            | Who the token belongs to, whether they own the license, whether their subscription (`CLERK_AWMA_PLAN_ID`) is active, and this month's Awma usage: allowance used, packs left, and mode (`included`, `credits` or `paused`). The app checks it on sign-in, every 30 minutes, and after Awma's turns. |
| `POST /api/awma/v1/messages`              | Claude's Messages API for Awma, metered (`lib/awma/proxy.ts`). Awma uses `<origin>/api/awma` as the Anthropic library's base URL.                                                                                     |
| `POST /api/awma/v1/messages/count_tokens` | Token counting for Awma (free, subscribers only).                                                                                                                                                                     |

Usage analytics go to `POST /api/desktop/analytics`, with no sign-in; see [analytics.md](analytics.md).

## Safeguards

Every Awma request is checked before it reaches Anthropic:

- **Signed in** with a valid Clerk OAuth token and an **active Awma + Cloud subscription** (canceled ones run to the end of their period). Entitlements are cached for five minutes.
- **Monthly allowance:** $7 of Anthropic usage per subscriber per month (`lib/daw-subscription.ts`), from the subscription's period start (annual plans get a fresh allowance each month). Each response's cost comes from the usage Anthropic reports (`lib/awma/pricing.ts`, cache reads and writes included) and is charged in Convex (`convex/awma.ts`), streamed replies too, even when the app stops reading part way.
- **Past the allowance** (`lib/awma/mode.ts`): the overage comes out of Awma packs; with none left (or under 5¢), requests fail with a message saying when it resets.
- **Rate limits:** 30 requests a minute and 1,500 a day per user, at most 2 at once.
- **Request limits:** only Awma's models (`claude-sonnet-5-5`, and `claude-haiku-5-5` for small background jobs), responses capped at 32K tokens, bodies at 4 MB.
- The Anthropic key never reaches the app; Anthropic's authentication errors are reported as a generic service error.

A request that starts under the allowance can overshoot it by its own cost (at most two at once).

## Setup

1. **Convex:** `bunx convex dev` links a project (writes `CONVEX_DEPLOYMENT` and `NEXT_PUBLIC_CONVEX_URL` to `.env.local`). Generate a secret (`openssl rand -hex 32`) and set it as `CONVEX_SERVER_SECRET` in Convex (`bunx convex env set CONVEX_SERVER_SECRET …`, once per deployment) and in the website's environment; the Convex functions are public and refuse calls without it. Production builds run `bunx convex deploy --cmd 'bun run build'` (`vercel.json`) with a `CONVEX_DEPLOY_KEY`; previews just build, against the development deployment in their `NEXT_PUBLIC_CONVEX_URL`.
2. **Anthropic:** set `ANTHROPIC_API_KEY`, from a workspace dedicated to Awma with a spend limit as a last line of defence.
3. **Clerk OAuth application for the app:** a public client with the device authorization grant and scopes `openid profile email offline_access`, from Clerk Dashboard → OAuth applications or the Clerk CLI (secret key in the environment):

   ```sh
   npx clerk@latest api oauth_applications -d '{
     "name": "Amarula for Mac",
     "scopes": "openid profile email offline_access",
     "public": true,
     "device_authorization_grant_enabled": true
   }'
   ```

   Note its client ID and the instance's Frontend API URL (Clerk Dashboard → API keys, e.g. `https://clerk.amarula.app`).

4. **The desktop build:** in the desktop repository's Actions variables, set `AMARULA_ACCOUNT_URL` (this website's origin), `AMARULA_CLERK_URL` (the Frontend API URL) and `AMARULA_CLERK_CLIENT_ID`. Release and nightly builds compile them in.

To try it before production, use the development Clerk instance and a local website (`AMARULA_ACCOUNT_URL=http://localhost:3000` in the environment when launching the app).
