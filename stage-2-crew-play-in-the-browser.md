# Crew play: Firebase and the screens

Tick a box when the step is implemented and verified.
Stage 2 of 2, after stage-1-crew-network-core.md

## Goal and scope

When this stage is done, 2 to 4 friends on different computers can play one mission together: one creates a crew on the home screen and shares its code, the others join by code or from the open crews list, everyone waits in a lobby while their computer paints the rooms, the mission starts for all once everyone is in and ready, and each player sees where their crewmates are and which controls they work.

Included: the Firebase connection (Realtime Database and anonymous sign-in), the database rules and their deploy, the crew address and the game screen's crew mode, the lobby screen, the home screen's crew keys and Join a crew panel, the crewmate marks in the room strip and on controls, crewmates' sounds, the docs, and a playtest.

The whole plan: real-time crew play through the Firebase Realtime Database with the host's computer deciding every disagreement; stage 1 built the network core this stage connects and shows.

## Out of scope

- Solo play: Start mission with crew 1 stays offline exactly as today, with pause and the room strip's lamps; the `?crew=N` address keeps trying a bigger crew's balance solo, and the home screen keeps carrying it to Start mission.
- Host migration, Play again for a crew, a Start now button, chat, cheating protection.
- A local database emulator: the dev server uses the live database under its own `dev` root.
- Any other screen change than those below.

## Decisions

- **Firebase Realtime Database for the lobby and the mission**, project `atomic-prototype`, database URL `https://atomic-prototype-default-rtdb.europe-west1.firebasedatabase.app`, with anonymous sign-in (enabled in the project). Reason: lower latency than Firestore, billed by data rather than per write, and it removes a closed tab's seat on its own.
- **Firebase loads only for crew play** (a dynamic `import()`), so solo play and the tests never pull in the SDK.
- **Sign-in persistence:** the browser's lasting storage in the built game (so a reload rejoins the same seat); session storage on the dev server, so each tab is its own player for testing on one machine.
- **The open crews list signs the visitor in anonymously** rather than letting anyone read matches without signing in.
- **Rules:** trusted clients, as in the Coliseum game: any signed-in user reads and writes `$root/matches`; `status` is indexed. Kept in `database.rules.json`, deployed with the hosting.
- **The dev server uses the live database**, under the `dev` root, so a friend can join from the dev server; production uses `prod`.
- **A hidden host tab keeps the boat running** on a timer at a reduced rate, since browsers stop animation frames in background tabs.
- **Crew address:** `/crew/:code` (route name `crew`).
- **Home screen, chosen option C** of the crew play preview (https://claude.ai/artifact/AUymf1mGjQrGGmWkwXjKT6): under the map's plate, a `Crew` plate with keys 1, 2, 3 and 4; with 1 the button reads "Start mission" and plays solo as today; with 2 to 4 it reads "Create crew" and opens a crew's lobby. Beside the card on desktop, below it on phones, a "Join a crew" panel: a 4-cell phosphor code field and Join, the errors "No crew with that code", "That crew is full" and "That crew has already set off", and the open crews list (rows: "Ana's crew", the map's name, a pip per seat lit when taken, and a Join button named apart, such as "Join Ana's crew"; empty: "No open crews right now").
- **Lobby, option B:** over the home screen's photograph, the title, the card holding the map's chart, a plate "Kestrel trench, crew of 4", a code plate "Code HF7M" with Copy, a seat per player in two columns with a lamp (dark = empty seat, flashing amber = loading, green = ready) and a name plate ("Sam (you)", "Empty seat"), a status line ("Waiting for 2 more", "All aboard, getting the boat ready", "Starting", held on screen a moment before the mission shows), and Leave. Leaving the lobby asks no question; the host leaving closes it.
- **Room strip, option C:** each crewmate's name as a small black plate with a stripe in their colour inside their room's box, on the right (phones: the initial only, under the box); while a crewmate walks, their plate already sits in the destination's box, dashed, until they arrive.
- **At a control, option A:** an engraved black name plate with the crewmate's colour stripe pinned at the top-right corner of the control they work: hold buttons (the damage plates' Spray, Weld and Pump included), levers, the crank and valve wheels, the ping button, the Auto switch and the chart; levers, wheels, ping, switch and chart show it while worked and for a moment after (1.5 s, a starting value).
- **A job a crewmate holds shows its button pushed in and lit, and it can't be pressed.** Levers and wheels stay shared: the last hand on a lever wins, wheel turns add up.
- **Tools a crewmate took** leave their cabinet door open, and can't be taken.
- **Crewmate colours** reuse the wire tokens by crew member index: blue, green, violet, orange (`--color-wire-blue`, `--color-wire-green`, `--color-wire-violet`, `--color-wire-orange`); no new colour tokens.
- **Sound:** a crewmate's job loop and footsteps play only when you are in their room; boat-wide events play for everyone.
- **No Play again for a crew:** the report offers only Back to the start screen; an abandoned mission reads "The host left".
- **Mission start:** every computer builds the mission from the match's map, crew size and seed, the host with authority and everyone else without, and paints every room while in the lobby; the mission starts when the match's `status` turns `playing`.

## Facts checked in the code

Checked on 2026-12-11:

- `src/router.ts` has routes `/` (home), `/play` (game, `?map=` and `?crew=`) and a catch-all back to home.
- `src/components/screens/game_screen.vue`: `newMission()` builds the mission with a random seed and wraps it in `reactive()` (only `mission.map` is `markRaw`); `tick()` runs on animation frames, caps a frame at 0.25 s, steps at `Mission.STEP_SECONDS` (1/30 s), plays every event from `takeEvents()` through `sound.play`, and calls `sound.work(current.working?.kind ?? null, …)`; `load()` stands the player in each room in turn behind `LoadingScreen` and waits for the painting (`whenPaintingDone`) and the bar; `pausable` is true only for a crew of 1; the alarm follows `mission.emergencies`, so it works from restored state too.
- `src/components/hud/mission_report.vue` emits `play-again` and `leave` and always shows Play again.
- `src/components/controls/hold_button.vue` takes `label`, `disabled`, `lit`, `bare` and `plate`; nothing shows a crewmate's hold.
- `src/components/rooms/tool_cabinet.vue` takes `inHand` (the player's tools) and `handsFull`.
- `src/components/hud/room_strip.vue` reads the local crew member only (`mission.crew`).
- `src/audio/sound_board.ts`: `work(kind, level)` keeps one job loop.
- `firebase.json` configures hosting only (no headers that limit connections); `.firebaserc` names `atomic-prototype`; `scripts/deploy.sh` runs `npm run verify` then `firebase deploy --only hosting`.
- `package.json` has no Firebase dependency.
- The Coliseum game signs in anonymously with `initializeAuth` and no popup resolver (`/home/max/Repositories/atomic/coliseum/frontend/src/match/firebase.ts`).
- `docs/specs.md` lines that crew play makes untrue: 6 ("played by one player"), 74 (Auto pings while "the player" stands in the control room), 108 (tool rack doors), 113 ("Nothing uses the name yet"), 114 (home screen), 116 (loading screen, "Play again included"), 117 (room strip), 120 (the report's Play again), 122 (sound); line numbers as of this date.
- `AGENTS.md` says "there is no backend" and "a one-player prototype", and its layout has no `src/net/` or `components/crew/`.
- Unverified: whether the database was created in locked mode (nothing works until the rules are deployed) and whether `firebase deploy --only database` reaches the europe-west1 default instance from `firebase.json` alone.

## What the user sees

1. On the home screen, the card shows the map's chart, its name, a `Crew` plate with keys 1 to 4 (1 pressed), and Start mission; beside it, Join a crew with a code field and the open crews.
2. The host presses 3: the button reads Create crew. Pressing it opens the lobby: the chart, "Kestrel trench, crew of 3", "Code HF7M" with Copy, three seats ("Sam (you)" with an amber lamp flashing, two empty), "Waiting for 2 more", and Leave.
3. A friend types HF7M and presses Join, or presses Join Sam's crew in the open crews list; they land in the same lobby. Each seat's lamp turns green as that computer finishes painting the rooms.
4. When the third player is in and every lamp is green, the status reads "Starting" for a moment, and the mission begins on every computer in the control room.
5. In the room strip, crewmates' names sit in their rooms' boxes, dashed in the destination while they walk.
6. In a room, a control a crewmate works carries their name plate; a button they hold is pushed in, lit, and doesn't respond to your press.
7. If the host closes their tab, everyone's mission ends with "The host left". If anyone else drops, their crew member stands idle; reopening the crew's address from the same browser puts them back.

## Phases

## Phase 1 — Firebase connection and rules

The game can sign in anonymously and read and write the live database through the stage 1 interface.

- [ ] **Dependency.** `npm install firebase` (12.x). Checked by `npm run build`.
- [ ] **Adapter.** `src/net/firebase_database.ts`: the configuration (apiKey `AIzaSyBbB_8eQFJx2Ah4YBKcB6roM8gqRb9Z_Lw`, authDomain `atomic-prototype.firebaseapp.com`, projectId `atomic-prototype`, storageBucket `atomic-prototype.firebasestorage.app`, messagingSenderId `1079322227234`, appId `1:1079322227234:web:3a79e55e7d553f5abed07b`, and the database URL above), anonymous sign-in through `initializeAuth` without popup resolvers, persistence by environment (lasting in the built game, session on the dev server), implementing the stage 1 `crew_database.ts` interface; loaded only by dynamic `import()`. Checked by `npm run build` and by the production bundle's main chunk not containing Firebase.
- [ ] **Rules.** `database.rules.json`: `$root/matches` readable and writable when `auth != null`, `.indexOn: ["status"]` under matches; `firebase.json` gains `"database": {"rules": "database.rules.json"}`; `scripts/deploy.sh` runs `firebase deploy --only hosting,database`; `AGENTS.md`'s Deploy rule says so.
- [ ] **Deploy the rules, with the user's go-ahead.** Ask first, then run `firebase deploy --only database`; check in the Firebase console that the rules show.
- [ ] **Verify.** `npm run lint:fix`, `npm test`, `npm run build`; the rules visible in the console.

## Phase 2 — Crewmates' sounds

Your sound board plays a crewmate's job and steps only in your room.

- [ ] **Several job loops.** `SoundBoard.work` takes the set of job kinds to play (your job plus crewmates' jobs in your room), one loop per kind, in `src/audio/sound_board.ts`. Checked in `tests/audio/sound_board.test.ts`: two kinds play two loops; a kind leaving the set stops its loop.
- [ ] **Verify.** `npx vitest run tests/audio/sound_board.test.ts`, then `npm run lint:fix`, `npm test`, `npm run build`.

## Phase 3 — Lobby screen and crew mode of the game screen

Opening `/crew/CODE` joins that crew, shows its lobby while the rooms paint, and starts the mission for everyone together.

- [ ] **Database to the screens.** A key file `src/net/crew_database_key.ts` (like `src/audio/sound_board_key.ts`) to provide the database; the app provides the Firebase one, tests the in-memory one.
- [ ] **Lobby screen.** `src/components/crew/crew_lobby.vue`, option B as decided, using the `frontend-design` skill: seat lamps (`IndicatorLamp`), name plates, the code plate with Copy, status lines held a moment before the mission shows (`docs/lessons.md`, "Hold a finished state on screen"), Leave. Checked in `tests/components/crew/crew_lobby.test.ts` (each status line, each lamp state, Copy writes the code).
- [ ] **Route.** `/crew/:code` named `crew` in `src/router.ts`, on the game screen.
- [ ] **Crew mode.** In `src/components/screens/game_screen.vue`, when the route is `crew`: join the crew (refusals send the player home with the message for the Join panel), build the mission from the match (map, seed, crew size, local crew member, authority for the host), run `load()` behind the lobby screen instead of the loading screen, mark ready when painted, start when `status` is `playing`; in `tick()`, the host applies queued inputs and publishes, a non-host restores the latest state through the follower; play events by the stage 1 rules and the room rule for crewmates; a hidden host tab steps on a timer; leaving the lobby asks nothing. `src/components/hud/mission_report.vue` hides Play again for a crew. Checked in `tests/components/screens/game_screen.test.ts` and `tests/components/hud/mission_report.test.ts` with the in-memory database: the lobby shows until every seat is ready; the mission starts on `playing`; a crewmate's input moves the host's lever; no Play again for a crew; solo tests unchanged.
- [ ] **Verify.** The targeted tests, then `npm run lint:fix`, `npm test`, `npm run build`, then `delta-review`.

## Phase 4 — Home screen

Players can create a crew and join one from the home screen.

- [ ] **Crew keys.** `src/components/screens/home_screen.vue`: the `Crew` plate and keys 1 to 4 on the card (1 by default); 1 keeps Start mission to `/play` as today (carrying `?crew=` as today); 2 to 4 shows Create crew, which creates the crew and goes to `/crew/CODE`. Using the `frontend-design` skill. Checked in `tests/components/screens/home_screen.test.ts`.
- [ ] **Join a crew panel.** `src/components/crew/join_panel.vue` and `src/components/crew/code_field.vue` (4 phosphor cells, typing normalised): Join goes to `/crew/CODE` after the code is found; the three errors; the open crews list keyed by code, each Join button named for its crew. Desktop beside the card, phones below it (64rem breakpoint, `docs/lessons.md`). Checked in `tests/components/crew/join_panel.test.ts` and `tests/components/crew/code_field.test.ts`.
- [ ] **Verify.** The targeted tests, `npm run lint:fix`, `npm test`, `npm run build`; then in Chrome on `npm run dev`: the home screen at desktop and at 360 px (in a frame truly 360 px wide, `docs/lessons.md`), console clean.

## Phase 5 — Crewmate marks

You see where your crewmates are and what they work.

- [ ] **Name plate.** `src/components/crew/crew_tag.vue`: a black plate with a stripe in the crewmate's colour, full name or initial. Checked in `tests/components/crew/crew_tag.test.ts`.
- [ ] **Room strip.** `src/components/hud/room_strip.vue`: crewmates' plates in their rooms' boxes, dashed in the destination while walking, initials under the box on phones, ignoring the pointer (`docs/lessons.md`, "Let a decoration laid over a control ignore the pointer"). Checked in `tests/components/hud/room_strip.test.ts`.
- [ ] **Held elsewhere.** `src/components/controls/hold_button.vue` gains a prop for a job a crewmate holds: lit, pushed in, can't be pressed, with their plate at its top-right; wired with `mission.holderOf` in `src/components/rooms/maintenance_room.vue`, `mining_room.vue` and `room_hazards.vue`. Checked in those components' tests.
- [ ] **Touched controls.** Name plates from `mission.touches` on the levers (`pilot_station.vue`), the wheels (`engine_room.vue`), the ping button, the Auto switch and the chart (`control_room.vue`), for 1.5 s after the touch. Checked in those rooms' tests.
- [ ] **Tool rack.** `src/components/rooms/tool_cabinet.vue` and `damage_control.vue`: a tool in a crewmate's hands leaves its door open and can't be taken. Checked in `tests/components/rooms/damage_control.test.ts`.
- [ ] **Verify.** The targeted tests (searching `tests/` for every changed text and class first, `docs/lessons.md`), `npm run lint:fix`, `npm test`, `npm run build`, `delta-review`.

## Phase 6 — Docs

The docs describe crew play.

- [ ] **Spec.** `docs/specs.md`: rewrite lines 6, 74, 108, 113, 114, 116, 117, 120 and 122 (numbers as of 2026-12-11) and add the lobby, the open crews, the join refusals, drop-outs and crewmate marks.
- [ ] **Project file.** `AGENTS.md`: the Project paragraph (a backend now: Firebase Realtime Database; crew play), the layout (`src/net/`, `src/components/crew/`, the `/crew/:code` route, `database.rules.json`), the Deploy rule.
- [ ] **Verify.** Read both files against the code; every fact checked (`docs/lessons.md`, "Check every fact a doc … states").

## Phase 7 — Playtest

Crew play works between real browsers.

- [ ] **Two tabs.** `npm run dev`; in Chrome, two tabs (each its own player): create a crew of 2 in one, join by code in the other; both lobbies fill and start together; walks, holds, levers and wheels show on the other tab; closing the host's tab ends the other's mission with "The host left"; console clean. Stop the dev server after.
- [ ] **Open crews and rejoin.** A third tab sees the open crew while it waits; a crew member who closes their tab and reopens the crew address returns to their seat.
- [ ] **Verify.** Note in the report what was and wasn't checked; a playtest with friends on the deployed build is the user's to run.

## Tests

- New: `tests/components/crew/crew_lobby.test.ts`, `tests/components/crew/join_panel.test.ts`, `tests/components/crew/code_field.test.ts`, `tests/components/crew/crew_tag.test.ts`, `tests/components/screens/home_screen.test.ts`.
- Extended: `tests/audio/sound_board.test.ts`, `tests/components/screens/game_screen.test.ts`, `tests/components/hud/mission_report.test.ts`, `tests/components/hud/room_strip.test.ts`, `tests/components/controls/hold_button.test.ts`, the room tests (`maintenance_room`, `mining_room`, `room_hazards`, `pilot_station`, `engine_room`, `control_room`, `damage_control`), `tests/app.test.ts` for the crew route.
- Every test uses the in-memory database; none reaches Firebase.
- After each phase: `npm run lint:fix`, `npm test`, `npm run build`, and `delta-review` on the phase's files.
- Manual: Chrome on the dev server, desktop and 360 px, two and three tabs (Phase 7).

## Risks

- **A hidden host tab:** browsers throttle timers in background tabs to about once a second, so the boat runs slower there. Notice in the two-tab playtest; ask hosts to keep the tab in front if it shows.
- **Locked database:** if the database was created in locked mode, nothing works until Phase 1's rules are deployed.
- **Free-tier download:** about 5 KB a state, 5 times a second, to 3 players is about 270 MB an hour against 10 GB a month, roughly 35 hours of 4-player play. Notice: the Firebase console's usage page; keep the snapshot lean.
- **Restoring 5 times a second over the whole reactive mission may cost frames.** Notice: the dev readout's frame and step times on a non-host tab.
- **A lost network (rather than a closed tab)** can take up to a minute to show a player offline.
- **Every home screen visitor gets an anonymous account** to read the open crews list.

## Done when

- [ ] A crew of 2 to 4 can be created, joined by code and from the open crews list, and starts together once all are in and ready.
- [ ] Crewmates show in the room strip and on the controls they work; a job a crewmate holds can't be pressed.
- [ ] The host leaving ends everyone's mission with "The host left"; a dropped crew member can rejoin from the same browser.
- [ ] Solo play works exactly as before, offline.
- [ ] `docs/specs.md` and `AGENTS.md` describe crew play.
- [ ] `npm test`, `npm run build` and `npm run lint` pass; the two-tab playtest passes with a clean console.

## Go/no-go points

- If restoring the state 5 times a second drops a non-host tab's frames visibly (dev readout), lower the rate or restore only what changed before Phase 5.
- If the free tier's download would run out within a playtest week at the measured snapshot size, shrink the snapshot before inviting friends.
