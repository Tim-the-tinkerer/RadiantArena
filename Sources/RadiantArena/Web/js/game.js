window.RA = window.RA || {};

(function (RA) {
  const $ = (id) => document.getElementById(id);

  let renderer, scene, camera, clock, mats, audio;
  let weaponScene;
  let world = null;
  let dirLight, hemi;
  let player, actors = [];
  let projectiles = [];
  let fx = [];
  let viewGroup = null;
  let state = "menu";
  let paused = false;
  let keys = {};
  let mouseDown = false, mouse2 = false;
  let settings = { map: "foundry", bots: 5, skill: "skilled", frags: 20, caps: 5, mode: "dm", random: true, sens: 1, mut: "off", musicMute: false, name: "YOU" };
  const LOW_G = 0.45;
  const TEAM_COLOR = [0x3a7cff, 0xe23b3b];
  const SPAWN_GAP = 2;
  const DROP_LIFE = 25;
  const MEGA_BLEED = 4;
  let matchTime = 600, matchLimit = 20, matchOver = false, firstBlood = false;
  let teamCaps = [0, 0];
  let fieldCd = 0;
  let viewRecoil = 0, bobT = 0, zooming = false, shake = 0, charging = false;
  let lastTap = { a: 0, d: 0, w: 0, s: 0 };
  let killMsgs = [];
  let centerMsgT = 0, spreeMsgT = 0;
  let hitFlash = 0, calloutT = 0, healthPunch = 0, hitUiCd = 0, playerDown = 0;
  let hitMarkT = 0, hitConfirmCd = 0, chipDmg = 0, chipT = 0, chipActor = null;
  const dmgFloats = [];
  const dirHits = [0, 0, 0, 0, 0, 0, 0, 0];
  const PLAYER_DOWN = 2.9;
  const deathEye = new THREE.Vector3();
  const deathHeld = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0 };
  let deathKiller = null;
  let previewBuilt = false;
  let nativeCapture = false;

  const eye = new THREE.Vector3();
  const look = new THREE.Vector3();
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();
  const hitPos = new THREE.Vector3();
  const nextPos = new THREE.Vector3();
  const shotDir = new THREE.Vector3();
  const splashFrom = new THREE.Vector3();
  const down = new THREE.Vector3(0, -1, 0);
  const dropAt = new THREE.Vector3();
  const noseBack = new THREE.Vector3(0, 0, -1);
  const cylUp = new THREE.Vector3(0, 1, 0);
  const fxDir = new THREE.Vector3();
  const aimDir = new THREE.Vector3();
  const bounceN = new THREE.Vector3();
  const boxMin = new THREE.Vector3();
  const boxMax = new THREE.Vector3();

  function releaseGeos(obj) {
    if (!obj || !obj.traverse) return;
    obj.traverse(function (node) {
      if (node.isInstancedMesh) node.dispose();
      if (node.geometry && node.geometry.dispose) node.geometry.dispose();
      const mat = node.material;
      const list = Array.isArray(mat) ? mat : (mat ? [mat] : []);
      for (let i = 0; i < list.length; i++) {
        if (list[i] && list[i].isShaderMaterial && list[i].dispose) list[i].dispose();
      }
    });
  }



  function dropProjectile(p) {
    if (p && p.mesh) {
      releaseGeos(p.mesh);
      scene.remove(p.mesh);
    }
  }

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    camera.aspect = w / Math.max(1, h);
    camera.updateProjectionMatrix();
    // A 1x buffer on a retina display is what made every surface look soft.
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
    renderer.setClearColor(scene && scene.background ? scene.background : 0x07090d, 1);
  }

  function clearWorld() {
    if (world) {
      if (world.flags) {
        for (let i = 0; i < world.flags.length; i++) {
          world.flags[i].mesh.traverse(function (node) {
            if (node.material) node.material.dispose();
          });
        }
      }
      const fields = RA.worldFields ? RA.worldFields(world) : [];
      const dumped = [];
      for (let i = 0; i < fields.length; i++) {
        const mat = fields[i] && fields[i].mat;
        if (!mat || dumped.indexOf(mat) >= 0) continue;
        dumped.push(mat);
        mat.dispose();
      }
      if (world.livePickups) {
        for (let i = 0; i < world.livePickups.length; i++) {
          const plate = world.livePickups[i].plate;
          if (plate && plate.material) plate.material.dispose();
        }
      }
      if (RA.releaseLightMap) RA.releaseLightMap(world);
      releaseGeos(world.group);
      scene.remove(world.group);
    }
    projectiles.forEach((p) => dropProjectile(p));
    projectiles = [];
    clearFx();
    actors.forEach((a) => {
      if (a.marine) {
        releaseGeos(a.marine.root);
        scene.remove(a.marine.root);
      }
    });
    actors = [];
    if (viewGroup) {
      releaseGeos(viewGroup);
      if (viewGroup.parent) viewGroup.parent.remove(viewGroup);
      viewGroup = null;
    }
    world = null;
  }

  function applyEnv(env) {
    scene.fog = new THREE.FogExp2(env.fog, env.density);
    scene.background = new THREE.Color(env.fog);
    if (renderer) renderer.setClearColor(env.fog, 1);
    hemi.color.setHex(env.hemiSky);
    hemi.groundColor.setHex(env.hemiGround);
    dirLight.color.setHex(env.dir);
    dirLight.position.set(env.dirPos[0], env.dirPos[1], env.dirPos[2]);
    if (world && RA.fitSunShadow) RA.fitSunShadow(dirLight, world);
  }

  function castSun(obj) {
    if (!obj || !obj.traverse) return;
    obj.traverse(function (node) {
      if (!node.isMesh) return;
      node.castShadow = true;
      node.receiveShadow = false;
    });
  }

  function loadPreview() {
    clearWorld();
    world = RA.buildMap(settings.map, mats);
    scene.add(world.group);
    applyEnv(world.env);
    previewBuilt = true;
  }

  function pickSpawn(avoid) {
    let pool = world.spawns;
    if (settings.mode === "ctf" && world.flags && avoid && avoid.team != null) {
      const home = world.flags[avoid.team].home;
      const near = [];
      for (let i = 0; i < pool.length; i++) {
        const s = pool[i];
        if (s.pos.distanceTo(home) < 18 && Math.abs(s.pos.y - home.y) < 3) near.push(s);
      }
      if (near.length) pool = near;
    }
    // Farthest clear spawn. Equal distances share the choice. A spawn within
    // 2 m of a living fighter is skipped until every spawn is that close.
    const ranked = [];
    for (let i = 0; i < pool.length; i++) {
      const s = pool[i];
      let md = 1e9;
      for (let j = 0; j < actors.length; j++) {
        const a = actors[j];
        if (a.dead || a === avoid) continue;
        md = Math.min(md, a.pos.distanceTo(s.pos));
      }
      ranked.push({ s: s, md: md });
    }
    if (!ranked.length) return pool[0];
    let open = [];
    for (let i = 0; i < ranked.length; i++) {
      if (ranked[i].md > SPAWN_GAP) open.push(ranked[i]);
    }
    if (!open.length) open = ranked;
    let top = -1;
    for (let i = 0; i < open.length; i++) if (open[i].md > top) top = open[i].md;
    const ties = [];
    for (let i = 0; i < open.length; i++) {
      if (open[i].md >= top - 0.001) ties.push(open[i].s);
    }
    return ties[(Math.random() * ties.length) | 0];
  }

  // Red is team 1. Equal counts go to red, so the player's blue side is not the one that grows.
  function captureTeam(redN, blueN) {
    return redN <= blueN ? 1 : 0;
  }

  function giveRandomGuns(actor) {
    const pool = ["shock", "shard", "rocket", "stinger", "sludge", "rail"];
    for (let i = pool.length - 1; i > 0; i--) {
      const j = (Math.random() * (i + 1)) | 0;
      const t = pool[i]; pool[i] = pool[j]; pool[j] = t;
    }
    pool.slice(0, 2).forEach((id) => {
      const w = RA.weaponById[id];
      actor.loadout[id] = w.startAmmo;
    });
    const owned = Object.keys(actor.loadout).filter((id) => id !== "gauntlet" && actor.loadout[id] > 0);
    if (owned.length) actor.weapon = owned[(Math.random() * owned.length) | 0];
  }

  function gunMutator() {
    return settings.mut === "instagib" || settings.mut === "rail";
  }

  function applySpawnLoadout(actor) {
    actor.gravMul = settings.mut === "lowg" ? LOW_G : 1;
    actor.enfSide = 0;
    if (settings.mut === "instagib") {
      actor.loadout = { rail: Infinity };
      actor.weapon = "rail";
      actor.enforcers = 0;
      return;
    }
    if (settings.mut === "rail") {
      actor.loadout = { rail: RA.weaponById.rail.startAmmo };
      actor.weapon = "rail";
      actor.enforcers = 0;
      return;
    }
    actor.loadout = { gauntlet: Infinity, enforcer: 50 };
    actor.weapon = "enforcer";
    actor.enforcers = 1;
    if (settings.random) giveRandomGuns(actor);
  }

  function placeActor(a) {
    const s = pickSpawn(a);
    a.pos.copy(s.pos);
    a.pos.y += 0.05;
    a.vel.set(0, 0, 0);
    a.yaw = s.yaw;
    a.pitch = 0;
    a.health = 100;
    a.armor = 0;
    a.dead = false;
    a.fell = false;
    a.spawnProtect = 1.6;
    a.height = RA.MOVE.HEIGHT;
    if (a.marine) {
      a.marine.root.visible = !a.isPlayer;
      a.marine.root.position.copy(a.pos);
    }
  }

  function buildPickups() {
    world.livePickups = world.pickups.map((p) => {
      const vis = RA.createPickupVisual(p.type);
      vis.position.copy(p.pos);
      world.group.add(vis);
      const entry = { type: p.type, pos: p.pos.clone(), mesh: vis, alive: true, timer: 0, warned: false };
      const def = RA.pickupDef[p.type];
      if (gunMutator() && def && def.kind === "weapon" && def.weapon !== "rail") {
        entry.alive = false;
        entry.suppressed = true;
        entry.mesh.visible = false;
      } else if (def && RA.raceItem(p.type)) {
        const plate = new THREE.Mesh(
          new THREE.CylinderGeometry(0.52, 0.56, 0.045, 12),
          new THREE.MeshBasicMaterial({ color: def.glow, transparent: true, opacity: 0, depthWrite: false })
        );
        plate.position.copy(entry.pos);
        plate.position.y -= 0.18;
        world.group.add(plate);
        const lamp = new THREE.PointLight(def.glow, 0, 7, 2);
        lamp.position.copy(entry.pos);
        world.group.add(lamp);
        entry.plate = plate;
        entry.lamp = lamp;
      }
      return entry;
    });
  }

  function makeFlagMesh(color) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(
      new THREE.CylinderGeometry(0.045, 0.045, 1.35, 6),
      new THREE.MeshBasicMaterial({ color: 0xd5dbe4 })
    );
    pole.position.y = 0.68;
    const cloth = new THREE.Mesh(
      new THREE.BoxGeometry(0.62, 0.38, 0.045),
      new THREE.MeshBasicMaterial({ color: color })
    );
    cloth.position.set(0.34, 1.12, 0);
    const base = new THREE.Mesh(
      new THREE.CylinderGeometry(0.28, 0.34, 0.08, 8),
      new THREE.MeshBasicMaterial({ color: color })
    );
    base.position.y = 0.04;
    g.add(pole);
    g.add(cloth);
    g.add(base);
    return g;
  }

  function setupFlags() {
    const homes = RA.FLAG_HOMES[world.id] || RA.FLAG_HOMES.foundry;
    world.flags = homes.map(function (h, team) {
      const home = new THREE.Vector3(h[0], h[1], h[2]);
      const mesh = makeFlagMesh(TEAM_COLOR[team]);
      mesh.position.copy(home);
      world.group.add(mesh);
      return { team: team, home: home, pos: home.clone(), state: "home", carrier: null, returnT: 0, mesh: mesh };
    });
  }

  function flagTouch(actor, pos) {
    return Math.hypot(actor.pos.x - pos.x, actor.pos.z - pos.z) < 1.35 && Math.abs(actor.pos.y - pos.y) < 2.2;
  }

  function flagInLava(pos) {
    const lava = world.lava || [];
    for (let i = 0; i < lava.length; i++) {
      const b = lava[i];
      if (pos.x > b.min.x && pos.x < b.max.x && pos.z > b.min.z && pos.z < b.max.z && pos.y < b.max.y + 1.2) return true;
    }
    return false;
  }

  function flagInCore(pos) {
    const core = (world && world.core) || [];
    for (let i = 0; i < core.length; i++) {
      const b = core[i];
      if (pos.x > b.min.x && pos.x < b.max.x && pos.z > b.min.z && pos.z < b.max.z && pos.y < b.max.y + 1.2 && pos.y > b.min.y - 0.4) return true;
    }
    return false;
  }

  function flagVented(pos) {
    const fields = RA.worldFields(world);
    for (let i = 0; i < fields.length; i++) {
      const f = fields[i];
      if (!f) continue;
      // The carrier hull is one plane, so anything past it is already outside.
      // A forge field is a door in a room. Only an open bay, or the jet through
      // that door, takes a flag or a dropped gun.
      if (f.plane != null) {
        if (RA.fieldPast(f, pos.x, pos.z)) return true;
      } else if (f.down && RA.fieldBlown(f, pos.x, pos.y, pos.z)) {
        return true;
      }
      const b = f.bay;
      if (f.down && b && pos.x < b.max.x && pos.x > b.min.x && pos.z > b.min.z && pos.z < b.max.z && pos.y < b.max.y && pos.y > b.min.y) return true;
    }
    return false;
  }

  function returnFlag(flag, by) {
    if (flag.carrier) flag.carrier.flag = null;
    flag.carrier = null;
    flag.state = "home";
    flag.pos.copy(flag.home);
    flag.returnT = 0;
    if (by) {
      announce(by.name + " RETURNED");
      feed("<b>" + by.name + "</b>  returned the flag", !!by.isPlayer);
    } else {
      announce("FLAG RETURNED");
      feed("The flag returned", false);
    }
  }

  function takeFlag(actor, flag) {
    flag.state = "carried";
    flag.carrier = actor;
    flag.returnT = 0;
    actor.flag = flag;
    announce(actor.isPlayer ? "YOU HAVE THE FLAG" : actor.name + " HAS THE FLAG");
    feed("<b>" + actor.name + "</b>  took the flag", !!actor.isPlayer);
  }

  function scoreCap(actor) {
    const enemy = world.flags[1 - actor.team];
    actor.flag = null;
    enemy.carrier = null;
    enemy.state = "home";
    enemy.pos.copy(enemy.home);
    enemy.returnT = 0;
    teamCaps[actor.team]++;
    actor.caps = (actor.caps || 0) + 1;
    announce(actor.name + " CAPPED");
    feed("<b>" + actor.name + "</b>  captured the flag", !!actor.isPlayer);
    if (teamCaps[actor.team] >= matchLimit) matchOver = true;
  }

  // The gun in hand, with the rounds left in it. The gauntlet stays.
  // A gun over the pit, the core, lava, or an open bay is not left behind.
  function dropHeldWeapon(actor) {
    if (!actor || !world || !world.livePickups) return;
    const id = actor.weapon;
    if (!id || id === "gauntlet") return;
    const ammo = actor.loadout ? actor.loadout[id] : 0;
    if (!(ammo > 0) || ammo === Infinity) return;
    const def = RA.pickupDef[id];
    if (!def || def.kind !== "weapon") return;
    dropAt.copy(actor.pos);
    dropAt.y += 0.2;
    const hit = RA.raycastWorld(dropAt, down, 48, world.solids || []);
    if (!hit) return;
    dropAt.set(actor.pos.x, dropAt.y - hit.dist, actor.pos.z);
    if (world.killY != null && dropAt.y < world.killY + 1) return;
    if (flagInLava(dropAt) || flagInCore(dropAt) || flagVented(dropAt)) return;
    dropAt.y += 0.45;
    const vis = RA.createPickupVisual(id);
    vis.position.copy(dropAt);
    world.group.add(vis);
    world.livePickups.push({
      type: id,
      pos: dropAt.clone(),
      mesh: vis,
      alive: true,
      timer: 0,
      warned: false,
      dropped: true,
      ammo: ammo,
      age: 0,
    });
  }

  function removeDropped(list, i) {
    const p = list[i];
    if (p && p.mesh) {
      releaseGeos(p.mesh);
      if (p.mesh.parent) p.mesh.parent.remove(p.mesh);
    }
    list.splice(i, 1);
  }

  function dropFlag(actor) {
    const flag = actor.flag;
    if (!flag) return;
    actor.flag = null;
    flag.carrier = null;
    flag.state = "dropped";
    flag.pos.copy(actor.pos);
    flag.returnT = 25;
    if (flag.pos.y < world.killY + 1 || flagInLava(flag.pos) || flagInCore(flag.pos) || flagVented(flag.pos)) {
      returnFlag(flag);
      return;
    }
    announce("FLAG DROPPED");
    feed("The flag was dropped", !!actor.isPlayer);
  }

  function updateFlags(dt) {
    if (settings.mode !== "ctf" || !world || !world.flags) return;
    const flags = world.flags;
    for (let i = 0; i < flags.length; i++) {
      const f = flags[i];
      if (f.state === "carried" && f.carrier && !f.carrier.dead) {
        f.pos.copy(f.carrier.pos);
        f.pos.y += 2.05;
      }
    }
    for (let k = 0; k < actors.length; k++) {
      const a = actors[k];
      if (a.dead || a.team == null) continue;
      const mine = flags[a.team];
      const enemy = flags[1 - a.team];
      if (mine.state === "dropped" && flagTouch(a, mine.pos)) returnFlag(mine, a);
      if (a.flag && mine.state === "home" && flagTouch(a, mine.home)) scoreCap(a);
      if (!a.flag && (enemy.state === "home" || enemy.state === "dropped") && flagTouch(a, enemy.pos)) takeFlag(a, enemy);
    }
    for (let i = 0; i < flags.length; i++) {
      const f = flags[i];
      if (f.state === "carried" && f.carrier && !f.carrier.dead) {
        f.pos.copy(f.carrier.pos);
        f.pos.y += 2.05;
      } else if (f.state === "dropped") {
        f.returnT -= dt;
        if (f.returnT <= 0) returnFlag(f);
      }
      const bob = f.state === "carried" ? 0 : Math.sin(clock.elapsedTime * 3 + i) * 0.06;
      f.mesh.position.set(f.pos.x, f.pos.y + bob, f.pos.z);
      f.mesh.rotation.y += dt * (f.state === "carried" ? 1.6 : 0.7);
    }
  }

  function settingsOpen() {
    const el = $("settings");
    return !!(el && !el.classList.contains("hidden"));
  }

  // Letters, digits, spaces, and hyphens. A blank name stays YOU.
  function playerNameFrom(raw) {
    const clean = String(raw == null ? "" : raw).toUpperCase().replace(/[^A-Z0-9 -]/g, "").replace(/\s+/g, " ").trim().slice(0, 12);
    return clean || "YOU";
  }

  function playerNameEdit(raw) {
    return String(raw == null ? "" : raw).toUpperCase().replace(/[^A-Z0-9 -]/g, "").replace(/^ +/, "").replace(/ +/g, " ").slice(0, 12);
  }

  function commitPlayerName() {
    const box = $("player-name");
    if (!box) return;
    const name = playerNameFrom(box.value);
    settings.name = name;
    if (box.value !== name) box.value = name;
    try { localStorage.setItem("ra.name", name); } catch (err) {}
  }

  function closeSettings() {
    commitPlayerName();
    const el = $("settings");
    if (el) el.classList.add("hidden");
    const box = $("player-name");
    if (box && document.activeElement === box) box.blur();
  }

  function openSettings() {
    const el = $("settings");
    if (el) el.classList.remove("hidden");
  }

  function startMatch() {
    closeSettings();
    audio.resume();
    matchOver = false;
    firstBlood = false;
    keys = {};
    mouseDown = false;
    mouse2 = false;
    zooming = false;
    shake = 0;
    if (charging) { audio.chargeStop(); charging = false; }
    clearWorld();
    world = RA.buildMap(settings.map, mats);
    if (RA.customMaps && RA.customMaps[settings.map]) {
      const audit = RA.auditForge(world);
      if (!audit.ok) {
        const extra = audit.issues.length > 1 ? " Open Map Forge for the rest." : "";
        clearWorld();
        state = "menu";
        $("menu").classList.remove("hidden");
        $("hud").classList.add("hidden");
        $("pause").classList.add("hidden");
        document.body.classList.remove("playing");
        loadPreview();
        $("map-blurb").textContent = audit.issues[0] + extra;
        return;
      }
    }
    scene.add(world.group);
    applyEnv(world.env);
    buildPickups();
    if (settings.mode === "ctf") setupFlags();

    player = RA.makeActor({ name: settings.name || "YOU", isPlayer: true, color: 0x3a7cff, hidden: true });
    const sided = settings.mode === "ctf" || settings.mode === "tdm";
    if (sided) player.team = 0;
    player.caps = 0;
    player.flag = null;
    applySpawnLoadout(player);
    actors = [player];
    placeActor(player);
    rebuildViewmodel();

    let redN = 0;
    let blueN = sided ? 1 : 0;
    for (let i = 0; i < settings.bots; i++) {
      let team = 0;
      if (sided) {
        team = captureTeam(redN, blueN);
        if (team === 1) redN++;
        else blueN++;
      }
      const bot = RA.makeActor({
        name: RA.BOT_NAMES[i % RA.BOT_NAMES.length],
        color: sided ? TEAM_COLOR[team] : RA.BOT_COLORS[i % RA.BOT_COLORS.length],
      });
      if (sided) bot.team = team;
      bot.caps = 0;
      bot.flag = null;
      applySpawnLoadout(bot);
      actors.push(bot);
      placeActor(bot);
      scene.add(bot.marine.root);
      const wm = RA.buildWeaponMesh(bot.weapon, "world");
      wm.rotation.set(0.5, 0.15, 0);
      bot.marine.gunHold.add(wm);
      castSun(wm);
      bot.worldGun = wm;
    }

    if (settings.mode === "ctf") {
      const counts = [0, 0];
      for (let i = 0; i < actors.length; i++) if (!actors[i].isPlayer) counts[actors[i].team]++;
      const seen = [0, 0];
      for (let i = 0; i < actors.length; i++) {
        const a = actors[i];
        if (a.isPlayer) continue;
        seen[a.team]++;
        a.ctfRole = counts[a.team] > 1 && seen[a.team] === 1 ? "defend" : "attack";
      }
    }

    fieldCd = 0;
    matchTime = 600;
    matchLimit = settings.mode === "ctf" ? settings.caps : settings.frags;
    teamCaps = [0, 0];
    killMsgs = [];
    // Play rests at 92. The lobby camera is 80, and starting there eases out over the opening frames.
    if (camera) {
      camera.fov = 92;
      camera.updateProjectionMatrix();
    }
    state = "play";
    paused = false;
    $("menu").classList.add("hidden");
    $("hud").classList.remove("hidden");
    $("pause").classList.add("hidden");
    $("results").classList.add("hidden");
    $("crosshair").classList.add("on");
    document.body.classList.add("playing");
    const banner = { instagib: "INSTAGIB", rail: "RAIL ONLY", lowg: "LOW GRAVITY" };
    const fight = banner[settings.mut] || "FIGHT";
    const modeName = settings.mode === "ctf" ? "CAPTURE" : settings.mode === "tdm" ? "TEAM" : "";
    announce(modeName ? (banner[settings.mut] ? fight + "  ·  " + modeName : modeName) : fight);
    audio.musicMatch((world && world.score) || settings.map);
    renderWeaponBar();
    const canvas = $("view");
    canvas.focus();
    nativeMsg("capture");
    if (!nativeCapture && canvas.requestPointerLock) canvas.requestPointerLock();
  }

  function dualEnforcers(a) {
    return !!(a && a.weapon === "enforcer" && a.enforcers >= 2 && a.loadout && a.loadout.enforcer > 0);
  }

  function mountViewGun(x, yaw, roll) {
    const mesh = RA.buildWeaponMesh(player.weapon, "view");
    mesh.position.set(x, -0.24, -0.48);
    mesh.rotation.set(0.04, yaw, roll);
    mesh.userData.restZ = -0.48;
    mesh.userData.kick = 0;
    viewGroup.add(mesh);
    return mesh;
  }

  function rebuildViewmodel() {
    if (viewGroup) {
      releaseGeos(viewGroup);
      if (viewGroup.parent) viewGroup.parent.remove(viewGroup);
    }
    viewGroup = new THREE.Group();
    const dual = dualEnforcers(player);
    const right = mountViewGun(dual ? 0.34 : 0.3, 0.12, 0.02);
    viewGroup.userData.mesh = right;
    viewGroup.userData.guns = [right];
    if (dual) viewGroup.userData.guns.push(mountViewGun(-0.34, -0.12, -0.02));
    if (player) player.enfSide = 0;
    camera.add(viewGroup);
  }

  // The shot stays on the crosshair. The flash and the kick use the pistol that fired.
  function viewFireMesh() {
    const guns = viewGroup && viewGroup.userData.guns;
    if (!guns || !guns.length) return viewGroup && viewGroup.userData.mesh;
    if (guns.length < 2) return guns[0];
    const i = player.enfSide ? 1 : 0;
    player.enfSide = i ? 0 : 1;
    guns[i].userData.kick = 0.07;
    return guns[i];
  }

  function announce(text, spree) {
    const el = spree ? $("spree-msg") : $("center-msg");
    el.textContent = text;
    el.style.opacity = "1";
    if (spree) spreeMsgT = 1.8;
    else centerMsgT = 1.6;
    audio.announce();
  }

  function feed(html, you) {
    killMsgs.unshift({ html, you, t: 5 });
    if (killMsgs.length > 6) killMsgs.pop();
  }

  // A surface blast sits on the face, or about 0.1 inside it. A ray that
  // starts there reports distance 0 and hides every target. Step out through
  // the nearest face when that face is only a skin deep. Falloff still uses
  // the original center.
  function extrudeSkin(out, solids) {
    const axes = ["x", "y", "z"];
    const skin = 0.001;
    for (let guard = 0; guard < 4; guard++) {
      let best = Infinity, axis = 0, sign = 1, hit = false;
      for (let i = 0; i < solids.length; i++) {
        const s = solids[i];
        if (out.x < s.min.x - skin || out.x > s.max.x + skin ||
            out.y < s.min.y - skin || out.y > s.max.y + skin ||
            out.z < s.min.z - skin || out.z > s.max.z + skin) continue;
        const faces = [
          out.x - s.min.x, s.max.x - out.x,
          out.y - s.min.y, s.max.y - out.y,
          out.z - s.min.z, s.max.z - out.z,
        ];
        for (let f = 0; f < 6; f++) {
          if (faces[f] < best) {
            best = faces[f];
            axis = (f / 2) | 0;
            sign = f % 2 === 0 ? -1 : 1;
            hit = true;
          }
        }
      }
      if (!hit || best > 0.25) return;
      out[axes[axis]] += sign * (best + 0.02);
    }
  }

  // Closest point on the standing body. Distance to the feet made a blast
  // at the shoulder look farther than it was.
  function blastDist(a, center) {
    const gap = Math.max(0, Math.hypot(center.x - a.pos.x, center.z - a.pos.z) - a.radius);
    const top = a.pos.y + a.height;
    const y = center.y < a.pos.y ? a.pos.y : (center.y > top ? top : center.y);
    return Math.hypot(gap, center.y - y);
  }

  function blastSees(a, solids) {
    const marks = [0.25, a.height * 0.5, a.crouch ? 0.95 : 1.52];
    for (let s = 0; s < marks.length; s++) {
      tmp.set(a.pos.x, a.pos.y + marks[s], a.pos.z);
      const span = tmp.distanceTo(splashFrom);
      if (span <= 0.05) return true;
      dirTo(splashFrom, tmp, tmp2);
      if (!solids || !RA.raycastWorld(splashFrom, tmp2, span, solids)) return true;
    }
    return false;
  }

  function radiusDamage(center, radius, damage, owner, knock, cause) {
    splashFrom.copy(center);
    const solids = world && world.solids;
    if (solids) extrudeSkin(splashFrom, world.solids);
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (a.dead) continue;
      const d = blastDist(a, center);
      if (d > radius) continue;
      if (d > 0.05 && !blastSees(a, solids)) continue;
      const fall = 1 - d / radius;
      const dmg = damage * fall * (a === owner ? 0.55 : 1);
      // A teammate or a shielded spawn takes no blast. hurt() rejects those,
      // and the shove has to reject with it or a denied rocket still launches them.
      if (!hurt(a, dmg, owner, cause || "explode")) continue;
      tmp.copy(a.pos).add(new THREE.Vector3(0, 0.8, 0)).sub(center).normalize();
      a.vel.addScaledVector(tmp, knock * fall);
      if (a === owner && tmp.y > 0.2) a.vel.y += knock * fall * 0.45;
    }
  }

  function dirTo(from, to, out) {
    out.copy(to).sub(from);
    const l = out.length() || 1;
    return out.multiplyScalar(1 / l);
  }

  // Sparks, streaks, and flashes share shapes and a fixed set of slots.
  // Blast cores and rings keep their own slots, so a fight cannot drop them.
  const FX_POOL = 40;
  const FX_BLAST = 12;
  const FX_GEO = {};
  const fxFree = [];
  const blastFree = [];
  let fxMade = 0;
  let blastMade = 0;

  function fxGeo(name) {
    if (FX_GEO[name]) return FX_GEO[name];
    let g;
    if (name === "spark") g = new THREE.BoxGeometry(0.04, 0.04, 0.12);
    else if (name === "bit") g = new THREE.BoxGeometry(0.06, 0.06, 0.14);
    else if (name === "streak") g = new THREE.CylinderGeometry(0.35, 1, 1, 5);
    else if (name === "flash") g = new THREE.SphereGeometry(0.07, 6, 5);
    else if (name === "flare") g = new THREE.SphereGeometry(0.12, 6, 5);
    else if (name === "mote") g = new THREE.SphereGeometry(0.055, 5, 4);
    else if (name === "nova") g = new THREE.SphereGeometry(0.1, 5, 4);
    else if (name === "blast") g = new THREE.SphereGeometry(0.22, 8, 6);
    else if (name === "ring") g = new THREE.TorusGeometry(0.2, 0.03, 5, 10);
    else g = new THREE.TorusGeometry(0.35, 0.05, 6, 12);
    FX_GEO[name] = g;
    return g;
  }

  function makeFxSlot(blast) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffffff, transparent: true, opacity: 1,
      blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
    });
    const mesh = new THREE.Mesh(fxGeo("spark"), mat);
    mesh.visible = false;
    scene.add(mesh);
    return {
      mesh: mesh, mat: mat, vel: new THREE.Vector3(),
      life: 0, max: 1, grow: null, useVel: false, blast: !!blast, live: false,
    };
  }

  function beginFx(blast) {
    const free = blast ? blastFree : fxFree;
    let slot = free.length ? free.pop() : null;
    if (!slot) {
      const made = blast ? blastMade : fxMade;
      const cap = blast ? FX_BLAST : FX_POOL;
      if (made < cap) {
        slot = makeFxSlot(blast);
        if (blast) blastMade++;
        else fxMade++;
      } else {
        for (let i = 0; i < fx.length; i++) {
          const f = fx[i];
          if (!!f.blast !== !!blast) continue;
          if (!slot || f.life < slot.life) slot = f;
        }
      }
    }
    if (!slot) return null;
    slot.blast = !!blast;
    slot.mesh.position.set(0, 0, 0);
    slot.mesh.rotation.set(0, 0, 0);
    slot.mesh.scale.set(1, 1, 1);
    slot.mesh.visible = true;
    slot.useVel = false;
    slot.grow = null;
    slot.vel.set(0, 0, 0);
    if (!slot.live) {
      slot.live = true;
      fx.push(slot);
    }
    return slot;
  }

  function armFx(slot, geoName, color, opacity, life, grow) {
    slot.mesh.geometry = fxGeo(geoName);
    slot.mat.color.setHex(color);
    slot.mat.opacity = opacity == null ? 1 : opacity;
    slot.life = life;
    slot.max = life;
    slot.grow = grow == null ? null : grow;
    return slot;
  }

  function retireFx(slot) {
    if (!slot) return;
    slot.mesh.visible = false;
    slot.useVel = false;
    slot.grow = null;
    if (!slot.live) return;
    slot.live = false;
    slot.life = 0;
    (slot.blast ? blastFree : fxFree).push(slot);
  }

  function clearFx() {
    for (let i = fx.length - 1; i >= 0; i--) retireFx(fx[i]);
    fx = [];
  }

  function burstFx(pos, radius, color) {
    const r = Math.min(radius, 8);
    const core = beginFx(true);
    if (core) {
      armFx(core, "blast", color, 0.9, 0.28, Math.min(3.5, r * 0.35));
      core.mesh.position.copy(pos);
    }
    const ring = beginFx(true);
    if (ring) {
      armFx(ring, "ring", 0xffffff, 0.75, 0.24, Math.min(4, r * 0.4));
      ring.mesh.position.copy(pos);
      ring.mesh.rotation.x = Math.PI / 2;
    }
    const bits = r > 5 ? 6 : 4;
    for (let i = 0; i < bits; i++) {
      const bit = beginFx(false);
      if (!bit) break;
      armFx(bit, "bit", color, 0.85, 0.22 + Math.random() * 0.1, null);
      bit.mesh.position.copy(pos);
      bit.useVel = true;
      bit.vel.set(Math.random() - 0.5, Math.random() * 0.7 + 0.1, Math.random() - 0.5);
      if (bit.vel.lengthSq() < 0.01) bit.vel.set(0, 1, 0);
      bit.vel.normalize().multiplyScalar(5 + Math.random() * 6);
    }
  }

  function explode(pos, radius, color, damage, owner, knock, cause) {
    audio.explode(radius / 6);
    if (damage && world && RA.blastHitch) RA.blastHitch(world, pos, radius, owner);
    if (damage) radiusDamage(pos, radius, damage, owner, knock || 10, cause);
    if (player && player.pos.distanceTo(pos) < radius + 8) {
      shake = Math.max(shake, Math.min(0.22, radius * 0.03));
    }
    burstFx(pos, radius, color);
  }

  function tracer(from, to, color, width, life) {
    tmp.copy(to).sub(from);
    const len = tmp.length();
    if (len < 0.2 || !isFinite(len)) return;
    const slot = beginFx(false);
    if (!slot) return;
    const w = width || 0.02;
    armFx(slot, "streak", color, 0.9, life || 0.07, null);
    // The shared cylinder is 1 tall on local Y. Scale that axis to the shot
    // length, then aim local Y along the shot. Aiming local X left a vertical streak flat.
    fxDir.copy(tmp).multiplyScalar(1 / len);
    slot.mesh.scale.set(w, len, w);
    slot.mesh.position.copy(from).addScaledVector(fxDir, len * 0.5);
    slot.mesh.quaternion.setFromUnitVectors(cylUp, fxDir);
  }

  function beam(from, to, color, width, life) {
    tracer(from, to, 0xffffff, (width || 0.05) * 0.35, life || 0.12);
    tracer(from, to, color, width || 0.05, (life || 0.12) * 1.1);
  }

  function muzzleFlash(pos, color, scale) {
    const core = beginFx(false);
    if (core) {
      armFx(core, "flash", 0xffffff, 1, 0.05, 0.8);
      core.mesh.position.copy(pos);
    }
    const flare = beginFx(false);
    if (flare) {
      armFx(flare, "flare", color, 0.85, 0.07, 1.1 * (scale || 1));
      flare.mesh.position.copy(pos);
    }
  }

  function waveFx(origin, dir, color) {
    const slot = beginFx(false);
    if (!slot) return;
    armFx(slot, "wave", color, 0.9, 0.12, 1.8);
    slot.mesh.position.copy(origin).addScaledVector(dir, 1.1);
    tmp2.copy(origin).add(dir);
    slot.mesh.lookAt(tmp2);
  }

  function moteFx(pos, color, nova) {
    const slot = beginFx(false);
    if (!slot) return;
    armFx(slot, nova ? "nova" : "mote", color, 0.75, 0.14, 0.6);
    slot.mesh.position.copy(pos);
  }

  function rayActors(origin, dir, maxDist, skip) {
    let best = maxDist, who = null;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (a === skip || a.dead) continue;
      if (skip && skip.team != null && a.team === skip.team) continue;
      const min = boxMin.set(a.pos.x - a.radius, a.pos.y, a.pos.z - a.radius);
      const max = boxMax.set(a.pos.x + a.radius, a.pos.y + a.height, a.pos.z + a.radius);
      const smin = { x: min.x, y: min.y, z: min.z };
      const smax = { x: max.x, y: max.y, z: max.z };
      const hit = RA.raycastWorld(origin, dir, best, [{ min: smin, max: smax }]);
      if (hit && hit.dist < best) {
        best = hit.dist;
        who = a;
      }
    }
    return who ? { actor: who, dist: best } : null;
  }

  function aimRocket(mesh, dir) {
    const len = dir.length();
    if (len < 1e-5) return;
    aimDir.copy(dir).multiplyScalar(1 / len);
    // The nose cone points along local -Z. lookAt would aim the fins.
    mesh.quaternion.setFromUnitVectors(noseBack, aimDir);
  }

  function spawnProj(kind, origin, dir, owner, extra) {
    extra = extra || {};
    const color = extra.color || 0xffaa33;
    const mesh = RA.buildProjectileMesh(kind);
    mesh.position.copy(origin);
    if (kind === "rocket") aimRocket(mesh, dir);
    else mesh.lookAt(origin.clone().add(dir));
    scene.add(mesh);
    const p = {
      kind, owner, mesh,
      pos: origin.clone(),
      vel: dir.clone().multiplyScalar(extra.speed || 24),
      damage: extra.damage || 40,
      radius: extra.radius || 3,
      life: extra.life || 4,
      sticky: extra.sticky || false,
      rest: false,
      color,
      combo: extra.combo || false,
      cause: extra.cause || kind,
      trailT: 0,
      arc: !!extra.arc,
    };
    projectiles.push(p);
    return p;
  }

  // A clean shot lands with probability skill.acc. Otherwise the aim is off by about skill.spread radians.
  function applyBotAim(dir) {
    const skill = RA.SKILL[settings.skill] || RA.SKILL.skilled;
    if (!(skill.spread > 0) || Math.random() < skill.acc) return;
    const yaw = (Math.random() * 2 - 1) * skill.spread;
    const pitch = (Math.random() * 2 - 1) * skill.spread;
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const x = dir.x * cy + dir.z * sy;
    const z = -dir.x * sy + dir.z * cy;
    dir.x = x;
    dir.z = z;
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const h = Math.hypot(dir.x, dir.z);
    const y = dir.y * cp + h * sp;
    const nh = h * cp - dir.y * sp;
    if (h > 1e-8) {
      dir.x *= nh / h;
      dir.z *= nh / h;
    }
    dir.y = y;
    if (dir.lengthSq() > 1e-8) dir.normalize();
  }

  function tryFire(actor, alt) {
    if (actor.dead || actor.fireCd > 0) return;
    const w = RA.weaponById[actor.weapon];
    if (!w) return;
    let ammo = actor.loadout[actor.weapon];
    if (ammo == null || ammo <= 0) {
      if (actor.weapon !== "enforcer" && actor.loadout.enforcer > 0) {
        actor.weapon = "enforcer";
        if (actor.isPlayer) rebuildViewmodel();
      } else if (actor.weapon !== "gauntlet" && actor.loadout.gauntlet > 0) {
        actor.weapon = "gauntlet";
        if (actor.isPlayer) rebuildViewmodel();
      }
      return;
    }
    if (w.id === "stinger") {
      if ((actor.spin || 0) < w.spin * 0.7) return;
    }
    if (w.charge && !alt && settings.mut !== "instagib") {
      if ((actor.charge || 0) < w.charge) return;
      actor.charge = 0;
    }

    if (ammo !== Infinity) actor.loadout[actor.weapon] = ammo - 1;
    actor.fireCd = alt ? (w.altRate || w.rate) : w.rate;
    if (actor.isPlayer) {
      viewRecoil = 0.1 + (w.id === "shard" || w.id === "rocket" || w.id === "nova" || w.id === "rail" ? 0.12 : 0);
      if (w.id === "gauntlet") viewRecoil = 0.18;
      audio.shot(w.id === "shock" && alt ? "orb" : w.id);
      audio.chargeStop();
      charging = false;
      if (viewGroup && viewGroup.userData.mesh) {
        const mesh = w.id === "enforcer" ? viewFireMesh() : viewGroup.userData.mesh;
        const mz = mesh.userData.muzzle.clone();
        mesh.localToWorld(mz);
        muzzleFlash(mz, w.color, w.id === "nova" || w.id === "shard" ? 1.6 : 1);
      }
    } else {
      RA.eyePos(actor, tmp);
      muzzleFlash(tmp.addScaledVector(RA.lookDir(actor.yaw, actor.pitch, tmp2), 0.8), w.color, 0.7);
    }

    RA.eyePos(actor, eye);
    RA.lookDir(actor.yaw, actor.pitch, look);
    if (!actor.isPlayer) applyBotAim(look);
    eye.addScaledVector(look, 0.4);

    if (w.melee) {
      waveFx(eye, look, w.color);
      const hit = rayActors(eye, look, w.range, actor);
      if (hit && hurt(hit.actor, alt ? w.altDamage : w.damage, actor, w.id)) {
        hit.actor.vel.addScaledVector(look, w.knock);
      }
      return;
    }

    if (w.id === "shock" && alt) {
      spawnProj("shockOrb", eye, look, actor, { color: 0xaa88ff, speed: w.orbSpeed, damage: w.altDamage, radius: 2.2, size: 0.18, combo: true, cause: "shock" });
      return;
    }
    if (w.id === "rocket") {
      spawnProj("rocket", eye, look, actor, {
        color: 0xff6622, speed: alt ? w.altSpeed : w.speed, damage: w.damage, radius: w.radius, size: 0.14, cause: "rocket", arc: !!alt,
      });
      return;
    }
    if (w.id === "sludge") {
      const dmg = alt ? w.altDamage : w.damage;
      spawnProj("sludge", eye, look.clone().add(new THREE.Vector3(0, alt ? 0.12 : 0.04, 0)).normalize(), actor, {
        color: 0x44ff66, speed: alt ? 12 : w.speed, damage: dmg, radius: alt ? 2.4 : 1.2, size: alt ? 0.22 : 0.1, sticky: true, life: 6, cause: "sludge",
      });
      return;
    }
    if (w.id === "nova") {
      spawnProj("nova", eye, look, actor, { color: 0xffe08a, speed: w.speed, damage: w.damage, radius: w.radius, size: 0.28, life: 8, cause: "nova" });
      if (actor.isPlayer) shake = Math.max(shake, 0.12);
      return;
    }
    if (w.id === "shard" && alt) {
      spawnProj("grenade", eye, look.clone().add(new THREE.Vector3(0, 0.18, 0)).normalize(), actor, {
        color: 0xf0a020, speed: w.grenadeSpeed || 18, damage: 70, radius: 3.4, size: 0.12, life: 3, cause: "shard",
      });
      return;
    }

    const pellets = w.pellets || 1;
    const spread = w.spread || 0;
    for (let i = 0; i < pellets; i++) {
      const d = look.clone();
      if (spread) {
        d.x += (Math.random() - 0.5) * spread;
        d.y += (Math.random() - 0.5) * spread;
        d.z += (Math.random() - 0.5) * spread;
        d.normalize();
      }
      const range = w.range || 80;
      const worldHit = RA.raycastWorld(eye, d, range, world.solids);
      const actHit = rayActors(eye, d, worldHit ? worldHit.dist : range, actor);

      let combo = false;
      if (w.id === "shock" && !alt) {
        let bestT = actHit ? actHit.dist : (worldHit ? worldHit.dist : range);
        let orb = null, orbIndex = -1;
        for (let k = 0; k < projectiles.length; k++) {
          const p = projectiles[k];
          if (!p.combo) continue;
          tmp.copy(p.pos).sub(eye);
          const t = tmp.dot(d);
          if (t < 0 || t >= bestT) continue;
          const closest = eye.clone().addScaledVector(d, t);
          if (closest.distanceTo(p.pos) < 0.45) {
            bestT = t;
            orb = p;
            orbIndex = k;
          }
        }
        if (orb) {
          explode(orb.pos, 4.5, 0xcc88ff, 140, actor, 12, "shock");
          audio.combo();
          if (actor.isPlayer) announce("SHOCK COMBO");
          dropProjectile(orb);
          projectiles.splice(orbIndex, 1);
          combo = true;
        }
      }
      if (combo) continue;

      const end = hitPos.copy(eye).addScaledVector(d, actHit ? actHit.dist : worldHit ? worldHit.dist : range);
      if (w.id === "shock" || w.id === "rail") beam(eye, end, w.color, w.id === "rail" ? 0.09 : 0.045, w.id === "rail" ? 0.2 : 0.1);
      else tracer(eye, end, w.color, w.id === "shard" ? 0.03 : 0.018, 0.06);
      if (actHit) {
        hurt(actHit.actor, alt && w.altDamage != null ? w.altDamage : w.damage, actor, w.id);
        spark(end, 0xffe14a);
      } else if (worldHit) {
        spark(end, w.color);
        if (worldHit.solid.hitch && RA.dropHitch) RA.dropHitch(worldHit.solid, actor);
        if (worldHit.solid.fieldSwitch) tryField(true, worldHit.solid.fieldSwitch);
      }
    }
  }

  function spark(pos, color) {
    for (let i = 0; i < 3; i++) {
      const slot = beginFx(false);
      if (!slot) return;
      armFx(slot, "spark", color, 1, 0.1 + Math.random() * 0.08, null);
      slot.mesh.position.copy(pos);
      slot.useVel = true;
      slot.vel.set(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.5);
      if (slot.vel.lengthSq() < 1e-8) slot.vel.set(0, 1, 0);
      slot.vel.normalize().multiplyScalar(5 + Math.random() * 6);
    }
  }

  function pushDmg(target, amount, killed) {
    const layer = $("dmg-layer");
    if (!layer || !target) return;
    const el = document.createElement("div");
    el.className = "dmg-float" + (killed ? " kill" : "");
    el.textContent = String(Math.max(1, Math.round(amount)));
    layer.appendChild(el);
    const pos = target.pos.clone();
    pos.y += (target.height || 1.6) * 0.82;
    pos.x += (Math.random() - 0.5) * 0.4;
    pos.z += (Math.random() - 0.5) * 0.4;
    dmgFloats.push({ el: el, pos: pos, life: killed ? 0.85 : 0.62 });
    while (dmgFloats.length > 16) {
      const old = dmgFloats.shift();
      if (old.el.parentNode) old.el.remove();
    }
  }

  function flushChip() {
    if (chipActor && chipDmg >= 1) pushDmg(chipActor, chipDmg, false);
    chipDmg = 0;
    chipActor = null;
    chipT = 0;
  }

  function confirmHit(target, amount, killed) {
    hitMarkT = Math.max(hitMarkT, killed ? 0.36 : 0.2);
    const mark = $("hitmarker");
    mark.classList.add("show");
    if (killed) mark.classList.add("kill");
    $("crosshair").classList.add("hit");
    if (hitConfirmCd <= 0 || killed) {
      if (audio.hit) audio.hit(!!killed);
      hitConfirmCd = 0.05;
    }
    if (killed) {
      const total = amount + (chipActor === target ? chipDmg : 0);
      if (chipActor === target) { chipDmg = 0; chipActor = null; chipT = 0; }
      pushDmg(target, total, true);
      return;
    }
    if (amount < 4) {
      if (chipActor && chipActor !== target) flushChip();
      chipActor = target;
      chipDmg += amount;
      chipT = 0.22;
      return;
    }
    pushDmg(target, amount, false);
  }

  function updateDmgFloats(dt) {
    hitConfirmCd = Math.max(0, hitConfirmCd - dt);
    if (chipT > 0) {
      chipT -= dt;
      if (chipT <= 0) flushChip();
    }
    if (hitMarkT > 0) {
      hitMarkT -= dt;
      if (hitMarkT <= 0) {
        $("hitmarker").classList.remove("show", "kill");
        $("crosshair").classList.remove("hit");
      }
    }
    const w = window.innerWidth;
    const h = window.innerHeight;
    camera.getWorldDirection(tmp2);
    for (let i = dmgFloats.length - 1; i >= 0; i--) {
      const f = dmgFloats[i];
      f.life -= dt;
      f.pos.y += dt * 1.15;
      if (f.life <= 0) {
        if (f.el.parentNode) f.el.remove();
        dmgFloats.splice(i, 1);
        continue;
      }
      const dx = f.pos.x - camera.position.x;
      const dy = f.pos.y - camera.position.y;
      const dz = f.pos.z - camera.position.z;
      if (dx * tmp2.x + dy * tmp2.y + dz * tmp2.z <= 0.15) {
        f.el.style.opacity = "0";
        continue;
      }
      tmp.copy(f.pos).project(camera);
      const x = (tmp.x * 0.5 + 0.5) * w;
      const y = (-tmp.y * 0.5 + 0.5) * h;
      f.el.style.opacity = String(Math.min(1, f.life * 2.4));
      f.el.style.transform = "translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) translate(-50%,-120%)";
    }
  }

  function causeLabel(kind) {
    if (kind === "explode") return "BLAST";
    if (kind === "fall") return "FALL";
    if (kind === "lava") return "LAVA";
    if (kind === "bog") return "BOG";
    if (kind === "core") return "CORE";
    if (kind === "vent") return "VENT";
    if (kind === "void") return "VOID";
    if (kind === "shockOrb") return "SHOCK LANCE";
    if (kind === "grenade") return "SHARD CANNON";
    if (kind === "hoist") return "HOIST";
    if (kind === "belt") return "BELT";
    if (kind === "gantry") return "GANTRY";
    const w = kind && RA.weaponById[kind];
    return w ? w.name : "BLAST";
  }

  function paintDirection(attacker) {
    if (!attacker || attacker === player) {
      for (let i = 0; i < 8; i++) dirHits[i] = Math.max(dirHits[i], 0.9);
      return;
    }
    const dx = attacker.pos.x - player.pos.x;
    const dz = attacker.pos.z - player.pos.z;
    if (dx * dx + dz * dz < 0.04) {
      for (let i = 0; i < 8; i++) dirHits[i] = Math.max(dirHits[i], 0.9);
      return;
    }
    const yaw = player.yaw;
    const fwd = dx * -Math.sin(yaw) + dz * -Math.cos(yaw);
    const right = dx * Math.cos(yaw) + dz * -Math.sin(yaw);
    let sector = Math.round(Math.atan2(right, fwd) / (Math.PI / 4));
    sector = ((sector % 8) + 8) % 8;
    dirHits[sector] = 1;
    dirHits[(sector + 1) % 8] = Math.max(dirHits[(sector + 1) % 8], 0.5);
    dirHits[(sector + 7) % 8] = Math.max(dirHits[(sector + 7) % 8], 0.5);
  }

  function registerHit(healthLost, incoming, attacker, kind) {
    const tick = kind === "lava" || kind === "sludge" || kind === "core";
    const sev = Math.max(healthLost, incoming * 0.4);
    hitFlash = Math.max(hitFlash, Math.min(1, 0.48 + sev / 62));
    shake = Math.max(shake, Math.min(0.36, 0.07 + sev / 150));
    healthPunch = Math.max(healthPunch, 0.28);
    paintDirection(attacker);
    if (tick && hitUiCd > 0) return;
    hitUiCd = tick ? 0.2 : 0;
    audio.hurt(sev);
    const who = attacker && attacker !== player ? attacker.name : "";
    const lost = Math.max(1, Math.round(healthLost || incoming));
    $("hit-callout").textContent = (who ? who + "   ·   " : "") + causeLabel(kind) + "    −" + lost;
    calloutT = 0.9;
  }

  function clearHitUi() {
    hitFlash = 0;
    calloutT = 0;
    healthPunch = 0;
    hitUiCd = 0;
    for (let i = 0; i < 8; i++) dirHits[i] = 0;
    const flash = $("hurt-flash");
    const call = $("hit-callout");
    const vig = $("hurt-vignette");
    hitMarkT = 0;
    hitConfirmCd = 0;
    flushChip();
    while (dmgFloats.length) {
      const old = dmgFloats.pop();
      if (old.el.parentNode) old.el.remove();
    }
    const mark = $("hitmarker");
    if (mark) mark.classList.remove("show", "kill");
    $("crosshair").classList.remove("hit");
    if (flash) flash.style.opacity = "0";
    if (call) call.style.opacity = "0";
    if (vig) vig.style.opacity = "0";
    const nodes = $("damage-dir") && $("damage-dir").children;
    if (nodes) for (let i = 0; i < nodes.length; i++) nodes[i].style.opacity = "0";
  }

  // World kinds that are charged to the victim still have to beat YOURSELF.
  // Lava passes the victim as the attacker, so the self check used to hide THE PIT.
  function deathWho(atk, kind, self) {
    if (atk && atk !== self) return atk.name;
    if (kind === "lava") return "THE PIT";
    if (kind === "bog") return "THE BOG";
    if (atk === self) return "YOURSELF";
    if (kind === "core") return "THE CORE";
    if (kind === "vent") return "THE FIELD";
    if (kind === "void") return "THE VOID";
    if (kind === "fall") return "THE FALL";
    if (kind === "hoist") return "THE HOIST";
    if (kind === "belt") return "THE BELT";
    if (kind === "gantry") return "THE GANTRY";
    return "THE ARENA";
  }

  function feedKiller(attacker, target, kind) {
    if (attacker && attacker !== target) return attacker.name;
    if (kind === "lava") return "THE PIT";
    if (kind === "bog") return "THE BOG";
    if (attacker === target) return attacker.name;
    return "THE ARENA";
  }

  function deathCamActor(atk, self) {
    return atk && atk !== self ? atk : null;
  }

  // Same yaw as the play camera: yaw 0 looks down -Z. Pitch stays off the
  // straight up/down pole so the view cannot tumble.
  function aimYawPitch(dx, dy, dz, fallbackYaw) {
    const horiz = Math.hypot(dx, dz);
    const pitch = Math.max(-1.15, Math.min(1.15, Math.atan2(dy, Math.max(horiz, 1e-4))));
    const yaw = horiz > 0.05 ? Math.atan2(-dx, -dz) : fallbackYaw;
    return { yaw: yaw, pitch: pitch };
  }

  // One sample from the killer's eyes, aimed at where you fell. Later turns
  // and steps do not move this card. A dead shooter has no sample.
  function armKillerView(atk, self, eye, held) {
    const actor = deathCamActor(atk, self);
    if (!actor || actor.dead) return null;
    RA.eyePos(actor, eye);
    held.x = eye.x;
    held.y = eye.y;
    held.z = eye.z;
    const aim = aimYawPitch(self.pos.x - eye.x, self.pos.y + 1.2 - eye.y, self.pos.z - eye.z, actor.yaw);
    held.yaw = aim.yaw;
    held.pitch = aim.pitch;
    return actor;
  }

  function openDeath(atk, kind) {
    playerDown = 0;
    mouseDown = false;
    mouse2 = false;
    zooming = false;
    calloutT = 0;
    player.charge = 0;
    if (charging) { audio.chargeStop(); charging = false; }
    const who = deathWho(atk, kind, player);
    $("death-kicker").textContent = "YOU DIED";
    $("death-who").textContent = who;
    $("death-how").textContent = causeLabel(kind);
    $("death-card").classList.remove("hidden");
    $("death-card").style.opacity = "0";
    $("death-bar").firstElementChild.style.transform = "scaleX(1)";
    deathKiller = armKillerView(atk, player, deathEye, deathHeld);
    if (deathKiller) {
      if (deathKiller.marine) deathKiller.marine.root.visible = false;
      $("death-card").classList.add("killcam");
    } else {
      $("death-card").classList.remove("killcam");
    }
    $("crosshair").classList.remove("on");
    hitFlash = 1;
    shake = Math.max(shake, 0.42);
    audio.playerDown();
  }

  function closeDeath() {
    if (deathKiller && deathKiller.marine && !deathKiller.dead) deathKiller.marine.root.visible = true;
    deathKiller = null;
    playerDown = 0;
    $("death-card").classList.remove("killcam");
    $("death-card").classList.add("hidden");
    $("death-dim").style.opacity = "0";
    if (viewGroup) viewGroup.visible = true;
    if (state === "play") $("crosshair").classList.add("on");
  }

  function updateHitFeedback(dt) {
    hitFlash = Math.max(0, hitFlash - dt * 2.6);
    calloutT = Math.max(0, calloutT - dt);
    healthPunch = Math.max(0, healthPunch - dt);
    hitUiCd = Math.max(0, hitUiCd - dt);
    $("hurt-flash").style.opacity = String(hitFlash);
    $("hit-callout").style.opacity = String(Math.min(1, calloutT * 2.2));
    const nodes = $("damage-dir").children;
    for (let i = 0; i < 8; i++) {
      dirHits[i] = Math.max(0, dirHits[i] - dt * 1.35);
      nodes[i].style.opacity = String(Math.min(1, dirHits[i]));
    }
    let low = 0;
    if (player && !player.dead) {
      if (player.health < 45) low = (45 - player.health) / 70;
      if (player.health <= 25) low += 0.12 + Math.sin(clock.elapsedTime * 8) * 0.08;
    }
    $("hurt-vignette").style.opacity = String(Math.min(0.85, low));
  }

  function updateDeath() {
    if (!player || !player.dead) return;
    const left = Math.max(0, player.respawn);
    playerDown = PLAYER_DOWN - left;
    const u = Math.min(1, playerDown / PLAYER_DOWN);
    const dim = deathKiller ? 0.22 + u * 0.12 : 0.18 + u * 0.7;
    $("death-dim").style.opacity = String(dim);
    $("death-card").style.opacity = String(Math.min(1, playerDown / 0.28));
    $("death-card").style.transform = "translate(-50%, calc(-50% + " + ((1 - Math.min(1, playerDown / 0.35)) * 18) + "px))";
    $("death-bar").firstElementChild.style.transform = "scaleX(" + (1 - u).toFixed(4) + ")";
  }

  function hurt(target, amount, attacker, kind) {
    if (!target || target.dead || amount <= 0) return false;
    if (target.spawnProtect > 0 && attacker !== target) return false;
    if (attacker && attacker !== target && attacker.team != null && attacker.team === target.team) return false;
    let dmg = amount;
    if (settings.mut === "instagib" && kind === "rail") {
      target.armor = 0;
      dmg = target.health;
    }
    if (target.armor > 0) {
      const soak = Math.min(target.armor, dmg * 0.55);
      target.armor -= soak;
      dmg -= soak;
    }
    target.health -= dmg;
    target.lastHurt = target.isPlayer ? 0.25 : 0.34;
    const killed = target.health <= 0;
    if (target.isPlayer) registerHit(dmg, amount, attacker, kind);
    else if (attacker && attacker.isPlayer) confirmHit(target, dmg > 0.5 ? dmg : amount, killed);
    if (killed) kill(target, attacker, kind);
    return true;
  }

  function teamFrags(team) {
    let n = 0;
    for (let i = 0; i < actors.length; i++) {
      if (actors[i].team === team) n += actors[i].frags;
    }
    return n;
  }

  function fragLimitReached() {
    if (settings.mode === "ctf") return false;
    if (settings.mode === "tdm") return teamFrags(0) >= matchLimit || teamFrags(1) >= matchLimit;
    for (let i = 0; i < actors.length; i++) {
      if (actors[i].frags >= matchLimit) return true;
    }
    return false;
  }

  function kill(target, attacker, kind) {
    if (target.flag) dropFlag(target);
    dropHeldWeapon(target);
    target.dead = true;
    target.health = 0;
    target.deaths++;
    target.respawn = target.isPlayer ? PLAYER_DOWN : 2.1;
    target.spree = 0;
    target.vel.set(0, 4, 0);
    if (target.isPlayer) openDeath(attacker, kind);
    else audio.die();
    explode(target.pos.clone().add(new THREE.Vector3(0, 1, 0)), 1.6, target.color, 0, target, 0);
    if (target.marine) target.marine.root.visible = false;

    let atk = attacker && attacker !== target ? attacker : null;
    if (atk) {
      atk.frags++;
      atk.spree++;
      if (atk.spree === 3) announce(atk.name + " IS RAMPAGING", true);
      if (atk.spree === 5) announce(atk.name + " IS GODLIKE", true);
      if (!firstBlood && actors.filter((a) => a.frags > 0).length === 1 && atk.frags === 1) {
        firstBlood = true;
        announce("FIRST BLOOD");
      }
    } else if (attacker === target) {
      // A kill charged to the victim costs a frag. Lava is recorded that way, so the pit does too.
      target.frags--;
    }
    const an = feedKiller(attacker, target, kind);
    const you = (atk && atk.isPlayer) || target.isPlayer;
    let tag = "";
    if (kind === "explode") tag = "  [blast]";
    else if (kind === "core") tag = "  [core]";
    else if (kind === "vent") tag = "  [vent]";
    else if (kind === "hoist") tag = "  [hoist]";
    else if (kind === "belt") tag = "  [belt]";
    else if (kind === "gantry") tag = "  [gantry]";
    feed("<b>" + an + "</b>  fragged  <b>" + target.name + "</b>" + tag, you);
  }

  function respawn(a) {
    a.charge = 0;
    a.spin = 0;
    a.flag = null;
    a.ventT = 0;
    a.lift = null;
    applySpawnLoadout(a);
    placeActor(a);
    if (a.isPlayer) {
      closeDeath();
      $("pickup-flash").style.opacity = "0.85";
      rebuildViewmodel();
    }
    if (a.marine && !a.isPlayer) {
      a.marine.root.visible = true;
      swapBotGun(a);
    }
  }

  function clearGunHold(hold) {
    if (!hold) return;
    for (let i = hold.children.length - 1; i >= 0; i--) {
      const child = hold.children[i];
      if (!child.userData || !child.userData.weaponId) continue;
      releaseGeos(child);
      hold.remove(child);
    }
  }

  function swapBotGun(bot) {
    if (!bot.marine) return;
    clearGunHold(bot.marine.gunHold);
    clearGunHold(bot.marine.gunHoldLeft);
    const wm = RA.buildWeaponMesh(bot.weapon, "world");
    wm.rotation.set(0.5, 0.15, 0);
    bot.marine.gunHold.add(wm);
    castSun(wm);
    bot.worldGun = wm;
    const dual = dualEnforcers(bot);
    bot.marine.pose.dual = dual;
    bot.worldGunLeft = null;
    if (dual && bot.marine.gunHoldLeft) {
      const left = RA.buildWeaponMesh("enforcer", "world");
      left.rotation.set(0.5, -0.15, 0);
      bot.marine.gunHoldLeft.add(left);
      castSun(left);
      bot.worldGunLeft = left;
    }
  }

  function endMatch() {
    if (state !== "play") return;
    state = "results";
    matchOver = false;
    if (charging) { audio.chargeStop(); charging = false; }
    keys = {};
    mouseDown = false;
    mouse2 = false;
    zooming = false;
    shake = 0;
    if (player) player.charge = 0;
    if (camera) {
      camera.fov = 80;
      camera.updateProjectionMatrix();
    }
    nativeMsg("release");
    document.exitPointerLock && document.exitPointerLock();
    document.body.classList.remove("playing");
    $("crosshair").classList.remove("on");
    $("hud").classList.add("hidden");
    $("scoreboard").classList.add("hidden");
    $("pause").classList.add("hidden");
    $("results").classList.remove("hidden");
    closeDeath();
    clearHitUi();
    const ranked = actors.slice().sort((a, b) => b.frags - a.frags || a.deaths - b.deaths);
    if (settings.mode === "ctf") {
      const blue = teamCaps[0], red = teamCaps[1];
      $("results-title").textContent = blue > red ? "YOU WIN" : red > blue ? "RED WINS" : "DRAW";
      const lines = ["BLUE " + blue + "  ·  RED " + red];
      ranked.sort((a, b) => (a.team - b.team) || ((b.caps || 0) - (a.caps || 0)) || (b.frags - a.frags));
      for (let i = 0; i < ranked.length; i++) {
        const a = ranked[i];
        lines.push((a.team === 1 ? "RED" : "BLUE") + "  " + a.name + " — " + (a.caps || 0) + " caps / " + a.frags + " frags");
      }
      $("results-table").innerHTML = lines.join("<br/>");
    } else if (settings.mode === "tdm") {
      const blue = teamFrags(0), red = teamFrags(1);
      $("results-title").textContent = blue > red ? "YOU WIN" : red > blue ? "RED WINS" : "DRAW";
      const lines = ["BLUE " + blue + "  ·  RED " + red];
      ranked.sort((a, b) => (a.team - b.team) || (b.frags - a.frags) || (a.deaths - b.deaths));
      for (let i = 0; i < ranked.length; i++) {
        const a = ranked[i];
        lines.push((a.team === 1 ? "RED" : "BLUE") + "  " + a.name + " — " + a.frags + " frags / " + a.deaths + " deaths");
      }
      $("results-table").innerHTML = lines.join("<br/>");
    } else {
      const win = ranked[0];
      $("results-title").textContent = win.isPlayer ? "YOU WIN" : win.name + " WINS";
      $("results-table").innerHTML = ranked.map((a, i) =>
        (i + 1) + ". " + a.name + " — " + a.frags + " frags / " + a.deaths + " deaths"
      ).join("<br/>");
    }
  }

  function projFalls(p) {
    if (p.kind === "nova" || p.kind === "shockOrb") return false;
    if (p.kind === "rocket") return !!p.arc;
    return true;
  }

  // The outward face the grenade is moving into. raycastWorld has no normal.
  function outwardNormal(hit, solid, vel, out) {
    const cand = [
      { gap: Math.abs(hit.x - solid.min.x), x: -1, y: 0, z: 0 },
      { gap: Math.abs(hit.x - solid.max.x), x: 1, y: 0, z: 0 },
      { gap: Math.abs(hit.y - solid.min.y), x: 0, y: -1, z: 0 },
      { gap: Math.abs(hit.y - solid.max.y), x: 0, y: 1, z: 0 },
      { gap: Math.abs(hit.z - solid.min.z), x: 0, y: 0, z: -1 },
      { gap: Math.abs(hit.z - solid.max.z), x: 0, y: 0, z: 1 },
    ];
    let best = null;
    let bestInto = null;
    for (let i = 0; i < cand.length; i++) {
      const c = cand[i];
      const approach = vel.x * c.x + vel.y * c.y + vel.z * c.z;
      if (approach < -1e-4 && (!bestInto || c.gap < bestInto.gap)) bestInto = c;
      if (!best || c.gap < best.gap) best = c;
    }
    const n = bestInto || best;
    return out.set(n.x, n.y, n.z);
  }

  function bounceGrenade(p, hit, solid) {
    const n = outwardNormal(hit, solid, p.vel, bounceN);
    const vn = p.vel.x * n.x + p.vel.y * n.y + p.vel.z * n.z;
    if (vn < 0) {
      p.vel.x -= 2 * vn * n.x;
      p.vel.y -= 2 * vn * n.y;
      p.vel.z -= 2 * vn * n.z;
    }
    p.vel.multiplyScalar(n.y > 0.5 ? 0.42 : 0.62);
    if (n.y > 0.5 && p.vel.y < 1.6) p.vel.y = 0;
    p.pos.copy(hit).addScaledVector(n, 0.05);
    p.mesh.position.copy(p.pos);
    if (p.vel.lengthSq() > 0.2) {
      tmp2.copy(p.pos).add(p.vel);
      p.mesh.lookAt(tmp2);
    }
  }

  function updateProjectiles(dt) {
    for (let i = projectiles.length - 1; i >= 0; i--) {
      const p = projectiles[i];
      p.life -= dt;
      if (!p.rest) {
        const fallG = settings.mut === "lowg" ? 12 * LOW_G : 12;
        if (projFalls(p)) p.vel.y -= fallG * dt;
        nextPos.copy(p.pos).addScaledVector(p.vel, dt);
        shotDir.copy(nextPos).sub(p.pos);
        const dist = shotDir.length();
        if (dist > 0) shotDir.multiplyScalar(1 / dist);
        else shotDir.copy(down);
        const hitW = RA.raycastWorld(p.pos, shotDir, dist + 0.1, world.solids);
        const hitA = rayActors(p.pos, shotDir, hitW ? hitW.dist : dist + 0.1, p.owner);
        if (hitA) {
          if (p.sticky && p.kind === "sludge") {
            hurt(hitA.actor, p.damage, p.owner, p.kind);
          } else {
            explode(hitA.actor.pos.clone().add(new THREE.Vector3(0, 1, 0)), p.radius, p.color, p.damage, p.owner, 11, p.cause);
          }
          dropProjectile(p);
          projectiles.splice(i, 1);
          continue;
        }
        if (hitW) {
          hitPos.copy(p.pos).addScaledVector(shotDir, hitW.dist);
          if (p.sticky) {
            p.rest = true;
            p.pos.copy(hitPos);
            p.vel.set(0, 0, 0);
            p.mesh.position.copy(p.pos);
          } else if (p.kind === "grenade") {
            bounceGrenade(p, hitPos, hitW.solid);
          } else {
            if (hitW.solid.fieldSwitch && p.owner) tryField(true, hitW.solid.fieldSwitch);
            explode(hitPos, p.radius, p.color, p.damage, p.owner, 11, p.cause);
            dropProjectile(p);
            projectiles.splice(i, 1);
            continue;
          }
        } else {
          p.pos.copy(nextPos);
          p.mesh.position.copy(p.pos);
          if (p.kind === "rocket") aimRocket(p.mesh, p.vel);
          else if (p.vel.lengthSq() > 0.2) {
            tmp2.copy(p.pos).add(p.vel);
            p.mesh.lookAt(tmp2);
          }
        }
      } else {
        for (let k = 0; k < actors.length; k++) {
          const a = actors[k];
          if (a.dead) continue;
          // Primary globs are 1.2 and alt globs are 2.4. A flat 1.1 left the alt puddle short of its own radius.
          if (a.pos.distanceTo(p.pos) < p.radius) {
            hurt(a, p.damage * dt * 3, p.owner, "sludge");
          }
        }
      }
      if (!p.rest && (p.kind === "rocket" || p.kind === "nova" || p.kind === "shockOrb")) {
        p.trailT = (p.trailT || 0) - dt;
        if (p.trailT <= 0) {
          p.trailT = p.kind === "shockOrb" ? 0.07 : 0.04;
          moteFx(p.pos, p.color, p.kind === "nova");
        }
      }
      if (p.kind === "shockOrb" && p.mesh) {
        const s = 1 + Math.sin(clock.elapsedTime * 12) * 0.15;
        p.mesh.scale.setScalar(s);
      }
      if (p.life <= 0) {
        if (!p.sticky) explode(p.pos, p.radius, p.color, p.damage, p.owner, 8, p.cause);
        dropProjectile(p);
        projectiles.splice(i, 1);
      }
    }
  }

  function shouldWarnItem(p, before) {
    if (!p || p.suppressed || p.warned || p.alive) return false;
    if (!RA.raceItem(p.type)) return false;
    return before > 1 && p.timer <= 1 && p.timer > 0;
  }

  function paintItemWarn(p) {
    if (!p.plate) return;
    if (!p.warned || p.alive) {
      p.plate.material.opacity = 0;
      if (p.lamp) p.lamp.intensity = 0;
      return;
    }
    const left = Math.max(0, Math.min(1, p.timer));
    const pulse = 0.4 + 0.6 * Math.abs(Math.sin(clock.elapsedTime * (7 + (1 - left) * 16)));
    p.plate.material.opacity = 0.35 + pulse * 0.65;
    if (p.lamp) p.lamp.intensity = 0.35 + pulse * 2.1;
  }

  function showItemWarn(type) {
    const name = type === "nova" ? "NOVA" : type === "mega" ? "MEGA" : "RAIL";
    $("center-msg").textContent = name;
    $("center-msg").style.opacity = "1";
    centerMsgT = 1.35;
    audio.itemSoon(type);
  }

  // A second Enforcer arms the other hand. The round count stays one pool.
  function takeWeaponPickup(a, weaponId, grant) {
    const w = RA.weaponById[weaponId];
    if (!w) return false;
    const cur = a.loadout[weaponId] || 0;
    const second = weaponId === "enforcer" && cur > 0 && (a.enforcers || 0) < 2;
    const room = cur < w.maxAmmo && grant > 0;
    if (!room && !second) return false;
    if (room) a.loadout[weaponId] = Math.min(w.maxAmmo, cur + grant);
    if (weaponId === "enforcer") {
      if ((a.enforcers || 0) < 1) a.enforcers = 1;
      if (second) a.enforcers = 2;
    }
    a.weapon = weaponId;
    return true;
  }

  function updatePickups(dt) {
    const list = world.livePickups || [];
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (!p.alive) {
        if (p.suppressed) continue;
        const before = p.timer;
        p.timer -= dt;
        if (shouldWarnItem(p, before)) {
          p.warned = true;
          showItemWarn(p.type);
          for (let a = 0; a < actors.length; a++) actors[a].thinkT = 0;
        }
        paintItemWarn(p);
        if (p.timer <= 0) {
          p.alive = true;
          p.warned = false;
          p.mesh.visible = true;
          paintItemWarn(p);
        }
        continue;
      }
      if (p.dropped) {
        p.age = (p.age || 0) + dt;
        if (p.age >= DROP_LIFE) {
          removeDropped(list, i);
          i--;
          continue;
        }
      }
      p.mesh.rotation.y += dt * 1.6;
      p.mesh.position.y = p.pos.y + Math.sin(clock.elapsedTime * 3 + i) * 0.12;
      for (let k = 0; k < actors.length; k++) {
        const a = actors[k];
        if (a.dead) continue;
        if (a.pos.distanceTo(p.mesh.position) > 1.15) continue;
        const def = RA.pickupDef[p.type];
        let took = false;
        if (def.kind === "weapon" && !(gunMutator() && def.weapon !== "rail")) {
          const w = RA.weaponById[def.weapon];
          const grant = p.dropped ? p.ammo : w.startAmmo;
          if (takeWeaponPickup(a, def.weapon, grant)) {
            took = true;
            if (a.isPlayer) rebuildViewmodel();
            else swapBotGun(a);
          }
        } else if (def.kind === "health" && a.health < def.max) {
          a.health = Math.min(def.max, a.health + def.amount);
          took = true;
        } else if (def.kind === "armor" && a.armor < def.max) {
          a.armor = Math.min(def.max, a.armor + def.amount);
          took = true;
        } else if (def.kind === "ammo") {
          const w = RA.weaponById[a.weapon];
          const curAmmo = a.loadout[a.weapon] || 0;
          const grant = w && w.boxAmmo;
          if (w && grant > 0 && w.maxAmmo !== Infinity && curAmmo < w.maxAmmo) {
            a.loadout[a.weapon] = Math.min(w.maxAmmo, curAmmo + grant);
            took = true;
          }
        }
        if (took) {
          if (a.isPlayer) {
            audio.pickup();
            $("pickup-flash").style.opacity = "1";
          }
          if (p.dropped) {
            removeDropped(list, i);
            i--;
          } else {
            p.alive = false;
            p.warned = false;
            p.timer = def.respawn;
            p.mesh.visible = false;
            paintItemWarn(p);
          }
          break;
        }
      }
    }
  }

  function updateFx(dt) {
    for (let i = fx.length - 1; i >= 0; i--) {
      const f = fx[i];
      f.life -= dt;
      const k = Math.max(0, f.life / f.max);
      if (f.useVel) {
        f.mesh.position.addScaledVector(f.vel, dt);
        f.vel.y -= 16 * dt;
      }
      if (f.grow != null) f.mesh.scale.setScalar(1 + (1 - k) * f.grow);
      f.mat.opacity = k;
      if (f.life <= 0) {
        retireFx(f);
        fx.splice(i, 1);
      }
    }
  }

  function dodge(dir) {
    if (!player.onGround || player.dead) return;
    const forward = dir === "w" ? 1 : dir === "s" ? -1 : 0;
    const strafe = dir === "d" ? 1 : dir === "a" ? -1 : 0;
    if (!forward && !strafe) return;
    RA.wishDir(player.yaw, forward, strafe, player.wish);
    player.vel.x = player.wish.x * 17.5;
    player.vel.z = player.wish.z * 17.5;
    player.vel.y = 5.2;
    player.onGround = false;
    audio.jump();
  }

  function fieldNear(actor, field) {
    if (!actor || !field || !field.sw) return false;
    const sw = field.sw;
    return Math.hypot(actor.pos.x - sw.x, actor.pos.z - sw.z) < 1.8 && Math.abs(actor.pos.y - sw.y) < 2.2;
  }

  function nearestFieldSwitch(actor) {
    const fields = RA.worldFields(world);
    let best = null;
    let bd = 1e9;
    for (let i = 0; i < fields.length; i++) {
      const field = fields[i];
      if (!fieldNear(actor, field)) continue;
      const sw = field.sw;
      const d = Math.hypot(actor.pos.x - sw.x, actor.pos.z - sw.z);
      if (d < bd) { bd = d; best = field; }
    }
    return best;
  }

  function toggleFieldNow(field) {
    const f = field && field.solid ? field : (world && world.field);
    if (!world || !f || fieldCd > 0) return false;
    fieldCd = 0.45;
    const down = RA.toggleField(world, f);
    announce(down ? "FIELD DOWN" : "FIELD UP");
    return true;
  }

  function tryField(byShot, field) {
    if (!world || fieldCd > 0) return;
    let f = field && field.solid ? field : null;
    if (!byShot) {
      if (!player || player.dead) return;
      f = nearestFieldSwitch(player);
      if (!f) return;
    } else if (!f) {
      f = world.field || null;
    }
    if (!f) return;
    toggleFieldNow(f);
  }

  RA.botUseField = function (actor, wantDown) {
    const f = actor && actor.fieldRef && actor.fieldRef.solid ? actor.fieldRef : (world && world.field);
    if (!actor || actor.dead || !f) return false;
    if (f.down === !!wantDown) return false;
    if (!fieldNear(actor, f)) return false;
    return toggleFieldNow(f);
  };

  function actorInBox(a, b) {
    const r = a.radius;
    const y0 = a.pos.y;
    const y1 = y0 + (a.height || 1.72);
    return a.pos.x + r > b.min.x && a.pos.x - r < b.max.x &&
      a.pos.z + r > b.min.z && a.pos.z - r < b.max.z &&
      y1 > b.min.y && y0 < b.max.y;
  }

  function updateShip(dt) {
    fieldCd = Math.max(0, fieldCd - dt);
    if (!world) return;
    const core = world.core;
    const fields = RA.worldFields(world);
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a || a.dead) {
        if (a) a.ventT = 0;
        continue;
      }
      if (core) {
        for (let c = 0; c < core.length; c++) {
          if (!actorInBox(a, core[c])) continue;
          const killAt = core[c].killY != null ? core[c].killY : -1.2;
          if (a.pos.y < killAt) kill(a, null, "core");
          else hurt(a, 36 * dt, null, "core");
          break;
        }
        if (a.dead) continue;
      }
      let venting = false;
      for (let f = 0; f < fields.length; f++) {
        const field = fields[f];
        if (!field || !field.down || !field.bay) continue;
        if (RA.fieldBlown(field, a.pos.x, a.pos.y, a.pos.z)) {
          kill(a, null, "vent");
          venting = false;
          break;
        }
        const bay = field.bay;
        const inBay = a.pos.x < bay.max.x && a.pos.x > bay.min.x &&
          a.pos.z > bay.min.z && a.pos.z < bay.max.z &&
          a.pos.y < bay.max.y && a.pos.y > bay.min.y;
        if (!inBay) continue;
        RA.fieldPush(a, field);
        venting = true;
      }
      if (a.dead) continue;
      if (!venting) {
        a.ventT = 0;
        continue;
      }
      a.ventT = (a.ventT || 0) + dt;
      if (a.ventT >= 2.4) kill(a, null, "vent");
    }
  }

  function updatePlayer(dt) {
    if (player.dead) return;
    player.crouch = !!keys.control;
    player.height = player.crouch ? RA.MOVE.CROUCH : RA.MOVE.HEIGHT;
    RA.wishFromKeys(keys, player.yaw, player.wish);
    if (keys.space && player.onGround) {
      player.vel.y = RA.MOVE.JUMP;
      player.onGround = false;
      audio.jump();
      keys.space = false;
    }
    const fall = player.vel.y;
    RA.moveActor(player, dt, world);
    if (player.justLanded) {
      audio.land();
      player.justLanded = false;
      if (fall < -20) hurt(player, (-fall - 20) * 4, player, "fall");
    }
    if (player.inLava) {
      const bog = player.lavaKind === "bog" || world.hazard === "bog";
      hurt(player, (bog ? 140 : 28) * dt, player, bog ? "bog" : "lava");
    }
    if (player.fell) kill(player, null, "void");

    const w = RA.weaponById[player.weapon];
    zooming = !!(w && w.zoom && mouse2);
    if (w && w.id === "stinger" && mouseDown) {
      player.spin = Math.min(w.spin, (player.spin || 0) + 3 * dt);
    }
    if (w && w.charge && mouseDown && settings.mut !== "instagib") {
      if (!charging) { audio.chargeStart(); charging = true; }
      player.charge = Math.min(w.charge, (player.charge || 0) + dt);
      audio.chargeUpdate(player.charge / w.charge);
      if (player.charge >= w.charge) tryFire(player, false);
    } else {
      if (charging) { audio.chargeStop(); charging = false; }
      player.charge = 0;
      if (mouseDown) tryFire(player, false);
    }
    if (mouse2 && w && !w.zoom) tryFire(player, true);
    if (!mouseDown) player.spin = Math.max(0, (player.spin || 0) - dt);
  }

  function updateActors(dt) {
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      a.fireCd = Math.max(0, a.fireCd - dt);
      a.spawnProtect = Math.max(0, a.spawnProtect - dt);
      a.lastHurt = Math.max(0, a.lastHurt - dt);
      if (a.marine && a.marine.flashMats) {
        const k = !a.dead && a.lastHurt > 0 ? Math.min(1, a.lastHurt / 0.2) : 0;
        for (let m = 0; m < a.marine.flashMats.length; m++) {
          const mat = a.marine.flashMats[m];
          mat.emissive.setRGB(k, k * 0.9, k * 0.75);
          mat.emissiveIntensity = k > 0 ? 1 : 0;
        }
      }
      if (a.dead) {
        a.respawn -= dt;
        if (a.respawn <= 0) respawn(a);
        continue;
      }
      if (a.health > 100) a.health = Math.max(100, a.health - MEGA_BLEED * dt);
      if (!a.isPlayer) {
        RA.updateBot(a, dt, world, actors, settings.skill, tryFire, settings.mut);
        RA.moveActor(a, dt, world);
        if (a.inLava) {
          const bog = a.lavaKind === "bog" || world.hazard === "bog";
          hurt(a, (bog ? 140 : 28) * dt, a, bog ? "bog" : "lava");
        }
        if (a.fell) kill(a, null, "void");
        if (a.marine) {
          a.marine.root.position.copy(a.pos);
          a.marine.root.rotation.y = a.yaw;
          const spd = Math.hypot(a.vel.x, a.vel.z);
          if (a.marine.animate) a.marine.animate(clock.elapsedTime, spd, a.onGround);
          a.marine.head.rotation.x = a.pitch * 0.4;
        }
        if (a.worldGun && a.marine && a.marine.pose && (a.weapon !== a.worldGun.userData.weaponId || dualEnforcers(a) !== a.marine.pose.dual)) swapBotGun(a);
      }
    }
  }

  function updateView(dt) {
    const fovTarget = zooming ? 38 : 92;
    camera.fov += (fovTarget - camera.fov) * Math.min(1, 10 * dt);
    camera.updateProjectionMatrix();
    const killCam = !!(player.dead && deathKiller);
    if (killCam) {
      if (deathKiller.marine) deathKiller.marine.root.visible = false;
      camera.position.set(deathHeld.x, deathHeld.y, deathHeld.z);
      camera.rotation.set(deathHeld.pitch, deathHeld.yaw, 0, "YXZ");
    } else {
      RA.eyePos(player, camera.position);
      camera.rotation.set(player.pitch, player.yaw, 0, "YXZ");
      if (player.dead) {
        const u = Math.min(1, playerDown / PLAYER_DOWN);
        camera.rotation.x -= u * 0.48;
        camera.rotation.z = u * 0.16;
        camera.position.y -= u * 0.62;
      }
    }
    if (!killCam && dt > 0 && shake > 0.001) {
      camera.position.x += (Math.random() - 0.5) * shake;
      camera.position.y += (Math.random() - 0.5) * shake;
      shake *= Math.exp(-dt * 10);
    } else shake = 0;
    viewRecoil = Math.max(0, viewRecoil - dt * 0.7);
    if (viewGroup) {
      if (player.dead && deathKiller) {
        viewGroup.visible = false;
      } else if (player.dead) {
        viewGroup.visible = true;
        const u = Math.min(1, playerDown / 0.45);
        viewGroup.position.set(0.3, -0.24 - u * 0.95, -0.48);
        viewGroup.rotation.set(0.04 + u * 1.15, 0.12, 0.02 + u * 0.35);
      } else {
        const spd = Math.hypot(player.vel.x, player.vel.z);
        bobT += dt * (player.onGround ? 8 + spd : 2);
        const bx = Math.sin(bobT) * 0.018 * Math.min(spd, 8);
        const by = Math.abs(Math.cos(bobT)) * 0.012 * Math.min(spd, 8);
        viewGroup.position.set(bx, by - viewRecoil * 0.4, viewRecoil * 0.3);
        viewGroup.rotation.set(-viewRecoil * 1.2, 0, 0);
      }
      const spin = viewGroup.userData.mesh && viewGroup.userData.mesh.getObjectByName("spin");
      if (spin) spin.rotation.z += dt * (8 + (player.spin || 0) * 20);
      const guns = viewGroup.userData.guns;
      if (guns) {
        for (let gi = 0; gi < guns.length; gi++) {
          const g = guns[gi];
          const kick = g.userData.kick || 0;
          if (g.userData.restZ != null) g.position.z = g.userData.restZ + kick;
          if (kick) g.userData.kick = Math.max(0, kick - dt * 0.5);
        }
      }
    }
  }

  const hudLast = {};
  function hudSet(id, val, prop) {
    prop = prop || "textContent";
    const key = id + "." + prop;
    if (hudLast[key] === val) return;
    hudLast[key] = val;
    $(id)[prop] = val;
  }

  function renderHUD() {
    if (state !== "play") return;
    const h = Math.max(0, Math.ceil(player.health));
    hudSet("health-num", String(h));
    const healthCls = (h <= 25 ? "low" : h <= 50 ? "warn" : "") + (healthPunch > 0 ? " struck" : "");
    hudSet("health-num", healthCls.trim(), "className");
    $("health-num").style.transform = "scale(" + (1 + healthPunch * 0.55).toFixed(3) + ")";
    hudSet("armor-num", String(Math.max(0, Math.ceil(player.armor))));
    const w = RA.weaponById[player.weapon];
    hudSet("weapon-name", w ? (dualEnforcers(player) ? "ENFORCERS" : w.name) : "");
    const ammo = player.loadout[player.weapon];
    hudSet("ammo-num", ammo === Infinity ? "∞" : String(Math.max(0, ammo | 0)));
    const chargingRail = w && w.charge && mouseDown && settings.mut !== "instagib";
    hudSet("ammo-alt", chargingRail ? "CHARGING " + Math.round(((player.charge || 0) / w.charge) * 100) + "%" : (player.flag ? "FLAG" : ""));
    const mutName = { instagib: "INSTAGIB", rail: "RAIL ONLY", lowg: "LOW GRAVITY" }[settings.mut];
    if (settings.mode === "ctf") {
      const ranked = actors.slice().sort((a, b) => (b.caps || 0) - (a.caps || 0) || b.frags - a.frags);
      hudSet("leader-mini", ranked.slice(0, 4).map((a) =>
        "<div class='" + (a.team === 1 ? "foe" : "me") + "'>" + (a.caps || 0) + "  " + a.name + "</div>"
      ).join(""), "innerHTML");
      hudSet("frag-goal", "BLUE " + teamCaps[0] + "  ·  RED " + teamCaps[1] + "  /  " + matchLimit + (mutName ? "  ·  " + mutName : ""));
    } else if (settings.mode === "tdm") {
      const ranked = actors.slice().sort((a, b) => b.frags - a.frags);
      hudSet("leader-mini", ranked.slice(0, 4).map((a) =>
        "<div class='" + (a.team === 1 ? "foe" : "me") + "'>" + a.frags + "  " + a.name + "</div>"
      ).join(""), "innerHTML");
      hudSet("frag-goal", "BLUE " + teamFrags(0) + "  ·  RED " + teamFrags(1) + "  /  " + matchLimit + (mutName ? "  ·  " + mutName : ""));
    } else {
      const ranked = actors.slice().sort((a, b) => b.frags - a.frags);
      hudSet("leader-mini", ranked.slice(0, 4).map((a) =>
        "<div class='" + (a.isPlayer ? "me" : "") + "'>" + a.frags + "  " + a.name + "</div>"
      ).join(""), "innerHTML");
      hudSet("frag-goal", "FRAGS " + player.frags + " / " + matchLimit + (mutName ? "  ·  " + mutName : ""));
    }
    const m = Math.max(0, matchTime);
    hudSet("clock", String((m / 60) | 0).padStart(2, "0") + ":" + String((m % 60) | 0).padStart(2, "0"));
    let hint = "ESC / P · MENU";
    if (world && player && !player.dead) {
      const near = nearestFieldSwitch(player);
      if (near) hint = near.down ? "F  ·  RAISE FIELD" : "F  ·  DROP FIELD";
    }
    hudSet("menu-hint", hint);
    hudSet("killfeed", killMsgs.map((k) => "<div class='" + (k.you ? "you" : "") + "'>" + k.html + "</div>").join(""), "innerHTML");
    $("center-msg").style.opacity = centerMsgT > 0 ? String(Math.max(0, Math.min(1, centerMsgT))) : "0";
    $("spree-msg").style.opacity = spreeMsgT > 0 ? String(Math.max(0, Math.min(1, spreeMsgT))) : "0";
    renderWeaponBar();
    if (!$("scoreboard").classList.contains("hidden")) renderScoreboard();
  }

  function renderWeaponBar() {
    hudSet("weapon-bar", RA.WEAPONS.map((w) => {
      const owned = player && player.loadout[w.id] > 0;
      const active = player && player.weapon === w.id;
      return "<div class='wslot " + (owned ? "owned " : "") + (active ? "active" : "") + "'>" + w.slot + "</div>";
    }).join(""), "innerHTML");
  }

  function renderScoreboard() {
    if (settings.mode === "ctf") {
      $("sb-title").textContent = "CAPTURE";
      const ranked = actors.slice().sort((a, b) => (a.team - b.team) || ((b.caps || 0) - (a.caps || 0)) || (b.frags - a.frags));
      $("sb-rows").innerHTML =
        "<div class='sb-row head'><span>#</span><span>NAME</span><span>CAPS</span><span>FRAGS</span></div>" +
        ranked.map((a, i) =>
          "<div class='sb-row " + (a.isPlayer ? "me" : "") + "'><span>" + (i + 1) + "</span><span>" +
          (a.team === 1 ? "RED " : "BLUE ") + a.name + "</span><span>" + (a.caps || 0) + "</span><span>" + a.frags + "</span></div>"
        ).join("");
      return;
    }
    if (settings.mode === "tdm") {
      $("sb-title").textContent = "TEAM DM";
      const ranked = actors.slice().sort((a, b) => (a.team - b.team) || (b.frags - a.frags) || (a.deaths - b.deaths));
      $("sb-rows").innerHTML =
        "<div class='sb-row head'><span>#</span><span>NAME</span><span>FRAGS</span><span>DEATHS</span></div>" +
        ranked.map((a, i) =>
          "<div class='sb-row " + (a.isPlayer ? "me" : "") + "'><span>" + (i + 1) + "</span><span>" +
          (a.team === 1 ? "RED " : "BLUE ") + a.name + "</span><span>" + a.frags + "</span><span>" + a.deaths + "</span></div>"
        ).join("");
      return;
    }
    $("sb-title").textContent = "FRAG TABLE";
    const ranked = actors.slice().sort((a, b) => b.frags - a.frags || a.deaths - b.deaths);
    $("sb-rows").innerHTML =
      "<div class='sb-row head'><span>#</span><span>NAME</span><span>FRAGS</span><span>DEATHS</span></div>" +
      ranked.map((a, i) =>
        "<div class='sb-row " + (a.isPlayer ? "me" : "") + "'><span>" + (i + 1) + "</span><span>" +
        a.name + "</span><span>" + a.frags + "</span><span>" + a.deaths + "</span></div>"
      ).join("");
  }

  function switchWeapon(slot) {
    const w = RA.weaponBySlot[slot];
    if (!w || !player || player.dead || !player.loadout[w.id]) return;
    player.weapon = w.id;
    player.charge = 0;
    if (charging) { audio.chargeStop(); charging = false; }
    rebuildViewmodel();
    audio.click();
  }

  function loop() {
    requestAnimationFrame(loop);
    const dt = Math.min(0.05, clock.getDelta());
    const simulating = state === "menu" || state === "results" || (state === "play" && !paused);
    if (world && simulating && RA.tickMovers) RA.tickMovers(world, dt, state === "play" ? actors : null);
    if (state === "play" && !paused && world && world.strikes && world.strikes.length) {
      const pending = world.strikes.splice(0, world.strikes.length);
      for (let i = 0; i < pending.length; i++) {
        const s = pending[i];
        hurt(s.actor, s.amount, s.attacker, s.kind);
      }
    }
    if (world && world.lavaMeshes) {
      world.lavaMeshes.forEach((m) => {
        if (m.material.map) {
          m.material.map.offset.x += dt * 0.05;
          m.material.map.offset.y += dt * 0.03;
        }
      });
    }

    if (state === "forge") {
      if (RA.forge) RA.forge.frame(dt);
    } else if (state === "menu" && world) {
      const t = clock.elapsedTime * 0.18;
      if (world.id === "aether" || world.id === "aether-night") {
        camera.position.set(Math.cos(t) * 26, 13, Math.sin(t) * 26);
        camera.lookAt(0, 6, 0);
      } else if (world.id === "warehouse") {
        camera.position.set(Math.cos(t) * 9, 7.5, Math.sin(t) * 9);
        camera.lookAt(0, 3.2, 0);
      } else if (world.id === "carrier") {
        camera.position.set(Math.cos(t) * 40, 26, Math.sin(t) * 108);
        camera.lookAt(0, 4, 0);
      } else if (world.id === "mire") {
        camera.position.set(Math.cos(t) * 42, 18, Math.sin(t) * 42);
        camera.lookAt(0, 2, 0);
      } else if (world.forgeSpan) {
        const r = world.forgeSpan;
        camera.position.set(Math.cos(t) * r, Math.max(8, r * 0.45), Math.sin(t) * r);
        camera.lookAt(0, 2, 0);
      } else {
        camera.position.set(Math.cos(t) * 6.5, 9.6, Math.sin(t) * 5.5);
        camera.lookAt(0, 2.2, 0);
      }
    } else if (state === "play" && !paused) {
      matchTime -= dt;
      if (matchTime <= 0) matchOver = true;
      updatePlayer(dt);
      updateActors(dt);
      updateShip(dt);
      updateProjectiles(dt);
      updatePickups(dt);
      updateFlags(dt);
      updateFx(dt);
      updateHitFeedback(dt);
      updateDeath();
      updateView(dt);
      updateDmgFloats(dt);
      if (centerMsgT > 0) centerMsgT -= dt;
      if (spreeMsgT > 0) spreeMsgT -= dt;
      const flash = $("pickup-flash");
      if (flash) flash.style.opacity = String(Math.max(0, parseFloat(flash.style.opacity || "0") - dt * 3.6));
      killMsgs.forEach((k) => { k.t -= dt; });
      killMsgs = killMsgs.filter((k) => k.t > 0);
      // A same-frame self-frag can take the winning point back. The limit is
      // the score after every hit this frame, not the score at the first kill.
      if (fragLimitReached()) matchOver = true;
      if (matchOver) endMatch();
    } else if (state === "play" && paused) {
      updateView(0);
    }

    renderHUD();
    renderer.clear();
    // The camera is a child of the weapon scene. The world pass does not
    // refresh a parented camera, so the level would draw the previous frame.
    camera.updateMatrixWorld();
    renderer.render(scene, camera);
    if (state === "play" && viewGroup) {
      renderer.clearDepth();
      renderer.render(weaponScene, camera);
    }
  }

  function mapTitle(info) {
    let title = String((info && info.title) || "CUSTOM");
    if (settings.mode === "ctf") title = title.replace(/^DM-/, "CTF-");
    else if (settings.mode === "tdm") title = title.replace(/^DM-/, "TDM-");
    return title;
  }

  function syncMapCard() {
    const info = RA.MAP_INFO[settings.map] || { title: "CUSTOM", blurb: "A map built in the forge." };
    const pick = $("map-pick");
    if (pick) {
      [...pick.options].forEach((o) => {
        const row = RA.MAP_INFO[o.value];
        if (row) o.textContent = mapTitle(row);
      });
      pick.value = settings.map;
    }
    $("map-blurb").textContent = info.blurb;
  }

  function fillLimit() {
    const ctf = settings.mode === "ctf";
    const pick = $("limit-pick");
    const values = ctf ? [3, 5, 8] : [10, 20, 30];
    const current = ctf ? settings.caps : settings.frags;
    pick.innerHTML = "";
    values.forEach((n) => {
      const o = document.createElement("option");
      o.value = String(n);
      o.textContent = String(n);
      if (n === current) o.selected = true;
      pick.appendChild(o);
    });
  }

  function refreshMapButtons() {
    const pick = $("map-pick");
    if (!pick) return;
    pick.querySelectorAll("[data-custom]").forEach(function (node) { node.remove(); });
    const maps = RA.forge ? RA.forge.list() : [];
    maps.forEach(function (def) {
      const o = document.createElement("option");
      o.value = def.id;
      o.dataset.custom = "1";
      const row = RA.MAP_INFO[def.id] || { title: def.title || "CUSTOM" };
      o.textContent = mapTitle(row);
      pick.appendChild(o);
    });
    if ([...pick.options].some((o) => o.value === settings.map)) pick.value = settings.map;
  }

  function bindUI() {
    const mapInfo = syncMapCard;
    const syncMode = () => {
      const ctf = settings.mode === "ctf";
      $("limit-label").textContent = ctf ? "CAPTURES" : "FRAG LIMIT";
      fillLimit();
      mapInfo();
    };
    $("mode-pick").addEventListener("change", () => {
      settings.mode = $("mode-pick").value;
      syncMode();
    });
    $("map-pick").addEventListener("change", () => {
      settings.map = $("map-pick").value;
      mapInfo();
      loadPreview();
    });
    $("skill-seg").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      settings.skill = b.dataset.skill;
      [...$("skill-seg").children].forEach((c) => c.classList.toggle("on", c === b));
    });
    $("limit-pick").addEventListener("change", () => {
      const n = parseInt($("limit-pick").value, 10);
      if (settings.mode === "ctf") settings.caps = n;
      else settings.frags = n;
    });
    const mutNote = { off: "OFF", instagib: "ONE SHOT", rail: "RAIL ONLY", lowg: "FLOAT" };
    const syncMutator = () => {
      $("mut-label").textContent = mutNote[settings.mut] || "OFF";
      const box = $("random-loadout");
      const lock = gunMutator();
      box.disabled = lock;
      box.parentElement.style.opacity = lock ? "0.45" : "1";
    };
    $("mut-seg").addEventListener("click", (e) => {
      const b = e.target.closest("button");
      if (!b) return;
      settings.mut = b.dataset.mut;
      [...$("mut-seg").children].forEach((c) => c.classList.toggle("on", c === b));
      syncMutator();
    });
    $("bot-count").addEventListener("change", () => {
      settings.bots = parseInt($("bot-count").value, 10);
    });
    $("sens").addEventListener("input", () => {
      settings.sens = parseInt($("sens").value, 10) / 10;
      $("sens-label").textContent = settings.sens.toFixed(1);
    });
    $("random-loadout").addEventListener("change", () => {
      settings.random = $("random-loadout").checked;
    });
    const musicKey = "ra.music";
    const readMusicMute = () => {
      try { return localStorage.getItem(musicKey) === "0"; } catch (err) { return false; }
    };
    const writeMusicMute = (muted) => {
      try { localStorage.setItem(musicKey, muted ? "0" : "1"); } catch (err) {}
    };
    const applyMusicMute = (muted, restart) => {
      settings.musicMute = !!muted;
      writeMusicMute(settings.musicMute);
      const lobby = $("music-mute");
      const pauseBox = $("music-mute-pause");
      if (lobby) lobby.checked = settings.musicMute;
      if (pauseBox) pauseBox.checked = settings.musicMute;
      if (!audio) return;
      audio.setMusic(!settings.musicMute);
      if (!restart || settings.musicMute) return;
      if (state === "play" || state === "results") audio.musicMatch((world && world.score) || settings.map);
      else audio.musicMenu();
    };
    applyMusicMute(readMusicMute(), false);
    const nameBox = $("player-name");
    if (nameBox) {
      let stored = "";
      try { stored = localStorage.getItem("ra.name") || ""; } catch (err) {}
      const name = playerNameFrom(stored);
      settings.name = name;
      nameBox.value = name;
      nameBox.addEventListener("input", () => {
        const next = playerNameEdit(nameBox.value);
        if (nameBox.value === next) return;
        const at = nameBox.selectionStart == null ? next.length : nameBox.selectionStart;
        nameBox.value = next;
        const pos = Math.max(0, Math.min(at, next.length));
        nameBox.setSelectionRange(pos, pos);
      });
      nameBox.addEventListener("change", commitPlayerName);
      nameBox.addEventListener("blur", commitPlayerName);
    }
    $("music-mute").addEventListener("change", () => applyMusicMute($("music-mute").checked, true));
    $("music-mute-pause").addEventListener("change", () => applyMusicMute($("music-mute-pause").checked, true));
    $("btn-start").addEventListener("click", startMatch);
    $("btn-settings").addEventListener("click", openSettings);
    $("btn-settings-done").addEventListener("click", closeSettings);
    $("settings").addEventListener("click", (e) => {
      if (e.target === $("settings")) closeSettings();
    });
    $("btn-forge").addEventListener("click", function () {
      if (RA.forge) RA.forge.open();
    });
    $("btn-add-map").addEventListener("click", function () {
      if (RA.forge && RA.forge.addMaps()) return;
      const input = $("add-map-file");
      if (input) input.click();
    });
    $("btn-maps-folder").addEventListener("click", function () {
      nativeMsg("showMaps");
    });
    const addFile = $("add-map-file");
    if (addFile) {
      addFile.addEventListener("change", function () {
        const chosen = addFile.files;
        addFile.value = "";
        if (RA.forge) RA.forge.readFiles(chosen, "menu");
      });
    }
    $("btn-resume").addEventListener("click", resumePlay);
    $("btn-forfeit").addEventListener("click", leaveArena);
    $("btn-quit").addEventListener("click", quitGame);
    $("btn-quit-menu").addEventListener("click", quitGame);
    $("btn-again").addEventListener("click", () => {
      state = "menu";
      $("results").classList.add("hidden");
      $("menu").classList.remove("hidden");
      document.body.classList.remove("playing");
      nativeMsg("release");
      loadPreview();
      audio.musicMenu();
    });

    window.addEventListener("keydown", (e) => {
      if (nativeCapture) {
        e.preventDefault();
        return;
      }
      if (e.repeat) return;
      const k = codeToKey(e);
      if (state === "menu" && settingsOpen() && e.target && e.target.id === "player-name" && k !== "enter" && k !== "escape") return;
      if (state === "menu" && settingsOpen() && (k === "enter" || k === "escape")) {
        closeSettings();
        e.preventDefault();
        return;
      }
      if (state === "menu" && e.target && e.target.tagName === "SELECT") {
        if (k !== "enter") return;
        e.target.blur();
        e.preventDefault();
      }
      onKey(k, true);
      if (state === "play") e.preventDefault();
    });
    window.addEventListener("keyup", (e) => {
      // keyup still counts while native capture is catching up. A press
      // does not, or the same tap would dodge twice.
      if (nativeCapture) e.preventDefault();
      onKey(codeToKey(e), false);
    });
    window.addEventListener("mousedown", (e) => {
      if (nativeCapture) return;
      onButton(e.button, true);
    });
    window.addEventListener("mouseup", (e) => {
      if (nativeCapture) return;
      onButton(e.button, false);
    });
    window.addEventListener("blur", () => {
      if (RA.input && RA.input.lostFocus) RA.input.lostFocus();
    });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && RA.input && RA.input.lostFocus) RA.input.lostFocus();
    });
    window.addEventListener("contextmenu", (e) => e.preventDefault());
    window.addEventListener("mousemove", (e) => {
      if (nativeCapture) return;
      const locked = document.pointerLockElement === $("view");
      if (!locked && !mouseDown && !mouse2) return;
      applyLook(e.movementX, e.movementY);
    });
    window.addEventListener("wheel", (e) => {
      if (nativeCapture) return;
      onWheel(e.deltaY);
    }, { passive: true });
  }

  function nativeMsg(type) {
    try {
      if (window.webkit && webkit.messageHandlers && webkit.messageHandlers.arena) {
        webkit.messageHandlers.arena.postMessage({ type: type });
      }
    } catch (err) { /* browser */ }
  }

  function codeToKey(e) {
    const map = {
      KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d",
      Space: " ", Escape: "escape", Tab: "tab", Enter: "enter",
      ControlLeft: "control", ControlRight: "control",
      ArrowUp: "w", ArrowDown: "s", ArrowLeft: "a", ArrowRight: "d",
      Digit1: "1", Digit2: "2", Digit3: "3", Digit4: "4", Digit5: "5",
      Digit6: "6", Digit7: "7", Digit8: "8", Digit9: "9",
    };
    if (map[e.code]) return map[e.code];
    const k = (e.key || "").toLowerCase();
    if (k === "esc") return "escape";
    return k;
  }

  function applyLook(dx, dy) {
    if (state !== "play" || paused || !player) return;
    player.yaw -= dx * 0.0022 * settings.sens;
    player.pitch -= dy * 0.0022 * settings.sens;
    player.pitch = Math.max(-1.4, Math.min(1.4, player.pitch));
  }

  function onButton(button, down) {
    if (button === 0) mouseDown = down;
    if (button === 2) mouse2 = down;
    if (!down || state !== "play" || paused) return;
    if (!nativeCapture && document.pointerLockElement !== $("view")) {
      $("view").requestPointerLock && $("view").requestPointerLock();
    }
  }

  function onWheel(deltaY) {
    if (state !== "play" || paused || !player) return;
    const slots = RA.WEAPONS.map((w) => w.slot);
    const cur = RA.weaponById[player.weapon].slot;
    let idx = slots.indexOf(cur);
    idx += deltaY > 0 ? 1 : -1;
    for (let n = 0; n < 9; n++) {
      if (idx < 0) idx = slots.length - 1;
      if (idx >= slots.length) idx = 0;
      const w = RA.weaponBySlot[slots[idx]];
      if (player.loadout[w.id]) { switchWeapon(w.slot); break; }
      idx += deltaY > 0 ? 1 : -1;
    }
  }

  function pausePlay() {
    if (state !== "play" || paused) return;
    paused = true;
    keys = {};
    mouseDown = false;
    mouse2 = false;
    shake = 0;
    zooming = false;
    if (player) player.charge = 0;
    if (charging) { audio.chargeStop(); charging = false; }
    $("pause").classList.remove("hidden");
    $("scoreboard").classList.add("hidden");
    document.body.classList.remove("playing");
    nativeMsg("release");
    document.exitPointerLock && document.exitPointerLock();
  }

  function resumePlay() {
    if (state !== "play") return;
    paused = false;
    $("pause").classList.add("hidden");
    document.body.classList.add("playing");
    $("view").focus();
    nativeMsg("capture");
    if (!nativeCapture && $("view").requestPointerLock) $("view").requestPointerLock();
  }

  function quitGame() {
    if (charging) { audio.chargeStop(); charging = false; }
    keys = {};
    mouseDown = false;
    mouse2 = false;
    document.exitPointerLock && document.exitPointerLock();
    nativeMsg("release");
    nativeMsg("quit");
    if (!(window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.arena)) {
      window.close();
    }
  }

  let lobbyHold = "";

  function leaveArena() {
    paused = false;
    state = "menu";
    if (lobbyHold && RA.forge && RA.forge.published && !RA.forge.published(settings.map)) settings.map = lobbyHold;
    lobbyHold = "";
    if (charging) { audio.chargeStop(); charging = false; }
    $("pause").classList.add("hidden");
    $("results").classList.add("hidden");
    $("scoreboard").classList.add("hidden");
    $("hud").classList.add("hidden");
    $("crosshair").classList.remove("on");
    $("menu").classList.remove("hidden");
    document.body.classList.remove("playing");
    nativeMsg("release");
    document.exitPointerLock && document.exitPointerLock();
    keys = {};
    mouseDown = false;
    mouse2 = false;
    zooming = false;
    shake = 0;
    if (camera) {
      camera.fov = 80;
      camera.updateProjectionMatrix();
    }
    closeDeath();
    clearHitUi();
    refreshMapButtons();
    syncMapCard();
    loadPreview();
    audio.musicMenu();
  }

  function onKey(k, down) {
    if (!k) return;
    const choice = $("map-choice");
    if (choice && !choice.classList.contains("hidden")) return;
    if (state === "forge") return;
    if (k === "escape" && down && state === "menu" && settingsOpen()) {
      closeSettings();
      return;
    }
    if (k === "enter" && down && state === "menu") {
      if (settingsOpen()) closeSettings();
      else startMatch();
      return;
    }
    if (k === "tab") {
      if (down && state === "play") {
        $("scoreboard").classList.remove("hidden");
        renderScoreboard();
      }
      if (!down) $("scoreboard").classList.add("hidden");
      return;
    }
    if ((k === "escape" || k === "p") && down && state === "play") {
      if (paused) resumePlay();
      else pausePlay();
      return;
    }
    if (k === "m" && down && state === "play") {
      leaveArena();
      return;
    }
    if (state === "play" && paused && down && k === "enter") {
      resumePlay();
      return;
    }
    if (state !== "play" || paused) {
      if (!down) {
        keys[k] = false;
        if (k === " ") keys.space = false;
        if (k === "control") keys.control = false;
      }
      return;
    }
    keys[k] = down;
    if (k === " ") keys.space = down;
    if (k === "control") keys.control = down;
    if (k === "f" && down) tryField(false);
    if (down && (k === "a" || k === "d" || k === "w" || k === "s")) {
      const now = performance.now();
      if (now - lastTap[k] < 220) dodge(k);
      lastTap[k] = now;
    }
    if (down) {
      const num = parseInt(k, 10);
      if (num >= 1 && num <= 9) switchWeapon(num);
    }
  }

  RA.input = {
    setNative(v) { nativeCapture = !!v; },
    key(k, down) { onKey(k, !!down); },
    // Clears keys the shell saw go up. Never presses: a press dodges.
    releaseUp(names) {
      if (state !== "play" || paused || !names) return;
      for (let i = 0; i < names.length; i++) {
        const k = names[i];
        keys[k] = false;
        if (k === " ") keys.space = false;
        if (k === "control") keys.control = false;
      }
    },
    look(dx, dy) { applyLook(dx, dy); },
    button(b, down) { onButton(b, !!down); },
    wheel(dy) { onWheel(dy); },
    lostFocus() {
      if (state === "play" && !paused) pausePlay();
      else {
        keys = {};
        mouseDown = false;
        mouse2 = false;
      }
    },
  };

  function forgeHost() {
    return {
      enter: function () {
        closeSettings();
        state = "forge";
        $("menu").classList.add("hidden");
        clearWorld();
      },
      leave: function () {
        state = "menu";
        $("menu").classList.remove("hidden");
        refreshMapButtons();
        syncMapCard();
        loadPreview();
      },
      play: function (id) {
        if (!RA.forge.published(id)) lobbyHold = settings.map;
        settings.map = id;
        refreshMapButtons();
        syncMapCard();
        startMatch();
      },
      replace: function (next) {
        clearWorld();
        world = next;
        if (!next) return;
        scene.add(next.group);
        applyEnv(next.env);
      },
      camera: function () { return camera; },
      canvas: function () { return $("view"); },
      scene: function () { return scene; },
      mats: function () { return mats; },
      worldGroup: function () { return world ? world.group : null; },
      refreshMaps: refreshMapButtons,
      setMap: function (id) {
        settings.map = id;
        refreshMapButtons();
        syncMapCard();
      },
      mapId: function () { return settings.map; },
    };
  }

  RA.boot = function () {
    const canvas = $("view");
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance", alpha: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NoToneMapping;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.setPixelRatio(1);
    renderer.autoClear = false;

    scene = new THREE.Scene();
    // The sky dome is 180 across. A far plane of 180 sliced it into a circle
    // once the camera left the origin, which is the whole Aether lobby orbit.
    camera = new THREE.PerspectiveCamera(80, 1, 0.12, 500);
    weaponScene = new THREE.Scene();
    weaponScene.add(new THREE.AmbientLight(0xffffff, 1.35));
    const wdir = new THREE.DirectionalLight(0xfff2d8, 0.7);
    wdir.position.set(0.4, 1, 0.6);
    weaponScene.add(wdir);
    weaponScene.add(camera);
    clock = new THREE.Clock();

    hemi = new THREE.HemisphereLight(0xffe0c0, 0x203040, 1.05);
    scene.add(hemi);
    dirLight = new THREE.DirectionalLight(0xffd0a0, 1.35);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.set(2048, 2048);
    dirLight.shadow.bias = -0.00035;
    dirLight.shadow.normalBias = 0.05;
    scene.add(dirLight);
    scene.add(dirLight.target);
    scene.add(new THREE.AmbientLight(0x5a6880, 0.55));

    try {
      mats = RA.createMaterials(renderer);
      audio = RA.createAudio();
      resize();
      window.addEventListener("resize", resize);
      bindUI();
      if (RA.forge) RA.forge.attach(forgeHost());
      loadPreview();
      $("loader").classList.add("hidden");
      audio.musicMenu();
      window.addEventListener("pointerdown", () => audio.resume());
      loop();
      $("view").addEventListener("click", () => audio.resume());
      if (/[?&]play=1/.test(location.search || "")) {
        setTimeout(startMatch, 250);
      }
    } catch (err) {
      console.error(err);
      const el = document.querySelector(".loader-text");
      if (el) el.textContent = (err && err.message) || String(err);
    }
  };

  window.addEventListener("load", RA.boot);
})(window.RA);
