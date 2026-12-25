# Radiant Arena Help

**Version 1.3.21**

A fast arena deathmatch shooter. Six maps, bots, nine guns. Original work. Not affiliated with Epic Games.

The sun casts a soft shadow from the arena and from each fighter. A fighter's shadow comes from the torso and the legs. Corners are darker, and a hanging lamp leaves a bright pool. On Aether, clouds drift across the sky, their shadows cross the courts, and dust rides the wind. The upper bridge stays bright. The towers are lit inside, on the stairs and on each landing.

Open this from the project, or use **Help → Controls** in the app.

## Start a match

1. Pick a map from the menu. **Foundry**, **Aether**, **Aether Night**, **Warehouse**, **Carrier**, **Mire**, a map you built in **MAP FORGE**, or a map you loaded with **ADD MAP**. The description sits under that menu
2. Set the mode. **Deathmatch** is a frag race. **Team Deathmatch** is blue versus red, and the side's frags count together. **Capture** is blue versus red
3. Set bot count (1–7)
4. Set the limit. Deathmatch and Team Deathmatch use frags (10 / 20 / 30). Capture uses captures (3 / 5 / 8)
5. Click **ENTER ARENA** or press **Enter**

**SETTINGS** on the lobby holds your name, skill, the mutator, random starter weapons, mute music, and mouse look. **DONE**, Esc, or Enter closes it. Enter on the lobby still starts the match. The name is yours on the scoreboard and in the kill feed. Leave it blank and it stays YOU. The name is kept.

Skill is Novice, Skilled, or Insane. The mutator is **Off**, **Instagib**, **Rail**, or **Low G**. Off is a normal match. Instagib is the Ion Rail only: click to fire, infinite ammo, and a hit kills through armor. Rail is the Ion Rail only, with the normal charge, 90 damage, and limited ammo. Low G lightens gravity, so a jump hangs longer. Jump speed and jump-pad launches stay the same. Instagib and Rail hide the other guns and turn off **Random starter weapons**. When the mutator is Off or Low G, that box gives you and the bots two extra guns at the start and after every respawn. Mouse is look sensitivity.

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

The HUD shows `ESC / P · MENU` during a match. Pausing releases the mouse so you can click the buttons. Switching to another app pauses the match, releases the mouse, and clears the keys you were holding. The match stays paused until you resume. A Command shortcut still goes to the menu, and letting go of a move key or a mouse button reaches the game, so you do not keep running or firing. During a match, a move key, jump, or crouch the keyboard has released is cleared, so the marine stops when no button is held. W and Up are the same step, and so are the other arrow pairs. Letting go of one leaves you moving while the other is held.

## Combat

| Key | Action |
|-----|--------|
| `W A S D` or arrows | Move |
| Mouse | Look |
| `Space` | Jump |
| Double-tap a move key | Dodge |
| `Control` | Crouch. Under a low ceiling the crouch stays until there is room to stand |
| Left mouse | Fire |
| Right mouse | Alt-fire · Ion Rail zoom |
| `1`–`9` / wheel | Switch weapons |
| `Tab` | Scoreboard |
| `F` | On the carrier, drop or raise the shuttle-bay field when you are at the console. Shooting the switch does the same |

You spawn with an **Enforcer** and **Impact Gauntlet**. Other guns are on the map. Pick up a second Enforcer while you still have rounds in one, and you hold a pistol in each hand. They share the magazine. Each click fires the next pistol, at the same rate and damage, and the name reads **ENFORCERS**. A full magazine still takes that second pistol. An empty Enforcer is a single pistol again. A respawn returns to one. An empty gun switches to the Enforcer, then to the Gauntlet. Instagib and Rail have no Gauntlet, so they stay on the rail. A death drops the gun that was in that hand, with the rounds still in it. Anyone still standing can pick it up. It fades after 25 seconds. The gauntlet stays with the body. A gun that falls into the pit, the bog, the core, or an open bay is gone. A closed bay field leaves it.

- **Shock Lance** — primary beam, alt orb. Shoot the orb with the beam for a **shock combo**. Hitscan streaks follow the shot, including straight up and straight down.
- **Shard Cannon** — a spread of pellets. The alt grenade bounces off walls and floors, and explodes on a fighter or when the fuse runs out.
- **Ion Rail** — hold fire to charge (you will hear the whine), then it fires. Right mouse zooms. Under Instagib the charge is skipped and one click kills.
- **Stinger** — hold fire; barrels spin up before it shreds.
- **Rocket Pod** — splash damages you too, and a blast next to a fighter hits them. A wall between you and the blast blocks it. Shoot the floor to rocket-jump. The alt is a slow grenade that arcs and explodes when it lands. A shot that deals no damage does not shove you. Teammates and a marine who just spawned stay put.
- **Sludge Gun** — the small blob leaves a small puddle. The fat glob covers the wider puddle it leaves.

Armor soaks about half of incoming damage. An ammo box gives the gun in hand its own count: forty Enforcer rounds, fifteen Shock, eight Shard, five rockets, forty-five Stinger, twelve Sludge, four Rail. The Gauntlet and the Nova leave the box. Mega health takes you to 200, then that extra health wears back to 100. Lava, falling off Aether, the mire bog, the carrier's reactor, and an open shuttle bay will kill you. Gold plates are jump pads. Near the carrier console the HUD reads **F · DROP FIELD** or **F · RAISE FIELD**.

The Rail, the Mega, and the Nova announce a second before they return: a short tone, the name in the center of the screen, and a light on the pedestal. Bots who still want that item run for it. Health, armor, and the other guns come back on their timers without that warning.

When an opponent lands a shot, the screen flashes red, chevrons point toward the shooter, and the HUD names the attacker, the weapon, and the damage. Your health number punches.

When your shot lands, a yellow X opens around the crosshair, a tick plays, and the damage number rises off the target. The X and the number turn red on a frag, and the target’s armor flashes white.

When a living opponent frags you, the view switches to their eyes and holds on where you fell until you respawn. A **YOU DIED** card names them and the weapon. A rocket from someone who has already died, a pit, a fall, or the arena keeps your own view. Lava names the pit. A rocket, a fall, or the pit costs a frag. FIRST BLOOD is called once a match. A self-frag that spends the winning point in that same moment does not end the match. A bar counts down, then you respawn.

## Team deathmatch

You are blue. Bots fill the smaller side, and a tie goes to red, so an even number of bots leaves red one ahead. The score line reads **BLUE** and **RED**. Each number is that side's frags added together. A frag you charge to yourself comes off your side. The first side to the frag limit wins. The clock still ends the match. Equal frags is a draw. Shots and splash from a teammate do not hurt you. Your own rockets still do.

## Capture the flag

You are blue. Bots fill the smaller side, and a tie goes to red, so an even number of bots leaves red one ahead. The score line reads **BLUE** and **RED**. While you carry the flag, the ammo line reads **FLAG**.

Touch the enemy flag to pick it up. Carry it to your own flag and touch that flag while yours is still home. That is one capture. If your flag is gone, walk over the dropped flag to bring it home before you can score.

A dropped flag returns by itself after 25 seconds. Dying, lava, or a fall into the void drops the flag you are carrying. Shots and splash from a teammate do not hurt you. Your own rockets still do.

The flags stand in the Foundry corners, on the ground floor of each Aether tower, in the two south rooms of the Warehouse, on the carrier in command and engineering, and on the east and west isles of the Mire. The clock still ends the match. Equal captures is a draw. Frags do not end a capture match. A flag dropped in the carrier's core, or in the bay while the field is down, goes home at once. A closed bay field leaves a dropped flag where it fell. An open field takes it in the bay and through the door. On Carrier, a flag past the hull still goes home.

## Maps

- **DM-Foundry** — indoor plant, lava pit, catwalks, close fights
- **DM-Aether** — twin towers, long sightlines, void below. The side doors are a walk in. Gold plates are the jump pads. The stairs and landings inside are lit
- **DM-Aether Night** — the same fortress under a full moon. The moon is the light, so the shadows fall away from it. The towers are lit inside
- **DM-Warehouse** — tall depot of rooms on three levels. The belt hits when it shoves you. Shoot the gantry load and it falls on whoever is underneath, then hangs itself again. When the hoist reaches the loft it knocks anyone waiting on the lip. The hoist can still be ridden, and a jump on the deck climbs as high as a jump on the floor
- **DM-Mire** — a wide forested wetland. Boardwalks run north, south, east, and west from a center isle. Trees stand in from the edges. The water is a bog: step off the wood and it takes you. Clouds drift over the open sky, and dust rides the wind
- **DM-Carrier** — a ship larger than the warehouse, two decks joined by corridors. Engineering burns around a live core. Crew quarters and command are upstairs. One shuttle sits in a small bay. The bay door is a force field and it starts closed. Stand at the console in the next room and press **F**, or shoot the switch, to drop it. Anyone still in the bay is blown into space. The same control raises the field. Bots drop it to vent an enemy when no teammate is in the bay, raise it to save a teammate, and raise it again once the bay is empty, including in capture. Standing in the core burns you. The deck past the warning line is solid. The shuttle bay is the only way into space

Kael, Nyx, Rourke, Sable, and Juno are people. Vex and Helix are armored machines. Each one holds the gun in front and aims it the way they face. Bots follow those routes. In the warehouse they ride the hoist from the center hall, and on Aether they take the center pad up to the bridge. A miss off that pad, or a fall off the hoist, sends the bot back to a route. Wing routes still use the stairs. They walk up to the weapon pickups, and they pick up a gun a fighter dropped. A hurt bot leaves an armor plate it is already full on. A hoist ride ends when that bot dies. In a fight on open ground they run a straight line, then hold a short step to one side. Two bots stand and shoot once they are in range. They miss some shots, on the spread set for that skill. A rail charges before it fires, and the Stinger spins up. They keep the gun they have until the distance has clearly left its range. In capture a route starts from a waypoint on their own floor that they can see, so a wall does not pin them.

## Map Forge

**MAP FORGE** on the lobby builds a map by dragging. You do not write code.

| Control | Action |
|---------|--------|
| Left drag | Floor, wall, block, or lava. The first click stays a corner. The gold cross is the grid point |
| Click | Door, stairs, a spawn, an item, a pad, a light, a flag, or a machine. It commits where you release |
| Right drag | Slide the map while north is up. **TOP** brings the orbit back, and then a drag looks around |
| Scroll | Zoom |
| `W A S D` | Slide the view. With north up, W is north and D is east. D still slides. The door is O |
| **TOP** | North up. The fine grid is one square |
| `[` `]` | Working level down / up |
| `V` | WALLS UP, CUTAWAY, WALLS DOWN |
| `1` LOOK, `2` SELECT, `3` FLOOR, `4` WALL, `O` DOOR | Then `5` BLOCK, `6` STAIRS, `7` SPAWN, `8` ITEM, `9` PAD, `0` LIGHT, `L` LAVA, `G` FLAG, `M` MACHINE, `X` ERASE |
| Undo | UNDO, or Command-Z |

The top of a new floor is the working level. Walls and blocks sit on that level. A floor, wall, block, or pool grows through the cursor when the drag is short, and the edges stay on the grid. Stairs climb toward **AIM** by the **RISE**. Put the top step on the upper floor. A spawn faces **AIM**. The post shows that facing, and a square inside a wall steps to the nearest open one. A light hangs on the cross. The ghost shows that spot, under the ceiling when there is one, and a ring stays on the square. **SELECT** takes the piece or its name. The panel shows a spawn's number, position, and facing. A wall or a floor shows its corners and its size. Drag moves it on the grid, and the release uses the square under the pointer. Back on the square you grabbed, the piece stays. N, E, S, and W move it one square. A route line that names a spawn shows that spawn. The preview is the item or the footprint the release will place. A roof gives way to the piece under the cursor. With north up, a click takes the piece on the working level when another piece sits on that square. A light counts as the floor it hangs over. A wall that is up stays the wall. Erasing a piece clears the selection, so the next piece is not left selected.

**DOOR** (O) cuts a walk through the wall you click. The opening starts at the floor, with a header above it. Slide it along the wall, or erase it. Moving the wall carries the door. A door in a corner stays with the wall you cut, and a door on a high or low wall stays there when the map is reloaded.

**MACHINE** (M) places a crate, a belt, a gantry, a hoist, a core, or a bay field. **AIM** is the way a belt runs, the way a gantry sled runs, the way a hoist knocks, and the way a field blows. The hoist deck stays square to the grid. A crate stops a walk. A belt is a roller lane, and the crate on it shoves and hits. Shoot the gantry load and it drops onto the floor where that gantry stands. The hoist rides up and knocks anyone on the lip. A rider still on the deck is not knocked off. Standing in a core burns, and falling through it kills. The field switch stands outside the bay. Stand there and press **F**, or shoot the switch. Bots ride a hoist you place, and they use a bay field you place. Glass, cyan, orange, and gold do not hold a fighter. Wood does. Peat is wet ground. Bog is water that takes you. Leaf and reed do not hold a fighter. Under MIRE you can place a tree, cattails, a lily pad, a grass tuft, a peat hummock, or duckboards.

**V** cycles the view. **WALLS UP** shows the building. **CUTAWAY** hides the roof. The walls stay put when the view turns. The floor of the level you are editing stays up. **WALLS DOWN** hides every wall and roof. The ground floor stays in all three. A hidden piece is not a click, so you can select what is inside. **PLAY THIS MAP** builds the solid rooms again.

The key on the left names every item, in the same color as the piece. A placed item wears that name. A gold pad launches you; leave a path around it. Lava does not cut a hole. Paint the floor as separate slabs, leave a gap, drop the level, and paint the pool in the gap.

**Bot paths** marks the floors the bots can walk. Leave it on. Blue flag, then red flag, both on a floor. Place a spawn. A map with one flag keeps that flag, and the forge fills in the other. The forge checks the routes. It names a spawn with nothing under it, a missing spawn, a flag or an item the spawns cannot reach, and a floor the paths never join. The two flags need a route between them, including a stair or a jump pad. **PLAY THIS MAP** starts the match once those are fixed. **SAVE** writes the map into **Documents / Radiant Arena Maps**, and then it appears in the map menu. Until then it stays in the forge. An edit writes only that map. Deleting a saved map moves the file to the Trash. Every file in the folder shows in the map menu. **PLAY THIS MAP** still starts a match. **ADD MAP** on the lobby loads one or more forge files, and so does **LOAD A COPY**. Every map file stays in the list, including two exports that share a map id. A newer file asks **Replace** or **Keep Both**. Replace plays that file in that slot. Keep Both adds another. **MAPS FOLDER** opens **Documents / Radiant Arena Maps**. Drop a forge file there and it shows up in the map menu. Maps saved by an earlier version are copied once from Application Support into that folder. A file already there is left as it is. **SAVE A COPY** writes a file you can keep. **LOOK** picks the sky and the music: Foundry, Aether, Warehouse, or Carrier.

## Audio

The lobby plays its own score. Foundry, Aether, Warehouse, Carrier, and Mire each have a different score that starts with the match and keeps playing through pause and the results card. Aether Night uses the Aether score. A map you add plays the music of the sky it uses. Returning to the lobby brings the lobby theme back. Gunshots stay louder than the music. **Mute music** in **SETTINGS** or on the pause screen silences the score and leaves the shots and the announcer. The choice is kept. If the system is waiting for a click, the first click in the lobby starts the theme.
