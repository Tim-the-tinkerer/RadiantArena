# Radiant Arena

**Version 1.3.3** — a native macOS arena deathmatch shooter.

Fast movement, colored lighting, and a full weapon rack in four purpose-built 3D maps. Bots hunt, strafe, and contest pickups. Rendered in WebGL as a 1999-style tournament FPS with Lambert lighting and additive combat FX.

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

**Deathmatch** or **Capture**. Deathmatch is first to the frag limit (10 / 20 / 30) or until the clock hits zero. Capture puts you on blue and the bots on red and blue. Touch the enemy flag, and carry it to your own flag while yours is home. First to 3, 5, or 8 captures wins. The clock can still end it, and a tie is a draw. A dropped flag returns after 25 seconds. Teammates do not damage each other.

You spawn with an Enforcer and Impact Gauntlet. Check **Random starter weapons** and you and the bots each roll two extra guns at the start and after every respawn. The **Mutator** row is Off, Instagib, Rail, or Low G. Off leaves that loadout alone. Instagib and Rail lock everyone to the Ion Rail and hide the other guns. Low G lightens gravity. Everything else is on the map — fight over it.

1. **DM-Foundry** — industrial plant, molten pit, catwalks, jump pads
2. **DM-Aether** — twin towers over a sky fortress, long sightlines. The side doors are a walk in. Gold plates are the jump pads
3. **DM-Warehouse** — tall depot of rooms and catwalks. The belt hits, the gantry load can be shot down, and the hoist knocks the loft lip when it arrives. The hoist can be ridden
4. **DM-Carrier** — a ship larger than the warehouse. A live core, crew quarters, command, and one shuttle. The reactor deck is solid past the warning line, and standing in the core burns you. The bay door is a force field. Press **F** at the console next door, or shoot the switch, to drop it. Anyone left in the bay is blown out. That bay is the only way into space. Bots drop the field to vent an enemy when no teammate is in the bay, and raise it again when the bay is clear, including in capture

**MAP FORGE** in the lobby builds another map without writing code. Drag a floor, walls, stairs, spawns, and items. The cyan post is north. Bot paths fill in on the floors. PLAY THIS MAP starts the match once there is a spawn and the routes join. A map with one flag keeps that flag. The map stays on this Mac and appears in the map row. SAVE A COPY and LOAD A COPY move it as a file. Lava does not cut a hole: leave a gap in the floor, drop the level, and paint the pool there.

Bots: Kael, Vex, Nyx, Rourke, Sable, Juno, Helix. Skill: Novice · Skilled · Insane.

Press **Esc** or **P** to open the in-game menu. **MAIN MENU** (or **M**) returns to the lobby. **QUIT GAME** exits.

A hit on you flashes the screen and points a chevron at the shooter. A hit on an opponent marks the crosshair, ticks, and prints the damage on them. When a living opponent frags you, the view holds their eyes until you respawn, and a **YOU DIED** card names them. A rocket from someone who has already died, a pit, a fall, or the arena keeps your own view. Lava names the pit. A rocket, a fall, or the pit costs you a frag. A shot that deals no damage does not shove you, and your own rocket still jumps. An empty gun falls back to the Enforcer, then the Gauntlet. The fat sludge glob covers its puddle. FIRST BLOOD is once a match. A self-frag that spends the winning point in that moment does not end it. Switching away from the app pauses the match and releases the mouse. A Command shortcut still releases the key or button you let go.

## Controls

| Key | Action |
|-----|--------|
| `W A S D` or arrows | Move |
| Mouse | Look (captured in the Mac app) |
| `Space` | Jump |
| Double-tap `W A S D` | Dodge |
| `Control` | Crouch |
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

The lobby has its own score. Foundry, Aether, Warehouse, and Carrier each play a different one for the whole match, including pause and the results card.

## Weapons

| Slot | Gun | Primary | Alt |
|------|-----|---------|-----|
| 1 | Impact Gauntlet | Melee smash + shockwave | Heavier knockback |
| 2 | Enforcer | Hitscan pistol | Heavier shot |
| 3 | Shock Lance | Instant beam | Slow orb — **beam the orb for a combo** |
| 4 | Shard Cannon | Pellet spread | Bounce grenade |
| 5 | Rocket Pod | Splash rocket | Slow grenade |
| 6 | Stinger | Minigun (spin-up) | Same |
| 7 | Sludge Gun | Sticky blobs | Fat glob |
| 8 | Ion Rail | Charged rail | Zoom |
| 9 | Nova Core | Mini-nuke | Same |

Health, armor, ammo, and the Nova Core respawn on a timer. The Rail, the Mega, and the Nova announce a second before they return. Armor soaks about half of incoming damage. Lava, the void, the carrier's reactor, and an open shuttle bay will kill you. Jump pads are gold plates.

## Features

- WebGL arena renderer in a WKWebView macOS app, retina resolution capped at 2, Lambert lighting, fog. Floors, walls, and the sky stay stable as the camera moves
- Separate first-person gun pass (no wall clipping)
- Native mouse/keyboard capture in the Mac app
- Four maps with waypoint bot navigation. Bots climb stairs, ride the warehouse hoist, take the Aether center pad, and use the carrier bay field, then close in a straight line during a fight. In capture a route starts from a waypoint on the bot's own floor that it can see, so a wall does not pin it. A hurt bot leaves a full armor plate, and a hoist ride ends with that life
- Nine weapons with distinct viewmodels, world models, and projectile meshes
- Armored fighters with a knee-bend walk
- Muzzle flashes, beams, trails, explosion rings, debris, sparks, screen shake
- Hit confirms both ways: incoming direction and damage, outgoing crosshair mark and floating numbers
- Short death pause on a living killer's view, with their name and weapon, then respawn. A rocket from a dead shooter, a pit, a fall, or the arena keeps your own view. A death you charge to yourself costs a frag
- The Rail, the Mega, and the Nova light up a second before they return
- Leaving the app pauses the match and releases the mouse
- Layered procedural SFX, plus a lobby score and a unique score for each map
- 1–7 bots, three skill levels, random loadouts, and one lobby mutator: Off, Instagib, Rail, or Low G
- Deathmatch and capture the flag. Capture is blue versus red, with flags on Foundry, Aether, Warehouse, and Carrier
- Map Forge: a visual map builder in the lobby. Custom maps use a stock sky and score, and bots walk the floors on their own. A match will not start with no spawn, or while a spawn, a flag, or an item is cut off from the rest. A map with one flag keeps that flag
- Kill feed, sprees, scoreboard, frag, capture, and time limits
- In-game menu: resume, return to the lobby, or quit the app

## Build notes

The 3D game lives in `Sources/RadiantArena/Web` and is wrapped in a WKWebView macOS app. Three.js r160 is vendored at `Web/js/vendor/three.min.js`. `build-app.sh` reads the version from `AppInfo.plist`.
