# Under Pressure

- A crew takes a submarine from its start to the dock, mining the seabed on the way, and sells the cargo there. This spec calls the submarine the boat, as the game does.
- Its rooms are 1960s analog consoles: painted steel panels, cream dials, brass wheels, bakelite knobs and phosphor screens.
- Everything aboard is worn by damp and use. The panels and walls are in rubbed, chipped and rust-streaked wrinkle paint, lightly worn as set in the wear lab: the wrinkle shallow, the panels a little cleaner, the walls' rust and streaks half what they first were. Every other part wears as its material would: paint as the panels do, bakelite rubbed shiny, cream faces and cards gone yellow and spotted, black plates chipped to their white core, glass smudged (the screens' glass faintly), all of it grimy. Moving parts carry their wear as they turn or slide, and the needles, wires and lamp light stay clean.
- The prototype is played by one player, who carries every task alone.

# Mission

- The goal is to reach the dock with a hold worth as much as possible. Reaching the dock sells the cargo: the mission's result is the money it brings, with no minimum (no upgrades yet).
- A mission is played on one of three hand-drawn maps, chosen on the home screen, each seen from the side: the boat moves ahead and astern, up and down. On every map the boat starts at the near end, 212 m down and about 40 m above the seabed, so the first ping shows rock; the dock lies at the far end, 200 to 300 m down, five deposits each of methane, lithium and gold lie with four of platinum and two of uranium, the richer the resource the deeper its zone (the gold just above the depth limit, the platinum and the uranium below it), and some rock is missing from the chart.
  - Kestrel trench: open water near the surface is the safe way across, guarded by a few mines, so every route ends with a dive off that safe way. Nothing hangs over the water: the rock is all seabed.
  - Petrel grotto: the surface still crosses it, over a hollow massif guarded by mines, but the riches lie in the massif's caves: lithium in a gallery whose roof hides hanging rock, gold in a chamber down a shaft, platinum and uranium in a pit below the depth limit down another, joined to a deep basin by a long, low tunnel. The dock lies in a sea cave under the east cliff.
  - Harrier warren: two reefs reach the surface, so there is no safe way across: every crossing goes through the tunnels under them, one with a mine at its mouth and a boulder the chart lacks, and the east reef's only tunnel left a single cell high where its roof sags off the chart.
- Five resources lie on the seabed, cheapest first: methane, lithium, gold, platinum and uranium. The dearer the resource, the heavier it is and the longer the arm takes to extract it. Each deposit is one unit, gone once taken.
- The hold is limited by weight: a deposit that doesn't fit can't be extracted.
- The fuel is limited for the whole mission. Only methane, the cheapest resource, can be turned into fuel. Carrying it is insurance that costs weight to trim and hold space that could carry something worth more.
- The boat is lost when the oxygen reaches 0, the hull reaches 0, the boat floods (the water in all rooms together reaches full), or the fuel and the battery are both empty with no methane left to burn.

# Rules

## Movement and weight

- Everything aboard has weight: the boat itself, the water in its ballast tanks, its fuel, its cargo and any flood water. Burning fuel makes it lighter. With full fuel and an empty hold, the starting ballast leaves it neutral.
- Heavier than the water it displaces, the boat sinks and is slow to get going; lighter, it rises and moves more easily, up to a quarter faster ahead. Its weight never drives it up or down faster than 2.5 m/s. Every change of weight moves it up or down until the ballast makes up for it.
- Movement has inertia. The boat can't rise above a set depth near the surface.

## Power and breakers

- The reactor makes energy at a rate set by its power valve and burns fuel in proportion. With no fuel it stops. Methane from the hold is turned into fuel by feeding it into the reactor by hand from the mining room, a few seconds' hold per unit. It can't be fed while the fuel tanks are full, as they are when a mission starts, and fuel beyond full is lost.
- High power builds steam pressure faster than it bleeds off on its own (heat and steam are one gauge). Pressure is released by hand with the vent valve. If nobody vents it, a pipe bursts: the reactor shuts down for a while, and a fire starts and a leak opens in the engine room.
- The battery stores the energy up to its capacity; overfilling it wastes the extra. When it runs flat, every system that uses energy stops, every panel and the alarms included, until it recharges a little. The klaxon still sounds. Jobs done by hand go on.
- Some systems use energy all the time: the panel, the alarms, the indicators, the damage board, the engine room's gauges and the mining room's fuel gauge. Others use it only while used: the thrust (more the harder it drives), blowing the ballast tanks, a ping (a short burst), the arm, the welder, the oxygen generator and the hydraulic pump. Flooding the tanks, venting, burning methane, dumping cargo, the extinguisher, the pump and the tool rack use none.
- Every system that uses energy has a breaker. A breaker trips when too much is drawn at the same moment, which only a ping can bring about: a ping on top of other heavy draws (thrust, blowing the ballast tanks, welding a leak in the control room) trips one, and the bigger the crew, the less it takes. At every crew size, a ping while strong thrust runs and the tanks are being blown trips one; for a crew of 3 or 4, so does a ping at strong thrust alone, or while welding. The breaker that trips belongs to one of the systems drawing at that moment. Collisions and mines trip breakers in the room that got hit.
- A tripped breaker is reset by matching its wires on its system's panel, in that room. The puzzle has four wires more than the crew size.
- The room's light follows the power. While the battery is below its warning mark but not flat, the room strip and the room view are lit red, as if only by the emergency lamps, with darker edges; every gauge, lamp and screen still works, in shades of red. A blackout puts the red out, and the strip and the room view go darker still. Each time the draw rises close to the breaker limit, the lights dip for a moment over the strip and the room: a ping at strong thrust does it at every crew size, and for a full crew any ping does. The dialogs stay out of the light, and with reduced motion the lights don't dip.

## Oxygen and hydraulics

- The oxygen runs out as the crew breathes, a full crew's three times as fast as one player's, and faster while fires burn (a full crew's fires twice as fast). Holding the oxygen generator's button refills it, using more energy the emptier the supply.
- Below the oxygen gauge's red mark the crew feels the lack of air, more the lower it goes, at its worst at 0%. Every walk, the walk to maintenance included, and welding, the extinguisher and the pump slow down, to 60% of their speed at 0%; the pump slows least for a bigger crew (to 93% for a full crew), so one pump still gains on the largest breach. Fires, starved of air, grow more slowly (to 40% at 0%), though they spread as often. Every sound is muffled, losing its high notes, while a heartbeat, unmuffled, grows louder and faster. The room view under the room strip blurs and darkens at its edges, still readable, and both swell a little on each heartbeat; the room strip stays sharp, and with reduced motion they don't swell. The oxygen generator, the hydraulic pump, the arm, burning methane and dumping cargo keep their full speed, so the air can always be won back: from the red mark, even the farthest walk to the generator, at its slowest and with a fully grown fire burning, arrives before the air runs out.
- Hydraulic pressure lets the helm's levers move the thrust and the ballast tanks. Moving them uses pressure, and the system also leaks on its own, a full crew's five times as fast as one player's. In the gauge's red zone the thrust and the tanks move slowly; at 0 they stop. Holding the hydraulic pump's button refills it.

## Hull damage

- The hull is damaged by collisions, mines and going below the depth limit. Lost hull strength never comes back.
- Collisions: a soft bump does no harm and the boat bounces off. A harder hit costs hull in proportion to its speed, trips breakers (more the harder it is) and may open a leak (more likely the harder it is) and start a fire, all in the room along the hull that struck.
- Mines: a mine goes off once, when the boat comes close. It costs hull, opens a leak (two for a crew of 3 or 4), starts a fire and trips breakers in the nearest room, and shoves the boat away.
- Depth: below the depth limit the hull loses strength every second, faster the deeper the boat goes. Each second below it also has a chance to open a leak in a random room. Near the limit the hull creaks, and below it creaks more often, each creak shuddering the screen: faintly just below the limit, harder the deeper, as hard as a hit 100 m below it.

## Emergencies

- Fires, leaks and tripped breakers are dealt with where they happen: a fire in the engine room is put out in the engine room. Each room shows a plate for each of its fires, leaks and its water while they last, with a flashing red lamp, a gauge and its job's button (Spray, Weld, Pump); a job that can't be done leaves its button dead, with no words, and the room strip shows the tool in hand.
- Fires: collisions from a set speed up, mines and burst pipes start them. A fire grows over time, and a room holds one fire: another cause makes it bigger. It burns extra oxygen, more the bigger it is. Fully grown, it can spread to a neighbouring room: never for one player, more often the bigger the crew. It is put out by holding the extinguisher in its room. Its plate shows its size on a red gauge that shrinks as it is put out. A burning room fills with smoke that follows the fire's size, thickening over 3 s and clearing over 6 s once it is out, whether or not anyone is there: soft billows lit from above roll under the ceiling and hang lower the bigger the fire, down to the floor for a fully grown fire, where they hide 90% of the room, plates included, so its labels are barely readable. The room strip stays clear, clicks pass through the smoke, there is none on the way between rooms, it stops drifting with reduced motion, and the low-oxygen blur and the room's light fall over it. The same for every crew.
- Leaks: every leak is a breach of some size, and leaks never merge: each breach is its own leak, with its own plate, welded one at a time. The harder the hit, the larger the breach, the largest from a set impact speed up; a mine always opens the largest, a burst steam pipe a half-size one, and a seam opened by depth is larger the farther below the limit. The smallest is a fifth of the largest. A larger breach lets water in faster and takes longer to weld. The leak's plate shows its size on a red gauge that shrinks as it is welded, and it lets less water in as it shrinks.
- Welding: a leak is sealed by holding the welder in its room. Welding uses energy, so a tripped welder breaker or a flat battery stops it, but water never does: it is only slower the deeper the room's water (less so with one player).
- Flooding: each leak lets water into its own room. The water stays in that room (it doesn't spread to the rooms beside it) and stays after the leak is welded, until it is pumped out there by holding the pump. Flood water counts as weight, so a leak makes the boat sink and slows it until the ballast makes up for it or the water is pumped out. The flooding alarm follows the water in all rooms together. Each room's water plate shows its water on a depth gauge read on that same scale, so one room alone can flood the boat.

# Crew

- From bow to stern: control room, pilot station, engine room, maintenance, mining room, damage control. A mission starts in the control room.
- Walking takes time for each room crossed, a little more with the welder or the extinguisher in hand, and more again short of air. Nothing can be done on the way, a walk can be turned round, and walking lets go of the job being held. A held job also stops once it's done (a leak sealed, a fire out, a deposit in the hold, a gauge full, a room pumped dry with no leak left in it), when the game pauses and when "Leave the mission?" opens.
- Most jobs are done by holding a button where the job is.
- Every player carries one tool at a time, whatever the size of the crew. Tools are taken and put back only at the tool rack in damage control, so changing tools means a walk back.

# Rooms

Each panel's name is engraved on a black plate larger than the controls' plates; a powered system's panel has its breaker lamp set into that plate, left of the name. A tripped breaker's wires lie over its panel's dead controls, or under the controls that still work by hand without power (the helm's levers, the engine room's valves, the mining room's burn and dump buttons, the tool rack). A panel without power dims and its lamps go out; it says nothing in words, as its breaker lamp shows why. The paper chart needs no power. A tripped breaker's access plate carries the breaker's name. No words show up and go away on a panel: whatever is wrong shows on a lamp with a fixed name plate.

## Control room

The control room has no view outside but its sonar: the navigator pings to learn what lies around the boat, then works out where the boat is on the paper chart. The sonar sits beside the alarms, the panel's gauges across the room and the chart across its foot; on narrow screens the chart comes right after the sonar.

- Sonar: a big round scope centred on the boat. A ping's ring sweeps out and lights the seabed within 100 m, rock missing from the chart included: grain along the rock's face, speckled returns in another pattern each ping, over a faint fill, so the rock's outline matches the chart's. Mines echo as rings with spikes, deposits as triangles standing on the seabed with their resource's name above, and the dock, once within 100 m, as its dashed outline named Dock. The picture fades after 5 s, and the next ping is ready 5 s after the last. A dashed circle shows the arm's reach round the boat. The scope's rings mark distance only, never depth: the depth is read at the pilot station. The ping button carries no word: the ring of 12 lamps round it glows green while a ping is ready, goes dark after a ping and relights one by one through the wait. Under it, the Auto switch, a bat-handle toggle: thrown up, the sonar pings again the moment it can, as long as the player stands in the control room; its green lamp, just left of its name plate, is lit while the switch is up and the sonar has power. A mission starts with it down. A ping needs enough charge in the battery: without it the button is dead, with no lamp to say why. Pings from the Auto switch trip breakers under a heavy draw just as pressed ones do.
- Chart: a 1960s printed hydrographic chart of the trench seen from the side, on paper that needs no power: charted rock printed buff with brown contour lines, shallow water tinted blue fading to white with depth, the resource zones and the depth limit in magenta, the start and the dock, a neat line with a scale of bars every 100 m and the depths in the margin, the sheet folded, yellowed and ringed by a mug. It shows no mines, no deposits, no rock missing from the chart and no boat. The player keeps one grease-pencil mark on it, where they think the boat is: it starts at the start and is moved by dragging or tapping on the chart, or with the arrow keys; it stays where it was put while the player is away. On narrow screens the chart keeps a readable width and pans sideways.
- Indicators: gauges for the battery, fuel, steam pressure, oxygen, hull, flooding, hydraulics and cargo; the alarm lamps beside it say what is wrong.
- Alarms: a panel of its own, on its own breaker, beside the panel. Each alarm has a lamp: green when all is well, amber for a warning (steam, oxygen, flooding, hydraulics and fuel in their warning zones, the boat near the depth limit, the battery low), flashing red when something is broken (fire, leak, tripped breaker, reactor shut down, below the depth limit). The hull and the cargo have no lamp.

## Pilot station

- Helm: two levers. Thrust drives the boat ahead or astern. Ballast sets how full the ballast tanks are: flooding them makes the boat heavier so it sinks, blowing them makes it lighter so it rises, straight up or down without going ahead. The levers stay where they are set, so the boat keeps its course and its ballast while the pilot is elsewhere; a pointer shows where the thrust and the tanks have got to. Without power the tanks can be flooded but not blown, and the thrust lever moves but drives nothing. A Hydraulics lamp under the levers lights amber while low hydraulic pressure slows them and flashes red while none leaves them stuck; it is out without the helm's power.
- Indicators: speed, buoyancy (how much heavier or lighter the boat is than the water it displaces, in tonnes) and depth. The depth dial is red past the depth limit, and the lamp beside it is steady near the limit and flashes below it.

## Engine room

- Reactor: the power valve is a crank wheel, turned by dragging in circles, clockwise for more power. A dial shows the power, and two lamps right of it, one over the other, the reactor's state: Running, green, and Shut down, flashing red; both are dark while it is stopped, and while the reactor gauges have no power.
- Steam: the pressure gauge and the vent valve, a handwheel.
- Fuel: the fuel gauge.
- Battery: the charge, and the load with its red zone where breakers trip.
- The gauges of each of the four panels have their own breaker.

## Maintenance

- Oxygen generator: the oxygen gauge and the button that makes oxygen.
- Hydraulic pump: the hydraulic pressure gauge and the button that pumps it up.

## Mining room

The mining room is blind: the arm works by feel, and the sonar in the control room is the only way to see what lies within its reach. The arm and the fuel panels sit side by side, with the cargo hold across the room under them.

- Robotic arm: it works only while the boat is steady, which its Steady lamp shows (sinking or rising counts as moving). Its target is the nearest deposit within reach; the one being extracted stays the target while it is in reach, though another comes nearer. Holding the one Extract button pulls the target free. Beside it, an In reach lamp lights while a deposit is within reach, and an amber Hold full lamp while the target won't fit in the hold.
- Fuel: a second fuel gauge, on a breaker of its own reset there, and the button that feeds methane from the hold into the reactor, dead while the tanks are full, with no lamp to say why.
- Cargo hold: the load dial beside a gauge of each resource's weight in tonnes on the same scale, each red over the last tenth of its scale. Under each gauge, holding its button dumps that resource into the sea, a unit every second or two (longer the bigger the crew), making the boat lighter.

## Damage control

- Damage board: the fires, leaks, tripped breakers and water level in every room; every lit lamp on it flashes red.
- Tool rack: the extinguisher, the welder and the pump, from left to right, each behind its own glass door in a cabinet, every door hinged on the same side. A taken tool leaves its door open, and the other doors stay shut while the player's hands are full. The rack carries the welder's breaker.

# Screens

- The game is made for desktop and for phones held upright, down to 360 px wide. On screens up to 1024 px wide a room's panels stack and the room scrolls.
- Before anything else the game asks the player's name (at most 20 characters) and won't go on without one. The browser keeps it, and the home screen's settings change it. Nothing uses the name yet. The question sits over the home screen's photograph.
- Home screen: the title (the game's name stencilled in worn cream paint), a card holding the chosen map's chart, its name and Start mission, then Settings, over a dimmed photograph of a submarine's control room. The browser remembers the map chosen, Kestrel trench at first, and Start mission carries it to the mission's address (`?map=`).
- Map selector: the card's chart or name opens it, every map's chart at once over a dark shade, the chosen one ringed in brass. A click on a chart chooses that map and closes the selector; Cancel or Escape closes it unchanged.
- Starting a mission, Play again included, first shows a loading screen, "Getting the boat ready", with a small phosphor screen holding a bar of 20 green blocks that fills as the rooms' wear is painted, bow to stern. The bar names no room and shows no number; it glides towards an estimate of the work done, never jumping or going back, and assistive technology reads how many of the six rooms are ready. The mission waits behind it and starts in the control room once all six are painted and the bar has shown full for a moment, so every room shows fully worn the moment the player walks in.
- Game screen: one room at a time under the room strip, filling the screen on desktop. The strip shows the rooms bow to stern, the tool in hand at its right (the tool's cabinet drawing in a small dark window, or an empty brass hook). Sound always plays; there is no mute. Clicking a room, or pressing its number from 1 to 6 (the strip shows no numbers), walks there, its box outlined in dashes; on the way the room reads "Walking to…" on a plate with a brass rule along its foot that grows as the walk goes on, starting again from empty if the walk turns round.
- Only a solo player can pause (P or Escape, the browser's back button, and sending the tab into the background in the built game): a crew can't stop the boat for one of them. Going back pauses without leaving the mission, so the Paused dialog opens; going back again while paused asks to leave, as below.
- Leaving a mission under way from inside the game (the Paused dialog's Leave mission button, or the browser's back button: for a solo player, once paused) asks first ("Leave the mission?"): a solo mission waits while it asks, a crew's runs on. Leaving the site any other way (typing an address, closing or reloading the tab) gets only the browser's own question, and only in the built game. A finished mission leaves at once.
- The mission ends with a report: the money and what each resource sold for (or that the hold was empty), or how the boat was lost; the mission time; Play again and Back to the start screen.
- There is no teaching: controls carry only their names and readouts. Where a control can't be used, a lamp beside it says why, never what to do (the Steady lamp, Hold full); a dead Spray, Weld or Pump button says nothing, as the room strip shows the tool in hand.
- Every sound is synthesised. The klaxon sounds for every new emergency or warning but depth, which the hull's creaking warns of instead. It sounds at most once every 1.5 s, and not again for a new leak or fire in a room that already has one. A hit shakes the screen, and so does each hull creak below the depth limit, harder the deeper; a creak never cuts short a harder shake.

# Balance by crew size

- The game is balanced for the number of players: with one player it is easy and forgiving, and the more players, the more difficult it gets.
- Every balancing value lives in one file, `src/game/balance.ts`. A value either stays the same for every crew or slides from its one-player value to its full-crew (4 players) value.
- The cargo sells for more the bigger the crew: each player adds a solo player's price, so a full crew is paid four times as much for the same hold.
- Adding `?crew=2` to `?crew=4` to the address tries the harder balance of a bigger crew; the home screen then names the crew size.
- With one player, the room strip lights a lamp on every room with an emergency or a warning to deal with there: depth lights the pilot station; oxygen and hydraulics light maintenance; steam, the reactor and the battery light the engine room; fuel lights the mining room; the flooding total lights damage control; a fire, a leak or water lights its own room; a tripped breaker lights its system's room. Every lamp flashes amber. Bigger crews don't get the lamps.
- With a full crew the largest breach is meant for two players: one person pumping only just gains on its water (faster on a smaller breach), so one player welds while another pumps; one player can still weld it and then pump it in time. A full crew's mine opens two largest breaches in one room, and one person pumping loses ground on two, so the breaches are welded first. With one player, water comes in more slowly and the pump gains on it easily; a solo player welds first, then walks back to change the welder for the pump.
- No emergency is beyond repair: emergencies can make things hard, but a player who sets off at once with the right tool can always seal any leak, put out any fire and pump any room dry before the boat is lost. Tests hold every crew size to it: the extinguisher always puts a fire out faster than it grows, the pump always gains on the largest breach, and the largest breaches a mine opens are sealed and pumped dry over the longest trip (damage in the bow room while the player stands there, the farthest from the tool rack) before the boat floods. A solo player also puts out that mine's fire in time; for bigger crews the fire is left to the rest of the crew.

# Future

Ideas postponed for later are in `docs/future.md`.
