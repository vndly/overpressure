# Crew play: the network core

Tick a box when the step is implemented and verified.
Stage 1 of 2, before stage-2-crew-play-in-the-browser.md

## Goal and scope

When this stage is done, the game has everything a crew mission needs to keep 2 to 4 computers in step, all of it tested against an in-memory stand-in for the database and none of it shown on screen yet:

- crew events tagged with the crew member they belong to;
- a follower that lets a non-host computer take in the host's state without losing its own walk or its unconfirmed actions;
- an outbox that sends a player's actions, at once for presses and about 10 times a second for levers and wheels;
- a database interface with an in-memory version for tests;
- crew codes;
- the lobby (create, join by code, open crews, seats, ready flags, the start rule, rejoining, the host leaving);
- the mission link (the host applies inputs and publishes its state 5 times a second; a non-host sends inputs and follows).

The whole plan: real-time crew play for 2 to 4 friends on different computers, through the Firebase Realtime Database, with the host's computer deciding every disagreement; stage 2 connects this core to Firebase and builds the screens.

## Out of scope

- The Firebase SDK, the database rules and anything that touches the network (stage 2).
- Every screen and component: home screen, lobby screen, crewmate marks, the game screen's crew mode, sound changes (stage 2).
- Host migration, reconnection after a lost network beyond rejoining with the same browser, cheating protection: not planned.
- The suspicion, noted in review, that restoring a snapshot listing fewer crew members than the local player's index makes the local player's reads throw: not reachable, as seats never shrink once a mission starts; left alone.

## Decisions

- **The host's simulation wins.** Every computer runs the mission locally so a player's own actions show at once; only the host decides random events and the mission's end, and publishes its whole state about 5 times a second (every 200 ms), overwriting everyone else's. Reason: instant feel, without needing every computer's simulation to stay identical.
- **Inputs go to the host.** A non-host sends its actions as messages; presses (walk, hold, release, ping, Auto switch, breaker reset, take and return tool) at once, levers and wheels and the chart mark about 10 times a second (latest value for levers and the mark, wheel turns added up: the vent valve's by size, as it vents whichever way it turns; the power valve's only while they go the same way, as the power stops at its ends; and a wheel turn joins only the newest message waiting, so the host never confirms a turn it hasn't applied). Reason: Firestore-style per-movement writes would flood the database (merging rules: review, 2026-12-11).
- **Each message carries a sequence number and where the sender stood** (numbers start from the clock in milliseconds, so a player back in the same crew numbers above the host's old confirmations) (position and destination). The host first stands that crew member there, then applies the message. Reason: each player owns their own walk, so the host must not refuse an action because its copy of that player is still walking.
- **A follower keeps its own walk.** On each host state, a non-host keeps its local crew member's walk (position, destination, rooms in the leg, footfalls, last stride), takes everything else from the host, then re-applies the actions the host hasn't confirmed yet, each from where the player stood when taking it (a walk only lets go of the job held, as the kept walk already shows it), throwing away the events that produces; while the player pumps, it keeps its own pump clock. The host tells the arrival of a crew member it stands in the room they were still walking to. Reason: no snap-back of a lever being dragged or a walk under way; every pump stroke and arrival sounds once (review, 2026-12-11).
- **Events.** Per-crew events carry the crew member's index (`member`): footstep, arrived, taken, returned, vented, sealed, extinguished, extracted, burnt, dumped, pumped, restored, and a ping sent by hand. A non-host plays from its own simulation only events tagged with its own crew member; everything else comes from the host's event ring (the last ~2 s of events, each with a sequence number), playing only those newer than the last one played and not its own. Two exceptions, as a host state can set a job's work back after the local mission finished it, or past its end before it got there: a leak sealed, a fire put out and a deposit taken carry their leak, fire or deposit id and play once per id, from whichever side tells of it first (but those already in the first host state a new follower takes in, as after a reload); cargo let out or burnt plays from the host's events alone, a round trip late, as only the host's state keeps the hold (review, 2026-12-11). Reason: every sound plays once, on every computer.
- **Realtime Database layout**, under a root of `dev` on the dev server and `prod` in the built game, so dev matches never show in the real open-crews list: `{root}/matches/{CODE}` holds `host` (user id), `hostName`, `map`, `crewSize`, `seed`, `status` (`lobby`, `playing` or `ended`), `createdAt`, `seats/{uid}` (`name`, `member`, `ready`, `online`), `inputs/{uid}/{pushId}` and `snapshot`. Reason: one tree per match, cleaned up with it.
- **Codes:** 4 characters from `ACEFGHJKMNPQRTUVWXY34679`, ported from the Coliseum game's `codes.ts` (normalise: strip spaces, upper-case). A code is claimed by a transaction that fails if the match exists, retried a few times.
- **Seats:** the host is crew member 0; each joiner gets the lowest index no one plays, in the join transaction (the next one unless someone left). A browser that already has a seat (same anonymous user id) always gets it back.
- **Join refusals:** "No crew with that code", "That crew is full", and "That crew has already set off" (a new user id after the start).
- **Start rule:** the host sets `status` to `playing` once exactly the chosen number of seats are taken and every seat is `ready`. No early start.
- **Presence:** in the lobby, a player's disconnect removes their seat, and the host's removes the whole match. Once the mission starts, that is cancelled and a disconnect sets the seat's `online` to false instead.
- **Drop-outs:** if the host goes offline the mission ends for everyone as abandoned, a new outcome kind `{kind: 'abandoned'}`, its end played on every computer; when anyone else goes offline the host releases their held job at its next step, after the actions they already sent, and they keep their tool. Leaving is one transaction on the crew: it frees the seat only while the crew still gathers, else marks it offline, so a leave racing the start never leaves a crew short (review, 2026-12-11). Balance stays at the starting crew size.
- **Tests never touch the network**: the database sits behind an interface, and an in-memory version stands in for it in every test.
- **Go for stage 2** (2026-12-11): the follower keeps a dragged lever from snapping back and counts each wheel turn once (`tests/net/snapshot_follower.test.ts`), so the go/no-go point is passed. Reason: the result the point waited for came out as hoped.
- **Open crews list** queries matches whose `status` is `lobby` (the rules will index `status`).

## Facts checked in the code

Checked on 2026-12-11:

- The simulation core is done and tested (`tests/game/mission.test.ts`, 138 tests): `Mission` takes `crewMembers`, `localMember` and `authority` options; `Mission.apply(member, input)` applies any `CrewInput` (`src/game/crew_input.ts`) for any crew member; the old action methods act for the local member and call `mission.onLocalInput` with each input; `mission.touches` records the last hand on the thrust, ballast, power valve, vent valve, ping, Auto switch and chart mark; `holderOf(action, room)` tells who holds a job; `mission.snapshot` and `mission.restore(snapshot)` carry the whole state (`MissionSnapshot` in `src/game/mission_snapshot.ts`), copied through JSON, treating missing lists and nulls as empty; with `authority: false` the mission draws no random number and starts no fire, leak, trip, hit, mine or end.
- `MissionEvent` in `src/game/mission.ts` has no crew member field yet; the game screen plays every event from `mission.takeEvents()` through `SoundBoard.play`.
- `MissionOutcome` is `docked` or `lost`; `src/components/hud/mission_report.vue` reads it.
- Coliseum's helpers live in `/home/max/Repositories/atomic/coliseum/frontend/src/match/` (`codes.ts`, `firebase.ts`, `match_client.ts`, `open_matches.ts`); they use Firestore, so only `codes.ts` ports over as code; the rest are patterns.
- There is no `src/net/` folder and no `tests/net/` folder yet; tests mirror `src/` (`tests/<path>/<file>.test.ts`).
- Project rules (`AGENTS.md`): snake_case files, one class per file, `@` imports, no semicolons, no object shorthand, JSDoc on every class and function, no `!` assertions, no `enum`; Vitest with `describe`/`it`/`expect` imported, test names `'should ...'`.

## Phases

## Phase 1 — Crew events and the outcome for a host who left

Every per-crew event says which crew member it belongs to, and a mission can end as abandoned.

- [x] **Tag crew events.** Add an optional `member` (crew member index) to footstep, arrived, taken, returned, vented, sealed, extinguished, extracted, burnt, dumped, pumped, restored and a hand-sent ping in `src/game/mission.ts`; the Auto switch's ping stays untagged. Update every test in `tests/` that compares these events exactly (search `tests/` for each kind first). Checked by new tests in `tests/game/mission.test.ts` that each event carries the right index for crew member 1 of 2.
- [x] **Abandoned outcome.** Add `{kind: 'abandoned'}` to `MissionOutcome`; `src/components/hud/mission_report.vue` shows "The host left" for it. Checked in `tests/components/hud/mission_report.test.ts`.
- [x] **Verify.** `npx vitest run tests/game/mission.test.ts tests/components/hud/mission_report.test.ts`, then `npm run lint:fix`, `npm test`, `npm run build`.

## Phase 2 — Following the host

A non-host mission can take in host states, keeping its own walk and its unconfirmed actions, and hands out each event to play once.

- [x] **Message envelope.** `src/net/crew_message.ts`: the input message `{seq, at: {position, destination}, input: CrewInput}` and the published payload `{state: MissionSnapshot, events: {seq, event}[], acks: Record<member, seq>}` (acks keyed by crew member index, as text in the database). Type-only; checked by the tests below.
- [x] **Host side of a step.** `src/net/host_relay.ts`: applies a queued message for a crew member (stands them at `at`, then `mission.apply`), records the last sequence applied per crew member, keeps a ring of the last ~2 s of events with rising sequence numbers, and builds the payload. Checked in `tests/net/host_relay.test.ts`: a valve turn from a crew member the host still sees walking is applied once stood at `at`; acks rise; events older than 2 s leave the ring.
- [x] **Follower.** `src/net/snapshot_follower.ts`: records each local input with its sequence number; on a payload, keeps the local crew member's walk, restores the rest, drops inputs the host acked, re-applies the others except walks (discarding the events that makes), and returns the host events to play (newer than the last played, not tagged with the local crew member); from the local simulation, passes on only events tagged with the local crew member. Checked in `tests/net/snapshot_follower.test.ts`, with a host and a client mission over a fake delayed queue: a lever being dragged doesn't snap back; a hold the host refused ends on the client; no event plays twice; a walk under way isn't pulled back.
- [x] **Verify.** `npx vitest run tests/net`, then `npm run lint:fix`, `npm test`, `npm run build`.

## Phase 3 — Sending inputs

Inputs leave at the right pace and in order.

- [x] **Outbox.** `src/net/input_outbox.ts`: presses go at once, after flushing any waiting lever, wheel or chart message so order holds; levers and the chart mark send their latest value and wheels their summed turn at most every 100 ms. Checked in `tests/net/input_outbox.test.ts` with fake timers: 60 thrust values in a second send about 10 messages ending at the last value; 60 vent turns send their sum; a hold after a wheel turn goes after it.
- [x] **Verify.** `npx vitest run tests/net/input_outbox.test.ts`, then `npm run lint:fix`, `npm test`, `npm run build`.

## Phase 4 — Database interface, in-memory database and codes

Tests can run several clients against one shared in-memory database.

- [x] **Interface.** `src/net/crew_database.ts`: a path-based interface with `uid`, `get`, `set`, `update`, `remove`, `push`, `onValue`, `onChildAdded`, `query` by a child's value, `transaction`, and `onDisconnect` (`set`, `remove`, `cancel`). Type-only.
- [x] **In-memory database.** `src/net/memory_database.ts`: one shared tree, a client per user id, `disconnect(client)` that runs that client's disconnect writes, and normalisation like Firebase's (nulls, empty lists and empty records dropped; keys of pushed children sort in push order). Checked in `tests/net/memory_database.test.ts`: listeners fire on change; a transaction that finds the value changed retries; disconnect writes run once.
- [x] **Codes.** `src/net/crew_codes.ts`, ported from Coliseum's `codes.ts`: `createCrewCode`, `normaliseCrewCode`, `isCrewCode`. Checked in `tests/net/crew_codes.test.ts`.
- [x] **Verify.** `npx vitest run tests/net`, then `npm run lint:fix`, `npm test`, `npm run build`.

## Phase 5 — Lobby

Crews can be created, listed, joined, filled and started, on the in-memory database.

- [x] **Lobby.** `src/net/crew_lobby.ts` (one class): create (claims a code by transaction, a few retries; writes the match under the `dev` or `prod` root by `import.meta.env.DEV`; seats the host as crew member 0; the host's disconnect removes the match), join (transaction on the seats; the refusals above; a seat already held by this user id comes back), leave, mark ready, watch the match, watch open crews (`status` is `lobby`), and the host's start rule (exactly the chosen number of seats, all ready → `playing`). On start, each seat's disconnect write turns from removing the seat to setting `online` false. Checked in `tests/net/crew_lobby.test.ts`: two players racing for the last seat get one each way; a rejoin gets the same crew member; the host leaving the lobby removes it; a full crew all ready starts, and not before; a fourth joiner of a crew of 3 is refused; a new joiner after the start is refused with "That crew has already set off".
- [x] **Verify.** `npx vitest run tests/net/crew_lobby.test.ts`, then `npm run lint:fix`, `npm test`, `npm run build`.

## Phase 6 — Mission link

A host and its crew stay in step over the in-memory database.

- [x] **Link.** `src/net/crew_link.ts`: for the host, takes inputs as they arrive (`onChildAdded` on `inputs`), queues them for the next step in arrival order and removes them, publishes the payload every 200 ms, releases the held job of a crew member whose seat goes offline, sets `status` to `ended` on the outcome; for a non-host, sends inputs through the outbox to `inputs/{uid}`, hands the latest payload to the follower, and ends its mission as abandoned when the host's seat goes offline. Checked in `tests/net/crew_link.test.ts`, host and two crew over one in-memory database: a crew member's thrust reaches the host and comes back in the state; a dropped crew member's job is released and their tool kept; the host dropping ends every crew mission as abandoned; the host's end reaches everyone.
- [x] **Verify.** `npx vitest run tests/net`, then `npm run lint:fix`, `npm test`, `npm run build`, then run the `delta-review` skill on the stage's files.

## Tests

- New: `tests/net/host_relay.test.ts`, `tests/net/snapshot_follower.test.ts`, `tests/net/input_outbox.test.ts`, `tests/net/memory_database.test.ts`, `tests/net/crew_codes.test.ts`, `tests/net/crew_lobby.test.ts`, `tests/net/crew_link.test.ts`.
- Extended: `tests/game/mission.test.ts` (event tags), `tests/components/hud/mission_report.test.ts` (abandoned).
- Each phase: the targeted file first, then `npm run lint:fix`, `npm test` and `npm run build` (the project's rule after code changes), then `delta-review`.
- Every new test is run once against the source broken on purpose, to show it fails without the behaviour it is named for (`docs/lessons.md`).

## Risks

- **The in-memory database may not behave like Firebase** (ordering, dropped empty values, when listeners fire). Notice early: stage 2's two-tab check; keep the in-memory rules to what Firebase documents.
- **Firebase delivers only the latest value** of the snapshot node, so payloads can be skipped; the event ring covers about 2 s, so a client more than 2 s behind loses sounds, never state.
- **Re-applying unconfirmed inputs can double an effect** (a wheel turn applied twice). Notice early: the follower test that turns a wheel while states arrive; acks must arrive with the state that includes the input.
- **Lag:** a crewmate's actions show 200 to 500 ms late, and a gauge two players work at once can snap back. Accepted for playtests.

## Done when

- [x] Crew events carry their crew member's index, and the report shows "The host left" for an abandoned mission.
- [x] A host and two crew run together over the in-memory database in `tests/net/crew_link.test.ts`, with inputs, states, drop-outs and the end all handled.
- [x] Lobby tests cover create, join, the three refusals, rejoin, the host leaving and the start rule.
- [x] `npm test`, `npm run build` and `npm run lint` pass.
- [x] Solo play is unchanged: every test that existed before this stage still passes.

## Go/no-go points

- If the follower can't keep a dragged lever from snapping back without re-applying inputs in a way that doubles them, stop before stage 2 and decide between sending fewer snapshots and showing only the host's state for shared controls.
