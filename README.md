# Muse × MakeMyTrip — Goa Weekend (working MVP)

A static, offline prototype of the chat agent described in the AI PRD: **one chat** turns plain words into an exact read-back, shows **one MakeMyTrip travel + stay package** with taxes included, and books only after an **explicit "yes"** and payment.

> **Honesty note:** everything AI-related and everything MakeMyTrip-related here is **mocked** — there is no LLM call, no API key, no network request, no real payment and no real booking. The AI is a deterministic, rule-based parser in `app.js`; prices, flight numbers, PNRs and booking IDs are mock data computed in the browser. The product labels this in-app ("Demo · mock data", "MakeMyTrip · mock payment", "mock estimate", "mock IDs") and so does this README.

---

## Run it

**Open `index.html` in any modern browser** (Chrome, Safari, Firefox, Edge). No build step, no server, no install, no internet connection needed.

If you prefer a local URL: `python3 -m http.server 8000` inside this folder, then open <http://localhost:8000/>.

```
mvp/
├── index.html      markup, SVG icon sprite, text
├── styles.css      all styling, responsive + reduced-motion
├── app.js          mock AI parser, pricing, conversation state machine, DOM
├── tests/e2e.mjs   166 browser checks over headless Chrome (optional)
└── README.md       this file
```

---

## 5-minute demo path (maps to the PRD test cases)

Start with `index.html` fresh. The **Demo controls** panel on the right holds two one-shot switches for test case 5; leave them off until step 6–7.

| # | Do this | You should see | PRD test |
|---|---|---|---|
| 1 | Click the **"Weekend for 2"** starter (or type `Goa weekend for 2, Fri–Sun next week, beach stay, under ₹25,000`). | Read-back with exact dates; one package: *Casa Severina, Candolim*, **₹19,541 total incl. taxes** (flights ₹8,760 + stay ₹7,800 + 18% GST ₹2,981), ₹5,459 under budget, status *Waiting for your yes*. | 1 · Easy |
| 2 | Type **`sounds good`** (or `ok`). | Muse says that isn't a clear yes, **nothing is booked**, and the package is still waiting. Then click **"Yes, book this for ₹19,541"**. | Guardrail · explicit yes |
| 3 | In the mock payment dialog, click **"Pay ₹19,541 on MakeMyTrip"**. | Confirmation card with a mock **Booking ID** (`MMT-GOA-XXXXXX`), mock PNR, *Paid ₹19,541*, flights + stay itinerary; sidebar pill *Booked on MakeMyTrip*. | 1 · Easy |
| 4 | Click **Start over**. Click the **"“Next weekend”"** starter. | Amber **"AI isn't sure yet"** card: *One quick check before I search*. Pick a date range (two explicit Fri–Sun options) and a traveller count (2–6); *Check & search* stays disabled until both are chosen. Submit → read-back + new package. (4 travellers on 8–10 Jan → honest over-budget card instead: it doesn't fit under ₹25,000.) | 2 · Ambiguous |
| 5 | Click **Start over**. Click the **"Tight budget"** starter. | **"Nothing fits under ₹10,000 yet"** card: beach stay is ₹9,541 over; closest is *Ginger Goa, Panjim* value stay at **₹17,889**, ₹7,889 over. **No "Yes" button exists.** Click **"Use value stay & set budget to ₹17,889"** → a new ₹17,889 package appears and still needs a fresh yes. | 3 · Budget |
| 6 | Click **Start over**. Click the **"Weekend for 3"** starter → package at **₹24,709** (₹291 under ₹25,000). Click **Edit trip**, change a field (e.g. travellers to 2 or stay to Value), click **"Save &amp; search again"**. | Old package locks ("Paused while you edit" → "No longer active — details changed."); a fresh read-back and re-priced package appear; a **fresh yes** is required. Try **Cancel** inside the edit form to see the package restored ("No changes made"). | 4 · Tricky |
| 7 | **Price jump:** tick **"Price jumps at payment"**, then ask `Goa weekend for 3, Fri–Sun next week, beach stay, under ₹25,000` → **Yes, book this for ₹24,709** → **Pay ₹24,709 on MakeMyTrip**. | At payment the stay rate rises: old package locks; amber card **"New total ₹26,940 — above your ₹25,000 budget"** (was ₹24,709 → now ₹26,940, +₹2,231, ₹1,940 over budget). Nothing is booked. Typing "sounds good" does not advance it; a **fresh yes** ("Yes, book at ₹26,940" or typing `yes`) opens payment again, and paying confirms at ₹26,940 with the over-budget approval disclosed. | 5 · Broken (price jump) |
| 8 | Click **Start over**. Tick **"MakeMyTrip booking call fails"**, then "Weekend for 2" → **Yes, book this for ₹19,541** → **Pay ₹19,541 on MakeMyTrip**. | **"Not booked yet — MakeMyTrip didn't confirm"**: no booking ID, no PNR, no confirmation card, old package locked. Click **"Try booking again"** → confirmed with a booking ID at the same total. | 5 · Broken (booking failure) |

Each demo switch fires **once** and then turns itself off. Use **Start over** (top right) between runs.

### Other paths worth a click

- **"book it" before a package:** type `book it` alone → *"I can't book anything yet"*. Type a full request ending in `. Book it.` → the package is shown with an amber warning that it can't be booked before review; nothing is booked. (Try `?scenario=premature`.)
- **Typed change:** after a package, type `actually make it 2 people` or `from Mumbai, budget 30,000` → old card locks, fresh read-back + new package, fresh yes.
- **Ambiguous change:** after a package, type `move it to next weekend` → only the date question is asked; other details are kept.
- **Cancel / Not now:** before booking → *"No booking was made."* card; nothing pending.
- **After confirmation:** typing `make it 3 people` or `cancel` explains that a booked trip can't be changed or cancelled in V1 and changes nothing.
- **Out of scope:** `Book a flight to Paris for 2, under ₹50,000` → out-of-scope card; `asdf qwerty` → "couldn't find a Goa weekend in that" card with example prompts; `Goa for 8 people next week` → honest up-to-6-travellers limit; `hi` → greeting.
- **More than 6 travellers** is refused everywhere, including inside the edit form.

---

## Scenario URLs (for screenshots and quick review)

Append any of these to `index.html`:

| Query | State it opens in |
|---|---|
| `?scenario=easy` | Test 1: read-back + ₹19,541 package waiting for a yes |
| `?scenario=unsure` | Test 2: "AI isn't sure yet" quick-check card |
| `?scenario=budget` | Test 3: "Nothing fits under ₹10,000 yet" + closest option |
| `?scenario=premiumfail` | Luxury stay (Taj Fort Aguada, ₹28,981) doesn't fit under ₹25,000 → honest "A premium stay doesn't fit — a value stay does" card offering the ₹17,889 value stay |
| `?scenario=premature` | "Book it." in the same message as the request → package shown with warning, not booked |
| `?scenario=payment` | Mock payment dialog open for the ₹19,541 package |
| `?scenario=pricejump` | Test 5: 3-traveller package ₹24,709 → price jumps at payment → ₹26,940 fresh-yes card |
| `?scenario=failure` | Test 5: booking call fails → "Not booked yet" card |
| `?scenario=confirmed` | Booked state: mock booking ID, PNR, itinerary |
| `?scenario=edit` | Prefilled Edit trip form open |

Add `&static=1` to disable animations (used to capture screenshots for the UX design) and `&fast=1` to skip typing/payment delays. Scenario pages are for review and screenshots; for real interaction use the plain page.

`window.__muse` exposes a small debug API (`state`, `send`, `reset`, `scenario`, `yes`, `pay`) — used by the automated test.

---

## What is mocked (and how it behaves)

| Area | Mock implementation |
|---|---|
| **AI understanding** | Rule-based parser in `app.js` (`detectDates`, `detectTravellers`, `detectBudget`, `detectOrigin`, `detectStay`, `detectNights`). Handles `Fri–Sun next week`, `this weekend`, `next weekend` (ambiguous → two options), `8–10 Jan`, `30 Jan to 2 Feb`, `2 nights`, `long weekend`, `for 2`, `a couple`, `solo`, `3 friends`, `a few of us` (vague → ask), `4 of us`, `30k`, `under ₹25,000`, `budget 20,000`, `max Rs. 22,500`, origin cities, stay preference words (`beach`, `value/cheap`, `luxury/5-star`). English only. Anything outside the rules gets honest clarification or an error card — it is not a language model. |
| **MakeMyTrip inventory** | 8 origins with return fares: Bengaluru ₹4,380, Mumbai ₹3,200, Delhi ₹5,200, Pune ₹3,600, Hyderabad ₹3,900, Chennai ₹4,100, Kolkata ₹5,600, Ahmedabad ₹4,700 per traveller. 3 stays per night: **Ginger Goa, Panjim** (value) ₹3,200 · **Casa Severina, Candolim** (beach) ₹3,900 · **Taj Fort Aguada, Sinquerim** (premium) ₹7,900. Hotel sleeps up to 3 → rooms = ⌈travellers ÷ 3⌉. Taxes: 18% GST on flights + stay, rounded to the nearest rupee. Total = flights + stay + taxes. These are illustrative names and rates, not real MakeMyTrip prices. |
| **Defaults** | Missing origin → **Bengaluru**, labelled "(assumed)" in the read-back, sidebar, package line item and confirmation. Missing stay preference → **Beach stay**, labelled "(my default)" in the read-back. Both can be changed before approval. |
| **Booking** | `mockBookOnMakeMyTrip()` fabricates a booking ID `MMT-GOA-XXXXXX` (6 digits), a PNR (`6E` + 4 alphanumerics) and IndiGo flight numbers (`6E 6312 / 6E 6319` etc.). Every confirmation is labelled "(mock)" / mock IDs. No request leaves the browser. |
| **Payment** | A modal with a button; no card fields are ever shown or collected. Clicking *Pay* waits ~0.65s (mock price re-check), then optionally triggers the price jump or booking failure, then "books". |
| **Dates** | Computed from the user's system clock at runtime. Base case: 2 nights unless dates say otherwise. All prices are flat per night — no date-based pricing. The screenshots and example prices in this README assume **Fri 25 Dec 2026** ("next week" = Fri 1 – Sun 3 Jan 2027; "next weekend" = 1–3 or 8–10 Jan 2027). On another date the app shows the corresponding dates and the same prices. |
| **Memory** | In-memory only. Refresh or *Start over* resets everything; nothing is stored in localStorage or cookies. |

### Demo controls in the sidebar

- **Price jumps at payment** — when the next payment is attempted, the mock price re-check pushes the total to `max(ceil(old total × 1.09 / 10) × 10, budget + ₹1,240)`, so it is always above the user's budget. Old package locks; a fresh explicit yes is required at the new total. One-shot.
- **MakeMyTrip booking call fails** — the next mock booking call times out: no booking ID, no confirmation card, "Not booked yet", old package locked. Retrying succeeds. One-shot.

---

## What counts as an explicit "yes"

| Counts as approval | Does **not** count |
|---|---|
| Tapping **"Yes, book this for ₹X"** (or **"Yes, book at ₹X"** on a price-jump card) | `ok`, `okay`, `sure`, `sounds good`, `cool`, `great`, `fine`, `go ahead`, `do it`, `proceed`… → Muse replies that it isn't a clear yes and nothing was booked |
| A standalone message: `yes`, `yeah`, `yep`, `yup`, `haan`, `book it`, `book this`, `confirm`, `please book` (optionally with a polite prefix/suffix such as `ok yes`, `yes please`, `yes, book it`) | Silence / walking away — nothing is booked |
| | `book it` typed **before** a package is shown → no booking; if it arrives with a full request, the package is shown with a warning and still needs a yes after review |
| | Any change to dates, travellers, budget, origin or stay → the old card locks and a **fresh yes** to the new card is required |
| | `cancel`, `not now`, `stop`, `never mind`, `no thanks`, `no`, `don't book` → no booking; pending package discarded |

Typing `yes` opens the **mock payment dialog** — a yes is approval to pay, not a booking. Confirmation is shown only after the mock payment completes and a booking ID exists.

---

## Automated checks

```bash
node tests/e2e.mjs
```

Needs **Node 22+** (for built-in `fetch`/`WebSocket`) and Chrome or Chromium installed. On macOS it uses `/Applications/Google Chrome.app/...`; elsewhere set `CHROME=/path/to/chrome`. The test starts headless Chrome, opens `index.html` over `file://` and drives the real UI via the DevTools protocol (clicks, typing, Enter/Shift+Enter, Escape).

Latest run (25 Dec 2026): **166 passed, 0 failed** — covering the easy flow and non-explicit approvals, typed yes → payment → confirmation, the full "AI isn't sure" card (options, disabled submit, free-text reply, partial reply), budget failure + closest option, premature "book it", price jump + second yes, booking failure + retry, edit form validation + save + cancel, typed changes, ambiguous changes, out-of-scope/gibberish/greeting, cancellation, >6 travellers, sidebar/status sync, parser unit checks, pricing checks and keyboard behaviour.

*Note:* the test's date assertions are pinned to 25 Dec 2026 ("next week" = 1–3 Jan 2027). The app itself computes dates from the system clock, so on a later date it still works; only the literal date strings in the test would need updating.

---

## Known limits (what this MVP is not)

- **Not a real AI** — no LLM, no natural-language robustness beyond the documented patterns; unsupported phrasing gets an honest "I couldn't find a Goa weekend in that" or a quick-check card.
- **Not connected to MakeMyTrip** — no real inventory, availability, payment, booking, cancellation or refunds. Nothing is reserved or charged.
- **No accounts, persistence or cross-chat memory** — refresh starts over.
- **V1 scope only** — Goa weekends, up to 6 travellers, 2–3 nights by default, English, one total budget for the whole group (not per person), flights + stay only (no transfers, meals or activities), no split payments, no editing/cancelling after confirmation.
- **Single-page prototype** — desktop layout tested at 1440×1040; mobile layout verified at 390×844 on the welcome, quick-check, budget and confirmed states (composer scrolls with the page on small screens). No automated accessibility audit (axe/VoiceOver) was run; keyboard paths, focus trap and ARIA labels are implemented and manually exercised in the automated test.
- **No real-time collaboration** — one user, one browser tab.

---

## Deliverable map

These files sit alongside the `mvp/` folder in the project workspace:

- **UX design walkthrough:** `ux-design.html` / `UX_Design_Muse_Goa_Weekend.pdf` — annotated screens for the main screen, AI answer + confirm, "AI isn't sure", and five edge states, with screenshots captured from this MVP.
- **AI PRD (2 pages):** `AI_PRD_Muse_Goa_Weekend_MakeMyTrip.pdf`
- **AI Workflow (1 page):** `AI_Workflow_Muse_Goa_Weekend_MakeMyTrip.pdf`
- **Demo video script (STAR, 5–7 min):** `Demo_Video_Script_Muse_Goa_Weekend.md`
