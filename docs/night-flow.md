# Night flow

The nightly ritual is 95% of what Kaizen does, so it is one thing per screen, fullscreen, phone-first, with no AI and no network.

| # | Screen | Input | Why |
|---|---|---|---|
| 0 | Settle | Date, quote, diya. `Begin` is tappable immediately. | Set the mood without making anyone wait. |
| 1 | Mood | One tap (at peace, grateful, unclear, unsettled, heavy) or your own word. Auto-advances. | Cheapest possible check-in; feeds Sunday charts. |
| 2 | Tend | Tap what you tended to (nourishment, movement, reading, stillness) plus any weekly intentions. | Habit log in a few taps. |
| 3 | Three good things | Up to three short lines, all optional. | Gratitude-style prompt; modest evidence. |
| 4 | Reflect | One question chosen from tonight's mood (`src/utils/nightQuestions.js`). | Asks something that fits the state you are in. |
| 5 | Tomorrow | One thing, plus optional "If ___, then I will ___". `Rest now` closes the day. | If-then plans have the strongest evidence of the lot. |

## Precepts (in Tend)
Under the habits, the five precepts (abstain from killing, stealing, sexual misconduct, false speech, intoxicants) show as kept. Tapping one marks a slip, opens an optional plain-text note, and shows one line from a small hand-written self-compassion bank (`src/utils/precepts.js`). Tap again to undo. Slips are dashed outlines, never red; no counts on night screens. Nothing slipped = one tap on `Next`.

## Let today pass (bad-night path)
A quiet "Let today pass" link sits under the moods. It runs **settle → mood → one good thing → rest**, about a minute. The day is saved as complete (`sessionComplete: true`) with `minimal: true`, so Home, Plan, Growth and Sunday count it as a full day. "Full night instead" switches back. There is no copy about what was skipped.

## Question rules
- Hand-written, deterministic, offline. Same mood and day give the same question.
- Heavy, unsettled or unclear nights get "set it down" questions, never repeated "why".
- Custom mood words fall back to the daily prompt rotation.

## Data (daily entry JSON)
New fields: `minimal: boolean` (true for a "let today pass" night; its one good thing is `threeGood[0]`), `precepts: { killing, stealing, sexual, speech, intoxicants: { kept: boolean, note?: string } }` (written when Tend is passed; absent means not recorded, e.g. older entries and "let today pass" nights), `threeGood: string[3]`, `tomorrow: { thing, ifCue, thenAction }`. The reflection answer still lives in `journal.entry` with the chosen question in `journal.prompt`, so weekly summaries and AI packages are unchanged. Older files gain the new fields with defaults on load.

## Not in the night flow any more
Habit notes, pages and minutes; the closing word; the last-week reflection card; week dots. Components are still in the repo.
