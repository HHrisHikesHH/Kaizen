# Sunday flow

Sunday is the one time AI is involved, and the app never talks to it. The person carries text across by hand.

| Step | Screen | What happens |
|---|---|---|
| 0 | (any step) | If 3 or more of the last 7 local days were closed with the mood "heavy", one plain line: talk to someone you trust, or Tele-MANAS at 14416 (free, 24 hours). Sunday only, never at night, never a score. |
| 1 | Review | Mark which of each day's one thing was done. Hide names (tap suggestions or type words). Emails, links, @handles and 5+ digit numbers are hidden automatically. "See exactly what will be copied" shows the full text. |
| 2 | Copy | `Copy for your AI` puts a strict prompt plus the redacted week on the clipboard. |
| 3 | Paste | The AI's reply (one JSON object) is pasted back and validated. |
| 4 | Findings | App-drawn charts from local data: mood, trainings (kept / to return to, notes as your own text), tend, people and practice (strength, phone away, helped, read), minutes sat, bedtime with the average, tomorrow's one thing, who you helped, what you read. Then the AI's themes, patterns, gaps and next-week questions. `Close the week` ends it. |

`See my week without the AI` on the review step goes straight to the charts; nothing is copied. Counts are plain numbers: no scores, streaks, percentages or red.

## What leaves the device
Only what the person copies: per logged night `minimal` (short close), counts and flags for the newer fields (`preceptsToReturnTo` 0–5, `minutesSat`, `readSomething`, `strength`, `bedtime`, `helpedSomeone`, `phoneAwayTime`; never training notes, who was helped, who with, or the section text), the mood, what was tended, three good things, the reflection answer, tomorrow's one thing (+ if-then), weekly intentions, and the one-thing answers, all redacted. Unlogged nights are `{"day","logged":false}`. Nothing else, and no network calls.

## The AI's reply (untrusted)
`{"kaizen":"week-doc","version":1,"week":"YYYY-Www","themes":[{label,days}],"patterns":[],"gaps":[],"questionIds":[]}`

`src/utils/sunday/weekDoc.js` parses it as JSON only. It refuses another week or format, keeps known fields, caps counts (5/3/3/3) and lengths (40/200), strips control and bidi characters, and maps `questionIds` to Kaizen's own bank (`questionBank()`), so the AI never supplies question text. Everything renders as React text.

## Data
- Week document: `AI_notes/week-[WW]-[YYYY]-doc.json` (kept apart from the older `-notes.json` conversation files).
- Sunday state (`week-[WW]-sunday.json`) gains `step` and `oneThingDone` (map of the day the thing was set to true/false).
- Words to hide are remembered in `localStorage` (`kaizen-hide-words`), on this device only.
- The guide shows open for the first 3 weeks with a document, then collapses.

## Not changed
The old conversation package, monthly/quarterly/yearly packages and Growth page still use the previous notes format. Their code is untouched and no longer reachable from Sunday.
