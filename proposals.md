# Proposals

Ideas for new rooms, tasks and mechanics, checked against `docs/rejection.md` and the "Future" list in `docs/specs.md`, then revised after a second opinion from two other models. Picks are marked ⭐: each makes a job someone in another room must do or call out, which is the heart of the game.

Every entry ends with **Solo vs crew** (how it scales from one forgiving player to a demanding crew of four) and **Pairs with** (the entries it depends on or works best beside), so ideas that lean on each other are judged together.

## Room budget

The boat has six rooms today, and the room strip, the damage board and the 1–6 keys are built around six, down to phones 360 px wide. Walking bow to stern already takes about 6 seconds for a full crew. The boat likely holds **one or two more rooms** before walking speed and the phone strip need rework. Each room below says whether it could instead be a panel in an existing room.

## New rooms

### 1. Ballast control ⭐

- **Where:** between the pilot station and the engine room
- **The job:** today weight only slows the boat; here cargo and flood water also pull it down. Blowing ballast with a hand valve wheel sets the boat's resting balance, and the setting stays put between visits, so one trim covers a whole mining stop. A compressor refills the air flasks; its switch draws power and adds to the breaker load, and it is the only part with a breaker. The blow valve and the emergency-blow lever are hand controls that work through a blackout; the emergency blow keeps a reserved charge for one fast rise. Empty flasks still allow a slow hand vent, so the boat is never stuck sinking
- **Ballast and the pitch lever:** the pitch lever steers up and down while the boat moves ahead and can hold it against moderate heaviness; at a standstill (mining) only ballast holds depth
- **Its second task:** a fore and aft trim valve (see task 14)
- **Why it earns a room:** cargo becomes a depth problem as well as a speed problem, linking mining, pilot and engine
- **Design check:** a solo player must be able to finish a mining stop and repair a leak without walking back to ballast control
- **Could be a panel instead:** in the pilot station, losing the cross-room job
- **Solo vs crew:** the pull of weight is gentle solo, strong for a crew
- **Pairs with:** arm jam (task 10), trim valve (task 14), flooding

### 2. Cargo hold

- **Where:** aft of mining
- **The job:** a chiller switch draws power all the time; with it off, methane ice slowly turns to gas: cargo is lost and fire risk in the hold rises. A frost lamp on the chiller fades as the hold warms (a status readout, not a how-to). A jettison lever dumps one kind of cargo, chosen on a rotary bin selector (methane ice, manganese, cobalt, gold), under a hinged guard lifted first so nothing goes overboard by accident
- **Mining's panel:** the mining room keeps a compact load dial; the manifest, chiller and jettison move aft
- **Not the rejected second heat gauge:** the chiller is an on/off choice that costs power, not a gauge someone brings down
- **Why it earns a room:** makes the methane "insurance" cost something; jettison is a real money-vs-survival choice
- **Open question:** methane ice is already the weakest cargo (15 for 3 t against gold's 300 for 12 t) and scarce (5 deposits on Kestrel trench); the chiller weakens it further. Its payoff may need raising, or a second use (charges, room 4)
- **Could be a panel instead:** in the mining room, beside its cargo panel
- **Solo vs crew:** ice turns to gas slower solo
- **Pairs with:** methane ice, charges (room 4), ballast (room 1)

### 3. Radio room

- **Where:** bow
- **The job:** tune a dial through synthesised static until the signal locks; the bulletin prints on a ticker tape, so it works with the sound muted (the game's sounds are synthesised, with no voices). Only works shallow, with the antenna buoy reeled out. The buoy snags and tears if the pilot speeds up or dives before it is reeled in, linking radio and pilot
- **The bulletins:** one per mission, a quote that holds until docking (for example "cobalt premium this trip", rather than "cobalt up this hour", which doesn't fit a ten-minute mission), strong enough that cobalt or manganese can rival gold, and set against an obvious other route so the player weighs payoff against fuel and risk. Broadcasts can also carry wreck bearings, fuel buoy positions and hazard warnings
- **Why it earns a room:** gives a reason to change course mid-mission; pairs with the Future "surface for a GPS fix"
- **Cost of the bow:** every walk to damage control gets longer, and bow collisions hit the foremost room
- **Could be a panel instead:** in the control room, if bulletins stay its only job
- **Solo vs crew:** a wider tuning window solo
- **Pairs with:** wrecks (general idea 4), fuel buoy (general idea 9), winch bay (room 6), Future surfacing

### 4. Charge room

- **Where:** next to mining
- **The job:** make a blasting charge on a bench and set the fuse length on a dial; the arm places it. The blast opens a gap in rock or uncovers a richer seam; too short a fuse and the shock hits the boat
- **Limits:** blasts work only on hand-placed fractured-rock or sealed-seam spots, so the map's routes stay designed and only those spots need redrawing on the chart and sonar. Charges come in limited stock, or are made from methane ice (a second use for it). Carrying an armed charge from the bench to the arm uses the one-tool slot
- **Why it earns a room:** a tool that changes the route, mining-themed rather than weapons
- **Could be a panel instead:** in the mining room
- **Solo vs crew:** a wider safe fuse range solo
- **Pairs with:** cargo hold (methane ice), mining

### 5. Switchboard

- **Where:** between the engine room and maintenance
- **The job:** knife switches cut power to stations not in use, so the crew can weld and ping at once without tripping breakers (tripped breakers are still reset on their own panel). A one-shot reserve battery bank brings systems back after a blackout
- **Left out:** a ground-fault dial draining charge in flooded rooms, too close to the rejected "standing water tripping the room's breakers"
- **Why it earns a room:** breaker overload is already a core crisis; this makes it something to plan for
- **Could be a panel instead:** in the engine room, beside the battery
- **Solo vs crew:** matters more for a crew, whose breakers trip sooner
- **Pairs with:** noise (cutting stations quiets the boat), welding, sonar

### 6. Winch bay

- **Where:** aft of mining
- **The job:** a brass winch, a tension dial and a cable cutter. Drop a seabed anchor to hold the boat steady for mining (and against Future currents); reel in the radio buoy, the fuel hose and the wreck salvage cable. The tether stays set when nobody is there; leaving means spending time reeling in, or cutting it for a quick getaway and losing the anchor
- **Why it earns a room:** gathers three scattered ideas (radio buoy, fuel hose, salvage) into one station
- **Could be a panel instead:** in the mining room
- **Solo vs crew:** the tether holds longer solo
- **Pairs with:** wrecks, fuel buoy, radio room, Future currents

## New tasks in existing rooms

### 1. Engine: restart drill ⭐

- After a pipe bursts, the reactor stays down until someone restarts it by hand; this replaces the timer
- No placard: the machinery sets the order. Each switch stays locked until the step before it is done (for example, the start lever unlocks once the vent brings pressure under a mark), and a mechanical flag on each shows whether it is done
- The switches work without power, since the reactor must recharge a flat battery; the burst also starts a fire and a leak in the engine room
- **Cross-room job:** propulsion resumes with the old lever settings, so the pilot must zero the helm before the engineer brings power back; a solo player does both in turn
- **Solo vs crew:** the sequence grows with the crew, like the wire puzzle
- **Pairs with:** pilot station, steam venting

### 2. Engine: fuel strainer

- Burning methane clogs a fuel strainer. Earlier wording: "feeding slows until someone cranks it clean"; now a clogged strainer caps the reactor's top power until it is flushed, a trade-off between emergency methane and steady output
- Flushed with a plunger pushed and pulled, not a crank: the crank wheel stays on the power valve only
- **Solo vs crew:** clogs slower solo
- **Pairs with:** cargo hold, methane ice

### 3. Control: passive sonar

- A needle swings toward things that make sound: drifting acoustic mines hum, hot vents hiss, wrecks creak, the fuel buoy pings
- Direction only, and only while the boat is quiet; range and silent obstacles still need a ping. No energy per use; shares the sonar's breaker
- The needle and the noise meter sit on the sonar panel, not on the already crowded 8-gauge panel
- **Solo vs crew:** a steadier needle solo
- **Pairs with:** noise (general idea 1), thermocline layers (general idea 2)

### 4. Control: sonar range dial

- Choose a short, cheap, quiet pulse for tight rock, or the long, loud sweep that costs 5% of the battery
- **Solo vs crew:** same for every crew
- **Pairs with:** noise, passive sonar

### 5. Pilot: fouled propeller

- Weed and cable patches lie on the map and show on sonar, so the navigator can call "slow down". Hitting one at speed cuts thrust
- Earlier wording: "the pilot runs a reverse-then-forward sequence"; now a foul gauge on the pilot panel visibly winds back while the boat runs astern, so it is found by feel. A short astern burst does it, not a full lever swing (full ahead to full astern and back takes 16 s and 32% of hydraulic pressure)
- At low hydraulic pressure, clearing it needs maintenance to pump
- **Solo vs crew:** unwinds faster solo
- **Pairs with:** hydraulics, sonar

### 6. Pilot: cavitation redline

- Above a thrust mark (lower when heavy or shallow) the propeller cavitates and the boat gets loud, so silent running becomes a piloting skill
- **Solo vs crew:** a higher mark solo
- **Pairs with:** noise, ballast

### 7. Maintenance: CO2 scrubber

- No second gauge. The oxygen generator needs power, so in a blackout the air runs down; a canister fitted by hand slows that loss for a while without power
- Canisters live in a locker in damage control, three per mission. One uses the tool slot while carried and is used up when fitted, freeing the slot. Fetching one trades repair time for time to restore power
- **Solo vs crew:** a canister lasts longer solo
- **Pairs with:** blackouts, switchboard reserve bank

### 8. Maintenance: hydraulic diverter

- A brass diverter valve sends pressure to the helm (fast steering) or to the arm (faster extraction, or freeing a jam), throttling the other
- **Solo vs crew:** same for every crew
- **Pairs with:** arm jam, fouled propeller

### 9. Mining: drill speed dial

- A deposit selector picks which deposit in reach to work and starts or stops the arm. Instead of a plain hold, keep the needle between brass brackets in a band that drifts, faster on gold
- Out of the band, progress slows and the draw rises (which can trip a breaker); a deposit is never destroyed
- **Solo vs crew:** gentle drift solo
- **Pairs with:** switchboard, gold

### 10. Mining: arm jam

- Earlier wording: "if the boat drifts during extraction, the arm locks until someone cranks it free"
- The boat never drifts on its own today, so the triggers are named: the pilot moving the helm before the extraction ends, ballast sinking, or Future currents
- A jammed arm keeps drawing a stall current until freed with a clutch-release lever (not a crank)
- **Solo vs crew:** jams less easily solo
- **Pairs with:** ballast, hydraulic diverter, pilot station

### 11. Damage: shoring beam

- A fourth tool. A room under stress shows hairline cracks on its plates, and a "Crack" plate flashes red on the damage board (like every other lit lamp there) before a leak opens; shoring the room stops it opening. Creaking is heard boat-wide today, so this needs cracks tracked per room
- Shoring is quick, needs no power, works in a blackout or with the welder's breaker tripped, and also cuts the extra depth damage to the hull in that room, so it is worth the trip over carrying the welder
- A bold jackscrew drawing that reads at the room strip's small size
- Rewards whoever watches the damage board
- **Solo vs crew:** cracks open slower solo
- **Pairs with:** depth limit, hull fatigue

### 12. Damage: fire doors

- Earlier wording: "watertight doors… matters only for crews, since fire never spreads solo". Renamed, since water already stays in its own room, and corrected, since a solo fire still grows and burns oxygen
- Shut at the burning room's own bulkhead, not from damage control. A sealed fire grows slower and burns less oxygen at every crew size, and stops spreading for a crew; it still needs the extinguisher. Walking through a shut door costs extra time
- **Solo vs crew:** helps a solo player hold a fire back while fetching the extinguisher; stops spreading for a crew
- **Pairs with:** extinguisher recharge, oxygen

### 13. Damage: extinguisher recharge

- The extinguisher holds enough for 2–3 fires and is refilled at a valve on the cabinet
- **Solo vs crew:** more fires per charge solo
- **Pairs with:** fire doors

### 14. Ballast: trim valve

- Heavy cargo or a flooded room at one end tilts the boat bow or stern down; a trim valve moves water between the fore and aft tanks. It stays set between visits
- **Solo vs crew:** a gentle tilt solo
- **Pairs with:** ballast control (room 1), cargo, flooding

## General ideas

### 1. Noise ⭐

- Thrust, pings, welding, the arm, steam venting and cavitation make noise, shown on a meter on the sonar panel
- Acoustic mines, told apart from contact mines on sonar, hum and drift toward a loud boat; passive sonar hears them, so silent running still works on the current map. The Future "animals" could hunt by sound
- "Silent running" becomes an order the crew must keep
- **Solo vs crew:** mines drift slower solo
- **Pairs with:** passive sonar, sonar range dial, cavitation, thermocline layers, switchboard

### 2. Thermocline layers

- Depth bands on the chart that weaken pings passing through them and hide the boat's noise from what lies on the other side
- **Solo vs crew:** thinner layers solo
- **Pairs with:** noise, passive sonar

### 3. A second hand-made map

- Hot vents that raise steam pressure nearby and hold rich deposits, with heat scaled gently solo (a solo player can't vent steam while mining) and clear camera and alarm warnings; Kestrel trench's "Gold vents" zone could get them too
- Or an ice ceiling with no surfacing; surfacing does nothing today, so this depends on the Future surfacing idea (or blocks the radio buoy)
- Needs a mission picker on the home screen, which today starts Kestrel trench only
- **Pairs with:** Future surfacing, radio room

### 4. Wrecks to salvage

- One-off valuables needing a longer, steadier extraction, made different from gold by a tethered pull: the pilot lines up with an attachment point, the winch bay makes the boat fast, then the arm pulls
- "Steadier" is a tighter speed mark shown on the arm camera during salvage; going over it makes the progress slip back
- A heavy "Salvage" row in the manifest takes a big share of the 60 t hold, so hauling a wreck competes with cargo and jettison
- **Solo vs crew:** a looser speed mark solo
- **Pairs with:** winch bay, radio room, cargo hold

### 5. Hull fatigue

- Earlier wording: "time below the depth limit lowers the hull's maximum for the rest of the mission". Hull strength never heals today, so a lower maximum would do nothing
- Now: time below the depth limit raises the depth limit for the rest of the mission; the red mark moves up the dial and the danger band up the chart
- Variant: keep the lower maximum and pair it with a one-use repair stop on a hand-built map that restores strength only up to that ceiling
- **Solo vs crew:** fatigue builds slower solo
- **Pairs with:** shoring beam, depth limit

### 6. Emergency lighting

- Earlier wording: "a flat battery drops rooms to red lamps, making gauges harder to read". Red night lighting was passed over in the look review (`docs/rejection.md`, "Other panel colours"), and on a flat battery the gauges already read zero
- Now: dim amber bulkhead lamps that come on below the battery warning mark, while the gauges still work, or with a manual switch that trades readability for power. They keep the hand controls and the red alarm lamps readable
- **Solo vs crew:** same for every crew
- **Pairs with:** switchboard, CO2 scrubber

### 7. End report replay

- The end report replays the boat's track on the chart, marking where each emergency happened
- Needs the mission to record the track and a timed log of emergencies first: today the track lives only in the chart display (lost on leaving the room, and drawn only while powered) and events are thrown away each frame. The live chart keeps its gaps; the replay shows the full record
- Must fit the report card on 360 px phones
- **Pairs with:** none

### 8. Intercom

- For multiplayer: preset calls (including "silent running") triggered from the room strip rather than from a panel in every room. A call rings the target room's buzzer and flashes its marker on the strip, so it works without microphones
- **Solo vs crew:** crew only
- **Pairs with:** noise, Future multiplayer

### 9. Fuel cache buoy

- A buoy on the map that the arm has to hook. Placed off-route or among mines (the radio may give its position), so it is a detour, not free fuel
- The boat holds still while fuel pumps in slowly through the winch bay's hose, drawing power; the hose snaps if the boat moves
- A buoy in mid-water needs its own drawing on the arm camera, above the seabed
- **Solo vs crew:** pumps faster solo
- **Pairs with:** winch bay, radio room, methane ice

### 10. Emergency dynamo

- A tiring pump-handle dynamo in the engine room trickles enough power to limp the last stretch to the dock when fuel, battery and methane ice are all gone. A pump handle, not a crank: the crank wheel stays on the power valve
- **Solo vs crew:** more power per stroke solo
- **Pairs with:** switchboard

## Left out after review

- **Magnetic iron pockets** that spin the pilot's heading dial: on this side-view map the heading is only ahead or astern
- **A ground-fault dial in the switchboard:** too close to the rejected "standing water tripping the room's breakers"
- **The restart order shown on the control-room panel:** still written how-to text

## Kept clear of the rejection log

- No hints: the restart drill has no placard, the fouled propeller is found by feel, and plates show status, not how-to
- No generated maps: new maps and blastable spots are hand-placed
- No second heat gauge: the cargo chiller is a switch to decide on, and the CO2 scrubber adds no gauge
- The crank wheel stays on the power valve only: the strainer, arm jam and dynamo use a plunger, a clutch lever and a pump handle
- Red night lighting is named where emergency lighting brings colour back, and amber is used instead
- Emergencies stay where they happen: fire doors are shut at the burning room
