# SKY DOMINANCE v1.18.0 — Road Traffic

**Build 33** adds the South Korean **Cessna A-37B Dragonfly** and moving road traffic. A new pilot starts in the Cessna with both the Cessna and Hawk T1 unlocked. On an existing save, open **My Hangar** to select the Cessna for free. Purchased aircraft, credits and your current selection carry over on the same origin and browser profile.

## See the cars

Open **Play → Free Flight** and click **City flyover**, or press **3** in the departure chooser. You start 54 metres above the road, facing west across Falcon Valley's eastern city. Follow the main boulevard toward the airport. Climb before reaching the mountains beyond the runway. Try **Settings → Time of day → Sunset** to see headlamps and tail lights.

Both cities on each island have two-way traffic on the main boulevards and residential streets. The curving access roads lead to a circuit outside the airfield. Drivers slow for turns, wait at occupied junctions and turn back in dead ends. Runways, taxiways and carrier decks remain clear. Cars are scenery and have no collision or combat mechanics. Traffic runs near the player. Distant cars use simplified shapes, with the original models appearing up close.

## Installing v1.18.0

Close the launcher. For a full install, extract the full ZIP to a new folder. To update **v1.17.1**, extract the patch over your existing game, combining the assets folders and replacing changed files. You only need one ZIP.

Start **START-WINDOWS.bat** from the updated folder and look for **CURRENT AIRFRAME / V1.18.0**. The launcher requires Python 3.7 or later. Saves use the same storage key in the same browser profile at the same address.

## Cessna A-37B Dragonfly

The A-37B is a twin-engine light attack jet with an analog cockpit, seven moving control surfaces and retractable tricycle gear. Use **G** for landing gear, **J** for the gear camera, **F** for flaps and **C** for the cockpit. It has no thrust vectoring or afterburner. It also appears in Free Flight air traffic and the Endless Combat rotation.

The A-37B model and paint come from the supplied a-37b-dragonfly-south-korea.zip. The street vehicles come from generic-passenger-car-pack.zip and generic-cars-kit.zip. The two packs provide ten passenger vehicle models, five paint variants of a saloon and a taxi. Keep the original creators' licence terms with any redistribution.

## Aircraft shop

Open **Aircraft Shop**, find the aircraft you want by price and press **Preview**. Choose **Inspect in 3D** to orbit the aircraft, or buy it with earned credits. Purchased jets are also available in **My Hangar**.

| Aircraft | Price | Handling and equipment |
|---|---:|---|
| MiG-29 Fulcrum | 9,500 CR | Quick pitch response, twin exhausts, analog gauges |
| Eurofighter Typhoon | 39,500 CR | Rapid roll, moving canards, leading edges and elevons |
| F-15EX Eagle II | 46,000 CR | High top speed, twin exhausts, dorsal speed brake |
| F-35A Lightning II | 54,000 CR | Single exhaust, flaperons, canted rudders and a wide display |

All four have fixed exhausts with afterburner effects. Thrust vectoring remains exclusive to the Su-37, Su-57 and F-22. Use **C** for the cockpit, **J** for the gear view and **G** to extend or retract the gear in flight. **Space** engages afterburner. In Free Flight, **V** steps through all 16 aircraft.

Handling, speeds, cockpit panels and landing gear motion are tuned for this game. The F-15EX and F-35A sources had stowed gear. Their flight models use the supplied wheels with rebuilt animated struts. External stores are cosmetic. Combat uses the existing unlimited weapons system.

## Impact camera and replay

After an aircraft loss, the camera follows the final approach and slows down at contact. Press **R** or click **Replay** for a second angle. Press **Esc** or click **Skip** for the debrief. Replaying a crash leaves your credits, flight count and losses unchanged. In Endless Combat, finishing the shot returns you to the action with the same score.

- **Water** — A shallow approach throws spray along the flight path. Loose panels can skip, splash again and sink. A steep dive drives a taller plume above the entry point. Watch the water fall back into the cavity and the smaller ripples spread through the foam. Rolling off the carrier still shows the drop to the sea.
- **Land** — The first contact depends on the bank, pitch and aircraft shape. Sections separate in sequence, tumble over the terrain and leave broken scrape marks. Fuel and speed affect ignition. Hot metal, smoke and smaller fires follow the moving wreckage.
- **Runways and carriers** — Hard surfaces produce more sparks and less dust. Panels slide farther before stopping.
- **Performance** — Low graphics reduces the number of particles, metal fragments and splash triangles. Enabling reduced motion in the operating system disables camera shake.

The crash sequence uses the selected aircraft and its paint. The game records a short approach, then calculates the breakup, surface contacts and sound cues once for both camera angles. This is a cinematic approximation of aircraft damage and fluid motion. It preserves the existing flight and landing rules.

## Menu music

The launcher serves the soundtrack from `assets/menu-theme.mp3`. It loops while you browse the hangar, shop, missions and departure choices. Spawning stops the music immediately. Returning to the hangar starts it from the beginning.

If the browser blocks autoplay, click **Play Music** or interact with the menu. If **Music Muted** appears, click it to open Settings and raise both Master and Menu music volume.

## Animated landing gear

- In Free Flight, choose an air start. Press **J** for the undercarriage camera and **G** to extend the wheels. Scroll to zoom. Press **J** again to return to your previous camera.
- The amber arrows show which way the gear is moving. The percentage is the amount extended. Wait for **GEAR DOWN** before landing. The cockpit shows **GEAR EXT** or **GEAR RET** while the mechanism is in motion.
- You can reverse the motion with **G**. Each aircraft takes about three to six seconds to complete a cycle in one direction. Pausing freezes the gear. While parked or taxiing, the gear stays locked down.
- The rig uses the original wheels, struts and available doors on each model. Hinge locations and timings are visual approximations for the simulator. The game interpolates drag during travel.

## Falcon Air Base, Bay 04

The main menu opens in a 3D maintenance bay with a steel roof, a bridge crane, service offices, work lights and a view across the apron. The floor reflects the aircraft and nearby equipment as you orbit. Each preview rests on its own landing gear with removable ground equipment shown only in the menu.

- Drag on the open hangar to orbit the aircraft. Dragging pauses the automatic rotation. Scroll to zoom.
- Press **R** or use **Pause Orbit** to stop or resume rotation.
- Press **H** or use **Hide Menu** to centre the aircraft for a clean view. Press **H** or **Esc** to restore the controls.
- Choose **Inspect in 3D** after selecting an aircraft in the shop or hangar. The Su-37, Su-57 and F-22 retain the **Test TVC Nozzles** button.
- Use Low or Medium graphics for a smaller reflection buffer. Higher settings render a new reflection for each moving view.

Only the preview uses the new room and parking stance. Free Flight still starts in the airport maintenance bay, on the carrier or over the chosen region. Your progress and original aircraft files are preserved.

## Free Flight

In **Play → Free Flight → Choose departure**, select an airport, a carrier, City flyover or one of six region photos to start in the air. Press **V** to cycle between all 16 nearby aircraft, including aircraft you haven't unlocked. The label shows type, range and compass bearing. Look for the gold circle on the airborne minimap. After the last contact, press V again to turn tracking off.

| Air start | Approximate land area | Look for |
|---|---:|---|
| Falcon Valley | 58 km² | Forests and a split mountain range |
| Red Canyon | 113 km² | Layered red mesas and dunes |
| Frost Strait | 79 km² | Snowy ridges, steep fjords and ice |
| Cinder Bay | 37 km² | A volcanic caldera |
| Pearl Cay | 13 km² | Low sandy shores and a tropical lagoon |
| Amber Hills | 55 km² | Autumn woodland and long, folded hills |

The six layouts repeat in different orientations as you fly farther. Every main island has a level airfield, two city districts and trees. Distant trees use views rendered from the original 3D models. Terrain, coastal water and the moving map share one elevation grid. Water contact stays at sea level. Trees and buildings are scenery without individual collisions. For slower computers, lower Graphics or Terrain radius in Settings.

## Endless Combat

The first four opponents in a fresh sortie are the Hawk T1, Su-57, F-22 and B-2. Replacements rotate through all 14 combat types. The queue continues after automatic redeployment. Concorde and SR-71 are available in Free Flight and their usual missions.

Select a weapon with the top number row and use the left mouse button. Ammunition, flares and combat fuel are unlimited.

- **1** fires a missile after the green lock bracket appears.
- **2** fires cannon tracers at a locked target. Hold the button for a burst.
- **3** releases flares to divert incoming missiles. Gunfire is unaffected.
- **4** drops a bomb in flight without a lock. From an external view, hold the button to follow the drop and release it to return. Your aircraft keeps flying. Bombs can score a direct arcade hit on a plane. Land impacts and water splashes are visual effects. Buildings cannot be destroyed.

Normal engine power gives a short, heated exhaust glow. Hold **Space** on aircraft equipped with afterburners to see the longer plumes. On the Su-37, Su-57 and F-22, the plumes follow the moving nozzles. The Dragonfly, Hawk and B-2 have no afterburner.

## Windows launcher

This build keeps the verified Windows launcher from the previous release. Always use the launcher in the folder you just extracted.

1. Extract the entire ZIP into a new folder. Both `sky_launcher.py` and `START-WINDOWS.bat` belong beside `index.html`.
2. Close older SKY DOMINANCE server windows if you have them open. Leave other applications running.
3. Double-click `START-WINDOWS.bat` in the newly extracted folder. Keep the console window open while you play. The launcher checks the local game and opens it after the server responds.
4. Look for **CURRENT AIRFRAME / V1.18.0** and **COMBAT MODE**. Free Flight has seven airborne options plus the airport and carrier.

A previous Start menu shortcut or installed web app can point to an older installation. Use the launcher in this folder. To make a new shortcut, right-click the batch file and select Send to, then Desktop (create shortcut). On Windows 11 you may need Show more options first.

Your browser stores game progress per address and browser profile. The launcher prefers localhost on port 8000, the address used by the earlier launcher. A separate port in the range 18120 to 18123 is used if necessary. If your balance appears different, close older SKY DOMINANCE server windows and start the launcher again in the same browser profile. Look for port 8000 in the verified address. Keep your site data intact.

The Windows fix runs locally. No GitHub upload is needed to play this copy.

## Updating an existing copy

Extract into a fresh folder and keep the directory structure intact. For a static website, upload the contents of that folder to the published directory with `index.html` at its root. Include `assets`, `vendor`, the JavaScript modules and `sw.js`. After the first online load, reload once if the previous service worker is still in control. Look for **V1.18.0** beside CURRENT AIRFRAME. The Windows launcher requires Python 3.

## First flight

1. Extract the full ZIP. On Windows with Python 3.7 or later installed, run `START-WINDOWS.bat`. Keep the server window open while you play.
2. Open **Play → Free Flight → Choose departure**. Your selected aircraft appears above the location cards.
3. Click **Airport**, **Aircraft carrier**, **City flyover** or an air start photo. The top-row **1**, **2** and **3** keys select the first three options. Esc backs out of the chooser. Restart Sortie uses your previous choice.

**Airport** starts inside Falcon Airbase's maintenance hangar. Hold Shift to increase power, Ctrl to reduce it and B to brake. Leave the mouse near the centre for assisted steering. Follow the green pavement arrows out of the hangar, left onto A, right onto A1, then right onto the runway. The minimap shows the route, and the HUD counts down to each turn. The taxi speed limiter slows the aircraft at corners. Press T to toggle manual mouse steering if you want to make the turns yourself. Use the taxiway and a connecting exit, then line up on the runway to release the limiter. Use full power and aim up at the speed shown on the HUD.

**Aircraft carrier** starts aboard CV-01 Resolute near the stern, facing the bow. The aircraft moves with the ship while parked. Hold Shift for full power, stay between the green lights and aim up when the HUD calls for lift-off. Assisted launch adds acceleration on the initial roll so even the heavy aircraft can leave the deck. This is a Free Flight gameplay feature. Heavy aircraft still have their original restrictions in carrier landing missions.

## Scenery and controls

- The airport uses the supplied regional GLB, with its runway centred on the existing navigation and mission coordinates. The runway measures 2,400 × 60 m. The maintenance bay has an open front, a deeper interior for Concorde, floor markings, lighting and clearance for the B-2.
- The supplied Type 004 OBJ and its two textures are packaged as a GLB. The simulator follows the shape of the approximately 328 m deck and uses a straight launch path. Visual details such as antennas and service vehicles have no individual collision models.
- The ground HUD shows the actual lift-off speed for the current airframe and flap setting. Press C to cycle views. Use Esc to pause or restart.
- Three.js r160 and its licence are included. Keep the vendor folder with the game. If an earlier installed version appears after updating, reload the page after the browser finishes caching the new build.
- Run `npm test` with a current Node.js installation for the automated checks. The island suite checks 121 airfields, both city sites, every woodland layout, route heights and the Three.js scenery as new islands come into range. The departure tests run the flight loop with rendering disabled, testing both starts and both takeoffs for every aircraft. They also check taxiway and deck boundaries, deck motion, brakes, manual steering and restarts.

The automated tests include road continuity across all 24 island orientations and layouts, gear travel and reversal on all 16 models, the traffic roster and tracker, enemy rotation, combat locks, flares, bomb camera, land and sea impacts, and the original flight control and thrust vectoring checks.

## Cockpit and controls

Press C to cycle views, including the cockpit with live instruments and a navigation display. Use the mouse wheel to zoom and Z to toggle trick mode. Esc pauses flight and opens the restart and hangar controls.

## Local server and credits

On any desktop with Python 3, open a terminal in the extracted folder and run `python -m http.server 8000`. Then open http://localhost:8000/ in a browser. On systems where the command is named `python3`, use that command instead.

The original [release history and model credits](HISTORY.md) are included for reference. It describes previous versions. The current controls and features are above. Three.js and its licence are in the vendor folder.
