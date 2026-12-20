---
name: "visual-balance"
description: "Read when a UI piece 'feels off', 'unbalanced', 'heavy on one side', 'lopsided' or 'congested', or before showing any card, panel, box, hero, empty state or section you designed. Measures where visual weight actually sits (per-pixel contrast from the background, centre of mass, quarters, diagonal, which element carries it, crowding) and draws an overlay on the live UI, then runs the diagnose -> fix weight with weight -> measure every option loop. Works on any URL or local file (CLI) or inside an agent's browser tab."
---

# Visual balance

A layout feels off long before anyone can say why, and an agent can't see the screen at all. This skill turns "it feels unbalanced" into numbers and a picture that point at the element responsible, so the fix moves the actual weight instead of rearranging boxes.

## The model

Every pixel weighs its colour distance (CIE76 delta E) from the surface colour. So contrast, dark-on-light, bright-on-dark and saturation all add weight, and size adds it by area. The balance point is the centre of mass of that weight: Arnheim's lever, where weight far from the centre pulls harder ("Art and Visual Perception"; Smashing Magazine, "Visual Weight and Direction", 2014). The eye's resting point, the optical centre, sits slightly above the geometric centre, so the default target height is 47%.

Not modelled: meaning (faces, readable words), isolation, texture complexity, and the top/right bias Arnheim proposed, which has never been confirmed. Arnheim said himself that most weight factors were untested, so treat the output as evidence for a judgement, not a verdict.

## Run it

CLI (any URL or local file, several targets give a comparison table):
```bash
node scripts/balance.mjs <url-or-file> [more...] -s ".card" [--theme dark|light] [--width 1440] [--out ./balance-out] [--bg "#0b0b0c"] [--heat 4]
# needs Node 18+ and Playwright: npm i -D playwright && npx playwright install chromium
# or VB_PLAYWRIGHT_DIR=<folder with playwright>, CHROME_PATH=<browser binary>
```
It writes `NN-<name>.png` (the overlay) and `.json` (all numbers) per target, and prints a summary.

Inside an agent's browser tab (Playwright-style `page`):
```js
await page.evaluate(await fs.readFile('<skill>/scripts/balance.js', 'utf8'));
await page.evaluate((s) => window.__visualBalancePrepare(s), '.card');   // instant scroll + wait until still
const shot = await page.screenshot();                                    // viewport, png or jpeg
const r = await page.evaluate((o) => window.__visualBalance(o),
  { png: 'data:image/jpeg;base64,' + Buffer.from(shot).toString('base64'), selector: '.card' });
// r.overlay is a PNG data URL; everything else is numbers
```
Always call prepare before the screenshot. Sites with `scroll-behavior: smooth` otherwise get captured mid-scroll. The measure step refuses to run if the page moved after prepare.

## Read it

Read the overlay first. The pink glow shows where the weight is (blurred, multiplied on light surfaces and added on dark ones). The solid dot is the balance point, with a line back to the centre ring. The blue boxes are the three heaviest elements with their share, and the four numbers beside the centre are the quarters.

| Number | Meaning |
|-|-|
| quarters TL TR BL BR | share of all weight in each quarter |
| left/right, top/bottom | halves; can look fine while the quarters are not |
| diagonal | (TL+BR) - (TR+BL), in points. A large value means weight sits on one diagonal even when the halves read 50/50 |
| centre of mass | balance point in % of width and height |
| heaviest | elements ranked by the weight they carry. Repeated siblings (dots, chips, rows) roll up into one group |
| frame/surface | weight owned by the measured element's own fill and border |
| crowding | words, text pieces, % of area covered by text, distinct text styles (font, size, weight, colour) |

Flags use starting thresholds, calibrated on the three cases below. They tell you where to look and are judged against intent:
- left/right outside 40-60
- diagonal above 25 points
- centre of mass more than 12 points of height off the optical centre
- a quarter under 10%
- one element above 35% and 1.5x the next one
- more than 7 text styles

## The loop

1. **Pick the frame the eye judges.** That's the card, box, panel or content column, not the full-width section. A left-aligned reading column inside a 1440 section always measures "left-heavy" and means nothing.
2. **Measure every state and theme.** Empty, filled, hover, loading, dark, light. One state's balance can be the opposite of another's (case 3).
3. **Diagnose before fixing.** Read the overlay, then list causes in three groups:
   - weight: what is heavy and where
   - structure: frames, halves, containers that don't match
   - alignment: edges, gaps, baselines

   Name the element behind each cause.
4. **Fix weight with weight.** Moving or regrouping boxes rarely changes the split (case 1). What moves it:
   - lighten the heaviest element (value, size, saturation)
   - move or re-anchor the brightest text
   - put a counterweight in the empty quarter

   A counterweight should be a UI element (a rule, track, frame, chip, icon, small graphic) rather than more text.
5. **Build 2-4 structurally different options as switches** (`?bal=1..4`) and measure them all in one CLI run. Each option states which number it moved and by how much. If an option doesn't move the target number, say so before showing it.
6. **Show the overlay next to the UI with the comparison table.** Recommend one option. The numbers support the pick; the look decides it.

## Cases (real projects, names removed)

1. **Storage-tier card (dark).** Measured 41/17/11/31 (TL/TR/BL/BR): a diagonal pull although left/right read 52/48. Cause: a bold three-line tier label top-left, a dot matrix bottom-right, and two near-empty quarters. Three structural options (twin panels, one table, full-width rows) all passed layout checks and all left the split at about 40/18/11/31. Only lightening the heavy top-left block would have moved it. The designer then picked a structural option and asked for a UI element to bridge the halves, so balance was one input, not the decider.
2. **Retrieval tray (dark, 452x194).** 80/20 left/right: every bright line of text started at the left edge. Crowding was 67 words, 40% text coverage and 13 type styles, against 26-30 words and 5-11 styles on sibling cards. Three restructures cut words to 29-40 but only moved left/right to 68-73. Lesson: to fix balance, move or re-anchor the bright text itself, for example by right-aligning the answer.
3. **Query box (dark).** With a question typed, the orange Run button alone carried 45% of the box's weight in one corner. With the box empty, Run is hidden and 82% of the weight sat on the left. A bright monospace context line outweighed the placeholder (42% vs 11%). Starting from 39/61, four options measured between 33/67 and 54/46 left/right. A compact square Run plus a quieter context line came closest to even. Any fix had to hold in both states.

## Acceptance checks

- [ ] Frame chosen deliberately and named; not a full-width wrapper around a left column
- [ ] Every state and theme the user sees was measured
- [ ] Causes are tied to named elements from the heaviest list, not to adjectives
- [ ] Each option reports which number it moved; options that move nothing are labelled so
- [ ] Overlay shown with the options; the pick is argued by look plus numbers, never by numbers alone
- [ ] Known-answer test still passes after edits to the script: one black square at (100,100) in an 800x400 white box gives centre of mass 13,25 and TL 100

## Failure log

- Captured mid smooth-scroll: the overlay sat about 40px off its elements. Fixed by `__visualBalancePrepare` (instant scroll, waits until still, guards on scroll position).
- A 60-dot matrix showed up as 60 separate 1% elements and hid the real 64% block. Fixed by rolling up 3+ same-kind siblings into their parent.
- "One element carries 50%" fired on two mirrored twins. Dominance now also requires 1.5x the next element.
- Full-width section measured 77/23 "left-heavy" on a normal reading layout. Measure the content frame instead (loop step 1).
