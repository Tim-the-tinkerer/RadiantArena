# Changelog

All notable changes to **Radiant Arena** are documented here.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project aims to follow [Semantic Versioning](https://semver.org/).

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
