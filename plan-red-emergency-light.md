# Red emergency light: the whole screen lit red on a low battery, the room strip included

Tick a box when the step is implemented and verified.

## Goal and scope

Today, while the battery is low, a faint amber tint (20% strength) is laid over the room view only. This plan replaces it with the classic submarine red light, as the user tuned it in the emergency light mixer (https://claude.ai/artifact/TRaFHqW2EQMM1dJrma1xRp, option B, edited). When this plan is done:

- while the battery is below its warning mark (`batteryWarning`, 15 of 100) but not flat, the room strip and the room view are lit red: the light multiplies the colours under it, so cream dials and steel turn red, shadows stay black, and each colour keeps its own shade of red; the screen's edges fall into shadow;
- in a blackout the red goes out and the strip and room go darker than today (75% dark instead of 40%);
- the dip near overload keeps its length (300 ms) and is a little deeper (50% instead of 40%), now over the strip too;
- the pause and leave dialogs, the loading screen, the end-of-mission report and the dev drawer stay above the light, never lit or dimmed;
- the spec, the rejection log and the earlier lighting plan describe the red light.

The settings the user sent from the mixer, for reference:

```
Emergency light settings (from option B, edited)
blend: multiply
hue: 4
saturation: 100
lightness: 50
strength: 1
grey first: 0
brightness: 1
edge shadow: 0.51
blackout dark: 0.75
dip length ms: 300
dip depth: 0.5
strip: lit
colour: rgba(255, 17, 0, 1)
```

## Out of scope

- When the light comes on, goes out or dips: the battery readings (`PowerGrid.emergencyLit`, `PowerGrid.nearOverload`, `brownoutLoadShare`) and the dip's timing in `tick()` stay as they are.
- The low-oxygen blur and dark edges: they stay inside the room view, under the light; the strip stays sharp (an earlier choice, logged in `docs/rejection.md`).
- Keeping lamps at their own colours under the red light. Under it, amber warning lamps, red alarm lamps and green running lamps all look red and differ only by brightness and by flashing (red alarms flash). The user saw this in the mixer and chose option B.
- A greying or brightness step before the red (the mixer's "grey first" 0 and "brightness" 1 mean none).
- Any sound change.
- The loading screen work already in the working tree (`plan-loading-screen.md`): this plan builds on it and does not change it.
- The mixer page itself: it lives outside the project and is not changed.

## Decisions

1. **Red light that multiplies the colours under it (option B), not the amber tint (option A) or a room greyed before the red (option C).** Colour `rgba(255, 17, 0, 1)` (hue 4°, saturation 100%, lightness 50%) at full strength. Reason: the user wanted the room to really look lit by the classic submarine red light, compared the three options on real screenshots of every room in the mixer, and picked B, then tuned it.
2. **The room strip is lit too.** Reason: the user asked for the light to reach the strip's room buttons. This reverses the earlier lighting plan's choice to keep the strip untouched.
3. **One light layer over the strip and the room view, laid after `main.game-room` in the page, with no z-index.** It is positioned over the whole `.game-screen`, which becomes `position: relative`, and keeps `pointer-events: none`. Reason: the strip comes before `main` in the page, so only a layer outside `main` can cover both. The project lessons "Layer things inside a room by page order, never with a z-index" and "Let a decoration laid over a control ignore the pointer" still apply. The loading screen, the dialogs, the end report and the dev drawer come later in the page, so they stay above it.
4. **The multiply blend applies only while the red light is on.** The blackout dark and the dip stay plain see-through dark layers. Reason: a multiply blend over a transparent layer still costs compositing every frame, and the dark layers look the same with either blend.
5. **An edge shadow while the red light is on**, a radial gradient from clear at 38% to `rgba(0, 0, 0, 0.46)` at the corners, centred at 50% across and 42% down. Reason: the user set "edge shadow" to 0.51 over the mixer's gradient that runs to 0.9 black. 0.9 × 0.51 ≈ 0.46, baked into the token so no opacity is needed. No edge shadow in a blackout, as in the mixer.
6. **Blackout dark 0.75; the dip gets its own token at 0.5.** Today one token (`--color-blackout`, 0.4) serves both. Reason: the user set them apart (0.75 and 0.5). The dip's length stays 300 ms (`DIP_MS` and the 0.3 s animation).
7. **The light no longer shakes with the room on a hit.** Reason: it now sits outside `main.game-room`, which carries the shake; lights fixed to the hull don't need to move with the view, and moving them would need a second shake on another element.
8. **Every colour is a token on `:root` in `src/assets/styles.css`, written `rgba()`.** Reason: project UI rule.

## Facts checked in the code

Checked 2026-12-09.

- `src/components/screens/game_screen.vue` (with uncommitted loading screen work in the working tree): the template is `.game-screen` holding `<RoomStrip>`, then `<main class="game-room">` (bulkhead, `.game-room-view`, `.game-room-breath`, then `.game-room-light` at about line 521), then `<LoadingScreen v-if="loading">`, the Paused and Leave `.dialog`s, `<MissionReport>` and the dev drawer. The light layer's classes are `is-emergency` (`mission.grid.emergencyLit`), `is-blackout` (`mission.grid.blackout`) and `is-dipping` (the `dipping` ref).
- Same file, styles: `.game-screen` (about line 558) is `display: grid; grid-template-rows: auto minmax(0, 1fr); height: 100dvh; overflow: hidden`, not positioned. `.game-room` is `position: relative; overflow: hidden`. `.game-room-light` (about line 640) is `position: absolute; inset: 0; pointer-events: none`; `.is-emergency` sets `background: var(--color-emergency-light)`; `.is-blackout` sets `background: var(--color-blackout)`; `::after` is the dip, `background: var(--color-blackout)` at opacity 0, animated by `game-light-dip 0.3s linear` (opacity 0 → 1 at 15% → 0.35 at 35% → 0.8 at 55% → 0).
- Positioning `.game-screen` is safe: the strip's absolutely positioned parts (`.room-strip-crew`, the phone layout's `.room-strip-name`) sit inside positioned strip elements (`.room-strip-nav`, `.room-strip-room`); `main` is positioned; `.dialog` and the dev drawer (`.dev-panel`, `z-index: 10`) are `position: fixed`.
- `src/components/hud/loading_screen.vue` (uncommitted) renders a `.dialog loading-screen` with an opaque `--color-background`, so it covers the light while loading.
- `src/assets/styles.css` lines 65 to 68, "Room lighting" group: `--color-emergency-light: rgba(214, 122, 30, 0.2)`, `--color-blackout: rgba(4, 6, 8, 0.4)`, `--color-breathless-shade: rgba(2, 3, 4, 0.55)`. No other file uses the first two tokens.
- `tests/components/screens/game_screen.test.ts`, `describe('lighting')`: `lightOf()` gets `'main.game-room > .game-room-light'`. The test `'should leave the room strip and the dialogs out of the light'` checks that the light comes right after `.game-room-breath`, is last in `main`, is `aria-hidden`, and that the strip holds no light. In `describe('low oxygen')`, `'should lay the low-oxygen layer between the room view and the light layer'` checks that the breath layer comes right before `.game-room-light`.
- In the room view at 1280 × 800 the strip is 72.5 px tall; at 360 × 760, 120.5 px (measured in the dev server).
- Under the multiply red, the mixer showed the green phosphor screens (`--color-phosphor`, `rgba(178, 214, 96, 1)`) turning dim red but staying readable, since they carry red; and the "No power" plates staying readable in the blackout.
- `docs/specs.md` line 33 describes today's amber light and says the strip is never washed. `docs/rejection.md` has five lighting entries whose "Instead" line says the room view is washed in dim amber (around lines 547 to 581), one of which also describes "one see-through wash over the whole room view". `plan-emergency-lighting.md` (done) records the amber tint and the unlit strip as decisions 1, 3, 4 and 8. `plan-loading-screen.md`'s Interactions section says the room strip is never washed.

## What the user sees

1. The battery is at 15 or more: the screen looks as it does today.
2. The battery falls below 15 (the klaxon sounds once): the strip and the room turn red, as if lit only by red lamps. Cream dials and grey steel are red, shadows are black, the screen's edges are darker, and every gauge, lamp and screen still works and reads, in shades of red.
3. The player pauses: the Paused dialog shows in its normal colours over the red screen.
4. The battery runs flat: the red goes out and the strip and room go dark, with "No power" plates still readable.
5. The battery recharges past its restart level: the red comes back; at 15 or more the screen is fully lit again.
6. A ping at strong thrust: the lights dip for a moment over the strip and the room, whatever the battery level (but not in a blackout).
7. With "reduce motion" on, the red and the blackout dark still show; the lights never dip.

## Phase 1 — The light layer over the strip and the room

The red light, the darker blackout and the deeper dip show over the strip and the room view, and nothing above them changes.

- [ ] **Read the rules.** Read `docs/lessons.md` (Interface, Layout, Displays and Tests sections) and `docs/rejection.md` before writing code.
- [ ] **Load the design skill.** Load the `frontend-design` skill before changing the UI.
- [ ] **Write the failing tests.** In `tests/components/screens/game_screen.test.ts`:
  - change `lightOf()` to get `'.game-screen > .game-room-light'`;
  - replace `'should leave the room strip and the dialogs out of the light'` with `'should light the room strip and the room, and leave the dialogs out of the light'`: set `grid.battery = 0`, `await wait(50)`; the light's previous sibling is `main.game-room`, the `.room-strip` comes before it in the page, it is `aria-hidden="true"`, and after pausing with `press('p')` and a wait, the `.dialog` comes after the light in the page (`compareDocumentPosition`);
  - rename `'should lay the low-oxygen layer between the room view and the light layer'` to `'should lay the low-oxygen layer last in the room, under the light'`: the breath layer's previous sibling is `.game-room-view`, it has no next sibling inside `main`, and `main`'s next sibling is `.game-room-light`.
  Run `npx vitest run tests/components/screens/game_screen.test.ts` and see these fail.
- [ ] **Change the tokens.** In `src/assets/styles.css`, "Room lighting" group, keep end-of-line comments:
  - `--color-emergency-light: rgba(255, 17, 0, 1); /* the emergency lamps' red, multiplied into the strip and the room while the battery is low */`;
  - add `--color-emergency-shade: rgba(0, 0, 0, 0.46); /* the dark the emergency lamps leave at the screen's edges */`;
  - `--color-blackout: rgba(4, 6, 8, 0.75); /* the dark of a blackout */`;
  - add `--color-light-dip: rgba(4, 6, 8, 0.5); /* the lights' dip near overload, at its darkest */`.
- [ ] **Move the layer.** In `src/components/screens/game_screen.vue`, move the `.game-room-light` element from the end of `main.game-room` to right after `</main>` and before `<LoadingScreen>`. Update its template comment: it lights the strip and the room by page order, red on a low battery, dark in a blackout, and the dialogs and loading screen come after it.
- [ ] **Restyle the layer.** In the same file's scoped styles, with a short `/* ... */` purpose comment above each rule:
  - `.game-screen` gains `position: relative` (its comment says the room's light is laid over it);
  - `.game-room-light` keeps `position: absolute; inset: 0; pointer-events: none`, no z-index;
  - `.game-room-light.is-emergency`: `background: var(--color-emergency-light); mix-blend-mode: multiply;`
  - `.game-room-light.is-emergency::before`: `position: absolute; inset: 0; background: radial-gradient(ellipse at 50% 42%, transparent 38%, var(--color-emergency-shade) 100%); content: '';`
  - `.game-room-light.is-blackout`: `background: var(--color-blackout)`;
  - `.game-room-light::after` (the dip): `background: var(--color-light-dip)`; the `game-light-dip` animation and `DIP_MS` stay as they are.
- [ ] **Verify.** `npx vitest run tests/components/screens/game_screen.test.ts` passes.

## Phase 2 — Check in the browser

The red light looks as it did in the mixer, on desktop and on a phone.

- [ ] **Check in Chrome.** Run `npm run dev -- --port 5199 --strictPort` in the background (another dev server may already hold the default port; if Vite refuses with a lock on another process, add `--bypass-lock`), open a new tab at it, start a mission and wait for loading to end. With the dev drawer (backtick), set the battery to 14, then 0, then 16. Check:
  - at 14, the strip and the room are red with darker edges, much like option B in the mixer (https://claude.ai/artifact/TRaFHqW2EQMM1dJrma1xRp, with the settings above loaded);
  - the Paused dialog (P) shows in its normal colours over the red;
  - dials, the sonar scope, the chart table and the arm camera still read; lamps still read by brightness and flashing;
  - clicks and drags on the controls and the strip's buttons still work under the light;
  - at 0, the red is gone, the screen is darker than at 14, and the "No power" plates read;
  - at 16, the screen is as it was before;
  - set strong thrust at the helm, walk to the control room and ping: the lights dip once over the strip and the room;
  - a hit (the dev drawer's mine blast) shakes the room while the light and its edge shadow stay still;
  - the console has no errors.
  Repeat the battery checks in a window 360 px wide. Close the tab and stop the dev server you started (leave any other dev server running).
- [ ] **Verify.** Every check above passed; note in the report anything not checked.

## Phase 3 — Docs, logs and every check

The spec and logs describe the red light, and every project check passes.

- [ ] **Update the spec.** In `docs/specs.md` line 33 ("The room's light follows the power"): below the battery's warning mark, the room strip and the room view are lit red, as if only by the emergency lamps, every gauge, lamp and screen still working in shades of red, with darker edges; a blackout puts the red out and darkens the strip and the room view further; the dip near overload now covers the strip too. Remove "The room strip is never washed or dimmed"; keep the dialogs out of the light and the reduced-motion rule.
- [ ] **Log the passed-over options.** In `docs/rejection.md`, under "## Rules", add two entries dated 2026-12-09, each linking the mixer (https://claude.ai/artifact/TRaFHqW2EQMM1dJrma1xRp):
  - "Emergency light as a faint amber tint laid over the room, or the room greyed before the red light": why cut, passed over in the mixer, the user wanted the room to really look lit by the classic submarine red light; instead, red light multiplied into the strip and the room, with darker edges.
  - "The room strip kept out of the emergency light": why cut, the user wanted the light on the strip's room buttons too; instead, one light layer over the strip and the room view, under the dialogs.
  In the five existing lighting entries whose "Instead" line says the room view is washed in dim amber, add "; since 2026-12-09 the strip and the room view are lit red instead" (the format line 89 already uses), and in the "Lamps and screens lifted above the emergency light" entry, note that the wash now covers the strip too. Leave the "Other panel colours: hammertone blue, control-room teal, red night lighting" entry as it is: it is about the boat's permanent colours.
- [ ] **Note the change in the earlier plan.** At the top of `plan-emergency-lighting.md`, under its first line, add one line: since 2026-12-09 the light is red and lights the strip too, see `plan-red-emergency-light.md`. Change nothing else in it.
- [ ] **Fix the loading screen plan's note.** If `plan-loading-screen.md`'s Interactions section still says the room strip is never washed, change only that sentence to say the strip is now lit too and the loading cover still covers it.
- [ ] **Check `AGENTS.md`.** Fix any line the change makes untrue (expected: none, since no file is added, renamed or removed).
- [ ] **Record lessons.** If a bug was fixed along the way, add or sharpen a rule in `docs/lessons.md` in its format.
- [ ] **Run every check.** `npm run lint:fix` and fix what remains, then `npm test`, then `npm run build`.
- [ ] **Review.** Run the `delta-review` skill on the files this plan changed; if it applies fixes, re-run `npx vitest run tests/components/screens/game_screen.test.ts`.
- [ ] **Verify.** `npm run verify` passes, and Phase 2's browser check is done.

## Tests

- Component, `tests/components/screens/game_screen.test.ts`, `describe('lighting')`: the light layer is a child of `.game-screen` right after `main.game-room`, after the strip and before the Paused dialog, and `aria-hidden`; the existing tests for the emergency class below the warning mark, the blackout class with no emergency class, one dip per rise past the share, and no dip for thrust alone keep passing with the new `lightOf()`.
- Component, same file, `describe('low oxygen')`: the low-oxygen layer is last inside `main.game-room`, after `.game-room-view`, and the light comes after `main`.
- Manual, Chrome on the dev server, desktop and a 360 px window: the red over the strip and the room, the Paused dialog unlit, the screens and "No power" plates readable, controls clickable through the light, the dip over the strip on a ping at strong thrust, the light still during a shake, console clean.
- Commands: `npx vitest run tests/components/screens/game_screen.test.ts`, `npm run lint:fix`, `npm test`, `npm run build`, `npm run verify`.

The colours and the blend can't be checked in the tests (happy-dom doesn't paint); the browser check covers them.

## Risks

- **The blend may look different in the game than in the mixer.** The mixer laid the light over still screenshots; the game blends it over live canvases and animated lamps. Notice it in Phase 2 by comparing with the mixer side by side; if it differs, tune only the tokens.
- **A full-screen multiply blend may slow phones**, as every frame is composited through it while the red light is on. Notice it in the 360 px check (and on a real phone if one is at hand, unverified otherwise); if it stutters, the fallback is the user's call, not a silent change.
- **The working tree holds another, unfinished change to the same files** (`game_screen.vue` and `game_screen.test.ts`, from the loading screen plan). Edit on top of it; never revert or reformat its lines. If that work moves the light layer or the loading cover, re-read the template before Phase 1.
- **Lamps read only by brightness and flashing under the red light.** Accepted by the user in the mixer; if amber warnings get missed in play, it is a design question for the user.
- **An absolutely positioned part that relied on `.game-screen` not being positioned** would move. None was found (see Facts); the browser check would show it.

## Interactions with other planned features

- `plan-loading-screen.md` (in progress in the working tree) lays its loading cover right after `main.game-room`. This plan puts the light layer between `main` and the loading cover, so the cover stays above the light. While loading, the mission is held at the starting battery (80), so the light is off anyway. Its Interactions section says the strip is never washed; Phase 3 fixes that sentence only.
- `plan-emergency-lighting.md` (done) built the light layer, the battery readings and the dip this plan restyles; Phase 3 adds a one-line note at its top.

## Done when

- [ ] At a battery of 15 or more, the screen looks as before.
- [ ] Below 15 and not flat, the strip and the room view are lit red with darker edges, gauges, lamps and screens still readable, matching option B as tuned in the mixer.
- [ ] In a blackout the red is gone, the strip and the room are darker (0.75), and the "No power" plates read.
- [ ] A ping at strong thrust dips the lights (depth 0.5, 300 ms) over the strip and the room; with reduced motion they never dip.
- [ ] The Paused and Leave dialogs, the loading screen, the end report and the dev drawer are never lit or dimmed, and controls under the light still take clicks.
- [ ] The light layer has no z-index and ignores the pointer.
- [ ] `docs/specs.md` describes the red light, `docs/rejection.md` logs the passed-over options and the reversed strip choice, and `plan-emergency-lighting.md` points here.
- [ ] `npm run verify` passes, the `delta-review` skill has run, and the Chrome check is done on desktop and at 360 px with the console clean.
