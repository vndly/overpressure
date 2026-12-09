# Low oxygen: slower crew, starved fires, muffled hearing, blurred sight

Tick a box when the step is implemented and verified.

## Goal and scope

When the oxygen gauge falls below its red mark (30%), the crew starts to suffer from lack of air, more the lower the oxygen goes, down to 0% (where the boat is already lost). When this plan is done:

- every walk between rooms is slower, and so is the work done with the three damage-control tools: welding a leak, pumping water out of a room and putting out a fire;
- fires grow more slowly, because they are starved of air;
- every game sound loses its high notes (muffled hearing), while a heartbeat, unmuffled, grows louder and faster;
- the room view under the room strip blurs and darkens at its edges, still readable, and both swell a little on each heartbeat;
- the game still keeps its promise that no emergency is beyond repair, even at 0% oxygen, held by tests at every crew size.

## Out of scope

- The oxygen generator. It keeps its full speed at every oxygen level, so the fix is never slowed down.
- Other held jobs: the hydraulic pump button, the mining arm, burning methane, dumping cargo, the engine room's crank wheel and the wires that reset a tripped breaker. All keep their full speed.
- Shaky hands (wobbling dials, levers, crank and wire puzzle), faster panicked breathing and short blackouts. These were cut or left out, and the first is logged in `docs/rejection.md`.
- Fires spreading less often at low oxygen. Only their growth slows.
- Changing any existing balance value: the pump, extinguisher, welding, walking, fire and oxygen rates stay as they are.
- The room strip, its room lamps, the tool in hand and the dialogs (Paused, Leave the mission?, the end-of-mission report). They are never blurred or darkened.
- A comment above `TOOL_WALK_FACTORS` in `src/game/balance.ts` speaks of "a steam burst left unvented" in the repairs tests, but no such test was found. This was noticed and left alone.
- The user's uncommitted edits in `src/components/rooms/mining_room.vue` and its test are not touched.
- The emergency lighting (amber wash, blackout dark, the dip near overload). It is built first, by `plan-emergency-lighting.md`; this plan only fits around it (see Interactions).

## Decisions

1. **The effects start at the gauge's red mark and grow to their full strength at 0%.** The red mark is the existing `oxygenWarning` (30). The strength rises in a straight line from 0 at 30% to 1 at 0%. Reason: the user asked for effects that start "when the oxygen level enters the red mark" and grow as it falls. A straight line is the simplest default and can be tuned later.
2. **Their purpose is pressure, not a trap.** Low oxygen makes ignoring the oxygen costly, but recovery is always possible. Reason: the user asked why the generator would ever lose speed. It doesn't.
3. **Every walk slows down, the walk to maintenance included.** Reason: the user wanted every walk slowed, since one destination that ignores the slowdown would read like a bug.
4. **Welding, pumping and putting out fires slow down. No other held job does.** Reason: the user limited the slowdown to hard physical work with the damage-control tools.
5. **The game is still winnable at 0% oxygen.** At the slowest pace the extinguisher still beats a fire's growth, the pump still gains on the largest breach, and the farthest walk to the generator still arrives before the oxygen runs out. Tests at every crew size set how slow things may get. Reason: the user kept the design rule "no emergency is beyond repair" even at 0% oxygen.
6. **The pump has its own slowdown limit, gentler the bigger the crew.** Walking, welding and the extinguisher slow to 60% of their normal speed at 0% oxygen at every crew size. The pump slows to 60% for one player but only to 93% for a full crew (4 players), and in between for crews of 2 and 3. Reason: a full crew's pump only just gains on the largest breach (1.2 against 1.1 water per second), so it can slow down by at most about 8%. The user chose a separate pump limit over one shared limit or dropping the pump's guarantee for big crews.
7. **Starved fires: fires grow more slowly at low oxygen**, at 40% of their normal growth at 0%. Their spread chance is unchanged. Reason: the user picked this effect; 40% is a starting value to tune.
8. **Muffled hearing: every game sound passes through one filter that cuts more of the high notes as oxygen falls.** Reason: the user picked it. It warns the player without hurting readability.
9. **A heartbeat sound grows louder and faster as oxygen falls**, from about 60 beats a minute at the red mark to about 120 at 0%. It is silent above the red mark, skips the muffling filter, still obeys the mute, and plays only while the mission runs. Reason: the user chose a heartbeat over gasping breaths, which are slower to read and sound like the generator's hiss.
10. **Tunnel vision and blur cover only the room view under the room strip.** Reason: the user wanted the strip, its lamps and the tool in hand to stay sharp, so the player always knows where to walk.
11. **The blur and the dark edges swell briefly on each heartbeat.** With the "reduce motion" setting they stay steady at the level the oxygen sets. Reason: the user chose a pulse in time with the heartbeat. The project's global reduced-motion rule already cuts CSS animations.
12. **The blur is capped so text stays readable.** Reason: the user's idea said the screen should blur "but still readable".
13. **Every crew member feels the effects**, because the whole crew shares one oxygen supply. Reason: the oxygen level is one value for the boat.
14. **The welder and the generator still draw power per real second**, so a slower weld uses more battery. Reason: the user saw this default and kept it.
15. **The heartbeat tells the screen when it beats, even while muted, and the screen pulses then.** This copies how the hull's creak already shakes the room (`creak()` in `src/audio/sound_board.ts` and `tick()` in `src/components/screens/game_screen.vue`). The blur and muffling follow the oxygen level at all times. Only the heartbeat and its pulse stop when the mission is paused or over. Reason: the existing creak pattern in the code.
16. **The blur, the dark edges and the pulse live on their own layer, never on `main.game-room` or the lighting layer.** The layer is a real element laid between the room view and the lighting layer inside `main.game-room` (see Decision 18), positioned over the room view, with no z-index and `pointer-events: none`. It blurs what lies under it with `backdrop-filter`, draws the dark edges as its background, and runs the pulse as its only animation. Reason: `main.game-room` already runs the shake animation and the lighting layer the dip, and a second animation set on the same element would replace the first; the lessons forbid a z-index for layering inside a room.
17. **The low-oxygen edges and the emergency light together are capped so text stays readable.** Reason: `plan-emergency-lighting.md` (built first) leaves this cap to whichever plan is built second.
18. **The low-oxygen layer goes before the lighting layer, not after it** (decided 2026-12-09). Reason: the light is a flat wash, so either order looks the same. The lighting test "should leave the room strip and the dialogs out of the light" asserts both that the light comes right after the room view and that nothing follows it, so either order changes one of its assertions; its "right after the room view" check becomes "right after the low-oxygen layer", as strict, and "nothing after the light" stays. The user chose this order over laying the layer after the light.

## Facts checked in the code

Checked 2026-12-08.

- `src/game/balance.ts`: `oxygenWarning: 30`, `oxygenDrainPerSecond: scaled(0.15, 0.45)`, `oxygenPerFirePerSecond: scaled(0.15, 0.3)`, `oxygenFillPerSecond: 5`, `walkSecondsPerRoom: scaled(0.6, 1.2)`, `weldSeconds: scaled(5, 9)`, `pumpPerSecond: scaled(4, 1.2)`, `floodPerLeakPerSecond: scaled(0.8, 1.1)`, `fireGrowthPerSecond: scaled(0.01, 0.02)`, `extinguishPerSecond: scaled(0.3, 0.15)`. `scaled(solo, fullCrew)` slides in a straight line across crew sizes 1 to `MAX_CREW` (4). `TOOL_WALK_FACTORS` makes the welder and the extinguisher 1.15 times slower to carry, and the pump 1.
- From those values, the pump's margin over the largest breach is: one player 4 / 0.8, crew of 2 about 3.07 / 0.9, crew of 3 about 2.13 / 1.0, full crew 1.2 / 1.1. With a pump limit of `scaled(0.6, 0.93)` the slowest pump is about 2.4, 2.18, 1.75 and 1.116, all above the breach. The full crew's margin is only about 1.5%. The extinguisher at 60% beats fire growth by far at every crew size (full crew 0.09 against 0.02).
- The oxygen gauge's red zone is drawn from `balance.oxygenWarning` (`src/components/rooms/maintenance_room.vue` and `src/components/rooms/control_room.vue`). The oxygen alarm uses the same value (`src/game/mission.ts`).
- Rooms from bow to stern (`ROOMS_BOW_TO_STERN` in `src/game/catalog.ts`): control, pilot, engine, maintenance, mining, damage. The farthest room from maintenance is control, 3 rooms away.
- `src/game/mission.ts`: the getter `walkSecondsPerRoom` gives walking time (base × heaviest tool factor), and `step()` passes it to `this.crew.step()`. The private method `work(action, seconds)` runs each held job: `this.oxygen.generate(seconds)`, `this.pump(seconds)`, `this.hull.weld(leakId, seconds)`, `this.fireWatch.extinguish(fireId, seconds)`. `this.fireWatch.step(seconds, this.random)` grows fires and `this.oxygen.step(...)` drains oxygen. The private `pump()` also counts pump strokes for their sound from the seconds it gets, so slower pumping also slows the strokes.
- `src/game/fire_watch.ts`: `step(seconds, random)` grows each fire by `fireGrowthPerSecond * seconds`, and uses the same seconds for the spread chance.
- `src/game/hull.ts`: `weld()` shrinks a leak by `seconds / (weldSeconds × (1 + water / weldHalfSpeedWater))`, and `pump()` takes `pumpPerSecond * seconds` of water out.
- `src/audio/sound_board.ts`: `unlock()` builds `master` (a gain at 0.5 into the speakers) and `steelRoom` (an echo send into `master`). The private `output()` returns where sounds go (master or steelRoom, or null while muted). `creak(state)` returns true when the hull groaned, heard or muted, so the screen can shudder.
- `src/components/screens/game_screen.vue`: `tick()` steps the mission, plays events, and shakes the room when the hull creaks below the depth limit. The room is `<main class="game-room">` (bulkhead plus room view), with the room strip before it and the dialogs and `MissionReport` after it, outside `main`. `main.game-room` carries the class `is-shaking` and the inline style `--shake-strength`, and `.game-room.is-shaking` runs the `game-shake` animation.
- These game-screen facts describe the code before `plan-emergency-lighting.md`, which is built first. After it, `main.game-room` also holds its light layer after `.game-room-view`, `tick()` also watches for the dip, and `styles.css` has a "Room lighting" token group. Re-check `game_screen.vue`, its test file and `styles.css` before Phase 4.
- `src/components/dev/dev_panel.vue` (dev server only) can set the oxygen level directly.
- `tests/audio/sound_board.test.ts` stands in for the browser's audio with a `FakeAudioContext` that records what the sound board asks of it.
- `tests/game/mission.test.ts` has the repair scenarios: a mine in the bow room for every crew size, and a solo player handling a mine's fire as well. Both start at full oxygen. Unverified: whether oxygen falls below 30% during the solo scenario, where a fire burns too. If it does, the slowdown now applies there.
- No `plan-*.md` or `stage-*.md` files existed in the project root.

Corrections, checked 2026-12-09:

- `plan-emergency-lighting.md` now exists in the project root, every box ticked. Its light layer is in place: `<div class="game-room-light">` after `.game-room-view` inside `main.game-room`, classed `is-emergency`, `is-blackout` and `is-dipping`, with the dip animated on its `::after`. `styles.css` has the "Room lighting" group with `--color-emergency-light` and `--color-blackout`. `main.game-room` still carries only `is-shaking` and `--shake-strength`.
- The working tree is clean: there are no uncommitted edits in `src/components/rooms/mining_room.vue` or its test any more.
- `batteryWarning` is 15, so Phase 5's battery at 14 shows the amber wash.

## What the user sees

1. Oxygen is above 30%: nothing changes.
2. Oxygen falls past the red mark on the oxygen gauge: the room view goes very slightly soft, its corners darken a little, the game's sounds lose a little of their brightness, and a faint, slow heartbeat starts.
3. Oxygen keeps falling: the blur and dark edges get stronger, the sounds duller, and the heartbeat louder and faster. On each beat the room's blur and edges swell for a moment. Text on panels stays readable.
4. Walking to another room takes longer, and so do welding, pumping and putting out fires. Fires grow more slowly too.
5. The room strip along the top stays sharp, so the room lamps still show where help is needed.
6. The player walks to maintenance and holds "Make oxygen". The generator works at its usual speed, so the effects fade as the gauge climbs back past the red mark.
7. With "reduce motion" on, the blur and edges don't pulse but still follow the oxygen level. With sound muted, no heartbeat is heard but the pulse still shows.

## Phase 1 — Balance values and their guarantees

The three new balance values exist, and tests prove the game stays winnable at 0% oxygen at every crew size.

- [x] **Read the rules.** Read `docs/lessons.md` (Simulation, Audio, Interface and Tests sections) and `docs/rejection.md` before writing code.
- [x] **Write the failing guarantee tests.** In `tests/game/balance.test.ts`, under `describe('repairs', ...)`, add tests that loop over crew sizes 1 to `MAX_CREW`:
  - `'should let one pump gain on the largest breach at 0% oxygen, at every crew size'`: `pumpPerSecond × lowOxygenPumpSpeed > floodPerLeakPerSecond`.
  - `'should let the extinguisher put out a fire faster than it grows at 0% oxygen, at every crew size'`: `extinguishPerSecond × lowOxygenWorkSpeed > fireGrowthPerSecond`. Use the fire's full growth, as the harder case.
  - `'should let the farthest walk to the oxygen generator arrive before the air runs out, at every crew size'`: from the red mark, 3 rooms × `walkSecondsPerRoom` × the heaviest `TOOL_WALK_FACTORS` value ÷ `lowOxygenWorkSpeed` must take less time than `oxygenWarning ÷ (oxygenDrainPerSecond + oxygenPerFirePerSecond)`, which is the crew breathing plus one fully grown fire.
  Run `npx vitest run tests/game/balance.test.ts` and see them fail (the values don't exist yet).
- [x] **Add the values.** In `src/game/balance.ts`, under `// ==== Oxygen ====`, add, each with an end-of-line comment:
  - `lowOxygenWorkSpeed: 0.6`: share of normal speed for walking, welding and the extinguisher at 0% oxygen.
  - `lowOxygenPumpSpeed: scaled(0.6, 0.93)`: share of normal speed for the carried pump at 0% oxygen.
  - `lowOxygenFireGrowth: 0.4`: share of normal growth for fires at 0% oxygen.
- [x] **Verify.** `npx vitest run tests/game/balance.test.ts` passes.

## Phase 2 — The simulation slows the crew and starves fires

Below the red mark the mission slows walking, welding, pumping, putting out fires and fire growth, and leaves everything else alone.

- [x] **Write the failing mission tests.** In `tests/game/mission.test.ts`, add a `describe('low oxygen', ...)` block. Each test sets `mission.oxygen.level` directly and is checked at every crew size where the crew size matters:
  - `'should feel nothing above the red mark'`: the strength is 0 at 30% and above.
  - `'should grow from nothing at the red mark to full strength at 0%'`: about 0.5 at 15%, 1 at 0%.
  - `'should walk more slowly below the red mark, the walk to maintenance included'`: walking time per room at 0% is the normal time ÷ `lowOxygenWorkSpeed`.
  - `'should weld, pump and put out fires more slowly below the red mark, at every crew size'`: compare progress over the same held time at 100% and at a low level, using the pump's own limit.
  - `'should make oxygen at full speed however low the oxygen'`.
  - `'should keep the hydraulic pump, the arm, burning methane and dumping cargo at full speed at low oxygen'`.
  Keep oxygen pinned at the level under test in each step (it drains on its own). Run them and see them fail.
- [x] **Write the failing fire test.** In `tests/game/fire_watch.test.ts`, add `'should grow a fire more slowly by the growth share it is given'`. Run it and see it fail.
- [x] **Add the strength getter.** In `src/game/mission.ts`, add a getter (for example `get breathlessness(): number`) that returns 0 at or above `oxygenWarning`, 1 at 0, and a straight line between. Write a JSDoc line.
- [x] **Slow walking.** In the `walkSecondsPerRoom` getter, divide by the slowdown at the current strength (`1 - strength × (1 - lowOxygenWorkSpeed)`). Update its doc comment.
- [x] **Slow the three tools.** In `work()`, pass slowed seconds to `this.hull.weld(...)` and `this.fireWatch.extinguish(...)` (work speed), and to `this.pump(...)` (pump speed). Leave `oxygen`, `hydraulics`, `burn`, `dump` and `extract` as they are.
- [x] **Starve fires.** Give `FireWatch.step()` in `src/game/fire_watch.ts` a growth-share parameter (with a doc line) that scales only the growth, not the spread chance. In `Mission.step()`, pass `1 - strength × (1 - lowOxygenFireGrowth)`.
- [x] **Verify.** `npx vitest run tests/game/mission.test.ts tests/game/fire_watch.test.ts tests/game/balance.test.ts` passes, including the existing repair scenarios. If the solo repair scenario now fails because oxygen falls below the red mark during it, stop and report instead of changing the test or the values.

## Phase 3 — Muffled hearing and the heartbeat

The sound board muffles every sound by the strength and plays a heartbeat that tells the screen when it beats.

- [x] **Write the failing sound tests.** In `tests/audio/sound_board.test.ts`, using the existing `FakeAudioContext`:
  - `'should leave the sounds unmuffled above the red mark and muffle them more the lower the oxygen'`: the muffling filter's cutoff at strengths 0, 0.5 and 1.
  - `'should keep the heartbeat out of the muffling filter'`.
  - `'should not beat above the red mark, and beat faster the lower the oxygen'`: about 60 beats a minute just below the red mark and about 120 at full strength, by driving the fake context's clock.
  - `'should report a beat while muted, without playing it'`.
  Run them and see them fail.
- [x] **Add the muffling filter.** In `src/audio/sound_board.ts`, in `unlock()`, add a low-pass filter between the sounds and `master`. `steelRoom` and `output()` lead into the filter, and the filter leads into `master`. Add a public method (for example `breathe(strength)`) that glides the filter's cutoff with `setTargetAtTime`, per the audio lesson about glides. Choose the cutoff range by ear in Phase 5.
- [x] **Add the heartbeat.** In the same file, add a method in the style of `creak()`: called every frame with the strength, it plays a synthesised double thump (lub-dub, low and short) straight into `master` when a beat is due, and returns true on each beat, heard or muted. The volume and rate grow with the strength. It is silent at strength 0. Field and method doc comments follow the project rules.
- [x] **Update the docs.** In `AGENTS.md`, extend the `sound_board.ts` line to mention the low-oxygen muffling and the heartbeat.
- [x] **Verify.** `npx vitest run tests/audio/sound_board.test.ts` passes.

## Phase 4 — The blurred, darkened, pulsing room view

The room under the strip blurs and darkens at its edges by the strength, and swells on each heartbeat.

- [x] **Load the design skill.** Load the `frontend-design` skill before changing the UI.
- [x] **Write the failing screen tests.** In `tests/components/screens/game_screen.test.ts`:
  - `'should leave the room sharp above the red mark and blur it below, the room strip untouched'`: the room's strength style variable is 0 at 40% and above 0 at 10%, and the strip carries no such style.
  - `'should pulse the room on each heartbeat while the mission runs, and not while paused'`: the pulse class appears on the low-oxygen layer, never on `main.game-room`.
  - `'should keep the room shaking when a heartbeat pulses during a hit'`: `main.game-room` keeps `is-shaking` while the layer pulses.
  - `'should lay the low-oxygen layer between the room view and the light layer'` (Decision 18).
  Unmount in `afterEach` as the file already does, and drive frames and timers by hand per the test lessons. Run them and see them fail.
- [x] **Add the colour token.** In `src/assets/styles.css`, add one `rgba()` token on `:root` for the darkened edges (for example `--color-breathless-shade`).
- [x] **Wire the screen.** In `src/components/screens/game_screen.vue`, between `.game-room-view` and the light layer inside `main.game-room`, add an `aria-hidden="true"` element (for example `<div class="game-room-breath">`). In `tick()`, pass the mission's strength to the sound board's muffling every frame. While the mission runs, call the heartbeat, and on a beat toggle a pulse class on that layer the same way `shake()` does. Bind the strength as a CSS variable on `main.game-room`, next to `--shake-strength` in the same style binding, not replacing it.
- [x] **Style it.** In the scoped styles, on the layer: `position: absolute; inset: 0; pointer-events: none;`, no z-index; a `backdrop-filter: blur(...)` scaled by the strength variable and capped so text stays readable (size it in `rem`); and a darkened-edge background (radial gradient from transparent to the new token). Add a short keyframe pulse on the layer that briefly raises both. The global reduced-motion rule cuts the pulse. Cap the edges' darkness so that, stacked on the blackout dark or the amber wash, panel text and the "No power" plates still read. Add a `/* ... */` purpose comment above each rule.
- [x] **Verify.** `npx vitest run tests/components/screens/game_screen.test.ts` passes.

## Phase 5 — Tune in the browser, update the docs, check everything

The effects are tuned by eye and ear, the spec describes them, and every check passes.

- [x] **Check and tune in Chrome.** Run `npm run dev` in the background and open a new tab. Use the dev drawer (backtick) to set oxygen to 30%, 15% and 2%. At each level check:
  - panel text is readable and the strip is sharp;
  - the pulse is in time with the heartbeat;
  - the muffling is audible but clear, and the heartbeat is heard;
  - walking feels slower;
  - holding "Make oxygen" clears the effects as the gauge climbs;
  - a hit or a creak below the depth limit still shakes the room while the heartbeat pulses;
  - the console has no errors.
  Then set oxygen to 2% with the battery at 14 (amber wash) and at 0 (blackout): panel text and the "No power" plates still read, and lamp colours still tell amber from red.
  Tune the blur cap, the edge darkness and the cutoff range. Close the tab and stop the server.
- [x] **Update the spec.** In `docs/specs.md`, in "Oxygen and hydraulics", add what happens below the oxygen gauge's red mark: slower walks and damage-control work (the pump least for big crews), slower fire growth, muffled hearing, a heartbeat, a blurred and darkened room view, and that the generator keeps full speed. Also adjust the line on walking under "Movement" or the crew if it states walking times as fixed.
- [x] **Record lessons.** If any bug was fixed along the way, add a rule to `docs/lessons.md` in its format.
- [x] **Run every check.** Run `npm run lint:fix` and fix what remains, then `npm test`, then `npm run build`.
- [x] **Review.** Run the `delta-review` skill on the files changed; if it applies fixes, re-run the affected tests.
- [x] **Verify.** `npm run verify` passes, and the browser check above is done.

## Tests

- Unit, `tests/game/balance.test.ts`: the three guarantees at 0% oxygen at every crew size (pump against the largest breach, extinguisher against fire growth, farthest walk to the generator against the oxygen left at the red mark with one fully grown fire).
- Unit, `tests/game/mission.test.ts`, `describe('low oxygen', ...)`: strength curve, slower walking, slower welding, pumping and extinguishing at every crew size, generator at full speed, other held jobs at full speed. The existing repair scenarios must still pass unchanged.
- Unit, `tests/game/fire_watch.test.ts`: growth scaled by the given share, spread unchanged.
- Unit, `tests/audio/sound_board.test.ts`: muffling cutoff by strength, heartbeat outside the muffle, beat timing, beats reported while muted.
- Component, `tests/components/screens/game_screen.test.ts`: the room's strength style variable below and above the red mark, the strip untouched, the pulse on beats only while running and on its own layer, the shake kept during a pulse, the layer between the room view and the light layer.
- Manual, Chrome on the dev server: readability (also with the amber wash and in a blackout), pulse, shake during a pulse, sound, walking feel, recovery through the generator, console clean.
- Commands: `npm run lint:fix`, `npm test`, `npm run build`, `npm run verify`.

## Risks

- **A full crew's pump margin at 0% oxygen is thin**, about 1.5% (1.116 against 1.1 water per second). Any later change to the pump or flood rates can break it. The new balance test catches that at once.
- **The solo repair scenario may dip below the red mark** (unverified), since a fire burns oxygen through it. If the slowdown then makes it fail, the plan stops at Phase 2's verification for a decision. The test and the values are not to be changed to make it pass.
- **Blur over canvas displays may cost frame rate** (chart table, sonar scope, arm camera), and a backdrop blur can cost more than a plain one. Watch for stutter in Chrome at 2% oxygen. If it shows, reduce the blur cap before anything else.
- **Low oxygen and a low battery stack.** Slower welds draw more battery, so a low-oxygen repair brings the amber wash or a blackout sooner, and the room then carries both darkenings. Decision 17's cap and the Phase 5 check guard readability.
- **The blur cap is a judgement call.** "Readable" is checked by eye on the dev server at 2% oxygen, on a desktop screen only.
- **The 60% floor, the 40% fire growth, the 60 to 120 heartbeat range and the cutoff range are starting values.** They are tuned by feel. Any change to the two speed limits must keep the balance tests passing.
- **Longer welds cost more battery**, since the welder draws power per real second. This is accepted, but could make a blackout more likely during a low-oxygen repair.

## Interactions with other planned features

- `plan-emergency-lighting.md` is built first. It lays a light layer after `.game-room-view` inside `main.game-room` (amber wash below the battery's warning mark, a darker shade in a blackout, a dip animation near overload) and adds nothing to `main` itself. This plan's layer comes before it in page order (Decision 18), so the wash lies over the blurred room, which looks the same since the wash is flat. Neither layer animates `main.game-room`, so the shake, the dip and the pulse never replace one another. This plan caps the combined darkness (Decision 17). Both plans add tests to `tests/components/screens/game_screen.test.ts` and tokens to `src/assets/styles.css`; this plan's sit beside the lighting ones.

## Done when

- [x] Above 30% oxygen nothing changes in speed, sound or look.
- [x] Below 30%, walking, welding, pumping and putting out fires are slower, by the strength, down to 60% (the pump down to 60% for one player and 93% for a full crew) at 0%.
- [x] Below 30%, fires grow more slowly, down to 40% of their growth at 0%. Spread is unchanged.
- [x] The oxygen generator, the hydraulic pump, the arm, burning methane and dumping cargo keep their full speed at every oxygen level.
- [x] The balance tests prove the pump, the extinguisher and the walk to the generator still win at 0% oxygen at every crew size.
- [x] Every game sound is muffled more the lower the oxygen goes. The heartbeat is not muffled, grows louder and faster, obeys the mute, and stops while paused or after the mission ends.
- [x] The room view, and only the room view, blurs and darkens at its edges by the strength, stays readable at 2% (also with the amber wash and in a blackout), and swells on each beat without stopping the shake. With reduced motion it stays steady.
- [x] `docs/specs.md` and `AGENTS.md` describe the new behaviour.
- [x] `npm run verify` passes, the `delta-review` skill has run, and the Chrome check is done with the console clean.
