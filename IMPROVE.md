# IMPROVE.md: the improvement loop's memory

## The game
Duck Duck BOOM! is a daily cannon-launch duck show for team calls. Everyone who booked a meeting gets a seeded duck;
Ol' Thunderbill fires the whole flock at once (the salvo) and the farthest duck wins the Golden Loaf. The host presses
one big red button (Space); the audience watches on a screen share. **Outcomes are pure, fair luck by design**: no
player input changes a distance. So "skill" here is the host's: a calm host and a key-mashing one must get the same
results and both reach the crowning.

Core loop: title → roster (tick today's people) → reveal (cards, rerolls) → salvo (load, fuse, ~30 s flight with
Bill's commentary) → results (awards, highlights, podium) → DONE.

Since 2026-12-10 there is a second game on the same roster, reveal and results: the **Duck Race** (pick it on the
roster or the title). Every duck swims a seeded river at once, about a minute for a Classic; the fastest time wins.
The same promises hold: seeded, fair, no input changes a time. It keeps its own records (river records, never mixed
with cannon distances).

- **Play:** open `index.html` in Chrome or Edge (`?debug` for the debug panel, `?classic` for one-by-one mode,
  `?try=name` for a trial). The owner playtests on a phone (the Play link, https://sauterreed24.github.io/duck-duck-boom/,
  serves `main`), so every round also looks at the phone: touch only, small screen, upright and sideways.
- **Evaluate:** `node eval/run.js` (train seeds, ~2 min), `node eval/run.js --set holdout`, `node eval/run.js --quick`,
  `node eval/play.js` (scripted playthroughs incl. a touch-only phone host, ~5 min), `node eval/race.js` (the Duck
  Race's playthroughs, ~15 min), `node eval/phone.js`, `node eval/bests.js` (check 18, ~10 min a seed set). `node eval/polish.js` (check 19, ~5 min a seed set). `node eval/truth.js` (check 21, under a minute). `node eval/names.js` (check 24, 15 s). `node eval/finish.js` (check 22, under a minute a seed set). `node eval/lead.js` (check 23, under half a minute). `node eval/cheer.js` (check 26, about a minute; also part 9 of `eval/play.js`). `node eval/steady.js` (check 27, about a minute; also part of `play.js`). `DDB_GAME=path/to/copy.html` evaluates a candidate copy.
  `npm test` runs the two playthrough suites; `npm run scorecard` the scorecard (`npm ci` first on a new machine).
  In the browser console, `DDB.selfTest()` and `DDB.balance(10000)` are the game's own tests (the scorecard run runs
  the self test too).
- **Every pull request and every change to `main` is tested on GitHub** (`.github/workflows/test.yml`, since round 8):
  four jobs (playthroughs ~4 min, scorecard ~9 min, Duck Race ~18 min, the random host). A red run means a failed playthrough check, a
  page error or a failed self test. The scorecard's targets are not enforced there: they are judged here, per round.
- The evaluator injects `eval/bot.js`, which replaces `requestAnimationFrame` and steps the real game code at 60 Hz on
  a virtual clock (no wall-clock time), with `S.dbg.day` / `S.dbg.seed` seeding every race.

## Constraints (never break)
- Saved data: `localStorage` keys `ddb.v1.*` (roster, settings, history, current show, Waddle of Fame, rosettes; since
  round 10 `recentLines`, the lines a team heard in its last 20 shows, which only orders Bill's lines).
  Never call `localStorage.clear()`. Old best scores / pond records must stay comparable: **no change to the flight
  sim or distances** without a decision from the owner.
- Fairness: every random number seeded; launch order, looks, team, mashing, skipping, replay never change a distance.
- Controls: Space = big button; R, S, T, M, N, F, P as documented in the README. Esc stays the browser's. On a touch
  screen, Pause / Skip / Replay / Mute buttons stand in for the keys during a show (a desktop never shows them).
- Platform: one self-contained `index.html`, no dependencies, no network, works offline in Chrome/Edge, older-browser
  syntax (the self test checks this).
- Identity: Bill Featherstone's commentary roasts the duck, never the player; every line passes the content blocklist.

## Scorecard
Sessions 4 to 6 changed nothing the cannon draws on a desktop: checks 1–12 are identical to session 3's end on train
and held-out (re-measured at the start and end of session 6, with the Duck Race in the game).
Measured by `node eval/run.js` (80 twelve-duck salvo shows on train seeds; 12 thirty-duck and 12 five-duck shows;
6 rendered twelve-duck shows; 1,500 sim-only races for fairness; one rendered 40-duck show; text contrast from
rendered frames with all 8 team swatches). Held-out: `--set holdout` (60 shows, 2027 dates). All numbers below are
measured, train seeds (held-out in brackets where it was run).

| # | Check | Kind | Target | Session 1 start | Now (session 2 end) |
|---|---|---|---|---|---|
| 1 | Readability: Bill's lines about a duck that also say whose duck it is (player's name in the line or on the caption bar), n12 / n30 | experience | ≥ 0.90 | 0.01 / 0.01 | **1.00 / 1.00** (1.00) |
| 1b | Bill's lines about one duck that name nobody ("WRONG WAY! WRONG WAY!"): share with that player's name tag on his bar; wrong tags (on whole-flock race calls; for a player the line already names, also with a lowercase roster) | experience | ≥ 0.95; 0; 0 | 0/299 (0/214); 0; 0 | **299/299 (214/214)**; 0; 0 |
| 2 | Everyone's moment: share of ducks pointed at during the flight (call-out or Bill naming it). Fast pass counts call-outs issued; **"drawn" counts only call-outs that reached the screen** (the honest one) | experience | drawn mean ≥ 0.95, worst show ≥ 0.85 | issued 0.87, drawn 0.78 / worst 0.58 (drawn 0.87 / 0.75) | issued 1.00, **drawn 1.00 / 1.00** (0.96 / 0.83) |
| 3 | Tension: winner takes the lead for good at (fraction of flight, p50); lead changes; close finishes (< 10% margin); winning margin p50 | measurement only (balance is a decision for the owner) | no worse | 0.59; 3.3; 0.30; 523 ft | unchanged |
| 4 | Pacing: flight length p10 / p50 / p90, 12 ducks; reveal → fire with a prompt host | experience | p90 ≤ 38 s | 23.6 / 31.2 / 37.2 s; 15 s | unchanged |
| 5 | Commentary: longest silence p90; repeated lines; captions cut off | experience | ≤ 6 s; 0; 0 | 5.5 s; 0; 0 | unchanged |
| 6 | Fairness: win share by roster slot (chi² p), max share | fairness | p > 0.01, ≤ 1.3× | p 0.75, 1.1× | unchanged |
| 7 | Frame time: mean draw ms per frame, 40-duck flight (headless software rendering; compare same machine, one process at a time) | responsiveness | no worse than +5% | 16.6 / 17.0 ms | 16.8 / 17.3 ms (noise ≈ ±3%). Round 11: start 16.4–20.6, end 16.7–19.2 ms, alternating, one at a time (this container is noisier). Session 4's machine is slower: 24.8 ms at start and end. Session 5: 25.8 (start) / 26.1, 25.8 (end, train); quick old 29.5 vs new 26.0 ms, same machine, one at a time: noise |
| 12 | First look: a first-time visitor (empty browser) reaches the cannon firing; presses and characters typed before it | onboarding | possible without typing | needs names typed (≥ 2 names) | **5 presses, 0 typed** (sample ducks) |
| 13 | Phone host (emulated iPhone 13, touch only): show controls a touch host can reach (pause, mute, skip, replay); share of an upright phone's screen the show covers; sound starts on the first tap | experience / platform | 4/4; hint or ≥ 0.9 with the trial; yes on a real phone | 0/4; 33%, no hint; unverifiable here | **4/4**; 33% + "turn sideways" hint (trial `sideways`: **96%**); fix built, **needs the owner's phone** |
| 13b | Phone tap targets (`eval/phone.js`): controls ≥ 24 px (WCAG 2.2 minimum) on a sideways iPhone 13: roster (12 names, Bonus Ammo on), settings, title, reveal, show, results; the roster header stays in view when scrolled | accessibility / platform | ≥ 0.95; yes | 24/122 (0.20), median 10 px; n/a | **139/139 (1.00)**, median 27 px; **yes**. Round 20: 167/179 (0.93), the ducks of the cannon show being buttons now: a duck 27 px, its name tag 25 px; the twelve under 24 px are its board rows, 21 px as on the river (13d), which do the same as the duck |
| 13c | Phone setup (`eval/phone.js`): volume slider thumbs under a finger on a sideways iPhone (red inside of the thumb, px); an empty roster shows where to type names without scrolling (iPhone sideways and upright, Pixel 7, iPad) | onboarding / platform | ≥ 24 px; 4/4 | 4 px; 0/4 | **24 px (27 after the review's bigger thumb, see Log); 4/4** |
| 14 | Duck Race, whose duck is whose (`eval/run.js`, from the name tags actually drawn; 4 twelve-duck and 2 thirty-duck races): the typical duck's share of its time in the picture with its name up; the longest stretch any duck goes without it; tags gone in under a second, per race | experience | n12 ≥ 0.5, ≤ 20 s, ≤ 3; nobody never named | n12 0.19, 63 s, 10.5; n30 0.11, 54 s, 25.5 (held-out: n12 0.27, 53 s, 10.3; n30 0.12, 61 s, 38.5, one duck never named) | **n12 0.71, 8.2 s, 0.25; n30 0.37, 13 s, 7** (held-out: n12 0.72, 11 s, 0.75; n30 0.41, 11 s, 8.5; nobody never named). The price, a duck under another duck's tag: n12 0.05 → 0.09 of the time, n30 0.11 (ten ducks, all tagged: 0.12 to 0.17) |
| 15 | Duck Race, Bill and the call-outs (`eval/run.js`, the row-14 races): lines said twice in a race; his longest silence, gun to result; captions cut off; lines about a duck that do not say whose; river events with no call-out drawn at that duck while it swam; least room round IN FRONT on the river map | experience | 0; ≤ 8 s; 0; 0; no worse; ≥ 8 px | first asked in round 9: 0; 6.8 s; 0; 0/97; 5/381; −38 px with long names | 0; 6.8 s; 0; 0/97; 5/381; **97 px** (26 px with six very long names) |
| 16 | Freshness, a daily show (`eval/run.js`, round 10; corrected after the review to real shows kept in the history, and to a page of its own): one team's weekday shows, two fortnights per game in different seasons (one fortnight of 8 days, cannon, with `--quick`); for each show from the fifth, the share of Bill's lines that reached his bar which the team heard in the four shows before (median over shows, worst show alongside); lines per show. Noise (round 11): about ±0.03 on the median and ±0.15 lines, from the clock a show starts at | experience / replayability | median ≤ 0.15 (both games); lines per show no fewer | cannon 0.38, worst 0.53 (held-out 0.37, worst 0.71); river 0.42, worst 0.58 (0.39, worst 0.67); 20.5 / 32.6 lines (20.9 / 32.15) | cannon 0.00, worst 0.11 (0.05, worst 0.14); **river 0.00, worst 0.06 (0.03, worst 0.09)** (round 11; round 10 0.09); 20.5 / 32.6 lines (20.9 / 32.2) |
| 17 | Names on a phone (`eval/phone.js`, round 11; round 12 added the reveal and the crowning, and a name cut mid-text or after a rank counts): one frame mid-show, 12 ducks, sideways iPhone 13: players whose name reaches the screen readable somewhere (10 CSS px or more through every transform, whole or cut to no fewer than 6 letters); the reveal with every card turned over; the crowning (two moments 4 s apart, for a list that pages); ducks named readably alongside | readability / platform | 12/12 | cannon 0/12, river 0/12 (best showing 8.5 px; long names 6.3 px); reveal 0/12, crowning 1/12 (round 12) | unchanged by default; **trial `bigtext` 12/12 everywhere** (mid-show both games since round 11; reveal and crowning since round 12; smallest 10.1 px with long names); ducks ≤ 3/12 either way. Since round 12's review a cut name counts only if no other player's name starts the same: two players named "Christopher Johnson" and "Christopher Johnston" read 10/12 everywhere, trial on or off. Round 14: such names are cut before their last word ("Chri… Johnston"), which check 17 now reads (a start and last word no other name shares): trial on, cannon, crowning and river **10/12 → 12/12** (the reveal stays 10/12: its cards shrink long names to 7.9 px rather than cut them); trial off, the two names read as their own (7 and 6.3 px) where they were stubs |
| 13d | Phone river (`eval/phone.js`): what a finger follows a duck with, twelve ducks mid-race on a sideways iPhone | platform | measurement | n/a | the duck 27 px, its board row 21 px, its name tag 12 px |
| 18 | Personal bests in the Duck Race (`eval/bests.js`, round 12): a returning team's 20 daily races (check 16's fortnights); of the players who really beat their own best time (worked out from the saved history by the check, not by the game), the share told whose (a PERSONAL BEST call-out drawn on the duck, or Bill naming the player); false claims; Bill's lines a race | progression / readability | ≥ 0.9; 0; no line lost | 0/60 (held-out 0/50); 0; 35.20 | **60/60 (50/50)**; 0; 35.65 (35.10), no other pool lost a line |
| 19 | Polish at the big moments (`eval/polish.js`, round 13): confetti pieces over the winner's name in its first second (cannon card; the river's caption, as wide as it can be drawn; 8 twelve-duck shows each); over the scorecard's shows, every run of ducks on one whole foot: ducks with tenths that tell nobody apart, with tenths that tell ducks apart, differences hidden, runs shown half one way and half the other | readability | 0 over the name; 0 useless tenths, 0 mixed runs, useful and hidden unchanged | cannon 2.6 a frame (0.17 of frames with 3+, up to 60), river 2.8 (0.23); useless tenths 149, useful 87, hidden 0, mixed 0 (held-out 2.0, 3.0; 85, 70, 0, 0) | **cannon 0.1, river 0.0** (held-out 0.0, 0.0); **useless tenths 0** (0), useful 87 (70), hidden 0, mixed 0. Round 14 added the crowning (confetti drawn over the winner's name and its line in the first 3 s, and over the list of everyone else during the 6 s of rain; pieces drawn under the words do not count): cannon name 8.4 → **0.0** a frame, river 7.9 → **0.0** (held-out 8.1, 9.1 → 0.0, 0.0); list 3.6, 3.5 → **0.0** (3.4, 4.0 → 0.0). Round 15 added the show's panels, with a roster of first and last names (confetti drawn over the top-left card and the leaderboard in the 2 s after the result, pieces under the words not counting; finished name tags cut): card cannon 11.30 → **0.00** a frame, river 11.35 → **0.00** (held-out 10.73, 11.19 → 0.00, 0.00), leaderboard 0 both; tags cut cannon 81/93 → **1/93**, river 21/24 → **2/24** (held-out 77/95 → 1/95, 20/24 → 1/24); and, from the review, the one-by-one celebration's confetti inside its result card: 0.60 (round 14's game, over the words; this round before the fix, hidden) → **0.00** (held-out 0.00), 32.6 pieces a frame in view both ways |
| 20 | Everyone on the panorama (`eval/panorama.js`, round 14): on the cannon show's panorama (the picture for the team chat), players whose "rank. name" label is drawn readably (whole, or cut to 6+ letters no other name starts with), not under another label; overlapping labels. 24 twelve-duck and 8 forty-duck shows of the scorecard's seeds | readability | measurement (a trial) | 12 ducks 144/288 (0.50), 40 ducks 48/320 (0.15), 0 overlaps (held-out the same) | unchanged by default; **trial `everyname` 281/288 (0.98; least in one show 0.75), 186/320 (0.58)**, 0 overlaps (held-out 279/288, 197/320, 0) |
| 21 | One story (`eval/truth.js`, round 16; under a minute a seed set): UFO close-ups that are still in on the duck half a second after it drops back out; ducks carried 20 ft or more while hidden (UFO, wormhole) whose new distance was on screen before they came back; lead lines on Bill's bar once that duck is no longer in front, seconds in all | readability / drama | all with room; 0; 0 | 0/23; 112/112; 1.9 s (held-out 0/10; 66/66; one said too late) | **22/23; 0/112; 0.0 s** (10/10; 0/66; none); Bill's lines a show 13.07 both (12.80 → 12.78) |
| 22 | The last act (`eval/finish.js`, round 17): over the 3 s after the river's winner crosses, share of the time all of it is clear of the leaderboard / it wears its player's name, by field size (2, 4, 8, 12, 30 ducks); Bill's longest silence in a two-duck cannon flight (median / p90 / worst) | experience | whole and named ≥ 0.9; silence p90 ≤ 3 s | train 0.30, 0.22, 0.20, 0.17, 0.15 / 0.36, 0.28, 0.26, 0.21, 0.17; 0.8 / 4.2 / 7.7 s (held-out 0.11 to 0.26 / 0.16 to 0.31; 0.5 / 4.0 / 9.2 s) | 1.00 / 1.00 at every size on both seed sets; 0.5 / 2.1 / 4.6 s (held-out 0.5 / 2.1 / 6.7 s) |
| 23 | The leader (`eval/lead.js`, round 18): cannon flights in which the lead (crown, header, LEADS!, Bill) went to a duck behind where the old leader was last seen, because that one was out of sight for a moment; seconds it stood | readability | 0; ≤ 0.5 s | train 16 in 80 shows, 17.2 s (held-out 9 in 60, 13.4 s) | 0; 0.0 s (0; 0.1 s) |
| 24 | Your own name (`eval/names.js`, round 19; about 15 s a seed set): first and last names of up to 17 letters drawn cut short ("▲ Alan Turi… · 504 ft up"), 5 shows each of salvo 12, salvo 24 and river 12, every 24th frame; roster boxes a name does not fit; messages (T, M, N, R in flight) lying over the live chips under the counter | readability | 0; 0 of 40; 0 of 40 | train 1,102; 6; 40 (held-out 1,213; 6; 40) | **0; 0; 0** (0; 0; 0) |
| 25 | Header and board agree (round 19, the `eval/play.js` guard): seconds a cannon show the "IN FRONT" header, counter and crown name another duck than the one clear in front by more than 40 ft, 12 / 40 ducks; lead changes a show | readability | ≤ 0.2 s; no more flips | train 0.39 / 0.97 s; 3.3 / 5.2 (held-out 0.47 / 1.19; 2.8 / 5.3) | 0.03 / 0.10 s; 3.3 / 5.2 (0.06 / 0.17; 2.8 / 5.6) |
| 26 | Something to do in flight (`eval/cheer.js`, round 20; about a minute): what the big button does while the ducks are out (~30 s of a cannon show, ~60 s of a river); presses that change a distance or a time (6 shows, 3 modes); cheers whose call-out is up for a third of a second, one press every 0.4 s; call-outs that jump more than 45 px from one frame to the next; a host still hammering Space as the last duck lands: how long the winner's card stays | experience / robustness | something; 0; ≥ 0.9; 0; 1.4–2.5 s | nothing (greyed out); 0; –; –; – | cheers; 0; 104 of 112 (105 in the wide font); 0; 1.6 s |
| 27 | Names that hold still (`eval/steady.js`, round 21; about a minute; two 12-duck cannon shows, an 8-duck river, a 30-duck cannon show, every frame drawn): name tags that jump more than 25 px beside their duck from one frame to the next; call-outs that jump; names up for under half a second; tags lying on each other (pairs a frame) or under the header | readability / polish | 0; ≤ 2; ≤ 1 in 2 s; ≤ 0.35 and ≤ 0.2% | 230 / 224 / 109 / 6; 36 / 9 / 0 / 18; 14 / 12 / 3 / 33; 0.07 or less, 0 | **0 / 0 / 0 / 0; 0 / 0 / 0 / 1; 3 / 3 / 0 / 2; 0.08 / 0.19 / 0.11 / 0.00**, header none |
| 8 | Robustness: page errors; `eval/play.js` (25 checks since session 5, 27 since round 10, 30 since round 18, 33 since round 19, 44 since round 20, 48 since round 21); `eval/race.js` (47 checks since session 6, 53 since round 9); `eval/fuzz.js` (the random host, round 9); `DDB.selfTest()` (57 checks, run by `eval/run.js` since session 6); one-by-one shows reach the crowning; the same suites on GitHub for every pull request | robustness | 0; all; all; pass; all; green | 0; 16/16; n/a; pass; 2/2; no automatic run | 0; **27/27**; 53/53; pass (58 checks since round 11, 60 since round 12, 62 since round 14); 2/2; green (four jobs); random host: see round 9 |
| 9 | Contrast: worst text-on-team-colour pair drawn in a flight (WCAG ratio) | accessibility | ≥ 3.0 | 2.25 (white on orange) | **4.36** |
| 10 | Events told: distance-changing events whose duck got a call-out drawn while it was in the picture, a big impact caption naming it, or a Bill line naming it, within ~2 s (6 rendered shows) | readability (guard) | no worse | 0.982 (0.966) | 0.982 (0.966) |
| 11 | Results readability: highlight rows (and the copied results' highlight) that say whose duck each mentioned duck is; rows cut off (2-line limit) | experience | ≥ 0.95; 0 cut | 0.00, 0.00; 0 cut | **1.00, 1.00** (1.00); 0 cut (also with 40-character names). Award cards naming another duck that say whose: 0/15 → **15/15** (16/16), 0 cut |

"Drawn" counts (checks 2 and 10) count a call-out only while its duck is in the picture that frame (corrected this
session; see Log). Noise: two train runs are identical (timings aside). Between seed sets (train vs holdout): ≈ 0.03 on "everyone",
≈ 0.10 on close finishes, ≈ 3 s on flight p90. Frame time: ≈ ±3% run to run when run alone; under parallel runs it
reads up to 10% high, so only compare frame times measured one process at a time.

Not measurable by bots (checks for a human): how the show looks and sounds, whether commentary is funny, whether a
change feels better on a real screen share, **whether sound plays on a real phone**, **whether "sound even on silent"
beats an iPhone's silent switch** (Chromium has no Audio Session API: a stand-in checks the wiring only) (headless Chromium here doesn't
enforce the phone autoplay rule, so the session 4 fix could not be shown failing or passing), and real touch feel.

## Backlog
1. Real-device checks pending (playtest card): sound on the first tap, sound on silent with the new setting, slider
   thumbs, the on-screen keyboard over the roster.
2. Touch host: no turbo mid-show; the team-name headers and count chips on the phone roster stay small (not taps).
3. Typing on a phone (the on-screen keyboard over the roster) was never tested; only a real phone can.
4. The sample banner pushes the roster down; the right column scrolls (its Tick all / Untick all row is below the fold
   on an empty roster, where it does nothing). Fine today; revisit if the banner grows.
5. A player whose name is a word in a line ("Bill", "Folks") still stops that line's name tag (review, round 6).
   Round 9's random host played that roster in both games: nothing broken on screen; the missing tag stands.
6. Tension (check 3) cannot move without touching the flight sim; see Decisions.
7. An empty phone roster shows the name boxes first, but keyboard focus order still goes teams first (only matters with
   a keyboard on a tablet).
8. Duck Race on a phone: measured in round 9 (check 13d). The duck (27 px) is the finger-sized way to follow it; its
   board row is 21 px and its name tag 12 px, both under the 24 px minimum. Enlarging the row's hit area is the fix.
9. Duck Race, thirty to forty ducks: the three-names-per-call-out cap (round 9) cut blinking tags (forty ducks:
   9 to 15 a race down to 2 to 7) at a price: 0.14 to 0.27 of call-out time at forty ducks (0.17 at thirty) is drawn
   over a duck with no name tag (0.06 before). A cap of five gave the blinking back (18 in one race). A better answer
   would hold a called duck's name for the call-out's whole life instead of capping.
10. Duck Race talk: 5 of 381 river events get no call-out drawn at their duck (the per-frame call-out limit in big
    fields). A one-by-one show reloaded after its last duck goes straight to the results (the other two modes return
    to the launch screen). (The damaged duck colour on resume: fixed in round 11.)
11. GitHub's run does not enforce the scorecard's targets (they need many seeds and a quiet machine). A cheap
    version: fail when check 14 or checks 1, 2 and 5 miss their targets on the quick seed set.
12. One check leans on the wall clock and could fail on a slow machine without a bug: the Duck Race draw-cost ratio (forty ducks under 2.5 times twelve, measured 1.5).
    It has not failed, here or on GitHub. (`eval/play.js`'s fixed wait became a bounded settle-wait in round 9.)

15. Memory details (round 10 review, accepted): it is kept per pool, so the two feather lines both games share count
    separately; an abandoned reveal ("Edit names") takes one of the 20 places.
13. River freshness: done in round 11 (30 surf lines). What repeats now is rare: a kaboom or a dive every few weeks.
14. Text size on a phone: trial `bigtext` covers the show (round 11), the reveal and the crowning (round 12). Not yet
    measured: the awards cards, the Waddle of Fame on a phone; and 13 to 40 ducks, where the board's rows are one
    line at 18 to 28 px whether the trial is on or not.
17. Other damaged duck fields: done in round 12 (28 of 450 damaged-save cases crashed, now 0; the review's whole-duck
    and null-player cases, 6 of 12, now 0).
19. Names that start the same: done in round 14 (cut before the last word, "Chri… Johnston"). Left: the reveal's
    cards shrink such names to 7.9 px on a phone (trial bigtext) instead of cutting them; two names that also end
    the same ("Chris Smith", "Christopher Smith") can still both read "Chri… Smith" in a narrow space.
21. Exact ties (round 13's review): a tie for first goes to whoever is listed first, and the board shows them one
    above the other with different ranks; a cannon card not in the lead gives the raw gap ("0.1 ft short") while
    the board shows both at "832 ft". A shared rank or a "tie" label would be a scoring look: owner's call.
20. Check 17 counts a text drawn under another (a box drawn later over it) as read: round 12's review found third
    place's line under the ALSO SWAM box that way. A check of what is covered would need the draw order.
18. Trial `bigtext` leaves one-by-one mode's board and the awards cards small; the ducks' own names stay unreadable
    on a phone with or without it.
22. Round 15's review: fireworks, text pops and stars are still drawn over the show's cards and board (only
    confetti goes under them); a firework can cross a card's words for a moment. With 36 ducks and trial bigtext,
    the wider finished tags leave slightly fewer landed cannon ducks tagged (0.096 → 0.088 of those in view; cut
    names 48% → 6%). Check 19's part a still counts confetti over the cannon card's name whatever the drawing order,
    and part d counts each name once, so a game that dropped long tags instead of cutting them would read well.
16. Check 16 noise (round 11): the clock a show starts at shifts Bill's timing (float rounding), so the same game reads
    0.06 to 0.09 on the river. Re-basing the bot's clock at every show would remove it; it would also change every
    timing-based number once.

## Alternatives
- **A′, player's name written into Bill's line** ("Whiteboard (Cyrus) bounced right back!"): scored the same as the
  chip (1.00, no caption cut off). Lost on judgment: it rewrites authored lines (and the optional spoken voice reads
  the brackets). Revisit if the chip turns out hard to notice on a real screen share.
- **Storage-free line rotation** (round 10, not built): each pool in a fixed order, each show starting at the day
  number. No new saved key, but worse than random for pools said several times a show, and two shows on one day
  would hear the same lines. Revisit only if a saved key ever becomes a problem.
- **Fewer surf calls** (round 11): A, one surfer called per 8 s of race; B, no river event kind twice within 10 s.
  Both took the river's repeats to 0.00, but Bill said 0.5 and 1.1 lines fewer a show. Revisit if Bill's airtime is
  ever wanted for something else (they free it).
- **B, Bill's roll call for quiet ducks:** a fine idea if Bill ever has spare airtime (he doesn't today).

## Strategy
| Kind of change | Tried | Kept | Notes |
|---|---|---|---|
| Readability (who is who on screen) | 8 (A, A′, B3′, H1, C1, U1; T1 the Duck Race's tags, with their cost measured after the review; round 14: two names that start the same cut apart) | 7 | Cheap, large measured gains; found by reading screenshots of every screen. Session 2's gain was smaller (one screen left) |
| Onboarding (first-time host) | 3 (round 10: T1 "tap" on a touch screen) | 3 | Found by playing from an empty browser; session 3's sample show was the bolder one |
| Measurement fixes | 11 (round 10: check 16 played practice shows; round 11: check 17 counted texts; round 12: check 17 missed a name cut mid-text, and passed two players cut to the same stub; round 13: check 19 judged ties duck by duck and boxed only half the caption; round 14: check 17 could not read a name cut before its last word) | 12 | Found by screenshotting a "miss" before treating it as a game problem; round 10's by the independent review |
| Accessibility (contrast) | 1 | 1 | Found by measuring every text-on-colour pair drawn |
| Commentary routing (Bill) | 1 | 0 | Bill's channel is saturated; route new information visually instead |
| Platform: phone (the owner's playtest device) | 11 (sound, touch controls, upright hint, sideways trial; phone roster, Pause on every screen; empty roster, slider thumbs, sound on silent; round 11: bigtext trial; round 12: bigtext on the reveal and the crowning) | 8 + 2 trials | Found by playing on an emulated phone, touch only. Measuring tap targets first (round 5) turned "the roster is small" into a number with a target. Each phone round's review still found defects (6, 6, 5 in session 5, none blocking): reviews pay. Gains are getting smaller and more of them need the owner's phone |
| Robustness (damaged saved data) | 3 (round 11: a bad duck colour froze a resumed show; round 12: every other field, and the review's whole-duck cases) | 3 | Found in the backlog (a fuzz finding from round 9); a field-by-field probe found the rest |
| Engineering (the tests run by themselves) | 1 (round 8: `npm test`, GitHub Actions, the scorecard run fails on breakage) | 1 | Found by asking what stood between a commit and the live Play link: nothing did |
| Content and freshness (a daily audience) | 4 (round 10: F1 memory, F2 new lines, the review's 9 champion lines; round 11: 15 surf lines, beating two routing versions) + 1 trial (`previously`) | 4 | Found by asking what a returning team hears, measured over two weeks of shows: the biggest single gain in several rounds, from an area never looked at. The review found three paths my hooks missed (podium quip, sample show, practice week) |
| Goals and progression (a returning player's own story) | 1 (round 12: river personal bests, D2 over D1) | 1 | Found by playing as a returning player and comparing the two games: the cannon had it, the river never did. A feature one game has and the other lacks is a cheap place to look |
| Polish at the big moments (what the audience reads as the winner appears) | 6 (round 13: confetti off the winner's name, honest ties; round 14: the crowning's words over its confetti, every name on the panorama; round 15: the show's words over its confetti, finished tags with whole names) | 5 + 1 trial | Found by screenshotting each phase of a show on desktop and phone and asking what is in the way at the moment people look. Each needed the review's second pass (the river caption's full width, a run of three ties): measure the widest case, not the typical one. Round 14: where every part of the screen has words, change what is drawn on top, not where the confetti goes; a fix that changes how a screen looks (the panorama's tall poles) is a trial. Round 15: test with a roster of real first and last names, not the short sample names: both of its finds were hidden by short names |
| Drama (when the audience learns something) | 3 (round 16: the UFO close-up sees the duck come back, the board keeps the secret, lead lines leave when untrue) | 3 | Found by watching a close-up frame by frame: each part was right alone, but the board, the header and the camera told the ending at different times |
| Something for the host to do (audience energy, no effect on results) | 2 (round 20: CHEER! on the big button in flight; following a duck in the cannon game, as on the river) | 2 | Found by asking what the one control does in each phase: for the longest one, nothing. The first version looked right in still frames and jumped about in motion: the review counted frame-to-frame moves |
| Measure motion, not stills (what moves between two frames) | 2 (round 20: the cheer call-outs; round 21: name tags and event call-outs) | 2 | Every still frame looked right for 20 rounds while the names hopped 20 times a second. The first fixes traded hops for covered names: count both |
| Tuning / mechanics / balance | 0 | 0 | Balance changes would make old pond records incomparable: owner decision |

## Playbook (confirmed in session 2 unless marked provisional)
- Never edit `index.html` while an evaluator run is going: each run reads it at start. Build candidates in copies and
  evaluate with `DDB_GAME=`.
- Headless Chromium batches canvas work: single-frame draw times are meaningless (3 ms or 140 ms); use the mean.
- The title only offers RESUME for *today's* show: playthroughs fix the browser clock (`openGame({ date })`), or the
  resume check passes vacuously by starting a fresh race with the same seed.
- A metric counted from game state (call-outs issued) can be gamed by things that never reach the screen: keep a
  rendered twin of every experience check ("drawn"). A list the game keeps of what it drew is still game state: hook
  the drawing call and compare (round 8's review: tags placed and never painted passed the first tag checks).
- Before routing anything new through Bill, count his blocked lines: he is already saturated during a salvo.
- Screenshot every new on-screen element at the busiest moment it can appear (a pile-up near the end of a flight).
- Every new hint or control gets both a keyboard and a pointer playthrough check. (confirmed: the session 3 review
  found no keyboard/pointer gap)
- A change that routes something to more places (a tag to more lines) gets a check for the places it must not reach,
  run on the old version too: a check that reads the same everywhere measures nothing. (provisional)
- An evaluator check must measure the outcome itself, not re-run the game's rule (session 3: the copied fit rule
  inherited its bug). (provisional)
- Edge-case tests generate hundreds of cases from the game's own generators (names, margins), not a handful.
  (provisional)
- Before treating a measured miss as a game problem, screenshot the moment: in session 2 the "untold" trip to space
  was told by a big caption the check didn't count. (provisional)
- Before writing up a feature idea, search the code and README for it: in session 5, two of five ideas already
  existed (Bill's pick, the monthly table). (provisional)
- A setting that changes how the device treats the page (audio session, fullscreen, wake lock) gets a check for each
  state it lives through: muted, hidden, paused, a device without the API. (provisional)
- Play on an emulated phone (touch only, upright and sideways) every session: the owner playtests there. (confirmed
  in round 5: it found the roster's 10 px targets)
- A touch control must keep its slot and guard double taps on the wall clock (the show clock stands still while
  paused). (provisional)
- A measurement only covers what it switches on: turn optional controls on (Bonus Ammo, Undo, warnings) before
  counting. (provisional)
- Each session's evaluator run is slower or faster per machine: re-baseline frame time at the start of every session
  (session 4: 24.8 ms vs 17.3 ms last session, same code). (provisional)
- A new game mode starts with none of the scorecard: run the old checks' questions on it (who is named, who is
  silent, what blinks) before assuming they carry over. (provisional: round 8 found the Duck Race labelled the
  typical duck a fifth of the time, where the cannon labels everyone)
- When more things want a place on screen than fit, the newest goes first and stays a minimum time; the older ones
  go around it. Placing the oldest or the most important first makes everything blink. (provisional: round 8, tags
  gone in under a second 10.5 → 0.25 a race)
- Anything added to the screen covers something: measure what it covers next to what it gains, and compare with a
  case the game already accepts (round 8: turn tags over other ducks 0.05 → 0.09, ten ducks all tagged 0.12 to 0.17).
  (provisional)
- Bookkeeping a new rule keeps (a box to steer round, a timer) is switched on only where the rule runs, and the old
  case is compared with main frame by frame, not by its summary numbers. (provisional: round 8, ten-duck races)
- Time a suite alone before planning around it, and give a background run of several suites the longest limit: the
  Duck Race suite is ~15 min alone and over 30 with two other browsers running. (provisional)
- A daily game's freshness lives between shows, not in one: measure it over a week of shows by the same team (check
  16). Single-show checks said "0 repeats" for nine rounds while a team heard 35% of Bill again every week.
  (provisional)
- To bias a seeded random choice, sort the existing shuffle rather than draw again: with nothing to bias, the game stays
  identical to main and every old check stays comparable. (provisional)
- A bot run must last as long as what it measures: the podium's last lines come 5 to 8 s after the crowning, and the
  bot left at 5 s. (provisional)
- A check of a returning team must give it what a returning team has: real shows kept in the history, a last show,
  records (round 10: a practice week never heard the champion lines). (provisional)
- A check about what Bill says asks for a line from a pool (the bot records each line's pool), never for words in
  it: new lines broke a word list in round 10. (provisional)
- Run a new check alone and inside the full scorecard before trusting it: the two must agree (round 10: they did not
  until check 16 got a page of its own). (provisional)
- Before hooking "what reached the screen", list every place the lines are drawn (Bill's bar, bubbles, podium quips)
  and every way a show starts (real, practice, sample, resumed). (provisional)
- A check of what a person needs counts people, not drawn texts: a text count is gamed by cutting or deleting
  labels (round 11). And a new check gets a copy that games it, not only one that breaks it. (provisional)
- "Identical when off" is a pixel diff at the stage's full size (1920×1080): at 1280×720 or on a phone a 1 px move
  rounds away (round 11). (provisional)
- Two numbers from the same game can differ by the clock a show starts at: check 16 moves ±0.03 that way. Compare
  versions with the same procedure, and treat smaller differences as noise. (provisional)
- A new line in a sequence pushes the ones after it: count what still reaches the screen with a prompt host, on and
  off (round 10: an extra opener cost the Pond Forecast). (provisional)
- A probe's reference must normalise the data the same way the data is recorded: the bot prefixes Bill's pools with
  "b:", and a probe that forgot read "told 0" (round 12). Time a probe on one case before running it on 75.
  (provisional)
- Compare the two games for features one has and the other lacks: the cannon had told personal bests for months
  while the river kept every time and never compared them (round 12). (provisional)
- A wall-clock check (draw cost, frame time) that fails during a parallel run is re-run alone, main and candidate
  alternating, before it is called a regression (round 12: 2.75 under load, 1.6 alone). (provisional)
- A check that measures what is in the way of a text must use the text's widest possible box, and a rule about
  neighbours must be judged over the whole run of them (round 13: both missed by the first version of check 19, both
  found by the review). (provisional)
- "What is in the way" includes drawing order: a piece drawn under a word does not hide it. A check of it reads the
  frame's call order; a fix can move the words above, not the confetti away (round 14). (provisional)
- A probe that drives the game by setting its state (RS.back, S.race) can show a screen no player reaches: round 14's
  tour showed a cannon show's awards after a river race, from a flag the probe left set. Before calling it a bug,
  find a path a player can take to it. (provisional)
- After a race the last race's state (the river's winner, the cannon's phase) stays set until the next show reaches
  the launch screen: a probe that waits for "the winner is in" must also check it is on the launch screen, or it
  measures the previous race (round 15: seven of eight shows read nothing). (provisional)
- Tour and measure with a roster of real first and last names: the bot's short sample names fit everywhere and hid
  both of round 15's finds (cut finished tags, a card under the confetti only noticed once read). (provisional)
- A new invariant test, or playthrough check, must fail on a deliberately broken copy: session 2's first highlight
  test and session 3's "nothing is kept" check both passed broken copies. (confirmed)

## Log

### Sessions 1–3 (2026-11-25/26): summary
Built `eval/` (fixed three evaluator bugs before trusting it). Kept: **A** name chip on Bill's bar (readability
0.01 → 1.00), **D** contrast-picked ink (2.25 → 4.36), **B3′** landing call-out for quiet ducks (drawn "everyone"
0.78 → 1.00), **H1** highlights say whose duck (0 → 1.00, also in the copied results), **O** empty-roster hint,
**C1** Closest Call says whose duck (0/15 → 15/15, 0 cut), **C2** sample ducks for a first look (a first-time visitor
reaches the cannon in 5 presses, 0 typed). Rejected: **B** Bill's roll call (0.87 → 0.88; Bill is saturated). A′
(name in Bill's line) tied A, lost on judgment. Independent reviews each round found real defects (off-screen
call-outs, long names cutting cards, sample rerolls leaking into real days, checks that could never fail); all fixed,
each now a check proven on a broken copy. Gains shrank over the three rounds (readability done everywhere) and
session 3 said: change area.

### Sessions 4–5, rounds 4–7 (2026-11-27 to 12-05): summary
The phone (the owner's playtest device) and Bill's nameless lines. Kept: **P1** sound unlocks on a touch's end (unverified
here: needs a real phone), **P2** touch host buttons (Pause / Skip / Replay / Mute: 0/4 → 4/4), **P3** the "turn
sideways" note, trial **`sideways`** (33% → 96% of an upright phone), **R1** phone roster and settings (tap targets
24/122 → 139/139), **R2** Pause on the reveal and results, **U1** a name tag for Bill's nameless one-duck lines (0/299 →
299/299), **V1** an empty touch roster opens on the name boxes (0/4 → 4/4), **V2** finger-sized slider thumbs (4 → 27 px),
**V3** "sound even on silent" (stand-in API only). Every round's independent review found real defects (buttons that
moved under a double tap, a double-tap guard on the show clock, which stands still while paused, a header that scrolled
away, Bonus Ammo pickers never measured, tags on whole-flock calls, case-sensitive name matching, a page left sounding
in the background); all fixed, each with a check proven on a broken copy. Their lessons are in the Playbook. Rounds 6
and 7 brought small gains; round 8 changed area.

### Session 6, round 8 (2026-12-12): the phone round rescued, tests that run by themselves, every duck findable on the river
The owner asked for a senior engineer's pass, picked all three things found, and asked for the result merged to main.
No playtest notes yet. Baseline on main reproduced session 4's end exactly on train and held-out (play 24/24, race
41/41, phone 143/143). What was found, before any idea of a fix:
- **Round 7 was never merged.** Its pull request (33) sat finished and reviewed while the Duck Race landed on main,
  eleven commits straight to the live branch, and the two no longer merged.
- **Nothing ran the tests.** Four suites, no `package.json`, no automatic run; `DDB.selfTest()` was in no suite.
- **The Duck Race had never been asked the scorecard's questions.** Asked the first one (whose duck is whose): above
  ten ducks only the leader, the top three and ducks with a call-out wore a name. Measured from the tags drawn: in a
  twelve-duck race the typical duck was labelled 0.19 of its time in the picture and one went 63 s (a whole race)
  without a label; thirty ducks 0.11. The cannon labels every duck.

Done, in order:
- **M1 the phone round merged onto main.** One conflict, `defaultSettings()` (main added `game`, `raceLen`; round 7
  added `silentOk`): all three kept. Play 25/25, race 41/41, round 7's phone checks (thumbs 27 px, name box 4/4) and
  checks 1–12 unchanged. The two had never run together, so: a 14-duck Duck Race on an emulated iPhone, touch only,
  "sound even on silent" on (the stand-in API): Pause by touch holds the sound, a hidden page holds it, a tapped tag
  follows its duck, the crowning is reached, no page errors.
- **E1 tests that run by themselves.** `package.json` (Playwright pinned), `npm test`, and a GitHub Actions run on
  every pull request and every change to main: three jobs, all green on the first run (4, 9 and 18 minutes).
  `eval/run.js` now runs the self test and exits non-zero on a page error, a failed self test or a one-by-one show
  that never reaches the crowning (before, it only printed).
- **T1 every duck findable on the river** (`drawDerbyTags`, drawing only). Candidates, predictions first:
  - *Tag everyone* (the ten-duck rule for any field): tried first, rejected on the screenshots. At 20 to 40 ducks it
    stacks a wall of tags six deep with leader lines nobody can trace to a duck.
  - *Kept:* after the priority tags, every duck with open water around it wears its name, and the ducks in a bunch
    take turns (4 to 6 tags, 2.6 s each, one changing hands every half second or so, whoever has waited longest
    first). Predicted for twelve ducks: typical share ≥ 0.6, nobody over 10 s without a label.
  - Measured (train; held-out in brackets): typical share 0.19 → **0.70** (0.27 → 0.73); longest stretch without a
    label 63 → **12.7 s** (53 → 10.6 s); thirty ducks 0.11 → **0.37**, 54 → 22 s (0.12 → 0.39, 61 → 16 s, and the
    one duck never named is named). The 10 s prediction was missed by 2.7 s on train: a duck deep in a bunch can
    miss a turn when its tag has no room.
  - The first two versions made tags blink more, not less (10.5 → 27 a race gone in under a second at twelve
    ducks): a turn's tag lost its place to an older tag the moment the bunch shuffled. Giving tags already up the
    first claim did not fix it. What did: the *newest* tags are placed first and stay 1.2 s whatever they were up
    for, and a place in the top three counts once it has lasted half a second. Blinking tags 10.5 → **0.25** a race
    at twelve ducks, 25.5 → 8.5 at thirty: lower than main, which blinked whenever the top three swapped.
  - Guards: every race time identical with the tags measured or not; no two tags drawn over each other; 40-duck draw
    cost 25.4 → 25.4 to 26.6 ms (noise ±3%); three new race checks, each failing on main (0.28 / 62 s / 14 blinks at
    twelve; two ducks never named at forty).
  - Two small things seen while screenshotting, fixed: the "click a duck to follow it" hint touched the PRACTICE
    badge (it now sits under the badge row on the river); a call-out could be drawn under the "◀ more" chip.
- Checks 1–12 identical to main on train and held-out. Suites before the review: play 25/25, race 44/44, phone
  143/143, self test 57 checks, 0 page errors, locally and on GitHub.

**Independent review** (a separate agent, the commits only). No blocking defect. It re-ran the merge, the syntax
rule, the lockfile install and the tags' state over about 7,300 frames (pause, follow, hover, turbo, skip, replay,
late heats) and found those sound. What it did find, all fixed, evaluator first:
1. *The new tag checks took the game's word.* They read the game's own list of tags, so a copy that placed every tag
   and painted none passed. The recorder now hooks the text drawing and counts a tag only when its text was drawn
   where the game says it is. On that broken copy the twelve-duck share reads 0.16 with 5,897 tags never drawn.
2. *What the turn tags cost was never measured.* A click on a duck landed on somebody else's tag more often (twelve
   ducks 3.7% → 6.3% of the time, forty 5.8% → 14.7%). Now measured as "under": the share of a duck's time its middle
   sits under another duck's tag. Main 0.05 (twelve) and 0.06 (forty); the first version 0.12 and 0.14. A tag taking
   its turn now picks the lowest step that is over nobody's duck, when there is one, and keeps its step from frame to
   frame: 0.09 and 0.11 on the same races, and the one-frame hop of a new turn tag is gone. For scale, ten ducks all
   tagged, as the game always drew them, read 0.12 to 0.17. Accepted at that (Backlog 9).
3. *The turn-taking changed small fields too.* The "N more" chip it steers round was steered round in every field,
   with a box bigger than the chip: at ten ducks 55 of 319 frames drew differently and one tag went three steps up.
   Now only above ten ducks, with the chip's own box; ten-duck races draw the same tags in the same places as main
   on every frame of two races.
4. *The hint toast* sat under the badge row after the race as well, on top of the result card. Now only while the
   ducks line up and race.
5. *Already live on main:* the follow tip had been written between Bill's "they're off" line and its lone-duck twin,
   so from the second race of a session a full field was sent off with "just a duck, a river and a dream".
6. *The README* said a tag that comes up stays long enough to read. True at twelve to twenty ducks; at thirty and
   forty some call-out tags still come and go. Reworded as measured, and the Duck Race screenshot retaken.
7. *The scorecard run* passed with a page error in the phone pass or with a Duck Race that never ran. Both fail it now.
Three new race checks (Bill's line, ten ducks drawn as before, the toast) each fail on the commit before the fixes
and pass after; the twelve- and forty-duck checks now require every placed tag to have been drawn.
Accepted, not fixed: two checks still lean on the wall clock (Backlog 12); `drawDerbyTags` itself costs more (0.08 →
0.66 ms a frame at twelve ducks, 0.33 → 1.45 ms at forty), inside the noise of a 19 to 27 ms frame.

**Final** (after the fixes; held-out in brackets): typical share at twelve ducks **0.71** (0.72), longest stretch
without a name **8.2 s** (11 s: the 10 s prediction is met on train and missed by a second on held-out); blinking
tags 0.25 a race (0.75); under another's tag 0.09 (0.10). Thirty ducks 0.37, 13 s, 7 a race, 0.11 (0.41, 11 s, 8.5,
0.12). Suites: play 25/25, race 47/47, phone 143/143, self test 57 checks, 0 page errors; checks 1–12 identical to
main on both seed sets.

Process notes for next session: the review's first finding was the Playbook's own rule (keep a rendered twin of every
check) not applied to a new check, so that rule now says how. Two long runs were lost to timing (three browsers at
once; a suite restarted to pick up a late check): write every check before starting a 20-minute run.

### Session 7, round 9 (2026-12-14): polish and a bug hunt, no new features
The owner asked to keep making the game fun with no bugs or regressions, and chose polish over features. Baseline:
main was round 8's final code (same logs). Plan: hunt first, fix after; every fix gets a check that fails before it.

- **E1 the random host (`eval/fuzz.js`).** Seeded shows of both games and the one-by-one show: awkward rosters (1 to
  40 ducks, very long names, emoji and right-to-left names, markup, `$&`, duplicates, "Bill" and "Folks"), a host who
  mashes keys, clicks and taps anywhere, resizes, hides the tab; touch on an emulated iPhone; Bonus Ammo; turbo. After
  each show: no page error, crowning reached, nothing on screen reads `undefined`/`NaN`/`{placeholder}`, every result
  equals a calm host's with the same seed, the show is saved, the page reloads to a working title. Three planted bugs
  (a misspelt placeholder, a throwing replay, turbo changing a result) were all caught. 60 cases on the game as it
  was: no game bug. Its two failures were the host unticking a player and pressing "Erase everything": legitimate
  acts, so the wild host now leaves the roster and open boxes alone. Twelve cases run on GitHub (a fourth job).
- **M1 IN FRONT drawn over the distance to go.** Found by reading screenshots with long names: the river map's
  "IN FRONT: <name>" was centred at a fixed width and ran over "ft TO GO" (−38 px). It is now fitted between its
  neighbours. Check in `eval/race.js` (fails before: −38; after: 26 px with six very long names).
- **M2 three names per call-out in a big field (Backlog 9).** A bunch hitting one set piece put a name on every duck
  for 1.6 s. Above sixteen ducks the first three of each call-out wear their names. Forty ducks, the suite's race:
  blinking tags 15 → 3; every time identical; twelve ducks unchanged. The price is on the card (Backlog 9).
- **E2 the Duck Race asked the cannon's questions (check 15, Backlog 10).** Predicted: small line pools would repeat.
  Measured over 20 races: no repeats, no cut captions, no duck line without its player, silences 4.3 to 7.4 s.
  Nothing to fix; the prediction was wrong.
- **E3 phone river targets measured (check 13d)**; `eval/play.js`'s fixed 150 ms wait replaced by a settle-wait.

**Independent review** (a separate agent: the diff, plus a hunt where the random host does not reach: reload and
resume, late players, removal, damaged saves, links, a week of mixed shows). Found and fixed, each with a check in
`eval/race.js` shown failing on the code before (`DDB_ONLY=review node eval/race.js` runs just these):
- A Duck Race of 16+ ducks resumed after a reload ran in turbo, badge and all (the one-by-one show's rule applied to
  the river). Live since the Duck Race shipped.
- A `?classic` or `?salvo` link overrode picking Duck race on the page: the host chose the river and got the cannon.
- With a late heat, awards and highlights mixed heats ("led the race for 23 seconds", "2nd at the halfway buoy" for
  a duck that led or placed only in its own heat). Those stories are told only when everyone swam one race.
- A saved race with no duck name (a hand-edited backup) stopped the title drawing; a damaged show in progress threw
  on RESUME SHOW. The title coerces; a damaged show is not offered for resume (the self test's fixtures gained the
  field the guard needs, after GitHub's run caught them).
- Check 15 scored a broken game better than the real one (a silent Bill measured 0 s of silence; an event counted
  as told if its duck ever had any tag). Silence now runs gun to result, and an event is told only by a call-out
  whose words were drawn at that duck while it swam: 0/381 became an honest 5/381.
- The cap's cost was unmeasured: `labelStats` gained "call-out time over a duck with no name tag" (row 14).
- The random host's "bonus ammo" cases fired no bonus shot (every player had none): now a seeded 0 to 3 each.
Checked and sound: late players at every phase with and without a reload (identical times), reloads at a dozen points
in cannon shows, a pause-menu monkey over 26 shows, junk in every saved key, settings changed mid-show, upright phone.
Left for the backlog: items 8 to 10.

**Final**: play 25/25, race 53/53, phone 143/143, self test 57, 0 page errors; checks 1–12 identical to main on
train and held-out. Row 14: n12 0.71, 8.2 s, 0.25 blinking (unchanged); n30 0.35, 14 s, 4.5 blinking (was 7),
call-outs over an unnamed duck 0.17 (held-out: n12 0.72, 11 s, 0.75; n30 0.42, 11.6 s, 3 blinking (was 8.5), 0.15).
Row 15 held-out: 0 repeats, 5.7 s, 0 cut, 0/111, 3/407, 97 px.

Process notes: a new guard on saved data must be run against the self test's own fixtures before pushing (GitHub
caught it, not me). A measure that reads the game's own list instead of the screen passed a broken game: the
Playbook's "measure what is on screen" applies to new scorecard rows too, and the reviewer's broken-copy test is the
way to prove it.

### Session 8, round 10 (2026-12-15): a daily show that stays fresh
No playtest notes yet. Baseline on train reproduced round 9's final numbers exactly (frame time 20.7 ms on this
machine). Played both games on an emulated sideways iPhone and as a returning team. What I found:
- **A team hears the same Bill every week.** The show is daily, but Bill's line bags were reshuffled from scratch each
  show, and the once-a-show moments (the Golden Loaf, the Good Sport Feather, Team of the Day, Bill's pick and how it
  did) had 2 to 3 lines each. Measured (new check 16, ten weekday shows for one team, the podium included): **0.35 of
  a cannon show's lines and 0.43 of a river show's** had been said to the same team in the four shows before (held-out
  0.35, 0.37). The bot left the podium 5 s after the crowning and so missed Team of the Day and Bill's pick result:
  fixed in the check before measuring anything (0.27 → 0.35 on main).
- **"Click a duck to trade it in"** was Bill's first instruction on a phone (the only "click" in 4,465 texts a touch
  host sees over both games).

Candidates, predictions first:
- **F1 Bill remembers what the team heard** (`Heard`, key `ddb.v1.recentLines`, last 20 shows, only lines that reached
  the bar or a bubble): a new show's bag is the same seeded shuffle, sorted so unheard lines come first, then those
  heard longest ago. No extra random draws: with an empty memory every 12-duck show is identical to main (not quite
  every 40-duck race: review finding 4). Numbers in this list are from the first check 16 (practice shows). Predicted 0.35 →
  ~0.25 (the 3-line pools must repeat). Measured cannon **0.18**, river **0.22** (held-out 0.23, 0.28); checks 1–15
  identical to main on the quick set; lines per show unchanged. **Kept.**
- **F2 50 new lines** for the pools that still repeated with F1 (winner, feather, teamDay, billPick/Won/Lost,
  firstWin, drCrown, drFeather, drWave, dre_surf: 930 → 980 Bill lines). Predicted with F1: cannon ≤ 0.08, river
  ≤ 0.12. Measured **0.00 / 0.10** (held-out 0.05 / 0.09). New lines alone (memory broken) read 0.23 / 0.37: the
  memory is the bigger lever. Quick set: 1b 50/50, 0 cut, 0 repeats. **Kept;** whether they are funny is on the card.
- **T1 "tap" on a touch screen** (`{click}` in the reroll hint). Touch texts saying click: 1 → **0**; the desktop still
  says Click. New playthrough check fails on main. **Kept.**
- **Trial `previously`** (bolder, a new area: continuity between days): the reveal opens with "Last time on Duck Duck
  BOOM!" and the last real show's top highlight. My first version added it before "Let's meet today's ducks!" and
  pushed the Pond Forecast off the bar in 3 of 4 shows (prompt host): it now replaces that line. Then 1 recap in 12
  was cut off with very long names: it now tells the best of the results page's three stories that fits Bill's two
  lines, or the short form "Last time: …". On vs off (3 + 3 shows, playthrough check): the same forecast, the same
  reveal-to-fire time (14.3 / 16.4 s), recap 20/20 on the bar, 0 cut (12 long-name cases).
- **Alternative not built:** a storage-free rotation (each pool in a fixed order, starting at the day number). Rejected
  on prediction: right for once-a-show pools, worse than random for pools said several times a show (consecutive days
  start one line apart), and identical lines for two shows on one day.
- The check fails on two broken copies (memory never read, never written): 0.23 / 0.37.

**Independent review** (a separate agent, the commits only, experiments on copies). It confirmed: off means off (the
trial, and the memory with nothing heard, on 12-duck shows), distances never move with the memory, no new repeats
within a show (48 shows), a real reload resumes the memory (lines repeated across a reload 5 → 2), damaged saved
memory throws nothing, export/import round trips, size ≈ 5 KB at 20 shows, every new placeholder filled, no blocklist
hit, `{click}` said from one place. Found and fixed, each now checked:
1. *The trial told a real team's story in a sample show* (sample guests have no past). No recap there; the trial check
   starts a sample show (fails on the code before the fix).
2. *The runner-up's podium quip* is drawn outside Bill's bar and was never remembered: remembered once it is up.
3. *Check 16 played practice shows with no history*, so the champion, dethroned, record and first-win lines never came
   up, and one week per game read lucky. Corrected in its own commit: real shows kept in the history, two fortnights
   per game in different seasons. Re-measured: main cannon **0.38** (held-out 0.37), river **0.42** (0.39); this
   round before the fixes 0.00 (0.05), 0.12 (0.12): the river's defending-champion lines repeated, so nine more
   lines for `drChamp` and `drDethroned`: river **0.09** (0.09).
4. *My claim "identical with nothing heard" holds for 12-duck shows only*: in a 40-duck race a pool runs out and its
   second pass now deals the lines that never reached the screen first (2 of 35 lines differ; distances identical).
   Kept: it is the memory's own rule applied within a show.
5. *A backup with a damaged `recentLines` was refused as a whole*: that copy is now left out.
6. *The trial check's river pace compared two empty values*: it compares the river's real timings now.
Wording: two new surf lines near-repeated older ones ("is surfing!", "hangs ten"), a wave line echoed a rapids line,
and two lines were aimed at people, not ducks ("Everybody look busy!", "the quarterly review"): reworded.
Accepted, in the backlog: memory is per pool (the feather lines shared by both games don't count across them); an
abandoned reveal ("Edit names") takes a place in the 20-show memory; check 16 counts lines that reached Bill's bar
but a copy remembering every dealt line scores about the same (few dealt lines are dropped).

**Final** (the code as committed; held-out in brackets): check 16 cannon **0.38 → 0.00** (0.37 → 0.05), river
**0.42 → 0.09** (0.39 → 0.09), worst show 0.53 → 0.11 and 0.58 → 0.13, lines per show unchanged (20.5 / 32.6);
touch texts saying click 1 → 0. Checks 1–15 identical to the session start on train and held-out, except 1b's count
(299 → 283 one-duck lines that name nobody, all still tagged: the new lines change which lines are dealt). Frame time
side by side 21.4 → 22.1 ms (+3%, inside the noise; 17.9 ms in the first final run). Suites: play 27/27, race 53/53
(the champion check corrected; the start game passes it, a copy that never calls a lost title fails it), random host
12/12, phone 143/143, self test 57, 0 page errors. Bill 930 → 989 lines.

Process notes (why things went wrong this round):
- Three misses share one cause: a hook or check that did not cover a path the game has (the podium's quip outside
  Bill's bar, a sample show reading saved data, a week of practice shows with no past). Next round, listing every
  place a pool's lines are drawn and every way a show starts (real, practice, sample, resumed) before building should
  catch these before the review.
- The trial check's river half compared `null === null`: I proved the cannon half could fail, not the river half.
- A commit message said 48 new lines (there were 50): counted by hand; fixed before pushing.
- Two more checks were wrong, found by the final full runs, each fixed in its own commit and re-measured on the
  start and final games: check 16 gave different numbers alone and inside the full scorecard (river 0.09 / 32.55
  lines alone, 0.06 / 32.4 after the other checks, same game, same dates: something the earlier checks leave in the
  page; not pinned down, a page of its own removes it), and the Duck Race suite's champion check matched Bill's words
  ("dethroned", "reign", ...) and failed on a new line that calls the lost title differently ("The champ has been
  caught!"): it now asks for a line from the pool that tells that outcome.

### Session 9, round 11 (2026-12-16): names you can read on a phone, a crash on resume, the surf call
No playtest notes. Baseline on train reproduced round 10's final scorecard exactly (frame time 17.7 ms on this
machine). Played both games on an emulated sideways iPhone. What I found:
- **On a phone almost no name can be read.** The stage is drawn at about a third of its size, so the leaderboard's duck
  names reach the screen at 5.7 px, its player names and numbers at 8.5 px, the tags on the field at 7.9 px; only
  Bill's line (10.8 px) is readable. New check 17 (`eval/phone.js`): of the texts naming a player or a duck in one
  frame mid-show, how many reach 10 px. Main: cannon **1/30**, river **1/24** (smallest 5.7 px).
- **A saved show in progress with a damaged duck colour cannot be resumed** (Backlog 10): every frame throws. Probed
  all eleven duck fields: only `color` and `color2` throw, in both games, across a real reload.
- **Bill's surf call** still repeats (Backlog 13): a wave carries several ducks, and each surfer is a score-58 moment,
  so Bill calls 3 to 5 surfers a race from 15 lines.
- **Measurement noise found:** the same game's check 16 reads river 0.06 / 32.4 lines alone, 0.09 / 32.45 after ten
  idle minutes on the title, 0.09 / 32.55 after the cannon fortnights. Not saved data (clearing the template table
  each show changed nothing): the clock a show starts at shifts Bill's timing by float rounding. So differences under
  about 0.03 (median) and 0.15 lines a show are noise; the scorecard's own page and fixed order keep it repeatable.

Candidates, predictions first:
- **D, damaged colours** (Backlog 10): saved ducks get valid colour indices when a show is loaded (`tidyDuck` in
  `tidyShow`, and the title's champion). Predicted: resume works, nothing else moves. Measured: resuming a damaged show
  throws on main and works with the fix (both games, a real reload); damaged Last results did not crash main after a
  reload either, so that part is only a precaution. New self-test check, fails on main: self test 57 → **58**. **Kept.**
- **Surf calls, three versions** (Backlog 13). Predicted for routing (A, B): river check 16 0.09 → ~0.04, about one
  Bill line fewer a race. A: Bill calls one surfer per 8 s of race; B: no event kind twice within 10 s. C: no
  routing, 15 more surf lines (15 → 30). Measured (train): A **0.00** but 32.1 lines a show, B **0.00** but 31.5
  (base 32.6): both beyond the noise, and check 16's guard is "lines per show no fewer". C **0.00** (worst 0.13 →
  0.06), 32.6 lines, every other check identical; held-out **0.09 → 0.03** (worst 0.16 → 0.09), 32.2 lines (32.15).
  **C kept**; A and B under Alternatives.
- **Trial `bigtext`** (look, the owner's device; bolder): only where the stage is drawn small (`VIEW.scale < 0.55`),
  the tags (25 → 32 px), the IN FRONT chip, the chip on Bill's bar and the board's rows (one line: the player's name
  34 px, the number 32 px; the duck's name left out, its portrait stays) are drawn bigger. Predicted: check 17 from
  ~0.03 to ≥ 0.9, off identical. Measured: on, cannon **18/18**, river **12/12** (smallest 10.1 px); off, identical
  to main (1/30, 1/24); tap targets unchanged (143/143), river tags 12 → 14 px. A laptop is never affected (the
  evaluator's 1280×720 page is 0.67; but a browser window narrower than about 1,056 px is small too). (Numbers in this
  item are from check 17's first version; see the review.)

**Independent review** (a separate agent, the commits only). Confirmed sound: the trial never changes a distance, a
time, Bill's lines or saved data; off, the river, one-by-one mode and 40 ducks draw pixel for pixel as before; the
colour fix leaves valid ducks alone; the surf lines' tone, placeholders and blocklist. Found, and fixed:
1. *The trial cut board names to stubs* ("Per…", Bill's pick as "★ B…") in my one-line rows: the rows are two lines
   again, the name across the whole row (34 px, never under 32), the number and the river's place arrow under it.
2. *Check 17 measured texts, not players*: a stub counted as readable, names under 3 letters were never measured, and
   leaving the duck names out shrank its denominator (part of "1/30 → 18/18"). Corrected in its own commit: per
   player, is the name somewhere in the frame at ≥ 10 px, whole or cut to ≥ 6 letters. Main **0/12** both games
   (short and long names); the trial **12/12** both games, both rosters (smallest 10.1 px). Duck names stay
   unreadable either way (at most 2/12): said on the card. Now printed by the scorecard.
3. *Off was not pixel-identical*: the cannon's IN FRONT label moved 1 px (407 of 800 frames at 1920×1080; rounding hid
   it at 1280×720 and on the phone). Fixed; re-checked with the reviewer's pixel diff: 0 of 800 frames differ, both
   games, desktop and phone.
4. *The river's place arrows* hit two-digit ranks: now under the name by the portrait, with the count.
5. Smaller: the trial's IN FRONT box touched call-outs (lowered); a colour saved as text ("3") always drew and was
   being repainted (kept now); six surf lines echoed other lines ("not giving it back", "Wave incoming…", four
   free-ride variants): reworded.
**Final numbers** (the committed game, measured): play 27/27, race 53/53, fuzz 12/12, self test 58, 0 page errors;
checks 1–6 and 9–15 identical to the start; check 16 river 0.00 (worst 0.06), 32.6 lines a show (held-out 0.03,
worst 0.09, 32.2 lines; start 0.09/0.16, 32.15); check 17 main 0/12 both games, trial 12/12; frame time 16.7–19.2 ms
against the start's 16.4–20.6 ms, alternating one at a time (the scorecard's own run said 22.8 ms with four suites
running beside it: load, not the change).

Accepted, in the backlog: other damaged duck fields still throw while that duck is on screen (rarity on the reveal
card, base/legendary/stats in one-by-one mode, a null name in Bill's caption update); one-by-one mode's board stays
small with the trial.

Process notes (why things went wrong this round):
- Check 17's first version measured what was easy to hook (texts) instead of what the player needs (each person's
  name, readable). I proved it failed on main but never tried to make it pass wrongly: a stub and a deleted label
  both did. Next round: for a new check, also build a copy that games it.
- "Identical when off" was checked at 1280×720 and on the phone only; a 1 px move hid in the rounding. The reviewer's
  pixel diff at 1920×1080 (`scratchpad/review11/diff.js`) is the better test; it belongs in the evaluator.
- The surf repeats looked like a routing problem (Backlog 13 said so); the content answer won. Measuring the guard
  (lines per show) for every version settled it.
### Session 10, round 12 (2026-12-17): a returning player's best, and saved ducks that never crash
No playtest notes. PR 37 (round 11) was merged; the branch starts from it. Baseline: every check identical to round
11's end (frame time aside: 23.1 ms with a probe running beside it). Played both games as a first-time and as a
returning player, desktop and phone. Found, before any idea of a fix:
- **The Duck Race never says "personal best".** The cannon has done it for a long time (a line from Bill, a count on
  the result card); the river keeps every swim time in the history and never compares a player with their own past.
  A returning player in the river has nothing of their own to beat: the winner is the only one whose time is news.
- River tension is healthy (measured, 40 races): the winner takes the lead for good at 0.70 of its time (median;
  p10 0.46), 7.9 lead changes a race, 25 of 40 finishes under a second. Nothing to do there.
- On a phone the podium's runner-up and third names are about 8 px, the ALSO SWAM / ALSO FLEW list about 7 px and
  the reveal cards' names about 8 px, with or without the `bigtext` trial (Backlog 14, 18).
- Backlog 8 (the river board's rows, 21 px a finger): the rows sit 21 px apart on a phone, so a bigger hit area would
  overlap the next row. Not a cheap fix: stays in the backlog.

Candidates, with predictions written before building:
- **D, river personal bests** (progression, a new area for this loop; a returning player meets it in the first
  race). Predicted: of the real personal bests in a returning team's two fortnights (worked out by the probe from the
  saved history, not by the game), the share the audience is told whose (a tag drawn on the duck, or Bill naming the
  player): 0 → ≥ 0.9 with a tag, lower with Bill alone (his queue drops lines); false claims 0; Bill's lines per show
  up by under 1, no pool losing more than one line in 20 shows; checks 14 to 16 no worse. Two versions: **D1** Bill's
  line and the result card's count (the cannon's way), **D2** D1 plus PERSONAL BEST! on the duck as it finishes.
- **R, damaged saved duck fields** (Backlog 17, robustness). Predicted: of 75 damaged-field cases (15 fields × 5 bad
  values) on a resumed show and on the Last results, the ones that throw go from some to 0, and a valid duck is
  left exactly as it was (the self test checks both).
- **P, the trial `bigtext` covers the reveal cards and the podium** (Backlog 14, 18; phone). Predicted: a new check,
  players named readably on the reveal and on the crowning screen on a sideways iPhone, 0/12 → 12/12 with the trial;
  off, pixel for pixel the same.

Results (all measured; train seeds, held-out in brackets):
- **D2 kept** (commit "Duck Race: a personal best is told as the duck finishes"). New check 18 (`eval/bests.js`):
  real personal bests 60 (50); told whose 0 → **60/60 (50/50)**, all by the call-out on the duck; false claims 0;
  Bill 35.20 → 35.65 lines a race (34.80 → 35.10), only the two new pools changed count, no other line lost;
  call-outs drawn over each other 0 → 0, gone in under a second 19 → 19 (25 → 25). **D1 rejected**: Bill's line
  alone told 1 of 60 whose (it names a player only when one duck beat its best and no river record was set; most
  races with bests had several, or a record; his group line, "4 personal bests!", says nobody's name; D1's Bill
  lines are D2's, so this is read from D2's corrected run). Bill named the player once (twice) in D2 too. The call-out reads "PERSONAL BEST!" (pink), "2ND! PERSONAL BEST!" or "WINNER!
  PERSONAL BEST!" on the duck, above its name tag (screenshots checked). It counts in hundredths, as the board
  shows times; practice and sample shows have none; a resumed show from before this change has none.
- **R kept** ("A saved duck with any damaged detail is tidied"): a probe damaged each of 15 fields five ways (null,
  "bogus", 99, {}, []) in a saved show, reloaded, resumed and played 25 s (and the Last results 12 s), in the
  cannon, the river and one-by-one mode: main crashed in **28 of 450 cases** (accessories, name, base, rarity,
  legendary, stats; one-by-one mode 20 of them; the Last results never), the fix **0 of 450**. Each damaged field
  is put back as the duck's own seed rolled it. Self-test check 59: fails on main (43 of 150 broken), passes.
- **P kept as part of trial `bigtext`** ("Trial ?try=bigtext: the reveal cards and the crowning"): check 17 on the
  reveal 0/12 → **12/12**, on the crowning 1/12 → **12/12** (long names too, smallest 10.1 px); off, the pixel diff
  at 1920×1080 and on the phone: 0 of 800 frames differ, both games. The list of everyone else shows six to a page
  with the trial (name over distance); off it stays nine.
- **Check 17 fixes** (two evaluator commits): it now also reads the reveal and the crowning (two moments 4 s apart);
  and it missed a name cut short mid-text ("Persephone Wad… · 2,312 ft") or after a rank ("7. Persephone W…"),
  calling it "shown nowhere". Re-measured old and new with the fix: every earlier number unchanged; the crowning
  with long names reads 7 px on main (not "nowhere").
- Tap targets (check 13) unchanged, 143/143.
- **End of round, every suite on the final game**: play 27/27, fuzz 12/12, self test 59/59, 0 page errors; the
  scorecard on train and held-out identical to the start except river lines a show 32.6 → 33 (32.2 → 32.5; the new
  personal-best lines; freshness median 0, worst 0.06, unchanged) and the new check 17 and 18 lines. race.js 52 of
  53 with every suite and the reviewer running at once: "forty ducks under 2.5 times twelve" read 2.75 (24.8 ms,
  68.3 ms). Measured alone, alternating: main 1.58, 1.65; final 1.59, 1.61. So it was the load (Backlog 12), not the
  personal-best tags (they never show in race.js's practice races anyway). Frame time alone, alternating three
  times each: main 24.6, 26.1, 23.6 ms; final 26.3, 23.9, 24.0 ms: unchanged.
- Process: three probe bugs cost reruns, all caught before a number was written down. The personal-best probe
  compared Bill's pool names without the "b:" prefix the bot puts on them (so Bill read 0 told, and his false
  claims went unchecked); a screenshot script passed a copy of the history taken before the first race (so no
  bests); and the first saved-duck probe ran 75 cases at 90 s each and was killed by its timeout. Check 17's own
  matcher bug (a name cut mid-text) was found only by trying long names: a check is not proven until it has been
  run on the hardest input it claims to cover.
- **Independent review** (a separate agent given the five commits, not my conclusions): six real defects, none
  touching saved progress; all fixed, each re-measured:
  1. Skipping a river race (S) counted 0 of 12 real personal bests, or 1 when skipped just after the winner, and never
     saved them: now 12/12 (its reproduction, both moments).
  2. A heat of one (a late arrival, a one-duck show) got Bill's line but no PERSONAL BEST! tag: now tagged.
  3. Trial `bigtext`: third place's line ran under the ALSO SWAM box, second place's touched the Good Sport Feather
     (400 px wide): now 360, clear of both (screenshots); and 13 to 16 reveal cards cut most names to a first name at
     32 px: now they may shrink to 24 (10.5 px on the phone).
  4. Check 17 passed a copy that never drew one of two players named "Christopher Johnson" and "Christopher Johnston"
     (a cut "Christopher Jo…" counted for both): fixed in its own commit, the copy now reads 10/12; the default
     roster re-measured unchanged, trial on and off. It also showed the game itself cuts both to the same stub
     everywhere (Backlog 19).
  5. A long leader's name pushed "1 personal best" off the late heat's result card (the cannon's card too): the
     name now gives way.
  6. Older than this round: a saved show with a whole duck or player damaged (a duck saved as [], a null player)
     was offered and crashed (6 of 12 cases): now not offered; self-test check 60 fails on the old test (7 of 12
     offered).
  After the fixes: check 18 60/60 (50/50) told, false claims 0, Bill unchanged; train and held-out scorecards
  identical to the numbers above apart from the self test (60 checks); play 27/27, fuzz 12/12; race.js run alone
  53/53 (forty ducks 1.71 times twelve).

### Session 10, round 13 (2026-12-17): a gameplay polish round
The owner merged PR 38 and asked for "a gameplay polish round, and merge once complete". Main is round 12's end
(every number above). Played both games start to finish on desktop and on a sideways phone (a probe that presses the
big button like a host and screenshots each phase), looking for rough edges at the big moments. Found:
- **Confetti on the winner's name.** The cannon's result card bursts its 60 pieces from (760, 240), the middle of the
  winner's duck name; the river bursts 70 from just above its WINS / PHOTO FINISH caption. As the card appears,
  the name is under a clump of confetti (screenshots, desktop and phone).
- **"1,753.0 ft" twice.** Ducks that stop on the same spot (the mud, the pond, the hold music, a crate) tie exactly:
  83 exact neighbour ties in 80 forty-duck shows (never for first; twice for second and third). A tie shows a tenth on
  both, "1,753.0 ft" and "1,753.0 ft", which looks like a glitch and tells nobody anything.
- Looked at and left: the river board's rows swapping (it already re-deals the order only every half second; the
  gaps in a phone screenshot were two rows mid-glide, slowed by the probe drawing every other frame); the cannon's
  distance counter reading 0000 for the first 1.2 s (deliberate: the flock starts bunched); five Bill lines that name
  the same duck twice ("The minutes will show that {duck} attended": the joke needs it).

Candidates, with predictions written before building (each measured by a probe, now `eval/polish.js`, check 19):
- **C, confetti from either side** (two bursts from beside the name, up and outward, the same number of pieces).
  Predicted: pieces over the name a frame in its first second, cannon 2.6 and river 2.3 → under 0.5; frames with 3
  or more 0.17 and 0.22 → under 0.05; pieces on screen unchanged.
- **T, a tenth only where it tells two apart** (an exact tie reads "1,753 ft" twice). Predicted: tenths that tell
  nobody apart 153 → 0 over 80 shows; tenths that do tell two apart 85 → 85; differences hidden 0 → 0.
- Board hysteresis and rewording the repeated-name lines: rejected before building (above).

Results (all measured; train, held-out in brackets):
- **C kept** ("Confetti bursts from beside the winner's name"): cannon 2.6 → 0.1 a frame (2.0 → 0.0), frames with
  3 or more 0.17 → 0.00 (0.17 → 0.00), most at once 60 → 2; river 2.3 → 0.1 (2.9 → 0.3), 0.22 → 0.00 (0.20 → 0.05,
  on the prediction's edge: a long winner's caption is wide). Pieces on screen the same. Screenshots: the burst now
  opens from the card's top corners (the caption's sides in the river) and still fills the sky.
- **T kept** ("Two ducks on the very same spot read as the same distance"): tenths that told nobody apart 153 → 0
  (85 → 0); tenths that tell two apart 85 → 85 (70 → 70); differences hidden 0 → 0. Self-test check 61 fails on the
  old rule ("832.0 ft | 832.0 ft") and passes. (Numbers as first measured, duck by duck; see the review below.)
- **Independent review** (a separate agent, given the commits and asked to break them): two real defects, both
  fixed, and a gap in check 19, fixed in its own commit:
  1. The river's right-hand burst (x 1340) sat inside any caption wider than about 760 px (356 of 360 generated
     names) and rained on the live leaderboard (18% of pieces past x 1500, 0% on main). Check 19's caption box was
     only x 560 to 1360; widened to the caption's full reach (440 to 1480), it reads the first version at 0.6 a
     frame (0.8). Both bursts now go up from the caption's left end: **0.0 (0.0)**.
  2. Decided duck by duck, a tied pair next to a duck a tenth away read "2,153 ft" beside "2,153.0 ft" (4 of 92
     ties in 300 twenty-duck shows). Check 19 now judges each run of ducks on one whole foot: the first version reads
     2 runs shown half one way and half the other, 2 differences hidden; deciding for the whole run: **0 and 0**,
     useless tenths 0, useful 87 (70) as on main. The self test gained the case (fails on the first version).
  Checked fine by the reviewer: the cannon card at 1280×720, 1920×1080 and on a sideways phone; no confetti lost off
  screen (0.1% leave it, about 2% before); one-duck shows, late volleys and heats, turbo, one-by-one mode; every
  margin ("won by", "ahead by", the closest award, Bill's close-win line) reads "a whisker" on an exact tie, never
  "by 0 ft". Older than this round, left as they are: an exact tie for first gives the Golden Loaf to the player
  listed first; a cannon card not in the lead uses the raw gap ("0.1 ft short" while the board shows both at
  "832 ft"). Both go to the backlog.
- **End of round, every suite on the final game**: play 27/27, fuzz 12/12, self test 61/61, 0 page errors, race.js
  run alone 53/53 (forty ducks 1.55 times twelve); the train and held-out scorecards identical to round 12's end
  apart from the self test's count.

### Session 10, round 14 (2026-12-18): a second polish round, on the screens after the show
The owner merged PR 39 and asked for "another gameplay polish round, and merge once complete". Main is round 13's
end. This time the tour went past the crowning: a probe that plays a week of real shows (both games), then
screenshots the title, the awards, the podium, the panorama, every Waddle of Fame page and the gallery, on desktop and
on a sideways phone. Found:
- **Look-alike names cut to one stub** (backlog 19): "Christopher Johnson" and "Christopher Johnston" both read
  "Christopher Jo…" wherever a name is cut (the river board, tags, the podium list).
- **Half the team missing from the panorama**: the cannon's panorama, "the picture for the team chat" by its own
  comment, labels only the top five and last place; the six in the middle are bare flags (the river's labels all).
- **Confetti across the crowning's words**: the crown burst and six seconds of rain fall over the winner's name and
  line, the runners-up's names and the list of everyone else.
- Looked at and left: the awards page after a river race showing the cannon's awards (the probe had left a flag
  set; every way a player leaves the Waddle of Fame goes back through the results or the title, which clear it); the
  roster hint over the Fame heading on a phone (the probe pressed START on an empty roster); the phone's Pause and
  Mute on the results (deliberate, round 8); the river board's phone rows (21 px: rows abut, a bigger hit area would
  overlap the next row).

Candidates, with predictions written before building:
- **A, cut look-alike names before their last word** ("Chri… Johnston"). Predicted: check 17 with that roster, trial
  bigtext on, 10/12 → 12/12 wherever names are cut; no change for any other roster.
- **C, every name on the panorama** (labels placed top five, last, then the rest, each on the lowest pole clear of
  the others). Predicted (new check 20): named 6/12 → 11/12 or more a show, 0 overlaps; 40 ducks 6 → about 20.
- **D, the crowning's confetti behind its words**. Predicted (check 19, crowning added): pieces over the winner's
  name from several a frame to under 0.5; over the list, sharply down.

Results (measured; held-out in brackets):
- **A kept**: check 17 (taught to read a cut before the last word, in its own commit; main reads the same with the
  old and new reading), trial on: cannon, crowning and river **10/12 → 12/12**; the reveal stays 10/12 (its cards
  shrink long names to 7.9 px). Trial off: the two names now read as their own on the crowning and river (7, 6.3 px)
  instead of stubs. Self test 62. Screenshot: the phone board reads "Chri… Johnston" and "Chr… Johnson".
- **C built as a trial, `everyname`** (screenshots: with twelve ducks the middle pack becomes a tower of labelled
  poles; with forty, a forest: a change in how the screen looks, so the owner's call). Check 20: 12 ducks
  **144/288 → 281/288** (least in one show 6 → 9 of 12), 40 ducks **48/320 → 186/320**, 0 overlaps (held-out 144 →
  279, 48 → 197, 0). A first version that kept every pole clear of every label named only 167/288 and fewer than
  main in one show (5): a pole passing behind a lower label is fine, a label over another flag is not. Off: as main.
- **D kept**: the podium is drawn in two passes, the stage under the confetti and the words over it (the confetti had
  also been drawn twice a frame on the results screen; now once). Check 19, crowning: winner's name **8.4 → 0.0** a
  frame (cannon), **7.9 → 0.0** (river) (held-out 8.1, 9.1 → 0.0, 0.0); the list 3.6, 3.5 → 0.0 (3.4, 4.0 → 0.0).
  Screenshots: the same celebration; the names are whole.
- **Independent review** (a separate agent, given the commits and asked to break them): one bug, fixed, and a gap in
  check 20, fixed in its own commit:
  1. The look-alike list was worked out once per show: a late arrival (or a rerolled duck) whose name starts like
     someone's was cut to the same stub until a reload. It is now worked out again whenever the names change; the
     self test adds a late arrival (fails on the first version).
  2. Check 20 counted a label off the stage or under the header strip, and never read a cut before the last word. A
     copy with the labels pushed up under the header read 281/288 with the first version, 141/288 now; main, the
     round's game and the trial read as before.
  Checked fine by the reviewer: every text on the results screen, counted frame by frame, old against new (12, 1, 2
  and 40 ducks, a rosette pin in flight, the river, a phone with bigtext): the same strings, none twice, none
  missing; Bill's bar and the big button on top; the trial at 1 to 40 ducks with no label off screen. Left as nits:
  a cut that keeps the last word can show fewer letters ("Anne… Berg" for "Anne Marieke Van Der Berg" beside an
  "Anne Marie"); two names that also end the same can still share a stub (backlog 19).
- **End of round, the suites**: on the final game, play 27/27, race.js run alone 53/53 (forty ducks 1.56 times
  twelve), self test 62/62, 0 page errors; before the review's one-line memo fix (which changes no output for an
  unchanged roster), fuzz 24/24 and the train and held-out scorecards identical to round 13's end apart from the
  self test's count and frame time (run in parallel with four other jobs). Frame time alone, main and this round
  alternating, four pairs: 22.6 vs 22.7 ms (+0.4%, inside the noise).

### Session 10, round 15 (2026-12-18): a third polish round, on the show itself, with real names
The owner merged PR 40 and asked for "another gameplay polish round and merge once complete". Main is round 14's
end. The tour played shows of both games and the one-by-one mode with host-only presses, on desktop and a sideways
phone, first with the bot's short names, then with a roster of twelve first and last names. Found:
- **Round 13's confetti burst lands on the show's top-left card** ("THE SALVO / All 12 down", "THE DUCK RACE / 2 home
  · 10 still racing") in the seconds after the result, and pieces cross the board.
- **Finished name tags cut a first and last name** ("Ada Lovel… · 55.99 s", "Margaret… · 1,230 ft"): a finished
  tag carries the distance or time too, and was held to 300 px. With the short sample names neither showed.
- Looked at and left: the awards' highlights box is empty for its first moment (it fills in as designed); a follow
  hint at the finish in screenshots came from a wall-clock timer in a fast-forwarded probe.

Candidates, with predictions written before building:
- **B, the show's confetti behind its words** (drawn first in each show's HUD, so the cards, tags, board and captions
  go over it). Predicted (check 19, new part d): pieces over the top-left card from about 10 a frame to under 0.5;
  the board stays 0; the confetti still visible over the sky and ducks.
- **C, a finished tag may grow to 16 times its font size** (512 px with bigtext) instead of 300 px. Predicted: cut
  finished tags from most to a few (only the longest names with Bill's pick star); no change in how many tags are
  drawn a frame, or in players named whole.
- **Not built: the leaderboard.** Measured first: 0 pieces over it before any change.

Results (measured; held-out in brackets):
- **B kept**: top-left card, cannon **11.30 → 0.00** pieces a frame, river **11.35 → 0.00** (10.73, 11.19 → 0.00,
  0.00); board 0 both. Screenshots: the same burst, over the sky; the card reads.
- **C kept**: finished tags cut, cannon **81/93 → 1/93**, river **21/24 → 2/24** (77/95 → 1/95, 20/24 → 1/24); the
  ones left are "★ Katherine Johnson", where the star costs the room. Crowding (full names, 8 shows a game): tag
  texts a frame 20.26 → 20.25 (cannon), 16.44 both (river); players named whole 12.00 and 11.89, unchanged.
- **Independent review** (a separate agent, given the diff and asked to break it): one bug, fixed; one risk and two
  evaluator gaps, recorded (backlog 22):
  1. The one-by-one mode's celebration (a landing past 1,500 ft or a new leader) burst from the middle of its result
     card: with the words now on top, most of it was hidden (screenshot: a few slivers above and below the card).
     It now bursts from the card's two sides, up and away (the same 40 pieces). Check 19 gains part e, the share of
     that confetti inside the card, whichever way it is drawn (over it covers the distance, under it is hidden):
     round 14's game **0.60** (over the words), this round before the fix **0.60** (hidden), now **0.00** (held-out
     0.00); confetti in view 32.6 pieces a frame before and after. Screenshot: confetti either side, the card clear.
  2. With 36 ducks and trial bigtext, wider tags leave slightly fewer landed cannon ducks tagged (0.096 → 0.088 of
     those in view), while cut names fall 48% → 6%. Kept: whole names on almost every tag outweigh a few dropped in
     the most crowded field.
  Checked fine by the reviewer: confetti drawn exactly once a frame (28,357 frames: salvo and river at 12 and 30
  ducks, throwback, one-by-one, loading, reveal, results, title), other screen particles unchanged, the camera
  shake, a 512-px tag kept inside the river's 1,480 px, frame cost equal or lower; check 19 part d reads the old
  game as failing and cannot be passed by drawing the confetti twice.
- **End of round, the suites**: on the final game, play 27/27, fuzz 12/12 (24/24 before the review's one-line
  burst fix, which changes no distance: confetti draws on the visual random source), self test 62/62, 0 page errors,
  race.js run alone 53/53 (forty ducks 1.63 times twelve); check 19 as above; the train (before the review fix) and
  held-out scorecards identical to round 13's end apart from the self test's count and frame time (run in parallel).
  Frame time alone, main and this round alternating, four pairs: 17.6 vs 17.8 ms (+1.1%, the pairs split 2 to 2).

### Session 11, round 16 (2026-12-22): a polish pass on the salvo's story
The owner asked to "improve the gameplay and quality of this game. Polish pass". Main is round 15's end. Toured the
cannon, the river and the one-by-one mode with first and last names, then the close-ups frame by frame. Found:
- **The UFO close-up missed its own ending**: the duck comes back 2.2 s after the beam, the camera let go at 2.15 s.
- **The leaderboard told the ending early**: a hidden duck's row already had the distance where it would come out, and
  could stand first while the header said "IN FRONT" about somebody else.
- **"Bill's pick is out in front!"** stayed up after the pick had been passed (rare; the river's lines already left).
- **Two-line captions touched the name tags** on the bar's top edge.
- Looked at and left: leaderboard rows on top of each other in the first screenshots (the probe drew 3 frames in 150;
  every frame drawn, the rows are clean). Next probes draw every frame before a shot.

Results (check 21, new; all presentation, measured on the 80 train and 60 held-out shows):
- **Close-up kept**: stays to 3.1 s where the finish and the next close-up leave room, 0/23 → 22/23 (0/10 → 10/10).
  Which moments get one, the slow motion and the length of a show are unchanged (146,227 flight frames, before and
  after, and the same distances for every duck).
- **Board kept**: board, counter, chase chip and Bill's solo calls use the distance where the duck was last seen until
  it is back: 112/112 → 0/112 (66/66 → 0/66).
- **Lead lines kept**: 1.9 s untrue → 0; no fewer lines (13.07 a show).
- **Caption bar kept**: 9 px taller, upwards, for two lines (a first version grew downwards too and clipped the button's SAFETY cover); one-line captions as before.
- **Tried and removed**: the camera waiting for a hidden duck that is the last one moving (1 case in 80 shows, no
  measured difference).
- Self test 63 (the UFO close-up's length and its limits). No independent review this round.
- **End of round, the suites**: play 27/27, race.js 53/53, fuzz 12/12, 0 page errors, and the quick scorecard identical to
  round 15's end apart from frame time and the self test's count; after the last caption tweak, again on the final game:
  play 27/27, fuzz 6/6, self test 63/63, check 21 train. The held-out and full train scorecards were not run.
  Frame time alone, one at a time, six runs each: main 25.4 ms (24.1 to 27.9), this round 26.5 ms (24.5 to 29.0), +4%
  and overlapping: +8% in the three pairs where this round ran second, +1% in the three alternating the other way (in
  that show both draw the same close-ups). Re-baseline next round.

### Session 11, round 17 (2026-12-22): a polish pass on the last act, small teams included
The owner asked for "another gameplay polish round, and merge once complete". Main is round 16's end. Toured the river
(2, 12, 30 ducks), the cannon (2, 30) and one-by-one (4). Found, and what became of it:
- **The river's winner slid behind the leaderboard about a second after winning** (whole in the picture 15 to 30% of its
  first 3 s). The camera stopped with the line at x 1,164. It now rests 25 px past the line, and the winner glides out
  over 2.4 s, not 1.6: 100% at every field size, both seed sets (check 22, new). The price: ducks still racing are in the
  picture 95% of the 5 s after the win, not 98%, and the camera pans at up to 550 px/s, not 210, with no jumps. A first
  version pulled the camera on to the winner directly: it lurched, and was dropped.
- **Two ducks in the cannon: Bill went quiet when one was still going** (his lines for that asked for three): p90 of his
  longest silence 4.2 to 2.1 s (held-out 4.0 to 2.1). They have their own pool, as "everybody else" is one duck.
- **"All 2 of them"** is "Both of them", "All 2 home" is "Both home".
- **The one-by-one board cut the player's name** and gave the wide line to the duck: the player is first now, as on the
  other two boards. The duck's name, smaller below, is the one that may be cut.
- **The big river board's arrows** touched the place and the team's shape: 6 px more room.
- **Left alone**: the winner's player in the river's big caption (a second line would cover the FINISH sign; the name is
  on the tag, the board and in Bill's line).
- Independent review: no blocker. It found one lane where the winner still touched the board (hence the 25 px) and the
  "everybody" lines with two ducks; both fixed. Self test 64. Distances and flight frames identical to main.

### Session 11, round 18 (2026-12-22): a bug hunt on the paths nobody tours
The owner asked for another polish round with no bugs and no regressions. Toured what earlier rounds had not: replays in
all three modes, bonus volleys and bonus shots; an independent bug hunt played about 110 random shows (latecomers, bonus
shots, replays and reloads at odd moments). Nothing crashed, got stuck or was scored wrong. Wrong words on screen, all
fixed:
- **The crown went to the wrong duck while the leader was out of sight** (UFO, wormhole, second cannon): a landed duck
  further back "took the lead", with Bill's call, until the leader came back. Places now go by where each duck was last
  seen, and so do the "led for N seconds" stories. Lead changes a show 3.3 to 3.0: the false ones are gone.
- **One-by-one replays**: "1 to go" with two waiting; NEXT DUCK when a BONUS SHOT was next.
- **A legendary duck with bonus shots** filled the Legendary Moments with the same line, once a shot. Shows already
  saved keep theirs.
- **Bill after a bonus volley**: no "Next volley" after the last one, and a leader's own shorter bonus shot is no defeat.
- **Result cards**: "530 ft short" beside two distances 531 apart (late and bonus volleys; the river's late heats too):
  the gap is the one between the numbers shown.
- A latecomer in a sample show no longer uses up a duck name for the real shows.
- Independent review found one regression in the first version (the cheer for passing the record or last winner's line
  would have fired while the duck was hidden, telling where it comes out) and a page-error count that missed part 8 of
  play.js. Both fixed. `eval/play.js` has three new checks (part 8), each failing on round 17's game, so GitHub runs them.
- **GitHub caught one of round 17's side effects**: at ten ducks the name tags stacked 1.42 steps up on average (limit 1.4;
  main 1.37 there). Finished ducks used to be behind the leaderboard, untagged; now they are in view, in wide tags with
  their times. While others still race only the podium's tags carry a time (every time is on the board): here 1.38 to 1.35,
  main 1.34. The glide and the camera's rest made no difference (five settings tried). Lesson: run race.js on the last
  tweak too, not on the copy before it.

### Session 11, round 19 (2026-12-25): your own name, whole
Toured what recent rounds had not: Christmas, all seasons, weathers and house rules in both games, a marathon, results,
panorama, Waddle of Fame, roster, settings, phone. Pacing measured: no dead air worth a change. What stood out, all of it
about finding yourself:
- **Ordinary names were cut short** where they matter most: on six in ten arrows for a duck off the top of the picture
  (the arrow is all there is to see of it), on six in ten river panorama tags, in the results list, on Bill's pick's tag
  and river row, on landing call-outs and in the roster's boxes. Old fixed widths; every one now holds a first and last
  name of 17 letters. Longer names still give way before a distance does.
- **A message in flight covered the race**: pressing T, M, N or R put it over "IN FRONT" and "CHASING ... to go". It now
  sits under them.
- **The header lagged behind the board**: a duck shot 200 to 400 ft clear, and for up to half a second the header, the
  counter and the crown still named the old leader. The half-second hold is for ducks neck and neck; a duck clear by 40 ft
  (the board's own rule) now counts after a tenth.
- `eval/play.js` part 8 has three new checks, each failing on round 18's game. Distances and flight frames identical.
- Independent review caught a regression in the first version: the roster's smaller print for longer names also won on
  phones (38 to 22 px, where every name already fitted), and the new check could not see a cut name with words before it
  ("IN FRONT: Kath..."). Both fixed and guarded (the phone's roster is opened too, every place must show some names). With
  Bonus Ammo on the roster is tight; ordinary names now fit there too, in smaller print. Lesson: the harness's `device` takes a
  Playwright device object, not its name; with a name it quietly opens a desktop page.
- **GitHub caught the bigger mistake: the game embeds no font.** Widths were set by this container's Inter; GitHub's
  machine draws names about 10% wider (DejaVu Sans Bold), and there names were still cut. Real screens have their own
  (Segoe UI Black, Arial Rounded, SF Rounded). Every width is now set by the wide font, and where a box cannot grow the
  name shrinks only as far as it must (measured, not by letters). `openGame({ font })` plays the game in a named font,
  `node eval/names.js train 3 "DejaVu Sans"` measures it, and the play.js check plays both. In that font: old 2,014 cuts
  in 7 shows, now 0 (held-out 0). Lesson: any layout number tuned here needs a look in the wide font too.
- Left alone: in turbo a reign in front can now last a third of a second (3 in 20 shows; real overtakes); wider arrows
  lie over a duck a little more often with 38-letter names at forty ducks.

### Session 12, round 20 (2026-12-25): cheer them on
Toured both games from the title to the crowning asking what the host can do in each phase. In the longest one, the
flight, the big red button said IN FLIGHT and did nothing, for half a minute in the cannon and a minute on the river;
and only the river let anybody pick a duck to watch.
- **CHEER!** The big button (and Space) cheers while ducks are out, in all three modes: "GO, SAM!" by the player's first
  name (the whole name when two share it), hearts, the duck's quack, a bit of crowd. The cheers go round the flock,
  every tenth is a roar with confetti, and Bill has six lines about it (once a flight, when he has nothing better).
  `Big.enabled` stays false in flight: nothing that presses only a live button sees a difference.
- **Follow a duck in the cannon game too:** a click or tap on a duck, its tag, its edge arrow or its board row. A ring,
  its tag always up, every cheer, a call-out and a word from Bill when it lands. The camera is left alone: in the
  cannon it tells the whole flock's story.
- **Only noise:** the same distances and times with 60 to 120 cheers a flight as with none, in every mode.
- **A host still hammering Space as the last duck lands** used to be harmless (a dead button). Now those presses are
  swallowed until they pause for 0.9 s, or for 1.5 s at the most, so the winner's card is not skipped by accident.
- Independent review found nine things; all fixed. The big one: call-outs were placed afresh every frame and **jumped up
  to 557 px** (about 100 jumps in 700 frames) in a tight flock. A cheer now keeps its place beside its duck, moves only
  after something has covered it for 0.3 s, and glides there: 0 jumps. Also: the self test in mid-flight left the button
  dead; cheers crowded out event call-outs (events now get their place first); the follow tip could show on the title;
  long names lost their last word; a slow click on a moving duck was lost on the river (an old one); a mouse at rest kept
  pointing at a duck long gone. Two of the new checks did not prove what they said and were rewritten (each now fails
  on the version before the fix).
- The scorecard caught one more: the cannon's name tags became buttons 12 px high on a phone. On a touch screen a tag now
  takes a finger within 25 px, on the river too (drawn as before). Everything else on the scorecard is unchanged, frame
  time included (40 ducks, alternating with round 19: 27.4 ms before, 26.8 ms after).
- Lesson: judge anything that is placed every frame by its frame-to-frame movement, not by screenshots.

### Session 13, round 21 (2026-12-27): names that hold still

Asked for: another round of improvements. Found by drawing every frame and measuring how far each name tag moved
*beside its duck*: tags were laid out from scratch each frame, so in a 12-duck cannon show about 20 tags a second
hopped to another place (10 of them by more than 40 px), 11 a second on an 8-duck river. In a 30-duck show 60 to 70
names came and went in under half a second.

- **Tags** (`settleTags`, `tagGlide`): one stack that keeps its order while two ducks swing past each other, gives way
  gradually as a neighbour drifts in, and slides down as a whole under the header (it used to flip tags below the
  duck). When a tag does change place it glides there. In a big field a name comes up only once there is room for it.
- **Call-outs** (`calloutY`): each keeps its place beside its duck, moves only when something is in the way, and gives
  way to the ones already up.
- **The "click a duck to follow it" tip and "Following ..."** sit under Bill's bar on a computer, not over the ducks.
- Kept as it was: who wears a name and when; every distance, time and result (7 setups compared, identical).

Rejected on the way: remembering each tag's step and gliding between steps (names over each other 0.72 pairs a frame);
flipping tags under the duck near the header (more restless). The price of gliding: two tags that swap places cross for
a moment, 0.2% of the time a river tag is up with twelve ducks, 1% to 2.1% with forty. `race.js` used to allow no crossing at all; it now fails a tag
that stays over another for more than 0.4 s, and more than 4% crossing in all.

Independent review: no blocker, 8 findings, all acted on (and re-measured in its own scenarios: missing lines 101 -> 0;
a tag over its own duck at most 0.5 s, in passing, was 1.6 s; at a card 14 of 5,047 tags drawn -> 0). A tag pushed below its duck had lost the line that says whose
it is; river tags could touch the progress card; a tag could stop right on top of its own duck; a gliding tag could
pass under a card; call-outs overlapped too long and had no lower limit; the low message outlived the show; the check
skipped the river's header. The suites then found glides starting over at low frame rates (a jump was counted in px
per drawn frame, now per second).

The forty-duck river check failed on GitHub twice, and here: two tags travelled one over the other for up to 0.55 s.
The first fix (the tag with less way to go waits) treated a symptom. The cause: a jump was measured only beside the
duck, so a duck bouncing past a tag that stood still on the screen started a new glide every frame. A jump now has to be
one on the screen too. Over 14 forty-duck races, two fonts: no crossing over 0.28 s. Lesson: on a failure at the edge of
a limit, log the frames before touching the limit or the tuning.

Frame time (40 ducks, alternating with `main`, three runs each): 34.1 ms before, 34.8 after, within the noise.

Left alone: the arrow chips at the edge of a 30-duck show still hop now and then (46 in 18 s).

## Playtest notes
(None yet. Add what the owner says after trying it, with dates.)

## Trials
| Trial | Switch | Built | What to compare | Verdict |
|---|---|---|---|---|
| sideways | add `?try=sideways` to the link, phone held upright | session 4 | the show turned to fill an upright phone (rotation lock on or off) vs. the strip with the "turn sideways" note | open |
| previously | add `?try=previously` to the link; needs a real (not practice) show finished before | round 10 | the reveal opening with "Last time on Duck Duck BOOM!" and the last show's best story vs. "Let's meet today's ducks!" | open |
| bigtext | add `?try=bigtext` to the link on a phone (a screen or window narrower than about 1,056 px also gets it) | round 11; the reveal and the crowning in round 12 | the players' names readable on a phone: the board, tags and chips mid-show, the reveal cards, the podium and the list of everyone else (six to a page) vs. today's small names; the ducks' own names stay small | open |
| everyname | add `?try=everyname` to the link (both can be on: `?try=everyname,bigtext`), then open Panorama after a cannon show | round 14 | every player's name on the panorama's flags where it fits (the pack in the middle gets tall poles; 12 ducks: 98% named, 40 ducks: 58%) vs. today's top five and last place only | owner, 2026-12-18: keep it as a trial (off by default); don't ask again unless something changes |

## Decisions for me
1. **Closer finishes?** (tension) The distance spread is long-tailed (p90 ≈ 2,700 ft, p99 ≈ 4,400 ft), so the winner
   of a 12-duck show wins by a median 523 ft and only 30% of finishes are within 10%. Narrowing the tail (for
   example, capping how far one boost can carry a duck) would make more finishes close, but it changes the flight
   sim: old pond records and the Waddle of Fame's top 10 would no longer be comparable. My recommendation: leave it;
   the race already has lead changes (3.3 a show) and the chase. Tell me if close finishes matter more to you.
2. **Any decision for the audience?** The game is deliberately pure luck. Adding a choice (say, each player picks a
   launch angle) would add skill but undo the fairness that makes it work for a team call. Recommendation: no.
