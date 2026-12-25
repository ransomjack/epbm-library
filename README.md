# EPBM Library

**Live site: [library.abhinavroy.us](https://library.abhinavroy.us)**

EPBM Library holds the class notes from the Executive Programme in Business Management at IIM Calcutta (EPBM-32), turned into one online book per subject. Each class session is a chapter. Every chapter keeps the professor's examples and the class discussion, and adds diagrams and short exercises you can try in the browser. Each subject also has a practice-question set and a downloadable PDF.

You can read without an account. As a guest, your shelf stays in your browser. If you sign in, the library saves your name, email, reading progress, bookmarks, highlights, new quiz results and Smart revision progress to your account. The editor can see your name, email and reading progress. Display preferences and the name on your quiz score card stay in your browser.

---

## Contents

- [What's inside](#whats-inside)
- [Features](#features)
- [How it was built](#how-it-was-built)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [How the content works](#how-the-content-works)
- [Interactive components](#interactive-components)
- [Practice questions](#practice-questions)
- [Sharing](#sharing)
- [Run it locally](#run-it-locally)
- [Deployment](#deployment)
- [Testing and checks](#testing-and-checks)
- [Adding a new subject](#adding-a-new-subject)
- [Content principles](#content-principles)
- [Editor](#editor)
- [Licence](#licence)

---

## What's inside

| Subject | Chapters | Practice questions |
|---|---:|---:|
| Global Political Economy | 4 | 96 |
| Business Decision Making | 8 | 327 |
| Market Economies & Macroeconomic Policies | 9 | 217 |
| Financial Reporting & Cost Accounting | 5 | 315 |
| Leadership and People Skills | 5 | 318 |
| Operational Excellence | 6 | 199 |
| Digital Transformation | 7 | 130 |
| Marketing Management | 16 | 302 |
| AI/ML and Business Analytics | 13 | 155 |
| **Total** | **73** | **2,059** |

That adds up to 246 interactive exercises across the nine books, covering every module of the programme.

Every book ends with a **Quick Reference** chapter: the formulas, frameworks and one-line summaries from the whole subject in one place.

## Features

**Reading**
- One book per subject, following the class sessions in the order they were taught. Where a session is long, it is split into parts, and the subject page groups the parts under their session.
- Each chapter opens with a short summary and closes with its key takeaways.
- Reading time and the number of exercises are shown for every chapter.
- Choose from Light, Sepia, Night, Dark and Black themes, adjust text size, and switch between serif and sans-serif type. Chapters also offer relaxed line spacing.
- **Focus mode** centres the chapter and hides the sidebar, floating controls and sharing prompts. Use Display to switch views or press Escape to leave focus mode. The browser remembers the view across chapters.
- Reading progress is remembered: finished chapters are ticked, each subject shows how many chapters you've read, and the home page offers "Continue reading" with the next chapter to open.
- **Your place is kept.** The library remembers the line where you stopped in every chapter. Come back and it offers "Continue from there"; the Continue cards on the home page, the subject page and your shelf take you straight to the spot.
- **Reader accounts (optional).** Sign in with an emailed 6-digit code or one-tap link, no password. Your place, finished chapters, bookmarks and highlights then sync across devices. Signing out takes the shelf off that device; Delete my account on the shelf removes everything saved on the server.
- **Bookmarks.** A bookmark button sits beside every section heading. Bookmarked sections are flagged in the section list and collected on your shelf.
- **Highlights.** Select a sentence and tap Highlight. Highlights reappear whenever you reopen the chapter, and can be copied out together from your shelf.
- **Your shelf** (`/shelf/`): one page with the books you have opened, where you stopped in each, your bookmarks and your highlights. Every book, bookmark and highlight has its own Remove button, and every removal (including "Clear my shelf") can be undone for a few seconds.
- **Reading bar on phones:** scroll up a little and a bar appears with the section list, a bookmark button, how far you are and roughly how many minutes are left.
- The shelf shows sync status. Signing out waits for the server to confirm the save and logout before clearing this device’s shelf. A failed request leaves the local copy in place.
- Full-text search across every chapter: any word or phrase, from any paragraph, table, diagram or exercise. Each result opens the exact section where the words appear, with a short highlighted snippet. Exact matches come first; if there are none, close matches are shown. The search icon in the header opens it from any page.
- A short "Thought for today" on the home page: a two-line nudge to keep reading, which changes every day (Indian time).
- A downloadable PDF of the full notes for each subject.

**Study tools on the shelf**

- **Progress** shows the share of chapters finished across the library. Expand the subject list for individual totals. Partly read chapters retain their reading position.
- **Revise** brings bookmarks and highlighted passages together, newest first. Filter by subject and open the original section from each card.
- **Exam mode** is available under Practice & exams on each subject (`/<subject>/quiz/?mode=exam`). Choose 5, 15 or 30 questions and 5–60 minutes. The default is 15 questions in 15 minutes. A shuffled mix covers different topics. Skip, change or review answers before submission. A reload in the same tab restores the original deadline and selections when session storage is available. Each correct answer earns one point. Incorrect and unanswered questions earn zero. The quiz automatically scores at the deadline, or on return if the page was suspended. Explanations appear after submission. This is a self-assessment, with no proctoring or server-side grading.
- **Smart revision** is available on each quiz (`?mode=revision`) and under Shelf → Revise. It uses the latest outcome per question from signed-in devices or the current guest browser. A correct retry retires the mistake. A standard round selects up to ten unresolved mistakes and unseen questions from weaker topics. The exam result shortcut targets that exam’s unresolved misses. Older history without question IDs informs topic selection only. With no targeted questions, the reader can start a five-question mixed round. Previously downloaded books need an update to pick up these changes.
- **Quiz history** keeps the latest 100 attempts per account or guest browser. Choose Continue on an unfinished practice set or revision round to return to the next question. Practice and revision update after each answer. Exams are recorded only when graded. The three topics with the lowest accuracy among missed topics link to their question sets. Guest and signed-in attempts are separate. Sign-out waits for outstanding changes before clearing the signed-in copy on this device. Scores are excluded from editor reports. Older device-only attempts remain local unless the reader chooses Add earlier attempts before signing out.
- **Offline** saves one subject at a time, including chapters and practice questions. Use Update to refresh a copy or Remove to free space. Browser storage limits apply. Full-library search, account actions and PDF downloads require a connection. Offline changes to a signed-in shelf sync once connected again.

**Learning by doing**
- **Decide:** a scenario from class with two or three options. Pick one and see why it's right or wrong.
- **Sort:** classify a set of items (for example, motivator or hygiene factor) and get feedback on each.
- **Calculators:** sliders for the models taught in class, such as AI token cost, temperature, break-even, EOQ, the newsvendor model, Little's Law, queues, confidence intervals, regression, Bayes, real interest rates, CPI and hedging.
- **Visual explainers:** decision trees, flows, value chains, quadrants, timelines, waterfalls and similar diagrams built in code, so they stay sharp on any screen.

**Practice and sharing**
- A practice-question page for every subject, split into sections, with an explanation for every answer.
- At the end, readers can add their name and share their score as an image card to WhatsApp or LinkedIn, or copy the message.
- Every subject page and chapter has its own WhatsApp, LinkedIn and copy-link buttons.
- Every subject has its own preview image, so shared links look right on WhatsApp and LinkedIn.

## How it was built

1. **Notes first.** Abhinav wrote detailed master notes for every subject during the programme. They are the single source for the site.
2. **Notes to chapters.** The master notes were restructured into chapters with Claude (Anthropic's AI assistant). The aim was easier reading, not a shorter summary: every topic taught in class is kept, with its narrative, classroom examples and worked numbers.
3. **Exercises added.** Where a concept is easier to learn by trying, a Decide, Sort or calculator exercise was added next to it.
4. **Checked against the source.** Each subject was checked against its master notes so that nothing taught in class was dropped. Worked numbers were recalculated and recent-news examples were checked against public sources. Anything that couldn't be verified was left out.
5. **Tested.** Every page was tested on phone, tablet and desktop widths before release (see [Testing and checks](#testing-and-checks)).

Most of the code and the chapter layout were written with Claude. The notes, the subject matter and the editorial decisions are Abhinav's.

## Tech stack

| Part | Choice | Why |
|---|---|---|
| Framework | [Astro 5](https://astro.build) | Builds plain static HTML, so pages are fast and there's no server to run |
| Content | [MDX](https://mdxjs.com) | Chapters are written as Markdown, with interactive components placed inline |
| Interactivity | Small inline scripts in each component | No front-end framework is needed, so very little JavaScript is shipped |
| Styling | Plain CSS with custom properties | Makes theming (light, sepia, dark) and text sizing simple |
| Fonts | Literata (reading) and Inter (interface) | Easy to read in long passages |
| Hosting | Cloudflare Pages | Free, global CDN, and deploys automatically from GitHub |
| Search | [Pagefind](https://pagefind.app) | Indexes every word at build time and loads only the small parts of the index each search needs, so search stays fast with no server |
| Preview images | Python + Playwright (`scripts/make_og.py`) | Renders the 1200×630 share image for each subject |

The optional account features use Cloudflare Pages Functions and D1. There is no analytics script.

## Project structure

```
epbm-library/
├── astro.config.mjs          Site URL and MDX integration
├── public/
│   ├── _redirects            Cloudflare redirects for renamed pages
│   ├── robots.txt
│   ├── favicon.svg
│   ├── img/                  Editor photo
│   ├── og/                   Share preview image for each subject
│   └── pdf/                  Downloadable master notes, one per subject
├── scripts/
│   ├── make_og.py            Generates the preview images in public/og/
│   └── search-index.mjs      Builds the full-text search index after the site is built
└── src/
    ├── books/<subject>/      The chapters: NN-chapter-name.mdx
    ├── components/
    │   ├── Cover.astro       Book cover shown on the home page
    │   ├── Share.astro       WhatsApp / LinkedIn / copy-link row
    │   ├── Reader.astro      Resume-where-you-stopped, bookmarks, highlights and the phone reading bar
    │   └── d/                85 diagram, exercise and calculator components
    ├── data/
    │   ├── daily.js          The "Thought for today" lines, one per day in rotation
    │   ├── subjects.js       Subject list, order, colours, blurbs, PDF and image paths
    │   └── quiz/<subject>.json   Practice questions
    ├── layouts/Base.astro    Page shell: header, reading settings, footer, reading progress
    ├── lib/books.js          Loads chapters, reading time and exercise counts
    ├── pages/
    │   ├── index.astro       Home page with search and the bookshelf
    │   ├── shelf.astro       Your shelf: where you stopped, bookmarks and highlights (read from the browser)
    │   ├── editor.astro      About the editor
    │   ├── [subject]/index.astro     Subject page (table of contents)
    │   ├── [subject]/[chapter].astro Chapter page
    │   ├── [subject]/quiz.astro      Practice, exams, smart revision and score cards
    │   └── sitemap.xml.js
    └── styles/diagrams.css   Shared styles for the components
```

## How the content works

Each chapter is one MDX file in `src/books/<subject-slug>/`. The number in the file name sets the order, and the rest of the name becomes the URL:

```
src/books/operational-excellence/03-inventory.mdx
→ https://library.abhinavroy.us/operational-excellence/inventory/
```

Every chapter starts with frontmatter:

```yaml
---
title: Make-to-Stock, Make-to-Order and Inventory
kicker: Session 3
order: 3
source: "Session by Prof. Balram Avittathur · Operational Excellence"
description: "One or two sentences, used for search results and link previews."
takeaways:
  - "Most of what we consume is made to stock, because capital demands high utilisation."
  - "Lot size follows holding cost. Safety stock follows supply risk."
---
```

The body is ordinary Markdown with components imported where needed:

```mdx
import Decide from '../../components/d/Decide.astro';

## The bottleneck

Output is set by the slowest step...

<Decide q="A vendor offers software that speeds up every other step by 30%. Do you buy it?" options={[
  { label: 'Yes. Faster steps mean more output.', why: 'Work just piles up in front of the bottleneck.' },
  { label: 'No. Fix the approval step first.', good: true, why: 'Capacity added anywhere except the bottleneck is wasted.' },
]} />
```

A subject appears as a book on the home page as soon as its folder has at least one chapter. Until then it shows as "Coming soon".

## Interactive components

All 85 live in `src/components/d/`. The main types:

| Type | Examples | Use |
|---|---|---|
| Exercises | `Decide`, `Sort` | Apply a concept to a scenario and get instant feedback |
| Calculators | `TokenCalc`, `TempCalc`, `MeaningCalc`, `ErrorCalc`, `RubricCalc`, `WaitCalc`, `GateCalc`, `ValueCalc`, `BreakEven`, `EoqCalc`, `Newsvendor`, `LittleCalc`, `QueueCalc`, `CiCalc`, `RegCalc`, `BayesCalc`, `RealRate`, `CpiCalc`, `HedgeCalc`, `ClvCalc`, `BonusCalc`, `DistCalc`, `StallCalc` | Move the sliders and watch the model respond |
| Diagrams | `Fig`, `Flow`, `Steps`, `Tree`, `Quad`, `Bars`, `Timeline`, `Waterfall`, `Pyramid`, `ValueChain`, `Scatter`, `LifeCycle`, `Circles3`, `CumProfit` | Explain structure, sequence or comparison |
| Layout | `Cards`, `Tabs` | Group related ideas without long lists |

Each component is self-contained: its own markup, styles and a few lines of script. Nothing is loaded from outside the site except the fonts.

## Practice questions

Questions live in `src/data/quiz/<subject-slug>.json`:

```json
{
  "title": "Operational Excellence",
  "sections": [
    {
      "name": "Process analysis",
      "questions": [
        {
          "tag": "Session 2",
          "q": "Where does extra capacity raise a process's output?",
          "options": ["At any step", "At the bottleneck", "At the first step", "At the last step"],
          "answer": 1,
          "why": "Output is set by the bottleneck, so only capacity added there raises it."
        }
      ]
    }
  ]
}
```

`answer` is the zero-based index of the correct option. Readers can take all the questions or one section at a time.

## Sharing

Sharing is built to help the site spread without asking anyone to sign up.

- **Subject and chapter pages:** a share row with WhatsApp, LinkedIn and Copy link, with a pre-written message.
- **Practice score:** at the end of a quiz, the reader can type their name and the site draws a score card image (1200×630) in the browser. On phones the card can be shared straight to WhatsApp or any app. On desktop it can be downloaded and attached to a LinkedIn post. The name is stored only in that browser.
- **Tracking:** shared links carry `utm_source` and `utm_medium=score-share` tags, so visits from shares can be counted later if web analytics is turned on in Cloudflare.

## Run it locally

You need Node.js 22 (see `.nvmrc`).

```bash
git clone https://github.com/ransomjack/epbm-library.git
cd epbm-library
npm install
npm run dev        # local preview at http://localhost:4321
npm run build      # static site in dist/, plus the search index in dist/pagefind/
npm run preview    # serve the built site
```

To regenerate the share preview images after changing a subject's title or question count:

```bash
pip install playwright && playwright install chromium
python3 scripts/make_og.py
```

## Deployment

The site is hosted on **Cloudflare Pages**, connected to this repository.

- Every push to `main` triggers a build (`npm run build`, which builds the pages and then the search index), and Cloudflare publishes `dist/` worldwide in about two minutes.
- The custom domain `library.abhinavroy.us` points to the Pages project.
- Use only `library.abhinavroy.us` for the live library. Guest reading progress stays in the browser on this origin.
- Renamed or removed pages are redirected through `public/_redirects`, so old links keep working.
- `sitemap.xml` and `robots.txt` are generated so search engines can index every chapter.

### Reader accounts: one-time setup

Accounts run on Cloudflare Pages Functions (`functions/api/`) with a D1 database. Until the steps below are done, sign-in stays hidden and the site works exactly as before.

1. **Database.** Cloudflare dashboard → Storage & Databases → D1 → Create database, name it `epbm-library`. The tables are created automatically on first use (`server/lib.js` holds the schema).
2. **Bind it.** Workers & Pages → the library's Pages project → Settings → Bindings → Add → D1 database. Variable name `DB`, database `epbm-library`. Do this for Production (and Preview if you want to test on preview links).
3. **Email.** Create a free account at resend.com, add the domain `abhinavroy.us` and add the DNS records it shows (Resend can add them to Cloudflare for you). Create an API key.
4. **Variables.** Pages project → Settings → Variables and Secrets:
   - `RESEND_API_KEY` (type: Secret): the Resend key
   - `MAIL_FROM`: `EPBM Library <library@abhinavroy.us>`
   - `ADMIN_EMAILS`: your email (comma-separate if more than one). These accounts can open `/readers/`.
5. **Redeploy** (Deployments → Retry deployment, or push any commit) so the new bindings take effect.

`/readers/` is the editor's page: every signed-in reader, when they were last active, chapters finished, where they are now, a chapter-by-chapter view and a CSV download. It is not linked anywhere and is not indexed.

How sync works: the browser keeps its own copy as before; when signed in, changes are sent a few seconds later (and when the tab is closed), and each page load fetches the account copy. Both copies are merged item by item in `src/lib/sync-merge.js`, which the browser and the server share: the newer version of anything wins, and anything removed stays removed on every device unless it is saved again (Undo on the shelf counts as saving again).

### Quiz sync

Signed-in devices use `GET` and `PUT /api/practice` with the existing session. A separate `practice_history` table is created on first database access. No manual migration is needed. Each account has a versioned row. Only changed attempts and clearing timestamps are submitted. Attempts include subject and topic summaries, question IDs, timestamps, correctness and the order for incomplete revision rounds. Raw answers, question text, live exam drafts and guest history stay out of this API. Account deletion removes the row.

Offline changes wait in the signed-in browser until reconnect. Opening the quiz or shelf, returning to the tab and reconnecting refresh the account copy. The same attempt ID is retained on resume. The furthest answered version wins, then the most recent update. Global and subject-specific clear times prevent old copies reappearing. Sign in on each device and update older offline books to use the new controls. Quiz sync is independent of the reading shelf.

For local testing: `npx wrangler pages dev dist --d1 DB=local --binding DEV_MAIL=log --binding ADMIN_EMAILS=you@example.com` prints sign-in codes in the terminal instead of emailing them. Never set `DEV_MAIL` on the live site.

## Testing and checks

Use Node 22.13+ for the in-memory SQLite API tests. Run `npm run build` followed by `node --test tests/*.test.mjs` to check sign-out behaviour, quiz history and the offline manifest. Test offline mode on HTTPS or localhost with a production build. The browser registers the worker only after a reader requests an offline copy. The worker uses the network first and falls back to saved public pages and assets. It ignores API and account routes.

Before each release the whole site was checked with a headless browser (Playwright):

- All 94 pages at fourteen widths from 320 to 1280 px: every page loads, nothing overflows sideways, and no script errors appear.
- The reading features are run on all 73 chapters at phone and desktop widths: bookmark a section, highlight a paragraph, stop part-way, leave, come back, and confirm the bookmark and highlight are restored and "Continue from there" lands within a few lines of where the reader stopped.
- Every Decide and Sort exercise is clicked through to confirm it responds.
- Every calculator slider is pushed to its minimum, middle and maximum to confirm no result breaks (no "NaN"), and calculator results are checked against the worked examples in the notes.
- Every internal link is checked.
- Every practice question is validated: it has options, a correct answer in range and an explanation, and no question repeats another in the same subject.
- Search is tested with terms from deep inside chapters to confirm results open the right section. Page metadata and the sitemap are checked against every page, and no paragraph is repeated across chapters.
- Worked numbers in the chapters are recalculated.

## Adding a new subject

1. Add or update the subject in `src/data/subjects.js` (slug, colour, name, blurb, PDF path, preview image path).
2. Create `src/books/<slug>/` and add chapters as `01-name.mdx`, `02-name.mdx` and so on, ending with a Quick Reference chapter.
3. Add `src/data/quiz/<slug>.json` with the practice questions.
4. Put the master-notes PDF in `public/pdf/` and generate the preview image with `scripts/make_og.py`.
5. Run `npm run build` to check it, then push to `main`.

## Content principles

- **Nothing taught in class is dropped.** The site reorganises the notes for reading; it doesn't cut them down.
- **Plain English.** Short sentences, terms explained when they first appear, examples before formulas.
- **The classroom stays in.** Professors' examples, case discussions and questions from batchmates are kept, because that is where most of the learning happened.
- **Own notes only.** The site contains Abhinav's notes and nothing else. Faculty slides, case PDFs, readings and spreadsheets are not published here.
- **Checked facts.** Recent-news examples are kept only if they can be verified from public sources.
- **No exam framing.** The books are for understanding the subject, not for spotting exam questions.

## Editor

Edited by **Abhinav Roy**, EPBM-32, IIM Calcutta. Abhinav works in OT/ICS cybersecurity.

More about the editor: [library.abhinavroy.us/editor](https://library.abhinavroy.us/editor/)

These are personal class notes, shared to help batchmates and anyone studying the same topics. If you spot a mistake, please get in touch through the editor page.

## Licence

The **code** (layouts, pages, components, styles, scripts and configuration) is released under the [MIT License](LICENSE), so you're welcome to reuse it for your own notes site.

The **notes content** (the chapters in `src/books/`, the practice questions in `src/data/quiz/`, the PDFs and the images) is © 2026 Abhinav Roy, all rights reserved. You're welcome to read it and link to it, but please ask before copying or republishing it.
