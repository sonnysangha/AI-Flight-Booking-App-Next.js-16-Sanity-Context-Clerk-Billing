# Flight Booking Sanity Studio

The Studio is embedded in the root Next.js application at `/studio`. Its schemas, custom
Structure, document actions, seed utilities, and data-verification scripts live in this folder;
the Studio and website ship in one Next.js deployment. Published editorial content is available
to the concierge through Sanity Context. Operational seat, booking, ticket, and Insight records
remain read-only in Studio and excluded from the Context filter.

## Local commands

Run these from the repository root:

```bash
pnpm dev
pnpm exec sanity schemas extract --force --enforce-required-fields --path schema.json
pnpm exec sanity typegen generate
pnpm exec vitest run sanity/tests
pnpm build
```

Open `http://localhost:3000/studio`. There is no separate Studio development server or
top-level Studio package.

## Embedded manifest and Dashboard

An embedded Studio must expose its workspace manifests below its mounted route. Generate them
before the production Next.js build:

```bash
pnpm exec sanity manifest extract --path public/studio/static
```

The deployed files must be reachable at `/studio/static/`. `next-sanity` supplies the Dashboard
bridge; do not inject a second copy. After the embedded production route is verified, register its
full URL as a separate external Studio entry:

```bash
SANITY_REGISTER_EXTERNAL=true pnpm exec sanity deploy --external \
  --url https://aerodesk-sanity-context.vercel.app/studio \
  --title "Flight Booking Sanity Context" --yes
```

The explicit environment flag selects the embedded Studio's distinct app ID, so repeat runs update
that registration and cannot repurpose either hosted registration. Keep the route publicly
reachable so Sanity can load the static shell; Sanity still authenticates editors and enforces
project roles before content can be read or changed.

## Schema and demo data

Deploy the schema before seeding because the seed includes a verified `sanity.agentContext`
document from `@sanity/context`:

```bash
pnpm exec sanity schemas deploy
pnpm exec sanity exec sanity/scripts/seed.ts --with-user-token
```

The seed uses the Sanity CLI user token (`--with-user-token`), creates published documents,
and never prints credentials. Its permanent default window starts on `2026-08-20`, matching the
deployed flight IDs, so rerunning it on a later calendar day cannot add flights. Set
`SEED_START_DATE=YYYY-MM-DD` only when deliberately creating a different 30-day fixture window;
doing so alongside the default window increases document usage. Reruns use `createIfNotExists`,
create zero `seatState` documents, and never reset real seat holds or bookings.

Editors open a new flight with the **Open for sale** document action. The action validates the
locked three-cabin aircraft and active fare policy, then publishes the flight with an immutable
136-seat layout snapshot in one revision-guarded transaction. It does not pre-create inventory
documents. A deterministic `seatState` document is a sparse operational claim created only for a
real hold or booking; a missing claim means the seat is available. First Class uses A-D-G-K in
rows 1–2; Business uses A-C/D-F in rows 3–7; Economy uses ABC/DEF in rows 8–25.

To target the isolated dataset:

```bash
NEXT_PUBLIC_SANITY_DATASET=test SANITY_STUDIO_DATASET=test pnpm exec sanity schemas deploy
SANITY_STUDIO_DATASET=test pnpm exec sanity exec sanity/scripts/seed.ts --with-user-token
```

The schema command sets both variables intentionally: the CLI target and the browser-compatible
workspace configuration must agree. Seed, migration, and verification scripts use the CLI target,
so their test commands only need `SANITY_STUDIO_DATASET=test`.

For the one-time dense-to-sparse quota migration, run:

```bash
pnpm exec sanity exec sanity/scripts/migrateSparseSeatClaims.ts --with-user-token
```

It hard-aborts if any booking, ticket, active hold, or ambiguous claim exists; deletes only the original seeded
demo states; and resets each flight's remaining-seat baseline from its unblocked snapshot. It is
safe to re-run. Its delete and post-check scopes are limited to the 120 fixed-window `flight.demo.*` fixtures;
unrelated sparse seat claims are preserved and reported. Verify the resulting dataset with:

```bash
pnpm exec sanity exec sanity/scripts/verifyData.ts --with-user-token
```

This checks the 135-document clean baseline, zero demo seat claims, every 136-seat A-D-G-K layout, cabin remaining
counts, Context allowlist, and hosted `/initial-context` response.

## Existing hosted Studios

The previously deployed production and test Studios remain available from their last uploaded
bundles. Moving source files does not change either hosted application or any Content Lake data.
Do not run `sanity deploy` as part of this restructuring, and do not remove the existing deployment
app IDs from `sanity.cli.ts`. Embedded Studio releases now happen with the Next.js deployment;
schema deployment remains an explicit, separate command.

The production Context endpoint after Studio/schema deployment is:

```text
https://api.sanity.io/v2026-03-03/context/mcp/l4hrmf0b/production/flight-concierge?embeddings=true
```

Both datasets use an embeddings projection containing only public airport, cabin, fare, schedule,
policy, embedded common-question, and membership-benefit fields. It excludes each flight's 136-seat snapshot and all
`seatState`, booking, ticket, passenger, and Insight data. Semantic airport resolution is followed
by a separate hard GROQ flight query; live seats remain an authenticated application read.

The seed contains no real passenger or payment data. Runtime booking code is the only writer for
`seatState`, `booking`, and `ticket` documents.
