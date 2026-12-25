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

  RA.raycastWorld = function (origin, dir, maxDist, solids, minDist) {
    let best = maxDist;
    let hit = null;
    const minT = minDist > 0 ? minDist : 0;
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
      if (tmin >= minT && tmin < best) {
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
    a.lavaKind = "";
    for (let i = 0; i < world.lava.length; i++) {
      const l = world.lava[i];
      RA.actorBox(a, bmin, bmax);
      if (overlaps(bmin, bmax, l)) {
        a.inLava = true;
        if (l.kind) a.lavaKind = l.kind;
      }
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
  const STEEL = new THREE.MeshPhongMaterial({ color: 0x93a2b3, shininess: 18, specular: 0x6a7684, flatShading: true });
  const METAL = new THREE.MeshPhongMaterial({ color: 0x3a4250, shininess: 12, specular: 0x4a5460, flatShading: true });

  function shadeHex(hex, f) {
    const r = Math.max(0, Math.min(255, ((hex >> 16) & 255) * f));
    const g = Math.max(0, Math.min(255, ((hex >> 8) & 255) * f));
    const b = Math.max(0, Math.min(255, (hex & 255) * f));
    return ((r | 0) << 16) | ((g | 0) << 8) | (b | 0);
  }

  const SHARED = {};
  function sharedLambert(hex) {
    const key = "L" + hex;
    if (!SHARED[key]) SHARED[key] = new THREE.MeshLambertMaterial({ color: hex });
    return SHARED[key];
  }
  function sharedPhong(hex, shine, spec) {
    const key = "P" + hex + ":" + shine + ":" + spec;
    if (!SHARED[key]) SHARED[key] = new THREE.MeshPhongMaterial({ color: hex, shininess: shine, specular: spec });
    return SHARED[key];
  }
  function sharedFlat(hex) {
    const key = "F" + hex;
    if (!SHARED[key]) SHARED[key] = new THREE.MeshPhongMaterial({ color: hex, shininess: 6, specular: 0x161410, flatShading: true });
    return SHARED[key];
  }

  // Pieces that share a material and a joint become one mesh. Vertices stay
  // unshared, so a faceted box stays faceted.
  function weldGeometries(parts) {
    const positions = [];
    const normals = [];
    for (let p = 0; p < parts.length; p++) {
      const src = parts[p];
      const geo = src.index ? src.toNonIndexed() : src;
      const pos = geo.getAttribute("position");
      const nrm = geo.getAttribute("normal");
      for (let i = 0; i < pos.count; i++) {
        positions.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        if (nrm) normals.push(nrm.getX(i), nrm.getY(i), nrm.getZ(i));
      }
      if (geo !== src) geo.dispose();
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    if (normals.length === positions.length) out.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    return out;
  }

  function weldRigid(parent) {
    const meshes = [];
    for (let i = 0; i < parent.children.length; i++) {
      if (parent.children[i].isMesh) meshes.push(parent.children[i]);
    }
    if (meshes.length < 2) return;
    const buckets = {};
    let shared = false;
    for (let i = 0; i < meshes.length; i++) {
      const id = meshes[i].material.uuid;
      if (buckets[id]) shared = true;
      else buckets[id] = { mat: meshes[i].material, parts: [] };
    }
    if (!shared) return;
    for (let i = 0; i < meshes.length; i++) {
      const child = meshes[i];
      child.updateMatrix();
      const baked = child.geometry.clone();
      baked.applyMatrix4(child.matrix);
      buckets[child.material.uuid].parts.push(baked);
      parent.remove(child);
      child.geometry.dispose();
    }
    const keys = Object.keys(buckets);
    for (let k = 0; k < keys.length; k++) {
      const bucket = buckets[keys[k]];
      if (!bucket.parts.length) continue;
      parent.add(new THREE.Mesh(weldGeometries(bucket.parts), bucket.mat));
      for (let i = 0; i < bucket.parts.length; i++) bucket.parts[i].dispose();
    }
  }

  function weldMarine(root) {
    const groups = [];
    root.traverse(function (obj) {
      if (!obj.isMesh) groups.push(obj);
    });
    for (let i = 0; i < groups.length; i++) weldRigid(groups[i]);
  }
  function mixHex(a, b, t) {
    const ch = (u, v) => Math.max(0, Math.min(255, u + (v - u) * t)) | 0;
    return (ch((a >> 16) & 255, (b >> 16) & 255) << 16) |
      (ch((a >> 8) & 255, (b >> 8) & 255) << 8) |
      ch(a & 255, b & 255);
  }

  const EYEWHITE = sharedPhong(0xf3f0ea, 48, 0xffffff);
  const PUPIL = sharedLambert(0x09090c);
  const CATCH = sharedLambert(0xffffff);
  const PANTS = sharedFlat(0x2a3140);
  const BOOT = sharedFlat(0x1a1614);
  const SOLE = sharedFlat(0x0e0d0c);
  const MOUTH = sharedFlat(0x3a2224);
  const CAPCLOTH = sharedFlat(0x221e1c);
  const Y_AXIS = new THREE.Vector3(0, 1, 0);

  // Face and toes point local -Z. Yaw 0 looks down world -Z.
  const CREW = {
    KAEL: { robot: false, heavy: false, slim: false, hair: "short", hairHex: 0x2a2118, skin: 0xc48a62, iris: 0x3f2a1c, jaw: 1.08, brow: 1.15, fem: false, wide: 1 },
    NYX: { robot: false, heavy: false, slim: true, hair: "long", hairHex: 0x140e0c, skin: 0x8d5a3c, iris: 0x241c16, jaw: 0.92, brow: 0.62, fem: true, wide: 0.94 },
    ROURKE: { robot: false, heavy: true, slim: false, hair: "cap", hairHex: 0x3a2a22, skin: 0xd7a57a, iris: 0x5e7384, jaw: 1.2, brow: 1.45, fem: false, wide: 1.06, beard: true },
    SABLE: { robot: false, heavy: false, slim: false, hair: "tie", hairHex: 0x6a3318, skin: 0xe0b08a, iris: 0x2f6a40, jaw: 0.9, brow: 0.7, fem: true, wide: 0.97 },
    JUNO: { robot: false, heavy: false, slim: true, hair: "crop", hairHex: 0x101014, skin: 0xc9956a, iris: 0x6e4a24, jaw: 0.9, brow: 0.82, fem: true, wide: 0.94 },
    VEX: { robot: true, frame: false },
    HELIX: { robot: true, frame: true },
  };

  RA.createMarine = function (color, who) {
    const spec = CREW[String(who || "").toUpperCase()] || CREW.KAEL;
    const robot = !!spec.robot;
    const root = new THREE.Group();
    const team = new THREE.MeshPhongMaterial({ color, shininess: 10, specular: 0x22262c, flatShading: true });
    const plate = new THREE.MeshPhongMaterial({ color: shadeHex(color, 0.62), shininess: 14, specular: 0x3e4854, flatShading: true });
    const glow = new THREE.MeshPhongMaterial({
      color: 0x071018, emissive: color, emissiveIntensity: robot ? 0.7 : 0.35, shininess: 32, specular: 0x9bb4c8,
    });
    const skin = robot ? METAL : sharedFlat(spec.skin);
    const skinDeep = robot ? METAL : sharedFlat(shadeHex(spec.skin, 0.78));
    const lip = robot ? METAL : sharedFlat(mixHex(spec.skin, 0x7a2430, spec.fem ? 0.5 : 0.38));
    const nail = robot ? STEEL : sharedFlat(mixHex(spec.skin, 0xf0e6dc, 0.35));
    const hair = robot ? STEEL : sharedFlat(spec.hairHex);
    const iris = robot ? glow : sharedLambert(spec.iris || 0x3a2a1c);
    const wide = spec.heavy ? 1.12 : (spec.slim ? 0.9 : 1);
    const fem = !!spec.fem;

    function mesh(parent, geo, mat, x, y, z, rx, ry, rz) {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      if (rx) m.rotation.x = rx;
      if (ry) m.rotation.y = ry;
      if (rz) m.rotation.z = rz;
      parent.add(m);
      return m;
    }
    function aimY(m, dir) {
      m.quaternion.setFromUnitVectors(Y_AXIS, dir.clone().normalize());
    }

    const hips = new THREE.Group();
    hips.position.y = 0.83;
    root.add(hips);
    mesh(hips, new THREE.BoxGeometry(0.28 * wide, 0.12, 0.16), robot ? METAL : PANTS, 0, 0.02, 0);
    if (!robot) {
      mesh(hips, new THREE.BoxGeometry(0.3 * wide, 0.035, 0.17), STEEL, 0, 0.08, 0);
      mesh(hips, new THREE.BoxGeometry(0.04, 0.028, 0.012), plate, 0, 0.08, -0.09);
    } else {
      mesh(hips, new THREE.BoxGeometry(0.26 * wide, 0.06, 0.16), plate, 0, 0.04, 0);
      mesh(hips, new THREE.BoxGeometry(0.08, 0.04, 0.04), JOINT, 0, 0.02, -0.08);
    }

    function makeLeg(side) {
      const hip = new THREE.Group();
      hip.position.set(side * 0.09 * wide, -0.02, 0);
      hips.add(hip);
      mesh(hip, new THREE.BoxGeometry(robot ? 0.07 : 0.08, 0.06, 0.08), robot ? STEEL : PANTS, 0, -0.02, 0);
      mesh(hip, new THREE.CylinderGeometry(robot ? 0.045 : 0.055, robot ? 0.038 : 0.042, 0.36, 6), robot ? METAL : PANTS, 0, -0.18, 0);
      if (!robot) mesh(hip, new THREE.BoxGeometry(0.06, 0.1, 0.012), plate, 0, -0.16, -0.045);
      else {
        mesh(hip, new THREE.BoxGeometry(0.09, 0.16, 0.02), plate, 0, -0.16, -0.045);
        mesh(hip, new THREE.BoxGeometry(0.02, 0.14, 0.06), STEEL, side * 0.05, -0.16, 0);
      }

      const knee = new THREE.Group();
      knee.position.set(0, -0.37, 0);
      hip.add(knee);
      mesh(knee, new THREE.BoxGeometry(0.06, 0.05, 0.06), robot ? STEEL : PANTS, 0, 0, 0);
      mesh(knee, new THREE.BoxGeometry(robot ? 0.07 : 0.055, 0.04, 0.016), plate, 0, 0, -0.038);
      mesh(knee, new THREE.CylinderGeometry(robot ? 0.036 : 0.042, robot ? 0.028 : 0.032, 0.34, 6), robot ? METAL : PANTS, 0, -0.17, 0);
      if (robot) mesh(knee, new THREE.CylinderGeometry(0.01, 0.01, 0.24, 6), STEEL, side * 0.04, -0.14, 0.02);

      const ankle = new THREE.Group();
      ankle.position.set(0, -0.35, 0);
      knee.add(ankle);
      mesh(ankle, new THREE.BoxGeometry(0.055, 0.04, 0.06), robot ? JOINT : BOOT, 0, 0, -0.01);
      if (!robot) {
        mesh(ankle, new THREE.BoxGeometry(0.07, 0.05, 0.12), BOOT, 0, -0.02, -0.02);
        mesh(ankle, new THREE.BoxGeometry(0.074, 0.018, 0.16), SOLE, 0, -0.048, -0.02);
        mesh(ankle, new THREE.BoxGeometry(0.066, 0.028, 0.035), BOOT, 0, -0.018, -0.09);
        mesh(ankle, new THREE.BoxGeometry(0.05, 0.03, 0.03), BOOT, 0, -0.02, 0.04);
      } else {
        mesh(ankle, new THREE.BoxGeometry(0.09, 0.04, 0.16), STEEL, 0, -0.03, -0.02);
        mesh(ankle, new THREE.BoxGeometry(0.07, 0.025, 0.05), plate, 0, -0.01, -0.09);
        mesh(ankle, new THREE.BoxGeometry(0.08, 0.015, 0.15), JOINT, 0, -0.05, -0.02);
      }
      return { hip, knee, ankle };
    }
    const left = makeLeg(-1);
    const right = makeLeg(1);

    const torso = new THREE.Group();
    torso.position.y = 1.03;
    root.add(torso);
    const chest = new THREE.Group();
    torso.add(chest);

    if (robot && spec.frame) {
      mesh(chest, new THREE.CylinderGeometry(0.035, 0.04, 0.46, 8), STEEL, 0, 0.1, 0);
      mesh(chest, new THREE.BoxGeometry(0.16, 0.1, 0.08), METAL, 0, 0.22, -0.02);
      mesh(chest, new THREE.BoxGeometry(0.1, 0.06, 0.02), plate, 0, 0.22, -0.07);
      mesh(chest, new THREE.BoxGeometry(0.06, 0.02, 0.012), glow, 0, 0.22, -0.085);
      for (let i = 0; i < 4; i++) {
        const rib = mesh(chest, new THREE.TorusGeometry(0.09 - i * 0.008, 0.006, 6, 14, Math.PI), STEEL, 0, 0.08 + i * 0.07, 0);
        rib.rotation.y = Math.PI / 2;
      }
      mesh(chest, new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6), STEEL, 0.1, 0.18, 0);
      mesh(chest, new THREE.CylinderGeometry(0.012, 0.012, 0.2, 6), STEEL, -0.1, 0.18, 0);
      mesh(chest, new THREE.BoxGeometry(0.1, 0.14, 0.06), METAL, 0, 0.16, 0.08);
    } else if (robot) {
      mesh(chest, new THREE.BoxGeometry(0.28, 0.1, 0.16), METAL, 0, 0.02, 0);
      mesh(chest, new THREE.BoxGeometry(0.32, 0.16, 0.18), team, 0, 0.16, 0);
      mesh(chest, new THREE.BoxGeometry(0.22, 0.12, 0.02), plate, 0, 0.17, -0.1);
      mesh(chest, new THREE.BoxGeometry(0.06, 0.08, 0.012), glow, 0, 0.16, -0.115);
      mesh(chest, new THREE.BoxGeometry(0.3, 0.045, 0.2), STEEL, 0, 0.28, 0);
      mesh(chest, new THREE.BoxGeometry(0.24, 0.05, 0.16), plate, 0, 0.08, -0.02);
      mesh(chest, new THREE.BoxGeometry(0.2, 0.045, 0.15), METAL, 0, 0.02, -0.01);
      mesh(chest, new THREE.BoxGeometry(0.16, 0.12, 0.08), METAL, 0, 0.14, 0.1);
      mesh(chest, new THREE.BoxGeometry(0.09, 0.05, 0.09), plate, -0.18, 0.26, 0);
      mesh(chest, new THREE.BoxGeometry(0.09, 0.05, 0.09), plate, 0.18, 0.26, 0);
      mesh(chest, new THREE.BoxGeometry(0.18, 0.006, 0.012), JOINT, 0, 0.2, -0.112);
      mesh(chest, new THREE.BoxGeometry(0.006, 0.1, 0.012), JOINT, 0, 0.16, -0.112);
    } else {
      const sw = 0.34 * wide * (fem ? 0.9 : 1);
      mesh(chest, new THREE.BoxGeometry(sw, 0.07, 0.14), team, 0, 0.26, 0);
      mesh(chest, new THREE.BoxGeometry(sw * 0.84, 0.12, 0.16), team, 0, 0.16, -0.006);
      mesh(chest, new THREE.BoxGeometry(sw * 0.66, 0.11, 0.13), team, 0, 0.045, 0.004);
      mesh(torso, new THREE.CylinderGeometry(0.042, 0.05, 0.1, 6), skin, 0, 0.34, -0.004);
      const colL = mesh(torso, new THREE.BoxGeometry(0.05, 0.06, 0.012), team, -0.03, 0.31, -0.07);
      colL.rotation.z = 0.4;
      const colR = mesh(torso, new THREE.BoxGeometry(0.05, 0.06, 0.012), team, 0.03, 0.31, -0.07);
      colR.rotation.z = -0.4;
      mesh(chest, new THREE.BoxGeometry(0.012, 0.14, 0.01), JOINT, 0, 0.15, -0.086);
      mesh(chest, new THREE.BoxGeometry(0.07, 0.08, 0.012), plate, 0, 0.17, -0.088);
    }

    function makeArm(side) {
      const arm = new THREE.Group();
      arm.position.set(side * (0.145 * wide + 0.055), robot ? 0.24 : 0.23, 0);
      torso.add(arm);
      mesh(arm, new THREE.BoxGeometry(0.07, 0.05, 0.07), robot ? STEEL : team, 0, 0, 0);
      mesh(arm, new THREE.CylinderGeometry(robot ? 0.038 : 0.04, robot ? 0.03 : 0.032, 0.24, 6), robot ? METAL : team, 0, -0.13, 0);
      if (robot && !spec.frame) mesh(arm, new THREE.BoxGeometry(0.09, 0.06, 0.07), plate, 0, -0.02, 0);
      const elbow = new THREE.Group();
      elbow.position.set(0, -0.26, 0);
      arm.add(elbow);
      mesh(elbow, new THREE.BoxGeometry(0.05, 0.04, 0.05), robot ? STEEL : team, 0, 0, 0);
      const grip = new THREE.Vector3(side > 0 ? 0.02 : -0.02, -0.22, side > 0 ? -0.2 : -0.1);
      const dist = grip.length();
      const fore = new THREE.Mesh(
        new THREE.CylinderGeometry(robot ? 0.03 : 0.034, robot ? 0.024 : 0.026, Math.max(0.08, dist - 0.04), 6),
        robot ? METAL : team
      );
      aimY(fore, grip);
      fore.position.copy(grip).multiplyScalar(0.48);
      elbow.add(fore);
      if (!robot) {
        const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.03, 0.05), CAPCLOTH);
        cuff.position.copy(grip).multiplyScalar(0.92);
        elbow.add(cuff);
      } else {
        mesh(elbow, new THREE.BoxGeometry(0.05, 0.08, 0.04), plate, side * 0.01, -0.1, 0.04);
      }
      const hold = new THREE.Group();
      hold.position.copy(grip);
      if (side > 0) hold.rotation.x = -0.8;
      elbow.add(hold);
      return { arm, elbow, hold };
    }
    const leftArmRig = makeArm(-1);
    const rightArmRig = makeArm(1);
    const leftArm = leftArmRig.arm;
    const rightArm = rightArmRig.arm;
    const gunHold = rightArmRig.hold;
    const gunHoldLeft = leftArmRig.hold;
    const pose = { dual: false };

    function makeHand(hold, side, organic) {
      const digits = [];
      const palm = new THREE.Mesh(new THREE.BoxGeometry(organic ? 0.046 : 0.04, 0.02, organic ? 0.05 : 0.042), organic ? skin : METAL);
      palm.position.set(side * -0.004, 0.01, 0.006);
      hold.add(palm);
      const n = organic ? 4 : 3;
      for (let i = 0; i < n; i++) {
        const f = new THREE.Group();
        const spread = (i - (n - 1) / 2) * (organic ? 0.015 : 0.016);
        f.position.set(spread, 0, -0.012);
        f.rotation.z = (i - (n - 1) / 2) * -0.05;
        hold.add(f);
        const a = new THREE.Mesh(new THREE.BoxGeometry(organic ? 0.01 : 0.012, organic ? 0.02 : 0.022, 0.01), organic ? skin : STEEL);
        a.position.y = -0.014;
        f.add(a);
        const mid = new THREE.Group();
        mid.position.y = organic ? -0.026 : -0.03;
        f.add(mid);
        f.userData.mid = mid;
        const b = new THREE.Mesh(new THREE.BoxGeometry(organic ? 0.009 : 0.01, organic ? 0.014 : 0.016, 0.009), organic ? skin : METAL);
        b.position.y = -0.01;
        mid.add(b);
        if (organic) {
          const tip = new THREE.Mesh(new THREE.BoxGeometry(0.009, 0.006, 0.01), nail);
          tip.position.set(0, -0.016, -0.001);
          mid.add(tip);
        }
        digits.push(f);
      }
      const thumb = new THREE.Group();
      thumb.position.set(side * 0.02, 0.006, 0.002);
      thumb.rotation.z = side * -1.0;
      thumb.rotation.y = side * 0.35;
      hold.add(thumb);
      const th = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.02, 0.012), organic ? skin : STEEL);
      th.position.y = -0.014;
      thumb.add(th);
      const mid = new THREE.Group();
      mid.position.y = -0.026;
      thumb.add(mid);
      thumb.userData.mid = mid;
      digits.push(thumb);
      return digits;
    }
    const leftDigits = makeHand(gunHoldLeft, -1, !robot);
    const rightDigits = makeHand(gunHold, 1, !robot);

    const head = new THREE.Group();
    head.position.set(0, robot && spec.frame ? 0.42 : 0.44, 0);
    torso.add(head);
    let visor = null;
    if (robot && spec.frame) {
      mesh(head, new THREE.CylinderGeometry(0.03, 0.04, 0.1, 8), STEEL, 0, 0, 0);
      mesh(head, new THREE.BoxGeometry(0.12, 0.08, 0.1), METAL, 0, 0.08, 0);
      const optic = mesh(head, new THREE.SphereGeometry(0.04, 12, 10), glow, 0, 0.09, -0.04);
      optic.name = "optic";
      mesh(head, new THREE.TorusGeometry(0.048, 0.006, 6, 12), STEEL, 0, 0.09, -0.04);
      mesh(head, new THREE.BoxGeometry(0.015, 0.07, 0.015), STEEL, 0, 0.16, 0.01);
      mesh(head, new THREE.SphereGeometry(0.012, 8, 6), glow, 0.04, 0.1, 0.04);
      mesh(head, new THREE.CylinderGeometry(0.008, 0.008, 0.08, 6), JOINT, 0.05, 0.02, 0.02);
      visor = glow;
    } else if (robot) {
      mesh(head, new THREE.BoxGeometry(0.08, 0.06, 0.08), METAL, 0, -0.01, 0);
      mesh(head, new THREE.BoxGeometry(0.18, 0.12, 0.16), team, 0, 0.07, 0);
      mesh(head, new THREE.BoxGeometry(0.14, 0.06, 0.03), plate, 0, 0.04, -0.07);
      const slit = mesh(head, new THREE.BoxGeometry(0.11, 0.03, 0.016), glow, 0, 0.04, -0.082);
      slit.name = "optic";
      mesh(head, new THREE.BoxGeometry(0.14, 0.022, 0.03), STEEL, 0, 0.072, -0.05);
      mesh(head, new THREE.BoxGeometry(0.045, 0.055, 0.05), STEEL, -0.075, 0.02, -0.02);
      mesh(head, new THREE.BoxGeometry(0.045, 0.055, 0.05), STEEL, 0.075, 0.02, -0.02);
      mesh(head, new THREE.BoxGeometry(0.11, 0.035, 0.05), METAL, 0, -0.015, -0.04);
      mesh(head, new THREE.BoxGeometry(0.035, 0.01, 0.012), JOINT, -0.04, 0.04, -0.09);
      mesh(head, new THREE.BoxGeometry(0.035, 0.01, 0.012), JOINT, 0.04, 0.04, -0.09);
      mesh(head, new THREE.BoxGeometry(0.09, 0.008, 0.02), JOINT, 0, 0.095, 0.02);
      mesh(head, new THREE.CylinderGeometry(0.01, 0.014, 0.03, 6), STEEL, 0, 0.145, 0);
      visor = glow;
    } else {
      const hw = (fem ? 0.135 : 0.15) * (spec.wide || 1);
      const jawW = 0.11 * Math.min(spec.jaw || 1, 1.2);
      const skull = mesh(head, new THREE.SphereGeometry(0.068, 8, 6), skin, 0, 0.115, 0);
      skull.scale.set(hw / 0.14, 1.2, 1.05);
      mesh(head, new THREE.BoxGeometry(jawW, 0.05, 0.07), skin, 0, 0.045, -0.03);
      mesh(head, new THREE.BoxGeometry(hw * 0.72, 0.018, 0.02), skinDeep, 0, 0.145, -0.065);
      for (let s = -1; s <= 1; s += 2) {
        const eye = new THREE.Group();
        eye.position.set(s * hw * 0.28, 0.125, -0.078);
        head.add(eye);
        mesh(eye, new THREE.SphereGeometry(0.012, 10, 8), EYEWHITE, 0, 0, 0);
        mesh(eye, new THREE.SphereGeometry(0.0065, 8, 6), iris, 0, 0, -0.008);
        mesh(eye, new THREE.SphereGeometry(0.0032, 6, 5), PUPIL, 0, 0, -0.011);
        mesh(eye, new THREE.SphereGeometry(0.002, 5, 4), CATCH, s * -0.002, 0.003, -0.012);
        const brow = mesh(head, new THREE.BoxGeometry(0.04, spec.brow > 1.2 ? 0.016 : 0.01, 0.012), hair, s * hw * 0.28, 0.152, -0.072);
        brow.rotation.z = s * (fem ? 0.25 : (spec.brow > 1.2 ? -0.12 : 0.05));
        mesh(head, new THREE.BoxGeometry(0.018, 0.045, 0.028), skin, s * (hw * 0.5 + 0.006), 0.09, 0);
      }
      const nose = new THREE.Group();
      nose.name = "nose";
      nose.position.set(0, 0.09, -0.09);
      head.add(nose);
      mesh(nose, new THREE.BoxGeometry(0.022, 0.045, 0.028), skin, 0, 0, -0.01);
      mesh(nose, new THREE.BoxGeometry(0.026, 0.012, 0.016), skinDeep, 0, -0.02, -0.016);
      mesh(head, new THREE.BoxGeometry(0.04, 0.01, 0.012), lip, 0, 0.052, -0.078);
      mesh(head, new THREE.BoxGeometry(0.036, 0.012, 0.012), lip, 0, 0.038, -0.072);
      mesh(head, new THREE.BoxGeometry(0.028, 0.004, 0.006), MOUTH, 0, 0.045, -0.084);
      if (spec.beard) {
        mesh(head, new THREE.BoxGeometry(jawW * 0.95, 0.04, 0.04), hair, 0, 0.02, -0.04);
        mesh(head, new THREE.BoxGeometry(0.05, 0.012, 0.016), hair, 0, 0.055, -0.08);
      }
      if (spec.hair === "long") {
        mesh(head, new THREE.BoxGeometry(hw + 0.02, 0.04, 0.15), hair, 0, 0.185, 0.01);
        mesh(head, new THREE.BoxGeometry(0.04, 0.22, 0.04), hair, -hw * 0.45, 0.04, 0.02);
        mesh(head, new THREE.BoxGeometry(0.04, 0.22, 0.04), hair, hw * 0.45, 0.04, 0.02);
        mesh(head, new THREE.BoxGeometry(hw * 0.7, 0.2, 0.03), hair, 0, 0.04, 0.08);
      } else if (spec.hair === "tie") {
        mesh(head, new THREE.BoxGeometry(hw + 0.01, 0.035, 0.15), hair, 0, 0.18, 0.005);
        mesh(head, new THREE.BoxGeometry(0.04, 0.04, 0.04), hair, 0, 0.12, 0.09);
        mesh(head, new THREE.BoxGeometry(0.025, 0.1, 0.025), hair, 0, 0.04, 0.1);
        mesh(head, new THREE.BoxGeometry(0.03, 0.015, 0.03), plate, 0, 0.08, 0.095);
      } else if (spec.hair === "cap") {
        mesh(head, new THREE.BoxGeometry(hw + 0.02, 0.045, 0.16), CAPCLOTH, 0, 0.185, 0.01);
        const brim = mesh(head, new THREE.BoxGeometry(hw + 0.01, 0.012, 0.05), CAPCLOTH, 0, 0.155, -0.09);
        brim.rotation.x = -0.15;
        mesh(head, new THREE.BoxGeometry(0.04, 0.04, 0.02), hair, -hw * 0.42, 0.08, 0.02);
        mesh(head, new THREE.BoxGeometry(0.04, 0.04, 0.02), hair, hw * 0.42, 0.08, 0.02);
      } else if (spec.hair === "crop") {
        mesh(head, new THREE.BoxGeometry(hw * 0.9, 0.025, 0.13), hair, 0, 0.175, 0.01);
        mesh(head, new THREE.BoxGeometry(0.03, 0.03, 0.02), hair, -hw * 0.4, 0.1, 0);
        mesh(head, new THREE.BoxGeometry(0.03, 0.03, 0.02), hair, hw * 0.4, 0.1, 0);
      } else {
        mesh(head, new THREE.BoxGeometry(hw + 0.01, 0.04, 0.15), hair, 0, 0.182, 0.008);
        mesh(head, new THREE.BoxGeometry(hw * 0.7, 0.02, 0.02), hair, 0, 0.15, -0.07);
      }
    }

    function curlDigits(digits, amount) {
      for (let i = 0; i < digits.length; i++) {
        const f = digits[i];
        const thumb = i === digits.length - 1;
        f.rotation.x = thumb ? amount * 0.55 : amount;
        if (f.userData.mid) f.userData.mid.rotation.x = amount * (thumb ? 0.4 : 0.8);
      }
    }

    function animate(t, speed, onGround) {
      const sp = Math.min(1, speed * 0.12);
      const moving = sp > 0.05;
      const phase = t * (moving ? 8.2 : 1.6);
      const swing = onGround && moving ? Math.sin(phase) * (0.48 + 0.22 * sp) : (onGround ? 0 : 0.22);
      const air = onGround ? 0 : 1;
      left.hip.rotation.x = swing + air * 0.28;
      right.hip.rotation.x = -swing * 0.95 + air * 0.16;
      left.knee.rotation.x = -0.08 - Math.max(0, swing) * 1.25 - air * 0.55;
      right.knee.rotation.x = -0.08 - Math.max(0, -swing) * 1.25 - air * 0.4;
      left.ankle.rotation.x = 0.06 + Math.max(0, -swing) * 0.45 - air * 0.2;
      right.ankle.rotation.x = 0.06 + Math.max(0, swing) * 0.45 - air * 0.15;
      left.hip.position.y = -0.02 + (onGround && moving ? Math.max(0, -Math.sin(phase)) * 0.05 * sp : 0);
      right.hip.position.y = -0.02 + (onGround && moving ? Math.max(0, Math.sin(phase)) * 0.05 * sp : 0);
      const armSwing = swing * 0.9;
      if (pose.dual) {
        leftArm.rotation.x = 0.3;
        rightArm.rotation.x = 0.3;
        leftArm.rotation.z = 0.12;
        rightArm.rotation.z = -0.1;
        leftArmRig.elbow.rotation.x = 0;
        rightArmRig.elbow.rotation.x = 0;
        gunHoldLeft.rotation.x = -0.8;
        curlDigits(leftDigits, 0.7);
      } else {
        leftArm.rotation.x = 0.15 - armSwing * 0.45 + (moving ? 0 : Math.sin(t * 1.4) * 0.04);
        rightArm.rotation.x = 0.3 + armSwing * 0.05;
        leftArm.rotation.z = 0.2;
        rightArm.rotation.z = -0.1;
        leftArmRig.elbow.rotation.x = -0.25 - Math.max(0, -armSwing) * 0.2;
        rightArmRig.elbow.rotation.x = 0;
        gunHoldLeft.rotation.x = -0.25;
        curlDigits(leftDigits, 0.35);
      }
      gunHold.rotation.x = -0.8;
      curlDigits(rightDigits, 0.65);
      const breathe = Math.sin(t * 1.8) * (moving ? 0.008 : 0.02);
      chest.scale.set(1, 1 + breathe, 1);
      torso.rotation.y = Math.sin(phase) * 0.07 * (moving ? sp : 0.15);
      torso.rotation.z = Math.cos(phase) * 0.035 * (moving ? sp : 0);
      torso.rotation.x = (moving ? 0.04 * sp : 0) + air * 0.12 + breathe;
      hips.rotation.y = -torso.rotation.y * 0.65;
      hips.rotation.z = Math.sin(phase) * 0.04 * (moving ? sp : 0);
      hips.position.y = 0.83 + (onGround && moving ? Math.abs(Math.sin(phase)) * 0.04 * sp : air * -0.05);
      head.rotation.z = -torso.rotation.z * 0.8;
      head.rotation.y = Math.sin(t * 0.7) * (moving ? 0.02 : 0.06);
      if (visor) visor.emissiveIntensity = 0.45 + Math.sin(t * 3.2) * 0.18;
    }

    weldMarine(root);
    // Hands, the head, and the arms are drawn, but they do not cast. The
    // torso and the legs carry the shadow.
    function castsBody(obj) {
      let n = obj.parent;
      while (n && n !== root) {
        if (n === head || n === leftArm || n === rightArm) return false;
        n = n.parent;
      }
      return true;
    }
    root.traverse(function (obj) {
      if (!obj.isMesh) return;
      obj.castShadow = castsBody(obj);
      obj.receiveShadow = false;
    });

    return {
      root, visor, gunHold, gunHoldLeft, pose, body: team, flashMats: [team, plate],
      leftLeg: left.hip, rightLeg: right.hip, leftArm, rightArm, torso, head, animate,
    };
  };

  RA.makeActor = function (opts) {
    const marine = opts.hidden ? null : RA.createMarine(opts.color, opts.name);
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
