---
name: "reference-hunt"
description: "Read before looking for design references or inspiration of any kind (UI, dashboards, sections, components, interactions, motion, illustration, brand, layout), whenever someone says 'find references', 'reference hunt', 'look at good examples', 'what do the best products do', or before designing something new. Turns a vague ask ('dashboard UI') into the specific problems worth searching, sends each problem to the sources that actually hold answers (shipped products, curated taste, outside the category), decides first whether the problem sits in the core (the job, the information) or the outer layer (look and feel), keeps only references whose mechanism can be named in one sentence, and lays the result out as a pan/zoom canvas with numbered marks on exactly what is good in each reference. Includes canvas.mjs, which captures every reference, flags weak hunts and builds the canvas."
---

# Reference hunt

Searching "dashboard UI" returns the average dashboard, and the average is what you are trying to beat. Good references don't come from a better search box. They come from knowing what you're looking for before you look: the specific problem, stated so that products in other categories, and things that aren't software at all, can answer it too.

## 1. First decide what you're solving: core or outer layer

Before any reference, decide which layer the problem is in.

- **Core**: the job and the information. What is shown, in what order, compared to what, and what the person can do next. Structure, states, flows.
- **Outer**: look and feel. Type, colour, density, material, motion, tone.

The test: "If this were drawn perfectly, would the person still fail at the job?" If yes, it's core. If they'd succeed but it feels cheap, heavy, dated or generic, it's outer.

What people say gives it away. "I can't tell which one is broken" or "I didn't know where to go next" is core. "It looks generic" or "it feels heavy" is outer. A screen that looks bad and also fails the job is core first: prettier references won't add a missing comparison.

It matters because the two are found in different places and judged differently. A core problem hunted with look references gives a prettier version of the same failure. An outer problem hunted with structure references gives a redesign nobody asked for.

Write the verdict, the test and the reason first (`layer` in refs.json), and mark each problem core or outer. While the core is open, park the outer questions in a list and hunt them afterwards.

## 2. Break the ask down before opening anything

Write `brief.md` (template: `assets/brief-template.md`) by walking down this ladder. Stop searching at level 0 or 1.

| Level | What you write | "Dashboard UI" example |
|-|-|-|
| 0 Surface | The category name | dashboard UI (never search this) |
| 1 Job and moment | Who arrives, why, what they decide or do next | A developer opens it the morning after shipping, to see if the integration is healthy and what it costs |
| 2 Problems | Each part of the screen as a problem, written as a verb | Spot the one failing source among 40. Tell if today's number is normal. Get from a spike to its cause in one step |
| 3 Abstract question | The problem with the category words removed, so other fields can answer it | How do you show many things' status so the odd one pops? How does a number show it's unusual for itself? |
| 4 Look (outer layer) | Separate questions for type, density, colour, material, motion | How do the best dark data surfaces use one accent? |

Rules:
- 3 to 6 problems. A problem that still contains the category word ("a better dashboard header") is still level 0. Rewrite it.
- Level 3 is where the good references come from. "Show many statuses so the odd one pops" leads to airport departure boards, server rack LEDs, stock heat maps and contribution graphs. "Dashboard" leads to Dribbble.
- Look (level 4) is its own hunt. Never judge a structure reference by its colours, or a colour reference by its layout.
- If the ask is a redesign, list what the current version fails at first. Those failures are the problems.

## 3. Write the bar before looking

In the brief, write 2 to 5 hard tests a reference must pass. Write them before seeing anything, so taste can't drift to whatever shows up first. For example:
- Shipped and used by real people, not a concept shot (for structure and states).
- Handles our real scale: 40 items, long names, empty, error.
- Works in dark and light.
- Has a named maker whose craft you'd stand behind.
- Doesn't carry the meaning with the thing we already rejected (for example "no connecting lines").

Also write the quotas:
- at least 3 references per problem
- at least 3 different source types overall
- at least 30% from outside the category

## 4. Send each question where its answers live

| Question type | Where to look | Watch out for |
|-|-|-|
| How real products handle a flow, state or edge case | Mobbin, Refero, Page Flows, Nicelydone; the product itself (sign up and use it); its changelog and docs | Screenshots hide states. Record the flow or use it yourself |
| Best-in-class craft of one component | Named products known for craft (Linear, Stripe, Vercel, Raycast, Things, Arc, Figma); their designers' posts on X; 60fps.design for interactions | Marketing pages show polished fakes; check the real app |
| Look and taste | Recent (formerly Godly), Savee, Cosmos, Are.na channels, Pinterest boards made by designers, designers on X | Galleries skew to motion-heavy portfolio work. Take one idea, not the approach |
| Outside the category (level 3) | Physical objects, signage, maps, instruments, print, science plates, games, data art (museum open-access archives, Wikimedia Commons, information-design awards) | Need a one-sentence mechanism that transfers, or it's just a nice picture |
| Motion | 60fps.design, Rive community, launch films on X, the product itself filmed frame by frame | Judge at real speed, not from a still |
| Why something works | Case studies, engineering and design blogs, HN threads, talks | Claims without screenshots |

Start with the person's own collection when there is one: their bookmarks, pins, past boards and the references they already approved or rejected. Taste lives there, not in your idea of good.

Never present recall as a hunt. A list from memory with working links is not a hunt. Every reference has to be found, opened and looked at in this session.

## 5. Keep only what you can explain, and mark it

For each candidate, open the real thing (the live product, the full image, the flow at real speed) and write:
- **question**: which problem it answers
- **mechanism**: one sentence on how it solves it. "Each source is one cell coloured by state, sorted so failures cluster top-left". Not "clean and modern". If you can't write the sentence, drop it.
- **take**: the move you'd steal
- **don't copy**: what belongs to its own context (its colours, its brand device, its scale)
- **kind**: shipped, concept or outside; and the maker
- **marks**: a box on each part of the image that does the work, with a note that says what is there and what it does ("A dotted line at yesterday's close turns the chart into above or below normal", not "nice chart"). At least one per reference; 2 to 4 is typical. Coordinates are percents of the image: `{ "x", "y", "w", "h", "note" }`.

Place marks while looking at the image at full size, then check them on the canvas: a box that misses its feature by a few pixels points at the wrong thing. If you can't point at the mechanism, the image doesn't show it. Get a better capture or drop the reference.

The capture has to show the mechanism. A docs page that only describes it, a CAPTCHA, a cookie wall or an image that failed to load is not a reference you've seen. Save the real image instead (from a real browser tab, or the image file itself). `canvas.mjs` refuses block pages and broken images for this reason.

Keep 3 to 8 per problem, and pick 1 or 2 per problem as the strongest.

## 6. Build the canvas and run the checker

Put everything in `refs.json` (shape: `assets/refs.example.json`), then:

```bash
node scripts/canvas.mjs refs.json --out ./canvas          # captures, checks, builds canvas.html
node scripts/canvas.mjs refs.json --check                  # checker only, no capture
# needs Node 18+ and Playwright (npm i -D playwright && npx playwright install chromium)
# or VB_PLAYWRIGHT_DIR=<folder with playwright>, CHROME_PATH=<browser binary>
```

It screenshots each `url` (or the element at `selector`), keeps any local `image` you already saved, and writes `canvas.html`, a pan/zoom canvas. Serve the folder over http and open it:
- The first frame is the brief: the job, the layer verdict (core or outer) with its test and reason, the parked outer questions, the bar and the problems.
- Each problem is a row: the problem, its layer, the question asked without the category, then its references, picks first. Every reference has numbered boxes on the image and the matching notes beside it, then take and don't copy.
- Hovering a note or a box spotlights that part of the image.
- Drag or scroll to move, pinch or ⌘ scroll to zoom. 0 opens the brief, 1 to 9 a problem, F fits everything, arrow keys step through frames, double-click focuses a frame.

The checker flags:
- no layer verdict, or problems without a layer
- problems that still name the surface
- problems with fewer than 3 references
- references with no mechanism, or a vague one ("clean", "modern", "nice")
- references with no marks, marks outside the image, and notes that are too short or only an adjective
- missing take or don't-copy
- answers coming only from concepts or only from one site
- an outside-category share under the quota
- missing bar
- problems with no pick or more than 2

Fix every flag or say why it stays.

## 7. Use the references, don't copy them

- Options come from combining mechanisms across references, one problem at a time. A reference is never pasted whole onto a different component.
- When showing options, show which reference each mechanism came from and what was deliberately not taken.
- References that the person rejected stay listed in the brief as rejected, so they don't come back next round.

## Acceptance checks

- [ ] The layer verdict (core or outer), its test and its reason were written before any search
- [ ] brief.md has job and moment, 3 to 6 problems as verbs, abstract questions, look questions, bar, quotas
- [ ] Nothing was searched with the bare category name
- [ ] Every reference was opened and looked at in this session; none came from recall
- [ ] Every kept reference has a one-sentence mechanism, take and don't-copy
- [ ] Every reference has at least one mark, placed on the full-size image and checked on the canvas
- [ ] `canvas.mjs --check` passes, or every remaining flag has a stated reason
- [ ] Picks marked, 1 to 2 per problem

## Failure log (real hunts, names removed)

- **Recall dressed as a hunt.** A storytelling reference list came from memory. "Checking" meant the links opened. The person asked "why did you choose these, how did you get here", and the honest answer was memory. The picks were the canon everyone already knows. Fix: bar first, search where practitioners share, use every item before showing it (section 4, last rule).
- **Whole-screen matches.** Graph-view "skins" built from category look-alikes were called "too basic, no taste". The person asked for references per element instead, not exact matches. The re-run split the view into nine elements (mark, line, joint, words in space, depth, material, colour, focus, groups), with at least 8 references each and 40% from outside software. Fix: problems (section 2), not the screen.
- **Surface copies.** Three hero options were built in about 20 minutes each by copying a reference's surface (an ASCII globe, a dithered painting, a tilted code plane): "we can do way better". Fix: section 7. Take the mechanism and the craft behind it, not the look.
- **My taste instead of theirs.** A tool restyle was drawn from my idea of craft (print documents) and called "so bad. Go through Pinterest and Twitter". Their bookmarks held the real direction (tactile controls, a live stage, one accent). Fix: start from the person's own collection.
- **Too narrow, then too wide.** A hunt for a "magic moment" stayed inside tech. The correction was "wider, not just in tech, but still some in tech". Fix: the outside quota is a minimum, and some in-category references stay.
- **Captures nobody looked at.** On the test hunt for this skill (20 Dec 2026), the headless capture of a stock page was a CAPTCHA. A docs page's key image had not loaded yet. Another docs image was only alt text, because the GIF it pointed to is forbidden on the vendor's own site. Each would have gone onto the board with a mechanism written from the page's text. Fix: look at every capture before writing its mechanism. The checker now refuses block pages and broken images and scrolls pages so lazy images load. The same pass turned up a second mechanism on the stock page ("Why is AAPL up 2.75%?") that the text never mentioned.
- **A board nobody wanted to read.** The first output of this skill was a grid of cards: screenshot, paragraph, take, don't copy. The verdict: "this looks bad". The person wanted a canvas, with marks on each reference pointing at exactly what is good, and the question "is this core or outer layer?" answered before any reference was shown. Fix: section 1, marks in section 5, and the canvas in section 6. The paragraph moved onto the image as numbered marks.
- **Hunting before knowing what to look for.** Several rounds opened galleries first and wrote the brief after. Fix: sections 1 to 3 come before any search.
