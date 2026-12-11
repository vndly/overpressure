# Crew play: decisions, measurements and risks

What crew play was built on and why, as decided while building it (2026-12-11). How it plays is in `docs/specs.md`; where its code lives is in `AGENTS.md`.

## Decisions

- **Firebase Realtime Database, not Firestore**, project `atomic-prototype`, the default instance in europe-west1. Lower latency, billed by data rather than per write, and it removes a closed tab's seat on its own (disconnect writes).
- **The host's computer decides every disagreement.** Every computer runs the mission so a player's own actions show at once; only the host decides what chance brings and how the mission ends, and publishes its whole state 5 times a second. The others send their actions and follow that state. No host migration: the host leaving ends the mission for the rest of the crew.
- **Anonymous sign-in, kept in the browser's lasting storage in the built game**, so a reload rejoins the same seat; **per tab on the dev server**, so each tab is its own player for testing on one machine (which also means closing a dev tab can't be rejoined, only a reload).
- **Trusted clients:** the rules let any signed-in user read and write a root's `matches`, indexed by `status`. Cheating protection was left out on purpose. The rules file replaces the whole database's rules on every deploy.
- **A `dev` root on the dev server and a `prod` root in the built game**, both on the live database, so dev crews never show in the real open crews list and a friend's dev server can share the `dev` root.
- **The Firebase SDK loads only by dynamic `import()`:** the home screen's Join panel (which signs every visitor in to list the open crews) and a crew's address load it; the main bundle, a solo mission opened at its address and the tests never do. The tests use the in-memory database behind the same interface.
- **A hidden host tab steps the boat on a timer** (every 250 ms, at most 1 s at once), as browsers stop animation frames in background tabs; every hidden crew tab drops the crew's events on the same timer, so none pile up to play at once.

## Measured (2026-12-11)

- A non-host tab following the host ran at 60 fps with 0.33 ms mission steps.
- The host's published state is 1.6–2.1 KB (crews of 2 to 4): about 110 MB of download an hour for 4 players, roughly 90 hours of play a month on the free 10 GB. Watch the Firebase console's usage page.

## Risks

- A hidden host tab runs slower if the browser throttles its timers harder than once a second (Chrome does after a few minutes hidden); hosts should keep the tab in front.
- A lost network, rather than a closed tab, can take up to a minute to show a player offline.
- A player whose tab goes into the background while in the lobby stops painting the rooms, so the crew waits for them.
- Finished and abandoned crews stay in the database; only a lobby the host leaves is removed.
