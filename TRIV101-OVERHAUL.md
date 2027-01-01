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

## Full pass, 25 Dec 2026: what was found, ranked
Live data that day: 11 answers in total across 107 questions, no question past 3,
none in the game. All 104 open questions need about 10,400 answers, so visitors
must be pointed at a few questions, not spread over all of them.

1. [x] **Quick Five + fair counting** (branch `claude/affectionate-dijkstra-njc03l`).
   Same five questions for everyone (fullest first, third slot for a player's
   question), question first on phones, 3D board flips up the real answers, a
   finish card to share. One answer per player per question (`responses` table,
   created by the Worker itself), 40 per connection, wording variants merged, and
   a question needs 3 different answers to graduate.
2. [x] (live 26 Dec 2026) **Host game fixes**: double-tapping "Take points" also pays the next team;
   going past zero passes the turn silently; "Wrong" cannot be pressed until
   answer 1 is revealed; empty team names are accepted; a refresh loses the game.
   Add undo, on-screen rules and 44px buttons (the board numbers are 35px on a
   phone and cannot be reached by keyboard).
3. [ ] **Answer from the bar** (built 1 Jan 2027 on `claude/triv101-answer-from-the-bar`,
   waiting for the owner's yes): `host-room.html` puts a QR code and a 3D pint on the
   TV, `room.html` asks a guest the five, and the host then plays the room's own
   answers as a board and saves a picture to post. About five rooms of 40 fill five
   questions, counting on half the room answering. A room keeps its own list of
   questions, so a paid "your own guests' board" can reuse it. Merging to `main`
   deploys the Worker too.
4. [ ] **Daily Triv 101 + leaderboard** (phase 2). Needs graduated questions first.
5. [ ] **Moderation**: merge true synonyms ("cell phone" / "phone"), fix wording,
   undo a rejection, and an alert when a question is waiting.
6. [ ] **Seed bank clean-up**: typos, one exact duplicate, answers that read oddly.
