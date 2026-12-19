window.RA = window.RA || {};

(function (RA) {
  const RADIUS = 0.42;
  const HEIGHT = 1.72;
  const CROUCH = 1.15;
  const GRAVITY = 26;
  const GROUND_ACCEL = 16;
  const AIR_ACCEL = 2.4;
  const MAX_SPEED = 11.6;
  const FRICTION = 8.5;
  const JUMP = 9.4;
  const STEP = 0.4;

  RA.MOVE = { RADIUS, HEIGHT, CROUCH, GRAVITY, MAX_SPEED, JUMP };

  RA.raycastWorld = function (origin, dir, maxDist, solids) {
    let best = maxDist;
    let hit = null;
    const d = dir;
    const ox = origin.x, oy = origin.y, oz = origin.z;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      let tmin = 0, tmax = best;
      if (Math.abs(d.x) < 1e-8) {
        if (ox < s.min.x || ox > s.max.x) continue;
      } else {
        let t1 = (s.min.x - ox) / d.x, t2 = (s.max.x - ox) / d.x;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (Math.abs(d.y) < 1e-8) {
        if (oy < s.min.y || oy > s.max.y) continue;
      } else {
        let t1 = (s.min.y - oy) / d.y, t2 = (s.max.y - oy) / d.y;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (Math.abs(d.z) < 1e-8) {
        if (oz < s.min.z || oz > s.max.z) continue;
      } else {
        let t1 = (s.min.z - oz) / d.z, t2 = (s.max.z - oz) / d.z;
        if (t1 > t2) { const t = t1; t1 = t2; t2 = t; }
        tmin = Math.max(tmin, t1);
        tmax = Math.min(tmax, t2);
        if (tmin > tmax) continue;
      }
      if (tmin >= 0 && tmin < best) {
        best = tmin;
        hit = s;
      }
    }
    return hit ? { dist: best, solid: hit } : null;
  };

  function overlaps(min, max, s) {
    return min.x < s.max.x && max.x > s.min.x &&
      min.y < s.max.y && max.y > s.min.y &&
      min.z < s.max.z && max.z > s.min.z;
  }

  function blocked(min, max, solids) {
    for (let i = 0; i < solids.length; i++) {
      if (overlaps(min, max, solids[i])) return solids[i];
    }
    return null;
  }

  RA.actorBox = function (a, outMin, outMax) {
    const r = a.radius, h = a.height;
    outMin.set(a.pos.x - r, a.pos.y, a.pos.z - r);
    outMax.set(a.pos.x + r, a.pos.y + h, a.pos.z + r);
  };

  const bmin = new THREE.Vector3();
  const bmax = new THREE.Vector3();

  RA.moveActor = function (a, dt, world) {
    if (a.dead) return;
    a.wasGrounded = a.onGround;
    const solids = world.solids;
    const r = a.radius;

    // A low ceiling overlaps the standing box and pins every axis. Crouch
    // when the short box is clear. A step or a wall still overlaps that
    // short box, so the standing height and the step-up below stay.
    if (!a.isPlayer) a.crouch = false;
    if (a.crouch) a.height = CROUCH;
    else {
      a.height = HEIGHT;
      if (solids) {
        RA.actorBox(a, bmin, bmax);
        if (blocked(bmin, bmax, solids)) {
          a.height = CROUCH;
          RA.actorBox(a, bmin, bmax);
          if (blocked(bmin, bmax, solids)) a.height = HEIGHT;
          else a.crouch = true;
        }
      }
    }

    if (a.onGround) {
      const speed = Math.hypot(a.vel.x, a.vel.z);
      if (speed > 0.1) {
        const drop = speed * FRICTION * dt;
        const ns = Math.max(speed - drop, 0);
        a.vel.x *= ns / speed;
        a.vel.z *= ns / speed;
      } else {
        a.vel.x = 0;
        a.vel.z = 0;
      }
    }

    const wish = a.wish;
    const wlen = Math.hypot(wish.x, wish.z);
    if (wlen > 0.001) {
      const wx = wish.x / wlen, wz = wish.z / wlen;
      const accel = a.onGround ? GROUND_ACCEL : AIR_ACCEL;
      const maxS = MAX_SPEED * (a.crouch ? 0.55 : 1) * (a.speedMul || 1);
      const cur = a.vel.x * wx + a.vel.z * wz;
      const add = Math.min(accel * maxS * dt, maxS - cur);
      if (add > 0) {
        a.vel.x += wx * add;
        a.vel.z += wz * add;
      }
    }

    a.vel.y -= GRAVITY * (a.gravMul > 0 ? a.gravMul : 1) * dt;
    if (a.vel.y < -32) a.vel.y = -32;

    function tryAxis(axis, delta) {
      a.pos[axis] += delta;
      RA.actorBox(a, bmin, bmax);
      const hit = blocked(bmin, bmax, solids);
      if (!hit) return false;
      if (axis !== "y" && (a.onGround || a.vel.y <= 0.1)) {
        a.pos.y += STEP;
        RA.actorBox(a, bmin, bmax);
        if (!blocked(bmin, bmax, solids)) return false;
        a.pos.y -= STEP;
      }
      a.pos[axis] -= delta;
      a.vel[axis] = 0;
      return hit;
    }

    tryAxis("x", a.vel.x * dt);
    tryAxis("z", a.vel.z * dt);
    const yDelta = a.vel.y * dt;
    const yHit = tryAxis("y", yDelta);
    let landTop = yHit ? yHit.max.y : null;
    // A head in the ceiling is not a floor. Snapping to that solid's top
    // puts a rider on the warehouse roof. Use the highest top under the feet.
    if (yHit && yDelta <= 0 && yHit.min.y > a.pos.y + 0.02) {
      landTop = null;
      const r = a.radius;
      for (let i = 0; i < solids.length; i++) {
        const s = solids[i];
        if (a.pos.x + r <= s.min.x || a.pos.x - r >= s.max.x) continue;
        if (a.pos.z + r <= s.min.z || a.pos.z - r >= s.max.z) continue;
        if (s.max.y > a.pos.y + 0.35 || s.max.y < a.pos.y - 0.75) continue;
        if (landTop == null || s.max.y > landTop) landTop = s.max.y;
      }
    }
    if (yHit && yDelta <= 0 && landTop != null) {
      a.pos.y = landTop + 0.001;
      a.onGround = true;
      // -0.2 was one 60 Hz step. Compare speed so 120 Hz still counts the same landing.
      if (!a.wasGrounded && yDelta < -12 * dt) a.justLanded = true;
      a.vel.y = 0;
    } else {
      a.onGround = false;
    }

    for (let i = 0; i < world.pads.length; i++) {
      const p = world.pads[i];
      if (a.pos.x > p.min.x && a.pos.x < p.max.x &&
          a.pos.y > p.min.y - 0.2 && a.pos.y < p.max.y &&
          a.pos.z > p.min.z && a.pos.z < p.max.z) {
        a.vel.copy(p.vel);
        a.onGround = false;
        a.padBoost = true;
      }
    }

    a.inLava = false;
    for (let i = 0; i < world.lava.length; i++) {
      const l = world.lava[i];
      RA.actorBox(a, bmin, bmax);
      if (overlaps(bmin, bmax, l)) a.inLava = true;
    }

    if (a.pos.y < world.killY) a.fell = true;
  };

  RA.wishDir = function (yaw, forward, strafe, out) {
    const x = strafe;
    const z = -forward;
    const c = Math.cos(yaw), s = Math.sin(yaw);
    out.set(x * c + z * s, 0, -x * s + z * c);
    return out;
  };

  RA.wishFromKeys = function (keys, yaw, out) {
    const forward = (keys.w ? 1 : 0) - (keys.s ? 1 : 0);
    const strafe = (keys.d ? 1 : 0) - (keys.a ? 1 : 0);
    return RA.wishDir(yaw, forward, strafe, out);
  };

  const SUIT = new THREE.MeshLambertMaterial({ color: 0x1b212b });
  const RUBBER = new THREE.MeshLambertMaterial({ color: 0x12151b });
  const JOINT = new THREE.MeshLambertMaterial({ color: 0x0c0e13 });
  // Tight specular on a low-poly surface aliases into a crawling spark.
  const STEEL = new THREE.MeshPhongMaterial({ color: 0x93a2b3, shininess: 24, specular: 0x8ea0b0 });
  const METAL = new THREE.MeshPhongMaterial({ color: 0x3a4250, shininess: 16, specular: 0x5c6674 });

  function shadeHex(hex, f) {
    const r = Math.max(0, Math.min(255, ((hex >> 16) & 255) * f));
    const g = Math.max(0, Math.min(255, ((hex >> 8) & 255) * f));
    const b = Math.max(0, Math.min(255, (hex & 255) * f));
    return ((r | 0) << 16) | ((g | 0) << 8) | (b | 0);
  }

  RA.createMarine = function (color) {
    const root = new THREE.Group();
    const team = new THREE.MeshPhongMaterial({ color, shininess: 18, specular: 0x2c3038 });
    const plate = new THREE.MeshPhongMaterial({ color: shadeHex(color, 0.62), shininess: 20, specular: 0x3e4854 });
    const visor = new THREE.MeshPhongMaterial({
      color: 0x071018, emissive: color, emissiveIntensity: 0.62, shininess: 32, specular: 0x9bb4c8,
    });
    const lamp = new THREE.MeshBasicMaterial({ color });

    function mesh(parent, geo, mat, x, y, z, rx, ry, rz) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      if (ry) m.rotation.y = ry;
      if (rz) m.rotation.z = rz;
      parent.add(m);
      return m;
    }

    const hips = new THREE.Group();
    hips.position.y = 0.83;
    root.add(hips);
    mesh(hips, new THREE.BoxGeometry(0.32, 0.12, 0.2), JOINT, 0, 0.02, 0);
    mesh(hips, new THREE.BoxGeometry(0.34, 0.06, 0.22), METAL, 0, -0.02, 0);
    mesh(hips, new THREE.BoxGeometry(0.1, 0.08, 0.06), plate, -0.12, -0.02, -0.08);
    mesh(hips, new THREE.BoxGeometry(0.1, 0.08, 0.06), plate, 0.12, -0.02, -0.08);

    function makeLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.1, -0.02, 0);
      hips.add(hip);
      mesh(hip, new THREE.SphereGeometry(0.065, 8, 6), JOINT, 0, 0, 0);
      mesh(hip, new THREE.CylinderGeometry(0.07, 0.058, 0.34, 8), SUIT, 0, -0.2, 0);
      mesh(hip, new THREE.BoxGeometry(0.11, 0.18, 0.025), plate, 0, -0.18, -0.065);

      const knee = new THREE.Group();
      knee.position.set(0, -0.38, 0);
      hip.add(knee);
      mesh(knee, new THREE.SphereGeometry(0.05, 7, 6), JOINT, 0, 0, 0);
      mesh(knee, new THREE.BoxGeometry(0.1, 0.07, 0.045), plate, 0, 0.01, -0.045);
      mesh(knee, new THREE.CylinderGeometry(0.052, 0.042, 0.32, 8), SUIT, 0, -0.18, 0);
      mesh(knee, new THREE.BoxGeometry(0.075, 0.2, 0.022), STEEL, 0, -0.16, -0.05);
      mesh(knee, new THREE.BoxGeometry(0.09, 0.07, 0.18), RUBBER, 0, -0.38, -0.02);
      mesh(knee, new THREE.BoxGeometry(0.092, 0.035, 0.07), METAL, 0, -0.35, -0.09);
      mesh(knee, new THREE.BoxGeometry(0.08, 0.025, 0.06), JOINT, 0, -0.42, 0.05);
      return { hip, knee };
    }
    const left = makeLeg(-1);
    const right = makeLeg(1);
    const leftLeg = left.hip;
    const rightLeg = right.hip;

    const torso = new THREE.Group();
    torso.position.y = 1.03;
    root.add(torso);
    mesh(torso, new THREE.BoxGeometry(0.3, 0.16, 0.18), SUIT, 0, -0.02, 0.01);
    mesh(torso, new THREE.BoxGeometry(0.38, 0.28, 0.2), team, 0, 0.18, 0);
    mesh(torso, new THREE.BoxGeometry(0.3, 0.2, 0.03), plate, 0, 0.18, -0.11);
    mesh(torso, new THREE.BoxGeometry(0.06, 0.16, 0.012), lamp, 0, 0.16, -0.128);
    mesh(torso, new THREE.BoxGeometry(0.4, 0.08, 0.24), METAL, 0, 0.34, 0);
    mesh(torso, new THREE.CylinderGeometry(0.045, 0.05, 0.08, 8), JOINT, 0, 0.42, 0);
    mesh(torso, new THREE.BoxGeometry(0.26, 0.32, 0.12), METAL, 0, 0.16, 0.15);
    mesh(torso, new THREE.CylinderGeometry(0.045, 0.045, 0.22, 8), STEEL, 0.08, 0.2, 0.2, Math.PI / 2);
    mesh(torso, new THREE.SphereGeometry(0.09, 8, 6), plate, -0.3, 0.3, 0);
    mesh(torso, new THREE.SphereGeometry(0.09, 8, 6), plate, 0.3, 0.3, 0);
    mesh(torso, new THREE.BoxGeometry(0.16, 0.05, 0.16), STEEL, -0.3, 0.34, 0);
    mesh(torso, new THREE.BoxGeometry(0.16, 0.05, 0.16), STEEL, 0.3, 0.34, 0);

    function makeArm(side) {
      const arm = new THREE.Group();
      arm.position.set(side * 0.34, 0.24, 0);
      torso.add(arm);
      mesh(arm, new THREE.SphereGeometry(0.065, 8, 6), plate, 0, 0.02, 0);
      mesh(arm, new THREE.CylinderGeometry(0.05, 0.045, 0.24, 8), SUIT, 0, -0.12, 0);
      mesh(arm, new THREE.SphereGeometry(0.042, 7, 5), JOINT, 0, -0.26, 0);
      mesh(arm, new THREE.CylinderGeometry(0.044, 0.038, 0.22, 8), SUIT, 0, -0.38, 0.02);
      mesh(arm, new THREE.BoxGeometry(0.07, 0.14, 0.02), plate, 0, -0.36, -0.03);
      mesh(arm, new THREE.BoxGeometry(0.07, 0.07, 0.06), RUBBER, 0, -0.5, 0.04);
      mesh(arm, new THREE.BoxGeometry(0.025, 0.04, 0.03), RUBBER, side * 0.04, -0.5, 0.02);
      return arm;
    }
    const leftArm = makeArm(-1);
    const rightArm = makeArm(1);
    rightArm.rotation.x = -0.35;
    leftArm.rotation.x = 0.25;

    const gunHold = new THREE.Group();
    gunHold.position.set(0.02, -0.48, 0.16);
    rightArm.add(gunHold);
    const gunHoldLeft = new THREE.Group();
    gunHoldLeft.position.set(-0.02, -0.48, 0.16);
    leftArm.add(gunHoldLeft);
    const pose = { dual: false };

    const head = new THREE.Group();
    head.position.set(0, 0.5, 0);
    torso.add(head);
    mesh(head, new THREE.CylinderGeometry(0.05, 0.055, 0.08, 8), SUIT, 0, -0.02, 0);
    const helm = mesh(head, new THREE.SphereGeometry(0.16, 12, 10), team, 0, 0.08, 0);
    helm.scale.set(1.02, 1.08, 1.12);
    mesh(head, new THREE.BoxGeometry(0.2, 0.06, 0.08), plate, 0, 0.02, -0.1);
    mesh(head, new THREE.BoxGeometry(0.22, 0.055, 0.035), visor, 0, 0.07, -0.15);
    mesh(head, new THREE.BoxGeometry(0.24, 0.03, 0.06), METAL, 0, 0.12, -0.12);
    mesh(head, new THREE.BoxGeometry(0.14, 0.05, 0.08), plate, 0, 0.0, -0.12);
    mesh(head, new THREE.CylinderGeometry(0.045, 0.04, 0.06, 8), METAL, -0.16, 0.06, 0, 0, 0, Math.PI / 2);
    mesh(head, new THREE.CylinderGeometry(0.045, 0.04, 0.06, 8), METAL, 0.16, 0.06, 0, 0, 0, Math.PI / 2);
    mesh(head, new THREE.CylinderGeometry(0.012, 0.012, 0.1, 6), STEEL, 0.08, 0.24, -0.02);

    function animate(t, speed, onGround) {
      const sp = Math.min(1, speed * 0.12);
      const swing = onGround ? Math.sin(t * 9) * 0.62 * sp : 0.08;
      leftLeg.rotation.x = swing;
      rightLeg.rotation.x = -swing;
      left.knee.rotation.x = -0.16 - Math.max(0, swing) * 0.85;
      right.knee.rotation.x = -0.16 - Math.max(0, -swing) * 0.85;
      if (pose.dual) {
        leftArm.rotation.x = -0.35 - swing * 0.1;
        rightArm.rotation.x = -0.35 + swing * 0.1;
      } else {
        leftArm.rotation.x = 0.22 - swing * 0.55;
        rightArm.rotation.x = -0.35 + swing * 0.1;
      }
      torso.rotation.y = Math.sin(t * 9) * 0.05 * sp;
      torso.rotation.z = Math.sin(t * 9) * 0.025 * sp;
      hips.position.y = 0.83 + (onGround ? Math.abs(Math.sin(t * 9)) * 0.035 * sp : 0);
    }

    return { root, visor, gunHold, gunHoldLeft, pose, body: team, flashMats: [team, plate], leftLeg, rightLeg, leftArm, rightArm, torso, head, animate };
  };

  RA.makeActor = function (opts) {
    const marine = opts.hidden ? null : RA.createMarine(opts.color);
    return {
      name: opts.name,
      isPlayer: !!opts.isPlayer,
      color: opts.color,
      pos: new THREE.Vector3(),
      vel: new THREE.Vector3(),
      wish: new THREE.Vector3(),
      yaw: 0,
      pitch: 0,
      radius: RADIUS,
      height: HEIGHT,
      onGround: false,
      crouch: false,
      health: 100,
      armor: 0,
      dead: false,
      respawn: 0,
      spawnProtect: 0,
      frags: 0,
      deaths: 0,
      spree: 0,
      loadout: { gauntlet: Infinity, enforcer: 50 },
      weapon: "enforcer",
      enforcers: 1,
      enfSide: 0,
      fireCd: 0,
      charge: 0,
      spin: 0,
      marine,
      hidden: !!opts.hidden,
      speedMul: 1,
      lastHurt: 0,
    };
  };

  RA.eyePos = function (a, out) {
    out.copy(a.pos);
    out.y += a.crouch ? 0.95 : 1.52;
    return out;
  };

  RA.lookDir = function (yaw, pitch, out) {
    const cp = Math.cos(pitch), sp = Math.sin(pitch);
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    return out.set(-sy * cp, sp, -cy * cp);
  };

  RA.pickupDef = {
    enforcer: { kind: "weapon", weapon: "enforcer", respawn: 0, glow: 0xe8d8a8 },
    shock: { kind: "weapon", weapon: "shock", respawn: 18, glow: 0x7b5cff },
    shard: { kind: "weapon", weapon: "shard", respawn: 18, glow: 0xf0a020 },
    rocket: { kind: "weapon", weapon: "rocket", respawn: 22, glow: 0xff5a3a },
    stinger: { kind: "weapon", weapon: "stinger", respawn: 18, glow: 0x5ce8ff },
    sludge: { kind: "weapon", weapon: "sludge", respawn: 18, glow: 0x4cff6a },
    rail: { kind: "weapon", weapon: "rail", respawn: 24, glow: 0x39ff9a },
    nova: { kind: "weapon", weapon: "nova", respawn: 45, glow: 0xffe08a },
    health: { kind: "health", amount: 25, max: 100, respawn: 18, glow: 0xff6688 },
    vial: { kind: "health", amount: 15, max: 100, respawn: 12, glow: 0xff99aa },
    mega: { kind: "health", amount: 100, max: 200, respawn: 40, glow: 0xffffff },
    armor: { kind: "armor", amount: 50, max: 100, respawn: 22, glow: 0xf0c75e },
    ammo: { kind: "ammo", amount: 20, respawn: 14, glow: 0x88aacc },
  };

  RA.raceItem = function (type) {
    return type === "rail" || type === "mega" || type === "nova";
  };

  RA.createPickupVisual = function (type) {
    const def = RA.pickupDef[type];
    const g = new THREE.Group();
    const glow = new THREE.MeshBasicMaterial({ color: def.glow });
    if (def.kind === "weapon") {
      const w = RA.buildWeaponMesh(def.weapon, "pickup");
      g.add(w);
    } else if (def.kind === "health") {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.32, 0.12), glow);
      g.add(m);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.14), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      g.add(c);
    } else if (def.kind === "armor") {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.18), glow));
    } else {
      g.add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.2), glow));
    }
    return g;
  };
})(window.RA);
