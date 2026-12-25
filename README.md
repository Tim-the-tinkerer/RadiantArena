# Radiant Arena

**Version 1.3.21** — a native macOS arena deathmatch shooter.

Fast movement, colored lighting, and a full weapon rack in six purpose-built 3D maps. Bots hunt, strafe, and contest pickups. Rendered in WebGL as a 1999-style tournament FPS with Lambert lighting and additive combat FX.

Original work. Not affiliated with Epic Games.

## Play

```bash
cd ~/Apps-Games/RadiantArena
chmod +x build-app.sh
./build-app.sh
```

Or build without launching:

```bash
./build-app.sh --no-launch
open RadiantArena.app
```

**Requirements:** macOS 13+, Xcode / Swift toolchain.

Browser (same game, no native mouse capture):

```bash
cd Sources/RadiantArena/Web
python3 -m http.server 8765
# open http://localhost:8765
```

In-app **Help → Controls** and [docs/HELP.md](docs/HELP.md) cover the same bindings.

## How to play

**Deathmatch**, **Team Deathmatch**, or **Capture**. Deathmatch is first to the frag limit (10 / 20 / 30) or until the clock hits zero. Team Deathmatch uses that same frag limit for the side. You are on blue. The score is every frag on your side added together, and a frag you charge to yourself comes off it. Bots fill the smaller side, and a tie goes to red, so an even number of bots leaves red one ahead. Teammates do not damage each other. The clock can still end it, and a tie is a draw. Capture uses those sides. Touch the enemy flag, and carry it to your own flag while yours is home. First to 3, 5, or 8 captures wins. A dropped flag returns after 25 seconds.

You spawn with an Enforcer and Impact Gauntlet. Pick up a second Enforcer and you hold one in each hand. They share the magazine, and each click fires the next pistol. A respawn returns to one. **SETTINGS** holds your name, skill, the mutator, random starter weapons, mute music, and mouse look. The name is yours on the scoreboard and in the kill feed. Leave it blank and it stays YOU. The name is kept. **Random starter weapons** gives you and the bots two extra guns at the start and after every respawn. The mutator is Off, Instagib, Rail, or Low G. Off leaves that loadout alone. Instagib and Rail lock everyone to the Ion Rail and hide the other guns. Low G lightens gravity. Everything else is on the map — fight over it. A death drops the gun that was in hand, with the rounds still in it. Anyone still standing can pick it up. It fades after 25 seconds. The gauntlet stays with the body. A gun that falls into the pit, the bog, the core, or an open bay is gone. A closed bay field leaves it.

1. **DM-Foundry** — industrial plant, molten pit, catwalks, jump pads
2. **DM-Aether** — twin towers over a sky fortress, long sightlines. The side doors are a walk in. Gold plates are the jump pads. The stairs and landings inside are lit
3. **DM-Aether Night** — the same fortress under a full moon. Moonlight lays the shadows. The towers are lit inside
4. **DM-Warehouse** — tall depot of rooms and catwalks. The belt hits, the gantry load can be shot down, and the hoist knocks the loft lip when it arrives. The hoist can be ridden
5. **DM-Carrier** — a ship larger than the warehouse. A live core, crew quarters, command, and one shuttle. The reactor deck is solid past the warning line, and standing in the core burns you. The bay door is a force field. Press **F** at the console next door, or shoot the switch, to drop it. Anyone left in the bay is blown out. That bay is the only way into space. Bots drop the field to vent an enemy when no teammate is in the bay, and raise it again when the bay is clear, including in capture
6. **DM-Mire** — a wide forested wetland. Boardwalks cross the bog, and the trees break the sightlines. Step off the wood and the water takes you. Clouds drift over the open sky

**MAP FORGE** in the lobby builds another map without writing code. It opens with north up. The fine grid is one square, and **TOP** brings the orbit back. Drag a floor, walls, a door, stairs, spawns, and items. Pieces sit on the grid, and a release lands on the square under the pointer. The panel names the piece you select. With north up, a click takes the piece on the working level when another piece sits on that square. A light counts as the floor it hangs over. A spawn shows its number, position, and facing, and a wall or a floor shows its corners and its size. A route line that names a spawn shows that spawn, and N, E, S, or W moves it one square. A spawn faces AIM. The key on the left names each item. Bot paths fill in on the floors. PLAY THIS MAP starts the match once there is a spawn and the routes join. A map with one flag keeps that flag. **M** places a crate, a belt, a gantry, a hoist, a core, or a bay field. AIM is the way a belt runs, the way a gantry sled runs, the way a hoist knocks, and the way a field blows. A belt is a roller lane, and the crate on it shoves and hits. Shoot the gantry load and it drops onto the floor where that gantry stands. The field switch stands outside the bay. A rider still on the hoist deck is not knocked off. Erasing a piece clears the selection. Bots ride a hoist you place, and they use a bay field you place. Glass, cyan, orange, and gold do not hold a fighter. Wood does. Peat is wet ground. Bog is water that takes you. Leaf and reed do not hold a fighter. Under MIRE you can place a tree, cattails, a lily pad, a grass tuft, a peat hummock, or duckboards. **V** drops the roof so you can work inside. The walls stay put. **O** cuts a door through a wall. SAVE writes the map into Documents/Radiant Arena Maps, and then it appears in the map menu. Until then it stays in the forge. An edit writes only that map. Deleting a saved map moves the file to the Trash. Every file in the folder shows in the map menu. PLAY THIS MAP still starts a match. ADD MAP on the lobby loads one or more forge files, and so does LOAD A COPY. Every map file stays in the list, including two exports that share a map id. A newer file asks Replace or Keep Both. MAPS FOLDER opens Documents/Radiant Arena Maps. Drop a forge file there and it shows up in the map menu. Maps saved by an earlier version are copied once from Application Support into that folder. A file already there is left as it is. SAVE A COPY writes a file you can keep. Lava does not cut a hole: leave a gap in the floor, drop the level, and paint the pool there.

Bots: Kael, Nyx, Rourke, Sable, and Juno are people. Vex and Helix are armored machines. Each one holds the gun in front and aims it the way they face. Skill: Novice · Skilled · Insane.

Press **Esc** or **P** to open the in-game menu. **MAIN MENU** (or **M**) returns to the lobby. **QUIT GAME** exits.

## Controls

| Key | Action |
|-----|--------|
| `W A S D` or arrows | Move |
| Mouse | Look (captured in the Mac app) |
| `Space` | Jump |
| Double-tap `W A S D` | Dodge |
| `Control` | Crouch. Under a low ceiling the crouch stays until there is room to stand |
| Left mouse | Fire |
| Right mouse | Alt-fire / Ion Rail zoom |
| `1`–`9` / wheel | Weapons |
| `Tab` | Scoreboard |
| `Esc` / `P` | In-game menu / resume |
| `M` | Leave match → main menu |
| `Enter` | Start match (lobby) · resume (pause) |
| `F` | Drop or raise the carrier force field (at the console, or shoot the switch) |
| **QUIT GAME** | Exit (pause menu or lobby) |

Hold left mouse to charge the **Ion Rail** (rising whine). Instagib skips that charge: one click fires, and the hit kills. Hold to spin up the **Stinger**. Rocket splash hits a fighter next to the blast and will launch you if you shoot the floor. A wall between you and the blast blocks it.

The lobby has its own score. Foundry, Aether, Warehouse, Carrier, and Mire each play a different one for the whole match, including pause and the results card. Aether Night uses the Aether score. A map you add plays the music of the sky it uses. Mute music in Settings or the pause menu. Shots and the announcer stay. The choice is kept.

## Weapons

| Slot | Gun | Primary | Alt |
|------|-----|---------|-----|
| 1 | Impact Gauntlet | Melee smash + shockwave | Heavier knockback |
| 2 | Enforcer | Hitscan pistol. A second one is dual | Heavier shot |
| 3 | Shock Lance | Instant beam | Slow orb — **beam the orb for a combo** |
| 4 | Shard Cannon | Pellet spread | Bounce grenade |
| 5 | Rocket Pod | Splash rocket | Slow grenade |
| 6 | Stinger | Minigun (spin-up) | Same |
| 7 | Sludge Gun | Sticky blobs | Fat glob |
| 8 | Ion Rail | Charged rail | Zoom |
| 9 | Nova Core | Mini-nuke | Same |

Health, armor, ammo, and the Nova Core respawn on a timer. An ammo box fills the gun in hand by its own amount: forty Enforcer rounds, fifteen Shock, eight Shard, five rockets, forty-five Stinger, twelve Sludge, four Rail. The Gauntlet and the Nova leave the box. Mega health reaches 200 and wears back to 100. The Rail, the Mega, and the Nova announce a second before they return. Armor soaks about half of incoming damage. Lava, the void, the carrier's reactor, and an open shuttle bay will kill you. Jump pads are gold plates.

## Features

- WebGL arena renderer in a WKWebView macOS app, retina resolution capped at 2, Lambert lighting, fog. Floors, walls, and the sky stay stable as the camera moves. The arena turns with the gun. The sun casts a soft shadow from the arena and from each fighter. A fighter's shadow comes from the torso and the legs. Corners pick up ambient occlusion. A baked light map throws a bright pool from each lamp. Shadows stay readable under a roof. On Aether, clouds drift, their shadows cross the courts, and dust rides the wind. The upper bridge stays bright. The towers are lit inside, on the stairs and on each landing, in the day fortress and under the moon
- Separate first-person gun pass (no wall clipping)
- Native mouse/keyboard capture in the Mac app. A move key the keyboard has released does not keep you walking. W and Up are the same step, and so are the other arrow pairs. Letting go of one leaves you walking while the other is held
- Six maps with waypoint bot navigation. Bots climb stairs, ride the warehouse hoist, take the Aether center pad, and use the carrier bay field, then close in a straight line during a fight and stand once they are in range. A miss off that pad, or a fall off the hoist, sends the bot back to a route. In capture a route starts from a waypoint on the bot's own floor that it can see, so a wall does not pin it. They miss some shots, and they keep a gun until the range has clearly changed. A hurt bot leaves a full armor plate, and a hoist ride ends with that life
- Nine weapons with distinct viewmodels, world models, and projectile meshes
- Five bots are people and two are armored machines. Each one holds the gun in front and aims it the way they face. A walk shifts weight, bends the knee, and swings the free arm
- Muzzle flashes, beams, trails, explosion rings, debris, sparks, screen shake. A large explosion keeps its ring on screen. A hitscan streak follows the shot, including straight up and straight down
- Hit confirms both ways: incoming direction and damage, outgoing crosshair mark and floating numbers
- Short death pause on a living killer's view, held on where you fell, with their name and weapon, then respawn. The gun that was in hand drops, with the rounds left in it, and fades after 25 seconds. A gun that falls into the pit, the bog, the core, or an open bay is gone. A closed bay field leaves it. A rocket from a dead shooter, a pit, a fall, or the arena keeps your own view. A death you charge to yourself costs a frag
- The Rail, the Mega, and the Nova light up a second before they return
- Leaving the app pauses the match and releases the mouse
- Layered procedural SFX, plus a lobby score and a unique score for each map
- 1–7 bots, three skill levels, random loadouts, and one mutator in Settings: Off, Instagib, Rail, or Low G
- Deathmatch, team deathmatch, and capture the flag. Team deathmatch and capture are blue versus red. Team deathmatch scores each side's frags against the frag limit. Capture has flags on Foundry, Aether, Warehouse, and Carrier. Bots fill the smaller side, and a tie goes to red
- Map Forge: a visual map builder in the lobby. It opens with north up, the fine grid is one square, and the panel names the piece you select. A click there takes the piece on the working level when another piece sits on that square. A light counts as the floor it hangs over. A route line that names a spawn shows that spawn. Pieces sit on the grid, a release lands on the square under the pointer, the key names each item, and a door cuts a wall. Cutaway drops the roof, and the walls stay put when the view turns. A light hangs on the square you click, under the ceiling when there is one, with a ring on that square. The floor of the level you are editing stays. A corner door stays with the wall you cut. A custom map uses the sky you pick, and the music of that sky. SAVE writes it into Documents/Radiant Arena Maps, and then it appears in the map menu. Until then it stays in the forge. An edit writes only that map. Deleting a saved map moves the file to the Trash. Every file in the folder shows in the map menu. PLAY THIS MAP still starts a match. ADD MAP on the lobby loads one or more forge files, and so does LOAD A COPY. Every map file stays in the list, including two exports that share a map id. A newer file asks Replace or Keep Both. MAPS FOLDER opens Documents/Radiant Arena Maps. Drop a forge file there and it shows up in the map menu. Maps saved by an earlier version are copied once from Application Support into that folder. A file already there is left as it is. Bots walk the floors on their own. A match will not start with no spawn, or while a spawn, a flag, or an item is cut off from the rest. A map with one flag keeps that flag. MACHINE places a crate, a roller-lane belt, a gantry, a hoist, a core, or a bay field. AIM is the way each one runs. Bots ride a hoist you place, and they use a bay field you place. Shoot the gantry load and it drops onto the floor where that gantry stands. The field switch stands outside the bay. A rider still on the hoist deck is not knocked off. Erasing a piece clears the selection. Glass, cyan, orange, and gold do not hold a fighter. Wood does. Peat is wet ground. Bog is water that takes you. Leaf and reed do not hold a fighter. Under MIRE you can place a tree, cattails, a lily pad, a grass tuft, a peat hummock, or duckboards
- Mute music in Settings or the pause menu. Shots and the announcer stay
- Kill feed, sprees, scoreboard, frag, team, capture, and time limits
- In-game menu: resume, return to the lobby, or quit the app

## Build notes

The 3D game lives in `Sources/RadiantArena/Web` and is wrapped in a WKWebView macOS app. Three.js r160 is vendored at `Web/js/vendor/three.min.js`. `build-app.sh` reads the version from `AppInfo.plist`.
