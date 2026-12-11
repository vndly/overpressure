**The moonshot:** turn Under Pressure from a six-room prototype into a living boat in a living ocean. The machinery is simulated for real, each station sees only part of the picture so the crew has to talk to each other, the ocean is generated but checked for fairness, AI crewmates fill empty seats, the boat keeps its scars from one mission to the next, and the same mission can be played on a real, hand-built 1960s console.

The project is already set up for this in three ways. The mission simulation is seeded and repeatable and has no ties to the UI. The host's computer already runs the mission while the others follow it. And the wear on every surface is already generated, part by part. Most of what follows builds on those three things.

**1. Run the boat on real engineering models under the same panels**

- Replace the separate gauges with connected networks: pipes for steam, seawater, hydraulic oil and compressed air, and electrical buses whose cables run through specific rooms. A fire in the engine room would then cut circuits that pass through it, without anyone scripting that.
- Track the boat's fore-and-aft balance, so cargo stowed forward tips the bow down and the planes have to fight it. Hull plates take stress, so a creak comes from a real place and a breach opens at the weakest seam.
- Add hazards that grow out of the models: seawater reaching the battery well gives off chlorine gas, a cold reactor needs a restart, and a magnetic pocket throws the compasses off.
- Keep the rule that each panel shows what's wrong with a lamp and a gauge, never words. The models get much deeper, but the console stays just as easy to read.
- Keep "no emergency is beyond repair" as a rule the tests prove, and check it automatically against the new models (see pillar 3).

**2. Make talking the main skill**

- Give each station a different slice of what's happening. The control room already sees by sonar and the mining room works blind. Extend that to every station: the pilot sees depth but no rock, the engineer sees load but not where the trouble is, and damage control sees the whole boat but can't steer.
- Add voice chat (WebRTC) played through the same synthesised sound system, filtered to sound like a 1960s telephone. Voices would come muffled through bulkheads and cut out when that room's power fails. Voice chat replaces the text chat that was postponed.
- Bring in the radio ideas from your future list: surfacing to pick up a coded signal, with the codebook kept in a different room from the receiver.
- Add passive sonar, where the sonar operator listens rather than looks: animals, a stranger's propeller, rock groaning. This suits a game built around a blind control room.

**3. Build a headless lab where bot crews play millions of missions**

- Because the simulation repeats exactly from a seed and doesn't need the UI, it can run in Node workers at thousands of times real speed.
- Use scripted bots and machine-learning bots to tune every balance value for every crew size. Each change would show its effect as a chart: win rate, cargo value and where boats were lost.
- Turn the hand-written fairness tests into checks over very large numbers of runs. Bot crews would also play every commit and report how the balance moved.
- **This is the keystone.** Pillars 4, 5 and 7 all depend on it, and it's where I'd start.

**4. Generate oceans and prove each one fair**

- Generated maps were cut because some runs would be unfair. The bot lab answers that: a map ships only if bots win it at every crew size within a chosen difficulty range, and fail it often enough to be interesting.
- Bring in the ocean ideas from your future list: currents, patrolling animals, magnetic pockets, surfacing for a position fix, and moving sideways, with a top-down sonar view.
- Sideways movement removes the reason the top-down map was cut (the boat would look stuck on one line).
- Add real ocean physics. Thermoclines bend sound, which creates sonar shadow zones where a boat can hide. Seasons change the water.
- Offer real seabed data as special maps, such as the Puerto Rico Trench or a Norwegian fjord, drawn in the same paper-chart style.

**5. AI crewmates and the boat's "black box"**

- Bot crewmates fill empty seats, so a solo player gets a crew of three and a crew short one friend still sets off. That avoids the "Start now" button you passed over: the crew is always full.
- The bots take spoken orders over the intercom ("Pilot, ahead slow, take her down to 250") and answer in their own filtered voice. They have limits: they get tired and scared, and they make mistakes when short of air.
- Every mission is saved as its seed plus the crew's inputs, so any mission can be replayed exactly.
- The end-of-mission report becomes a crash investigation built from that recording: a timeline of the sinking and where each person was. It replays what happened and gives no advice, so it doesn't bring back teaching.

**6. Let the boat remember**

- Wear builds up over a career instead of being generated fresh each mission. The buttons the crew presses most get rubbed shiny, weld seams stay where leaks were sealed, rooms that burned keep their scorch marks, and old grease-pencil marks stay faint on the chart.
- No other game has this, and the per-part wear system is the hard half of it, already built.
- Add a company: contracts, refits in drydock, upgrades (the spec already says "no upgrades yet"), and sailors with names, histories and scars.
- Boats other crews lost become wrecks in your ocean. You can salvage their cargo and recover their black box, which plays their last minutes. Crews would share a world without ever being online at the same time.

**7. Platform and networking**

- Host migration, which was cut as too much work for a prototype, so a crew carries on when its host drops out.
- Optionally, run the mission on servers instead. The simulation is plain TypeScript, so it can run at the network edge (for example on Cloudflare Durable Objects).
- Add the protection against cheating clients and the clean-up of finished crews that were postponed.
- Grow beyond four players: 6 to 8 per boat with watch rotations, then two boats in one ocean, either working together or one hunting the other while both listen on passive sonar.
- A spectator and streamer mode, where the audience acts as surface command and sends coded radio traffic.

**8. Better rendering and sound**

- Move the wear painting onto the graphics card (WebGPU). The loading screen would disappear, the wear would be sharper, and the room could be lit realistically: real red emergency light, a lamp that swings after a hit, smoke you can see through.
- Derive sounds from the models: hull creaks from real stress, leaks heard from the direction of the right bulkhead, and machinery that sounds wrong just before it fails.
- An audio-first mode that can be played without looking at the screen. It fits a game that's already about steering blind, and would make it far more accessible.

**9. Build a real console**

- An open-source hardware kit with real toggles, a crank wheel, dials driven by small motors and lamps, talking to the browser over Web Serial or WebHID. Each room could be its own box.
- Draw the sonar on a real oscilloscope: the browser's stereo audio output can drive the beam directly, so the phosphor glow is real.
- A version for venues: a submarine fitted inside a shipping container, with a crew of four in one room on real hardware.

**A possible 24-month plan**

| #   | Months | Milestone                                                                                       | What it proves                             |
| --- | ------ | ----------------------------------------------------------------------------------------------- | ------------------------------------------ |
| 1   | 1–4    | Headless bot lab, recorded replays, balance charts on every commit                              | Fairness can be measured                   |
| 2   | 3–8    | Generated maps that pass the fairness checks, currents, thermoclines, passive sonar             | The ocean can be endless and still fair    |
| 3   | 5–10   | Voice through the period filter, split information, host migration                              | Talking becomes the core skill             |
| 4   | 8–14   | Engineering models under the existing panels, the boat's fore-and-aft balance, emergent hazards | A deeper boat that's still as easy to read |
| 5   | 10–16  | AI crewmates that take voice orders, the black-box investigation report                         | Solo play becomes crew play                |
| 6   | 14–20  | Career, refits, wear that builds up, wrecks from other crews                                    | A reason to come back                      |
| 7   | 16–22  | GPU-painted, realistically lit rooms; sound from the models; audio-first mode                   | Top-quality look and sound                 |
| 8   | 18–24  | Larger crews, two-boat play, the hardware kit, the container version                            | The game moves beyond the browser          |

**Cut ideas this would reopen, and what's changed for each**

| #   | Cut idea                                                                 | Why it was cut                     | What's changed                                                                                             |
| --- | ------------------------------------------------------------------------ | ---------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| 1   | A new generated map each run                                             | Hard to keep fair                  | Bots prove each map fair before it ships                                                                   |
| 2   | A top-down map                                                           | The boat only moves along one line | Sideways movement (from your future list)                                                                  |
| 3   | Water spilling into neighbouring rooms, and smoke drifting between rooms | Harder to read and balance         | Watertight hatches turn containment into a crew decision, and bots do the balancing                        |
| 4   | Another player taking over as host                                       | Too much work for a prototype      | It's no longer a prototype                                                                                 |
| 5   | Teaching                                                                 | "For the moment"                   | A finished game needs some onboarding. One in-world option: a veteran AI chief who talks over the intercom |

**What has to stay:** one room per screen, no words on the panels, lamps instead of text, the 1960s look, and the rule that no emergency is beyond repair. The moonshot fails if the simulation gets deeper but the console gets harder to read.

If you fund only one piece, fund the bot lab (pillar 3). Generated maps, deeper models, AI crewmates, the black box and safe balance changes all depend on it, and the repeatable simulation makes it unusually cheap to build here.
