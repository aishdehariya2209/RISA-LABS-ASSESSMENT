# RISA Growth Center: CampusFest Attendee Growth (Challenge A)

A working growth command center for one goal: **more unique, verified external attendees** at CampusFest in Bengaluru. It has three parts that share one data engine:

1. **Analytics dashboard**: performance, funnel, audience, campaigns and data quality, all computed from the raw dataset.
2. **Campaign and task manager**: campaigns, budgets, owners, deadlines and a kanban board, with every change saved.
3. **AI Growth Analyst**: answers questions from live data through tools, shows its evidence, and drafts tasks that you confirm.

| | |
|---|---|
| **Live app** | https://risalabs22.vercel.app |
| **AI status check** | https://risalabs22.vercel.app/api/chat returns `{"ok":true,"provider":"gemini",...}` |
| **Source** | https://github.com/aishdehariya2209/RISA-LABS-ASSESSMENT |
| **Dataset** | `Attendee_Dataset.xlsx` (provided), converted with its duplicates into `data.js` and cleaned in the browser |

---

## Contents

1. [Research](#1-research)
2. [Data sources](#2-data-sources)
3. [Data cleaning rules](#3-data-cleaning-rules)
4. [Detailed calculations](#4-detailed-calculations)
5. [Assumptions](#5-assumptions)
6. [Prioritization framework](#6-prioritization-framework)
7. [Product walkthrough](#7-product-walkthrough)
8. [AI Growth Analyst design](#8-ai-growth-analyst-design)
9. [Setup instructions](#9-setup-instructions)
10. [Tools used](#10-tools-used)
11. [Testing and verification](#11-testing-and-verification)
12. [Known limitations](#12-known-limitations)

---

## 1. Research

### 1.1 What the 2025 data says

All figures are for the full campaign (15 Jan – 20 Apr 2025, event on 12–13 Apr), computed by the app's engine.

| Finding | Evidence |
|---|---|
| Attendance missed the goal by 150 | 2,050 unique verified attendees vs 2,200 goal (93.2%), under the revised target plan |
| Acquisition was not the main problem | 3,625 identified people vs 3,600 goal (100.7%) |
| **The biggest leak is after registration** | Registered → attended lost **875 people** (68.75% show rate), of which **575 were confirmed no-shows**. Identified → registered lost 700 |
| Peer channels convert best | Show rate: College Partnerships 85.6%, Community Groups 82.5%, Student Referrals 78.6%, Organic Search 78.0% |
| Paid channels are the least efficient | Cost per verified attendee: Creator Partners ₹337, Paid Social ₹274, against a campaign-blended ₹142. Both have a 50.0% show rate |
| Cheapest attendees | Student Referrals ₹69, Organic Search ₹72, College Partnerships ₹81 |
| People were lost at the gate | 60 confirmed registrants (all from Campus Ambassadors) had denied or pending check-ins and were never admitted |
| Walk-ins and repeat visitors matter | 125 walk-ins without registration; 725 people attended both days |
| Late registrants show up more | Show rate rises from 64.4% (6+ weeks out) to 73.1% (0–1 weeks out), +8.7 pts |
| Engagement correlates with attendance | Brochure download 74.7% vs 61.9% without; question submitted 79.4% vs 68.0%. Nurture emails show no difference (69.0% vs 68.7%) |
| Spend response is measurable | Weekly within-campaign log-log fit of registrations on spend gives an elasticity of **0.477** (n = 55 campaign-weeks) |

### 1.2 External research used for assumptions

| Topic | Finding used | Source |
|---|---|---|
| No-show rates | ~28% no-show at free events, ~17% at paid, ~24% median at large free events | PheedLoop Event Data Lab #05 |
| Reminder effect | SMS reminders raised attendance from 67.8% to 78.6% (RR 1.14) | Cochrane systematic review of SMS reminders |
| College market size | Bengaluru Urban has 1,106 colleges | AISHE, reported by The Hindu |
| Messaging cost | WhatsApp utility ₹0.115 / marketing ₹0.8631 per message (India) | Meta WhatsApp Business rate card (INR) |
| Payment cost for deposit test | 2% + GST per transaction | Razorpay standard pricing |

These external figures are only used for **assumptions** (pre-event show rate, show-rate lift, bet budgets). Every number about 2025 performance comes from the dataset.

---

## 2. Data sources

| Source | Used for |
|---|---|
| `Attendee_Dataset.xlsx`: Campaigns, Daily Marketing, People, Registrations, Registration History, Check-ins, Engagement, Targets, plus its Read me and Field guide sheets | Every 2025 metric, chart, recommendation and AI answer |
| User edits in the app (Data editor, campaign drawer, campaign form) | Stored as a change log over the original data; everything recalculates |
| External research (§1.2) | Labelled assumptions only, editable in *Data & Settings → Settings* |
| Google Gemini API | Language model for the AI analyst. It never receives raw tables, only tool results |

---

## 3. Data cleaning rules

The workbook is converted **with its duplicates** into `data.js`. `engine.js` applies these rules on every load and after every edit. They come from the dataset's Read me and Field guide.

1. **Deduplicate exact repeats by stable ID.** Removed: 2 Daily Marketing rows, 4 Registration History rows, 20 Check-in rows (26 in total). If copies with the same ID differ, the latest wins and the conflict is reported.
2. **Identity is `person_id`, never the name.** 3 display names are shared by different people.
3. **Only `external` people count toward goals.** Excluded: 40 internal, 10 staff and 10 test people.
4. **Attendee = distinct external person with a check-in that is `admitted` AND `verified`.** Denied (50 rows) and pending/unverified (30 rows) don't count. A person admitted on both days counts once. Walk-ins count.
5. **Registration status = latest history version at or before the cutoff** (end of the selected day, IST).
6. **Spend = net posted ledger.** The 4 vendor-credit rows (−₹6,500) are kept, so spend is net.
7. **Target in force = latest target version with `effective_at` ≤ cutoff.** The launch plan applies until 15 Mar 2025 09:00, the revised plan after.
8. **As-of snapshot.** Nothing after the cutoff is used: KPIs, series, projection and AI answers all respect it.
9. **Platform reach is never added to people.** Impressions and clicks are labelled as anonymous events.
10. **Attribution = the campaign on the registration.** It matches the first-touch campaign for 100% of registrations. Check-ins without a campaign are walk-ins.

**Headline results after cleaning** (asserted in tests and cross-checked in pandas):

| Metric | Value |
|---|---|
| Identified external people | 3,625 |
| Registered | 2,800 |
| Confirmed (latest status) | 2,500 |
| Unique verified attendees | **2,050** = 1,925 registered + 125 walk-ins |
| Day 1 / Day 2 / both days | 1,430 / 1,345 / 725 |
| Net spend | ₹2,74,000 of ₹3,00,000 budget (91.3%) |
| Snapshot on 15 Mar 2025 | 2,393 identified, 1,562 registered, ₹1,89,575 spent |
| Lost at the gate | 60 people |

---

## 4. Detailed calculations

### 4.1 Metric definitions

| Metric | Formula | 2025 value |
|---|---|---|
| Show rate | registered attendees ÷ registrations | 1,925 ÷ 2,800 = **68.75%** |
| Confirmed → attended | registered attendees ÷ confirmed | 1,925 ÷ 2,500 = 77.0% |
| Confirmed share | confirmed ÷ registrations | 2,500 ÷ 2,800 = 89.3% |
| Cost per verified attendee (event) | net spend ÷ all verified attendees | ₹2,74,000 ÷ 2,050 = **₹133.66** |
| Cost per attendee (campaign-blended) | campaign spend ÷ campaign attendees (walk-ins excluded) | ₹2,74,000 ÷ 1,925 = ₹142 |
| Budget-implied cost per attendee | approved budget ÷ visitor goal | ₹3,00,000 ÷ 2,200 = ₹136 |
| Cost per registration | spend ÷ registrations | e.g. Paid Social ₹93,000 ÷ 680 = ₹136.8 |
| Opt-out rate | opted-out people ÷ identified people | e.g. Paid Social 12.2% |
| Biggest leak | largest people loss between stages | Registered → attended: 2,800 − 1,925 = 875 |
| Bottleneck | campaign stage with the most negative relative gap vs blended, shown only if ≥ 2% below | per campaign |
| Shift (segment mix) | share of attendees − share of registrations | positive = converts better than average |

### 4.2 Per-campaign results (full campaign)

| Campaign | Spend | Registered | Attended | Show rate | ₹ / registration | ₹ / attendee | Opt-out | Signal |
|---|---:|---:|---:|---:|---:|---:|---:|---|
| Student Referrals | ₹19,000 | 350 | 275 | 78.6% | ₹54 | ₹69 | 3.4% | Scale |
| Organic Search | ₹14,000 | 250 | 195 | 78.0% | ₹56 | ₹72 | 3.8% | Scale |
| College Partnerships | ₹31,000 | 450 | 385 | 85.6% | ₹69 | ₹81 | 3.2% | Scale |
| Community Groups | ₹16,000 | 200 | 165 | 82.5% | ₹80 | ₹97 | 4.0% | Scale |
| Campus Ambassadors | ₹42,000 | 520 | 390 | 75.0% | ₹81 | ₹108 | 3.0% | Scale |
| Paid Social | ₹93,000 | 680 | 340 | 50.0% | ₹137 | ₹274 | 12.2% | Stop |
| Creator Partners | ₹59,000 | 350 | 175 | 50.0% | ₹169 | ₹337 | 8.8% | Stop |
| Walk-ins (no campaign) | – | – | 125 | – | – | – | – | – |

### 4.3 Spend elasticity

- Method: weekly, within-campaign log-log regression of registrations on net spend, using weeks where both are above zero.
- Result: **e = 0.477** (n = 55 campaign-weeks). A 10% spend increase is associated with about 4.6% more registrations.
- It is recomputed live from data up to the as-of date, so it changes if the data is edited.

### 4.4 Scenario model (2027 planning)

For each campaign:

```
registrations_2027 = registrations_2025 × (spend_2027 ÷ spend_2025) ^ e
show_rate_2027     = min(show_rate_2025 + show-rate lift + retargeting lift, 92%)
attendees_2027     = registrations_2027 × show_rate_2027
```

Plus event-level additions: re-engaged leads (identified-but-unregistered people, minus opt-outs, × re-engagement rate × the simulated show rate), walk-ins, Day-2 new-friend passes and recovered gate failures.

- The **92% cap** is the best confirmed → attended rate seen in 2025.
- The **retargeting lift** (applied when paid spend is cut and only engaged leads are kept) is measured in the data: brochure downloaders attended +7.0 pts more often in Paid Social and +8.1 pts in Creator Partners, within the same channel.
- **Bet budgets** for non-media work: ₹25,000 for the show-rate engine (reminders, waitlist backfill, deposit test) and ₹15,000 for event-day capture (booths, desk, passes).

| Scenario | Channel spend | Bet budgets | Total spend | Verified attendees | vs 2,200 goal | ₹ / attendee |
|---|---:|---:|---:|---:|---:|---:|
| 2025 actual | ₹2,74,000 | – | ₹2,74,000 | 2,050 | −150 | ₹134 |
| 2027 base | ₹2,40,000 | ₹40,000 | ₹2,80,000 | **2,556** | +356 | ₹110 |
| 2027 stretch | ₹2,40,000 | ₹40,000 | ₹2,80,000 | **3,187** | +987 | ₹88 |

Base levers: +5 pts show rate, 15% of unregistered leads re-engaged, 175 walk-ins, 60 Day-2 passes, 30 gate failures recovered, retargeting on. Stretch: +10 pts, 25%, 300, 150, 45, plus 10% brand growth.

### 4.5 Projection (shown on Growth Intelligence)

| Timing | Method |
|---|---|
| Before the event | (current registrations + last-14-day registrations per day × days left) × confirmed share × 0.76 show-rate assumption, + 5% walk-ins. Shown with a ±15% range |
| During the event | admitted so far + confirmed-not-yet-admitted × 0.35 |
| After the event | actual verified attendees |

---

## 5. Assumptions

All assumptions are labelled in the app. Those marked ✎ can be changed in *Data & Settings → Settings*, and everything recalculates.

| Assumption | Default | Basis |
|---|---|---|
| ✎ Pre-event show rate of confirmed registrants | 0.76 | ~24% median no-show at large free events (PheedLoop) |
| ✎ Walk-ins as share of registered attendees (forecast) | 5% | Planning assumption; 2025 actual was 6.5% |
| ✎ Day-2 show of confirmed not yet admitted | 0.35 | Planning assumption |
| ✎ Run-rate window | 14 days | Planning assumption |
| ✎ Scale / change / stop thresholds | see §6.2 | Planning assumption |
| Show-rate cap in scenarios | 92% | Best 2025 confirmed → attended rate |
| Show-rate lift from reminders | +5 pts base, +10 pts stretch | Cochrane: SMS reminders RR 1.14 (≈ +10 pts from a 68% base) |
| Bet budgets | ₹25k + ₹15k | Costed from WhatsApp and Razorpay rate cards plus booth/desk costs |
| Elasticity holds at 2027 spend levels | e = 0.477 | Measured in 2025; budget sliders are capped at 3× a campaign's 2025 spend (minimum ₹60,000) to limit extrapolation |
| "Today" for overdue tasks | the as-of date | Lets you replay the campaign at any date |
| Seed tasks | 5 | Marked `source: seed`; can be deleted |

---

## 6. Prioritization framework

### 6.1 Ranking the growth bets (Experiments page)

Each bet is mapped to the scenario levers it moves and simulated **on its own** against the 2025 baseline.

| Field | How it's computed |
|---|---|
| **Impact** | simulated verified attendees with only this bet's levers − 2025 baseline |
| **Cost** | change in channel spend vs 2025 for the bet's campaigns + the bet's own budget |
| **₹ per extra attendee** | cost ÷ impact (shown only when both are positive) |
| **Confidence** | High if the main inputs are measured in the 2025 data, Medium if they rely on a benchmark or an untested assumption |
| **Rank** | by modelled attendee impact |
| **Priority** | Now (top 2), Next (others with positive impact), Funding source (negative impact that frees budget) |

| Rank | Bet | Levers | Impact | Cost vs 2025 | ₹ / extra attendee | Confidence | Priority |
|---:|---|---|---:|---:|---:|---|---|
| 1 | Show-rate engine | +5 pts show rate, 15% re-engagement | +196 | +₹25,000 | ₹128 | Medium | Now |
| 2 | Squads + college partnerships | College ₹31k→₹60k, Ambassadors ₹42k→₹50k, Community ₹16k→₹20k | +195 | +₹41,000 | ₹210 | High | Now |
| 3 | Event-day capture | 175 walk-ins, 60 Day-2 passes, 30 gate recoveries | +140 | +₹15,000 | ₹107 | Medium | Next |
| 4 | Referrals paid on check-in | Referrals ₹19k→₹45k | +140 | +₹26,000 | ₹186 | Medium | Next |
| 5 | Paid reallocation | Paid Social ₹93k→₹35k, Creators ₹59k→₹15k, Organic ₹14k→₹15k, retargeting | −160 | −₹1,01,000 | frees budget | High | Funding source |

Isolated impacts don't add up exactly because bets interact (a higher show rate also lifts attendees from extra spend). The **attendee bridge** waterfall on Growth Intelligence adds them in rank order so the bars sum exactly to the plan total: 2,050 + 196 + 210 + 140 + 152 − 192 = **2,556**.

### 6.2 Deciding what to scale, change or stop (Campaigns page)

Each campaign is compared with the campaign-blended cost per attendee (₹142) and the blended show rate:

| Signal | Rule |
|---|---|
| **Scale** | cost ≤ 0.8 × blended **and** show rate ≥ blended |
| **Change** | cost > 1.2 × blended **or** show rate more than 5 pts below blended |
| **Stop** | cost ≥ 2 × blended **or** opt-out rate ≥ 10% |
| Maintain | none of the above |

Result for 2025: Scale Student Referrals, Organic Search, College Partnerships, Community Groups and Campus Ambassadors; Stop Paid Social and Creator Partners. Each signal shows its numeric reasons and can be turned into a task in one click.

### 6.3 Decision rules per bet (from the strategy)

| Bet | Live 2025 baseline | Decision rule |
|---|---|---|
| Show-rate engine | Confirmed → attended 77.0% | Scale if reminder opt-in ≥ 80% and reconfirmation adds ≥ 10 pts |
| Squads + college partnerships | College show rate 85.6%, ₹81 per attendee | Scale if ≥ 25 college MoUs are signed by 25 Jan |
| Event-day capture | 125 walk-ins, 60 gate failures | ≥ 5 walk-ins per hour → add volunteers; queue > 15 min → pause |
| Referrals paid on check-in | Referral leads per registrant | Scale ≥ 0.22 · change 0.10–0.22 · stop < 0.10 |
| Paid reallocation | Paid Social ₹136.8 per registration | Scale ≤ ₹98 · change ₹98–137 · stop > ₹137 or opt-out > 12.2% |

---

## 7. Product walkthrough

| Page | What it shows |
|---|---|
| **Growth Intelligence** | Performance → Diagnosis → Opportunities → Decisions → Execution. Verified attendance and gap to goal as the main card, supporting KPIs, growth funnel, critical findings, campaign comparison, segment mix, conversion trends, attendee bridge to 2027, top signals, task status |
| **Overview** | Target vs actual for every target version, registration pacing vs target path, budget burn, checkpoint timeline (on pace / watch / behind), attendance by day, data integrity audit |
| **Funnel & Conversion** | Full funnel (anonymous reach vs identified people), biggest leaks, registration status, stage conversion heatmap by campaign, engagement vs attendance, show rate by registration timing |
| **Audience** | Audience groups with in-cell efficiency bars, visit pattern (Day 1 only / Day 2 only / both / walk-ins), intended audience per campaign |
| **Campaigns** | Sortable table with status and planned budget, budget check against approval, scale/change/stop signals, campaign drawer with weekly trend and daily activity logging, create/edit/delete |
| **Experiments** | Ranked growth bets with impact, cost, confidence and priority, plus decision rules |
| **Scenario Planner** | 2025 actual vs 2027 base, stretch and your scenario; editable budgets and levers; projected outcome, budget utilisation, attendee bridge, budget reallocation waterfall; apply as planned budgets or create a task |
| **Tasks & Execution** | Summary strip, kanban with drag-and-drop, table view, filters by owner, campaign, search and overdue |
| **AI Growth Analyst** | Chat with context panel, suggested questions, evidence charts and task confirmation |
| **Data & Settings** | Methodology and metric definitions, data editor, change log with undo, import/export, assumptions and AI settings |

**Time machine:** the date picker sets an as-of date. Every page, including the AI, then uses only data up to that day (try the *Mid-campaign (15 Mar)* preset).

**Demo flow (≈3 minutes):**
1. Growth Intelligence: 2,050 of 2,200 attendees; biggest leak is registered → attended.
2. Ask the AI "Where are we losing the most people?", then "What should we do next?", then "yes, create the task" and click **Confirm**.
3. Tasks & Execution: the task is on the board; drag it to *In progress*.
4. Data editor: change a spend row; KPIs and AI answers update. Undo it in the change log.
5. Scenario Planner: choose *2027 base* (2,556 attendees) and click **Apply as planned budgets**.

---

## 8. AI Growth Analyst design

- **Grounding through tools.** The model never sees raw tables. It calls 16 tools that run the same engine as the dashboard, at the current date and filters:
  - Data: `get_overview`, `get_funnel`, `get_campaign_metrics`, `rank_campaigns`, `get_trend`, `get_period_metrics`, `get_targets`, `get_budget`, `get_projection`, `diagnose`, `get_recommendations`
  - Action and utility: `simulate_reallocation`, `list_tasks`, `propose_task`, `calculate`, `data_dictionary`
- **Exact arithmetic.** `calculate` is a safe expression parser (no `eval`). Tool results already contain rates and costs, so the model only calculates new comparisons.
- **Honesty.** `data_dictionary` lists what the data does **not** contain (demographics, reasons for no-shows, revenue, capacity, future actuals). The model must say "the data can't answer that" and offer the closest answerable question.
- **Evidence panel.** Under each answer, the app recomputes the relevant chart or table from the engine at that answer's date. Nothing the model writes is charted.
- **Human in the loop.** `propose_task` only creates a pending card (Confirm / Edit first / Dismiss). A task is saved only after the user clicks Confirm.
- **Prompt rules.** Indian number format (2,050 · 93.2% · ₹2,74,000), name the exact rate being compared, request all needed tools in one step, at most 6 tool steps.
- **Providers, chosen automatically:**
  1. Gemini through the server function `/api/chat` (live site). The key stays on the server.
  2. Claude, when opened as a Claude.ai artifact.
  3. Gemini with a user's own key stored in the browser.
  4. Offline analyst: rule-based answers over the same tools.
- **Reliability.** The server tries `gemini-flash-lite-latest`, then `gemini-flash-latest`, `gemini-3.5-flash-lite`, `gemini-3.1-flash-lite`, `gemini-2.5-flash-lite` and `gemini-2.5-flash` if a model is busy (429/500/503), retired (404) or slower than 15 s; each request is capped at 30 s. The browser caps a question at 75 s. If everything fails, the offline analyst answers and says so.

---

## 9. Setup instructions

### 9.1 Repository layout (deployed build)

```
/                 static app, served as-is
├── index.html    shell, sidebar, header, overlays
├── styles.css    design system
├── data.js       raw dataset (converted from the workbook, duplicates kept)
├── engine.js     cleaning, metrics, diagnosis, recommendations, scenarios
├── charts.js     SVG charts and icons
├── app.js        state, persistence, shared components, Growth Intelligence
├── pages.js      all other pages
├── ai.js         AI tools, prompt, providers, offline analyst
├── chat.js       chat UI, provider detection, evidence panels
└── api/chat.js   Vercel serverless function: Gemini proxy (keeps the key server-side)
```

### 9.2 Run locally

```bash
# dashboard only (AI runs in offline mode)
python3 -m http.server 8000          # then open http://localhost:8000

# dashboard + AI through the proxy
npm i -g vercel
vercel dev                           # uses GEMINI_API_KEY from `vercel env pull` or a local .env
```

No build step and no dependencies: the app is plain HTML, CSS and JavaScript.

### 9.3 Deploy to Vercel (free Hobby plan)

1. Get a free Gemini API key from Google AI Studio (aistudio.google.com → **Get API key**).
2. Push this repository to GitHub.
3. In Vercel: **Add New → Project**, import the repository, framework preset **Other**, no build command.
4. **Settings → Environments → Production → Environment Variables**: add `GEMINI_API_KEY` (type Secret).
5. Deploy (or **Redeploy** if you added the key afterwards).
6. Check `https://<your-project>.vercel.app/api/chat` returns `"ok":true`.

Optional: set `GEMINI_MODEL` to force a specific model; otherwise the fallback chain in §8 is used. Never commit the key to the repository.

### 9.4 Development package (tests and data converter)

The full development package uses an `app/` folder plus `tools/` and `tests/`:

```bash
node tools/dev-server.js                          # http://localhost:3000 (AI offline)
GEMINI_API_KEY=your_key node tools/dev-server.js  # AI through the local proxy
npm test                                          # engine + AI + proxy tests
pip install playwright && python3 tests/ui_flows.py http://localhost:3000/index.html
python3 tools/convert.py tools/Attendee_Dataset.xlsx app/data.js   # regenerate data.js
```

---

## 10. Tools used

| Area | Tool | How it was used |
|---|---|---|
| Frontend | Plain HTML, CSS, JavaScript | Whole app; no framework or chart library, so it runs on any static host and inside the Claude.ai artifact sandbox |
| Charts and icons | Hand-written SVG | Funnel bars, line charts with target paths, ranked bars, waterfalls, share bars, in-cell bars; Lucide-style icons |
| Typography | Inter (Google Fonts) | Tabular numerals for all figures |
| Hosting | Vercel (Hobby) | Static site + one serverless function |
| AI model | Google Gemini API (AI Studio, free tier) | Function-calling over the app's tools |
| AI (alternative) | Claude.ai artifacts | Hosting and Claude as the model when opened in Claude.ai |
| Data conversion and checks | Python, pandas | Workbook → `data.js`; independent recomputation of headline numbers |
| Testing | Node.js (assert), Playwright + Chrome | Engine, AI, proxy and browser tests |
| Assistant | Claude | Pair-programming, analysis and documentation; all numbers verified by tests |

**Reused or modified:** no templates or UI kits. The visual theme follows the provided design reference (purple sidebar, KPI tiles, funnel, insights panel) and was then redesigned to an enterprise style.

---

## 11. Testing and verification

| Suite | Checks | Covers |
|---|---:|---|
| `tests/engine.test.js` | 43 | Deduplication, person types, attendance rule, both-day uniqueness, credits, target switch at 15 Mar 09:00, as-of snapshot with no future leakage, per-campaign KPIs, gate failures, elasticity, leaks, recommendations, retargeting lift, scenario reproduces the base plan, filters, edited data (spend, check-in, status, target, new campaign) |
| `tests/ai.test.js` | 26 | Tool schemas and outputs, ranking, trend capped at the as-of date, simulation input checks, propose ≠ create, offline answers incl. "can't answer", follow-up context, end-to-end recommend → draft → confirm → task listed, changed data changes the answer, provider fallback, mocked Gemini function-calling loop |
| `tests/proxy.test.js` | 11 | Key present/absent, method and body checks, key sent only server-side, client model ignored, busy/retired/slow model fallback, bad key not retried, size limit |
| `tests/ui_flows.py` | 41 | KPIs, date time machine, filters, recommendation → task, chart toggles, task CRUD and drag-and-drop, persistence across reload, data edits recalculating KPIs, change log reset, full AI workflow, campaign drawer and form validation, no NaN/undefined on any page, mobile width, no JS errors |

Layout checks: every page screenshotted at 1280, 1440 and 1920 px with automatic checks for overflow, horizontal scroll and table header/value alignment.

---

## 12. Known limitations

- **Per-browser persistence.** Edits, tasks and chat are stored in the visitor's browser (localStorage) and are not shared between viewers. Workspace export/import (JSON) is available; a multi-user version would move the change log, tasks and campaign settings to a database with the same structure.
- **One edition of data.** The elasticity, engagement effects and timing effect are correlations from 2025 only, not causal estimates. 2027 figures are simulations, labelled as such.
- **Assumption-driven forecasts.** The pre-event projection is a run-rate model and the show-rate lifts are benchmark-based; all are visible and editable.
- **No demographics, reasons, capacity or revenue** in the dataset. The AI says so instead of guessing.
- **Free-tier AI limits.** Gemini free keys can be slow or rate-limited at busy times. The app then falls back to the next model or to the offline analyst, which gives the same figures with less narrative. Occasional rounding differences (e.g. 68.7% vs 68.75%) can appear in model text; the evidence panel always shows the engine's values.
- **Offline analyst coverage.** It recognises common question patterns only; unusual questions need a model.
- **New raw workbooks** need the converter script; in-app import accepts workspace JSON only.
- **Downloads inside the Claude.ai artifact** are blocked by its sandbox, so export shows a copy dialog there; the Vercel site downloads normally.
