# Design QA

## Comparison target

- Empty-state source: `/var/folders/6k/db9vczs93kzdzm4qd0sxyt600000gn/T/codex-clipboard-1d4b963c-dae7-4d9f-acf1-cc25ec30fd97.png` (900 × 902 px).
- Empty-state implementation: `test-results/design-qa/concierge-empty-tall-pill.png` (900 × 900 px browser raster).
- Empty-state combined comparison: `test-results/design-qa/concierge-empty-before-after.png`.
- Quote-state source: `/var/folders/6k/db9vczs93kzdzm4qd0sxyt600000gn/T/codex-clipboard-cb8d664c-4ebb-4388-956a-af34bc7d572a.png` (936 × 1346 px).
- Quote-state implementation: `test-results/design-qa/concierge-quoted-tall-pill.png` (900 × 900 px browser raster).
- Quote full-view comparison: `test-results/design-qa/concierge-quote-before-after.png`.
- Quote panel comparison: `test-results/design-qa/concierge-quote-panel-comparison.png`.
- State: signed-in Pro concierge, empty and quoted London → Paris one-way states.
- Normalization: the empty source was cropped by 2 px to an equal 900 × 900 comparison canvas. The taller quote source was proportionally fit onto a 900 × 900 canvas; a second comparison crops both visible dialog surfaces and normalizes them to the same 600 px width. The connected browser exposed exact 900 × 900 raster captures but not a reliable CSS viewport/device-density override, so breakpoint-level pixel parity is not claimed.

## Full-view findings and iteration history

### Earlier P1 — empty panel lacked useful hierarchy and felt unfinished

- Evidence: the source had one sentence over a large blank region, then suggestions and the composer.
- Fix: added a concise trip-planning introduction, three scannable capability rows, and a checkout/privacy boundary while keeping the suggestions and composer visible.
- Post-fix evidence: `concierge-empty-before-after.png` shows a taller, information-rich dialog with no empty dead zone.

### Earlier P1 — open dialog hid its bottom-right launcher

- Evidence: the source screenshot had no persistent pill while the dialog was open.
- Fix: kept the launcher visible, changed its open-state copy to `Open · tap to minimize`, and positioned both launcher and dialog from the same sticky-flow offset.
- Post-fix evidence: both 900 × 900 implementation captures show the pill below the dialog without overlap. A 568 × 360 short-landscape browser check also confirmed no intersection between the panel and pill.

### Earlier P1 — robotic reservation language and repeated assistant labels

- Evidence: the source repeated `AeroDesk` on every assistant card and asked to `request the ten-minute hold`.
- Fix: removed visible assistant name tags, added one circular assistant avatar per assistant turn, and changed the approval language to `Would you like to book it?` with `Continue booking` as the action. The next successful step sends the traveler to the existing payment screen.
- Post-fix evidence: `concierge-quote-panel-comparison.png` shows the avatar-led message group, no repeated name tag, and the simplified booking question.

### Earlier P2 — cramped type and message rhythm

- Evidence: the source quote text sat close to the quote card with small body copy.
- Fix: increased assistant prose size and line height, enlarged quote metadata, and added consistent spacing between avatar, quote widget, prose, approval, and composer.
- Post-fix evidence: the focused quote comparison shows clearer separation and more readable hierarchy.

## Required fidelity surfaces

- Fonts and typography: existing system/SF optical stack retained; body copy, line height, quote hierarchy, and message spacing are now legible at the inspected desktop and compact states. No truncation affects the primary booking action.
- Spacing and layout rhythm: the dialog is intentionally taller, the conversation owns its scroll area, the composer stays anchored, and the open launcher does not cover the panel.
- Colors and visual tokens: the white concierge surface, neutral border, pale user bubble, green live/quote states, and cyan assistant accent remain consistent with the existing premium site system.
- Image and asset fidelity: no photographic assets are present in this component. Existing library icons remain sharp and consistent; the assistant uses the established spark icon inside a circular avatar rather than a text glyph or placeholder.
- Copy and content: empty-state guidance is useful without exposing implementation jargon; the traveler sees `Would you like to book it?`, while the technical ten-minute reservation behavior remains behind the approval action.

## Focused interaction evidence

- Closing and reopening preserves the conversation.
- The conversation auto-scrolls only after messages exist, so the richer empty state opens at the top.
- The launcher toggles the dialog and remains keyboard focusable while open.
- The signed-in quote flow rendered the $168.60 one-way quote and the booking question with no console errors or warnings.
- No reservation was approved or created during visual QA.

## Verification

- CSS parse regression at `globals.css:1312` was fixed.
- Lint, TypeScript, and the Next.js production build passed after the UI changes.
- No new unit tests were added or run, per request.

No actionable P0, P1, or P2 findings remain in the inspected states. The source and implementation use different responsive captures, so exact breakpoint-level pixel matching remains outside this comparison; the requested hierarchy, copy, persistence, and interaction corrections are visibly present.

final result: passed
