# Changelog

All notable changes to **Radiant Arena** are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project aims to follow [Semantic Versioning](https://semver.org/).

## [1.3.21] - 2026-12-24

### Changed

- A fighter is drawn in fewer pieces. The shadow comes from the torso and the legs, so a busy match stays smoother

## [1.3.20] - 2026-12-24

### Fixed

- The north spawn on Mire stands on the boardwalk, not on the Mega
- An edit in Map Forge writes only the map you changed. A file you have not edited stays as you left it
- Every forge file in Documents/Radiant Arena Maps shows in the map menu
- Deleting a saved map moves that file to the Trash
- A map file with an unusual name still loads with the rest

## [1.3.19] - 2026-12-24

### Added

- Custom maps live in Documents/Radiant Arena Maps. MAPS FOLDER opens that folder. Drop a forge file there and it shows up in the map menu

### Changed

- SAVE in Map Forge writes the map into that folder, and then it appears in the map menu. Until then it stays in the forge. PLAY THIS MAP still starts a match

### Fixed

- Each map file stays in the list, even when two exports share a map id. A newer file asks Replace or Keep Both, and Replace plays that file in that slot
- Maps saved by an earlier version are copied once from Application Support into Documents/Radiant Arena Maps. A file already in Documents is left as it is

## [1.3.18] - 2026-12-24

### Added

- ADD MAP on the lobby loads one or more forge map files into the map menu. LOAD A COPY in Map Forge does the same. The maps stay on this Mac. A map plays the music of the sky it uses

## [1.3.17] - 2026-12-24

### Changed

- The insides of the Aether towers are lit. Lamps hang over the stairs and on each landing, in the day fortress and under the moon

## [1.3.16] - 2026-12-24

### Added

- The sun casts a soft shadow. Walls, ceilings, and the other fighters throw it
- Corners and the foot of a wall sit in shade. A hanging lamp leaves a bright pool
- Under a roof the shadow stays light enough to fight in. Carrier's decks stay lit
- Aether's sky has drifting clouds. Their shadows cross the courts, and dust rides the wind. A map built with the Aether sky gets the same weather
- DM-Aether Night is the fortress under a full moon. Moonlight lays the shadows, and the tower stairs keep their lamps
- DM-Mire is a wide forested wetland. Boardwalks cross the bog, trees break the sightlines, and clouds drift over the open sky. Step off the wood and the bog takes you
- Map Forge can paint peat, bog, leaf, and reed. It can place a tree, cattails, a lily pad, a grass tuft, a peat hummock, or duckboards

### Fixed

- The arenas draw. Floors and walls had gone blank
- The upper bridge on Aether stays as bright as the courts
- Each stair flight inside an Aether tower has a warm light, so the steps stay readable

## [1.3.15] - 2026-12-23

### Changed

- Kael, Nyx, Rourke, Sable, and Juno are people. Vex and Helix are armored machines. In a team match the jacket takes the team color
- Each one holds the gun in front and aims it the way they face. A walk shifts weight, bends the knee, and swings the free arm

## [1.3.14] - 2026-12-20

### Fixed

- A gantry load you shoot down lands on the floor where that gantry stands. The warehouse load still lands on the ground
- A bay field switch stands outside the vent, so you can use it without standing in the bay. A bot can reach it from there
- Holding W and Up, or any move key and its arrow, and letting go of one, keeps you moving until both are up
- An east or west hoist knocks you once you leave the deck. A rider still on the deck stays on it. The warehouse hoist is unchanged
- Erasing a piece in Map Forge clears the selection. The next piece is not left selected
- A closed bay field leaves a flag and a dropped gun where they fell. An open field takes them in the bay and through the door. On Carrier, a flag past the hull still goes home
- The arena turns with the gun

## [1.3.13] - 2026-12-20

### Added

- Map Forge MACHINE places a crate, a belt, a gantry, a hoist, a core, or a bay field. AIM is the way a belt runs, the way a gantry sled runs, the way a hoist knocks, and the way a field blows. The hoist deck stays square to the grid
- A belt is a roller lane, and the crate on it shoves and hits. A crate stops a walk. Shoot the gantry load and it drops. The hoist rides up and knocks anyone on the lip. Standing in a core burns, and falling through it kills. Stand at a field switch and press F, or shoot the switch. Bots ride a hoist you place, and they use a bay field you place
- Glass, cyan, orange, and gold do not hold a fighter. Wood does

## [1.3.12] - 2026-12-19

### Added

- Your name is in Settings. It shows on the scoreboard and in the kill feed. Leave it blank and it stays YOU. The name is kept

### Fixed

- In the top view, a click takes the piece on the working level when another piece sits on that square
- A light counts as the floor it hangs over, so a click on it in the top view takes the light
- When two bots meet, they stand and shoot once they are in range
- When a living opponent frags you, the view holds on their eyes, aimed at where you fell, until you respawn

## [1.3.11] - 2026-12-19

### Added

- Team Deathmatch. You are on blue. Bots fill the smaller side, and a tie goes to red, so an even number of bots leaves red one ahead. The score is every frag on that side added together, against the frag limit. A frag you charge to yourself comes off your side. Teammates do not damage each other. The clock can still end it, and a tie is a draw

### Changed

- The lobby map, mode, bot count, and limit are menus. The description sits under the map menu. A forged map appears in that menu. Capture uses the same limit menu, with 3, 5, or 8
- Skill, the mutator, random starter weapons, mute music, and mouse look are in Settings. Mute music stays on the pause screen too

## [1.3.10] - 2026-12-18

### Added

- Map Forge opens with north up. The fine grid is one square, and an N marks north. TOP brings the orbit back
- The panel names the selected piece. A spawn shows its number, position, and facing. A wall or a floor shows its corners and its size. The preview is what the release will place
- A route line that names a spawn shows that spawn. N, E, S, and W move the selected piece one square

### Changed

- Cutaway hides the roof. The walls of the level you are editing stay put when the view turns
- Mega health above 100 wears back to 100 a little more slowly

### Fixed

- Dragging a Map Forge piece back onto the square you grabbed, then releasing, leaves it there

## [1.3.9] - 2026-12-18

### Changed

- An ammo box fills the gun in hand by its own amount: forty Enforcer rounds, fifteen Shock, eight Shard, five rockets, forty-five Stinger, twelve Sludge, four Rail. The Gauntlet and the Nova leave the box
- Mega health reaches 200, then the extra wears back to 100
- A dropped gun fades after 25 seconds
- In capture, bots fill the smaller side, and a tie goes to red, so an even number of bots leaves red one ahead
- The About box points at this changelog

### Fixed

- A match opens at the field of view used in play
- Fighters spread across the spawns. A point within about 2 m of someone living is left alone when another point is free, and a tie is shared
- Bots miss some shots, on the spread already set for that skill. A rail charges before it fires, and the Stinger spins up. Instagib stays one click
- A bot keeps its gun until the fight has clearly left that gun's range. Under 2.4 m it takes the Gauntlet, and an empty gun switches
- The Shard Cannon's grenade bounces off walls and floors, and explodes on a fighter or when the fuse runs out
- The Rocket Pod's alt is a slow grenade. It arcs, and it explodes when it lands. The primary rocket flies straight
- Sparks, tracers, and muzzle flashes reuse a small set of effects, so a large explosion keeps its ring on screen

## [1.3.8] - 2026-12-18

### Added

- Picking up a second Enforcer puts a pistol in each hand. They share the magazine. Each click fires the next pistol, at the same rate and damage. The name reads ENFORCERS. A respawn returns to one pistol

### Fixed

- A move key, jump, or crouch that stays down after you let go is released, so the marine stops when no button is held
- Map Forge hangs a light on the square you click, under the ceiling when there is one. The ghost shows that spot, and a ring stays on the square

## [1.3.7] - 2026-12-17

### Fixed

- A bot that misses the Aether center pad, or falls off the warehouse hoist, goes back to finding a route
- Map Forge cutaway keeps the floor of the level you are editing. A roof that sticks one cell past a wall does not hide that back wall
- A door in a corner stays with the wall you cut. Moving, raising, or erasing that wall takes the door with it. A door on a high or low wall stays there when the map is reloaded

## [1.3.6] - 2026-12-17

### Fixed

- Hitscan streaks follow the shot, including straight up and straight down
- Under a low ceiling, releasing crouch keeps the crouch until there is room to stand. Bots fit the same way
- Number keys stay quiet during the death card

## [1.3.5] - 2026-12-17

### Added

- A death drops the gun that was in hand, with the rounds still in it. Anyone still standing can pick it up. The gauntlet stays with the body. A gun that falls into the pit, the core, or an open shuttle bay is gone

### Fixed

- Map Forge cutaway keeps the back wall of a roofed room. The courtyard floor no longer hides every wall. Walls down still hides every wall and roof. The ground floor stays

## [1.3.4] - 2026-12-17

### Added

- Map Forge names every item in the key, and a placed item wears that name
- A door (O) cuts a walk through the wall you click. The opening starts at the floor, with a header above it. Move or erase the wall and the door goes with it
- WALLS UP, CUTAWAY, and WALLS DOWN (V). Cutaway hides the roof and the walls facing you. Walls down hides every wall and roof. The ground floor stays. A match builds the solid map
- Mute music in the lobby and on the pause screen. Shots and the announcer stay. The choice is kept

### Changed

- Floors, walls, blocks, and lava land on the grid line under the cursor. The gold cross marks that point. A short drag grows through the cursor. Stairs, spawns, items, pads, lights, and flags commit where you release
- A spawn faces AIM. The post shows that facing. A square inside a wall steps to the nearest open one
- Select and erase take the name or the piece. A roof gives way to what is under the cursor. A wall that is up stays the wall. A hidden wall is not a click. A drag stays on that piece, including a height of 0, and steps on the grid

## [1.3.3] - 2026-12-15

### Fixed

- A Command shortcut no longer leaves you running or firing. Letting go of the key or the mouse button still reaches the game
- Map Forge will not start a map with no spawn. A map with one flag keeps that flag
- A hurt bot no longer stands on an armor plate it is already full on, and a hoist ride does not follow it into the next life
- A shot that does no damage no longer shoves. Teammates and a marine who just spawned stay put. Your own rocket still jumps
- An empty gun switches to the Enforcer, then to the Gauntlet. Instagib and Rail stay on the rail
- The sludge gun's fat glob covers the puddle it leaves. The small blob stays small
- FIRST BLOOD is called once a match
- A self-frag that spends the winning point in that same moment does not end the match

## [1.3.2] - 2026-12-13

### Added

- Map Forge checks the routes before a match. It names a spawn with nothing under it, an item or a flag the fighters cannot reach, and a floor the paths never join. Two flags with no route between them no longer start a match

## [1.3.1] - 2026-12-13

### Fixed

- On Foundry, bots no longer stall on the pillars at the corners of the pit. Losing sight of an enemy behind a pillar was turning them around, and the next step of the route aimed them into that pillar

## [1.3.0] - 2026-12-13

### Added

- **Map Forge** in the lobby. Drag floors, walls, blocks, stairs, spawns, items, jump pads, lights, lava, and the two flags. Bot paths fill in on the floors. The map is saved on this Mac and shows up in the map row. SAVE A COPY and LOAD A COPY move it as a file. No code

## [1.2.13] - 2026-12-13

### Fixed

- In capture, bots no longer pin themselves against a wall. On Carrier a route could start on the other deck or past a wall, and the bot walked into that solid and stayed there. A route now starts from a waypoint on the bot's own floor that it can see

## [1.2.12] - 2026-12-10

### Fixed

- Rocket Pod splash reaches a fighter standing next to the blast. A burst on the floor or a wall no longer skips them. A wall between you and the blast still blocks it. Full damage is still 100, falling off to zero at 4.2

## [1.2.11] - 2026-12-10

### Fixed

- On Aether, walking into either side tower stays on the floor. The pads in those doorways are gone. The gold center pad and the tongue pads are unchanged

## [1.2.10] - 2026-12-08

### Fixed

- A rocket from a shooter who has already died no longer reuses the last killcam. That death keeps your own view. A living opponent's frag still holds their eyes
- On Carrier, in capture, bots raise the bay field once the bay is empty, before they go back to the flag

## [1.2.9] - 2026-12-08

### Changed

- When an opponent frags you, the death card holds their view until you respawn. The card still names them and the weapon. A pit, a fall, or the arena keeps your own view

## [1.2.8] - 2026-12-08

### Changed

- On Carrier, the reactor deck is solid past the warning line. Standing in the core still burns. The shuttle bay is the only way into space

## [1.2.7] - 2026-12-08

### Added

- The Rail, the Mega, and the Nova announce a second before they return. A short tone plays, the name appears in the center, and the pedestal lights up. Bots who still want that item run for it. Health, armor, and the other guns stay quiet

### Changed

- On Carrier, bots use the bay force field. They drop it to vent an enemy when no teammate is in the bay, raise it to save a teammate, and raise it again once the bay is empty. Shooting the switch still toggles it

### Fixed

- A lava death names **THE PIT**, on the death card and in the feed, for you and for bots
- A death you charge to yourself — a rocket, a fall, or lava — costs a frag
- Switching away from the app pauses the match, releases the mouse, and clears the keys you were holding

## [1.2.6] - 2026-12-08

### Added

- **DM-Carrier** — a ship larger than the warehouse. Engineering burns around a live core, crew quarters and command sit on the upper deck, and corridors join the rooms. One shuttle sits in a small bay. Tanks, ducts, lockers, and a ribbed hull fill the ship out
- The bay door is a force field, and it starts closed. Stand at the console next door and press **F**, or shoot the switch. Anyone left in the bay is blown into space. The same control raises the field
- The core burns anyone standing in it, and the pit kills. A death names the core or the field. In capture, the blue flag is in command and the red flag is in engineering
- Carrier score and a starfield. From the lobby the hull shows ribs, portholes, and the engine bells

## [1.2.5] - 2026-12-07

### Added

- **Capture the flag**, beside deathmatch. You are on blue. Bots split red and blue so the sides stay even
- Touch the enemy flag and carry it to your own flag while yours is home. First to 3, 5, or 8 captures wins. The clock can still end the match, and a tie is a draw
- A dropped flag returns after 25 seconds. Dying, lava, or the void drops the flag you are carrying. Teammates do not damage each other
- The flags stand in the Foundry corners, on the Aether tower floors, and in the Warehouse south rooms

## [1.2.4] - 2026-12-07

### Added

- Lobby mutator, one at a time: **Off**, **Instagib**, **Rail**, or **Low G**. Off leaves the match as it is
- **Instagib** — Ion Rail only. Click to fire, infinite ammo, and a hit kills through armor. Other guns stay off the map
- **Rail** — Ion Rail only, with the normal charge and 90 damage. Ammo, health, and armor still matter
- **Low G** — lighter gravity, so a jump hangs longer. Jump speed and jump-pad launches stay the same

## [1.2.3] - 2026-12-06

### Fixed

- Floors, walls, and trim no longer flicker. Shared faces were pulled apart, and the panel, stone, concrete, hazard, and grate patterns stay put as the camera moves
- The Aether sky is a full dome. The sun no longer breaks across facets, and the lobby view no longer cuts the sky into a hard circle
- Doorways and stair landings on Aether, Foundry, and Warehouse meet the deck, so the step at the threshold is gone
- Foundry catwalks share one height. Ceiling lamps, column bands, and pad plates sit clear of the surface under them

### Changed

- The view uses the display's pixel density, capped at 2, so floors and walls stay sharp on a retina screen

## [1.2.2] - 2026-12-05

### Added

- On DM-Warehouse the machines are part of the fight. The belt hits when it shoves you. Shoot the gantry load and it falls and crushes whoever is underneath, then hangs itself again. When the hoist reaches the loft it knocks anyone waiting on the lip. A death names the belt, the hoist, or the gantry

### Changed

- Bots in the center of the warehouse ride the hoist to the loft. Bots in the Aether court take the center pad up to the bridge. Routes out on the wings still use the stairs

### Fixed

- A jump on the hoist climbs as high as a jump on the floor
- The Aether Stinger and Sludge Gun sit off the jump pads, and bots pick them up. Walking past a pad no longer launches a bot

## [1.2.1] - 2026-12-05

### Added

- **DM-Warehouse** — a larger depot of rooms on three levels. Wood, steel, grate, and hazard crates fill the floors. A belt, a gantry, and a hoist move crates; the hoist can be ridden
- Warehouse score and overcast sky. Bots climb the stairs to the loft weapons

## [1.2.0] - 2026-12-05

### Added

- Lobby score, plus a separate score for DM-Foundry and DM-Aether
- The map score starts with the fight and keeps playing through pause and the results card. Returning to the lobby brings the lobby theme back

### Changed

- Bots walk a route through to the pickup. On Aether they cross the upper bridge. On Foundry they step into Nova Core range
- In a fight on open ground, bots approach in a straight line, slow as they arrive, and hold a short side step

### Fixed

- Dodge direction matches the key you double-tapped at every facing
- **Random starter weapons** applies to you and to bots, both at match start and after respawn

## [1.1.1] - 2026-12-05

### Added

- **QUIT GAME** on the in-game pause menu and the lobby. In the Mac app it closes Radiant Arena.
- Incoming-hit feedback: directional chevrons, red screen flash, attacker and weapon callout, health-number punch, heavier hurt sound
- Death pause before respawn: **YOU DIED** card with the killer and weapon, camera dip, darkening, and a respawn bar
- Outgoing-hit feedback: crosshair X (red on a frag), hit tick, floating damage numbers, and a white flash on the target’s armor

### Changed

- Fighters are armored bodies: helmet and glass visor, chest plate, pauldrons, backpack, knee guards, boots, and a knee-bend walk
- Each gun has a distinct receiver, grip, barrel, and sights. Rockets in flight have fins.
- Armor and gun metal use specular highlights under the existing lights

## [1.1.0] - 2026-09-07

### Added

- Native macOS mouse and keyboard capture for the WKWebView wrapper (unbounded look, WASD, fire)
- Pause overlay with **MAIN MENU** — Esc / P pause, M leave, Enter resume
- On-HUD hint: `ESC / P · MENU`
- Tournament fighter models: helmet, visor, chest plate, backpack, pads, walk cycle
- Distinct viewmodels and world guns for all nine weapons, plus rocket / orb / sludge / nova projectiles
- Weapon FX: muzzle flashes, shock/rail beams, rocket trails, explosion rings, debris, sparks, gauntlet shockwave, camera shake
- Layered weapon SFX, Ion Rail charge whine, hit ping, combo crack
- Arrow keys as movement aliases

### Changed

- Renderer is Lambert lighting at 1× resolution (no bloom, no shadow maps) for stable frame time
- Additive FX ignore fog and cap growth so flashes no longer bloom into the whole screen
- First-person gun is drawn in a separate depth pass so it no longer clips through walls
- Background drone music is off; combat SFX only
- Help → Controls and the About panel match the current bindings

### Fixed

- Keyboard and mouse look not reaching the game in the Mac app
- Explosions / glows turning into giant white blobs or black fog smears
- Z-fighting on overlapping brushes
- Glass sorting flicker
- Bot world-gun swapping every frame after a pickup

## [1.0.0] - 2026-09-07

- First release: arena deathmatch with bot support
- Maps: DM-Foundry, DM-Aether
- Weapons: Gauntlet, Enforcer, Shock Lance, Shard Cannon, Rocket Pod, Stinger, Sludge Gun, Ion Rail, Nova Core
- WebGL arena renderer in a native macOS wrapper
