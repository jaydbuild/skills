# jaydbuild skills

Agent skills for designing with AI. An agent can write UI but can't see what's off about it; these skills turn "it feels wrong" into something it can measure and fix.

## Skills

- [visual-balance](skills/visual-balance/SKILL.md): shows where a UI's visual weight actually sits and which element is pulling it off centre. Every pixel weighs its contrast with the surface; the balance point is the centre of mass of that weight. It prints quarters, left/right, top/bottom, the diagonal, the heaviest elements and crowding (words, text coverage, type styles), and draws an overlay on the live UI. Then it runs the loop that fixes it: pick the frame the eye judges, measure every state and theme, fix weight with weight, and measure every option before showing it. A zero-dependency in-page script plus a Playwright CLI that compares options side by side. [Demo](media/visual-balance.mp4)

- [reference-hunt](skills/reference-hunt/SKILL.md): finds references that actually help, instead of the average result for "dashboard UI". It first decides what you're solving: the core (the job, the information) or the outer layer (look and feel), because prettier references can't fix a missing comparison. Then it breaks the ask into specific problems, asks each one without the category words so other fields can answer it, writes the bar before looking, and keeps a reference only if it can point at the part that works. The output is a pan/zoom canvas: the brief and layer verdict first, then a row per problem, with numbered marks on each reference and a note beside every mark. A checker flags weak hunts (no layer verdict, problems that still name the category, adjective "mechanisms", references with no marks, too few outside the category).

[![visual-balance demo](media/visual-balance.jpg)](media/visual-balance.mp4)

## Install

```
npx skills add jaydbuild/skills --skill visual-balance
npx skills add jaydbuild/skills --skill reference-hunt
```

Or every skill in the repo:

```
npx skills add jaydbuild/skills
```

For Claude Code, invoke an installed skill with `/visual-balance`. For Codex, use `$visual-balance`.

The CLI part of visual-balance needs Node 18+ and Playwright (`npm i -D playwright && npx playwright install chromium`). The in-page script needs nothing.

## License

[MIT](LICENSE)
