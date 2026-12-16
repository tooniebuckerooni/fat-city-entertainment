# Triv 101 overhaul plan (Dec 2026)

Goal from the owner: Triv 101 becomes a top-three Fat City feature before the
move from Lemon Squeezy to Polar. It is survey-style trivia, the sellable
answer to clients who ask for Family Feud. Anyone can ask a question, the crowd
answers, approved questions that reach 100 answers join the game by
themselves, and people can share their questions, answers and scores on a
leaderboard modelled on WordJab's.

## What was already there (tested end to end, Dec 15 2026)
- Asking (`/api/suggest`), approval in `/admin`, answering to 100, and the
  game loading `/api/game-bank` all worked.
- The gap: at 100 answers a question just stopped taking answers and sat
  there until someone pressed Confirm in `/admin`. Nothing was profanity
  checked, and nobody could ask a question from the public page.

## Phase 1: close the loop (built on this branch)
- [x] Auto-graduation at the quota (answer or vote path), manual confirm kept as override.
- [x] WordJab's profanity filter on questions, answers, comments and names.
- [x] "Ask the crowd" box on `/triv101/surveys.html`, duplicate questions merged.
- [x] Share your question (with live status: waiting, open, in the game) and share your answer.
- [x] Shared links to waiting or full questions say where they stand and show results.
- [x] `triv101-api/test/pipeline.test.mjs`: 20 checks, no installs.
- [ ] Owner: re-paste `triv101-api/src/index.js` into the Cloudflare dashboard (or do phase 3's auto-deploy first). The page changes need the new Worker.

## Phase 2: a game people come back to (the leaderboard)
Borrow what works in WordJab (`tooniebuckerooni/wordstrike`, `worker/wordjab-api.js`):
- A **Daily Triv 101**: one graduated question a day, guess the top 3 in a few
  tries, numbered by day so everyone plays the same one.
- Claim a name with no sign-up (a device token, password optional for a second
  device), 2 to 16 characters, same profanity filter.
- Boards: live streak, best streak, a **weekly board that resets** (fresh
  competition), lifetime wins and "perfect" games.
- Share card in WordJab's style: "Triv 101 Daily #12, 3 of 3, streak 5" with
  emoji squares, plus "I'm #3 of 41" rank sharing.
- "Asked by" credit: points or a badge when your question graduates.

## Phase 3: into the light
- Put Triv 101 in the top three on the homepage and Features page, with a
  "the Family Feud style game you can actually buy" line for hosts.
- One results page per graduated question (indexable, shareable).
- Rate limiting on asks and answers, and an admin alert when questions wait.
- Auto-deploy the Worker from Git like WordJab's `deploy-worker.yml` (needs the
  D1 `database_id` in `wrangler.toml` and a Cloudflare API token secret).
