# Emergency lighting: amber light on a low battery, dark in a blackout, a dip near overload

Tick a box when the step is implemented and verified.

## Goal and scope

The room's light shows how much power the boat has left, and warns when a burst of draw nearly trips a breaker. When this plan is done:

- while the battery is below its warning mark (`batteryWarning`, 15 of 100) but not flat, the room view under the room strip is washed in dim amber emergency light, with every gauge still working;
- in a blackout (the battery ran flat and has not yet recharged to its restart level), the amber goes out and the room view goes darker still, with no amber: normal, then amber, then dark;
- each time the power being drawn rises past 90% of the breaker limit, the lights dip for a moment, so a ping at strong thrust makes the room flicker once;
- the spec describes the new lighting, and the reasons for emergency lighting that were passed over are logged as rejected.

## Out of scope

- A manual "rig for red" switch, a power draw for the lights, and phosphor screens that read better in red light. Passed over: without its own draw the lights save nothing, and dimmer dials alone are too weak a price to make a switch a real choice.
- Separate triggers for a shut-down reactor or an empty fuel tank. Passed over: both soon drain the battery below its warning mark, which already lights the amber.
- A room's lights knocked out by a collision or a mine until a lighting breaker is reset. Passed over: it adds a lighting breaker to every room and overlaps the breakers a hit already trips.
- Red light while surfacing at night, and dark running to keep away patrolling animals. Passed over: both wait on features that do not exist (surfacing, animals; see `docs/future.md`).
- Any sound for the dip, and any sound for the amber light. The battery's alarm already sounds the klaxon when "Battery low" and "Battery flat" first appear.
- The room strip, its lamps, the tool in hand and the dialogs (Paused, Leave the mission?, the end-of-mission report). They are never washed or dimmed.
- The low-oxygen blur and dark edges (`plan-low-oxygen.md`). Not built here; see Interactions.
- Keeping lit lamps and phosphor screens at full glow under the wash. They dim with the room (see Decisions).

## Decisions

1. **Amber light from below the battery's warning mark down to just above flat.** The test is: the battery is not blacked out and holds less than `batteryWarning`. Reason: the user picked this reason for emergency lighting; it makes a low battery felt in every room, not only as one amber lamp on the alarm panel.
2. **A blackout goes darker still, with no amber.** Reason: the user's rule (2026-12-08) is that nothing that uses energy works without power, so the emergency lamps go out too; and if the room simply went back to normal at 0, a flat battery would look brighter than a low one. The user chose this over going back to normal and over leaving the amber on.
3. **One see-through wash over the whole room view; lamps and phosphor screens dim with it.** The wash is a plain translucent colour, not a multiplying blend, so lit lamps keep their colours and amber warnings still read apart from red alarms. Reason: keeping lamps and screens at full glow would mean lifting them over the wash with a z-index, which a project lesson forbids (a lifted wire puzzle once showed over the Paused dialog); darkening only walls and panel faces would touch many components and could not spare lamps inside panels. The user chose dimming with the room.
4. **The wash is a real element laid after the room view inside `main.game-room`, positioned over it, with no z-index and `pointer-events: none`.** Reason: the lesson "Layer things inside a room by page order, never with a z-index"; inside `main` but outside the scrolling `.game-room-view`, it stays put while the room scrolls; and the lesson "Let a decoration laid over a control ignore the pointer". The dialogs and the report come later in the page and outside `main`, so they stay above it.
5. **The lights dip each time the draw rises past 90% of the breaker limit.** A new balance value, `brownoutLoadShare: 0.9`, sets the share. The dip starts on the step where the draw crosses the share upward, so a ping at strong thrust dips the lights once, not on every frame. Steady draws never reach the share at any crew size. A full crew's lights also dip on a ping with nothing else running, since a bare ping draws 93% of their limit; this is kept on purpose, over a 94% share that would spare bare pings with very thin margins. Reason: the user picked this reason; it warns of an overload anywhere on the boat, where today only the engine room's load gauge shows it. Every number that sets how the game plays lives in `src/game/balance.ts` (project lesson).
6. **The dip lives on the light layer, not on `main.game-room`.** Reason: `main.game-room` already runs the shake animation, and a second animation set on the same element would replace it.
7. **No dip with the "reduce motion" setting.** Reason: a flicker is a flash; the project's global reduced-motion rule already cuts CSS animations to about one frame, which leaves nothing to see.
8. **The room strip stays untouched.** Reason: the same choice the user made for the low-oxygen effects, so the strip's room lamps always stay readable.
9. **No preview page first; the wash's colour and strength are tuned in the browser.** The "No power" plates must stay readable under the blackout wash. Reason: cheap to change later.
10. **The readings live on the battery (`PowerGrid`) as getters, and the view only reads them.** Reason: the project prefers getters for parameterless reads, and keeps what the game must remember in the simulation, never in a room's view. The dip's "was it already near overload last frame" is a view effect only, like the shake, so it stays in the game screen.
11. **This plan is built before `plan-low-oxygen.md`, and low-oxygen effects are only left room for.** The low-oxygen plan caps how dark the two get together. Reason: the user chose not to guess at an effect that is not built yet; this plan is smaller and carries no balance risk that could halt it.

## Facts checked in the code

Checked 2026-12-08.

- `src/game/power_grid.ts`: `PowerGrid` has public fields `battery`, `blackout` (true from the moment the battery runs flat until it recharges to `blackoutRecovery`), `load` (energy per second drawn during the last step, short bursts such as a ping included; set to 0 in a blackout) and `wasted`, a private `overloadSeconds`, a private `balance`, and the getter `live` (`!blackout`). `step(seconds, generation, draw, burst)` sets `load = draw + burst` and returns true when the load has stayed above `breakerLoadLimit` for `overloadGraceSeconds`.
- `src/game/mission.ts`: the mission's battery is the public field `grid`. The `emergencies` getter pushes `'Battery flat: every system is off'` (critical) in a blackout and `'Battery low'` (warning) below `batteryWarning`; there is no separate yes/no reading for either. Views read `mission.grid.battery`, `mission.grid.live` and `mission.grid.load` directly (for example the engine room's load gauge).
- `src/game/balance.ts`, Power section: `batteryCapacity: 100`, `batteryStart: 80`, `blackoutRecovery: 3`, `batteryWarning: 15`, `reactorMaxOutput: 3`, `breakerLoadLimit: scaled(12.5, 11)`, `overloadGraceSeconds: scaled(0.4, 0.2)`. Always-on draws: `chartDraw 0.04`, `controlPanelDraw 0.05`, `alarmPanelDraw 0.03`, `pilotPanelDraw 0.06`, `damageBoardDraw 0.04`, `engineGaugeDraw 0.01` (each of four panels), `holdFuelGaugeDraw 0.01`, 0.27 a second in all. Others: `thrustDraw 1.6` at full thrust, `blowDraw 1.2`, `armDraw 1.2`, `welderDraw 1.5`, `oxygenDraw 0.8` growing by `oxygenLateCostPerPercent 0.02` per missing percent (2.4 at an empty supply), `hydraulicPumpDraw 1`, `sonarPingEnergy 5` drawn over `sonarPingSeconds 0.5` (10 a second while it lasts).
- From those values, 90% of the breaker limit is 11.25 for one player, 10.8 for a crew of 2, 10.35 for a crew of 3 and 9.9 for a full crew (4). A ping at full thrust draws about 11.87, over the share at every crew size. A ping with nothing else running draws about 10.27: under the share for crews of 1 to 3 (only 0.08 under for a crew of 3), over it for a full crew, so a full crew's lights dip on every ping. The biggest steady draw one player can make (full thrust, tanks blowing and the oxygen generator at an empty supply) is about 5.47, far under the share.
- `src/components/screens/game_screen.vue`: the room is `<main class="game-room">` (class `is-shaking` and style `--shake-strength` while shaking) holding `<Bulkhead class="game-room-bulkhead">` (absolute, inset 0) and `<div class="game-room-view">` (relative, full height, `overflow: auto`, holding the room or the "Walking to…" corridor plate). The room strip comes before `main`; the Paused and Leave dialogs, the end-of-mission report and the dev drawer come after it. `tick()` runs every animation frame, steps the mission in fixed steps of 1/30 s while it runs, and calls `shake()`, which records the strength at once and starts the animation on the next frame, ending it with a timer (`SHAKE_MS`).
- No z-index is used in the game's page except in the dev drawer. `.station-panel.is-dark .station-panel-body` dims a powerless panel with `opacity: 0.45; filter: saturate(0.4)`.
- Canvas displays (sonar scope, chart table, arm camera) read their colours from `:root` through `tokenColor()`, so only an overlay, not a token override, can tint them.
- `src/assets/styles.css`: lamp tokens `--color-alarm`, `--color-lamp` (amber), `--color-ok`, `--color-lamp-off`; shades `--color-scrim`, `--color-shadow`. No lighting token exists. The global reduced-motion rule cuts every animation and transition to 0.01 ms.
- `src/components/dev/dev_panel.vue` (dev server only) can set the battery level directly.
- `tests/components/screens/game_screen.test.ts`: `openMission(query)` mounts the whole app at `/play` (with `?crew=N` for a bigger crew), `missionOf(wrapper)` returns the mission, `wait(ms)` advances the fake clock and runs frames; the `depth shudder` suite also fakes `setTimeout` and `clearTimeout` and reads the shake from `main.game-room`'s classes and style.
- `tests/game/balance.test.ts` loops over crew sizes 1 to `MAX_CREW` for its guarantees; `tests/game/power_grid.test.ts` builds a `PowerGrid` and calls `step()` directly.
- No low-oxygen effect exists in the code yet (no blur, dark edges or heartbeat); it is planned in `plan-low-oxygen.md`.

## What the user sees

1. The battery is at 15 or more: the rooms look as they do today.
2. The battery falls below 15 (the alarm panel's battery lamp turns amber and the klaxon sounds once): the room view under the strip turns dim amber. Every gauge, lamp and screen still works and reads, a little dimmer; the strip along the top is unchanged.
3. The battery runs flat: the amber goes out and the room view goes darker, with every powered panel dimmed and showing "No power" as today, still readable.
4. The battery recharges past its restart level: the amber comes back, and once it is at 15 or more the room is fully lit again.
5. The player sets strong thrust at the helm, walks to the control room and pings: for a moment the lights dip, as the boat strains near the breaker limit. A ping with nothing else running does not dip them for crews of 1 to 3; a full crew sees a dip on every ping.
6. With "reduce motion" on, the amber and the blackout dark still show, but the lights never dip.

## Phase 1 — The battery's two readings and the dip's share

The battery reports whether the emergency light is on and whether the draw is near overload, and a balance test proves only a ping can bring the draw near the limit.

- [ ] **Read the rules.** Read `docs/lessons.md` (Simulation, Interface, Layout and Tests sections) and `docs/rejection.md` before writing code.
- [ ] **Write the failing battery tests.** In `tests/game/power_grid.test.ts`, add:
  - `'should light the emergency lamps below the warning mark, and not at it'`: `battery = batteryWarning - 1` gives true, `battery = batteryWarning` gives false.
  - `'should put the emergency lamps out in a blackout'`: after a step that runs the battery flat, the reading is false.
  - `'should be near overload once the load reaches the dip share of the breaker limit'`: a step with `draw + burst` just at `brownoutLoadShare × breakerLoadLimit` gives true, just under gives false, and a blackout gives false.
  Run `npx vitest run tests/game/power_grid.test.ts` and see them fail.
- [ ] **Write the failing balance tests.** In `tests/game/balance.test.ts`, add a `describe('lights', ...)` block looping over crew sizes 1 to `MAX_CREW`:
  - `'should dip the lights for a ping at full thrust, at every crew size'`: the always-on draws + `thrustDraw` + `sonarPingEnergy / sonarPingSeconds` ≥ `brownoutLoadShare × breakerLoadLimit`.
  - `'should never dip the lights for steady draws, at every crew size'`: the always-on draws + `thrustDraw` + `blowDraw` + the biggest single held job (the oxygen generator at an empty supply, `oxygenDraw × (1 + 100 × oxygenLateCostPerPercent)`, compared with `welderDraw`, `armDraw` and `hydraulicPumpDraw`) < `brownoutLoadShare × breakerLoadLimit`.
  Run them and see them fail.
- [ ] **Add the share.** In `src/game/balance.ts`, Power section, below `breakerLoadLimit`, add `brownoutLoadShare: 0.9, // share of the breaker limit at which the lights dip`.
- [ ] **Add the readings.** In `src/game/power_grid.ts`, add two getters, each with a JSDoc line: `emergencyLit` (not blacked out and `battery < batteryWarning`) and `nearOverload` (`load >= brownoutLoadShare × breakerLoadLimit`; `load` is already 0 in a blackout).
- [ ] **Verify.** `npx vitest run tests/game/power_grid.test.ts tests/game/balance.test.ts` passes.

## Phase 2 — The light layer on the game screen

The room view shows the amber wash, the blackout dark and the dip, and nothing else changes.

- [ ] **Load the design skill.** Load the `frontend-design` skill before changing the UI.
- [ ] **Write the failing screen tests.** In `tests/components/screens/game_screen.test.ts`, add a `describe('lighting', ...)` block (fake `setTimeout` and `clearTimeout` too, as the `depth shudder` suite does, and unmount as the file already does):
  - `'should wash the room in emergency light below the battery warning mark, and not at it'`: set `missionOf(wrapper).grid.battery`, `await wait(50)`, and check the light layer inside `main.game-room` carries the emergency class below the mark and no class at the mark.
  - `'should go darker with no amber in a blackout'`: set `grid.battery = 0` and `grid.blackout = true`; the layer carries the blackout class and not the emergency class.
  - `'should leave the room strip and the dialogs out of the light'`: the layer sits inside `main.game-room`, after `.game-room-view`, and the strip carries no lighting class.
  - `'should dip the lights once when the draw rises past the share, and not again while it stays there'`: drive `grid.nearOverload` through the mission (a ping at full thrust, or a `vi.spyOn` on the getter), check the dip class appears once and ends on its timer.
  - `'should not dip the lights for full thrust alone'`.
  Drive frames and timers by hand per the test lessons. Run them and see them fail.
- [ ] **Add the colour tokens.** In `src/assets/styles.css`, on `:root`, add a "Room lighting" group with two `rgba()` tokens and end-of-line comments: the emergency amber wash (for example `--color-emergency-light`) and the blackout dark (for example `--color-blackout`).
- [ ] **Add the layer.** In `src/components/screens/game_screen.vue`, after `.game-room-view` inside `main.game-room`, add an `aria-hidden="true"` element (for example `<div class="game-room-light">`) whose classes follow `mission.grid.emergencyLit` and `mission.grid.blackout`. Style it in the scoped block: `position: absolute; inset: 0; pointer-events: none;`, no z-index, transparent by default, the amber token when emergency lit, the blackout token in a blackout, with a short `/* ... */` purpose comment above each rule.
- [ ] **Add the dip.** In `tick()`, while the mission runs, compare `current.grid.nearOverload` with its value on the previous frame (a plain variable in the script, like the shake's), and on a rise start the dip the way `shake()` starts the shake: record it at once, add the dip class on the next frame, remove it on a timer. The dip is a short keyframe animation on the light layer that briefly darkens it; the global reduced-motion rule cuts it. Give every new function a JSDoc block and every new variable an end-of-line comment.
- [ ] **Verify.** `npx vitest run tests/components/screens/game_screen.test.ts` passes.

## Phase 3 — Tune in the browser, update the docs, check everything

The light is tuned by eye, the spec and logs describe it, and every check passes.

- [ ] **Check and tune in Chrome.** Run `npm run dev` in the background and open a new tab at the dev server's address. Start a mission and use the dev drawer (backtick) to set the battery to 14, then 0, then back above 15. At each level check:
  - the amber wash and the blackout dark show over the room view only, never over the strip or the Paused dialog (pause with P);
  - lit lamps keep their colours (amber warnings read apart from red alarms on the alarm panel), the sonar scope and the arm camera still read, and the "No power" plates read in the blackout;
  - clicks and drags on the controls under the wash still work;
  - set strong thrust at the helm, walk to the control room and ping: the lights dip once; ping with no thrust: no dip;
  - the console has no errors;
  - repeat the battery checks in a window 360 px wide.
  Tune the two tokens' strength and the dip's length. Close the tab and stop the server.
- [ ] **Update the spec.** In `docs/specs.md`, "Power and breakers": add that below the battery's warning mark the room view is washed in dim amber emergency light with every gauge still working, that a blackout puts it out and darkens the room view further, and that the lights dip when the draw nears the breaker limit (a ping at strong thrust). Mention that the room strip stays unlit by either.
- [ ] **Log the passed-over reasons.** In `docs/rejection.md`, under "## Rules", add entries dated on the day they are written, each with why it was cut and what was chosen instead (the amber below the warning mark and the dip near overload):
  - separate emergency-light triggers for a shut-down reactor or an empty fuel tank (the low battery covers both);
  - a room's lights knocked out by a hit, with a lighting breaker per room (adds breakers, overlaps the breakers a hit trips);
  - a manual "rig for red" switch with a power draw for the lights, and phosphor screens reading better in red (the saving would be the only reason to switch, making a chore rather than a choice);
  - red light for surfacing at night, and dark running against patrolling animals (wait on features not built);
  - a blackout that leaves the amber on, or that brings the room back to normal (breaks the rule that nothing works without power, or makes a flat battery look brighter than a low one);
  - lamps and screens lifted above the wash, or only walls and panel faces darkened (a z-index breaks the layering lesson; per-part darkening can't spare lamps inside panels).
  Leave the existing "Other panel colours: hammertone blue, control-room teal, red night lighting" entry as it is: it is about the boat's permanent colours, which this temporary light does not change.
- [ ] **Check `AGENTS.md`.** Fix any line the change makes untrue (expected: none, since no file is added, renamed or removed).
- [ ] **Record lessons.** If any bug was fixed along the way, add or sharpen a rule in `docs/lessons.md` in its format.
- [ ] **Run every check.** Run `npm run lint:fix` and fix what remains, then `npm test`, then `npm run build`.
- [ ] **Review.** Run the `delta-review` skill on the files changed; if it applies fixes, re-run the affected tests.
- [ ] **Verify.** `npm run verify` passes, and the browser check above is done.

## Tests

- Unit, `tests/game/power_grid.test.ts`: the emergency reading below and at the warning mark and in a blackout; the near-overload reading at, just under, and in a blackout.
- Unit, `tests/game/balance.test.ts`, `describe('lights', ...)`: at every crew size, a ping at full thrust reaches the dip share and no steady draw does.
- Component, `tests/components/screens/game_screen.test.ts`, `describe('lighting', ...)`: the amber wash below the mark only, the blackout dark with no amber, the layer inside the room and after its view with the strip untouched, one dip per rise past the share ending on its timer, no dip for thrust alone.
- Manual, Chrome on the dev server, desktop and a 360 px wide window: placement under the strip and the dialogs, lamp colours, screens and "No power" plates readable, controls still clickable through the layer, the dip on a ping at strong thrust and not on a bare ping (one player), console clean.
- Commands: `npm run lint:fix`, `npm test`, `npm run build`, `npm run verify`.

## Risks

- **A crew of 3's bare ping sits 0.08 under the share.** Any rise in the always-on draws or the ping's energy, or a cut to the crew of 3's breaker limit, makes every bare ping dip the lights for that crew. Accepted for a full crew, where a bare ping is within 7% of tripping; for a crew of 3 it is a side effect to watch when tuning power values.
- **The wash may make dials hard to read on phones**, where panels are small. The 360 px check catches it; lighten the token before anything else.
- **Lit lamps dim under the wash.** If amber warnings and red alarms stop reading apart, lighten the wash; the layer must still not get a z-index.
- **The dip may be missed if a ping's rise falls between frames.** The near-overload reading is the last fixed step's; a ping draws for 0.5 s, about 15 steps, so every frame sees it. Checked by the screen test and in the browser.
- **The colours and the dip's length are judgement calls**, tuned by eye on a desktop screen and in a 360 px window.

## Interactions with other planned features

- `plan-low-oxygen.md` is built after this plan. It adds its own layer after this plan's light layer inside `main.game-room`, carrying its blur (a backdrop blur), its dark edges and its heartbeat pulse, and it binds only a strength variable on `main`, next to `--shake-strength`. No animation is added to `main` or to this plan's light layer, so the shake, the dip and the pulse never replace one another. Its backdrop blur softens the wash too, which is harmless. The low-oxygen plan caps how dark the room gets with both its edges and the amber wash or blackout dark at once, and keeps panel text readable. Both plans add tests to `tests/components/screens/game_screen.test.ts` and tokens to `src/assets/styles.css`; their additions sit side by side.

## Done when

- [ ] At a battery of 15 or more the room view looks as before.
- [ ] Below 15 and not flat, the room view under the strip shows the amber wash, with gauges, lamps and screens still working and readable.
- [ ] In a blackout the amber is gone and the room view is darker, the "No power" plates still readable.
- [ ] A ping at full thrust dips the lights once, at every crew size; steady draws never do; a solo player's bare ping does not.
- [ ] With reduced motion on, the wash and dark still show and the lights never dip.
- [ ] The room strip and the dialogs are never washed or dimmed, and controls under the wash still take clicks.
- [ ] `docs/specs.md` describes the lighting, and `docs/rejection.md` logs the passed-over reasons.
- [ ] `npm run verify` passes, the `delta-review` skill has run, and the Chrome check is done on desktop and at 360 px with the console clean.
