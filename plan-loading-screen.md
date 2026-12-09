# Loading screen: every room's wear painted before the mission starts, with lighter wear

Tick a box when the step is implemented and verified.

## Goal and scope

When a mission starts, a loading screen covers the game while the worn look of all six rooms is painted, so that every room shows fully worn the moment the player walks into it. When this plan is done:

- the wear is lighter where the user chose so in the wear lab (https://claude.ai/artifact/ExErYt9vZGANRhjZBZ1fMs): panels at 90% of today's wear, the wall at 50%, the wrinkle paint at 30%, the screens' glass at 50%, everything else as today;
- starting a mission shows a loading screen with one lamp per room, lit as that room's wear is ready; then the mission starts in the control room;
- while loading, the painting may use more of each frame, the mission doesn't run, and pause and the room keys do nothing;
- the spec, `AGENTS.md`, the rejection log and the lessons are up to date.

## Out of scope

- Wear that only appears during play: a lamp that changes colour, a tool cabinet door that opens, a room button that lights up as the crew arrives, a tripped breaker's wire box, fire, leak and water cards. Each still paints on first use, as today; they are small.
- Repainting after the window is resized: it works as today, on demand.
- Keeping the painted pictures between visits to the page (browser storage) and shipping pre-rendered images: discussed, not chosen.
- Moving the wear maths to a background thread.
- The chart table's contour work: it freezes the game for about 0.2 s when a mission starts and redraws all contour lines every frame. Noticed and left alone.
- The wear lab itself (a copy of the game in a scratch folder, published as the artifact above). It is not part of the project and is not changed.
- The work already in the working tree: pieces turned into pictures side by side, every room's pictures kept, wear painted at most once per CSS pixel, parts and panels freeing the painting line before their pictures are made, and the screens' smudges worked out on a quarter-size copy. This plan builds on it and does not change it.

## Decisions

1. **Lighter wear, as set in the wear lab.** Panels 90%, wall 50%, wrinkle paint 30%, screens' glass 50%, every other kind 100%. Reason: the user picked these settings for their look; the lab showed they barely change the painting time, so they are a look choice, not a speed fix.
2. **A wear setting scales the amount of wear, never the resolution.** Fewer and fainter chips, scratches, streaks, grime and rubbing, all drawn sharp. Reason: the user tried lowering the resolution in the lab and turned it down because it only blurred the wear.
3. **A loading screen paints all six rooms before the mission starts.** Reason: the wear's cost can't be cut much without losing the look; a loading screen moves the wait to a moment the player expects one, after which no room is seen half worn. Painting only the first room behind the screen and the other five in the background was passed over: a quick walk to another room could still catch it half worn.
4. **One lamp per room on the loading screen, not a percentage bar.** Reason: it fills room by room, as the painting does, and reads as part of the 1960s console.
5. **The crew is stood in each room in turn while loading**, so each room's wall, room view and room strip state are painted as in play. Reason: the wear depends on each part's real size, position and name, which only the real room laid out at the window's size gives.
6. **Painting may use about 14 ms of each frame while loading, 8 ms otherwise.** Reason: nothing is played while loading, so the painting can take more of the frame and finish sooner; in play it keeps the game smooth.
7. **Every new mission goes through the loading screen**, including "Play again". Reason: one path; the pictures are kept, so a later mission's loading passes quickly.
8. **The lamp's drawing gets round corners** (decided 2026-12-09, during Phase 4). Reason: a worn box cuts each worn drawing inside it out of its own wear by the drawing's CSS corners, so the square lamp drawing left a pale square round each lamp on the loading card's cream; rounding the lamp fixes it wherever a lamp sits on a worn box, and the lamp looks the same.
9. **Ship the loading screen at about 8 s** (decided 2026-12-09, at the go/no-go point after Phase 5's timing). Reason: it is under the 10 s limit set for this point, nothing is played meanwhile, every room is fully worn on arrival, and Play again loads in 0.4 s; raising the loading frame share was not chosen.

## Facts checked in the code

Read and measured on 2026-12-09, on a desktop at 1× (1920 px wide window), in Chrome:

- Wear amounts today: panels `FINISH` in `src/components/rooms/panel_wear.ts` (relief 0.6, edges 0.5, chips 0.3, scratches 0.3, polish 0.4, grime 0.4, rust 0.8); wall `FINISH` in `src/components/rooms/bulkhead_wear.ts` (shades 0.25, wrinkle 0.75, rust 0.55, streaks 0.45, chips 0.4, scuffs 0.3, grime 0.45); parts `PART_FINISH` in `src/components/rooms/part_wear.ts` (edges 0.2, chips 0.65, scratches 0.6, grime 0.5, rust 0.05, age 0.3, smudges 0.4, relief 0.6).
- The panels' `relief` sets the depth of the wrinkle tile shared by panels and wall; the wall's `wrinkle` sets how strongly the tile reads on its plates; the parts' `relief` sets it on painted parts. These three make up "wrinkle paint".
- Correction to an earlier assumption that only screens are glass: the `glass` material covers more than screens (lamp lenses when off, the tool cabinet's glass, the welding shield's glass; see `TOKEN_MATERIALS` in `src/components/rooms/part_wear.ts`). The lab's "screen glass" setting covered only parts painted as glass outright: the chart, sonar and arm camera screens (`useScreenWear`) and the damage board's glass (`v-worn:glass`). Both read with `reading.forced === 'glass'`, so that is what the 50% applies to.
- First visit to the control room today takes 3.4–4.1 s until fully worn; the lab estimates 3.65 s with the chosen settings. Other rooms take about 1.0–1.7 s each when visited later.
- Pictures kept once painted: up to 256 parts' (181 counted across all six rooms), 6 walls, 48 panels; walking back into a room paints nothing.
- `FRAME_SHARE_MS = 8` in `src/components/rooms/panel_paint.ts` caps the painting per frame; `breathe()` waits for the next frame once it is used.
- Panels and boxes repaint 200 ms after a resize settles (`SETTLE_MS`); a repaint at an unchanged size is served from the kept pictures and paints nothing.
- The wrinkle tile is painted outside the picture shelves (`paintTextureTile`, `paintTexture` in `src/components/rooms/panel_paint.ts`).
- The crew's room is `mission.crew.destination` and `mission.crew.position`; the only way to move it today is `Mission.walkTo`, which walks.
- `src/components/screens/game_screen.vue` runs the mission in `tick` unless `halted`; keys 1–6 walk and P or Escape pause in `onKeydown`; `covered` makes the strip and the room inert while a dialog shows.
- `tests/components/screens/game_screen.test.ts` opens every mission through one helper, `openMission`.
- Checked 2026-12-09 against the lab's code (`lab/src/lab/lab_state.ts` in the lab's scratch folder): the lab's "wrinkle paint" scaled the panels' `relief`, the wall's `wrinkle` and the parts' `relief` all three, so on the wall and painted parts the two scales multiply (about 9% of today's strength); the plan's numbers do the same and so match the lab. Its "screen glass" scaled every `PART_FINISH` amount of the parts named `chart`, `sonar`, `arm-camera` and `damage-board-glass-*`, exactly the parts read with `reading.forced === 'glass'`.
- Checked 2026-12-09: `panel_paint.ts` already counts the paintings in the line (`paintings`, raised in `inTurn`), but a part waiting its lesser turn isn't counted until it joins the line, and a shelf's painting may do work before it joins; Phase 2's count must cover both.
- Correction 2026-12-09: the work listed under Out of scope as "already in the working tree" is now committed; the working tree is clean.
- Measured 2026-12-09 on the production build (`vite preview`), Chrome, 1920 px wide at 1×, idle frames a steady 16.7 ms: loading takes 8.27, 7.75 and 8.17 s from Start mission to the control room (lamps lit at about 2.1, 3.3, 4.5, 5.4, 6.7 and 7.9 s); while loading, about 52 frames a second, 19 ms a frame on average, 33 ms at the 95th percentile, single frames up to 100–133 ms. Play again loads in 0.41 s (dev server). In a walk through all six rooms nothing is painted after arrival; a first walk to each room paints only the corridor's "Walking to …" plate (2 pictures).
- Phase 4 found: a room's parts ask for their wear on the frame after they are laid out, so the loading waits two frames after standing the crew in a room before asking whether the painting is done.
- Verified since: how long loading takes and the frame rate while loading (measured above; the guess was 4–6 s).

## What the user sees

1. On the home screen, the player presses Start mission.
2. A loading screen covers the whole game: a riveted card with six room lamps, named as on the room strip, all dark.
3. One by one, each room's lamp lights as its wear is ready. Behind the card, nothing moves: the mission hasn't started.
4. When the sixth lamp lights, the card goes and the control room shows, fully worn, with the mission running.
5. Walking to any room shows it fully worn on arrival. The panels are a little cleaner, the wall has about half its rust and streaks, the wrinkle paint is shallower, and the screens' smudges are fainter.
6. After the mission, Play again shows the loading screen again, briefly.

## Phase 1 — Lighter wear

The wear is painted at the amounts set in the wear lab; the overdue logs are written.

- [x] **Panels at 90%.** In `src/components/rooms/panel_wear.ts`, scale every `FINISH` amount but `relief` to 90% (edges 0.45, chips 0.27, scratches 0.27, polish 0.36, grime 0.36, rust 0.72), with a comment naming the lab setting. Check `tests/components/rooms/panel_wear.test.ts` still passes, or update any expectation that was written for the old amounts (an expectation that follows the change, not a weaker test).
- [x] **Wall at 50%.** In `src/components/rooms/bulkhead_wear.ts`, scale every `FINISH` amount but `wrinkle` to 50% (shades 0.125, rust 0.275, streaks 0.225, chips 0.2, scuffs 0.15, grime 0.225). Check `tests/components/rooms/bulkhead_wear.test.ts` likewise.
- [x] **Wrinkle paint at 30%.** Panels' `relief` 0.6 → 0.18, wall's `wrinkle` 0.75 → 0.225, parts' `relief` 0.6 → 0.18. Check the wrinkle tile, bulkhead and part tests.
- [x] **Screens' glass at 50%.** In `src/components/rooms/part_wear.ts`, when a part is read with `reading.forced === 'glass'`, halve every wear amount it uses (grime, smudges, and the counts and sizes of its marks), through one helper that gives the amounts for a reading, used by `partWearSteps` and the marks. Add a test in `tests/components/rooms/part_wear.test.ts`: a part forced to glass gets about half the wear coverage of the same drawing read without forcing, and a lamp lens read as glass by its colour keeps today's amount.
- [x] **Spec.** In `docs/specs.md`, the opening's wear line says the panels and walls are lightly worn where the lab set so: today's wrinkle paint at a shallower depth, the wall's rust and streaks halved, the screens' smudges faint.
- [x] **Rejection log.** In `docs/rejection.md`, add two entries dated 2026-12-09: (1) lowering the wear's resolution to cut its painting time: the user found it only blurred the wear; the amount of wear was chosen for the look and a loading screen for the time; (2) loading only the first room behind a loading screen and painting the other five in the background: passed over because a quick walk could still catch a room half worn; all six rooms are painted behind the loading screen.
- [x] **Lesson.** In `docs/lessons.md`, under Working, add or sharpen a rule: log a design idea the user turns down in `docs/rejection.md` in the same turn, artifacts' options included. Slip: the blur option was turned down without being logged. Guard: this rule.
- [x] **Verify.** `npm run lint:fix`, then `npx vitest run tests/components/rooms`, then `npm run build`; in Chrome on `npm run dev`, screenshot the control room and the damage control room and compare them with the lab at the same settings (panels 90, wall 50, texture 30, glass 50, the rest 100).

## Phase 2 — Painting helpers for loading

The painting can be sped up for a while, and the game can tell when all painting asked for is done.

- [x] **Bigger frame share on demand.** In `src/components/rooms/panel_paint.ts`, add a way to let painting use about 14 ms of each frame (for example `paintFaster(on: boolean)`), read by `breathe()` in place of the fixed 8 ms. Add a test in `tests/components/rooms/panel_paint.test.ts`, driving the clock as the existing frame tests do: with the faster share on, painting waits for the next frame only after 14 ms; off, after 8 ms.
- [x] **Count paintings under way.** Count every picture being painted: each shelf's new paintings in `src/components/rooms/picture_shelf.ts`, plus the wrinkle tile and its picture in `panel_paint.ts`.
- [x] **"Painting done" signal.** Add `whenPaintingDone()` (in `panel_paint.ts` or `picture_shelf.ts`): it resolves once no picture is being painted and none has started for two frames. Add tests: it waits for a painting held back by a test until the painting ends; it resolves at once when nothing is painting; a painting asked for in the frame after another ends keeps it waiting.
- [x] **Verify.** `npx vitest run tests/components/rooms`, then `npm run lint:fix`.

## Phase 3 — Standing the crew in a room

The loading screen can stand the crew in any room without walking.

- [x] **Mission method.** In `src/game/mission.ts`, add a method (for example `standIn(room: RoomId)`) that places the crew in a room at once, for use before the mission starts; it does nothing once the mission has ended. Its JSDoc says it is for the loading screen.
- [x] **Test.** In `tests/game/mission.test.ts`: standing the crew in a room makes `here` that room at once, with no walk under way and nothing held.
- [x] **Verify.** `npx vitest run tests/game/mission.test.ts`.

## Phase 4 — The loading screen

Starting a mission shows the loading screen until all six rooms are worn, then the mission starts.

- [x] **Design.** Use the `frontend-design` skill. The card follows the game's console style with its tokens (dialog card, label plates, indicator lamps), sentence-case copy and no how-to text, respects `prefers-reduced-motion`, and fits a 360 px phone and a 1025 px desktop.
- [x] **Round lamp cut-out.** In `src/components/controls/indicator_lamp.vue`, give the lamp's drawing round corners (`border-radius: 50%`), so a worn box round it cuts a round hole in its wear; add a lesson to `docs/lessons.md` (a drawing worn on a worn box needs CSS corners that match its shape). Check in Chrome: no pale square round the loading card's lamps.
- [x] **Component.** Add `src/components/hud/loading_screen.vue`: a cover over the whole game screen with one `IndicatorLamp` per room, named as on the room strip, lit for each room whose wear is ready; it takes the rooms done as a prop. Add `tests/components/hud/loading_screen.test.ts`: it lights exactly the lamps of the rooms done.
- [x] **Game screen.** In `src/components/screens/game_screen.vue`: on mounting a mission (and on Play again), set a `loading` state; include it in `halted` and `covered`; ignore room keys and pause in `onKeydown` while loading; turn the faster painting share on; for each room bow to stern, stand the crew in it, wait for `whenPaintingDone()`, and mark it done; then stand the crew in the control room, turn the faster share off and clear `loading`. Lay the loading cover after the room and before the dialogs in page order, with no z-index (project lesson on layering).
- [x] **Tests.** In `tests/components/screens/game_screen.test.ts`: make `openMission` finish loading before handing the wrapper back, so existing tests keep testing play; add tests that the loading screen shows first, its lamps light room by room, the mission doesn't advance while loading, room keys and P do nothing while loading, and the control room shows once loading ends. Check `tests/app.test.ts` still passes.
- [x] **Docs.** `docs/specs.md`: a line on starting a mission (the loading screen and its lamps). `AGENTS.md`: the `hud/` line in the layout names the loading screen, and the `components/rooms/` line mentions that the painting reports when it is done.
- [x] **Verify.** `npm run lint:fix`, `npm test`, `npm run build`.

## Phase 5 — Checks in the browser and review

The loading screen is measured and every room is confirmed fully worn on arrival.

- [x] **Code review.** Run the `delta-review` skill on the files changed by this plan; fix what it confirms and rerun the targeted tests.
- [x] **Timing.** In Chrome on a production build (`npm run build`, then `npx vite preview`), time from pressing Start mission until the control room shows, and the frame rate while loading, over several runs; note the machine's idle frame time to rule out a disturbed run.
- [x] **Walk-through.** Walk through all six rooms and confirm each is fully worn on arrival (no wear appearing after the room shows); press Play again and time the second loading.
- [x] **Verify.** All boxes in Done when are ticked; close the browser tab and stop the server.

## Tests

- Unit: `tests/components/rooms/part_wear.test.ts` (screens' glass at 50%, lamp lenses unchanged); `tests/components/rooms/panel_paint.test.ts` (frame share 14 ms while loading, 8 ms otherwise; `whenPaintingDone()` waits for held paintings, resolves at once when idle, keeps waiting for one started in the next frame); `tests/game/mission.test.ts` (standing the crew in a room).
- Component: `tests/components/hud/loading_screen.test.ts` (lamps lit for rooms done); `tests/components/screens/game_screen.test.ts` (loading first, lamps room by room, mission held, keys ignored, room after loading; existing tests through a loading-aware `openMission`).
- Existing suites to keep passing: `tests/components/rooms/*` (wear amounts changed), `tests/app.test.ts`.
- Full checks: `npm run lint:fix`, `npm test`, `npm run build`; then the `delta-review` skill.
- Manual, in Chrome: screenshots against the wear lab; time to the first room and frame rate while loading; a walk through all six rooms; Play again.

## Risks

- **Loading takes too long.** The guess of 4–6 s is unmeasured. Notice it in Phase 5's timing; if it is much longer, the faster share (14 ms) can go higher while loading, since nothing is played.
- **A room's painting never reports done.** A repaint loop (for example a part whose size keeps changing) would hold the loading screen forever. Guard: a time limit per room (for example 10 s) after which loading moves on; add it if Phase 4's tests or the walk-through show a stall.
- **Wear appears after loading anyway.** A part whose name or size differs between loading and play (a different room strip state, a layout that settles late) paints again on arrival. Notice it in the walk-through; fix by standing the crew so the state matches play.
- **Tests turn flaky.** The game screen tests now wait for loading; per the project's lessons, drive frames and the clock rather than real time.
- **The leave question during loading.** Going back in the browser while loading opens the existing Leave the mission? question over the loading screen; check it still works, unverified.
- **Timing noise.** Single timings on this machine swung several-fold during the session; take several runs and check the idle frame time.

## Interactions with other planned features

- `plan-low-oxygen.md` and `plan-emergency-lighting.md` lay a blur, a darkening and a light wash by page order, with no z-index: the blur and darkening over the room view inside `main.game-room`, and (since `plan-red-emergency-light.md`) the light over the strip and the room, between `main.game-room` and the loading cover. The loading cover comes after them in page order and covers them; while loading, the mission is held, so neither effect changes. The room strip is never blurred but is now lit too, and the dialogs are never blurred or lit.

## Done when

- [x] Panels, wall, wrinkle paint and screens' glass are worn at 90%, 50%, 30% and 50% of today's amounts, and screenshots match the wear lab.
- [x] Starting a mission shows the loading screen, lights one lamp per room as its wear is ready, and then shows the control room.
- [x] The mission doesn't run, and pause and room keys do nothing, while loading.
- [x] Every room shows fully worn on arrival after loading, in a walk through all six.
- [x] Play again goes through a short loading screen.
- [x] The loading time and the frame rate while loading are measured and reported.
- [x] `npm run lint:fix`, `npm test` and `npm run build` pass, and the code review's confirmed findings are fixed.
- [x] `docs/specs.md`, `AGENTS.md`, `docs/rejection.md` and `docs/lessons.md` are updated.

## Go/no-go points

- After Phase 5's timing: if loading takes far longer than the 4–6 s guess (say over 10 s), raise the loading frame share or revisit painting only the first room behind the screen before shipping.
