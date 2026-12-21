# Beat battles

Players pick a free marketplace kit, make a beat against the clock in their own Amarula, then rate everyone's beats anonymously. The website keeps the battle; the desktop app plays it through these routes. Battles are free with an account.

## Flow

1. **Lobby.** A player opens a battle (20, 30 or 60 minutes; Awma allowed or not) and gets an eight-character invite code (cryptographically random; six-character codes from before still work). Up to 8 players join with it, and each account can try 10 codes a minute, so codes can't be found by guessing. A player is in one battle at a time: opening or joining another leaves the last. If the host leaves, the next player to have joined hosts. Lobbies that never start close after two hours.
2. **Kit vote** (30 s). The host starts with at least 2 players. Three free drum or sound kits are offered; the most votes wins (ties at random). With no free kits listed, the battle skips to making.
3. **Making.** Players upload their beat (MP3 or WAV, up to 100 MB) by `submitBy`; uploads still count for a minute after (`phaseEndsAt`). Submitting again replaces the beat. A player gets 30 upload URLs an hour; uploads never submitted are deleted after six hours. Each submission says whether Awma helped; battles without Awma refuse ones that say it did.
4. **Listening.** Beats are shuffled and labeled "Track A", "Track B"… Players rate the others' beats 1 to 5, for 90 s per beat, at least 5 minutes.
5. **Results.** Beats ranked by average score (ties share a rank), names revealed. Each beat earns a point per beat ranked below it, added to the player's leaderboard row with their battles and wins. The audio is deleted a day later (or once everyone leaves before the results), so `url` is null after that.

Every phase ends early once every player still in the battle is done with it.

## Routes

All take the desktop app's Clerk OAuth token (`Authorization: Bearer`), except the leaderboard. Errors are `{ error: "message" }` with 400 (a battle rule), 401 or 404.

| Route                                                              | What                                                                                     |
| ------------------------------------------------------------------ | ---------------------------------------------------------------------------------------- |
| `GET /api/battles`                                                 | `{ code }`: the battle the user is still in, or null.                                    |
| `POST /api/battles { minutes, awma }`                              | Opens a lobby; returns it like the next route.                                           |
| `GET /api/battles/:code`                                           | `{ battle, serverTime }`: count down to `phaseEndsAt` from `serverTime`.                 |
| `POST /api/battles/:code/join`                                     | Joins a lobby.                                                                           |
| `POST /api/battles/:code/leave`                                    | Leaves (after the start, the player's beat stays in).                                    |
| `POST /api/battles/:code/start`                                    | Host only.                                                                               |
| `POST /api/battles/:code/kit-vote { slug }`                        | Votes for a kit option.                                                                  |
| `POST /api/battles/:code/upload-url`                               | `{ url }`: POST the file there with its `Content-Type`; the reply has its `storageId`.   |
| `POST /api/battles/:code/submit { storageId, fileName, usedAwma }` | Enters the upload.                                                                       |
| `POST /api/battles/:code/vote { submissionId, score }`             | Rates someone else's beat, 1 to 5.                                                       |
| `GET /api/battles/leaderboard`                                     | `{ players }`: the top 50 by points.                                                     |

Rules: `convex/battleRules.ts`. Battle state: `convex/battles.ts`. Shared route code: `lib/battles/api.ts`.
