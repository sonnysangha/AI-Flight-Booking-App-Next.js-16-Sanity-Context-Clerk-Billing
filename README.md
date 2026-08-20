# AeroDesk — AI Flight Booking with Sanity Context, Clerk & Next.js 16

[![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![Sanity](https://img.shields.io/badge/Sanity-Context%20%2B%20Content%20Lake-f03e2f?logo=sanity)](https://sanity.io/get-started?coupon=sonny)
[![Clerk](https://img.shields.io/badge/Clerk-Auth%20%2B%20Billing-6c47ff?logo=clerk)](https://go.clerk.com/sonny)
[![AI SDK v7](https://img.shields.io/badge/Vercel%20AI%20SDK-v7-black?logo=vercel)](https://sdk.vercel.ai/)
[![Claude](https://img.shields.io/badge/Claude-Sonnet%205-d97757?logo=anthropic)](https://www.anthropic.com/)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind%20CSS-v4-38bdf8?logo=tailwindcss)](https://tailwindcss.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178c6?logo=typescript)](https://www.typescriptlang.org/)

> **Disclaimer:** AeroDesk is a fictional educational demo. Its airlines,
> schedules, fares, inventory, payments, bookings, and tickets are synthetic.
> It does not connect to a live airline or Global Distribution System, and no
> money moves through its dummy checkout.

AeroDesk is a complete one-way and round-trip flight-booking demo with a visual
three-cabin seat map and a Pro-only AI flight concierge.

Ask:

> _“I need a flight in 2 days' time, early morning around 9am, from London to
> Paris. Window seat preferred—find the cheapest ticket available.”_

The concierge uses [Sanity Context](https://www.sanity.io/context) to resolve
**London → LHR** and **Paris → CDG** semantically. It then applies hard GROQ
filters for route, origin-local date, time, cabin, budget, status, and fare.
Finally, a protected application tool checks live seats and returns a short,
clickable shortlist. The AI can prepare the booking, but passenger details and
dummy payment stay on the checkout screen.

> **Who is this for?**
> Developers learning how to combine structured CMS content, semantic search,
> authentication, billing entitlements, live inventory, and safe AI actions in
> a real Next.js product.

> **What makes it different?**
> Sanity Context is used for read-only, schema-aware discovery. Seat claims,
> bookings, tickets, identity, pricing, and discounts stay behind authenticated
> server tools. The model is helpful, but it is never the source of truth.

> **Under the hood**
> Next.js 16.3.1 + React 19.2.8 · embedded Sanity Studio 6.10.1 · Sanity Context
> MCP · Clerk 7.7.8 Authentication and Billing · Vercel AI SDK 7 · Claude
> Sonnet 5 · Tailwind CSS 4 · pnpm · strict TypeScript

---

## 👇🏼 Do This Before You Get Started

1️⃣ Sign up to Clerk 👉 **[https://go.clerk.com/sonny](https://go.clerk.com/sonny)**

2️⃣ Sign up to Sanity 👉 **[https://sanity.io/get-started?coupon=sonny](https://sanity.io/get-started?coupon=sonny)**

3️⃣ Join my AI Community for FREE 👉 **[https://www.papareact.com/ztoh-form](https://www.papareact.com/ztoh-form)**

| Service       | What it does here                                                                            | Get started                                                                 |
| ------------- | -------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- |
| **Clerk**     | Sign-in, profiles, Pro subscription, and server-verified feature access                      | **[Create a Clerk account →](https://go.clerk.com/sonny)**                  |
| **Sanity**    | Flights, airports, cabins, fares, policies, Studio, Context, bookings, tickets, and Insights | **[Create a Sanity account →](https://sanity.io/get-started?coupon=sonny)** |
| **Anthropic** | Claude powers the concierge and the lower-cost Insights classifier                           | [Create an API key →](https://console.anthropic.com/)                       |
| **Vercel**    | Hosts the Next.js app, embedded Studio, API routes, and daily Insights cron                  | [Create a Vercel account →](https://vercel.com/signup)                      |

> The Clerk and Sanity links above are the existing campaign links from the
> previous build. Replace them when the new affiliate URLs are available.

---

## 🤔 What Is This App?

AeroDesk combines four pieces that normally live in separate systems:

1. A public flight-search experience.
2. An authenticated booking flow with live seats.
3. A Sanity Studio for operating the demo schedule.
4. A Pro AI concierge that searches the same published content.

### As a traveler, you can

- Search **one-way or round-trip** flights.
- Search the seeded DXB ↔ LHR and LHR ↔ CDG routes.
- Move between nearby dates and see the next real flight when an exact day is
  empty.
- Choose **First, Business, or Economy** for the whole itinerary.
- Select seats from a full aircraft diagram ordered nose-to-tail.
- Hold one or two seats atomically for ten minutes.
- Complete a clearly labelled dummy payment.
- View the confirmed ticket in **My Trips**.
- Upgrade to Pro for the AI concierge and 20% off paid seat-selection fees.

### As a content editor, you can

- Open Sanity Studio at `/studio` inside the same Next.js application.
- Manage airports, aircraft, cabin products, fare rules, flights, and policies.
- Open a flight for sale through a guarded Studio action.
- Edit Context instructions without changing application code.
- Review sanitized conversation Insights for success, sentiment, and content
  gaps.

### As a developer, you get

- A current Next.js 16 App Router application using the `proxy.ts` convention.
- Sanity TypeGen and an embedded Studio with a separate layout boundary.
- Sanity Context initial-context caching, MCP tools, semantic resolution, and
  hard GROQ filtering.
- Clerk authentication and server-side feature checks.
- Sparse, deterministic seat claims and revision-safe Sanity transactions.
- AI SDK tool approval, structured chat widgets, and checkout handoff.
- A quota-aware seed, verifier, retention policy, and Vercel cron classifier.

---

## ✨ Features

### Flight search and booking

- **One-way and round-trip** itineraries for one traveler.
- **Flexible dates** with separate outbound and return selection.
- **Next available flight** fallback for empty route/date searches.
- **Cabin-specific fares and capacity**—Business and First are not multipliers
  derived from Economy.
- **Focused booking stages**—Flights → Seats → Review → Ticket.
- **Sticky primary actions** during long seat-selection and review screens.
- **Protected checkout** for passenger name and dummy payment.

### Fixed three-cabin aircraft

| Cabin              | Rows | Layout         | Seats |
| ------------------ | ---- | -------------- | ----: |
| **First Class**    | 1–2  | A-D-G-K, 1–2–1 |     8 |
| **Business Class** | 3–7  | AC / DF, 2–2   |    20 |
| **Economy**        | 8–25 | ABC / DEF, 3–3 |   108 |

The whole aircraft stays visible. Only the selected cabin is interactive; the
other cabins remain muted so the traveler can understand the physical layout.

### Seat fees and Pro savings

| Cabin    | Seat type       | Fee |
| -------- | --------------- | --: |
| Economy  | Middle          |  $5 |
| Economy  | Aisle           | $10 |
| Economy  | Window          | $12 |
| Economy  | Extra legroom   | $25 |
| Business | Standard aisle  | $20 |
| Business | Window lie-flat | $30 |
| First    | Center suite    | $35 |
| First    | Window suite    | $45 |

Pro members receive **20% off these seat fees only**. Base fares are never
discounted.

### AI flight concierge

- **Pro-only** before any model or MCP request is made.
- Understands cities, IATA codes, relative dates, local times, cabins, budgets,
  and seat preferences.
- Resolves fuzzy place intent semantically, then hard-filters the schedule with
  GROQ.
- Returns exact structured flight, fare, cabin, and live-seat widgets.
- Shows at most three ranked seat recommendations instead of dumping the plane.
- Uses clickable replies for closed decisions.
- Requires approval before creating a hold.
- Sends the traveler to `/checkout?bookingId=…`; payment never happens in chat.

### Studio and content operations

- Embedded Studio at `/studio`—no separate top-level web or Studio app.
- Editorial schemas for airports, aircraft, cabins, flights, fares, policies,
  and membership benefits.
- Operational schemas for sparse seat claims, bookings, and tickets.
- Guarded **Open for sale** action that snapshots the 136-seat layout.
- Context and Insights views through `@sanity/context/studio`.

---

## 🧠 Sanity Context, Explained for Beginners

Sanity Content Lake stores both structured public content and private booking
records. Sanity Context gives the AI a **read-only, schema-aware MCP endpoint**
over only the public portion selected by this project.

It is not the same as Sanity's developer/editor MCP:

| Connection               | Used by                 | Access                                     |
| ------------------------ | ----------------------- | ------------------------------------------ |
| **Sanity Context MCP**   | The deployed concierge  | Read-only, filtered published content      |
| **Sanity developer MCP** | Your local coding agent | Project/schema/document development access |
| **Server Sanity client** | Next.js API routes      | Controlled operational reads and writes    |

Never put the developer MCP or a write token in the concierge.

### 1. The Context endpoint

Each Context document has a dataset and slug:

```text
https://api.sanity.io/v2026-03-03/context/mcp/<PROJECT_ID>/<DATASET>/flight-concierge?embeddings=true
```

The app authenticates with a server-only Viewer token. It fetches
`/initial-context`, caches the schema overview for five minutes, injects that
overview into the system prompt, and removes the now-duplicate
`initial_context` tool before handing the remaining tools to Claude.

### 2. Semantic resolution plus hard filters

“London” is meaning. “Depart on 2026-08-21 at roughly 09:00 for under $700” is
structured logic. The search deliberately handles those jobs separately:

```mermaid
flowchart LR
    Q["Natural-language request"] --> S["Semantic airport resolution"]
    S --> IATA["London = LHR<br/>Paris = CDG"]
    IATA --> G["Hard GROQ route/date/time/cabin/budget filters"]
    G --> F["Cheapest matching published fare"]
    F --> L["Protected live-seat lookup"]
```

A simplified flight query looks like this:

```groq
*[
  _type == "flight" &&
  origin._ref == $originId &&
  destination._ref == $destinationId &&
  departureLocalDate == $date &&
  departureLocalTime >= $earliest &&
  departureLocalTime <= $latest &&
  salesStatus == "open" &&
  operationalStatus in ["scheduled", "delayed"] &&
  defined(cabinFares[cabinClass == $cabin][0])
]
| order(cabinFares[cabinClass == $cabin][0].baseFareMinor asc)
```

The practical rule is simple: **use semantics for meaning; use GROQ for facts
that must be exact.**

### 3. The Context document is a security boundary

The seeded `sanity.agentContext` uses slug `flight-concierge` and this
allowlist:

```groq
_type in [
  "airport",
  "aircraftTemplate",
  "cabinProduct",
  "farePolicy",
  "travelPolicy",
  "membershipBenefit"
] ||
(
  _type == "flight" &&
  salesStatus == "open" &&
  operationalStatus in ["scheduled", "delayed"]
)
```

That excludes:

- `seatState`
- `booking`
- `ticket`
- passenger details
- Clerk IDs
- Insights conversations

Context can discover a flight, but it cannot reserve a seat or read a booking.

### 4. Live seats and bookings use application tools

The agent receives narrow server tools for:

- rendering exact itinerary options;
- comparing cabin fares;
- checking current seat availability;
- quoting one-way or round-trip selections;
- requesting an approved atomic hold;
- preparing a checkout URL.

The server derives the Clerk user ID and Pro features itself. It re-reads the
flight, fare rules, and seats before every quote or mutation. The model and
browser cannot submit their own price, discount, ownership, or availability.

### 5. Sparse inventory protects the document allowance

The full 136-seat layout is stored once in each flight snapshot. AeroDesk does
**not** pre-create 136 `seatState` documents per flight.

- Missing seat claim = available.
- Holding a seat creates its deterministic claim document.
- An expired hold is treated as available.
- Confirming updates the selected claim(s), booking, and ticket atomically.
- A concurrent create or revision conflict becomes a normal “seat unavailable”
  response.

A clean seed is therefore **135 tracked documents**, not more than 16,000.

### 6. Context Insights closes the loop

The app saves sanitized user and assistant text only. Tool payloads, Clerk IDs,
booking IDs, passenger details, and payment details are excluded.

The classifier scores:

- success;
- sentiment;
- content gaps.

It runs through a protected Vercel cron at 03:00 UTC daily, not a Sanity
Scheduled Function. Conversations use a bounded 250-slot pool and a 30-day
retention policy so Insights cannot grow without limit.

---

## 🔄 How It Works

### Architecture

```mermaid
flowchart TB
    Browser["Browser — Next.js 16 UI"]
    Clerk["Clerk — identity + Pro features"]
    Search["Next.js search/booking APIs"]
    Agent["Pro concierge — AI SDK 7 + Claude"]
    Context["Sanity Context MCP — read-only"]
    Public["Published flights, cabins, fares, policies"]
    Private["Sparse seat claims, bookings, tickets"]
    Studio["Embedded Sanity Studio — /studio"]
    Cron["Vercel Cron — Context Insights classifier"]

    Browser -->|"sign in / subscription"| Clerk
    Browser -->|"manual search and booking"| Search
    Browser -->|"stream chat"| Agent
    Search -->|"auth + revision-safe transaction"| Private
    Agent -->|"server-side feature check"| Clerk
    Agent -->|"schema + GROQ tools"| Context
    Context --> Public
    Agent -->|"approved application tools"| Search
    Studio --> Public
    Studio --> Private
    Cron -->|"sanitized classification"| Private
```

### Manual booking flow

```mermaid
flowchart LR
    Search["Search route, dates, cabin"] --> Flights["Choose outbound / return"]
    Flights --> Auth["Sign in with Clerk"]
    Auth --> Seats["Choose 1 or 2 live seats"]
    Seats --> Hold["Atomic 10-minute hold"]
    Hold --> Review["Server-locked fare + Pro saving"]
    Review --> Pay["Dummy payment simulator"]
    Pay --> Ticket["Atomic confirmation + ticket"]
    Ticket --> Trips["My Trips"]
```

### Concierge flow

```mermaid
flowchart LR
    Prompt["Natural-language request"] --> Gate["Clerk Pro feature check"]
    Gate --> Context["Semantic airport + hard GROQ search"]
    Context --> Options["Structured flight cards"]
    Options --> Seats["Protected live-seat shortlist"]
    Seats --> Quote["Authoritative quote"]
    Quote --> Approval["User chooses Book flight"]
    Approval --> Hold["Atomic hold"]
    Hold --> Checkout["Protected checkout page"]
```

---

## 🏁 Getting Started

### Prerequisites

- Node.js **24.14.1**—the version in `.nvmrc`.
- pnpm **11.22.0**—the version in `package.json`.
- A **[Sanity account](https://sanity.io/get-started?coupon=sonny)**.
- A **[Clerk account](https://go.clerk.com/sonny)**.
- An [Anthropic API key](https://console.anthropic.com/).
- A Vercel account if you want Context Insights cron and a deployed Studio.

### 1. Clone and install

```bash
git clone <YOUR_REPOSITORY_URL>
cd "Flight Booking System Sanity Context"

corepack enable
corepack prepare pnpm@11.22.0 --activate
pnpm install --frozen-lockfile
cp .env.example .env.local
```

This repository uses **pnpm only**. Do not create an npm or Yarn lockfile.

### Optional: connect your coding agent

These tools help you develop the project; they are not used by the deployed
concierge:

```bash
# Install every official Sanity Context skill.
pnpm dlx skills add sanity-io/context --all

# Install the broader Sanity Agent Toolkit skills.
pnpm dlx skills add sanity-io/agent-toolkit --all

# Register Sanity's developer/editor MCP in detected coding clients.
pnpm exec sanity mcp configure

# Register Clerk's remote MCP in detected coding clients.
pnpm dlx clerk@latest mcp install
pnpm dlx clerk@latest mcp list
```

The Sanity developer MCP can manage projects, schemas, and documents. Keep it
strictly separate from the deployed concierge's read-only Context URL.

### 2. Create a private Sanity project

Log in, then create a project with a private `production` dataset:

```bash
pnpm exec sanity login

pnpm exec sanity projects create "AeroDesk" \
  --dataset production \
  --dataset-visibility private \
  --json
```

Copy the returned project ID into `.env.local`:

```dotenv
NEXT_PUBLIC_SANITY_PROJECT_ID=<PROJECT_ID>
NEXT_PUBLIC_SANITY_DATASET=production
SANITY_STUDIO_PROJECT_ID=<PROJECT_ID>
SANITY_STUDIO_DATASET=production
SANITY_API_VERSION=2026-08-19
```

Optional: create a separate private test dataset:

```bash
pnpm exec sanity datasets create test \
  --project-id <PROJECT_ID> \
  --visibility private
```

### 3. Create separate read and write tokens

Create a Viewer token for server reads and the read-only Context connection:

```bash
pnpm exec sanity tokens add "AeroDesk Context Reader" \
  --project-id <PROJECT_ID> \
  --role viewer \
  --yes \
  --json
```

Create an Editor token for seat holds, bookings, tickets, and sanitized
Insights telemetry:

```bash
pnpm exec sanity tokens add "AeroDesk Server Writer" \
  --project-id <PROJECT_ID> \
  --role editor \
  --yes \
  --json
```

Copy each returned `key` into `.env.local`:

```dotenv
SANITY_API_READ_TOKEN=<VIEWER_TOKEN>
SANITY_API_WRITE_TOKEN=<EDITOR_TOKEN>
```

> Never prefix either token with `NEXT_PUBLIC_`. They are passwords and must
> remain server-only.

### 4. Allow the embedded Studio origin

```bash
pnpm exec sanity cors add http://localhost:3000 \
  --project-id <PROJECT_ID> \
  --credentials
```

Add your exact production origin later. Do not use a credentialed wildcard.

### 5. Deploy the schema and seed the demo

```bash
pnpm sanity:schema:deploy
pnpm sanity:seed
```

The seed creates:

- 5 airports;
- 3 cabin products;
- 1 fixed 136-seat aircraft;
- fare, travel, and membership policies;
- 120 flights across DXB ↔ LHR and LHR ↔ CDG;
- the `flight-concierge` Context document;
- **zero** unclaimed `seatState` documents.

The fixture window is intentionally pinned to **2026-08-20 through
2026-09-18**. The seed rejects another start date because each new window would
add another 120 flight IDs and consume the document allowance. If you want a
different fixed window in a fresh fork, change
`DEFAULT_DEMO_SEED_START_DATE` before the first seed and keep it stable.

> Do **not** run `pnpm sanity:migrate:sparse-seat-claims` on a fresh project.
> That guarded command exists only for upgrading the older dense-inventory
> version of this demo.

### 6. Enable embeddings

The projection includes useful airport, schedule, fare, cabin, amenity, policy,
and membership text while excluding seat snapshots and private records:

```bash
pnpm exec sanity datasets embeddings enable production \
  --project-id <PROJECT_ID> \
  --projection='{_type,iataCode,name,title,city,country,timezone,active,description,amenities,baggageCopy,cabinClass,policyKey,summary,details,commonQuestions[]{questionKey,question,answer,searchTerms},effectiveFrom,featureKey,terms,revision,currency,proSeatDiscountPercent,seatFeeRules[]{cabinClass,position,product,feeMinor,label},flightNumber,departureLocalDate,departureLocalTime,arrivalLocalDate,arrivalLocalTime,salesStatus,operationalStatus,origin,destination,cabinFares[]{cabinClass,baseFareMinor,currency}}' \
  --wait
```

Check the index:

```bash
pnpm exec sanity datasets embeddings status production \
  --project-id <PROJECT_ID>
```

### 7. Set the Context endpoint

Add this to `.env.local`:

```dotenv
SANITY_CONTEXT_MCP_URL=https://api.sanity.io/v2026-03-03/context/mcp/<PROJECT_ID>/production/flight-concierge?embeddings=true
```

The runtime validates the URL, requires HTTPS on deployment, requires the
current `/context/mcp/` path, and forces `embeddings=true`.

Context will become fully available after the schema and embedded Studio are
registered in step 13.

### 8. Create and link a Clerk application

Use Clerk's current CLI through pnpm:

```bash
pnpm dlx clerk@latest auth login
pnpm dlx clerk@latest apps create "AeroDesk" --json
pnpm dlx clerk@latest link --app <APPLICATION_ID>
pnpm dlx clerk@latest env pull --file .env.local
pnpm dlx clerk@latest enable billing --for users --yes
pnpm dlx clerk@latest doctor --json
```

The env pull should provide:

```dotenv
NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=pk_test_...
CLERK_SECRET_KEY=sk_test_...
```

The existing sign-in, sign-up, and redirect paths are already listed in
`.env.example`.

### 9. Configure Clerk User Billing

In the Clerk development Dashboard:

1. Open **Billing → User Plans**.
2. Create a public User Plan with slug **`pro`**.
3. Set the price to **USD $19 monthly**.
4. Create feature **`ai_concierge`**.
5. Create feature **`seat_selection_discount`**.
6. Attach both features to `pro`.
7. If Organizations are enabled, make organization membership optional so a
   personal User Plan can be purchased.

The exact slugs matter because the server calls:

```ts
auth().has({ feature: "ai_concierge" });
auth().has({ feature: "seat_selection_discount" });
```

Clerk's development gateway is enough for this demo. A real launch needs a
production Clerk instance and production payment-gateway configuration. The
app does not mirror subscription state into Sanity and does not need a Clerk
billing webhook.

### 10. Add Anthropic and cron secrets

```dotenv
ANTHROPIC_API_KEY=sk-ant-...
ANTHROPIC_MODEL=claude-sonnet-5
CRON_SECRET=<A_LONG_RANDOM_VALUE>
```

`CRON_SECRET` protects `/api/cron/insights` in production. You can generate a
local value with:

```bash
openssl rand -hex 32
```

### 11. Run locally

```bash
pnpm dev
```

Use **`http://localhost:3000`**, not `127.0.0.1`.

| URL                              | Purpose                                                |
| -------------------------------- | ------------------------------------------------------ |
| `http://localhost:3000`          | Home, split-flap hero, public search, upcoming flights |
| `http://localhost:3000/book`     | Focused manual booking flow                            |
| `http://localhost:3000/my-trips` | Signed-in tickets                                      |
| `http://localhost:3000/pro`      | Clerk PricingTable and Pro upgrade                     |
| `http://localhost:3000/account`  | Clerk profile and subscription management              |
| `http://localhost:3000/studio`   | Embedded Sanity Studio                                 |

At this point manual search, seats, and dummy checkout can be tested. Context
may still report that a deployed Studio application is required until the next
step is complete.

### 12. Deploy to Vercel

The easiest path is to import the repository in the Vercel Dashboard, use Node
24, and add every value from `.env.local` to the appropriate environment.

Or use the CLI through pnpm:

```bash
pnpm dlx vercel@latest login
pnpm dlx vercel@latest link
pnpm dlx vercel@latest --prod
```

Add the live origin to Sanity CORS:

```bash
pnpm exec sanity cors add https://<YOUR_DOMAIN> \
  --project-id <PROJECT_ID> \
  --credentials
```

`pnpm build` automatically extracts the embedded Studio manifest into
`public/studio/static`. Schema deployment remains a separate authenticated
step and is never hidden inside the build.

### 13. Register the embedded Studio

Sanity Context needs a deployed schema and a registered Studio application.
After `https://<YOUR_DOMAIN>/studio` is live, run:

```bash
SANITY_REGISTER_EXTERNAL=true pnpm exec sanity deploy \
  --external \
  --schema-required \
  --url https://<YOUR_DOMAIN>/studio \
  --title "AeroDesk Studio" \
  --yes
```

> **Fork warning:** `sanity.cli.ts` contains Studio app IDs belonging to the
> original AeroDesk project. Do not reuse them in another project. Before the
> first external registration, remove the original external `appId` fallback
> from that config so Sanity creates your app registration, then keep the
> returned ID in `SANITY_EXTERNAL_STUDIO_APP_ID` for future deployments.

Once registered, verify the Context endpoint's `/initial-context` response and
run the full data verifier:

```bash
pnpm sanity:verify:data
```

If the Context URL was added to Vercel after the first deployment, redeploy so
the concierge receives it.

### 14. Run Insights classification

Create a concierge conversation, leave it idle for ten minutes, then run:

```bash
pnpm insights:classify
```

The production classifier runs daily at **03:00 UTC** through `vercel.json`.
It requires:

- `CRON_SECRET`;
- `ANTHROPIC_API_KEY`;
- `SANITY_API_WRITE_TOKEN`;
- the Sanity project and dataset variables.

`sanity.blueprint.ts` is intentionally empty because the original
organization's Sanity Scheduled Functions allowance is already occupied. Do
not deploy the classifier as a Sanity Function unless you deliberately redesign
that setup.

### First-time setup checklist

- [ ] [Clerk account](https://go.clerk.com/sonny) created.
- [ ] [Sanity account](https://sanity.io/get-started?coupon=sonny) and private project created.
- [ ] Viewer and Editor Sanity tokens stored only in `.env.local`.
- [ ] Local and production CORS origins added.
- [ ] Schema deployed and quota-safe seed completed.
- [ ] Embeddings enabled and status ready.
- [ ] `flight-concierge` Context URL set.
- [ ] Clerk app linked and `clerk doctor --json` passes.
- [ ] User Plan `pro` costs $19 monthly and has both exact feature slugs.
- [ ] Anthropic and cron secrets configured.
- [ ] App deployed and `/studio` registered with Sanity.
- [ ] `pnpm sanity:verify:data` passes.
- [ ] A signed-in Pro user can complete a concierge request and reach checkout.

---

## 🎭 Demo Script

The seed is engineered so each step is reproducible.

1. **Open `/studio`.** Show airports, the three cabin products, fare policy,
   flights, the fixed aircraft, Context configuration, and Insights.
2. **Search manually.** Use LHR → CDG, depart **2026-08-21**, return
   **2026-08-24**, Economy. Pick SC201 outbound and SC202 return.
3. **Show the aircraft.** First is at the nose, followed by Business and
   Economy. Only Economy is selectable for this itinerary.
4. **Race-safe hold.** Select a seat on each leg. The app creates both sparse
   claims and the booking in one transaction.
5. **Show Pro pricing.** A $12 window-seat fee becomes $9.60 for Pro; the base
   fare does not change.
6. **Complete dummy checkout.** Enter only a legal name, choose the successful
   demo-payment outcome, and open the ticket in My Trips.
7. **Open the concierge as Pro.** During the original fixture dates, ask:

   > _“I need a flight in 2 days' time, early morning around 9am, from London
   > to Paris. Window seat preferred—find the cheapest ticket available.”_

   For a timeless recording, use the explicit date:

   > _“Find the cheapest Economy flight from London to Paris on 21 August
   > 2026 around 9am. I prefer a window seat.”_

8. **Explain the trace.** Semantic search resolves the cities; hard GROQ
   filters the published schedule; a protected tool checks live seats.
9. **Click a seat reply and book.** Approve the hold, then follow **Continue to
   checkout**. The model never sees the passenger or payment step.
10. **Run Insights.** After the idle period, run `pnpm insights:classify` and
    review success, sentiment, and content gaps in Studio.

---

## 🐛 Common Issues and Solutions

| Problem                                     | Fix                                                                                                                                                    |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `/studio` asks for a CORS origin            | Add the exact origin with `pnpm exec sanity cors add <ORIGIN> --project-id <ID> --credentials`.                                                        |
| Context says a deployed Studio is required  | Deploy the schema, deploy the Next.js app, and register the live `/studio` URL as an external Studio.                                                  |
| Context says embeddings are disabled        | Run the embeddings enable command and keep `?embeddings=true` on the Context URL.                                                                      |
| Concierge returns `401`                     | Sign in first.                                                                                                                                         |
| Concierge returns `403`                     | The current Clerk subscription does not include `ai_concierge`. Attach it to the active `pro` User Plan.                                               |
| Concierge returns a configuration `503`     | Add `ANTHROPIC_API_KEY`, `SANITY_CONTEXT_MCP_URL`, and `SANITY_API_READ_TOKEN`.                                                                        |
| `<PricingTable />` is empty                 | Enable Billing for users and create the public `pro` plan under **User Plans**.                                                                        |
| Personal checkout is unavailable            | If Organizations are enabled, make membership optional and use a User Plan rather than an Organization Plan.                                           |
| No flight appears                           | Use DXB ↔ LHR or LHR ↔ CDG and a date from 2026-08-20 through 2026-09-18. The app will otherwise show the next available seeded flight for that route. |
| Document usage rises unexpectedly           | Do not create new seed windows or dense seat documents. A clean seed is 135 tracked documents with zero seat claims.                                   |
| A seat is suddenly unavailable              | Another hold won the atomic create/revision race. Refresh the seat map and choose another seat.                                                        |
| Insights has no sentiment or classification | Add the Anthropic/write-token env vars, wait ten minutes after the conversation, then run `pnpm insights:classify`.                                    |
| Clerk behaves differently on local URLs     | Use `http://localhost:3000`, not `127.0.0.1`.                                                                                                          |
| A fork cannot register Studio               | Remove the original project app ID fallback in `sanity.cli.ts`, create a new external registration, and retain its returned app ID.                    |
| Playwright is missing browsers              | Run `pnpm exec playwright install chromium webkit`.                                                                                                    |

---

## 🧪 Verification

```bash
pnpm lint
pnpm typecheck
pnpm test
pnpm build
```

Or run the combined local gate:

```bash
pnpm verify
```

`pnpm verify` runs lint, typecheck, unit tests, and the production build. It
does not run Playwright.

For browser tests:

```bash
pnpm exec playwright install chromium webkit
pnpm test:e2e
```

For schema work:

```bash
pnpm sanity:typegen
```

That extracts `schema.json` and regenerates `sanity.types.ts`.

---

## 🏆 Take It Further

- Connect a real airline/GDS search provider while keeping Sanity for editorial
  cabin, policy, and destination content.
- Move production inventory and passenger records to a dedicated reservation
  database.
- Add multiple travelers and mixed-cabin itineraries.
- Add cancellation, rebooking, baggage, and disruption workflows.
- Replace the dummy payment with a PCI-compliant payment processor.
- Add airport autocomplete beyond the five seeded airports.
- Add multilingual Context instructions and localized flight policies.
- Turn repeated Insights content gaps into Studio tasks for editors.

---

## 📋 Quick Reference

### Commands

| Command                                  | What it does                                                    |
| ---------------------------------------- | --------------------------------------------------------------- |
| `pnpm dev`                               | Start the Next.js app and embedded Studio                       |
| `pnpm build`                             | Extract the Studio manifest and build Next.js                   |
| `pnpm sanity:schema:deploy`              | Deploy the current schema to Sanity                             |
| `pnpm sanity:typegen`                    | Extract schema and regenerate Sanity types                      |
| `pnpm sanity:seed`                       | Seed the fixed, quota-safe demo data                            |
| `pnpm sanity:verify:data`                | Verify document counts, inventory, Context filter, and endpoint |
| `pnpm sanity:migrate:sparse-seat-claims` | Guarded legacy migration—never a fresh-install step             |
| `pnpm insights:classify`                 | Classify eligible Context conversations now                     |
| `pnpm verify`                            | Lint, typecheck, test, and production build                     |
| `pnpm test:e2e`                          | Run Playwright browser coverage                                 |

### Key files

| Path                                  | Purpose                                                         |
| ------------------------------------- | --------------------------------------------------------------- |
| `src/app/api/concierge/route.ts`      | Pro gate, MCP client, streaming, and sanitized telemetry        |
| `src/lib/ai/context-flight-search.ts` | Semantic airport resolution and hard Context GROQ search        |
| `src/lib/ai/concierge.ts`             | Claude agent, tools, approval rules, and checkout handoff       |
| `src/lib/bookings.ts`                 | Quotes, atomic holds, confirmations, idempotency, and retention |
| `src/lib/seats.ts`                    | Sparse live-seat overlay and recommendations                    |
| `src/components/booking/`             | Refactored manual booking stages and controller hooks           |
| `src/components/concierge/`           | Responsive concierge drawer and structured widgets              |
| `sanity/schemaTypes/`                 | Editorial and operational Sanity schemas                        |
| `sanity/scripts/seed.ts`              | Fixed quota-safe catalog, schedule, and Context seed            |
| `sanity/scripts/contextConfig.ts`     | Context slug, allowlist, and flight-domain instructions         |
| `sanity/scripts/verifyData.ts`        | Read-only quota and transaction-invariant verifier              |
| `functions/classify-conversations/`   | Context Insights classifier shared by local CLI and cron        |
| `sanity.config.ts`                    | Embedded Studio, structure, actions, Context, and Insights      |
| `sanity.cli.ts`                       | CLI project/dataset overrides, Studio registration, and TypeGen |
| `src/proxy.ts`                        | Clerk request handling with `/studio` kept outside Clerk auth   |
| `vercel.json`                         | Daily protected Insights cron                                   |

### Source-of-truth boundary

| Data or capability                                   | Owner                                         |
| ---------------------------------------------------- | --------------------------------------------- |
| Airports, aircraft, cabins, fares, flights, policies | Published Sanity documents                    |
| Schema-aware AI discovery                            | Read-only Sanity Context MCP                  |
| Seat claims, holds, bookings, tickets                | Server-only Sanity client and transactions    |
| Identity and Pro features                            | Clerk                                         |
| Concierge reasoning                                  | Anthropic through Vercel AI SDK               |
| Flight payment                                       | Explicit simulator; no card data is collected |

### Environment variables

| Variable                            | Where used                         | Exposure          |
| ----------------------------------- | ---------------------------------- | ----------------- |
| `NEXT_PUBLIC_APP_URL`               | Canonical application URL          | Public            |
| `NEXT_PUBLIC_SANITY_PROJECT_ID`     | Site and embedded Studio           | Public identifier |
| `NEXT_PUBLIC_SANITY_DATASET`        | Site and embedded Studio           | Public identifier |
| `SANITY_STUDIO_PROJECT_ID`          | CLI override                       | Server/CLI        |
| `SANITY_STUDIO_DATASET`             | CLI override                       | Server/CLI        |
| `SANITY_API_READ_TOKEN`             | Catalogue reads and Context MCP    | **Secret**        |
| `SANITY_API_WRITE_TOKEN`            | Holds, bookings, tickets, Insights | **Secret**        |
| `SANITY_CONTEXT_MCP_URL`            | Concierge Context connection       | Server            |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk browser SDK                  | Public            |
| `CLERK_SECRET_KEY`                  | Clerk auth and feature checks      | **Secret**        |
| `ANTHROPIC_API_KEY`                 | Concierge and classifier           | **Secret**        |
| `ANTHROPIC_MODEL`                   | Concierge model override           | Server            |
| `CRON_SECRET`                       | Protects Insights cron             | **Secret**        |

---

## 📜 Security, Scope, and Notices

- Never commit `.env.local`, Sanity tokens, Clerk secret keys, Anthropic keys,
  or cron secrets.
- Never expose a Sanity write token or the developer MCP to the browser or AI
  concierge.
- Passenger and payment details stay outside chat.
- No passport, date of birth, card number, CVV, or billing address is stored.
- This demo has no live airline inventory, real payment processing,
  cancellation, rebooking, baggage flow, multi-passenger booking, guest
  checkout, or mixed-cabin itinerary.
- A production airline should move inventory, payments, and passenger data to a
  dedicated reservation backend.
- This repository does not currently include a license file. Add one before
  redistributing it under a specific open-source license.

Signup links in this README use the project owner's existing campaign URLs:
**[Clerk →](https://go.clerk.com/sonny)** ·
**[Sanity →](https://sanity.io/get-started?coupon=sonny)** ·
**[Join the AI Community →](https://www.papareact.com/ztoh-form)**

---

Built to demonstrate one clear pattern: let the agent understand the request,
let Sanity Context find the right published content, and let authenticated
server code protect the booking.
