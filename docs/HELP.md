# Radiant Arena Help

**Version 1.3.3**

A fast arena deathmatch shooter. Four maps, bots, nine guns. Original work. Not affiliated with Epic Games.

Open this from the project, or use **Help → Controls** in the app.

## Start a match

1. Pick **FOUNDRY**, **AETHER**, **WAREHOUSE**, **CARRIER**, or a map you built in **MAP FORGE**
2. Set the mode. **Deathmatch** is a frag race. **Capture** is blue versus red
3. Set bot count (1–7) and skill (Novice / Skilled / Insane)
4. Set the limit. Deathmatch uses frags (10 / 20 / 30). Capture uses captures (3 / 5 / 8)
5. Set the mutator. **Off** is a normal match. **Instagib** is the Ion Rail only: click to fire, infinite ammo, and a hit kills through armor. **Rail** is the Ion Rail only, with the normal charge, 90 damage, and limited ammo. **Low G** lightens gravity, so a jump hangs longer. Jump speed and jump-pad launches stay the same. Instagib and Rail hide the other guns and turn off **Random starter weapons**
6. Optional, when the mutator is Off or Low G: **Random starter weapons** — you and the bots each roll two extra guns at the start and after every respawn
7. Click **ENTER ARENA** or press **Enter**

## Leave a match

| Input | Action |
|-------|--------|
| `Esc` or `P` | Open the in-game menu, or resume |
| **RESUME MATCH** | Return to the fight |
| **MAIN MENU** button | Return to lobby |
| `M` | Return to lobby immediately |
| `Enter` (while paused) | Resume |
| **QUIT GAME** | Exit Radiant Arena (pause menu or lobby) |
| Match over → **RETURN TO LOBBY** | Back to the title screen |

The HUD shows `ESC / P · MENU` during a match. Pausing releases the mouse so you can click the buttons. Switching to another app pauses the match, releases the mouse, and clears the keys you were holding. The match stays paused until you resume. A Command shortcut still goes to the menu, and letting go of a move key or a mouse button reaches the game, so you do not keep running or firing.

## Combat

| Key | Action |
|-----|--------|
| `W A S D` or arrows | Move |
| Mouse | Look |
| `Space` | Jump |
| Double-tap a move key | Dodge |
| `Control` | Crouch |
| Left mouse | Fire |
| Right mouse | Alt-fire · Ion Rail zoom |
| `1`–`9` / wheel | Switch weapons |
| `Tab` | Scoreboard |
| `F` | On the carrier, drop or raise the shuttle-bay field when you are at the console. Shooting the switch does the same |

You spawn with an **Enforcer** and **Impact Gauntlet**. Other guns are on the map. An empty gun switches to the Enforcer, then to the Gauntlet. Instagib and Rail have no Gauntlet, so they stay on the rail.

- **Shock Lance** — primary beam, alt orb. Shoot the orb with the beam for a **shock combo**.
- **Ion Rail** — hold fire to charge (you will hear the whine), then it fires. Right mouse zooms. Under Instagib the charge is skipped and one click kills.
- **Stinger** — hold fire; barrels spin up before it shreds.
- **Rocket Pod** — splash damages you too, and a blast next to a fighter hits them. A wall between you and the blast blocks it. Shoot the floor to rocket-jump. A shot that deals no damage does not shove you. Teammates and a marine who just spawned stay put.
- **Sludge Gun** — the small blob leaves a small puddle. The fat glob covers the wider puddle it leaves.

Armor soaks about half of incoming damage. Lava, falling off Aether, the carrier's reactor, and an open shuttle bay will kill you. Gold plates are jump pads. Near the carrier console the HUD reads **F · DROP FIELD** or **F · RAISE FIELD**.

The Rail, the Mega, and the Nova announce a second before they return: a short tone, the name in the center of the screen, and a light on the pedestal. Bots who still want that item run for it. Health, armor, and the other guns come back on their timers without that warning.

When an opponent lands a shot, the screen flashes red, chevrons point toward the shooter, and the HUD names the attacker, the weapon, and the damage. Your health number punches.

When your shot lands, a yellow X opens around the crosshair, a tick plays, and the damage number rises off the target. The X and the number turn red on a frag, and the target’s armor flashes white.

When a living opponent frags you, the view switches to their eyes until you respawn, and a **YOU DIED** card names them and the weapon. A rocket from someone who has already died, a pit, a fall, or the arena keeps your own view. Lava names the pit. A rocket, a fall, or the pit costs a frag. FIRST BLOOD is called once a match. A self-frag that spends the winning point in that same moment does not end the match. A bar counts down, then you respawn.

## Capture the flag

You are blue. Bots alternate red and blue, so the sides stay even. The score line reads **BLUE** and **RED**. While you carry the flag, the ammo line reads **FLAG**.

Touch the enemy flag to pick it up. Carry it to your own flag and touch that flag while yours is still home. That is one capture. If your flag is gone, walk over the dropped flag to bring it home before you can score.

A dropped flag returns by itself after 25 seconds. Dying, lava, or a fall into the void drops the flag you are carrying. Shots and splash from a teammate do not hurt you. Your own rockets still do.

The flags stand in the Foundry corners, on the ground floor of each Aether tower, in the two south rooms of the Warehouse, and on the carrier in command and engineering. The clock still ends the match. Equal captures is a draw. Frags do not end a capture match. A flag dropped in the carrier's core, or in the bay while the field is down, goes home at once.

## Maps

- **DM-Foundry** — indoor plant, lava pit, catwalks, close fights
- **DM-Aether** — twin towers, long sightlines, void below. The side doors are a walk in. Gold plates are the jump pads
- **DM-Warehouse** — tall depot of rooms on three levels. The belt hits when it shoves you. Shoot the gantry load and it falls on whoever is underneath, then hangs itself again. When the hoist reaches the loft it knocks anyone waiting on the lip. The hoist can still be ridden, and a jump on the deck climbs as high as a jump on the floor
- **DM-Carrier** — a ship larger than the warehouse, two decks joined by corridors. Engineering burns around a live core. Crew quarters and command are upstairs. One shuttle sits in a small bay. The bay door is a force field and it starts closed. Stand at the console in the next room and press **F**, or shoot the switch, to drop it. Anyone still in the bay is blown into space. The same control raises the field. Bots drop it to vent an enemy when no teammate is in the bay, raise it to save a teammate, and raise it again once the bay is empty, including in capture. Standing in the core burns you. The deck past the warning line is solid. The shuttle bay is the only way into space

Bots follow those routes. In the warehouse they ride the hoist from the center hall, and on Aether they take the center pad up to the bridge. Wing routes still use the stairs. They walk up to the weapon pickups. A hurt bot leaves an armor plate it is already full on. A hoist ride ends when that bot dies. In a fight on open ground they run a straight line, then hold a short step to one side. In capture a route starts from a waypoint on their own floor that they can see, so a wall does not pin them.

## Map Forge

**MAP FORGE** on the lobby builds a map by dragging. You do not write code.

| Control | Action |
|---------|--------|
| Left drag | Use the tool (floor, wall, block, lava) |
| Click | Place stairs, a spawn, an item, a pad, a light, or a flag |
| Right drag | Look around |
| Scroll | Zoom |
| `W A S D` | Slide the view |
| `[` `]` | Working level down / up |
| `1`–`0`, `L`, `G`, `X` | Tools: look through light, then lava, flag, erase |
| Undo | UNDO, or Command-Z |

The top of a new floor is the working level. Walls and blocks sit on that level. Stairs climb toward **AIM** by the **RISE**. Put the top step on the upper floor. A gold pad launches you; leave a path around it. Lava does not cut a hole. Paint the floor as separate slabs, leave a gap, drop the level, and paint the pool in the gap.

**Bot paths** marks the floors the bots can walk. Leave it on. Blue flag, then red flag, both on a floor. Place a spawn. A map with one flag keeps that flag, and the forge fills in the other. The forge checks the routes. It names a spawn with nothing under it, a missing spawn, a flag or an item the spawns cannot reach, and a floor the paths never join. The two flags need a route between them, including a stair or a jump pad. **PLAY THIS MAP** starts the match once those are fixed. The map is kept on this Mac and shows up in the map row. **SAVE A COPY** and **LOAD A COPY** move it as a file. **LOOK** picks the sky and the music: Foundry, Aether, Warehouse, or Carrier.

## Audio

The lobby plays its own score. Foundry, Aether, Warehouse, and Carrier each have a different score that starts with the match and keeps playing through pause and the results card. Returning to the lobby brings the lobby theme back. Gunshots stay louder than the music. If the system is waiting for a click, the first click in the lobby starts the theme.
