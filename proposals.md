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
