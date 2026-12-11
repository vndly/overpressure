## Todo

- apocalypse review
- nickel and coal?
- create new maps
- how to make the rooms more balanced so there is the same amount of work to do in each of them
- translate the game to spanish and french
- propose new map hazards (falling rocks, vents, animals, etc)

---

## Purchasing improvements

If a mission is completed, the cargo can be sold.

- Increase size of cargo
- Improve hull to allow to go deeper
- Improve fuel tanks (to go longer)
- Improve batteries (max energy capacity)
- Improve sonar (uses less energy, higher range)
- Improve engine
- Improve oxygen pump
- Improve hydraulic pump
- Improve battery
- Improve tools (extinguisher, pump, welder)
- Increase fuel capacity
- Faster travel between rooms
- Use less energy in some systems
- Automation (a small pump in every room that slowly drains its water on its own, auto-oxygen)
- Better cooling
- Faster mining
- Buy an automatic crew member
- Repair the boath from the previous mission

---

Moonshot
**Build a headless lab where bot crews play millions of missions**

- Because the simulation repeats exactly from a seed and doesn't need the UI, it can run in Node workers at thousands of times real speed.
- Use scripted bots and machine-learning bots to tune every balance value for every crew size. Each change would show its effect as a chart: win rate, cargo value and where boats were lost.
- Turn the hand-written fairness tests into checks over very large numbers of runs. Bot crews would also play every commit and report how the balance moved.

**Generate oceans and prove each one fair**

- Generated maps were cut because some runs would be unfair. The bot lab answers that: a map ships only if bots win it at every crew size within a chosen difficulty range, and fail it often enough to be interesting.
- Bring in the ocean ideas from your future list: currents, patrolling animals, magnetic pockets, surfacing for a position fix, and moving sideways, with a top-down sonar view.
- Sideways movement removes the reason the top-down map was cut (the boat would look stuck on one line).
- Add real ocean physics. Thermoclines bend sound, which creates sonar shadow zones where a boat can hide. Seasons change the water.
- Offer real seabed data as special maps, such as the Puerto Rico Trench or a Norwegian fjord, drawn in the same paper-chart style.

**Better rendering and sound**

- Move the wear painting onto the graphics card (WebGPU). The loading screen would disappear, the wear would be sharper, and the room could be lit realistically: real red emergency light, a lamp that swings after a hit, smoke you can see through.
- Derive sounds from the models: hull creaks from real stress, leaks heard from the direction of the right bulkhead, and machinery that sounds wrong just before it fails.

---

## From other games

- **Passive hydrophone & acoustic stealth** (_Objects in Space_, _Cold Waters_, _UBOAT_, _Hushwater_, _Contact_) — Listen passively for mine chains, vents, or hazards without pinging; high thrust, pings, or welding create noise that can trigger acoustic mines or shake loose cave rock.
- **Thermocline layers that block sonar** (_Cold Waters_, _Silent Hunter_, _Dangerous Waters_) — Water temperature layers that bounce sonar pings back, hiding terrain, mines, and deposits underneath until the boat dives across the layer.
- **Active power-bus routing & limited generator slots** (_DEEP TRAWL_, _Benthos_, _Submersa_, _FTL_, _Star Trucker_) — Switch stations on/off or move a limited number of power plugs on a board so the crew can cut non-essential rooms to save battery, or overdrive one system at the cost of extra heat or wear.
- **Swappable fuses, spare parts & cannibalising stations** (_Tin Can_, _Sortie_, _FREILOW_, _Star Trucker_, _Ostranauts_) — Blown fuses, worn scrubbers, or damaged relays are replaced from a finite locker of spares—or pulled out of a lower-priority station to keep life support or the helm alive.
- **Emergency ballast blow with limited air bottles** (_Cold Waters_, _UBOAT_, _IronWolf VR_, _Nuclear Sub_) — A guarded one-shot compressed-air dump that shoots the boat upward even during a blackout or hydraulic failure, trading a scarce charge (and ceiling-crash risk) for escaping crush depth.
- **Fore/aft trim and boat pitch** (_UBOAT_, _Wolfpack_, _Silent Hunter_, _Submersa_) — Separate bow and stern ballast (plus flooding in bow vs. stern rooms) tilts the boat nose-up or nose-down, affecting how it enters tunnels and aligns to mine until trimmed level.
- **Watertight bulkhead doors** (_Barotrauma_, _FTL_, _UBOAT_, _Ballast_) — Heavy doors between rooms that can be dogged shut to block smoke, stop fires spreading, or starve a fire of oxygen at the cost of locking out that room's controls.
- **Engine-order telegraph & room call buzzers** (_Wolfpack_, _HighFleet_, _Sync or Sink_, _Captain Sonar_) — Analog order dials (e.g., Ahead Slow / Stop / Full) and buzzers linking rooms so the navigator or pilot can signal orders to engineering without needing chat.
- **Safety flip covers, interlocks & multi-step sequences** (_PVKK_, _Nauticrawl_, _HighFleet_, _Interkosmos_, _Nucleares_) — Hinged red safety flaps over risky controls (emergency blow, reactor scram, cargo jettison) and arm-then-trigger sequences so critical actions feel physical and cannot be hit by accident.
- **Hands-on mining arm controls** (_Deep Water_, _Deep Salvage_, _Sub-Optimal_, _Drillmarine_, _Crabbin' Crew_) — Replace the single extract button with manual boom angle/extension dials or drill torque and jam gauges, turning blind mining guided by sonar callouts into a skill.
- **Volatile and hazardous cargo** (_Barotrauma_, _Star Trucker_, _Pressure Express_, _Void Cargo: Equilibrium_) — Deep deposits or salvage with active hazards in the hold (shock-sensitive on impacts, heat-producing, or oxygen-draining), turning cargo dumping into an urgent tactical decision.
- **Tethered scouting or retrieval ROV** (_Project SEVER_, _subROV_, _Scavenger SV-4_, _Duskers_) — A small tethered probe flown on a small monitor into shafts too narrow for the sub to scout mines or fetch small salvage, with a cable that can snag or snap if the boat drifts.
- **More seabed hazards (thermal vents, silt clouds, brine pools, rockfalls)** (_Barotrauma_, _Subnautica_, _Hadal_, _In Other Waters_) — Hot vents that shove the boat up and spike steam, kicked-up silt that temporarily blinds sonar, dense brine layers that abruptly shift buoyancy, and unstable cave roofs shaken down by blasts or heavy pings.
- **Drifting or sticky gauges & mechanical quirks** (_Pacific Drive_, _Deep Sixed_, _Tin Can_) — Impacts or deep pressure introduce subtle hardware faults (a stuck needle, drifting depth reading, or misbehaving relay) that the crew catches by cross-checking rooms and fixes by calibrating or tapping the unit.
- **CO2 scrubbing alongside oxygen** (_Tin Can_, _Stationeers_, _Submersa_, _Ostranauts_, _Life Support_) — Track carbon dioxide buildup separately from oxygen supply, requiring periodic scrubbing or filter swaps before stale air impairs the crew.
- **Consumable tool charges** (_HighFleet_, _Barotrauma_, _We Need to Go Deeper_, _Void Crew_) — Finite extinguisher pressure or welding rods that must be topped up or swapped at damage control after heavy emergencies.
- **Mine-clearing or decoy charges** (_Barotrauma_, _Abyss Crew_, _Cold Waters_, _Full Metal Coffin_) — Scarce decoys or small charges launched to detonate a blocking mine from a safe distance, trading limited stock (and noise) to open a shortcut.
- **Manual docking procedure** (_Ostranauts_, _Star Trucker_, _ΔV: Rings of Saturn_, _Reentry_, _Rogue System_) — Finish a mission by matching speed and depth inside the dock bay and throwing docking clamps or equalising pressure rather than ending on contact.
- **Non-mining objectives & side salvage** (_Hadal_, _Barotrauma_, _Darkwater_, _Sortie_, _Wreck Runners_, _Blacktide Salvage_) — Optional wrecks, black-box recoveries, freight deliveries, or stranded escape pods along the route that pay bonuses or add unique weight and power demands.
- **Underwater beacon & frequency tuning** (_HighFleet_, _Voices of the Void_, _Signal Simulator_, _Morse Operator_) — Turning an analog frequency knob against an oscilloscope waveform to triangulate hidden wrecks or rare deposits that do not show up cleanly on standard sonar.
- **Crew injuries & first-aid station** (_Barotrauma_, _UBOAT_, _Space Station 13_, _Bomber Crew_) — Fires, burst pipes, or mine blasts can burn or stun anyone standing in that room, slowing them until patched up at a medkit and raising the stakes of staying in a burning room to finish a job.
- **External EVA airlock tasks** (_Barotrauma_, _What'Sub_, _Star Trucker_, _Murky Divers_, _Ostranauts_) — Sending a crewmate outside through an airlock to clear a fouled screw, cut into a wreck, or patch an external fitting while the crew watches their tether and air from inside.
- **Asymmetric fault-code troubleshooting** (_Keep Talking and Nobody Explodes_, _Tin Can_, _Deep Sixed_, _PVKK_) — Complex failures flash a lamp code whose reset sequence lives on a physical schematic card in another room, rewarding clear spoken teamwork.
- **Optional locked-station crew mode** (_Captain Sonar_, _Deep Water_, _Sync or Sink_, _Artemis_, _EmptyEpsilon_) — A crew mode where each player stays bound to assigned stations rather than walking everywhere, making verbal handoffs mandatory.
- **Escalating run pressure** (_FTL_, _Pacific Drive_, _Space Alert_, _Lethal Company_, _Murky Divers_) — Seismic tremors gradually collapsing tunnels behind you or a closing dock window, forcing a push-your-luck call on when to stop mining and head for the exit.
- **Between-mission upgrades, pre-dive loadouts & persistent hull repair** (_What'Sub_, _Barotrauma_, _Pacific Drive_, _Star Trucker_, _We Need to Go Deeper_, _ΔV: Rings of Saturn_) — Spend earnings across runs on deeper crush ratings, bigger holds, quieter drives, lasting hull repairs, and chosen spares or air bottles (each adding weight).
- **Rival submarine cat-and-mouse** (_Captain Sonar_, _SubMachina_, _BATHYSPHERE_, _Contact_) — A second sub (AI or another crew) sharing the trench, competing for deposits or hunting each other by listening for pings and hiding in caves.
- **Post-mission black-box chart replay** (_Captain Sonar_, _HighFleet_, _Submarine Sonar_) — On the mission report, overlay the boat's real path, hits, and extractions on the paper chart alongside where the player moved their grease-pencil mark, turning blind-navigation mistakes into a debrief without spoiling navigation during play.
