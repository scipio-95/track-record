# Track Record: notes for anyone (or any Claude) changing this repo

Track Record is a Duolingo-style learning app that teaches colleagues about Etihad Rail in seven themed
"stations". It is a single page (`public/index.html`) served as static assets by a Cloudflare Worker
(`wrangler.jsonc`, entry `src/worker.js`), which sends `/api/sync` to `functions/api/sync.js`.
Pushes to `main` deploy automatically through Workers Builds to https://track-record.matt-wickens.workers.dev.
Bindings live in `wrangler.jsonc` (deploys overwrite anything added in the dashboard).

## Content

- All lesson content lives in the `LESSONS` array at the top of the main `<script>` in `public/index.html`:
  per station, four briefing `cards` and eight `qs` (types `mc`, `blank`, `tf`, `order`, `match`).
  For `mc` and `blank` the **first option is the correct one**; options are shuffled on display.
- Facts come from public sources as of December 2026 (research brief in the chat that built this app).
  When updating facts, keep explanations short and stated positively, and update the footer date
  ("Built from public sources as of …") in `renderHome()`.
- Keep the footer line making clear this is an internal learning tool with no affiliation to Etihad Rail,
  and keep the certificate labelled as an internal learning certificate.

## No hearts

- There are deliberately no hearts or lives (it's a free internal tool). In a station, wrong answers come back
  at the end until they're right; stars come from first-try answers (0–1 missed = 3, 2–3 = 2, more = 1).

## Test out and jump ahead

- `startTest(from,to)` runs a short quiz drawn from stations `from..to`: one station = 6 questions with
  a pass mark of 5; several = 3 per station (2 when jumping 4+) with 2 misses allowed. Wrong answers
  aren't re-queued, and the test ends early once the pass mark is out of reach. Passing marks the stations done with `tested:true` and 1 star (2 with no mistakes);
  the full station is the only way to 3 stars.
- Entry points: "Test out" on a station's intro, "Know station N already?" on the result screen, and tapping
  any locked station on the map (`jumpSheet`), which tests every station between the current one and it.

## Sync (reused from Specula, scipio-95/markets-dashboard)

- `functions/api/sync.js` (called by `src/worker.js`) is a near-copy of Specula's: codes are three words and a number, stored in a KV
  namespace bound as **`SYNC`**, key by key, newest wins on the server.
- The client merges progress so nothing is lost when two devices both make progress:
  `tr_l_<lesson>` keeps the best result (done, max stars, max accuracy); `tr_xp_<device>` is owned by
  each device and totals are summed; `tr_streak` keeps the later day; `tr_name` is newest-wins.
  `tr_sound`, `tr_dev` and `tr_sync_*` stay on the device. Keep new synced keys within
  `/^[a-z0-9_]{1,24}$/` and add them to `isSyncKey()`.
- Phones can join by scanning the QR code (a `?join=CODE` link). The QR library is self-hosted
  in `public/vendor/qrcode.js`; Nunito is self-hosted in `public/fonts/` so the app works on networks
  that block CDNs.

## Before pushing

- Extract the main `<script>` and run `node --check`.
- `node tools/dev-server.mjs 8787` serves `public/` and runs the sync function against an in-memory KV,
  so two browser contexts can test linking end to end (`NOKV=1` simulates a missing binding).
- Check the home map and a lesson at phone width (390px) and laptop width (1366px).
