window.RA = window.RA || {};

(function (RA) {
  RA.BOT_NAMES = ["KAEL", "VEX", "NYX", "ROURKE", "SABLE", "JUNO", "HELIX"];
  RA.BOT_COLORS = [0xc23b3b, 0xe0a020, 0x7b4dff, 0x2ecc71, 0x19c5d8, 0xe67e22, 0x8e44ad];

  RA.SKILL = {
    novice: { aim: 2.4, spread: 0.2, react: 0.42, acc: 0.42, move: 0.86, jump: 0.08 },
    skilled: { aim: 6.2, spread: 0.07, react: 0.16, acc: 0.78, move: 1, jump: 0.18 },
    insane: { aim: 11, spread: 0.022, react: 0.07, acc: 0.93, move: 1.08, jump: 0.28 },
  };

  function nearestWp(world, pos) {
    let best = 0, bd = 1e9;
    for (let i = 0; i < world.waypoints.length; i++) {
      const d = world.waypoints[i].distanceTo(pos);
      if (d < bd) { bd = d; best = i; }
    }
    return best;
  }

  // Rays along the slope at shin and chest height. The floor gap matches
  // the nav link limit of 1.65.
  function segmentBlocked(world, pos, wp) {
    const heights = [0.45, 1.1];
    for (let h = 0; h < heights.length; h++) {
      probe.set(pos.x, pos.y + heights[h], pos.z);
      dir.set(wp.x - pos.x, wp.y + heights[h] - probe.y, wp.z - pos.z);
      const len = dir.length();
      if (len < 0.35) continue;
      dir.multiplyScalar(1 / len);
      if (RA.raycastWorld(probe, dir, len - 0.2, world.solids)) return true;
    }
    return false;
  }

  // Euclidean nearest can sit on the other deck, or past a wall. Steering
  // there pins a bot against the solid. Use a same-floor waypoint the body
  // can see, then any same-floor waypoint, then one below an airborne bot.
  function pathStart(world, pos) {
    const order = [];
    let fallback = -1, fallD = 1e9;
    let below = 0, belowD = 1e9, belowAny = false;
    for (let i = 0; i < world.waypoints.length; i++) {
      const p = world.waypoints[i];
      const dy = p.y - pos.y;
      const d = Math.hypot(p.x - pos.x, dy, p.z - pos.z);
      if (Math.abs(dy) <= 1.65) {
        order.push({ i: i, d: d });
        if (d < fallD) { fallD = d; fallback = i; }
      } else if (dy <= 0.4 && d < belowD) {
        belowD = d;
        below = i;
        belowAny = true;
      }
    }
    order.sort(function (a, b) { return a.d - b.d; });
    for (let k = 0; k < order.length; k++) {
      const i = order[k].i;
      if (!segmentBlocked(world, pos, world.waypoints[i])) return i;
    }
    if (fallback >= 0) return fallback;
    return belowAny ? below : nearestWp(world, pos);
  }

  function astar(world, start, goal) {
    if (start === goal) return [goal];
    const n = world.waypoints.length;
    const dist = new Float32Array(n);
    const prev = new Int16Array(n);
    const used = new Uint8Array(n);
    dist.fill(1e9);
    prev.fill(-1);
    dist[start] = 0;
    for (let k = 0; k < n; k++) {
      let u = -1, best = 1e9;
      for (let i = 0; i < n; i++) if (!used[i] && dist[i] < best) { best = dist[i]; u = i; }
      if (u < 0) break;
      used[u] = 1;
      if (u === goal) break;
      const edges = world.adj[u];
      for (let e = 0; e < edges.length; e++) {
        const v = edges[e].to, nd = dist[u] + edges[e].dist;
        if (nd < dist[v]) { dist[v] = nd; prev[v] = u; }
      }
    }
    if (prev[goal] < 0 && start !== goal) return [goal];
    const path = [];
    for (let v = goal; v >= 0; v = prev[v]) path.push(v);
    path.reverse();
    return path;
  }

  const eyeA = new THREE.Vector3();
  const eyeB = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const probe = new THREE.Vector3();
  const downDir = new THREE.Vector3(0, -1, 0);
  const padRim = new THREE.Vector3(0, 3.05, 1.05);

  function lineWalkable(world, ax, ay, az, bx, by, bz) {
    const dist = Math.hypot(bx - ax, bz - az);
    const steps = Math.max(1, Math.ceil(dist / 0.7));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = ax + (bx - ax) * t;
      const y = ay + (by - ay) * t;
      const z = az + (bz - az) * t;
      for (let i = 0; i < world.pads.length; i++) {
        const p = world.pads[i];
        if (x > p.min.x - 0.2 && x < p.max.x + 0.2 &&
            z > p.min.z - 0.2 && z < p.max.z + 0.2 &&
            y > p.min.y - 0.4 && y < p.max.y) return false;
      }
      if (s === 0 || s === steps) continue;
      probe.set(x, y + 0.35, z);
      const hit = RA.raycastWorld(probe, downDir, 2.4, world.solids);
      if (!hit || hit.dist > 2.15) return false;
    }
    return true;
  }

  RA.canSee = function (from, to, world) {
    RA.eyePos(from, eyeA);
    RA.eyePos(to, eyeB);
    dir.copy(eyeB).sub(eyeA);
    const len = dir.length();
    if (len < 0.01) return true;
    dir.multiplyScalar(1 / len);
    const hit = RA.raycastWorld(eyeA, dir, len - 0.2, world.solids);
    return !hit;
  };

  function hasSpareGun(bot) {
    const ids = ["shock", "shard", "rocket", "stinger", "sludge", "rail", "nova"];
    for (let i = 0; i < ids.length; i++) {
      if (bot.loadout[ids[i]] > 0) return true;
    }
    return false;
  }

  const WEAPON_STICK = 1.6;
  const WEAPON_BAND = {
    gauntlet: [0, 2.4],
    shard: [0, 7],
    sludge: [2.4, 9],
    stinger: [7, 14],
    shock: [9, 18],
    rocket: [14, 22],
    rail: [16, 1e9],
    nova: [8, 1e9],
  };

  function pickWeapon(bot, dist) {
    const L = bot.loadout;
    const has = (id) => L[id] && L[id] > 0;
    if (dist < 2.4 && has("gauntlet")) return "gauntlet";
    if (dist < 7 && has("shard")) return "shard";
    if (dist < 9 && has("sludge")) return "sludge";
    if (dist < 14 && has("stinger")) return "stinger";
    if (dist < 18 && has("shock")) return "shock";
    if (dist < 22 && has("rocket")) return "rocket";
    if (dist > 16 && has("rail")) return "rail";
    if (has("nova") && dist > 8) return "nova";
    if (has("rocket")) return "rocket";
    if (has("shock")) return "shock";
    if (has("stinger")) return "stinger";
    if (has("enforcer")) return "enforcer";
    if (has("rail")) return "rail";
    if (has("gauntlet")) return "gauntlet";
    return "enforcer";
  }

  function chooseWeapon(bot, dist) {
    const next = pickWeapon(bot, dist);
    const cur = bot.weapon;
    const has = (id) => bot.loadout[id] && bot.loadout[id] > 0;
    if (!cur || cur === next || !has(cur)) return next;
    if (dist < 2.4 && has("gauntlet")) return "gauntlet";
    const band = WEAPON_BAND[cur];
    if (band && dist >= band[0] - WEAPON_STICK && dist <= band[1] + WEAPON_STICK) return cur;
    return next;
  }

  function holdFire(bot, dt, skill, mut, tDist, yawErr, fireCb) {
    bot.weapon = chooseWeapon(bot, tDist);
    bot.react = (bot.react == null ? skill.react : bot.react) - dt;
    const aimed = Math.abs(yawErr) < 0.45;
    const alt = bot.weapon === "shock" ? tDist > 12 : bot.weapon === "shard" ? tDist > 8 : false;
    const wpn = RA.weaponById[bot.weapon];
    const railHold = !!(wpn && wpn.charge && !alt && mut !== "instagib");
    if (wpn && wpn.spin && bot.react <= 0) {
      bot.spin = Math.min(wpn.spin, (bot.spin || 0) + 3 * dt);
    } else {
      bot.spin = Math.max(0, (bot.spin || 0) - dt);
    }
    if (railHold && bot.react <= 0) {
      bot.charge = Math.min(wpn.charge, (bot.charge || 0) + dt);
    }
    if (bot.react <= 0 && aimed) {
      if (railHold) {
        if (bot.charge >= wpn.charge) fireCb(bot, false);
      } else fireCb(bot, alt);
    } else if (!railHold) {
      bot.charge = 0;
    }
  }

  function centerPad(world) {
    const pads = world.pads || [];
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p.min.y > 2 && Math.abs(p.vel.x) < 0.1 && Math.abs(p.vel.z) < 0.1 && p.vel.y > 10) return p;
    }
    return null;
  }

  // The lower bridge is the pad's landing. Stairs still reach it from the
  // towers, but a bot already in the court should climb the pedestal first.
  function ctfSeek(bot, world) {
    const flags = world.flags;
    const mine = flags[bot.team];
    const theirs = flags[1 - bot.team];
    if (bot.flag) {
      if (mine.state === "dropped") return mine.pos;
      if (mine.carrier && mine.carrier !== bot) return mine.carrier.pos;
      return mine.home;
    }
    if (bot.ctfRole === "defend" && mine.state === "home") return mine.home;
    if (mine.state === "dropped") return mine.pos;
    if (mine.carrier) return mine.carrier.pos;
    if (theirs.carrier && theirs.carrier.team === bot.team) return mine.home;
    if (theirs.carrier) return theirs.carrier.pos;
    return theirs.pos;
  }

  function inFieldBay(field, pos) {
    const b = field.bay;
    return pos.x < b.max.x && pos.x > b.min.x &&
      pos.z > b.min.z && pos.z < b.max.z &&
      pos.y < b.max.y && pos.y > b.min.y;
  }

  function fieldCandidate(field, a) {
    if (!a || a.dead || a.isPlayer || a.flag) return false;
    if (a.seekHealth || a.health < 35) return false;
    if (inFieldBay(field, a.pos)) return false;
    return true;
  }

  function nearestFieldBot(field, actors) {
    const sw = field.sw;
    let best = null, bd = 1e9;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!fieldCandidate(field, a)) continue;
      const d = Math.hypot(a.pos.x - sw.x, a.pos.z - sw.z) + Math.abs(a.pos.y - sw.y);
      if (d < bd) { bd = d; best = a; }
    }
    return best;
  }

  function fieldList(world) {
    return RA.worldFields ? RA.worldFields(world) : [];
  }

  function switchDist(bot, field) {
    const sw = field.sw;
    return Math.hypot(bot.pos.x - sw.x, bot.pos.z - sw.z) + Math.abs(bot.pos.y - sw.y);
  }

  // The nearest healthy bot outside the bay uses the switch. Drop it on an
  // enemy only when no teammate is in there. Raise it to pull a teammate back.
  function fieldJobFor(bot, world, actors) {
    bot.fieldRef = null;
    const fields = fieldList(world);
    let best = null;
    let bd = 1e9;
    for (let f = 0; f < fields.length; f++) {
      const field = fields[f];
      if (!field || !fieldCandidate(field, bot)) continue;
      let enemy = false, ally = false;
      for (let i = 0; i < actors.length; i++) {
        const o = actors[i];
        if (!o || o.dead || o === bot || !inFieldBay(field, o.pos)) continue;
        if (bot.team != null && o.team === bot.team) ally = true;
        else enemy = true;
      }
      let job = null;
      if (!field.down && enemy && !ally) job = "drop";
      else if (field.down && ally && !enemy) job = "raise";
      if (!job || nearestFieldBot(field, actors) !== bot) continue;
      const d = switchDist(bot, field);
      if (d < bd) { bd = d; best = { job: job, field: field }; }
    }
    if (!best) return null;
    bot.fieldRef = best.field;
    return best.job;
  }

  function fieldReset(bot, world, actors) {
    const fields = fieldList(world);
    let best = null;
    let bd = 1e9;
    for (let f = 0; f < fields.length; f++) {
      const field = fields[f];
      if (!field || !field.down || !fieldCandidate(field, bot)) continue;
      let blocked = false;
      for (let i = 0; i < actors.length; i++) {
        const o = actors[i];
        if (o && !o.dead && inFieldBay(field, o.pos)) { blocked = true; break; }
      }
      if (blocked || nearestFieldBot(field, actors) !== bot) continue;
      const d = switchDist(bot, field);
      if (d < bd) { bd = d; best = field; }
    }
    return best;
  }

  function soonPickup(bot, world) {
    const list = world.livePickups;
    if (!list || bot.flag) return null;
    let best = null, bd = 1e9;
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p.warned || p.alive || p.suppressed || !RA.raceItem(p.type)) continue;
      const def = RA.pickupDef[p.type];
      if (!def) continue;
      if (def.kind === "weapon") {
        const w = RA.weaponById[def.weapon];
        if (!w || (bot.loadout[def.weapon] || 0) >= w.maxAmmo) continue;
      } else if (def.kind === "health" && bot.health >= (def.max || 100)) continue;
      const d = bot.pos.distanceTo(p.pos);
      if (d < bd) { bd = d; best = p; }
    }
    return best;
  }

  function wantsCenterPad(bot, world) {
    const goal = bot.seekPos;
    if (!centerPad(world) || !goal) return false;
    if (!(goal.y > 5.2 && goal.y < 9)) return false;
    if (bot.pos.y > 4.5) return false;
    if (Math.abs(bot.pos.x) >= 14) return false;
    return true;
  }

  function hoistMover(world, bot) {
    const list = world.movers || [];
    if (bot) {
      const lifting = bot.lift === "board" || bot.lift === "ride" || bot.lift === "exit";
      let best = null;
      let bd = 1e9;
      for (let i = 0; i < list.length; i++) {
        const m = list[i];
        if (!m || !m.carry || !m.forge || !m.ride) continue;
        const d = Math.hypot(bot.pos.x - m.ride.cx, bot.pos.z - m.ride.cz);
        if (d >= 16 && !lifting) continue;
        if (d < bd) { bd = d; best = m; }
      }
      if (best) return best;
    }
    for (let i = 0; i < list.length; i++) {
      const m = list[i];
      if (m && m.carry && !m.forge) return m;
    }
    return null;
  }

  // along is AIM. A north hoist at z 20.5 reads along as 20.5 - z and side as x.
  function steerForgeHoist(bot, hoist, seen) {
    const ride = hoist.ride;
    const goal = bot.seekPos;
    const onHoistRide = bot.lift === "board" || bot.lift === "ride" || bot.lift === "exit";
    const floorY = ride.floorY;
    const dist = Math.hypot(bot.pos.x - ride.cx, bot.pos.z - ride.cz);
    const wantUp = !!(goal && goal.y > floorY + 6);
    if (!wantUp && !onHoistRide) return "skip";
    if (dist > 14 && !onHoistRide) return "skip";
    const dx = bot.pos.x - ride.cx;
    const dz = bot.pos.z - ride.cz;
    const along = dx * ride.ox + dz * ride.oz;
    const side = dx * ride.rx + dz * ride.rz;
    const top = hoist.solid.max.y;
    function go(lx, lz) {
      const wx = ride.cx + ride.ox * lz + ride.rx * lx;
      const wz = ride.cz + ride.oz * lz + ride.rz * lx;
      bot.wish.set(wx - bot.pos.x, 0, wz - bot.pos.z);
    }
    const onDeck = Math.abs(side) < 1.2 && along > -1.1 && along < 1.2 &&
      bot.pos.y > top - 0.35 && bot.pos.y < top + 0.45;
    if (bot.pos.y > ride.loftY && along > 1.55) {
      bot.lift = null;
      bot.replan = true;
      bot.path = null;
      bot.wish.set(0, 0, 0);
      return "drop";
    }
    if ((bot.lift === "exit" && bot.pos.y > floorY + 10) || (onDeck && top > floorY + 10.65)) {
      bot.lift = "exit";
      go(0.72, 1.95);
      return "hold";
    }
    if (onDeck) {
      bot.lift = "ride";
      const hx = 0.72 - side;
      const hz = 0.25 - along;
      if (Math.hypot(hx, hz) < 0.3) bot.wish.set(0, 0, 0);
      else go(0.72, 0.25);
      return "hold";
    }
    const inShaft = Math.abs(side) < 1.55 && along > -1.4 && along < 1.45 && bot.pos.y < floorY + 2;
    if (inShaft && top > floorY + 1.15) {
      bot.lift = "wait";
      go(2.45, 2.05);
      return "hold";
    }
    const nearWait = Math.hypot(side - 2.45, along - 2.05) < 0.7;
    if ((nearWait || bot.lift === "board") && top < floorY + 0.9 && bot.pos.y < floorY + 2) {
      bot.lift = "board";
      go(0.72, 0.25);
      return "hold";
    }
    if (seen && !onHoistRide) {
      bot.lift = null;
      return "drop";
    }
    bot.lift = "wait";
    go(2.45, 2.05);
    return "hold";
  }

  // Straight-up pads and the hoist are routes. Other pads are avoided unless
  // the bot has already stepped onto the one it chose.
  function steerLift(bot, world, seen) {
    const hoist = hoistMover(world, bot);
    const pad = centerPad(world);
    const goal = bot.seekPos;
    const onHoistRide = bot.lift === "board" || bot.lift === "ride" || bot.lift === "exit";
    const onPadRide = bot.lift === "commit" || bot.lift === "air" || bot.lift === "approach";

    if (hoist && hoist.forge && hoist.ride) {
      const held = steerForgeHoist(bot, hoist, seen);
      if (held === "hold") return true;
      if (held === "drop") return false;
    }

    if (hoist && !hoist.forge && goal && goal.y > 9.5 && (bot.pos.y < 2.5 || onHoistRide) && (Math.abs(bot.pos.x) < 13 || onHoistRide)) {
      const top = hoist.solid.max.y;
      const onDeck = Math.abs(bot.pos.x) < 1.2 && bot.pos.z > 19.3 && bot.pos.z < 21.6 &&
        bot.pos.y > top - 0.35 && bot.pos.y < top + 0.45;
      const waitX = 2.45, waitZ = 18.45, deckX = 0.72, deckZ = 20.25, exitZ = 18.55;
      if (bot.pos.y > 10 && bot.pos.z < 18.95) {
        bot.lift = null;
        bot.replan = true;
        bot.path = null;
        bot.wish.set(0, 0, 0);
        return false;
      }
      // Stay in exit on the loft, after the deck's onDeck window. Falling
      // through to "wait" up there drops the bot back onto the stair path.
      // Below the loft, a fall has to leave exit or the wish never clears.
      if ((bot.lift === "exit" && bot.pos.y > 10) || (onDeck && top > 10.65)) {
        bot.lift = "exit";
        bot.wish.set(deckX - bot.pos.x, 0, exitZ - bot.pos.z);
        return true;
      }
      if (onDeck) {
        bot.lift = "ride";
        const hx = deckX - bot.pos.x, hz = deckZ - bot.pos.z;
        bot.wish.set(Math.hypot(hx, hz) < 0.3 ? 0 : hx, 0, Math.hypot(hx, hz) < 0.3 ? 0 : hz);
        return true;
      }
      const inShaft = Math.abs(bot.pos.x) < 1.55 && bot.pos.z > 19.05 && bot.pos.z < 21.9 && bot.pos.y < 2;
      if (inShaft && top > 1.15) {
        bot.lift = "wait";
        bot.wish.set(waitX - bot.pos.x, 0, waitZ - bot.pos.z);
        return true;
      }
      const nearWait = Math.hypot(bot.pos.x - waitX, bot.pos.z - waitZ) < 0.7;
      if ((nearWait || bot.lift === "board") && top < 0.9 && bot.pos.y < 2) {
        bot.lift = "board";
        // The wait spot is beside the belt. A straight line into the deck
        // clips the east cage jamb, so step west before crossing z 19.4.
        if (bot.pos.z < 19.15 && bot.pos.x > 1.2) {
          bot.wish.set(1.05 - bot.pos.x, 0, 18.5 - bot.pos.z);
        } else {
          bot.wish.set(deckX - bot.pos.x, 0, deckZ - bot.pos.z);
        }
        return true;
      }
      if (seen && !onHoistRide) {
        bot.lift = null;
        return false;
      }
      bot.lift = "wait";
      if (bot.pos.y < 2 && bot.pos.z < 16.5 && Math.abs(bot.pos.x) < 2.2) {
        bot.wish.set(waitX - bot.pos.x, 0, 0);
      } else {
        bot.wish.set(waitX - bot.pos.x, 0, waitZ - bot.pos.z);
      }
      return true;
    }

    if (pad && goal && goal.y > 5.2 && goal.y < 9 && (bot.pos.y < 4.6 || onPadRide) && (Math.abs(bot.pos.x) < 14 || onPadRide)) {
      if (bot.onGround && bot.pos.y > 5.4) {
        bot.lift = null;
        bot.replan = true;
        bot.path = null;
        bot.wish.set(0, 0, 0);
        return false;
      }
      const inPad = bot.pos.x > pad.min.x && bot.pos.x < pad.max.x &&
        bot.pos.z > pad.min.z && bot.pos.z < pad.max.z && bot.pos.y < pad.max.y + 0.2;
      const onPed = bot.pos.y > 2.4 && bot.pos.y < 4.3 && Math.abs(bot.pos.x) < 2.5 && Math.abs(bot.pos.z) < 2.5;
      // Air steering only while the jump is still above the pedestal.
      // A miss that lands on the court has to reach the floor reset below.
      if (bot.pos.y > 4.35 && !bot.onGround && (inPad || bot.lift === "commit" || bot.lift === "air")) {
        bot.lift = "air";
        bot.speedMul = Math.max(bot.speedMul || 1, 1);
        let wx = 0;
        if (bot.pos.x < 1.7) wx = 1;
        else if (bot.vel.x > 1.5) wx = -1;
        bot.wish.set(wx, 0, 0);
        return true;
      }
      if (!onPed && bot.pos.y < 2.4) {
        bot.lift = null;
        return false;
      }
      if (seen && bot.lift !== "commit" && !inPad) {
        bot.lift = null;
        return false;
      }
      if (inPad || bot.lift === "commit") {
        bot.lift = "commit";
        bot.wish.set(0.45 - bot.pos.x, 0, 0.15 - bot.pos.z);
        return true;
      }
      bot.lift = "approach";
      const ax = 0.45 - bot.pos.x, az = 1.2 - bot.pos.z;
      bot.wish.set(ax, 0, az);
      if (Math.hypot(ax, az) < 0.35) bot.lift = "commit";
      return true;
    }

    bot.lift = null;
    return false;
  }

  // Wish rays miss a bot that is already sliding into a pad. Drop the
  // inward speed and step aside before the plate can replace velocity.
  function bleedPad(bot, world) {
    const speed = Math.hypot(bot.vel.x, bot.vel.z);
    if (speed < 1.5) return false;
    const reach = Math.min(speed * 0.3, 3.2);
    const ux = bot.vel.x / speed, uz = bot.vel.z / speed;
    for (let i = 0; i < world.pads.length; i++) {
      const p = world.pads[i];
      if (bot.pos.y < p.min.y - 0.25 || bot.pos.y > p.max.y) continue;
      let tMin = -1e9, tMax = 1e9, axis = "x", normal = 0;
      function slab(origin, dir, min, max, name) {
        if (Math.abs(dir) < 1e-8) return origin > min && origin < max;
        let t1 = (min - origin) / dir;
        let t2 = (max - origin) / dir;
        if (t1 > t2) { const s = t1; t1 = t2; t2 = s; }
        if (t1 > tMin) { tMin = t1; axis = name; normal = -Math.sign(dir); }
        if (t2 < tMax) tMax = t2;
        return tMin <= tMax;
      }
      if (!slab(bot.pos.x, ux, p.min.x, p.max.x, "x")) continue;
      if (!slab(bot.pos.z, uz, p.min.z, p.max.z, "z")) continue;
      if (tMax < 0 || tMin > reach) continue;
      if (tMin < 0) {
        const dL = bot.pos.x - p.min.x, dR = p.max.x - bot.pos.x;
        const dS = bot.pos.z - p.min.z, dN = p.max.z - bot.pos.z;
        const m = Math.min(dL, dR, dS, dN);
        if (m === dL) { bot.pos.x = p.min.x - 0.06; bot.vel.x = Math.min(bot.vel.x, 0); }
        else if (m === dR) { bot.pos.x = p.max.x + 0.06; bot.vel.x = Math.max(bot.vel.x, 0); }
        else if (m === dS) { bot.pos.z = p.min.z - 0.06; bot.vel.z = Math.min(bot.vel.z, 0); }
        else { bot.pos.z = p.max.z + 0.06; bot.vel.z = Math.max(bot.vel.z, 0); }
        return true;
      }
      const nx = axis === "x" ? normal : 0;
      const nz = axis === "z" ? normal : 0;
      const vn = bot.vel.x * nx + bot.vel.z * nz;
      if (vn < 0) {
        bot.vel.x -= nx * vn;
        bot.vel.z -= nz * vn;
      }
      let wx = nx * 0.2, wz = nz * 0.2;
      if (axis === "x") wz = bot.pos.z < (p.min.z + p.max.z) * 0.5 ? -1 : 1;
      else wx = bot.pos.x < (p.min.x + p.max.x) * 0.5 ? -1 : 1;
      bot.wish.set(wx, 0, wz);
      return true;
    }
    return false;
  }

  // Chasing a point beside another bot makes the pair orbit for a whole strafe.
  // Close to a range, take one short step, then stand.
  function duelWish(weapon, stepT, sign, dx, dz, horiz) {
    const stand = weapon === "gauntlet" ? 1.55 : 3.4;
    const nx = dx / horiz, nz = dz / horiz;
    const gap = horiz - stand;
    let wx = 0, wz = 0;
    if (gap > 0.45) { wx = nx; wz = nz; }
    else if (gap < -0.3) { wx = -nx; wz = -nz; }
    if (stepT > 0 && gap > -0.8 && gap < 0.8) {
      wx += -nz * sign * 0.55;
      wz += nx * sign * 0.55;
    }
    return { x: wx, z: wz, hold: wx * wx + wz * wz <= 0.04 };
  }

  function duelMove(bot, dx, dz, horiz) {
    const wish = duelWish(bot.weapon, bot.stepT || 0, bot.strafeSign, dx, dz, horiz);
    if (!wish.hold) {
      bot.wish.set(wish.x, 0, wish.z);
      bot.speedMul *= 0.55;
    } else if (bot.onGround) {
      bot.vel.x = 0;
      bot.vel.z = 0;
    }
  }

  function deflectPads(bot, world) {
    if (!world.pads) return;
    if (bleedPad(bot, world)) return;
    if (bot.wish.lengthSq() < 0.0001) return;
    const len = Math.hypot(bot.wish.x, bot.wish.z);
    const dx = bot.wish.x / len, dz = bot.wish.z / len;
    for (let i = 0; i < world.pads.length; i++) {
      const p = world.pads[i];
      if (bot.pos.y < p.min.y - 0.6 || bot.pos.y > p.max.y + 0.2) continue;
      let hit = false;
      for (let s = 1; s <= 4; s++) {
        const x = bot.pos.x + dx * s * 0.35;
        const z = bot.pos.z + dz * s * 0.35;
        if (x > p.min.x - 0.12 && x < p.max.x + 0.12 && z > p.min.z - 0.12 && z < p.max.z + 0.12) {
          hit = true;
          break;
        }
      }
      if (!hit) continue;
      // A gun that sits just outside a pad is already in reach from its
      // waypoint. Steering closer walks onto the plate, and a tangent
      // from that wish orbits the plate instead of stopping.
      if (bot.path && bot.path.length && bot.seekPos) {
        const last = world.waypoints[bot.path[bot.path.length - 1]];
        const onPlate = last.x > p.min.x - 0.05 && last.x < p.max.x + 0.05 &&
          last.z > p.min.z - 0.05 && last.z < p.max.z + 0.05;
        const reach = Math.hypot(last.x - bot.seekPos.x, last.y - bot.seekPos.y, last.z - bot.seekPos.z);
        if (!onPlate && reach < 1.15) {
          const hx = last.x - bot.pos.x, hz = last.z - bot.pos.z;
          bot.wish.set(Math.hypot(hx, hz) < 0.35 ? 0 : hx, 0, Math.hypot(hx, hz) < 0.35 ? 0 : hz);
          return;
        }
      }
      const cx = (p.min.x + p.max.x) * 0.5;
      const cz = (p.min.z + p.max.z) * 0.5;
      const ax = bot.pos.x - cx, az = bot.pos.z - cz;
      let tx = -dz, tz = dx;
      if (tx * ax + tz * az < 0) { tx = -tx; tz = -tz; }
      bot.wish.set(tx * len, 0, tz * len);
      return;
    }
  }

  RA.updateBot = function (bot, dt, world, actors, skillName, fireCb, mut) {
    if (bot.dead) return;
    // A hoist or pad ride does not carry into the next life. spawnProtect is
    // 1.6 on the respawn frame, and this runs after one step of that timer.
    if (bot.spawnProtect > 1.5) bot.lift = null;
    const skill = RA.SKILL[skillName] || RA.SKILL.skilled;
    bot.speedMul = skill.move;
    bot.thinkT = (bot.thinkT || 0) - dt;
    if (!bot.strafeSign) bot.strafeSign = Math.random() < 0.5 ? 1 : -1;

    function nextRoam() {
      const pathDone = !bot.path || bot.pathI >= bot.path.length;
      if (bot.replan || bot.roam == null || pathDone) {
        bot.roam = (Math.random() * world.waypoints.length) | 0;
      }
      return bot.roam;
    }

    function aliveSeek(mode) {
      if (!bot.seekType || !bot.seekPos) return null;
      for (let i = 0; i < world.livePickups.length; i++) {
        const p = world.livePickups[i];
        if (!p.alive || p.type !== bot.seekType) continue;
        const def = RA.pickupDef[p.type];
        if (!def) continue;
        const want = mode === "weapon"
          ? def.kind === "weapon" && !(bot.loadout[def.weapon] > 0)
          : (def.kind === "health" && bot.health < (def.max || 100)) ||
            (def.kind === "armor" && bot.armor < (def.max || 100));
        if (!want) continue;
        if (Math.hypot(p.pos.x - bot.seekPos.x, p.pos.y - bot.seekPos.y, p.pos.z - bot.seekPos.z) < 0.5) return p;
      }
      return null;
    }

    let target = null, tDist = 1e9;
    for (let i = 0; i < actors.length; i++) {
      const o = actors[i];
      if (o === bot || o.dead) continue;
      if (bot.team != null && o.team === bot.team) continue;
      const d = bot.pos.distanceTo(o.pos);
      if (d < tDist && (d < 4 || RA.canSee(bot, o, world))) {
        tDist = d;
        target = o;
      }
    }
    // A pillar beside the Foundry pit hides the enemy for a step. Dropping
    // the chase there turns the bot around for a gun, and it meets the same
    // pillar again. Keep the last enemy long enough to walk past the cover.
    if (target) {
      bot.hunt = target;
      bot.huntT = 2.2;
    } else {
      bot.huntT = (bot.huntT || 0) - dt;
      if (bot.hunt && !bot.hunt.dead && bot.huntT > 0) {
        target = bot.hunt;
        tDist = bot.pos.distanceTo(target.pos);
      } else bot.hunt = null;
    }

    if (bot.health < 35) {
      bot.seekHealth = true;
    } else if (bot.health > 70) {
      bot.seekHealth = false;
    }

    if (bot.thinkT <= 0) {
      bot.thinkT = 0.18 + Math.random() * 0.12;
      let goal = nearestWp(world, bot.pos);
      let seekPos = null;
      const fieldJob = fieldJobFor(bot, world, actors);
      bot.fieldJob = fieldJob;
      let resetField = null;
      const soon = soonPickup(bot, world);
      if (bot.seekHealth) {
        const heldP = aliveSeek("heal");
        if (heldP) {
          seekPos = heldP.pos;
          goal = nearestWp(world, heldP.pos);
        } else {
          let best = goal, bd = 1e9;
          for (let i = 0; i < world.livePickups.length; i++) {
            const p = world.livePickups[i];
            if (!p.alive) continue;
            const def = RA.pickupDef[p.type];
            if (!def) continue;
            if (def.kind === "health") {
              if (bot.health >= (def.max || 100)) continue;
            } else if (def.kind === "armor") {
              if (bot.armor >= (def.max || 100)) continue;
            } else continue;
            const d = bot.pos.distanceTo(p.pos);
            if (d < bd) { bd = d; best = nearestWp(world, p.pos); seekPos = p.pos; bot.seekType = p.type; }
          }
          goal = best;
        }
        if (!seekPos && soon && soon.type === "mega") {
          seekPos = soon.pos;
          bot.seekType = soon.type;
          goal = nearestWp(world, soon.pos);
        }
      } else if (fieldJob && bot.fieldRef && bot.fieldRef.use) {
        seekPos = bot.fieldRef.use;
        bot.seekType = null;
        goal = nearestWp(world, bot.fieldRef.use);
      } else if (soon) {
        seekPos = soon.pos;
        bot.seekType = soon.type;
        goal = nearestWp(world, soon.pos);
      } else if (world.flags && (resetField = fieldReset(bot, world, actors)) && resetField.use) {
        // Capture always has a flag job, so the idle raise below never runs.
        bot.fieldJob = "raise";
        bot.fieldRef = resetField;
        seekPos = resetField.use;
        bot.seekType = null;
        goal = nearestWp(world, resetField.use);
      } else if (world.flags && bot.team != null) {
        const spot = ctfSeek(bot, world);
        seekPos = spot;
        bot.seekType = null;
        goal = nearestWp(world, spot);
      } else if (target) {
        const near = nearestWp(world, target.pos);
        const held = bot.goalWp;
        let keep = false;
        if (held != null && bot.path) {
          const g = world.waypoints[held];
          const nearGoal = Math.hypot(target.pos.x - g.x, target.pos.z - g.z) < 9 && Math.abs(target.pos.y - g.y) < 2.4;
          keep = nearGoal;
        }
        goal = keep ? held : near;
      } else if (!hasSpareGun(bot)) {
        const heldW = aliveSeek("weapon");
        if (heldW) {
          seekPos = heldW.pos;
          goal = nearestWp(world, heldW.pos);
        } else {
          let best = goal, bd = 1e9, found = false;
          for (let i = 0; i < world.livePickups.length; i++) {
            const p = world.livePickups[i];
            if (!p.alive) continue;
            const def = RA.pickupDef[p.type];
            if (!def || def.kind !== "weapon" || bot.loadout[def.weapon] > 0) continue;
            const d = bot.pos.distanceTo(p.pos);
            if (d < bd) { bd = d; best = nearestWp(world, p.pos); seekPos = p.pos; bot.seekType = p.type; found = true; }
          }
          goal = found ? best : goal;
          if (!found) {
            seekPos = null;
            goal = nextRoam();
          }
        }
      } else if ((resetField = fieldReset(bot, world, actors)) && resetField.use) {
        bot.fieldJob = "raise";
        bot.fieldRef = resetField;
        seekPos = resetField.use;
        bot.seekType = null;
        goal = nearestWp(world, resetField.use);
      } else {
        goal = nextRoam();
      }
      bot.seekPos = seekPos;
      if (!seekPos) bot.seekType = null;
      let navGoal = goal;
      if (wantsCenterPad(bot, world)) navGoal = nearestWp(world, padRim);
      const riding = bot.path && bot.pathI < bot.path.length && bot.goalWp === navGoal && !bot.replan;
      // A goal change in the air keeps the path until the bot lands. Replanning
      // up there snaps the start onto the other deck.
      if (!riding && (bot.onGround || !bot.path || !bot.path.length)) {
        bot.goalWp = navGoal;
        bot.replan = false;
        const start = pathStart(world, bot.pos);
        bot.path = astar(world, start, navGoal);
        const unreachable = bot.path.length === 1 && bot.path[0] !== start;
        const nextOpen = bot.path.length > 1 && !segmentBlocked(world, bot.pos, world.waypoints[bot.path[1]]);
        // Skip the start only when the next node is open from here. Standing
        // on the start used to skip too, which aimed a bot through the pillar
        // on the corner of the Foundry pit.
        bot.pathI = (unreachable || nextOpen) ? 1 : 0;
        if (bot.path.length === 1 && bot.path[0] === start) bot.pathI = 0;
      }
    }

    const seen = !!(target && RA.canSee(bot, target, world));
    if (seen) {
      bot.strafeT = (bot.strafeT || 0) - dt;
      if (bot.stepT > 0) bot.stepT -= dt;
      if (bot.strafeT <= 0) {
        bot.strafeSign *= -1;
        bot.strafeT = 2.2 + Math.random() * 1.6;
        if (target && !target.isPlayer) bot.stepT = 0.4;
      }
    }

    bot.wish.set(0, 0, 0);
    let closing = false;
    let direct = false;
    if (seen && target && !bot.seekPos) {
      const dx = target.pos.x - bot.pos.x;
      const dz = target.pos.z - bot.pos.z;
      const dy = target.pos.y - bot.pos.y;
      const horiz = Math.hypot(dx, dz);
      if (Math.abs(dy) < 1.6 && horiz < 26 && horiz > 0.4 &&
          lineWalkable(world, bot.pos.x, bot.pos.y, bot.pos.z, target.pos.x, target.pos.y, target.pos.z)) {
        direct = true;
        if (horiz < 8) {
          const cap = horiz < 3.6 ? 4.2 : 7.2;
          const sp = Math.hypot(bot.vel.x, bot.vel.z);
          if (sp > cap) {
            bot.vel.x *= cap / sp;
            bot.vel.z *= cap / sp;
          }
        }
        if (!target.isPlayer && horiz < 5.5) {
          duelMove(bot, dx, dz, horiz);
        } else {
          // right of travel: forward (0,0,-1) -> (1,0,0)
          const rx = -dz / horiz, rz = dx / horiz;
          const side = bot.strafeSign * 0.5;
          const ax = target.pos.x + rx * side - bot.pos.x;
          const az = target.pos.z + rz * side - bot.pos.z;
          const ah = Math.hypot(ax, az);
          if (ah > 0.6) {
            bot.wish.set(ax, 0, az);
            bot.speedMul *= horiz < 3.6 ? 0.4 : horiz < 7 ? 0.7 : 0.86;
          }
        }
      }
    }
    if (bot.seekPos && bot.path && bot.path.length && bot.pathI >= bot.path.length - 1) {
      const last = world.waypoints[bot.path[bot.path.length - 1]];
      closing = Math.hypot(last.x - bot.pos.x, last.z - bot.pos.z) < 1.35 &&
        !segmentBlocked(world, bot.pos, bot.seekPos);
    }
    if (!direct && closing) {
      tmp.copy(bot.seekPos).sub(bot.pos);
      const dy = tmp.y;
      const horiz = Math.hypot(tmp.x, tmp.z);
      if (horiz > 0.55) {
        tmp.y = 0;
        if (horiz < 0.35 && dy > 0.8 && bot.onGround) {
          bot.vel.y = RA.MOVE.JUMP;
          bot.onGround = false;
        }
        if (horiz < 2.2) bot.speedMul *= Math.max(0.4, horiz / 2.2);
        bot.wish.copy(tmp);
      }
    } else if (!direct && bot.path && bot.pathI < bot.path.length) {
      const dest = world.waypoints[bot.path[bot.pathI]];
      tmp.copy(dest).sub(bot.pos);
      const dy = tmp.y;
      const horiz = Math.hypot(tmp.x, tmp.z);
      const arrive = dy > 2 ? 2.4 : 1.2;
      const nxt = bot.pathI + 1;
      const nextBlocked = nxt < bot.path.length && segmentBlocked(world, bot.pos, world.waypoints[bot.path[nxt]]);
      if (horiz < arrive && Math.abs(dy) < 2.2 && !nextBlocked) bot.pathI++;
      else if (segmentBlocked(world, bot.pos, dest)) {
        bot.replan = true;
      } else {
        tmp.y = 0;
        if (horiz < 0.35 && dy > 0.8 && bot.onGround) {
          bot.vel.y = RA.MOVE.JUMP;
          bot.onGround = false;
        }
        if (horiz < 2.4) bot.speedMul *= Math.max(0.55, horiz / 2.4);
        if (seen && horiz > 0.35) {
          // right of travel: forward (0,0,-1) -> (1,0,0)
          const rx = -tmp.z / horiz, rz = tmp.x / horiz;
          const side = bot.strafeSign * (horiz < 3.2 ? 0.12 : 0.28);
          tmp.x += rx * side;
          tmp.z += rz * side;
        }
        bot.wish.copy(tmp);
      }
    }

    if (!steerLift(bot, world, seen)) deflectPads(bot, world);

    if (seen) {
      const desiredYaw = Math.atan2(-(target.pos.x - bot.pos.x), -(target.pos.z - bot.pos.z));
      let dy = desiredYaw - bot.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      bot.yaw += dy * Math.min(1, skill.aim * dt);
      const eyeH = 1.5;
      const pit = Math.atan2(target.pos.y + eyeH - (bot.pos.y + eyeH), Math.hypot(target.pos.x - bot.pos.x, target.pos.z - bot.pos.z));
      bot.pitch += (pit - bot.pitch) * Math.min(1, skill.aim * dt);

      if (!closing && !direct && !bot.lift && bot.onGround && tDist > 4.5) {
        if (bot.hopT == null) bot.hopT = 0.9 / skill.jump;
        bot.hopT -= dt;
        if (bot.hopT <= 0) {
          bot.vel.y = RA.MOVE.JUMP;
          bot.onGround = false;
          bot.hopT = 0.9 / skill.jump + Math.random() * 1.6;
        }
      }

      holdFire(bot, dt, skill, mut, tDist, dy, fireCb);
    } else {
      bot.react = skill.react;
      bot.charge = 0;
      bot.spin = Math.max(0, (bot.spin || 0) - dt);
      if (bot.wish.lengthSq() > 0.01) {
        const wy = Math.atan2(-bot.wish.x, -bot.wish.z);
        let dy = wy - bot.yaw;
        while (dy > Math.PI) dy -= Math.PI * 2;
        while (dy < -Math.PI) dy += Math.PI * 2;
        bot.yaw += dy * Math.min(1, 4 * dt);
      }
    }

    if (bot.fieldJob && RA.botUseField) RA.botUseField(bot, bot.fieldJob === "drop");

    const holding = seen && bot.wish.lengthSq() < 0.05;
    const parked = bot.seekPos &&
      Math.hypot(bot.seekPos.x - bot.pos.x, bot.seekPos.y - bot.pos.y, bot.seekPos.z - bot.pos.z) < 1.15;
    if (bot.lift || parked) {
      bot.stuck = 0;
    } else if (holding) {
      bot.stuck = 0;
    } else if (bot.pos.distanceTo(bot.lastPos || bot.pos) < 0.05) {
      bot.stuck = (bot.stuck || 0) + dt;
      if (bot.stuck > 1.2 && bot.onGround) {
        bot.vel.y = RA.MOVE.JUMP;
        bot.onGround = false;
        bot.replan = true;
        bot.roam = (Math.random() * world.waypoints.length) | 0;
        bot.stuck = 0;
      }
    } else bot.stuck = 0;
    bot.lastPos = bot.lastPos || new THREE.Vector3();
    bot.lastPos.copy(bot.pos);
  };
})(window.RA);
