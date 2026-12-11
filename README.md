<p align="center">
  <img src="assets/diya.gif" alt="A diya being lit" width="400">
</p>

<h1 align="center">Kaizen</h1>

<p align="center">
  <em>See your days clearly. Understand what shapes them.<br>
  Choose your next small step deliberately, without shame.</em>
</p>

<p align="center">
  <a href="https://hhrishikeshh.github.io/Kaizen/"><b>Open Kaizen →</b></a>
  &nbsp;·&nbsp; desktop Chrome &nbsp;·&nbsp; your data stays in a folder on your computer
</p>

---

Kaizen is a quiet nightly ritual. You light a diya, close the day at whatever depth fits, and once a week you look back at what happened. There are no streaks, scores or notifications. Nothing is sent to a server.

The diya does not fight the dark. It burns, steadily, and the dark recedes. Kaizen works the same way: you don't fight your habits, you watch them honestly, and over time they lose their hold.

## What Kaizen is, and isn't

| Kaizen is | Kaizen isn't |
|---|---|
| A few minutes each night to close the day | A habit tracker with streaks |
| A weekly look back at your own words | A productivity dashboard or a score |
| Local files in a folder you choose | A cloud service holding your journal |
| An optional handoff to an AI you choose, by copy and paste | A chatbot inside the app |
| A practice for reflection | Therapy, diagnosis or crisis support |

## The rhythm

<p align="center">
  <img src="docs/images/cycle.svg" alt="The Kaizen cycle: Observe, Understand and Align, Act, Review" width="760">
</p>

| When | Where | What you do |
|---|---|---|
| **Every night**, about 6 min | **Home** | Light the diya. Pick a mood, tap what you tended to and any precept slips, three good things, one question, tomorrow's one thing. Then **Rest now**. On a hard night, **Let today pass**: a mood and one good thing, about a minute, and the day still counts. |
| **Each week** | **Plan** | Set a few intentions for each day. They appear on Home as a compass, not a to-do list. |
| **Sunday** | **Sunday** | See your week as counts and charts. Optionally copy a redacted week to an AI once; it returns one structured document (no chat), which you paste back and see as findings. |
| **Each season** | **Growth** | Monthly, quarterly, half-year and yearly reviews, each built on the ones before it. |

## Getting the most from it

- **Closing is the practice.** A close with nothing filled in is a complete, valid day. Writing, moods and habits are optional depth.
- **Log what you did, not what you hoped.** An unlogged habit means *unknown*, not failure.
- **Don't skip Sundays if you want the long view.** The Sunday page opens on Sundays. A month's review unlocks after **four completed Sunday sessions** in that month, and the seasonal reviews build on the monthly ones.
- **Read the Sunday text before you copy it.** Emails, links, handles and long numbers are hidden automatically; tap suggested names to hide them. Precept notes and who you were with never leave the device. "See exactly what will be copied" shows every word.
- **Back up.** *Settings → Download backup* gives you a ZIP of everything. Your folder is the only copy.
- **Come back without guilt.** There's no backlog to catch up on. Open the app and close tonight.

## Your data stays yours

- **Local-first.** Kaizen stores plain JSON files in a folder you choose, through Chrome's File System Access API. The app makes no network requests with your data. There's no account, server or analytics.
- **You can read everything.** Daily entries live in `YYYY/MM/`, weekly plans and summaries in `YYYY/`, and AI notes in `AI_notes/`. All are ordinary files.
- **AI is manual and optional.** Nothing reaches an AI unless you copy it and paste it yourself. Every package tells the AI it is *"a careful, curious reflection partner, not a therapist or teacher"*, that a missing record can mean rest, illness or simply not logging, and to point you to real support if you describe a risk of harm.
- **Moving computers:** unzip a backup and choose that folder in *Settings*.

## Getting started

1. Open **<https://hhrishikeshh.github.io/Kaizen/>** in **desktop Chrome**. Other browsers show a notice, because they don't support choosing a folder.
2. Read the welcome, then **choose a folder** for your records. An empty folder or an unzipped backup both work.
3. Watch the diya light, and close your first day.

**On a phone:** open the link in Chrome and choose *Install app* (or *Add to Home screen*) from the menu. Kaizen then opens fullscreen from its own icon and works with no network. Install *before* your first night: on some phones (iPhone, at least) the installed app keeps its own storage, separate from the browser. If you already have entries in the browser, use *Back up now* first and restore the ZIP in the installed app.

<p align="center">
  <img src="docs/images/diya.jpg" alt="A clay diya glowing on a stone pedestal" width="70%">
</p>

## Where it's going

Kaizen is being reshaped around one promise: help you see clearly and act deliberately, in a way you increasingly carry yourself. The next steps, in order:

1. **Visible AI notes.** Everything an AI wrote about you, shown in the app.
2. **Choose what to share.** A preview of each package, private days, and journals opted in one day at a time.
3. **Daily depths and rest.** A quiet close, a quick close or a deep one. ("Let today pass" is built.)
4. **A self-led weekly review.** It works without AI, from Sunday through the following Saturday.
5. **One small experiment a week.** An "if … then I will …" step, reviewed the next week without a grade.

The reasoning and the decisions behind it are in [`docs/product-foundation.md`](docs/product-foundation.md).

## For developers

React 18 + Vite, no backend.

```bash
npm install
npm run dev        # local dev server
npm test           # unit tests in three timezones (Asia/Kolkata, America/Los_Angeles, Pacific/Auckland)
npm run build      # production build to dist/
```

- **CI** runs the tests and the build on every pull request and every push to `main`.
- **Deploy:** every push to `main` publishes to GitHub Pages.
- **Docs:** [`docs/product-foundation.md`](docs/product-foundation.md) covers the philosophy, roadmap and decisions. [`docs/date-handling.md`](docs/date-handling.md) covers local dates, ISO weeks and legacy week files.

---

<p align="center"><em>The diya is lit. When you're ready, sit down and close the day.</em></p>
