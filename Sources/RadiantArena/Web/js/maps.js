window.RA = window.RA || {};

(function (RA) {
  function addSky(world, kind) {
    const sky = RA.makeSky(kind);
    world.group.add(sky);
    if ((kind === "aether" || kind === "aether-night" || kind === "mire") && RA.makeWeather) world.group.add(RA.makeWeather(kind));
    return sky;
  }

  function addBox(world, mat, x0, y0, z0, x1, y1, z1, opts) {
    opts = opts || {};
    if (x1 < x0) { const t = x0; x0 = x1; x1 = t; }
    if (y1 < y0) { const t = y0; y0 = y1; y1 = t; }
    if (z1 < z0) { const t = z0; z0 = z1; z1 = t; }
    const sx = x1 - x0, sy = y1 - y0, sz = z1 - z0;
    if (sx < 0.02 || sy < 0.02 || sz < 0.02) return null;
    const geo = RA.tiledBox(sx, sy, sz, opts.tile || 3);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set((x0 + x1) * 0.5, (y0 + y1) * 0.5, (z0 + z1) * 0.5);
    const dress = mat && (mat.transparent || mat.isShaderMaterial || mat.isMeshBasicMaterial);
    mesh.castShadow = !dress;
    mesh.receiveShadow = !dress;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    world.group.add(mesh);
    if (opts.solid !== false) {
      world.solids.push({
        min: new THREE.Vector3(x0, y0, z0),
        max: new THREE.Vector3(x1, y1, z1),
      });
    }
    return mesh;
  }

  function addSolid(world, x0, y0, z0, x1, y1, z1) {
    world.solids.push({
      min: new THREE.Vector3(Math.min(x0, x1), Math.min(y0, y1), Math.min(z0, z1)),
      max: new THREE.Vector3(Math.max(x0, x1), Math.max(y0, y1), Math.max(z0, z1)),
    });
  }

  function stairSpec(x, z, y0, y1, dir, width, stepH, stepD) {
    stepH = stepH || 0.28;
    stepD = stepD || 0.62;
    const rise = y1 - y0;
    const steps = Math.max(2, Math.round(rise / stepH));
    return { x, z, y0, dir, width, steps, sh: rise / steps, sd: stepD };
  }

  function addStairs(world, mat, x, z, y0, y1, dir, width, stepH, stepD) {
    const spec = stairSpec(x, z, y0, y1, dir, width, stepH, stepD);
    const sh = spec.sh, sd = spec.sd, steps = spec.steps;
    for (let i = 0; i < steps; i++) {
      const yy0 = y0 + i * sh;
      // The extra thickness seals the joint with the next riser. On the last
      // tread it would stand proud of the landing and trip the step-up.
      const yy1 = yy0 + sh + (i === steps - 1 ? 0 : 0.02);
      if (dir === "+z") addSolid(world, x, yy0, z + i * sd, x + width, yy1, z + (i + 1) * sd);
      else if (dir === "-z") addSolid(world, x, yy0, z - (i + 1) * sd, x + width, yy1, z - i * sd);
      else if (dir === "+x") addSolid(world, x + i * sd, yy0, z, x + (i + 1) * sd, yy1, z + width);
      else addSolid(world, x - (i + 1) * sd, yy0, z, x - i * sd, yy1, z + width);
    }
    const chunk = 4;
    for (let i = 0; i < steps; i += chunk) {
      const n = Math.min(chunk, steps - i);
      const yy0 = y0 + i * sh;
      const yy1 = y0 + (i + n) * sh + (i + n >= steps ? 0 : 0.02);
      if (dir === "+z") addBox(world, mat, x, yy0, z + i * sd, x + width, yy1, z + (i + n) * sd, { tile: 1.2, solid: false });
      else if (dir === "-z") addBox(world, mat, x, yy0, z - (i + n) * sd, x + width, yy1, z - i * sd, { tile: 1.2, solid: false });
      else if (dir === "+x") addBox(world, mat, x + i * sd, yy0, z, x + (i + n) * sd, yy1, z + width, { tile: 1.2, solid: false });
      else addBox(world, mat, x - (i + n) * sd, yy0, z, x - i * sd, yy1, z + width, { tile: 1.2, solid: false });
    }
    return spec;
  }

  function stairWps(world, x, z, y0, y1, dir, width, stepH, stepD) {
    const spec = stairSpec(x, z, y0, y1, dir, width, stepH, stepD);
    const samples = [];
    for (let i = 0; i < spec.steps; i += 4) samples.push(i);
    if (samples[samples.length - 1] !== spec.steps - 1) samples.push(spec.steps - 1);
    for (let s = 0; s < samples.length; s++) {
      const i = samples[s];
      const yy = y0 + (i + 1) * spec.sh + 0.02;
      const along = (i + 0.5) * spec.sd;
      const across = width * 0.5;
      if (dir === "+z") wp(world, x + across, yy, z + along);
      else if (dir === "-z") wp(world, x + across, yy, z - along);
      else if (dir === "+x") wp(world, x + along, yy, z + across);
      else wp(world, x - along, yy, z + across);
    }
  }

  function lamp(world, x, y, z, mats) {
    addBox(world, mats.black, x - 0.35, y, z - 0.35, x + 0.35, y + 0.25, z + 0.35, { solid: false });
    addBox(world, mats.emissiveCyan, x - 0.22, y - 0.08, z - 0.22, x + 0.22, y, z + 0.22, { solid: false });
    world.lights.push({ x: x, y: y - 0.04, z: z, radius: 10 });
  }

  function strip(world, mat, x0, y0, z0, x1, y1, z1) {
    addBox(world, mat, x0, y0, z0, x1, y1, z1, { solid: false, tile: 1 });
  }

  function wp(world, x, y, z) {
    world.waypoints.push(new THREE.Vector3(x, y, z));
  }

  function spawn(world, x, y, z, yaw) {
    world.spawns.push({ pos: new THREE.Vector3(x, y, z), yaw: yaw || 0 });
  }

  function pickup(world, type, x, y, z) {
    world.pickups.push({ type, pos: new THREE.Vector3(x, y, z) });
  }

  function pad(world, x, y, z, vx, vy, vz) {
    world.pads.push({
      min: new THREE.Vector3(x - 0.8, y, z - 0.8),
      max: new THREE.Vector3(x + 0.8, y + 1.2, z + 0.8),
      vel: new THREE.Vector3(vx, vy, vz),
    });
    return { x, y, z };
  }

  // On the floor, within a step of a waypoint, off the pads and the stair runs.
  // Farther than that, a bot closes only while it is still beside the waypoint.
  RA.FLAG_HOMES = {
    foundry: [[-18, 0, 12], [18, 0, -12]],
    aether: [[-18, 0, 1.4], [18, 0, 1.4]],
    "aether-night": [[-18, 0, 1.4], [18, 0, 1.4]],
    warehouse: [[-22, 0, -19], [24, 0, -23.2]],
    carrier: [[16, 5.2, 70], [-16, 0, -70]],
    mire: [[-30, 1, 0], [30, 1, 0]],
  };

  RA.MAP_INFO = {
    foundry: {
      title: "DM-FOUNDRY",
      blurb: "Molten channels, catwalks, and a risky center. Close quarters with vertical fights.",
    },
    aether: {
      title: "DM-AETHER",
      blurb: "Twin towers over a sky fortress. Long sightlines for the Ion Rail, tight rooms inside. The stairs and landings are lit.",
    },
    "aether-night": {
      title: "DM-AETHER NIGHT",
      blurb: "The same fortress under a full moon. Moonlight lays the shadows, and the towers are lit inside.",
    },
    warehouse: {
      title: "DM-WAREHOUSE",
      blurb: "A tall depot of rooms and catwalks. The belt hits, the gantry load drops if you shoot it, and the hoist shoves the loft lip.",
    },
    carrier: {
      title: "DM-CARRIER",
      blurb: "A carrier underway. Engineering burns around a live core, and the shuttle bay vents to space if the field drops.",
    },
    mire: {
      title: "DM-MIRE",
      blurb: "A wide forested wetland. Boardwalks cross the bog, and the trees break the sightlines. Step off the wood and the water takes you.",
    },
  };

  RA.THEMES = {
    foundry: { sky: "foundry", fog: 0x1a100c, density: 0.009, hemiSky: 0xffc8a0, hemiGround: 0x4a2010, dir: 0xffb070, dirPos: [6, 9.5, 4], killY: -8 },
    aether: { sky: "aether", fog: 0x1a1630, density: 0.008, hemiSky: 0xffd0a0, hemiGround: 0x243050, dir: 0xffd8b0, dirPos: [18, 22, 12], killY: -18 },
    "aether-night": { sky: "aether-night", fog: 0x070b18, density: 0.01, hemiSky: 0x24365c, hemiGround: 0x10141c, dir: 0xd7e4ff, dirPos: [-8, 26, 10], killY: -18 },
    warehouse: { sky: "warehouse", fog: 0x12141a, density: 0.0065, hemiSky: 0xc5d0dc, hemiGround: 0x3a332c, dir: 0xffe2c4, dirPos: [18, 26, 8], killY: -20 },
    carrier: { sky: "carrier", fog: 0x070b12, density: 0.0042, hemiSky: 0x24344c, hemiGround: 0x0c1016, dir: 0xd5e2f2, dirPos: [10, 22, 16], killY: -12 },
    mire: { sky: "mire", fog: 0x1a2c26, density: 0.011, hemiSky: 0xc5d6c0, hemiGround: 0x1a2e22, dir: 0xfff0d0, dirPos: [14, 18, 8], killY: -14 },
  };

  RA.FORGE_MATS = ["concrete", "steel", "darkSteel", "rust", "hazard", "grate", "stone", "tealMetal", "trim", "black", "wood", "peat", "bog", "leaf", "reed", "glass", "cyan", "orange", "gold"];
  RA.FORGE_DRESS = { glass: true, cyan: true, orange: true, gold: true, leaf: true, reed: true, bog: true };
  RA.FORGE_PROPS = [
    { id: "crate", label: "CRATE", note: "A wood box. It stops a walk." },
    { id: "belt", label: "BELT", note: "A roller lane. The crate runs along AIM. It shoves and hits." },
    { id: "gantry", label: "GANTRY", note: "A sled along AIM. Shoot the load and it drops." },
    { id: "hoist", label: "HOIST", note: "A deck that rides up. AIM is the knock. The deck stays square to the grid." },
    { id: "core", label: "CORE", note: "Standing in it burns. Falling through it kills." },
    { id: "field", label: "FIELD", note: "A bay door. AIM is the blow. F at the switch, or shoot it." },
    { id: "tree", label: "TREE", note: "A trunk, roots, and a crown. The trunk stops a walk. The leaves do not.", scenery: true },
    { id: "reed", label: "REED", note: "Cattails. They do not stop a walk.", scenery: true },
    { id: "lily", label: "LILY", note: "A pad on the water. It does not stop a walk.", scenery: true },
    { id: "tuft", label: "TUFT", note: "A clump of grass. It does not stop a walk.", scenery: true },
    { id: "hummock", label: "HUMMOCK", note: "A low peat mound. It stops a walk.", scenery: true },
    { id: "boards", label: "BOARDS", note: "Duckboards along AIM, with mud at the sides.", scenery: true },
  ];
  RA.FORGE_ITEMS = ["health", "vial", "mega", "armor", "ammo", "shock", "shard", "rocket", "stinger", "sludge", "rail", "nova"];
  RA.FORGE_ITEM_INFO = {
    health: { label: "HEALTH", note: "25 health, up to 100" },
    vial: { label: "VIAL", note: "15 health, up to 100" },
    mega: { label: "MEGA", note: "100 health, up to 200, then back to 100" },
    armor: { label: "ARMOR", note: "50 armor, up to 100" },
    ammo: { label: "AMMO", note: "Rounds for the gun you hold: rail 4, rocket 5, shard 8, sludge 12, shock 15, enforcer 40, stinger 45" },
    shock: { label: "SHOCK", note: "Shock Lance. A bolt, or an orb" },
    shard: { label: "SHARD", note: "Shard Cannon. A spread, or a grenade that bounces" },
    rocket: { label: "ROCKET", note: "Rocket Pod. A blast, or a slow grenade" },
    stinger: { label: "STINGER", note: "Stinger. A stream of needles" },
    sludge: { label: "SLUDGE", note: "Sludge Gun. A blob and a puddle" },
    rail: { label: "RAIL", note: "Ion Rail. Hold to charge the shot" },
    nova: { label: "NOVA", note: "Nova Core. One large blast" },
  };
  RA.customMaps = {};

  function buildFoundry(mats) {
    const world = newWorld("foundry", {
      fog: 0x1a100c,
      density: 0.009,
      hemiSky: 0xffc8a0,
      hemiGround: 0x4a2010,
      dir: 0xffb070,
      dirPos: [6, 9.5, 4],
      killY: -8,
    });
    addSky(world, "foundry");

    const X = 22, Z = 16, C = 12.4;
    const px = 6.6, pz = 5.2;
    const rim = 0.45;
    const pitX = px + rim;
    const pitZ = pz + rim;

    // Floors stop at the outer face of the rust rim. Sharing that top put
    // concrete and rust on the same pixels around the pit.
    addBox(world, mats.concrete, -X, -1, -Z, X, 0, -pitZ);
    addBox(world, mats.concrete, -X, -1, pitZ, X, 0, Z);
    addBox(world, mats.steel, -X, -1, -pitZ, -pitX, 0, pitZ);
    addBox(world, mats.steel, pitX, -1, -pitZ, X, 0, pitZ);

    addBox(world, mats.rust, -px, -5.2, -pz, px, -4.55, pz);
    addBox(world, mats.rust, -pitX, -5.1, -pz, -px, 0, pz);
    addBox(world, mats.rust, px, -5.1, -pz, pitX, 0, pz);
    addBox(world, mats.rust, -pitX, -5.1, -pitZ, pitX, 0, -pz);
    addBox(world, mats.rust, -pitX, -5.1, pz, pitX, 0, pitZ);
    strip(world, mats.hazard, -px - 0.2, 0.02, -pz - 0.2, px + 0.2, 0.1, -pz + 0.35);
    strip(world, mats.hazard, -px - 0.2, 0.02, pz - 0.35, px + 0.2, 0.1, pz + 0.2);

    const lavaGeo = new THREE.PlaneGeometry(px * 2 - 0.3, pz * 2 - 0.3, 1, 1);
    lavaGeo.rotateX(-Math.PI / 2);
    const lava = new THREE.Mesh(lavaGeo, mats.lava);
    lava.position.set(0, -4.5, 0);
    world.group.add(lava);
    world.lavaMeshes.push(lava);
    world.lava.push({ min: new THREE.Vector3(-px, -5.1, -pz), max: new THREE.Vector3(px, -4.2, pz) });
    const lavaLight = new THREE.PointLight(0xff6611, 8, 18, 2);
    lavaLight.position.set(0, -2.4, 0);
    world.group.add(lavaLight);

    addBox(world, mats.darkSteel, -X - 1.1, 0, -Z - 1.1, -X, C, Z + 1.1);
    addBox(world, mats.darkSteel, X, 0, -Z - 1.1, X + 1.1, C, Z + 1.1);
    addBox(world, mats.darkSteel, -X, 0, -Z - 1.1, X, C, -Z);
    addBox(world, mats.darkSteel, -X, 0, Z, X, C, Z + 1.1);
    addBox(world, mats.darkSteel, -X, C, -Z, X, C + 0.8, Z, { tile: 6, castShadow: false });

    [[-8.6, -6.6], [8.6, -6.6], [-8.6, 6.6], [8.6, 6.6]].forEach(([x, z]) => {
      addBox(world, mats.steel, x - 0.7, 0, z - 0.7, x + 0.7, 8.6, z + 0.7, { tile: 2 });
      const face = 0.7, gap = 0.02, thick = 0.06, y0 = 4.22, y1 = 4.38;
      strip(world, mats.emissiveOrange, x - face, y0, z - face - gap - thick, x + face, y1, z - face - gap);
      strip(world, mats.emissiveOrange, x - face, y0, z + face + gap, x + face, y1, z + face + gap + thick);
      strip(world, mats.emissiveOrange, x - face - gap - thick, y0, z - face, x - face - gap, y1, z + face);
      strip(world, mats.emissiveOrange, x + face + gap, y0, z - face, x + face + gap + thick, y1, z + face);
    });

    addBox(world, mats.steel, -X + 0.4, 6.95, Z - 3.2, X - 0.4, 7.22, Z - 0.3, { tile: 2 });
    addBox(world, mats.steel, -X + 0.4, 6.95, -Z + 0.3, X - 0.4, 7.22, -Z + 3.2, { tile: 2 });
    addBox(world, mats.steel, -X + 0.4, 6.95, -Z + 3.2, -X + 3.4, 7.22, Z - 3.2, { tile: 2 });
    addBox(world, mats.steel, X - 3.4, 6.95, -Z + 3.2, X - 0.4, 7.22, Z - 3.2, { tile: 2 });
    addBox(world, mats.grate, -8.5, 7.05, -1.15, 8.5, 7.22, 1.15, { tile: 1.4 });
    strip(world, mats.emissiveCyan, -8.5, 7.24, -1.15, 8.5, 7.32, -1.05);
    strip(world, mats.emissiveCyan, -8.5, 7.24, 1.05, 8.5, 7.32, 1.15);
    // Every catwalk top is 7.22. A 6 cm lip still trips the full step-up,
    // and two tops on the same patch flicker.
    const catTop = 7.22;
    const catSteps = Math.round(catTop / 0.3);
    const catRun = catSteps * 0.62;
    const westLand = -12.5 + catRun;
    const eastLand = 12.5 - catRun;
    addBox(world, mats.steel, -X + 3.4, 6.95, westLand, -8.5, catTop, 4.7, { tile: 2 });
    addBox(world, mats.steel, -10.4, 6.95, 0.85, -8.5, catTop, westLand, { tile: 2 });
    addBox(world, mats.steel, -8.5, 6.95, 1.15, -8.35, catTop, 4.7, { tile: 2 });
    addBox(world, mats.steel, 8.5, 6.95, -4.7, X - 3.4, catTop, eastLand, { tile: 2 });
    addBox(world, mats.steel, 8.5, 6.95, eastLand, 10.4, catTop, -0.85, { tile: 2 });
    addBox(world, mats.steel, 8.35, 6.95, -4.7, 8.5, catTop, -1.15, { tile: 2 });

    addBox(world, mats.steel, 14.5, 0, -4.2, 21.6, 1.35, 4.2);
    addBox(world, mats.steel, -21.6, 0, -4.2, -14.5, 1.35, 4.2);
    strip(world, mats.hazard, 14.5, 1.37, -4.2, 21.6, 1.44, -3.9);
    strip(world, mats.hazard, -21.6, 1.37, -4.2, -14.5, 1.44, -3.9);

    addStairs(world, mats.steel, -17.4, -12.5, 0, 7.22, "+z", 2.15, 0.3);
    stairWps(world, -17.4, -12.5, 0, 7.22, "+z", 2.15, 0.3);
    addStairs(world, mats.steel, 15.25, 12.5, 0, 7.22, "-z", 2.15, 0.3);
    stairWps(world, 15.25, 12.5, 0, 7.22, "-z", 2.15, 0.3);
    addStairs(world, mats.steel, -12.5, 10.5, 0, 7.22, "+x", 2.15, 0.3);
    stairWps(world, -12.5, 10.5, 0, 7.22, "+x", 2.15, 0.3);
    wp(world, 2.07, 7.24, 12.9);
    addStairs(world, mats.steel, 12.5, -12.65, 0, 7.22, "-x", 2.15, 0.3);
    stairWps(world, 12.5, -12.65, 0, 7.22, "-x", 2.15, 0.3);
    wp(world, -2.07, 7.24, -12.9);
    addStairs(world, mats.steel, -12.3, -0.8, 0, 1.35, "-x", 1.6, 0.34, 0.55);
    stairWps(world, -12.3, -0.8, 0, 1.35, "-x", 1.6, 0.34, 0.55);
    wp(world, -11.5, 0.05, 0);
    addStairs(world, mats.steel, 12.3, -0.8, 0, 1.35, "+x", 1.6, 0.34, 0.55);
    stairWps(world, 12.3, -0.8, 0, 1.35, "+x", 1.6, 0.34, 0.55);
    wp(world, 11.5, 0.05, 0);

    addBox(world, mats.trim, -X + 0.05, 3.4, -Z + 0.05, X - 0.05, 3.7, -Z + 0.18, { solid: false });
    addBox(world, mats.trim, -X + 0.05, 3.4, Z - 0.18, X - 0.05, 3.7, Z - 0.05, { solid: false });
    strip(world, mats.emissiveOrange, -X + 0.2, 3.5, -Z + 0.2, X - 0.2, 3.62, -Z + 0.32);

    for (let x = -16; x <= 16; x += 16) {
      for (let z = -10; z <= 10; z += 20) {
        lamp(world, x, C - 0.27, z, mats);
      }
    }

    for (let z = -12; z <= 12; z += 6) {
      // The wall occupies x -23.1 to -22. A pipe through that slab flickers
      // where the two surfaces meet, so the run stops on each face.
      [[-25.5, -23.12], [-21.98, -17.5]].forEach((span) => {
        const len = span[1] - span[0];
        const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, len, 10), mats.rust);
        pipe.rotation.z = Math.PI / 2;
        pipe.position.set((span[0] + span[1]) * 0.5, 9.4, z);
        pipe.castShadow = false;
        world.group.add(pipe);
      });
    }

    const p = pad(world, 0, 0.02, 9.2, 0, 21, 0);
    addBox(world, mats.emissiveGold, p.x - 0.7, 0.02, p.z - 0.7, p.x + 0.7, 0.14, p.z + 0.7, { solid: false });
    pad(world, 0, 0.02, -9.2, 0, 21, 0);
    addBox(world, mats.emissiveGold, -0.7, 0.02, -9.9, 0.7, 0.14, -8.5, { solid: false });

    function faceOrigin(x, z) {
      return Math.atan2(x, z);
    }
    spawn(world, -18, 0, -12, faceOrigin(-18, -12));
    spawn(world, 18, 0, -12, faceOrigin(18, -12));
    spawn(world, -18, 0, 12, faceOrigin(-18, 12));
    spawn(world, 18, 0, 12, faceOrigin(18, 12));
    spawn(world, 0, 0, -14, 0);
    spawn(world, 0, 0, 14, Math.PI);
    spawn(world, -19.5, 7.22, 0, Math.PI / 2);
    spawn(world, 19.5, 7.22, 0, -Math.PI / 2);
    spawn(world, 18, 1.35, 0, Math.PI);
    spawn(world, -18, 1.35, 0, 0);

    pickup(world, "shock", -18, 1.55, 0);
    pickup(world, "stinger", 18, 1.55, 0);
    pickup(world, "shard", -19, 7.45, 14);
    pickup(world, "rocket", 19, 7.45, -14);
    pickup(world, "rail", 0, 7.5, 14.4);
    pickup(world, "sludge", 0, 7.5, -14.4);
    pickup(world, "nova", 0, 7.55, 0);
    pickup(world, "health", -10, 0.4, -12);
    pickup(world, "health", 10, 0.4, 12);
    pickup(world, "vial", -8, 0.35, 8);
    pickup(world, "vial", 8, 0.35, -8);
    pickup(world, "armor", 0, 0.45, -14.5);
    pickup(world, "mega", 0, 0.5, 14.5);
    pickup(world, "ammo", -14, 0.35, 8);
    pickup(world, "ammo", 14, 0.35, -8);

    [
      [-18, 0, -12], [18, 0, -12], [-18, 0, 12], [18, 0, 12],
      [0, 0, -14], [0, 0, 14], [-18, 1.35, 0], [18, 1.35, 0],
      [-19, 7.22, 0], [19, 7.22, 0], [0, 7.22, 0],
      [-19.2, 7.22, 3.6], [-14, 7.22, 3.6], [-9.6, 7.22, 3.6], [-9.2, 7.22, 1.0], [-6.5, 7.22, 0.4],
      [19.2, 7.22, -3.6], [14, 7.22, -3.6], [9.6, 7.22, -3.6], [9.2, 7.22, -1.0], [6.5, 7.22, -0.4],
      [-19, 7.22, 14], [19, 7.22, -14], [0, 7.22, 14], [0, 7.22, -14],
      [-9.5, 7.22, 14], [9.5, 7.22, 14], [19, 7.22, 14],
      [-19, 7.22, -14], [-9.5, 7.22, -14], [9.5, 7.22, -14],
      [-8, 0, 8], [8, 0, -8], [3.2, 0, 7.2], [-3.2, 0, -7.2],
      [-18, 0, -14.6], [18, 0, 14.6], [-9, 0, -14.2], [9, 0, 14.2],
      [-10, 0, -8], [10, 0, 8],
    ].forEach((p) => wp(world, p[0], p[1], p[2]));

    return world;
  }

  function subtractXZ(rect, hole) {
    const x0 = Math.max(rect.x0, hole.x0);
    const x1 = Math.min(rect.x1, hole.x1);
    const z0 = Math.max(rect.z0, hole.z0);
    const z1 = Math.min(rect.z1, hole.z1);
    if (x1 - x0 < 0.02 || z1 - z0 < 0.02) return [rect];
    const out = [];
    if (z0 - rect.z0 > 0.02) out.push({ x0: rect.x0, z0: rect.z0, x1: rect.x1, z1: z0 });
    if (rect.z1 - z1 > 0.02) out.push({ x0: rect.x0, z0: z1, x1: rect.x1, z1: rect.z1 });
    if (x0 - rect.x0 > 0.02) out.push({ x0: rect.x0, z0: z0, x1: x0, z1: z1 });
    if (rect.x1 - x1 > 0.02) out.push({ x0: x1, z0: z0, x1: rect.x1, z1: z1 });
    return out;
  }

  function addSlab(world, mat, x0, y, z0, x1, z1, holes) {
    let rects = [{ x0, z0, x1, z1 }];
    for (let h = 0; h < holes.length; h++) {
      const next = [];
      for (let i = 0; i < rects.length; i++) {
        const parts = subtractXZ(rects[i], holes[h]);
        for (let p = 0; p < parts.length; p++) next.push(parts[p]);
      }
      rects = next;
    }
    for (let i = 0; i < rects.length; i++) {
      const r = rects[i];
      addBox(world, mat, r.x0, y - 0.28, r.z0, r.x1, y, r.z1, { tile: 2 });
    }
  }

  function towerFlight(cx, cz, level) {
    const half = 4.1, wall = 0.45;
    const stepD = 0.36, stepH = 0.375, width = 2.0;
    const y0 = level * 6;
    const x0 = cx - half + wall + 1.15;
    const zIn = cz - (half - wall);
    const zOut = cz + (half - wall);
    const margin = 0.15;
    const z0 = level === 0 ? zIn + margin : zOut - margin - width;
    return { x0, z0, y0, y1: y0 + 6, dir: "+x", width, stepH, stepD };
  }

  function flightHole(cx, cz, level) {
    const f = towerFlight(cx, cz, level);
    const steps = Math.max(2, Math.round((f.y1 - f.y0) / f.stepH));
    return {
      x0: f.x0,
      x1: f.x0 + steps * f.stepD,
      z0: f.z0,
      z1: f.z0 + f.width,
    };
  }

  function buildTowerFlight(world, mats, cx, cz, level) {
    const f = towerFlight(cx, cz, level);
    addStairs(world, mats.tealMetal, f.x0, f.z0, f.y0, f.y1, f.dir, f.width, f.stepH, f.stepD);
    stairWps(world, f.x0, f.z0, f.y0, f.y1, f.dir, f.width, f.stepH, f.stepD);
    const pocketX = f.x0 - 0.55;
    wp(world, pocketX, f.y0 + 0.05, f.z0 + f.width * 0.5);
    const mouthZ = level === 0 ? f.z0 + f.width + 0.7 : f.z0 - 0.7;
    wp(world, pocketX, f.y0 + 0.05, mouthZ);
    const steps = Math.max(2, Math.round((f.y1 - f.y0) / f.stepH));
    const landX = f.x0 + (steps - 0.5) * f.stepD;
    const landZ = level === 0 ? f.z0 + f.width + 0.35 : f.z0 - 0.35;
    wp(world, landX, f.y1 + 0.02, landZ);
  }

  function addTower(world, mats, cx, cz, innerSign) {
    const half = 4.1;
    const wall = 0.45;
    const floors = 2;
    const fh = 6;
    const height = floors * fh + 0.3;
    const slabT = 0.28;
    const inner = half - wall;
    for (let f = 0; f <= floors; f++) {
      const y = f * fh;
      const holes = [];
      if (f === 1) holes.push(flightHole(cx, cz, 0));
      if (f === 2) holes.push(flightHole(cx, cz, 1));
      addSlab(world, mats.tealMetal, cx - half, y, cz - half, cx + half, cz + half, holes);
      if (f < floors) {
        // Sit on the outer face. Flush with the wall, the band shares that
        // surface and the two fight for the same pixels.
        strip(world, mats.goldTrim, cx - half, y + 2.6, cz - half - 0.05, cx + half, y + 2.75, cz - half);
      }
    }
    // The shell stops under each slab. Through that band the floor is the
    // only outer face, so the wall and the floor do not share a skin.
    function addShell(x0, z0, x1, z1) {
      let y = 0;
      for (let f = 1; f <= floors; f++) {
        const top = f * fh;
        addBox(world, mats.tealMetal, x0, y, z0, x1, top - slabT, z1);
        y = top;
      }
      addBox(world, mats.tealMetal, x0, y, z0, x1, height, z1);
    }
    addShell(cx - half, cz + inner, cx + half, cz + half);
    addShell(cx - half, cz - half, cx + half, cz - inner);
    const doorX0 = innerSign < 0 ? cx + half - wall : cx - half;
    const doorX1 = innerSign < 0 ? cx + half : cx - half + wall;
    if (innerSign < 0) addShell(cx - half, cz - inner, cx - half + wall, cz + inner);
    else addShell(cx + half - wall, cz - inner, cx + half, cz + inner);
    for (let f = 0; f < floors + 1; f++) {
      const y0 = f * fh;
      addBox(world, mats.tealMetal, doorX0, y0, cz - inner, doorX1, y0 + 2.5, cz - 1.0);
      addBox(world, mats.tealMetal, doorX0, y0, cz + 1.0, doorX1, y0 + 2.5, cz + inner);
      const yNext = y0 + fh;
      if (y0 + 2.5 < height - 0.05 && yNext <= floors * fh + 0.001) {
        addBox(world, mats.tealMetal, doorX0, y0 + 2.5, cz - inner, doorX1, yNext - slabT, cz + inner);
      }
    }
    const glass = new THREE.Mesh(new THREE.BoxGeometry(half * 1.4, 2.2, 0.08), mats.glass);
    glass.position.set(cx, 9.2, cz + half - 0.2);
    world.group.add(glass);
  }

  function buildAether(mats, night) {
    const world = newWorld(night ? "aether-night" : "aether", night ? {
      fog: 0x070b18,
      density: 0.01,
      hemiSky: 0x24365c,
      hemiGround: 0x10141c,
      dir: 0xd7e4ff,
      dirPos: [-8, 26, 10],
      killY: -18,
    } : {
      fog: 0x1a1630,
      density: 0.008,
      hemiSky: 0xffd0a0,
      hemiGround: 0x243050,
      dir: 0xffd8b0,
      dirPos: [18, 22, 12],
      killY: -18,
    });
    addSky(world, night ? "aether-night" : "aether");

    addBox(world, mats.stone, -10, -1, -8, 10, 0, 8, { tile: 4 });
    // Side courts stop where the center court and the tower floors already
    // are. Two meshes on that same top were the pattern flickering underfoot.
    const courtHalf = 4.1;
    const westFace = -18 + courtHalf;
    const eastFace = 18 - courtHalf;
    addBox(world, mats.stone, -22, -1, courtHalf, westFace, 0, 5.5, { tile: 4 });
    addBox(world, mats.stone, -22, -1, -5.5, westFace, 0, -courtHalf, { tile: 4 });
    addBox(world, mats.stone, westFace, -1, -5.5, -10, 0, 5.5, { tile: 4 });
    addBox(world, mats.stone, 10, -1, -5.5, eastFace, 0, 5.5, { tile: 4 });
    addBox(world, mats.stone, eastFace, -1, courtHalf, 22, 0, 5.5, { tile: 4 });
    addBox(world, mats.stone, eastFace, -1, -5.5, 22, 0, -courtHalf, { tile: 4 });
    addBox(world, mats.stone, -5, -1, 8, 5, 0, 14.5, { tile: 3 });
    addBox(world, mats.stone, -5, -1, -14.5, 5, 0, -8, { tile: 3 });

    strip(world, mats.goldTrim, -10, 0.03, -8, 10, 0.1, -7.85);
    strip(world, mats.goldTrim, -10, 0.03, 7.85, 10, 0.1, 8);

    addTower(world, mats, -18, 0, -1);
    addTower(world, mats, 18, 0, 1);
    buildTowerFlight(world, mats, -18, 0, 0);
    buildTowerFlight(world, mats, -18, 0, 1);
    buildTowerFlight(world, mats, 18, 0, 0);
    buildTowerFlight(world, mats, 18, 0, 1);

    // The center pad's velocity is straight up. A solid deck over that column
    // stops the boost on the underside, so the middle of this span stays open
    // and the east deck is the landing. The north plank keeps the bridge walkable.
    // Tops match the tower floors (6 and 12). A higher lip at the doorway is a
    // wall to the body, and the 0.4 step-up hops over it.
    const westDoor = -18 + 4.1;
    const eastDoor = 18 - 4.1;
    const deck = 0.26;
    addBox(world, mats.tealMetal, westDoor, 6 - deck, -1.25, -1.05, 6, 1.25, { tile: 2 });
    addBox(world, mats.tealMetal, 1.05, 6 - deck, -1.25, eastDoor, 6, 1.25, { tile: 2 });
    addBox(world, mats.tealMetal, -2.2, 6 - deck, 1.25, 2.2, 6, 2.5, { tile: 2 });
    addBox(world, mats.tealMetal, westDoor, 12 - deck, -1.25, eastDoor, 12, 1.25, { tile: 2 });
    strip(world, mats.goldTrim, westDoor, 6.03, -1.25, -1.05, 6.75, -1.12);
    strip(world, mats.goldTrim, 1.05, 6.03, -1.25, eastDoor, 6.75, -1.12);
    strip(world, mats.goldTrim, westDoor, 6.03, 1.12, -1.05, 6.75, 1.25);
    strip(world, mats.goldTrim, 1.05, 6.03, 1.12, eastDoor, 6.75, 1.25);
    strip(world, mats.emissiveCyan, westDoor, 12.03, -1.25, eastDoor, 12.17, -1.12);
    strip(world, mats.emissiveCyan, westDoor, 12.03, 1.12, eastDoor, 12.17, 1.25);

    addBox(world, mats.stone, -2.4, 2.7, -2.4, 2.4, 3.0, 2.4);
    const jp = pad(world, 0, 3.02, 0, 0, 14.5, 0);
    addBox(world, mats.emissiveGold, jp.x - 0.7, 3.03, jp.z - 0.7, jp.x + 0.7, 3.15, jp.z + 0.7, { solid: false });
    pad(world, 0, 0.02, 12.5, 0, 19, 0);
    addBox(world, mats.emissiveGold, -0.7, 0.03, 11.8, 0.7, 0.15, 13.2, { solid: false });
    pad(world, 0, 0.02, -12.5, 0, 19, 0);
    addBox(world, mats.emissiveGold, -0.7, 0.03, -13.2, 0.7, 0.15, -11.8, { solid: false });
    // No pads on the tower doors. The old plates at x = ±12 sat on the only
    // walk in, and the boost hit the header over the opening.
    // Run ends on the pedestal face (x = 2.4). A longer run sat inside it.
    addStairs(world, mats.stone, 7.7, 0.9, 0, 3, "-x", 1.7, 0.3, 0.53);
    stairWps(world, 7.7, 0.9, 0, 3, "-x", 1.7, 0.3, 0.53);

    if (!night) {
      const sun = new THREE.PointLight(0xffaa66, 2.2, 36, 2);
      sun.position.set(20, 14, 16);
      world.group.add(sun);
    }

    // The shell blocks the sun and the moon. A lamp level with a tread misses
    // the riser, so each flight is lit from above its low end, its middle, and
    // the opening over the last steps. A ceiling lamp covers the landing.
    // raLive keeps these out of the light map so the pool is not counted twice.
    [-18, 18].forEach(function (x) {
      const towardDoor = -Math.sign(x);
      [
        [x - 3.3, 3.45, -2.5, 26, 6.2],
        [x - 0.35, 5.15, -2.5, 24, 6.2],
        [x + 2.1, 8.15, -2.6, 22, 5.8],
        [x + towardDoor * 1.25, 4.95, 0.25, 52, 8.2],
        [x - 3.3, 9.45, 2.5, 26, 6.2],
        [x - 0.35, 11.15, 2.5, 24, 6.2],
        [x + 2.0, 13.05, 2.5, 22, 6.2],
        [x + towardDoor * 1.25, 10.95, -0.25, 52, 8.2],
      ].forEach(function (p) {
        const fill = new THREE.PointLight(0xffe2c2, p[3], p[4], 2);
        fill.position.set(p[0], p[1], p[2]);
        fill.userData.raLive = 1;
        world.group.add(fill);
        addBox(world, mats.emissiveGold, p[0] - 0.1, p[1] - 0.06, p[2] - 0.1, p[0] + 0.1, p[1] + 0.06, p[2] + 0.1, { solid: false });
      });
    });

    for (let i = 0; i < 7; i++) {
      const rock = new THREE.Mesh(RA.tiledBox(1.4 + i * 0.15, 0.7, 1.1, 1.5), mats.stone);
      rock.position.set(-28 + i * 3.5, -4 - (i % 3), -18 + (i % 4) * 6);
      rock.rotation.set(0.2 * i, 0.4 * i, 0.1);
      world.group.add(rock);
    }

    spawn(world, -8, 0, 6, 0.4);
    spawn(world, 8, 0, 6, -0.4);
    spawn(world, -8, 0, -6, 2.4);
    spawn(world, 8, 0, -6, -2.4);
    spawn(world, 3.2, 0, 13.8, Math.PI);
    spawn(world, -3.2, 0, -13.8, 0);
    spawn(world, -18, 6, 0, 1.57);
    spawn(world, 18, 6, 0, -1.57);
    spawn(world, -18, 12, 0, 1.57);
    spawn(world, 18, 12, 0, -1.57);

    pickup(world, "rail", -18, 12.4, 0);
    pickup(world, "rocket", 18, 12.4, 0);
    pickup(world, "shock", -18, 6.4, 0);
    pickup(world, "shard", 18, 6.4, 0);
    // In front of the tongue pads, not on them. Standing on the old spots
    // launched a bot before the gun was inside pickup range.
    pickup(world, "stinger", 0, 0.4, 10.5);
    pickup(world, "sludge", 0, 0.4, -10.5);
    pickup(world, "nova", 0, 3.4, 0);
    pickup(world, "mega", 4.2, 6.27, 0);
    pickup(world, "armor", -18, 0.4, 0);
    pickup(world, "health", 18, 0.4, 0);
    pickup(world, "vial", -6, 0.35, 4);
    pickup(world, "vial", 6, 0.35, -4);
    pickup(world, "ammo", -10, 0.35, 0);
    pickup(world, "ammo", 10, 0.35, 0);

    [
      [-8, 0, 6], [8, 0, 6], [-8, 0, -6], [8, 0, -6],
      [2.6, 0, 12], [0, 0, 10.5], [0, 0, 8.2], [3.2, 0, 13.8],
      [-2.6, 0, -12], [0, 0, -10.5], [0, 0, -8.2], [-3.2, 0, -13.8], [0, 0, 0],
      [-18, 0, 0], [18, 0, 0], [-18, 6, 0], [18, 6, 0],
      [-18, 12, 0], [18, 12, 0],
      [-16, 6, 0], [-14.5, 6, 0], [-12.5, 6, 0],
      [12.5, 6, 0], [14.5, 6, 0], [16, 6, 0],
      [-16, 12, 0], [-14.5, 12, 0], [-12.5, 12, 0],
      [12.5, 12, 0], [14.5, 12, 0], [16, 12, 0],
      [-9, 6, 0], [-1.6, 6, 0], [-1.6, 6, 1.9], [0, 6, 1.9],
      [1.6, 6, 1.9], [1.6, 6, 0], [4.2, 6, 0], [9, 6, 0],
      [-9, 12, 0], [0, 12, 0], [9, 12, 0],
      [-9, 0.05, 2.4], [-13.35, 0.05, 2.2], [-13.35, 0.05, 0],
      [9, 0.05, 2.4], [13.35, 0.05, 2.2], [13.35, 0.05, 0],
      [1.6, 3.02, 1.55], [0, 3.05, 1.05],
    ].forEach((p) => wp(world, p[0], p[1], p[2]));

    return world;
  }

  function ensureMireMats() {
    if (RA.mireMats && RA.mireMats.peat && RA.mireMats.leafDark) return RA.mireMats;
    const tex = RA.mireTex ? RA.mireTex(8) : null;
    RA.mireMats = {
      leaf: new THREE.MeshLambertMaterial({ color: 0x2f7a42 }),
      leafDark: new THREE.MeshLambertMaterial({ color: 0x1d4c2c }),
      reed: new THREE.MeshLambertMaterial({ color: 0x4e7a45 }),
      peat: new THREE.MeshLambertMaterial({ map: tex && tex.peat, color: 0xffffff }),
      bog: new THREE.MeshLambertMaterial({ map: tex && tex.bog, color: 0xffffff }),
    };
    if (RA.installShadowSoft) {
      RA.installShadowSoft(RA.mireMats.leaf);
      RA.installShadowSoft(RA.mireMats.leafDark);
      RA.installShadowSoft(RA.mireMats.reed);
      RA.installShadowSoft(RA.mireMats.peat);
      RA.installShadowSoft(RA.mireMats.bog);
    }
    return RA.mireMats;
  }
  RA.ensureMireMats = ensureMireMats;

  function mireDress(world, mesh) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.matrixAutoUpdate = false;
    mesh.updateMatrix();
    world.group.add(mesh);
    return mesh;
  }

  function placeMireTree(world, mats, x, y, z, h, yaw) {
    const pack = ensureMireMats();
    h = h || 4.4;
    yaw = yaw || 0;
    const leaf = pack.leaf;
    const leafDark = pack.leafDark;
    const trunkH = h * 0.58;
    const nodes = [];
    const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.32, trunkH, 6), mats.woodDark);
    trunk.position.set(x, y + trunkH * 0.5, z);
    nodes.push(mireDress(world, trunk));
    world.solids.push({
      min: new THREE.Vector3(x - 0.32, y, z - 0.32),
      max: new THREE.Vector3(x + 0.32, y + trunkH, z + 0.32),
    });
    for (let i = 0; i < 3; i++) {
      const a = yaw + i * 2.09;
      const root = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.1, 0.16), mats.woodDark);
      root.position.set(x + Math.cos(a) * 0.34, y + 0.08, z + Math.sin(a) * 0.34);
      root.rotation.y = -a;
      root.rotation.z = Math.cos(a) * 0.55;
      root.rotation.x = Math.sin(a) * 0.35;
      nodes.push(mireDress(world, root));
    }
    const arms = [
      [0.55, 0.15, -0.95],
      [-0.62, 0.4, 0.85],
      [0.1, -0.7, -0.7],
    ];
    for (let i = 0; i < arms.length; i++) {
      const arm = arms[i];
      const branch = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.08, 1.05, 5), mats.wood);
      branch.position.set(x + arm[0] * 0.45, y + trunkH * 0.82, z + arm[1] * 0.45);
      branch.rotation.z = arm[2];
      branch.rotation.y = yaw + i;
      nodes.push(mireDress(world, branch));
      const clump = new THREE.Mesh(
        new THREE.SphereGeometry(0.72 + (i % 2) * 0.18, 6, 5),
        i === 1 ? leafDark : leaf
      );
      clump.position.set(x + arm[0], y + h * (0.72 + i * 0.06), z + arm[1]);
      nodes.push(mireDress(world, clump));
    }
    const crown = new THREE.Mesh(new THREE.SphereGeometry(0.95, 7, 5), leaf);
    crown.position.set(x, y + h * 0.86, z);
    nodes.push(mireDress(world, crown));
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.48, 5, 4), leafDark);
    tip.position.set(x + 0.15, y + h * 1.02, z - 0.1);
    nodes.push(mireDress(world, tip));
    return nodes;
  }

  function buildMire(mats) {
    const world = newWorld("mire", {
      fog: 0x1a2c26,
      density: 0.011,
      hemiSky: 0xc5d6c0,
      hemiGround: 0x1a2e22,
      dir: 0xfff0d0,
      dirPos: [14, 18, 8],
      killY: -14,
    });
    world.hazard = "bog";
    addSky(world, "mire");

    ensureMireMats();
    const water = addBox(world, RA.mireMats.bog, -48, -8, -40, 48, 0.32, 40, { solid: false, tile: 8 });
    if (water) {
      water.userData.raNoCast = 1;
      water.receiveShadow = true;
      water.castShadow = false;
    }
    world.lava.push({
      min: new THREE.Vector3(-48, -12, -40),
      max: new THREE.Vector3(48, 0.55, 40),
      kind: "bog",
    });

    const peat = RA.mireMats.peat;
    function mud(x0, z0, x1, z1) {
      addBox(world, peat, x0, 0.55, z0, x1, 1, z1, { tile: 2.2 });
    }
    function duckboards(x0, z0, x1, z1) {
      const alongX = Math.abs(x1 - x0) >= Math.abs(z1 - z0);
      if (alongX) {
        const zMid = (z0 + z1) * 0.5;
        addBox(world, peat, x0, 0.4, zMid - 0.7, x1, 0.82, zMid + 0.7, { tile: 2.2 });
        addBox(world, mats.wood, x0, 0.82, zMid - 0.7, x1, 1, zMid + 0.7, { tile: 1.4 });
        addBox(world, peat, x0, 0.55, z0 - 0.9, x1, 1, zMid - 0.7, { tile: 2.2 });
        addBox(world, peat, x0, 0.55, zMid + 0.7, x1, 1, z1 + 0.9, { tile: 2.2 });
      } else {
        const xMid = (x0 + x1) * 0.5;
        addBox(world, peat, xMid - 0.7, 0.4, z0, xMid + 0.7, 0.82, z1, { tile: 2.2 });
        addBox(world, mats.wood, xMid - 0.7, 0.82, z0, xMid + 0.7, 1, z1, { tile: 1.4 });
        addBox(world, peat, x0 - 0.9, 0.55, z0, xMid - 0.7, 1, z1, { tile: 2.2 });
        addBox(world, peat, xMid + 0.7, 0.55, z0, x1 + 0.9, 1, z1, { tile: 2.2 });
      }
    }
    mud(-8, -7, 8, 7);
    mud(-7, 26, 7, 36);
    mud(-7, -36, 7, -26);
    mud(22, -9, 36, 9);
    mud(-36, -9, -22, 9);
    duckboards(-1.6, 7, 1.6, 26);
    duckboards(-1.6, -26, 1.6, -7);
    duckboards(8, -1.6, 22, 1.6);
    duckboards(-22, -1.6, -8, 1.6);

    const leaf = RA.mireMats.leaf;
    const leafDark = RA.mireMats.leafDark;
    const reed = RA.mireMats.reed;
    function dress(mesh) {
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      world.group.add(mesh);
    }
    function tree(x, z, h) {
      const yaw = ((Math.abs(x * 3.1 + z * 1.7) * 10) % 6) * 0.55;
      placeMireTree(world, mats, x, 1, z, h || 4.4, yaw);
    }
    [[-6, 4.6], [6, 4.6], [-6, -4.6], [6, -4.6], [-3.2, 5.4], [3.2, -5.4]].forEach(function (p) {
      tree(p[0], p[1], 4.2 + (Math.abs(p[0] + p[1]) % 3) * 0.35);
    });
    [[-5.4, 28.4], [5.4, 28.4], [-5.4, 33.6], [5.4, 33.6]].forEach(function (p) { tree(p[0], p[1], 5); });
    [[-5.4, -28.4], [5.4, -28.4], [-5.4, -33.6], [5.4, -33.6]].forEach(function (p) { tree(p[0], p[1], 4.6); });
    [[26, 6.2], [33, 6.2], [26, -6.2], [33, -6.2]].forEach(function (p) { tree(p[0], p[1], 4.8); });
    [[-26, 6.2], [-33, 6.2], [-26, -6.2], [-33, -6.2]].forEach(function (p) { tree(p[0], p[1], 5.1); });

    addBox(world, mats.wood, -3.2, 1, 2.1, -0.8, 1.38, 3.3);
    addBox(world, mats.wood, 0.9, 1, -3.2, 3.4, 1.32, -2.15);
    addBox(world, reed, 9.2, 0.35, 2.4, 9.55, 2.1, 2.7, { solid: false });
    addBox(world, reed, -9.5, 0.35, -2.6, -9.2, 1.9, -2.3, { solid: false });
    addBox(world, reed, 2.3, 0.35, 18, 2.6, 2.3, 18.35, { solid: false });
    addBox(world, reed, -2.6, 0.35, -18.4, -2.3, 2.05, -18.05, { solid: false });

    function nash(i, j) {
      const n = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
      return n - Math.floor(n);
    }
    function offPath(x, z) {
      if (Math.abs(x) < 1.7 && z > -34 && z < 34) return false;
      if (Math.abs(z) < 1.7 && x > -34 && x < 34) return false;
      return true;
    }
    function tuft(x, z, h) {
      addBox(world, reed, x, 1, z, x + 0.06, 1 + h, z + 0.06, { solid: false });
      addBox(world, leaf, x - 0.07, 1, z + 0.03, x - 0.01, 1 + h * 0.7, z + 0.1, { solid: false });
    }
    [[-8, -7, 8, 7], [-7, 26, 7, 36], [-7, -36, 7, -26], [22, -9, 36, 9], [-36, -9, -22, 9]].forEach(function (b) {
      for (let x = b[0] + 1.1; x < b[2] - 0.6; x += 2.2) {
        for (let z = b[1] + 1.1; z < b[3] - 0.6; z += 2.2) {
          const px = x + (nash(x, z) - 0.5) * 0.7;
          const pz = z + (nash(z, x) - 0.5) * 0.7;
          if (!offPath(px, pz)) continue;
          if (nash(x + 4, z - 2) > 0.38) tuft(px, pz, 0.35 + nash(x, z + 3) * 0.6);
        }
      }
    });
    [[4.4, 2.5], [-4.7, -2.2], [3.2, -3.4], [-2.2, 3.1], [30.5, 6.6], [-31.2, 6.4], [5.4, 33.2], [-5.4, -33.2]].forEach(function (p) {
      addBox(world, peat, p[0] - 0.7, 1, p[1] - 0.55, p[0] + 0.75, 1.26, p[1] + 0.55, { tile: 1.4 });
    });
    [[11, 6.5], [15, -6], [-13, 9], [-17, -7], [5, 18], [-6, -20], [24, 12], [-28, 12], [9, -16], [-11, 22], [32, -12], [-34, 6]].forEach(function (p, i) {
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.45 + (i % 3) * 0.12, 0.4, 0.05, 8), i % 2 ? leafDark : leaf);
      pad.position.set(p[0], 0.4, p[1]);
      dress(pad);
    });
    [[10.4, 4.2], [-11.2, -4.4], [3.4, 20], [-3.6, -19], [20, 6], [-21, -5]].forEach(function (p) {
      addBox(world, reed, p[0], 0.35, p[1], p[0] + 0.08, 2.15, p[1] + 0.08, { solid: false });
      addBox(world, reed, p[0] + 0.16, 0.35, p[1] + 0.1, p[0] + 0.22, 1.85, p[1] + 0.18, { solid: false });
      addBox(world, leafDark, p[0] - 0.02, 1.9, p[1] - 0.02, p[0] + 0.1, 2.05, p[1] + 0.1, { solid: false });
    });

    spawn(world, 6, 1, 3, Math.PI);
    spawn(world, -6, 1, -3, 0);
    spawn(world, 6, 1, -3, Math.PI);
    spawn(world, -6, 1, 3, 0);
    spawn(world, 30, 1, 4, -1.57);
    spawn(world, -30, 1, -4, 1.57);
    spawn(world, 0, 1.0, 32, Math.PI);
    spawn(world, 0, 1.0, -32, 0);

    pickup(world, "mega", 0, 1.4, 0);
    pickup(world, "rail", 0, 1.4, 31);
    pickup(world, "rocket", 0, 1.4, -31);
    pickup(world, "shock", 31, 1.4, 0);
    pickup(world, "shard", -31, 1.4, 0);
    pickup(world, "armor", 26, 1.4, 5);
    pickup(world, "health", -26, 1.4, -5);
    pickup(world, "nova", 0, 1.4, 4.5);
    pickup(world, "ammo", 6.5, 1.4, 0);
    pickup(world, "ammo", -6.5, 1.4, 0);
    pickup(world, "vial", 4, 1.4, -3);
    pickup(world, "vial", -4, 1.4, 3);

    [
      [0, 1, 0], [0, 1, 4], [0, 1, -4], [5, 1, 0], [-5, 1, 0],
      [0, 1, 8], [0, 1, 16], [0, 1, 24], [0, 1, 30],
      [4, 1, 30], [-4, 1, 30], [0, 1, 33],
      [0, 1, -8], [0, 1, -16], [0, 1, -24], [0, 1, -30],
      [4, 1, -30], [-4, 1, -30], [0, 1, -33],
      [12, 1, 0], [18, 1, 0], [26, 1, 0], [32, 1, 0],
      [28, 1, 5], [28, 1, -5],
      [-12, 1, 0], [-18, 1, 0], [-26, 1, 0], [-32, 1, 0],
      [-28, 1, 5], [-28, 1, -5],
    ].forEach(function (p) { wp(world, p[0], p[1], p[2]); });

    return world;
  }

  function newWorld(id, env) {
    return {
      id,
      group: new THREE.Group(),
      solids: [],
      spawns: [],
      pickups: [],
      waypoints: [],
      adj: [],
      pads: [],
      lights: [],
      lava: [],
      lavaMeshes: [],
      livePickups: [],
      movers: [],
      strikes: [],
      time: 0,
      env,
      killY: env.killY,
    };
  }

  function footSupported(solids, x, y, z) {
    const r = 0.2;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (x + r <= s.min.x || x - r >= s.max.x) continue;
      if (z + r <= s.min.z || z - r >= s.max.z) continue;
      const top = s.max.y;
      if (top < y - 0.28 || top > y + 0.2) continue;
      if (s.min.y > y + 0.05) continue;
      return true;
    }
    return false;
  }

  function bodyClear(world, a, b, tmpA, tmpB) {
    const sx = b.x - a.x, sz = b.z - a.z;
    const horiz = Math.hypot(sx, sz);
    const ox = horiz > 0.05 ? -sz / horiz * 0.38 : 0;
    const oz = horiz > 0.05 ? sx / horiz * 0.38 : 0;
    const offsets = [[0, 0], [ox, oz], [-ox, -oz]];
    const heights = [0.45, 1.1];
    for (let h = 0; h < heights.length; h++) {
      for (let k = 0; k < offsets.length; k++) {
        tmpA.set(a.x + offsets[k][0], a.y + heights[h], a.z + offsets[k][1]);
        tmpB.set(b.x + offsets[k][0], b.y + heights[h], b.z + offsets[k][1]);
        const dir = tmpB.clone().sub(tmpA);
        const len = dir.length();
        if (len < 0.05) continue;
        dir.multiplyScalar(1 / len);
        if (RA.raycastWorld(tmpA, dir, len - 0.25, world.solids)) return false;
      }
    }
    return true;
  }

  function padClear(world, a, b) {
    const steps = Math.max(2, Math.ceil(a.distanceTo(b) / 0.4));
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const x = a.x + (b.x - a.x) * t;
      const y = a.y + (b.y - a.y) * t;
      const z = a.z + (b.z - a.z) * t;
      for (let i = 0; i < world.pads.length; i++) {
        const p = world.pads[i];
        if (x > p.min.x - 0.2 && x < p.max.x + 0.2 &&
            z > p.min.z - 0.2 && z < p.max.z + 0.2 &&
            y > p.min.y - 0.4 && y < p.max.y) return false;
      }
    }
    return true;
  }

  function applyPose(m, t) {
    const p = m.pose(t);
    m.group.position.set(p.x, p.y, p.z);
    m.solid.min.set(p.x - m.hx, p.y - m.hy, p.z - m.hz);
    m.solid.max.set(p.x + m.hx, p.y + m.hy, p.z + m.hz);
    if (m.extras) {
      for (let i = 0; i < m.extras.length; i++) {
        const e = m.extras[i];
        e.solid.min.set(p.x + e.ox - e.hx, p.y + e.oy - e.hy, p.z + e.oz - e.hz);
        e.solid.max.set(p.x + e.ox + e.hx, p.y + e.oy + e.hy, p.z + e.oz + e.hz);
      }
    }
    if (m.onPose) m.onPose(p, t);
  }

  function makeMover(world, spec) {
    const solid = { min: new THREE.Vector3(), max: new THREE.Vector3(), mover: true };
    world.solids.push(solid);
    const group = new THREE.Group();
    group.name = spec.name;
    world.group.add(group);
    const mover = {
      name: spec.name,
      solid: solid,
      group: group,
      hx: spec.hx,
      hy: spec.hy,
      hz: spec.hz,
      pose: spec.pose,
      period: spec.period,
      navSweep: !!spec.navSweep,
      carry: !!spec.carry,
      push: spec.push === undefined ? true : spec.push,
      extras: [],
      onPose: null,
    };
    if (spec.extras) {
      for (let i = 0; i < spec.extras.length; i++) {
        const src = spec.extras[i];
        const eSolid = { min: new THREE.Vector3(), max: new THREE.Vector3(), mover: true };
        world.solids.push(eSolid);
        mover.extras.push({
          ox: src.ox, oy: src.oy, oz: src.oz,
          hx: src.hx, hy: src.hy, hz: src.hz,
          solid: eSolid,
        });
      }
    }
    spec.build(group);
    world.movers.push(mover);
    applyPose(mover, 0);
    return mover;
  }

  // Belt and gantry solids cover their whole travel while the nav graph is built,
  // then snap back to the pose at t = 0. The hoist is caged, so it is not swept:
  // a column up to the loft would look like a floor to the linker.
  function sweepMover(m) {
    const n = 48;
    const pad = 0.25;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    const boxes = (m.extras || []).map(function () {
      return { x0: Infinity, y0: Infinity, z0: Infinity, x1: -Infinity, y1: -Infinity, z1: -Infinity };
    });
    for (let i = 0; i <= n; i++) {
      const p = m.pose((i / n) * m.period);
      x0 = Math.min(x0, p.x - m.hx); y0 = Math.min(y0, p.y - m.hy); z0 = Math.min(z0, p.z - m.hz);
      x1 = Math.max(x1, p.x + m.hx); y1 = Math.max(y1, p.y + m.hy); z1 = Math.max(z1, p.z + m.hz);
      for (let e = 0; e < boxes.length; e++) {
        const src = m.extras[e];
        const b = boxes[e];
        const cx = p.x + src.ox, cy = p.y + src.oy, cz = p.z + src.oz;
        b.x0 = Math.min(b.x0, cx - src.hx); b.y0 = Math.min(b.y0, cy - src.hy); b.z0 = Math.min(b.z0, cz - src.hz);
        b.x1 = Math.max(b.x1, cx + src.hx); b.y1 = Math.max(b.y1, cy + src.hy); b.z1 = Math.max(b.z1, cz + src.hz);
      }
    }
    m.solid.min.set(x0 - pad, y0 - pad, z0 - pad);
    m.solid.max.set(x1 + pad, y1 + pad, z1 + pad);
    for (let e = 0; e < boxes.length; e++) {
      const b = boxes[e];
      m.extras[e].solid.min.set(b.x0 - pad, b.y0 - pad, b.z0 - pad);
      m.extras[e].solid.max.set(b.x1 + pad, b.y1 + pad, b.z1 + pad);
    }
  }

  function strike(world, actor, amount, attacker, kind) {
    if (!world || !actor || actor.dead || amount <= 0) return;
    world.strikes.push({ actor: actor, amount: amount, attacker: attacker || null, kind: kind });
  }

  function shoveSolid(world, actors, s, axis, trackZ) {
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a || a.dead) continue;
      const r = a.radius;
      const feet = a.pos.y;
      const head = feet + a.height;
      if (head <= s.min.y + 0.001 || feet >= s.max.y - 0.08) continue;
      if (a.pos.x + r <= s.min.x || a.pos.x - r >= s.max.x) continue;
      if (a.pos.z + r <= s.min.z || a.pos.z - r >= s.max.z) continue;
      const penX = Math.min(s.max.x - (a.pos.x - r), (a.pos.x + r) - s.min.x);
      const penZ = Math.min(s.max.z - (a.pos.z - r), (a.pos.z + r) - s.min.z);
      const useX = axis === "x" || (axis !== "z" && penX < penZ);
      if (useX) {
        const mid = (s.min.x + s.max.x) * 0.5;
        if (a.pos.x < mid) a.pos.x = s.min.x - r - 0.02;
        else a.pos.x = s.max.x + r + 0.02;
      } else {
        const mid = (s.min.z + s.max.z) * 0.5;
        if (a.pos.z < mid) a.pos.z = s.min.z - r - 0.02;
        else a.pos.z = s.max.z + r + 0.02;
      }
      if (!s.belt) continue;
      const kick = Math.max(-6, Math.min(6, trackZ || 0));
      const beltAxis = s.belt === "x" ? "x" : "z";
      if (kick > 0.4) a.vel[beltAxis] = Math.max(a.vel[beltAxis], kick);
      else if (kick < -0.4) a.vel[beltAxis] = Math.min(a.vel[beltAxis], kick);
      if ((a.beltCd || 0) <= world.time) {
        a.beltCd = world.time + 1.15;
        strike(world, a, 24, null, "belt");
      }
    }
  }

  function staticUnder(world, actor) {
    const x = actor.pos.x, z = actor.pos.z, y = actor.pos.y;
    const solids = world.solids;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (s.mover) continue;
      if (x <= s.min.x || x >= s.max.x || z <= s.min.z || z >= s.max.z) continue;
      if (s.max.y < y - 0.35 || s.max.y > y + 0.2) continue;
      if (s.min.y > y) continue;
      return true;
    }
    return false;
  }

  function carryPlatform(world, actors, m, prevTop, dt) {
    const s = m.solid;
    const top = s.max.y;
    const dy = top - prevTop;
    const step = Math.max(dt, 1e-4);
    const vy = dy / step;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a || a.dead) continue;
      if (a.pos.x <= s.min.x + 0.05 || a.pos.x >= s.max.x - 0.05) continue;
      if (a.pos.z <= s.min.z + 0.05 || a.pos.z >= s.max.z - 0.05) continue;
      if (a.pos.y < prevTop - 0.2 || a.pos.y > prevTop + 0.25) continue;
      if (dy < 0 && staticUnder(world, a)) continue;
      // A jump (9.4) or dodge (5.2) climbs faster than the hoist. Pulling
      // that body back down holds it about one frame above the deck.
      if (a.vel.y > vy + 2) continue;
      a.pos.y = top + 0.001;
      a.onGround = true;
      if (dy > 0) a.vel.y = Math.max(a.vel.y, vy);
      else a.vel.y = Math.min(a.vel.y, vy);
    }
  }

  function placeLoad(load, x, y, z) {
    load.group.position.set(x, y, z);
    load.solid.min.set(x - load.hx, y - load.hy, z - load.hz);
    load.solid.max.set(x + load.hx, y + load.hy, z + load.hz);
  }

  // The sled sits on this same x. The hitch hangs north of it so the drop
  // lands on the floor of the bay, where a body can stand.
  function hitchAt(load, gantry) {
    const g = gantry.group.position;
    placeLoad(load, g.x + (load.hangOx || 0), load.hangY, g.z + (load.hangOz || 0));
  }

  function crushLoad(world, load, actors) {
    const x = load.group.position.x;
    const z = load.group.position.z;
    const radius = 2.15;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      const floorY = load.floorY != null ? load.floorY : 0;
      if (!a || a.dead || a.pos.y > floorY + 2.2) continue;
      const dx = a.pos.x - x;
      const dz = a.pos.z - z;
      const horiz = Math.hypot(dx, dz);
      if (horiz > radius) continue;
      strike(world, a, 78 * (1 - horiz / radius), load.owner, "gantry");
      const kx = horiz > 0.05 ? dx / horiz : 1;
      const kz = horiz > 0.05 ? dz / horiz : 0;
      a.vel.x += kx * 6.5;
      a.vel.z += kz * 6.5;
      if (a.vel.y < 5) a.vel.y = 5;
    }
  }

  function tickLoad(world, gantry, dt, actors) {
    const load = gantry.load;
    if (!load) return;
    if (load.attached) {
      load.fallV = 0;
      hitchAt(load, gantry);
      return;
    }
    if (load.rest > 0) {
      load.rest -= dt;
      if (actors) shoveSolid(world, actors, load.solid, null, 0);
      if (load.rest <= 0) {
        load.attached = true;
        load.owner = null;
        load.fallV = 0;
        hitchAt(load, gantry);
      }
      return;
    }
    load.fallV = Math.max(-32, load.fallV - 26 * dt);
    let y = load.group.position.y + load.fallV * dt;
    // Warehouse leaves floorY unset, so the crate still stops on y = 0.
    const ground = (load.floorY != null ? load.floorY : 0) + load.hy;
    const landed = y <= ground;
    if (landed) y = ground;
    placeLoad(load, load.group.position.x, y, load.group.position.z);
    if (landed) {
      load.fallV = 0;
      load.rest = 7;
      if (actors) crushLoad(world, load, actors);
      return;
    }
    if (actors) shoveSolid(world, actors, load.solid, null, 0);
  }

  // One impulse per rise, as the deck reaches the loft. Riders are still on
  // the hold (z 20.25) when this fires; the exit step starts later.
  function hoistLip(world, actors, m, top) {
    const lip = m && m.lip;
    if (!lip) return;
    for (let i = 0; i < actors.length; i++) {
      const a = actors[i];
      if (!a || a.dead) continue;
      if (a.pos.x < lip.minX || a.pos.x > lip.maxX) continue;
      if (a.pos.z < lip.minZ || a.pos.z > lip.maxZ) continue;
      if (a.pos.y < lip.minY || a.pos.y > lip.maxY) continue;
      const along = (a.pos.x - lip.cx) * lip.ox + (a.pos.z - lip.cz) * lip.oz;
      if (along < lip.skipAlong && Math.abs(a.pos.y - top) < 0.5) continue;
      strike(world, a, lip.dmg, null, "hoist");
      const kx = lip.ox * lip.kick;
      const kz = lip.oz * lip.kick;
      if (kx > 0.4) a.vel.x = Math.max(a.vel.x, kx);
      else if (kx < -0.4) a.vel.x = Math.min(a.vel.x, kx);
      if (kz > 0.4) a.vel.z = Math.max(a.vel.z, kz);
      else if (kz < -0.4) a.vel.z = Math.min(a.vel.z, kz);
      if (a.vel.y < lip.kickY) a.vel.y = lip.kickY;
    }
  }

  RA.dropHitch = function (solid, owner) {
    const load = solid && solid.hitch;
    if (!load || !load.attached) return;
    load.attached = false;
    load.fallV = 0;
    load.rest = 0;
    load.owner = owner || null;
  };

  RA.blastHitch = function (world, pos, radius, owner) {
    if (!world || !world.movers || !pos || !(radius > 0)) return;
    const r2 = radius * radius;
    for (let i = 0; i < world.movers.length; i++) {
      const load = world.movers[i].load;
      if (!load || !load.attached) continue;
      const g = load.group.position;
      const dx = g.x - pos.x, dy = g.y - pos.y, dz = g.z - pos.z;
      if (dx * dx + dy * dy + dz * dz <= r2) RA.dropHitch(load.solid, owner);
    }
  };

  RA.tickMovers = function (world, dt, actors) {
    if (!world) return;
    world.time = (world.time || 0) + dt;
    const spins = world.coreGroups && world.coreGroups.length ? world.coreGroups : (world.coreGroup ? [world.coreGroup] : null);
    if (spins) {
      for (let s = 0; s < spins.length; s++) spins[s].rotation.y = world.time * 0.55;
    }
    if (!world.movers || !world.movers.length) return;
    const t = world.time;
    for (let i = 0; i < world.movers.length; i++) {
      const m = world.movers[i];
      const prevTop = m.solid.max.y;
      const prevX = m.group.position.x;
      const prevZ = m.group.position.z;
      applyPose(m, t);
      if (actors && m.carry) carryPlatform(world, actors, m, prevTop, dt);
      if (actors && m.push) {
        const axis = m.push === true ? null : m.push;
        let track = 0;
        if (m.solid.belt) {
          const along = m.solid.belt === "x" ? m.group.position.x - prevX : m.group.position.z - prevZ;
          track = along / Math.max(dt, 1e-4);
        }
        shoveSolid(world, actors, m.solid, axis, track);
      }
      // The hoist deck does not push. Its cargo is still a solid, but shoving
      // that box sideways pins a body in the jamb. The gap there is narrower
      // than a player.
      if (actors && m.extras && m.push) {
        for (let e = 0; e < m.extras.length; e++) shoveSolid(world, actors, m.extras[e].solid, null, 0);
      }
      if (m.lip) {
        const top = m.solid.max.y;
        if (top < m.lip.armBelow) m.lipArmed = true;
        if (actors && m.lipArmed && top > prevTop + 1e-5 && prevTop < m.lip.cross && top >= m.lip.cross) {
          m.lipArmed = false;
          hoistLip(world, actors, m, top);
        }
      }
      if (m.load) tickLoad(world, m, dt, actors);
    }
  };

  function buildWarehouse(mats) {
    const world = newWorld("warehouse", {
      fog: 0x12141a,
      density: 0.0065,
      hemiSky: 0xc5d0dc,
      hemiGround: 0x3a332c,
      dir: 0xffe2c4,
      dirPos: [18, 26, 8],
      killY: -20,
    });
    addSky(world, "warehouse");

    const wood = new THREE.MeshLambertMaterial({ color: 0x8a5a32 });
    const woodDark = new THREE.MeshLambertMaterial({ color: 0x5c3c22 });
    const G = 0.02, M = 6.02, L = 11.02;

    function slab(mat, x0, z0, x1, z1, y) {
      addBox(world, mat, x0, y - 0.32, z0, x1, y, z1, { tile: 4 });
    }
    function crate(mat, x, z, w, h, d, y0) {
      addBox(world, mat, x - w * 0.5, y0 || 0, z - d * 0.5, x + w * 0.5, (y0 || 0) + h, z + d * 0.5, { tile: 1.1 });
    }
    function glow(hex, x, y, z, intensity, dist) {
      const light = new THREE.PointLight(hex, intensity, dist, 2);
      light.position.set(x, y, z);
      world.group.add(light);
    }

    slab(mats.concrete, -36, -26, 36, 26, 0);
    addBox(world, mats.darkSteel, -36, 0, -26, -35.5, 14.05, 26, { tile: 4 });
    addBox(world, mats.darkSteel, 35.5, 0, -26, 36, 14.05, 26, { tile: 4 });
    addBox(world, mats.darkSteel, -35.5, 0, -26, 35.5, 14.05, -25.5, { tile: 4 });
    addBox(world, mats.darkSteel, -35.5, 0, 25.5, 35.5, 14.05, 26, { tile: 4 });
    addBox(world, mats.darkSteel, -35.5, 13.62, -25.5, 35.5, 14.05, 25.5, { tile: 6 });

    // Ground rooms. Divider walls stop at the mezzanine so the upper floor can cross them.
    const wallX = [-14.5, -14];
    const wallZ = [
      [-25.5, -20.02],
      [-15.73, -3.02],
      [1.22, 18.48],
      [22.52, 25.5],
    ];
    // Walls stop at the underside of the deck. Carried up to y 6, the wall top
    // and the deck top were the same face and the pattern flickered along it.
    const wallTop = 6 - 0.32;
    for (let i = 0; i < wallZ.length; i++) {
      addBox(world, mats.darkSteel, wallX[0], 0, wallZ[i][0], wallX[1], wallTop, wallZ[i][1], { tile: 3 });
      addBox(world, mats.darkSteel, 14, 0, wallZ[i][0], 14.5, wallTop, wallZ[i][1], { tile: 3 });
    }
    addBox(world, mats.darkSteel, -35.5, 0, -8.5, -30.02, wallTop, -8, { tile: 3 });
    addBox(world, mats.darkSteel, -25.48, 0, -8.5, -14.5, wallTop, -8, { tile: 3 });
    addBox(world, mats.darkSteel, 14.5, 0, -8.5, 25.48, wallTop, -8, { tile: 3 });
    addBox(world, mats.darkSteel, 30.02, 0, -8.5, 35.5, wallTop, -8, { tile: 3 });
    addBox(world, mats.darkSteel, -35.5, 0, 16, -30.02, wallTop, 16.5, { tile: 3 });
    addBox(world, mats.darkSteel, -25.48, 0, 16, -14.5, wallTop, 16.5, { tile: 3 });
    addBox(world, mats.darkSteel, 14.5, 0, 16, 25.48, wallTop, 16.5, { tile: 3 });
    addBox(world, mats.darkSteel, 30.02, 0, 16, 35.5, wallTop, 16.5, { tile: 3 });

    // Mezzanine. Stairwells and the hoist shaft are left open.
    // Stairs sit on the door centerlines (x = ±27.75) so a bot that skips the
    // doorway node still walks straight through the opening.
    const wsx = -29.05, wsw = 2.6, wsz = -4.2, wsd = 0.55;
    const wsEnd = wsz + 20 * wsd;
    slab(mats.steel, -35.5, -25.5, -14, wsz, 6);
    slab(mats.steel, -35.5, wsEnd, -14, 25.5, 6);
    slab(mats.steel, -26.45, wsz, -14, wsEnd, 6);
    slab(mats.steel, -35.5, wsz, -29.05, wsEnd, 6);

    const esx = 26.45, esw = 2.6, esz = -2.0;
    const esEnd = esz + 20 * wsd;
    slab(mats.steel, 14, -25.5, 35.5, esz, 6);
    slab(mats.steel, 14, esEnd, 35.5, 25.5, 6);
    slab(mats.steel, 14, esz, 26.45, esEnd, 6);
    slab(mats.steel, 29.05, esz, 35.5, esEnd, 6);

    slab(mats.steel, -14, -25.5, 14, -16, 6);
    slab(mats.steel, -14, 16, -2.45, 25.5, 6);
    slab(mats.steel, 2.45, 16, 14, 25.5, 6);
    slab(mats.steel, -2.45, 16, 2.45, 19.0, 6);
    slab(mats.steel, -2.45, 22.6, 2.45, 25.5, 6);
    addBox(world, mats.darkSteel, -2.45, 6, 18.68, 2.45, 7.15, 19.0, { tile: 1 });

    addBox(world, mats.darkSteel, -14.42, 6, -15.85, -14.02, 7.12, 15.85, { tile: 1 });
    addBox(world, mats.darkSteel, 14.02, 6, -15.85, 14.42, 7.12, 15.85, { tile: 1 });

    addStairs(world, mats.concrete, wsx, wsz, 0, 6, "+z", wsw, 0.3, wsd);
    stairWps(world, wsx, wsz, 0, 6, "+z", wsw, 0.3, wsd);
    addStairs(world, mats.concrete, esx, esz, 0, 6, "+z", esw, 0.3, wsd);
    stairWps(world, esx, esz, 0, 6, "+z", esw, 0.3, wsd);

    const lsx = -28.95, lsw = 2.4, lsz = 17.5, lsd = 0.46;
    const lsSteps = Math.max(2, Math.round(5 / 0.36));
    const lsEnd = lsz + lsSteps * lsd;
    addStairs(world, mats.concrete, lsx, lsz, 6, 11, "+z", lsw, 0.36, lsd);
    stairWps(world, lsx, lsz, 6, 11, "+z", lsw, 0.36, lsd);

    const holeX0 = -29.05, holeX1 = -26.45;
    // Open the loft early. A 1.72 body plus the 0.4 step-up hits a slab that
    // still covers the upper treads (that stop was at y 8.9, z 20.8).
    const holeZ0 = 19.4, holeZ1 = lsEnd;
    slab(mats.concrete, -35.5, 16.2, holeX0, 25.5, 11);
    slab(mats.concrete, holeX1, 16.2, -2.45, 25.5, 11);
    slab(mats.concrete, holeX0, 16.2, holeX1, holeZ0, 11);
    slab(mats.concrete, holeX0, holeZ1, holeX1, 25.5, 11);
    slab(mats.concrete, -2.45, 16.2, 2.45, 19.4, 11);
    slab(mats.concrete, -2.45, 22.6, 2.45, 25.5, 11);
    slab(mats.concrete, 2.45, 16.2, 35.5, 25.5, 11);
    addBox(world, mats.darkSteel, -35.5, 11, 16.2, 35.5, 12.15, 16.48, { tile: 1 });

    // Hoist cage. The platform travels inside it; the south side stays open.
    addBox(world, mats.darkSteel, -2.1, 0, 19.4, -1.78, 11.25, 22.13, { tile: 2 });
    addBox(world, mats.darkSteel, 1.78, 0, 19.4, 2.1, 11.25, 22.13, { tile: 2 });
    addBox(world, mats.darkSteel, -2.1, 0, 22.13, 2.1, 11.25, 22.45, { tile: 2 });
    addBox(world, mats.trim, -0.4, 12.55, 20.15, 0.4, 13.15, 20.85, { solid: false });

    // Belt lane. Rails keep the route beside the crate, not under it.
    addBox(world, mats.darkSteel, -1.5, 0, -14.6, -1.22, 1.12, 14.6, { tile: 1 });
    addBox(world, mats.darkSteel, 1.22, 0, -14.6, 1.5, 1.12, 14.6, { tile: 1 });
    addBox(world, mats.darkSteel, -1.05, 0, -16.4, 1.05, 0.72, -15.35, { tile: 1 });
    addBox(world, mats.emissiveOrange, -0.28, 0.72, -16.15, 0.28, 0.96, -15.55, { solid: false });
    strip(world, mats.hazard, -1.22, 0.02, -14.6, 1.22, 0.07, -14.25);
    strip(world, mats.hazard, -1.22, 0.02, 14.25, 1.22, 0.07, 14.6);
    const rollerGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.9, 8);
    for (let z = -13.5; z <= 13.5; z += 1.6) {
      const roller = new THREE.Mesh(rollerGeo, mats.steel);
      roller.rotation.z = Math.PI / 2;
      roller.position.set(0, 0.2, z);
      world.group.add(roller);
    }

    const beltW = 0.45;
    const belt = makeMover(world, {
      name: "belt",
      hx: 0.78, hy: 0.65, hz: 0.82,
      push: "z",
      navSweep: true,
      period: Math.PI * 2 / beltW,
      pose: function (t) {
        return { x: 0, y: 1.07, z: Math.sin(t * beltW) * 10.5 };
      },
      build: function (group) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.56, 1.3, 1.64), wood);
        group.add(box);
        // Straps sit just off the crate. A band through the box shared its faces.
        const y0 = 0.11, y1 = 0.25, gap = 0.02, thick = 0.04;
        [[0.8, -0.82, 0.8 + thick, 0.82], [-0.8 - thick, -0.82, -0.8, 0.82]].forEach((s) => {
          const side = new THREE.Mesh(new THREE.BoxGeometry(s[2] - s[0], y1 - y0, s[3] - s[1]), woodDark);
          side.position.set((s[0] + s[2]) * 0.5, (y0 + y1) * 0.5, (s[1] + s[3]) * 0.5);
          group.add(side);
        });
        [[-0.78, 0.84, 0.78, 0.84 + thick], [-0.78, -0.84 - thick, 0.78, -0.84]].forEach((s) => {
          const side = new THREE.Mesh(new THREE.BoxGeometry(s[2] - s[0], y1 - y0, s[3] - s[1]), woodDark);
          side.position.set((s[0] + s[2]) * 0.5, (y0 + y1) * 0.5, (s[1] + s[3]) * 0.5);
          group.add(side);
        });
      },
    });
    belt.solid.belt = true;

    const gantryW = 0.41;
    const gantryZ = -16.5;
    addBox(world, mats.darkSteel, 18.4, 4.42, gantryZ - 0.16, 31.4, 4.7, gantryZ + 0.16, { solid: false });
    const gantry = makeMover(world, {
      name: "gantry",
      hx: 0.76, hy: 0.68, hz: 0.76,
      push: "x",
      navSweep: true,
      period: Math.PI * 2 / gantryW,
      pose: function (t) {
        return { x: 25 + Math.sin(t * gantryW + 1.3) * 5.2, y: 0.84, z: gantryZ };
      },
      build: function (group) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.36, 1.52), mats.steel);
        group.add(box);
        const edge = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.05, 1.44), mats.emissiveCyan);
        edge.position.y = 0.725;
        group.add(edge);
        const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.26, 0.48), mats.emissiveOrange);
        trolley.position.y = 3.28;
        group.add(trolley);
        const hangerL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.5, 0.06), mats.darkSteel);
        hangerL.position.set(-0.42, 1.95, 0);
        group.add(hangerL);
        const hangerR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.5, 0.06), mats.darkSteel);
        hangerR.position.set(0.42, 1.95, 0);
        group.add(hangerR);
      },
    });

    // Shoot the pin crate off the rail. It is not a child of the gantry group:
    // applyPose would snap a falling load back onto the sled. Bottom sits at
    // 2.63, above a standing head and above the nav body rays.
    const hitch = {
      attached: true,
      fallV: 0,
      rest: 0,
      owner: null,
      hx: 0.55, hy: 0.42, hz: 0.55,
      hangY: 3.05,
      hangOz: 2.4,
    };
    const hitchSolid = {
      min: new THREE.Vector3(),
      max: new THREE.Vector3(),
      mover: true,
      hitch: hitch,
    };
    hitch.solid = hitchSolid;
    world.solids.push(hitchSolid);
    const hitchGroup = new THREE.Group();
    hitchGroup.name = "hitch";
    const hitchBox = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.84, 1.1), mats.hazard);
    hitchGroup.add(hitchBox);
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.18), mats.emissiveOrange);
    pin.position.y = 0.52;
    hitchGroup.add(pin);
    // Decorative spreader back to the trolley. Not a collider.
    const link = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 2.35), mats.darkSteel);
    link.position.set(0, 0.5, -1.15);
    hitchGroup.add(link);
    world.group.add(hitchGroup);
    hitch.group = hitchGroup;
    gantry.load = hitch;
    hitchAt(hitch, gantry);

    const hoist = makeMover(world, {
      name: "hoist",
      hx: 1.5, hy: 0.12, hz: 1.35,
      carry: true,
      push: false,
      period: Math.PI * 2 / 0.34,
      pose: function (t) {
        const top = 0.3 + 10.7 * (0.5 - 0.5 * Math.cos(t * 0.34));
        return { x: 0, y: top - 0.12, z: 20.5 };
      },
      extras: [{ ox: -0.45, oy: 0.62, oz: 0.2, hx: 0.5, hy: 0.5, hz: 0.5 }],
      build: function (group) {
        const deck = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.24, 2.7), mats.grate);
        group.add(deck);
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.05, 0.14), mats.hazard);
        stripe.position.set(0, 0.165, 1.2);
        group.add(stripe);
        const load = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.0), mats.hazard);
        load.position.set(-0.45, 0.62, 0.2);
        group.add(load);
      },
    });
    hoist.lip = {
      minX: -1.7, maxX: 1.7, minZ: 17.7, maxZ: 19.35, minY: 10.3, maxY: 11.6,
      cx: 0, cz: 20.5, ox: 0, oz: -1, skipAlong: 1.35,
      armBelow: 6, cross: 10.55, kick: 7.6, kickY: 4.4, dmg: 44,
    };
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), mats.darkSteel);
    world.group.add(cable);
    hoist.onPose = function (p) {
      const yBot = p.y + 1.12;
      const yTop = 12.55;
      const len = Math.max(0.2, yTop - yBot);
      cable.scale.y = len;
      cable.position.set(p.x - 0.45, (yTop + yBot) * 0.5, p.z + 0.2);
    };
    applyPose(hoist, 0);

    crate(wood, -33.6, -23.4, 1.6, 1.1, 1.3, 0);
    crate(wood, -33.6, -23.4, 1.0, 0.85, 0.9, 1.1);
    crate(mats.grate, -21.2, -23.3, 1.35, 1.65, 1.25, 0);
    crate(mats.steel, -18.4, 3.2, 1.25, 0.85, 1.45, 0);
    crate(wood, -18.4, 3.2, 0.8, 0.7, 0.8, 0.85);
    crate(mats.grate, -33.5, 22.3, 1.05, 1.9, 0.85, 0);
    crate(mats.hazard, 31.2, 22.5, 1.3, 1.15, 1.3, 0);
    crate(mats.hazard, 28.2, 23.7, 2.05, 0.72, 0.85, 0);
    crate(mats.steel, 21.6, -23.7, 1.2, 0.8, 1.05, 0);
    crate(mats.grate, 33.7, -18.6, 1.15, 1.55, 1.0, 0);
    crate(wood, 9.0, 3.5, 1.25, 1.0, 1.2, 0);
    crate(wood, -9.3, -5.4, 1.15, 0.9, 1.35, 0);
    crate(mats.steel, 9.1, 3.5, 0.7, 0.55, 0.7, 1.0);

    [[11.5, 10.2], [-11.5, 10.2], [11.5, -9.6], [-11.5, -9.6]].forEach(function (p) {
      addBox(world, mats.darkSteel, p[0] - 0.32, 0, p[1] - 0.32, p[0] + 0.32, 13.5, p[1] + 0.32, { tile: 2 });
    });
    for (let z = -12; z <= 12; z += 8) {
      addBox(world, mats.trim, -13.2, 12.5, z - 0.1, 13.2, 12.78, z + 0.1, { solid: false });
    }
    lamp(world, -24, 6.12, -16, mats);
    lamp(world, 24, 6.12, -16, mats);
    lamp(world, -24, 6.12, 8, mats);
    lamp(world, 24, 6.12, 8, mats);
    lamp(world, 0, 13.2, 0, mats);
    lamp(world, 0, 11.12, 24, mats);
    glow(0xffc9a0, 0, 8.5, 0, 1.3, 30);
    glow(0xffc9a0, -24, 4.2, -16, 0.7, 16);
    glow(0xffc9a0, 24, 4.2, -16, 0.7, 16);
    glow(0xc9d7e6, -24, 4.2, 18, 0.6, 16);
    glow(0xc9d7e6, 24, 4.2, 18, 0.6, 16);
    glow(0xffe0b0, 0, 12.2, 21, 0.8, 18);

    spawn(world, -30, 0, -21, 0.5);
    spawn(world, 30.5, 0, -23.4, 2.4);
    spawn(world, -33.2, 0, 2, 1.1);
    spawn(world, 33, 0, 2, -1.1);
    spawn(world, 0, 0, -20, 0);
    spawn(world, -26, 0, 21, 0.3);
    spawn(world, 26, 0, 21, -0.3);
    spawn(world, -28, 6, -20, 0.6);
    spawn(world, 28, 6, 12, -0.5);
    spawn(world, -33.2, 11, 22, 1.0);
    spawn(world, 32, 11, 22, -1.0);
    spawn(world, 0, 6, -21, 0);

    pickup(world, "shock", -30, 0.42, -21);
    pickup(world, "stinger", 33.3, 0.42, -22);
    pickup(world, "shard", 0, 0.42, -22);
    pickup(world, "sludge", -26, 0.42, 21);
    pickup(world, "armor", -22, 0.45, 6);
    pickup(world, "health", 7, 0.4, 6);
    pickup(world, "health", 22, 0.4, 8);
    pickup(world, "ammo", -20, 0.35, 22.4);
    pickup(world, "ammo", 7, 0.35, -10);
    pickup(world, "vial", -7, 0.35, 14);
    pickup(world, "vial", 26, 6.35, 21);
    pickup(world, "rocket", 28, 6.42, -20);
    pickup(world, "nova", -18, 6.42, 20);
    pickup(world, "mega", 0, 6.45, -20);
    pickup(world, "rail", 24, 11.42, 22);

    [
      [-30, G, -21], [-22, G, -19], [-24, G, -13],
      [-14.25, G, -17.875], [-27.75, G, -8.25],
      [-33.2, G, 2], [-33.2, G, -6.2], [-22, G, 2], [-22, G, 6], [-24, G, 12],
      [-14.25, G, -0.9], [-27.75, G, 16.25],
      [-26, G, 21], [-20, G, 22.4], [-14.25, G, 20.5],
      [-7, G, -22], [0, G, -22], [7, G, -22],
      [-7, G, -18], [7, G, -18],
      [-7, G, -10], [7, G, -10],
      [-7, G, -2], [7, G, -2],
      [-7, G, 6], [7, G, 6],
      [-7, G, 14], [7, G, 14],
      [-7, G, 17.6], [0, G, 17.6], [7, G, 17.6],
      [-7, G, 21.2], [7, G, 21.2],
      [-7, G, 24.2], [0, G, 24.2], [7, G, 24.2],
      [14.25, G, -17.875], [27.75, G, -8.25],
      [16.7, G, -22], [24, G, -23.2], [33.3, G, -22],
      [16.7, G, -12], [28, G, -10.4], [33.3, G, -12.5],
      [33, G, 2], [33, G, -4.2], [22, G, 1], [22, G, 8], [24, G, 12],
      [14.25, G, -0.9], [27.75, G, 16.25],
      [26, G, 21], [20, G, 22.4], [14.25, G, 20.5],
      [-27.75, G, -5.6], [27.75, G, -3.4],
      [-28, M, -20], [-18, M, -20], [-8, M, -20], [0, M, -20], [8, M, -20], [18, M, -20], [28, M, -20],
      [-28, M, -12], [28, M, -12],
      [-27.75, M, 7.7], [-24, M, 7.4], [-22, M, 0], [-20, M, 4], [-22, M, 12], [-28, M, 14], [-33, M, 20], [-18, M, 20],
      [-8, M, 20], [-8, M, 24], [0, M, 24.2], [8, M, 24], [8, M, 20],
      [18, M, 20], [26, M, 21], [22, M, 12], [28, M, 14],
      [27.75, M, 10.1], [27, M, 10.2], [22, M, 2], [24, M, 6],
      [-27.75, M, 16.9], [-24, M, 18],
      [-33.2, L, 22], [-33.2, L, 24.55], [-27.75, L, 24.45],
      [-24, L, 24.3], [-16, L, 22.5], [-8, L, 23.6],
      [0, L, 24.15],
      [8, L, 23.6], [16, L, 22.6], [21.6, L, 22], [24, L, 22], [26.4, L, 22], [32, L, 22],
      // Hoist step-off. North of z 19.4 the shaft is open, so the rail route leaves east.
      [0, L, 18.2], [4.6, L, 18.2],
    ].forEach(function (p) { wp(world, p[0], p[1], p[2]); });

    return world;
  }

  function buildCarrier(mats) {
    const world = newWorld("carrier", {
      fog: 0x070b12,
      density: 0.0042,
      hemiSky: 0x24344c,
      hemiGround: 0x0c1016,
      dir: 0xd5e2f2,
      dirPos: [10, 22, 16],
      killY: -12,
    });
    addSky(world, "carrier");

    const G = 0.02, U = 5.22, DECK = 5.2, CEIL = 10.2;
    const HX0 = -21.6, HX1 = 21.6, HZ0 = -74.4, HZ1 = 74.4;

    function deck(x0, z0, x1, z1, top) {
      addBox(world, top > 1 ? mats.steel : mats.concrete, x0, top - 0.32, z0, x1, top, z1, { tile: 4 });
    }
    function wallX(x0, x1, y0, y1, z0, z1, gaps, doorTop) {
      const list = (gaps || []).slice().sort(function (p, q) { return p[0] - q[0]; });
      let cursor = z0;
      function seg(za, zb, ya, yb) {
        if (zb - za > 0.02 && yb - ya > 0.02) addBox(world, mats.darkSteel, x0, ya, za, x1, yb, zb, { tile: 3 });
      }
      for (let i = 0; i < list.length; i++) {
        const g0 = Math.max(list[i][0], z0);
        const g1 = Math.min(list[i][1], z1);
        if (g1 <= cursor) continue;
        if (g0 > cursor) seg(cursor, g0, y0, y1);
        seg(Math.max(g0, cursor), g1, doorTop, y1);
        cursor = Math.max(cursor, g1);
      }
      if (cursor < z1) seg(cursor, z1, y0, y1);
    }
    function wallZ(z0, z1, y0, y1, x0, x1, gaps, doorTop) {
      const list = (gaps || []).slice().sort(function (p, q) { return p[0] - q[0]; });
      let cursor = x0;
      function seg(xa, xb, ya, yb) {
        if (xb - xa > 0.02 && yb - ya > 0.02) addBox(world, mats.darkSteel, xa, ya, z0, xb, yb, z1, { tile: 3 });
      }
      for (let i = 0; i < list.length; i++) {
        const g0 = Math.max(list[i][0], x0);
        const g1 = Math.min(list[i][1], x1);
        if (g1 <= cursor) continue;
        if (g0 > cursor) seg(cursor, g0, y0, y1);
        seg(Math.max(g0, cursor), g1, doorTop, y1);
        cursor = Math.max(cursor, g1);
      }
      if (cursor < x1) seg(cursor, x1, y0, y1);
    }
    function glow(hex, x, y, z, intensity, dist) {
      const light = new THREE.PointLight(hex, intensity, dist, 2);
      light.position.set(x, y, z);
      world.group.add(light);
    }

    // Hull. The port gap is the only way off the ship. The field solid fills
    // it at build time, so navigation never routes into space.
    addBox(world, mats.darkSteel, -22.15, 0, HZ0, HX0, CEIL, -16, { tile: 4 });
    addBox(world, mats.darkSteel, -22.15, 0, -2, HX0, CEIL, HZ1, { tile: 4 });
    addBox(world, mats.darkSteel, -22.15, 3.6, -16, HX0, CEIL, -2, { tile: 3 });
    addBox(world, mats.darkSteel, HX1, 0, HZ0, 22.15, CEIL, HZ1, { tile: 4 });
    addBox(world, mats.darkSteel, -22.15, 0, -75, 22.15, CEIL, HZ0, { tile: 4 });
    addBox(world, mats.darkSteel, -22.15, 0, HZ1, 22.15, 7.6, 75, { tile: 4 });
    addBox(world, mats.darkSteel, -22.15, 8.6, HZ1, 22.15, CEIL, 75, { tile: 3 });
    addBox(world, mats.darkSteel, -22.15, 7.6, HZ1, -14, 8.6, 75, { tile: 2 });
    addBox(world, mats.darkSteel, 14, 7.6, HZ1, 22.15, 8.6, 75, { tile: 2 });
    addBox(world, mats.glass, -13.2, 7.72, 74.55, 13.2, 8.48, 74.82, { solid: false });
    addBox(world, mats.darkSteel, HX0, CEIL, HZ0, HX1, 10.55, HZ1, { tile: 6 });
    strip(world, mats.emissiveCyan, -22.28, 6.85, -68, -22.18, 7.02, 68);
    strip(world, mats.emissiveCyan, 22.18, 6.85, -68, 22.28, 7.02, 68);
    addBox(world, mats.darkSteel, -15.4, 2.4, -76.3, -9.4, 6.6, -75.04, { solid: false, tile: 2 });
    addBox(world, mats.emissiveOrange, -14.3, 3.15, -76.55, -10.5, 5.85, -75.08, { solid: false });
    addBox(world, mats.darkSteel, 9.4, 2.4, -76.3, 15.4, 6.6, -75.04, { solid: false, tile: 2 });
    addBox(world, mats.emissiveOrange, 10.5, 3.15, -76.55, 14.3, 5.85, -75.08, { solid: false });
    addBox(world, mats.darkSteel, -4.2, 2.8, -76.15, 4.2, 5.4, -75.06, { solid: false, tile: 2 });
    addBox(world, mats.emissiveOrange, -2.4, 3.35, -76.4, 2.4, 4.85, -75.12, { solid: false });
    addBox(world, mats.darkSteel, -8.5, 1.15, 75.04, 8.5, 6.55, 76.35, { solid: false, tile: 2 });
    addBox(world, mats.darkSteel, -14.6, 8.68, 75.04, 14.6, 9.85, 75.85, { solid: false, tile: 2 });
    [-62, -44, -24, 10, 32, 52, 68].forEach(function (z) {
      addBox(world, mats.trim, -22.62, 0.35, z - 0.2, -22.2, 6.55, z + 0.2, { solid: false, tile: 1 });
      addBox(world, mats.trim, -22.62, 7.25, z - 0.2, -22.2, 10.72, z + 0.2, { solid: false, tile: 1 });
      addBox(world, mats.trim, 22.2, 0.35, z - 0.2, 22.62, 6.55, z + 0.2, { solid: false, tile: 1 });
      addBox(world, mats.trim, 22.2, 7.25, z - 0.2, 22.62, 10.72, z + 0.2, { solid: false, tile: 1 });
      addBox(world, mats.trim, -22.3, 10.62, z - 0.22, 22.3, 11.15, z + 0.22, { solid: false, tile: 1 });
    });
    [[-50, 4.6], [-18, 5.2], [22, 4.8], [44, 5.4]].forEach(function (p) {
      addBox(world, mats.emissiveCyan, -22.48, p[1], p[0] - 0.9, -22.2, p[1] + 0.7, p[0] + 0.9, { solid: false });
      addBox(world, mats.emissiveCyan, 22.2, p[1], p[0] - 0.9, 22.48, p[1] + 0.7, p[0] + 0.9, { solid: false });
    });
    addBox(world, mats.darkSteel, -0.55, 10.6, -68, 0.55, 11.45, 68, { solid: false, tile: 2 });

    deck(HX0, HZ0, HX1, -66, 0);
    deck(HX0, -66, -4.5, -54, 0);
    deck(4.5, -66, HX1, -54, 0);
    // The hazard stripes mark this rectangle. The deck continues through it.
    deck(-4.5, -66, 4.5, -54, 0);
    deck(HX0, -54, HX1, HZ1, 0);

    // Upper deck. Holes are the stair footprints. Each last tread ends on the
    // deck edge, so the two tops are the same height and do not share a face.
    deck(HX0, -43.6, HX1, -41.7, DECK);
    deck(HX0, -41.7, -8.2, -32.9, DECK);
    deck(-5.4, -41.7, HX1, -32.9, DECK);
    deck(HX0, -32.9, HX1, 18, DECK);
    deck(HX0, 18, 5.4, 26.8, DECK);
    deck(8.2, 18, HX1, 26.8, DECK);
    deck(HX0, 26.8, HX1, 58, DECK);
    deck(HX0, 58, -1.6, 66.8, DECK);
    deck(1.6, 58, HX1, 66.8, DECK);
    deck(HX0, 66.8, HX1, HZ1, DECK);

    wallZ(-44, -43.6, 0, CEIL, HX0, HX1, [[-2.2, 2.2]], 3.6);
    wallX(-2.6, -2.2, 0, 4.88, -43.6, 58, [[-43.6, -40], [-38, -34], [-12, -8], [-2, 2], [16, 20], [42, 46]], 3.4);
    wallX(2.2, 2.6, 0, 4.88, -43.6, 58, [[-38, -34], [-14, -10], [16, 28], [42, 46]], 3.4);
    wallZ(-22.4, -22, 0, 4.88, HX0, -2.6, [[-17, -13]], 3.4);
    wallZ(-22.4, -22, 0, 4.88, 2.6, HX1, [[13, 17]], 3.4);
    wallZ(2, 2.4, 0, 4.88, HX0, -2.6, [[-16, -10], [-7.2, -3.2]], 3.4);
    wallZ(2, 2.4, 0, 4.88, 2.6, HX1, [[12, 16]], 3.4);
    wallZ(30, 30.4, 0, 4.88, HX0, -2.6, [[-16, -12]], 3.4);
    wallZ(30, 30.4, 0, 4.88, 2.6, HX1, [[12, 16]], 3.4);
    wallZ(58, 58.4, 0, 4.88, HX0, -2.6, [[-16, -12]], 3.4);
    wallZ(58, 58.4, 0, 4.88, 2.6, HX1, [[12, 16]], 3.4);
    wallX(-8.6, -8.2, 0, 4.88, -22, 2, [[-13, -9]], 3.4);
    wallZ(-16.4, -16, 0, 4.88, -8.2, -2.6, [], 4.88);
    wallZ(-4, -3.6, 0, 4.88, -8.2, -2.6, [[-6.6, -3.4]], 3.4);
    wallX(-2.6, -2.2, DECK, CEIL, -34.8, 50.4, [[-34.8, -24], [-4, 0], [20, 24]], 8.6);
    wallX(2.2, 2.6, DECK, CEIL, -34.8, 50.4, [[-28, -24], [2, 6], [16, 28], [32, 36]], 8.6);
    wallZ(50.4, 50.8, DECK, CEIL, HX0, HX1, [[-5, 5]], 8.6);

    addStairs(world, mats.steel, -8.2, -41.7, 0, DECK, "+z", 2.8, 0.325, 0.55);
    stairWps(world, -8.2, -41.7, 0, DECK, "+z", 2.8, 0.325, 0.55);
    addStairs(world, mats.steel, 5.4, 18, 0, DECK, "+z", 2.8, 0.325, 0.55);
    stairWps(world, 5.4, 18, 0, DECK, "+z", 2.8, 0.325, 0.55);
    addStairs(world, mats.steel, -1.6, 58, 0, DECK, "+z", 3.2, 0.325, 0.55);
    stairWps(world, -1.6, 58, 0, DECK, "+z", 3.2, 0.325, 0.55);

    // Reactor. The deck is solid past the warning line. The volume burns, and it is not a wall.
    world.core = [{
      min: new THREE.Vector3(-3.4, -8, -64.8),
      max: new THREE.Vector3(3.4, 3.2, -55.2),
    }];
    const coreGroup = new THREE.Group();
    // Heart bottom is local -2.35. This plants that bottom on the deck.
    coreGroup.position.set(0, 2.4, -60);
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 4.4, 12), mats.emissiveOrange);
    coreGroup.add(column);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.07, 6, 18), mats.emissiveGold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    coreGroup.add(ring);
    const ringB = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.05, 6, 18), mats.emissiveOrange);
    ringB.rotation.x = Math.PI / 2;
    ringB.position.y = 1.1;
    coreGroup.add(ringB);
    const ringC = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.045, 6, 16), mats.emissiveGold);
    ringC.rotation.x = Math.PI / 2;
    ringC.position.y = 2.05;
    coreGroup.add(ringC);
    const heart = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 5.4, 8), mats.emissiveGold);
    heart.position.y = 0.35;
    coreGroup.add(heart);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 5.1, 6), mats.darkSteel);
      rod.position.set(Math.cos(a) * 1.32, 0.35, Math.sin(a) * 1.32);
      coreGroup.add(rod);
    }
    world.group.add(coreGroup);
    world.coreGroup = coreGroup;
    world.coreGroups = [coreGroup];
    strip(world, mats.hazard, -5.15, 0.02, -66, -4.5, 0.08, -54);
    strip(world, mats.hazard, 4.5, 0.02, -66, 5.15, 0.08, -54);
    strip(world, mats.hazard, -4.5, 0.02, -66, 4.5, 0.08, -65.2);
    strip(world, mats.hazard, -4.5, 0.02, -54.8, 4.5, 0.08, -54);
    addBox(world, mats.darkSteel, -14.6, 0, -74.15, -10.2, 3.3, -72.35, { tile: 2 });
    addBox(world, mats.emissiveOrange, -13.7, 1.05, -74.28, -11.1, 2.65, -74.05, { solid: false });
    addBox(world, mats.darkSteel, 10.2, 0, -74.15, 14.6, 3.3, -72.35, { tile: 2 });
    addBox(world, mats.emissiveOrange, 11.1, 1.05, -74.28, 13.7, 2.65, -74.05, { solid: false });
    glow(0xff6a22, 0, 2.4, -60, 6, 20);
    glow(0xffb080, -16, 3.2, -58, 0.7, 14);
    glow(0xffb080, 16, 3.2, -58, 0.7, 14);

    // Shuttle, nose toward the port door. Lanes stay open on both sides.
    addBox(world, mats.steel, -19.4, 0.45, -11.5, -11.4, 2.2, -8.5, { tile: 2 });
    addBox(world, mats.darkSteel, -20.3, 0.75, -10.7, -19.4, 1.85, -9.3, { tile: 1.5 });
    addBox(world, mats.glass, -17.4, 2.24, -10.7, -14.0, 2.58, -9.3, { solid: false });
    addBox(world, mats.darkSteel, -19.05, 0.04, -11.28, -11.75, 0.4, -10.98, { tile: 1 });
    addBox(world, mats.darkSteel, -19.05, 0.04, -9.02, -11.75, 0.4, -8.72, { tile: 1 });
    addBox(world, mats.steel, -15.2, 2.26, -10.22, -14.5, 3.15, -9.78, { solid: false, tile: 1 });
    addBox(world, mats.emissiveCyan, -17.55, 2.6, -10.15, -13.85, 2.74, -9.85, { solid: false });
    addBox(world, mats.emissiveOrange, -11.38, 1.05, -10.55, -11.22, 1.72, -9.45, { solid: false });
    strip(world, mats.hazard, -21.55, 0.02, -15.7, -20.5, 0.08, -2.3);
    glow(0x88c4ff, -15, 3.4, -10, 0.8, 16);

    const fieldMat = new THREE.MeshBasicMaterial({
      color: 0x5ce8ff,
      transparent: true,
      opacity: 0.5,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const fieldMesh = new THREE.Mesh(new THREE.BoxGeometry(0.41, 3.4, 13.7), fieldMat);
    fieldMesh.position.set(-21.875, 1.78, -9);
    world.group.add(fieldMesh);
    const fieldSolid = {
      min: new THREE.Vector3(-22.15, 0, -16),
      max: new THREE.Vector3(-21.6, 3.6, -2),
    };
    world.solids.push(fieldSolid);

    addBox(world, mats.darkSteel, -6.3, 0, -15.95, -4.3, 0.82, -15.05, { tile: 1.2 });
    addBox(world, mats.emissiveCyan, -6.05, 0.85, -15.85, -4.55, 1.55, -15.15);
    const fieldSwitchSolid = world.solids[world.solids.length - 1];
    fieldSwitchSolid.fieldSwitch = true;
    strip(world, mats.emissiveOrange, -5.9, 0.32, -15.02, -4.7, 0.7, -14.9);
    world.field = {
      down: false,
      solid: fieldSolid,
      mesh: fieldMesh,
      mat: fieldMat,
      sw: { x: -5.3, y: 1.15, z: -15.5 },
      // Stand point in front of the button. It stays inside the 1.8 m use radius.
      use: new THREE.Vector3(-5.3, 0.02, -13.8),
      bay: { min: { x: -30, y: -1.5, z: -21.95 }, max: { x: -8.65, y: 4.7, z: 1.95 } },
      plane: -22.2,
      door: { z0: -16, z1: -2 },
      cx: -21.875, cz: -9,
      ox: -1, oz: 0, sx: 0, sz: 1,
      planeOut: 0.325, doorHalf: 8, spanHalf: 7, blowY: 6,
    };
    fieldSwitchSolid.fieldSwitch = world.field;
    world.fields = [world.field];

    addBox(world, mats.steel, -21.15, DECK, -32.2, -18.5, 5.9, -30.4, { tile: 1.2 });
    addBox(world, mats.steel, -21.15, DECK, -12.2, -18.5, 5.9, -10.4, { tile: 1.2 });
    addBox(world, mats.steel, 18.5, DECK, -32.2, 21.15, 5.9, -30.4, { tile: 1.2 });
    addBox(world, mats.steel, 18.5, DECK, 8.4, 21.15, 5.9, 10.2, { tile: 1.2 });
    addBox(world, mats.darkSteel, -1.5, DECK, 71.3, 1.5, 6.35, 72.7, { tile: 1.2 });
    addBox(world, mats.emissiveCyan, -1.15, 6.38, 71.5, 1.15, 6.5, 72.4, { solid: false });

    function crate(x, z, w, h, d) {
      addBox(world, mats.steel, x - w * 0.5, 0, z - d * 0.5, x + w * 0.5, h, z + d * 0.5, { tile: 1.1 });
    }
    crate(-20.2, -30, 1.5, 1.2, 1.3);
    crate(20.2, -30, 1.5, 1.1, 1.3);
    crate(-20.4, 8, 1.4, 1.25, 1.2);
    crate(20.2, 8.5, 1.35, 1.4, 1.15);
    crate(-19.8, 40, 1.5, 1.05, 1.4);
    crate(19.6, 40, 1.4, 1.2, 1.3);
    crate(19.4, -18, 1.3, 0.9, 1.2);

    lamp(world, 0, 4.5, -30, mats);
    lamp(world, 0, 4.5, 0, mats);
    lamp(world, 0, 4.5, 30, mats);
    lamp(world, 0, 9.7, -20, mats);
    lamp(world, 0, 9.7, 20, mats);
    lamp(world, 0, 9.7, 66, mats);
    lamp(world, -15, 4.2, -18, mats);
    glow(0x9ecbff, 0, 8.2, 68, 1.1, 22);
    glow(0xffe0b0, 0, 3.2, 0, 0.45, 18);
    glow(0xffe0b0, 0, 7.6, 10, 0.4, 16);

    // Dressing sits on the walls and in the corners. The spine, doors, and
    // stair aprons stay clear so the existing routes still join.
    function furn(mat, x0, y0, z0, x1, y1, z1, opt) {
      addBox(world, mat, x0, y0, z0, x1, y1, z1, opt || { tile: 1.2 });
    }
    function doorHead(x0, x1, z0, z1, y) {
      furn(mats.trim, x0, y, z0, x1, y + 0.26, z1, { tile: 1 });
      const xa = Math.min(x0, x1), xb = Math.max(x0, x1);
      const za = Math.min(z0, z1), zb = Math.max(z0, z1);
      const ix = Math.min(0.08, (xb - xa) * 0.18);
      const iz = Math.min(0.1, (zb - za) * 0.18);
      furn(mats.emissiveCyan, xa + ix, y - 0.07, za + iz, xb - ix, y - 0.02, zb - iz, { solid: false });
    }
    [
      [-38, -34], [-12, -8], [-2, 2], [16, 20], [42, 46], [-43.4, -40.2],
    ].forEach(function (g) {
      doorHead(-2.96, -2.64, g[0] + 0.15, g[1] - 0.15, 3.04);
      doorHead(-2.16, -1.86, g[0] + 0.15, g[1] - 0.15, 3.04);
    });
    [
      [-38, -34], [-14, -10], [16, 28], [42, 46],
    ].forEach(function (g) {
      doorHead(2.64, 2.96, g[0] + 0.15, g[1] - 0.15, 3.04);
      doorHead(1.86, 2.16, g[0] + 0.15, g[1] - 0.15, 3.04);
    });
    [
      [-34.6, -24.2], [-4, 0], [20, 24],
    ].forEach(function (g) {
      doorHead(-2.96, -2.64, g[0] + 0.15, g[1] - 0.15, 8.24);
      doorHead(-2.16, -1.86, g[0] + 0.15, g[1] - 0.15, 8.24);
    });
    [
      [-28, -24], [2, 6], [16, 28], [32, 36],
    ].forEach(function (g) {
      doorHead(2.64, 2.96, g[0] + 0.15, g[1] - 0.15, 8.24);
      doorHead(1.86, 2.16, g[0] + 0.15, g[1] - 0.15, 8.24);
    });
    [
      [-22.72, -22.36, -16.8, -13.2], [-22.04, -21.68, -16.8, -13.2],
      [-22.72, -22.36, 13.2, 16.8], [-22.04, -21.68, 13.2, 16.8],
      [1.68, 2.06, -15.8, -10.2], [2.34, 2.72, -15.8, -10.2],
      [1.68, 2.06, -6.9, -3.5], [2.34, 2.72, -6.9, -3.5],
      [1.68, 2.06, 12.2, 15.8], [2.34, 2.72, 12.2, 15.8],
      [29.68, 30.06, -15.8, -12.2], [30.34, 30.72, -15.8, -12.2],
      [29.68, 30.06, 12.2, 15.8], [30.34, 30.72, 12.2, 15.8],
      [57.68, 58.06, -15.8, -12.2], [58.34, 58.72, -15.8, -12.2],
      [57.68, 58.06, 12.2, 15.8], [58.34, 58.72, 12.2, 15.8],
    ].forEach(function (g) { doorHead(g[2], g[3], g[0], g[1], 3.04); });
    doorHead(-4.85, 4.85, 50.08, 50.46, 8.24);
    doorHead(-4.85, 4.85, 50.74, 51.12, 8.24);

    [-71, -60, -46, -36, -28, 8, 16, 22, 31.4, 42, 48, 60, 71].forEach(function (z) {
      furn(mats.trim, -21.55, 0, z - 0.16, -21.22, 3.15, z + 0.16, { tile: 1 });
      furn(mats.trim, 21.22, 0, z - 0.16, 21.55, 3.15, z + 0.16, { tile: 1 });
    });
    [-40, -20, 2, 18, 30, 46, 64, 72].forEach(function (z) {
      furn(mats.trim, -21.55, DECK, z - 0.16, -21.22, 8.15, z + 0.16, { tile: 1 });
      furn(mats.trim, 21.22, DECK, z - 0.16, 21.55, 8.15, z + 0.16, { tile: 1 });
    });

    // Coolant tanks and the pipes that feed the core. The run stays above head height.
    [[-1, -67.6, 2.45], [-1, -51.5, 1.85], [1, -67.6, 2.45], [1, -51.5, 1.85]].forEach(function (t) {
      const x0 = t[0] < 0 ? -21.2 : 19.35;
      const x1 = t[0] < 0 ? -19.35 : 21.2;
      furn(mats.darkSteel, x0, 0, t[1] - 0.78, x1, t[2], t[1] + 0.78, { tile: 1.4 });
      furn(mats.emissiveOrange, (x0 + x1) * 0.5 - 0.28, t[2] + 0.04, t[1] - 0.28, (x0 + x1) * 0.5 + 0.28, t[2] + 0.22, t[1] + 0.28, { solid: false });
      const px0 = t[0] < 0 ? -19.3 : 5.5;
      const px1 = t[0] < 0 ? -5.5 : 19.3;
      furn(mats.darkSteel, px0, 4.5, t[1] - 0.14, px1, 4.78, t[1] + 0.14, { tile: 1 });
      furn(mats.darkSteel, (x0 + x1) * 0.5 - 0.14, t[2] + 0.06, t[1] - 0.14, (x0 + x1) * 0.5 + 0.14, 4.46, t[1] + 0.14, { tile: 1 });
    });
    [[-3.2, -67.35], [-1.05, -67.35], [1.05, -67.35], [3.2, -67.35],
      [-3.2, -53.15], [-1.05, -53.15], [1.05, -53.15], [3.2, -53.15],
      [-5.55, -64], [-5.55, -60], [-5.55, -56], [5.55, -64], [5.55, -60], [5.55, -56],
    ].forEach(function (p) {
      furn(mats.trim, p[0] - 0.1, 0, p[1] - 0.1, p[0] + 0.1, 1.02, p[1] + 0.1, { tile: 1 });
      furn(mats.emissiveOrange, p[0] - 0.06, 1.06, p[1] - 0.06, p[0] + 0.06, 1.18, p[1] + 0.06, { solid: false });
    });

    // Aft stores, galley, cargo, forward bays.
    furn(mats.steel, -21.25, 0, -41.1, -19.15, 1.85, -39.05, { tile: 1.1 });
    furn(mats.steel, -21.25, 0, -27.15, -19.15, 1.55, -25.05, { tile: 1.1 });
    furn(mats.steel, 19.15, 0, -41.1, 21.25, 1.7, -39.05, { tile: 1.1 });
    furn(mats.steel, 19.15, 0, -27.15, 21.25, 1.45, -25.05, { tile: 1.1 });
    furn(mats.darkSteel, 19.55, 0, -15.6, 21.35, 1.05, -11.15, { tile: 1.2 });
    furn(mats.emissiveCyan, 19.7, 1.08, -14.7, 21.2, 1.42, -12.05, { solid: false });
    furn(mats.steel, 16.45, 0, -16.55, 18.15, 0.78, -14.85, { tile: 1.1 });
    furn(mats.steel, 8.4, 0, -5.55, 10.7, 0.78, -3.95, { tile: 1.1 });
    furn(mats.steel, -21.25, 0, 13.15, -19.35, 1.35, 15.45, { tile: 1.1 });
    furn(mats.steel, -21.25, 0, 25.15, -19.35, 1.65, 27.55, { tile: 1.1 });
    furn(mats.steel, 19.35, 0, 13.05, 21.25, 1.4, 15.35, { tile: 1.1 });
    furn(mats.steel, 19.35, 0, 25.9, 21.25, 1.15, 28.15, { tile: 1.1 });
    furn(mats.steel, -21.25, 0, 33.45, -19.05, 0.55, 35.15, { tile: 1.1 });
    furn(mats.steel, -21.25, 0, 36.35, -19.05, 0.55, 38.05, { tile: 1.1 });
    furn(mats.emissiveCyan, -21.42, 1.35, 34.1, -21.22, 1.95, 37.4, { solid: false });
    furn(mats.darkSteel, 19.25, 0, 33.7, 21.35, 2.35, 35.9, { tile: 1.1 });
    furn(mats.darkSteel, 19.25, 0, 47.8, 21.35, 2.15, 50.05, { tile: 1.1 });
    furn(mats.steel, -21.2, 0, 62.15, -19.45, 1.15, 63.85, { tile: 1.1 });
    furn(mats.steel, 19.45, 0, 62.15, 21.2, 1.15, 63.85, { tile: 1.1 });

    // Crew lockers and a cabin table on the upper deck.
    furn(mats.darkSteel, -21.2, DECK, -28.85, -19.25, 7.35, -27.05, { tile: 1.1 });
    furn(mats.darkSteel, -21.2, DECK, -9.15, -19.25, 7.15, -7.35, { tile: 1.1 });
    furn(mats.darkSteel, 19.25, DECK, -28.85, 21.2, 7.35, -27.05, { tile: 1.1 });
    furn(mats.darkSteel, 19.25, DECK, 4.95, 21.2, 7.2, 6.75, { tile: 1.1 });
    furn(mats.emissiveCyan, -19.22, 5.85, -28.55, -19.1, 6.85, -27.35, { solid: false });
    furn(mats.emissiveCyan, 19.1, 5.85, 5.25, 19.22, 6.85, 6.45, { solid: false });
    furn(mats.steel, -16.85, DECK, -20.15, -15.15, 6.02, -18.55, { tile: 1.1 });

    // Command chairs and the side boards. The flag stays on the open deck.
    furn(mats.darkSteel, -6.15, DECK, 66.25, -4.85, 6.05, 67.35, { tile: 1 });
    furn(mats.darkSteel, -6.05, 6.05, 66.35, -4.95, 6.85, 66.7, { tile: 1 });
    furn(mats.darkSteel, 4.85, DECK, 66.25, 6.15, 6.05, 67.35, { tile: 1 });
    furn(mats.darkSteel, 4.95, 6.05, 66.35, 6.05, 6.85, 66.7, { tile: 1 });
    furn(mats.darkSteel, -21.2, DECK, 66.4, -18.95, 6.45, 68.7, { tile: 1.2 });
    furn(mats.emissiveCyan, -20.9, 6.48, 66.7, -19.25, 6.66, 68.35, { solid: false });
    furn(mats.darkSteel, 18.95, DECK, 66.4, 21.2, 6.45, 68.7, { tile: 1.2 });
    furn(mats.emissiveCyan, 19.25, 6.48, 66.7, 20.9, 6.66, 68.35, { solid: false });
    [[-7.2, 7.55, 72.2], [7.2, 7.55, 72.2], [-10.5, 8.15, 74.15], [10.5, 8.15, 74.15]].forEach(function (m) {
      furn(mats.trim, m[0] - 0.08, 7.62, 74.22, m[0] + 0.08, 8.58, 74.4, { solid: false, tile: 1 });
    });

    // Shuttle bay cabinets, the crane, and the control-room screen.
    furn(mats.darkSteel, -21.3, 0, -20.15, -19.55, 1.7, -18.95, { tile: 1.1 });
    furn(mats.darkSteel, -21.3, 0, -0.85, -19.55, 1.55, 0.35, { tile: 1.1 });
    furn(mats.darkSteel, -20.4, 3.85, -10.25, -9.15, 4.12, -9.75, { tile: 1 });
    furn(mats.emissiveCyan, -16.4, 3.52, -10.12, -15.5, 3.78, -9.88, { solid: false });
    furn(mats.emissiveCyan, -13.2, 3.52, -10.12, -12.3, 3.78, -9.88, { solid: false });
    furn(mats.darkSteel, -7.85, 1.15, -16.08, -6.85, 2.35, -15.58, { tile: 1 });
    furn(mats.emissiveCyan, -7.7, 1.35, -15.55, -7.0, 2.15, -15.42, { solid: false });

    [-30.5, -16.5, 8.5, 22.5, 38.5, 50.5].forEach(function (z) {
      furn(mats.darkSteel, -2.94, 1.4, z - 0.7, -2.62, 2.2, z + 0.7, { tile: 1 });
      furn(mats.emissiveCyan, -2.9, 1.55, z - 0.5, -2.78, 2.05, z + 0.5, { solid: false });
    });
    [-30.5, -6.5, 12.5, 38.5].forEach(function (z) {
      furn(mats.darkSteel, 2.62, 1.4, z - 0.7, 2.94, 2.2, z + 0.7, { tile: 1 });
      furn(mats.emissiveCyan, 2.78, 1.55, z - 0.5, 2.9, 2.05, z + 0.5, { solid: false });
    });
    [-18, 14, 40].forEach(function (z) {
      furn(mats.darkSteel, -2.94, 6.55, z - 0.65, -2.62, 7.35, z + 0.65, { tile: 1 });
      furn(mats.emissiveCyan, -2.9, 6.7, z - 0.45, -2.78, 7.2, z + 0.45, { solid: false });
      furn(mats.darkSteel, 2.62, 6.55, z - 0.65, 2.94, 7.35, z + 0.65, { tile: 1 });
      furn(mats.emissiveCyan, 2.78, 6.7, z - 0.45, 2.9, 7.2, z + 0.45, { solid: false });
    });

    for (let z = -40; z <= 44; z += 12) {
      furn(mats.darkSteel, -1.38, 4.4, z, -1.02, 4.72, z + 8.6, { tile: 1 });
      furn(mats.darkSteel, 1.02, 4.4, z, 1.38, 4.72, z + 8.6, { tile: 1 });
      furn(mats.trim, -1.55, 4.32, z + 8.6, -0.85, 4.8, z + 8.95, { tile: 1 });
      furn(mats.trim, 0.85, 4.32, z + 8.6, 1.55, 4.8, z + 8.95, { tile: 1 });
      furn(mats.emissiveGold, -0.22, 4.08, z + 8.68, 0.22, 4.28, z + 8.88, { solid: false });
    }
    for (let z = -28; z <= 40; z += 14) {
      furn(mats.darkSteel, -1.28, 8.85, z, -0.96, 9.18, z + 10, { tile: 1 });
      furn(mats.darkSteel, 0.96, 8.85, z, 1.28, 9.18, z + 10, { tile: 1 });
    }

    glow(0xffe0b0, -16, 3.3, -32, 0.35, 14);
    glow(0xffe0b0, 16, 3.3, -12, 0.4, 16);
    glow(0xffe0b0, -16, 3.3, 16, 0.32, 16);
    glow(0xffe0b0, 16, 3.3, 22, 0.32, 16);
    glow(0xffe0b0, -16, 3.3, 46, 0.32, 16);
    glow(0xffe0b0, 16, 3.3, 46, 0.32, 16);
    glow(0xffb080, -20, 2.4, -62, 0.55, 12);
    glow(0xffb080, 20, 2.4, -62, 0.55, 12);
    glow(0x9ecbff, 0, 8.5, -8, 0.4, 18);
    glow(0x9ecbff, 0, 8.5, 38, 0.38, 18);

    spawn(world, -8, 0, -70, 0.4);
    spawn(world, 8, 0, -70, -0.4);
    spawn(world, -16, 0, -58, 1.2);
    spawn(world, 16, 0, -50, -1);
    spawn(world, 4, 0, -48, 0.2);
    spawn(world, -15, 0, -18, 0.6);
    spawn(world, -15, 0, 0, -0.4);
    spawn(world, 16, 0, -6, 2.8);
    spawn(world, -16, 0, 18, 0.8);
    spawn(world, 16, 0, 18, -0.8);
    spawn(world, 0, 0, 36, 0);
    spawn(world, -14, 0, 48, 0.4);
    spawn(world, 14, 0, 48, -0.4);
    spawn(world, 0, 0, 70, 3.14);
    spawn(world, -14, 5.2, -26, 0.2);
    spawn(world, 14, 5.2, 4, -0.3);
    spawn(world, 0, 5.2, 42, 0);
    spawn(world, 8, 5.2, 70, -0.6);
    spawn(world, -8, 5.2, 70, 0.6);
    spawn(world, 16, 5.2, 62, 1.4);

    pickup(world, "health", -10, 0.4, -60);
    pickup(world, "armor", 10, 0.4, -60);
    pickup(world, "shock", -16, 0.42, -48);
    pickup(world, "rocket", 16, 0.42, -48);
    pickup(world, "mega", 0, 0.45, -46);
    pickup(world, "ammo", 0, 0.35, -10);
    pickup(world, "vial", -18, 0.35, -4);
    pickup(world, "stinger", 16, 0.42, -8);
    pickup(world, "shard", -16, 0.42, 16);
    pickup(world, "sludge", 18, 0.42, 22);
    pickup(world, "health", -18, 0.4, 44);
    pickup(world, "armor", 18, 0.4, 44);
    pickup(world, "ammo", 0, 0.35, 52);
    pickup(world, "nova", 0, 5.62, -16);
    pickup(world, "rail", -12, 5.62, 64);
    pickup(world, "health", 14, 5.4, -26);
    pickup(world, "armor", -14, 5.4, 22);
    pickup(world, "vial", -8, 5.35, 70);

    [
      [-16, -70], [-8, -70], [0, -70], [8, -70], [16, -70],
      [-16, -60], [-10, -60], [10, -60], [16, -60],
      [-16, -50], [-8, -50], [0, -48], [8, -50], [16, -50],
      [0, -45.2], [0, -42.6],
      [-6.8, -42.6], [-9.2, -42.7], [-4.6, -42.7], [-12, -40],
      [6.8, 17], [0, 18], [0, 57.2],
      [-14, -36], [-18, -48],
      [-15, -24], [-15, -21.2], [-15, -18], [-12, -18],
      [-15, -4], [-15, 0], [-10.5, -12.4], [-10.5, -7.6],
      [-5.3, -13.8], [-5.3, -11], [-5.3, -10], [-5.2, -1],
      [-5.2, 1.2], [-5.2, 3.2], [-5.2, 8],
      [14, -36], [18, -48], [15, -24], [15, -21.2],
      [14, -12], [18, -4], [14, 0], [14, 1.2], [14, 3.2],
      [-14, 1.2], [-14, 3.2], [-14, 12], [-18, 22],
      [14, 12], [18, 22],
      [-14, 29.2], [-14, 31.2], [14, 29.2], [14, 31.2],
      [-14, 44], [-18, 52], [14, 44], [18, 52],
      [-14, 57.2], [-14, 59.2], [14, 57.2], [14, 59.2],
      [-6, 56], [6, 56], [-8, 66], [8, 66], [-10, 72], [10, 72],
      [4.6, 18.3], [9, 18.3], [-3, 59.2], [3, 59.2],
      [0, -38], [0, -30], [0, -22], [0, -14], [0, -10], [0, -6],
      [0, 0], [0, 8], [0, 16], [0, 24], [0, 36], [0, 44], [0, 52], [0, 56], [0, 70],
    ].forEach(function (p) { wp(world, p[0], G, p[1]); });

    [
      [-6.8, -31.6], [-14, -26], [0, -26], [14, -26],
      [-14, -16], [0, -16], [14, -16],
      [-14, -6], [0, -8], [14, -6],
      [-14, -2], [0, -2], [14, 4],
      [-14, 10], [0, 8], [14, 22],
      [-14, 22], [0, 16], [0, 22], [6.8, 28], [14, 26], [12, 34], [0, 34],
      [-14, 31], [-14, 40], [0, 42], [14, 44],
      [0, 48], [0, 54],
      [-14, 64], [8, 64], [0, 68],
      [-16, 70], [-8, 70], [0, 70], [8, 70], [16, 70],
    ].forEach(function (p) { wp(world, p[0], U, p[1]); });

    RA.addCarrierDetails(world);
    return world;
  }

  function buildNav(world) {
    const n = world.waypoints.length;
    world.adj = Array.from({ length: n }, () => []);
    const tmpA = new THREE.Vector3();
    const tmpB = new THREE.Vector3();
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        const a = world.waypoints[i], b = world.waypoints[j];
        const dist = a.distanceTo(b);
        const dy = Math.abs(a.y - b.y);
        if (dist > 16 || dy > 1.65) continue;
        const samples = Math.max(4, Math.ceil(dist / 0.4));
        let grounded = true;
        for (let s = 1; s < samples; s++) {
          const t = s / samples;
          const x = a.x + (b.x - a.x) * t;
          const y = a.y + (b.y - a.y) * t;
          const z = a.z + (b.z - a.z) * t;
          if (!footSupported(world.solids, x, y, z)) { grounded = false; break; }
        }
        if (!grounded || !bodyClear(world, a, b, tmpA, tmpB) || !padClear(world, a, b)) continue;
        world.adj[i].push({ to: j, dist });
        world.adj[j].push({ to: i, dist });
      }
    }
  }

  RA.worldFields = function (world) {
    if (!world) return [];
    if (world.fields && world.fields.length) return world.fields;
    return world.field ? [world.field] : [];
  };

  RA.fieldOut = function (field, x, z) {
    if (!field || field.ox == null) return 0;
    return (x - field.cx) * field.ox + (z - field.cz) * field.oz;
  };

  RA.fieldSpan = function (field, x, z) {
    if (!field || field.sx == null) return 0;
    return (x - field.cx) * field.sx + (z - field.cz) * field.sz;
  };

  RA.fieldBlown = function (field, x, y, z) {
    if (!field || field.ox == null) return false;
    if (y >= field.blowY) return false;
    if (RA.fieldOut(field, x, z) <= field.planeOut) return false;
    return Math.abs(RA.fieldSpan(field, x, z)) < field.doorHalf;
  };

  RA.fieldPast = function (field, x, z) {
    if (!field || field.ox == null) return false;
    return RA.fieldOut(field, x, z) > field.planeOut;
  };

  RA.fieldPush = function (actor, field) {
    if (!actor || !field || field.ox == null) return;
    const outVel = actor.vel.x * field.ox + actor.vel.z * field.oz;
    if (outVel < 26) {
      const add = 26 - outVel;
      actor.vel.x += field.ox * add;
      actor.vel.z += field.oz * add;
    }
    const span = RA.fieldSpan(field, actor.pos.x, actor.pos.z);
    const half = field.spanHalf;
    let side = 0;
    if (span < -half) side = 10;
    else if (span > half) side = -10;
    if (!side) return;
    const sideVel = actor.vel.x * field.sx + actor.vel.z * field.sz;
    if (side > 0 && sideVel < side) {
      const add = side - sideVel;
      actor.vel.x += field.sx * add;
      actor.vel.z += field.sz * add;
    } else if (side < 0 && sideVel > side) {
      const add = side - sideVel;
      actor.vel.x += field.sx * add;
      actor.vel.z += field.sz * add;
    }
  };

  RA.toggleField = function (world, field) {
    const f = (field && field.solid) ? field : (world && world.field);
    if (!f) return false;
    f.down = !f.down;
    const at = world.solids.indexOf(f.solid);
    if (f.down) {
      if (at >= 0) world.solids.splice(at, 1);
      f.mesh.visible = false;
    } else {
      if (at < 0) world.solids.push(f.solid);
      f.mesh.visible = true;
    }
    return f.down;
  };

  const FORGE_MAT = {};
  RA.FORGE_MATS.forEach(function (name) { FORGE_MAT[name] = true; });
  const FORGE_ITEM = {};
  RA.FORGE_ITEMS.forEach(function (name) { FORGE_ITEM[name] = true; });
  const FORGE_PROP = {};
  RA.FORGE_PROPS.forEach(function (p) { FORGE_PROP[p.id] = true; });
  const FORGE_AIM = { n: true, e: true, s: true, w: true };
  const FORGE_LAUNCH = { up: [0, 18, 0], n: [0, 10, -16], s: [0, 10, 16], e: [16, 10, 0], w: [-16, 10, 0] };
  const FORGE_DIR = { "+z": true, "-z": true, "+x": true, "-x": true };

  function forgeNum(v, fallback) {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  }

  function forgeClamp(n, lo, hi) {
    return Math.max(lo, Math.min(hi, n));
  }

  function forgeId() {
    return "forge-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function forgePair(box) {
    let a = forgeClamp(forgeNum(box[0], 0), -64, 64);
    let b = forgeClamp(forgeNum(box[1], 0), -64, 64);
    if (b < a) { const t = a; a = b; b = t; }
    return [a, b];
  }

  function forgeLoHi(a, b) {
    return a <= b ? [a, b] : [b, a];
  }

  // A door cuts a wall only when the opening goes all the way through the
  // thin axis. A floor is thick on both axes, so the same record leaves it.
  RA.forgeDoorPierces = function (door, box) {
    if (!door || !box) return false;
    const x = forgeLoHi(box.x0, box.x1);
    const y = forgeLoHi(box.y0, box.y1);
    const z = forgeLoHi(box.z0, box.z1);
    const dx = forgeLoHi(door.x0, door.x1);
    const dz = forgeLoHi(door.z0, door.z1);
    const sx = x[1] - x[0];
    const sz = z[1] - z[0];
    const throughX = dx[0] <= x[0] + 0.02 && dx[1] >= x[1] - 0.02;
    const throughZ = dz[0] <= z[0] + 0.02 && dz[1] >= z[1] - 0.02;
    if (!throughX && !throughZ) return false;
    if (throughX && !throughZ && sx > 1.5) return false;
    if (throughZ && !throughX && sz > 1.5) return false;
    if (throughX && throughZ && Math.min(sx, sz) > 1.5) return false;
    const ox = Math.min(dx[1], x[1]) - Math.max(dx[0], x[0]);
    const oz = Math.min(dz[1], z[1]) - Math.max(dz[0], z[0]);
    if (ox < 0.2 || oz < 0.2) return false;
    // A sill within 0.05 of the wall base is the wall base. A 0.02 lip trips the step.
    let open0 = door.y;
    if (open0 <= y[0] + 0.05) open0 = y[0];
    const open1 = Math.min(door.y + door.h, y[1]);
    if (open1 - open0 < 1.7) return false;
    return true;
  };

  // `hitX` and `hitZ` are already snapped. The opening is 2 wide, or the
  // whole wall when that wall is shorter, and it stays inside the wall.
  RA.forgeDoorOnWall = function (box, hitX, hitZ) {
    if (!box) return null;
    const x = forgeLoHi(box.x0, box.x1);
    const y = forgeLoHi(box.y0, box.y1);
    const z = forgeLoHi(box.z0, box.z1);
    const sx = x[1] - x[0];
    const sy = y[1] - y[0];
    const sz = z[1] - z[0];
    if (sy < 1.8) return null;
    const thinX = sx <= 1.5 && sz >= 1.2 && sz + 0.001 >= sx;
    const thinZ = sz <= 1.5 && sx >= 1.2 && sx + 0.001 >= sz;
    if (!thinX && !thinZ) return null;
    const h = Math.min(2.5, sy);
    let door;
    if (thinX && thinZ) {
      door = { x0: x[0], x1: x[1], z0: z[0], z1: z[1], y: y[0], h: h };
    } else if (thinZ) {
      let span = Math.min(2, sx);
      let a = hitX - span * 0.5;
      if (span >= sx - 0.001) a = x[0];
      else {
        if (a < x[0]) a = x[0];
        if (a + span > x[1]) a = x[1] - span;
      }
      door = { x0: a, x1: a + span, z0: z[0], z1: z[1], y: y[0], h: h };
    } else {
      let span = Math.min(2, sz);
      let a = hitZ - span * 0.5;
      if (span >= sz - 0.001) a = z[0];
      else {
        if (a < z[0]) a = z[0];
        if (a + span > z[1]) a = z[1] - span;
      }
      door = { x0: x[0], x1: x[1], z0: a, z1: a + span, y: y[0], h: h };
    }
    return RA.forgeDoorPierces(door, box) ? door : null;
  };

  RA.forgeDoorsOverlap = function (a, b) {
    if (!a || !b) return false;
    const ax = forgeLoHi(a.x0, a.x1);
    const az = forgeLoHi(a.z0, a.z1);
    const bx = forgeLoHi(b.x0, b.x1);
    const bz = forgeLoHi(b.z0, b.z1);
    const ox = Math.min(ax[1], bx[1]) - Math.max(ax[0], bx[0]);
    const oz = Math.min(az[1], bz[1]) - Math.max(az[0], bz[0]);
    if (ox < 0.2 || oz < 0.2) return false;
    const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    return oy >= 0.2;
  };

  // The corner cell belongs to both walls. The opening still cuts both,
  // and the door rides the wall whose thin axis matches it.
  RA.forgeDoorOwns = function (door, box) {
    if (!RA.forgeDoorPierces(door, box)) return false;
    const sx = Math.abs(box.x1 - box.x0);
    const sz = Math.abs(box.z1 - box.z0);
    const dx = Math.abs(door.x1 - door.x0);
    const dz = Math.abs(door.z1 - door.z0);
    return (sx <= sz) === (dx <= dz);
  };

  // Slide along the wall. The thin axis stays on the wall the door already cuts.
  RA.forgeSlideDoor = function (door, dx, dz, boxes) {
    if (!door) return null;
    const sx = Math.abs(door.x1 - door.x0);
    const sz = Math.abs(door.z1 - door.z0);
    const thinX = sx <= sz;
    let x0 = door.x0, x1 = door.x1, z0 = door.z0, z1 = door.z1;
    if (thinX) { z0 += dz; z1 += dz; }
    else { x0 += dx; x1 += dx; }
    let wall = null;
    const list = boxes || [];
    for (let i = 0; i < list.length; i++) {
      if (RA.forgeDoorOwns(door, list[i])) { wall = list[i]; break; }
    }
    if (!wall) return null;
    const wx = forgeLoHi(wall.x0, wall.x1);
    const wz = forgeLoHi(wall.z0, wall.z1);
    if (thinX) {
      const span = z1 - z0;
      let a = z0;
      if (a < wz[0]) a = wz[0];
      if (a + span > wz[1]) a = wz[1] - span;
      if (a < wz[0] - 0.001 || span > wz[1] - wz[0] + 0.001) return null;
      z0 = a;
      z1 = a + span;
      x0 = wx[0];
      x1 = wx[1];
    } else {
      const span = x1 - x0;
      let a = x0;
      if (a < wx[0]) a = wx[0];
      if (a + span > wx[1]) a = wx[1] - span;
      if (a < wx[0] - 0.001 || span > wx[1] - wx[0] + 0.001) return null;
      x0 = a;
      x1 = a + span;
      z0 = wz[0];
      z1 = wz[1];
    }
    const next = { x0: x0, x1: x1, z0: z0, z1: z1, y: door.y, h: door.h };
    return RA.forgeDoorPierces(next, wall) ? next : null;
  };

  function forgeSplitBox(box, doors) {
    const x = forgeLoHi(box.x0, box.x1);
    const y = forgeLoHi(box.y0, box.y1);
    const z = forgeLoHi(box.z0, box.z1);
    const whole = { x0: x[0], y0: y[0], z0: z[0], x1: x[1], y1: y[1], z1: z[1] };
    const cuts = [];
    (doors || []).forEach(function (d) {
      if (RA.forgeDoorPierces(d, box)) cuts.push(d);
    });
    if (!cuts.length) return [whole];
    const parts = [];
    function push(xa, ya, za, xb, yb, zb) {
      if (xb - xa < 0.2 || yb - ya < 0.2 || zb - za < 0.2) return;
      parts.push({ x0: xa, y0: ya, z0: za, x1: xb, y1: yb, z1: zb });
    }
    const alongX = (z[1] - z[0]) <= (x[1] - x[0]);
    const gaps = cuts.map(function (d) {
      let open0 = d.y;
      if (open0 <= y[0] + 0.05) open0 = y[0];
      const open1 = d.y + d.h;
      if (alongX) return [Math.max(x[0], Math.min(d.x0, d.x1)), Math.min(x[1], Math.max(d.x0, d.x1)), open0, open1];
      return [Math.max(z[0], Math.min(d.z0, d.z1)), Math.min(z[1], Math.max(d.z0, d.z1)), open0, open1];
    }).sort(function (a, b) { return a[0] - b[0]; });
    let cursor = alongX ? x[0] : z[0];
    const end = alongX ? x[1] : z[1];
    const seam = 0.01;
    for (let i = 0; i < gaps.length; i++) {
      let g0 = gaps[i][0];
      const g1 = gaps[i][1];
      if (g1 <= cursor + 0.001) continue;
      if (g0 < cursor) g0 = cursor;
      if (g0 > cursor) {
        if (alongX) push(cursor, y[0], z[0], g0, y[1], z[1]);
        else push(x[0], y[0], cursor, x[1], y[1], g0);
      }
      const sill = gaps[i][2];
      const head = Math.min(y[1], gaps[i][3]);
      const a = g0 + seam;
      const b = g1 - seam;
      if (b > a) {
        if (sill > y[0] + 0.02) {
          if (alongX) push(a, y[0], z[0], b, sill, z[1]);
          else push(x[0], y[0], a, x[1], sill, b);
        }
        if (head < y[1] - 0.02) {
          if (alongX) push(a, head, z[0], b, y[1], z[1]);
          else push(x[0], head, a, x[1], y[1], b);
        }
      }
      cursor = g1;
    }
    if (cursor < end - 0.001) {
      if (alongX) push(cursor, y[0], z[0], end, y[1], z[1]);
      else push(x[0], y[0], cursor, x[1], y[1], end);
    }
    return parts.length ? parts : [whole];
  }

  function forgeDoorFrame(world, door, index) {
    const mat = forgeDoorFrame.mat || (forgeDoorFrame.mat = new THREE.MeshBasicMaterial({ color: 0x9be7ff }));
    const x = forgeLoHi(door.x0, door.x1);
    const z = forgeLoHi(door.z0, door.z1);
    const y0 = door.y;
    const y1 = door.y + door.h;
    const alongX = (x[1] - x[0]) >= (z[1] - z[0]);
    const inset = 0.02;
    const bar = 0.08;
    function frame(xa, ya, za, xb, yb, zb) {
      const mesh = addBox(world, mat, xa, ya, za, xb, yb, zb, { solid: false });
      forgeTag(mesh, "door", index);
    }
    const head = door.h >= 2.05;
    if (alongX) {
      const za = z[0] + inset;
      const zb = z[1] - inset;
      if (zb - za < 0.04) return;
      const jambTop = head ? y1 - inset - bar - 0.01 : y1 - inset;
      frame(x[0] + inset, y0, za, x[0] + inset + bar, jambTop, zb);
      frame(x[1] - inset - bar, y0, za, x[1] - inset, jambTop, zb);
      if (head) frame(x[0] + inset + bar + 0.01, y1 - inset - bar, za, x[1] - inset - bar - 0.01, y1 - inset, zb);
    } else {
      const xa = x[0] + inset;
      const xb = x[1] - inset;
      if (xb - xa < 0.04) return;
      const jambTop = head ? y1 - inset - bar - 0.01 : y1 - inset;
      frame(xa, y0, z[0] + inset, xb, jambTop, z[0] + inset + bar);
      frame(xa, y0, z[1] - inset - bar, xb, jambTop, z[1] - inset);
      if (head) frame(xa, y1 - inset - bar, z[0] + inset + bar + 0.01, xb, y1 - inset, z[1] - inset - bar - 0.01);
    }
  }

  function forgeSpan(box) {
    const x0 = Math.min(box.x0, box.x1), x1 = Math.max(box.x0, box.x1);
    const y0 = Math.min(box.y0, box.y1), y1 = Math.max(box.y0, box.y1);
    const z0 = Math.min(box.z0, box.z1), z1 = Math.max(box.z0, box.z1);
    return { x0: x0, x1: x1, y0: y0, y1: y1, z0: z0, z1: z1, sx: x1 - x0, sy: y1 - y0, sz: z1 - z0 };
  }

  function forgeSlabSpan(s) {
    return s.sy <= 1.25 && s.sx >= 2 && s.sz >= 2;
  }

  function forgeXZHit(a, b) {
    const ox = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0);
    const oz = Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0);
    return ox > 0.2 && oz > 0.2;
  }

  // A roof sits clearly above another floor. The ground floor has nothing under it.
  function forgeRoof(box, boxes) {
    const s = forgeSpan(box);
    if (!forgeSlabSpan(s)) return false;
    const list = boxes || [];
    for (let i = 0; i < list.length; i++) {
      const other = list[i];
      if (!other || other === box) continue;
      const o = forgeSpan(other);
      if (!forgeSlabSpan(o)) continue;
      if (o.y1 > s.y0 - 0.9) continue;
      if (forgeXZHit(s, o)) return true;
    }
    return false;
  }

  RA.forgeCutHidden = function (box, boxes, mode, storyY, cam, target) {
    if (!box || mode === "up" || mode == null) return false;
    const s = forgeSpan(box);
    const slab = forgeSlabSpan(s);
    const wall = !slab && Math.min(s.sx, s.sz) <= 1.5 && s.sy >= 1 && Math.max(s.sx, s.sz) >= 1.2;
    if (slab) {
      // The floor of the level being edited stays. A basement, or the
      // story below, can make that slab look like a roof.
      if (storyY != null && Math.abs(s.y1 - storyY) <= 0.2) return false;
      if (s.y0 > storyY + 0.35) return true;
      if (forgeRoof(box, boxes)) return true;
      if (mode !== "down") return false;
      const list = boxes || [];
      for (let i = 0; i < list.length; i++) {
        const other = list[i];
        if (!other || other === box) continue;
        const o = forgeSpan(other);
        if (!forgeSlabSpan(o)) continue;
        if (o.y1 > s.y0 + 0.08) continue;
        if (forgeXZHit(s, o)) return true;
      }
      return false;
    }
    if (!wall) return false;
    if (mode === "down") return true;
    // Walls of this level stay. Hiding the side that faced the camera
    // made them appear and disappear as the view turned.
    if (s.y0 > storyY + 0.35) return true;
    return false;
  };

  // Center of the editor pick volume, above the saved point.
  const FORGE_MARK_LIFT = { pickup: 0.575, spawn: 0.85, pad: 0.35, light: 0.3, flag: 0.8 };

  RA.forgeBoxSlab = function (box) {
    if (!box) return false;
    return forgeSlabSpan(forgeSpan(box));
  };

  // A roof or an upper floor. The working floor itself is not a lid.
  RA.forgeIsLid = function (box, boxes, storyY) {
    if (!box) return false;
    const s = forgeSpan(box);
    if (!forgeSlabSpan(s)) return false;
    const story = storyY != null ? storyY : 0;
    if (s.y0 > story + 0.35) return true;
    const list = boxes || [];
    for (let i = 0; i < list.length; i++) {
      const other = list[i];
      if (!other || other === box) continue;
      const o = forgeSpan(other);
      if (!forgeSlabSpan(o)) continue;
      if (o.y1 > s.y0 + 0.08) continue;
      if (forgeXZHit(s, o)) return true;
    }
    return false;
  };

  // Housing sits 0.25 above the stored y. A ceiling uses the underside.
  // Open air hangs a short way above the floor, clear of the cross.
  RA.forgeLampY = function (boxes, x, z, floorY) {
    const floor = floorY != null && floorY === floorY ? floorY : 0;
    let under = null;
    const list = boxes || [];
    for (let i = 0; i < list.length; i++) {
      const s = forgeSpan(list[i]);
      if (!forgeSlabSpan(s)) continue;
      if (x <= s.x0 + 0.05 || x >= s.x1 - 0.05 || z <= s.z0 + 0.05 || z >= s.z1 - 0.05) continue;
      if (s.y0 <= floor + 0.5) continue;
      if (under == null || s.y0 < under) under = s.y0;
    }
    if (under != null) return under - 0.33;
    return floor + 2.6;
  };

  // The floor the lamp hangs over. Move and the ring use this, not the lamp.
  RA.forgeLampFloor = function (boxes, x, y, z, fallback) {
    const cap = y != null && y === y ? y - 0.4 : 1e9;
    let top = null;
    const list = boxes || [];
    for (let i = 0; i < list.length; i++) {
      const s = forgeSpan(list[i]);
      if (!forgeSlabSpan(s)) continue;
      if (x <= s.x0 + 0.05 || x >= s.x1 - 0.05 || z <= s.z0 + 0.05 || z >= s.z1 - 0.05) continue;
      if (s.y1 > cap) continue;
      if (top == null || s.y1 > top) top = s.y1;
    }
    if (top != null) return top;
    return fallback != null && fallback === fallback ? fallback : null;
  };

  RA.forgeMarkPoint = function (kind, obj) {
    if (!obj) return null;
    if (kind === "prop") {
      const span = RA.forgePropSpan(obj);
      if (!span) return null;
      return { x: (span[0] + span[3]) * 0.5, y: (span[1] + span[4]) * 0.5, z: (span[2] + span[5]) * 0.5 };
    }
    const lift = FORGE_MARK_LIFT[kind];
    if (lift == null) return null;
    if (kind === "flag") {
      const y = obj[1];
      if (obj[0] == null || obj[2] == null || y == null || y !== y) return null;
      return { x: obj[0], y: y + lift, z: obj[2] };
    }
    if (obj.x == null || obj.z == null || obj.y == null || obj.y !== obj.y) return null;
    return { x: obj.x, y: obj.y + lift, z: obj.z };
  };

  // Cutaway sets visible false. The raycaster still hits those meshes.
  RA.forgeShown = function (node) {
    if (!node) return false;
    let n = node;
    while (n) {
      if (n.visible === false) return false;
      n = n.parent;
    }
    return true;
  };

  // Height the select drag follows. A stored 0 stays 0.
  RA.forgeDragY = function (kind, obj, levelY) {
    const fallback = levelY != null ? levelY : 0;
    if (!obj) return fallback;
    let y = null;
    if (kind === "flag") y = obj[1];
    else if (kind === "lava" || obj.y != null) y = obj.y;
    else if (obj.y0 != null) y = obj.y0;
    return y != null && y === y ? y : fallback;
  };

  // Select and erase. A ceiling gives way to the piece under it.
  // A nearer wall or floor stays. marker is a near miss, already measured along the ray.
  RA.forgeChoosePick = function (hits, marker, isLid, isSlab) {
    const list = hits || [];
    const reach = 6;
    const mark = marker && marker.dist != null && marker.dist === marker.dist ? marker : null;
    let lid = null;
    let blocked = false;
    for (let i = 0; i < list.length; i++) {
      const h = list[i];
      if (!h || h.dist == null) continue;
      const lidHit = !!(isLid && isLid(h));
      const slabHit = !!(isSlab && isSlab(h));
      if (lid) {
        if (h.dist > lid.dist + reach) break;
        if (lidHit) continue;
        if (!slabHit) return h;
        if (mark && mark.dist > lid.dist && mark.dist < h.dist - 0.02) return mark;
        blocked = true;
        break;
      }
      if (lidHit) {
        lid = h;
        continue;
      }
      if (slabHit && mark && mark.dist < h.dist - 0.02) return mark;
      return h;
    }
    if (!blocked && mark && lid && mark.dist > lid.dist && mark.dist <= lid.dist + reach) return mark;
    if (mark && !lid && list.length === 0) return mark;
    return lid;
  };

  // The floor a piece was placed on. A pickup and a pad sit just above it.
  // A lamp uses the floor it hangs over, not the housing.
  RA.forgePieceFloor = function (kind, obj, boxes) {
    if (!obj || !kind) return null;
    if (kind === "flag") {
      const y = obj[1];
      return y != null && y === y ? y : null;
    }
    if (kind === "box") {
      if (obj.y0 == null || obj.y1 == null || obj.y0 !== obj.y0 || obj.y1 !== obj.y1) return null;
      return RA.forgeBoxSlab(obj) ? obj.y1 : obj.y0;
    }
    if (kind === "stair") return obj.y0 != null && obj.y0 === obj.y0 ? obj.y0 : null;
    if (kind === "door" || kind === "lava") return obj.y != null && obj.y === obj.y ? obj.y : null;
    if (obj.y == null || obj.y !== obj.y) return null;
    if (kind === "pickup") return obj.y - 0.45;
    if (kind === "pad") return obj.y - 0.02;
    if (kind === "light") {
      if (!RA.forgeLampFloor || obj.x == null || obj.z == null) return null;
      return RA.forgeLampFloor(boxes || [], obj.x, obj.y, obj.z, null);
    }
    return obj.y;
  };

  // Top view looks straight down, so the higher piece is the nearer hit.
  // Keep the one on the working level. A tie keeps the nearer hit.
  RA.forgePreferLevel = function (hits, storyY, floorOf) {
    const list = hits || [];
    const story = storyY != null && storyY === storyY ? storyY : 0;
    let best = null;
    let bestGap = Infinity;
    let bestDist = Infinity;
    for (let i = 0; i < list.length; i++) {
      const h = list[i];
      if (!h || h.dist == null || h.dist !== h.dist) continue;
      const floor = floorOf ? floorOf(h) : null;
      const gap = floor == null || floor !== floor ? 1e9 : Math.abs(floor - story);
      const closer = gap < bestGap - 0.2;
      const tied = Math.abs(gap - bestGap) <= 0.2;
      if (!best || closer || (tied && h.dist < bestDist - 1e-4)) {
        best = h;
        bestGap = gap;
        bestDist = h.dist;
      }
    }
    return best;
  };

  RA.normalizeForgeMap = function (raw) {
    if (!raw || typeof raw !== "object") return null;
    let id = String(raw.id || "");
    if (!/^forge-[a-z0-9-]{4,48}$/.test(id)) id = forgeId();
    const theme = RA.THEMES[raw.theme] ? raw.theme : "foundry";
    const title = String(raw.title || "CUSTOM").toUpperCase().replace(/[^A-Z0-9 \-]/g, "").replace(/\s+/g, " ").trim().slice(0, 24) || "CUSTOM";
    const blurb = String(raw.blurb || "A map built in the forge.").replace(/\s+/g, " ").trim().slice(0, 140) || "A map built in the forge.";
    const boxes = [];
    (raw.boxes || []).slice(0, 400).forEach(function (b) {
      if (!b) return;
      const x = forgePair([b.x0, b.x1]);
      const y = forgePair([b.y0, b.y1]);
      const z = forgePair([b.z0, b.z1]);
      if (x[1] - x[0] < 0.2 || y[1] - y[0] < 0.2 || z[1] - z[0] < 0.2) return;
      boxes.push({
        mat: FORGE_MAT[b.mat] ? b.mat : "concrete",
        x0: x[0], y0: y[0], z0: z[0],
        x1: x[1], y1: y[1], z1: z[1],
      });
    });
    const stairs = [];
    (raw.stairs || []).slice(0, 48).forEach(function (s) {
      if (!s || !FORGE_DIR[s.dir]) return;
      const y0 = forgeClamp(forgeNum(s.y0, 0), -32, 40);
      const y1 = forgeClamp(forgeNum(s.y1, y0 + 4), -32, 48);
      if (y1 < y0 + 0.8) return;
      stairs.push({
        mat: FORGE_MAT[s.mat] ? s.mat : "steel",
        x: forgeClamp(forgeNum(s.x, 0), -64, 64),
        z: forgeClamp(forgeNum(s.z, 0), -64, 64),
        y0: y0,
        y1: y1,
        dir: s.dir,
        width: forgeClamp(forgeNum(s.width, 2.2), 1.6, 4),
      });
    });
    const spawns = [];
    (raw.spawns || []).slice(0, 16).forEach(function (s) {
      if (!s) return;
      spawns.push({
        x: forgeClamp(forgeNum(s.x, 0), -64, 64),
        y: forgeClamp(forgeNum(s.y, 0), -32, 40),
        z: forgeClamp(forgeNum(s.z, 0), -64, 64),
        yaw: forgeNum(s.yaw, 0),
      });
    });
    const pickups = [];
    (raw.pickups || []).slice(0, 48).forEach(function (p) {
      if (!p || !FORGE_ITEM[p.type]) return;
      pickups.push({
        type: p.type,
        x: forgeClamp(forgeNum(p.x, 0), -64, 64),
        y: forgeClamp(forgeNum(p.y, 0.45), -32, 40),
        z: forgeClamp(forgeNum(p.z, 0), -64, 64),
      });
    });
    const pads = [];
    (raw.pads || []).slice(0, 24).forEach(function (p) {
      if (!p) return;
      pads.push({
        x: forgeClamp(forgeNum(p.x, 0), -64, 64),
        y: forgeClamp(forgeNum(p.y, 0.02), -32, 40),
        z: forgeClamp(forgeNum(p.z, 0), -64, 64),
        launch: FORGE_LAUNCH[p.launch] ? p.launch : "up",
      });
    });
    const lights = [];
    (raw.lights || []).slice(0, 40).forEach(function (p) {
      if (!p) return;
      lights.push({
        x: forgeClamp(forgeNum(p.x, 0), -64, 64),
        y: forgeClamp(forgeNum(p.y, 4), -8, 40),
        z: forgeClamp(forgeNum(p.z, 0), -64, 64),
      });
    });
    const lava = [];
    (raw.lava || []).slice(0, 16).forEach(function (p) {
      if (!p) return;
      const x = forgePair([p.x0, p.x1]);
      const z = forgePair([p.z0, p.z1]);
      if (x[1] - x[0] < 1 || z[1] - z[0] < 1) return;
      lava.push({ x0: x[0], x1: x[1], z0: z[0], z1: z[1], y: forgeClamp(forgeNum(p.y, -2), -32, 24) });
    });
    const doors = [];
    (raw.doors || []).slice(0, 64).forEach(function (p) {
      if (!p) return;
      const x = forgePair([p.x0, p.x1]);
      const z = forgePair([p.z0, p.z1]);
      if (x[1] - x[0] < 0.2 || z[1] - z[0] < 0.2) return;
      doors.push({
        x0: x[0], x1: x[1], z0: z[0], z1: z[1],
        y: forgeClamp(forgeNum(p.y, 0), -64, 64),
        h: forgeClamp(forgeNum(p.h, 2.5), 0.4, 16),
      });
    });
    const flags = [];
    (raw.flags || []).slice(0, 2).forEach(function (p) {
      if (!p) return;
      flags.push([
        forgeClamp(forgeNum(p[0], 0), -64, 64),
        forgeClamp(forgeNum(p[1], 0), -32, 40),
        forgeClamp(forgeNum(p[2], 0), -64, 64),
      ]);
    });
    const props = [];
    (raw.props || []).slice(0, 64).forEach(function (p) {
      if (!p || !FORGE_PROP[p.kind]) return;
      props.push({
        kind: p.kind,
        x: forgeClamp(forgeNum(p.x, 0), -64, 64),
        y: forgeClamp(forgeNum(p.y, 0), -32, 40),
        z: forgeClamp(forgeNum(p.z, 0), -64, 64),
        aim: FORGE_AIM[p.aim] ? p.aim : "n",
      });
    });
    const waypoints = [];
    (raw.waypoints || []).slice(0, 200).forEach(function (p) {
      if (!p) return;
      waypoints.push([
        forgeClamp(forgeNum(p[0], 0), -64, 64),
        forgeClamp(forgeNum(p[1], 0), -32, 40),
        forgeClamp(forgeNum(p[2], 0), -64, 64),
      ]);
    });
    const fileName = String(raw.file || "");
    const file = /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.json$/.test(fileName) ? fileName : "";
    const originRaw = String(raw.origin || "");
    const origin = /^forge-[a-z0-9-]{4,48}$/.test(originRaw) ? originRaw : "";
    const folderRaw = String(raw.folder || "");
    const folder = folderRaw === "documents" ? folderRaw : "";
    return {
      version: 1,
      id: id,
      title: title,
      blurb: blurb,
      theme: theme,
      file: file,
      origin: origin,
      folder: folder,
      killY: forgeClamp(forgeNum(raw.killY, -16), -40, -4),
      autoPaths: raw.autoPaths === false ? false : true,
      boxes: boxes,
      doors: doors,
      stairs: stairs,
      spawns: spawns,
      pickups: pickups,
      pads: pads,
      lights: lights,
      lava: lava,
      flags: flags,
      waypoints: waypoints,
      props: props,
    };
  };

  RA.registerCustom = function (def) {
    if (!def || !def.id) return;
    RA.customMaps[def.id] = def;
    RA.MAP_INFO[def.id] = {
      title: def.title || "CUSTOM",
      blurb: def.blurb || "A map built in the forge.",
    };
    if (def.flags && def.flags.length >= 2) RA.FLAG_HOMES[def.id] = def.flags;
  };

  function forgeTag(mesh, kind, index) {
    if (!mesh) return;
    mesh.userData.forge = { kind: kind, index: index };
    const kids = mesh.children || [];
    for (let i = 0; i < kids.length; i++) forgeTag(kids[i], kind, index);
  }

  function forgeTagRange(world, before, kind, index) {
    const kids = world.group.children;
    for (let i = before; i < kids.length; i++) forgeTag(kids[i], kind, index);
  }

  function forgeHazard(world, x, y, z) {
    const lava = world.lava;
    for (let i = 0; i < lava.length; i++) {
      const l = lava[i];
      if (x > l.min.x && x < l.max.x && z > l.min.z && z < l.max.z && y > l.min.y - 0.3 && y < l.max.y + 0.3) return true;
    }
    const pads = world.pads;
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (x > p.min.x - 0.15 && x < p.max.x + 0.15 && z > p.min.z - 0.15 && z < p.max.z + 0.15 && y > p.min.y - 0.5 && y < p.max.y) return true;
    }
    return false;
  }

  function forgeHeadroom(solids, x, top, z) {
    const samples = [0.45, 1.15, 1.65];
    for (let h = 0; h < samples.length; h++) {
      const y = top + samples[h];
      for (let i = 0; i < solids.length; i++) {
        const s = solids[i];
        if (x <= s.min.x + 0.05 || x >= s.max.x - 0.05) continue;
        if (z <= s.min.z + 0.05 || z >= s.max.z - 0.05) continue;
        if (y > s.min.y + 0.08 && y < s.max.y - 0.05) return false;
      }
    }
    return true;
  }

  // One point near each corner of a slab, then every four units. Thin walls,
  // stair treads, and crate tops are skipped so the graph stays on floors.
  function fillWalk(world) {
    const solids = world.solids;
    const pts = [];
    function push(x, y, z) {
      if (forgeHazard(world, x, y, z)) return;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i];
        if (Math.abs(p[1] - y) < 0.45 && Math.hypot(p[0] - x, p[2] - z) < 2.2) return;
      }
      pts.push([x, y, z]);
    }
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      const sx = s.max.x - s.min.x;
      const sz = s.max.z - s.min.z;
      if (s.mover) continue;
      if (sx < 2 || sz < 2) continue;
      const top = s.max.y;
      const x0 = s.min.x + 0.8;
      const x1 = s.max.x - 0.8;
      const z0 = s.min.z + 0.8;
      const z1 = s.max.z - 0.8;
      if (x1 < x0 || z1 < z0) continue;
      const xs = [x0, x1];
      for (let x = Math.ceil(x0 / 4) * 4; x < x1; x += 4) xs.push(x);
      const zs = [z0, z1];
      for (let z = Math.ceil(z0 / 4) * 4; z < z1; z += 4) zs.push(z);
      for (let a = 0; a < xs.length; a++) {
        for (let b = 0; b < zs.length; b++) {
          if (!forgeHeadroom(solids, xs[a], top, zs[b])) continue;
          push(xs[a], top + 0.05, zs[b]);
        }
      }
    }
    const cap = 220;
    const stride = pts.length > cap ? Math.ceil(pts.length / cap) : 1;
    for (let i = 0; i < pts.length && world.waypoints.length < cap; i += stride) {
      wp(world, pts[i][0], pts[i][1], pts[i][2]);
    }
  }

  function forgeFarFlags(world) {
    const wps = world.waypoints;
    let best = -1;
    let pair = null;
    for (let i = 0; i < wps.length; i++) {
      for (let j = i + 1; j < wps.length; j++) {
        if (Math.abs(wps[i].y - wps[j].y) > 2) continue;
        const d = Math.hypot(wps[i].x - wps[j].x, wps[i].z - wps[j].z);
        if (d > best) {
          best = d;
          pair = [[wps[i].x, wps[i].y, wps[i].z], [wps[j].x, wps[j].y, wps[j].z]];
        }
      }
    }
    if (pair && best >= 6) return pair;
    const sp = world.spawns;
    if (sp.length >= 2) {
      return [
        [sp[0].pos.x, sp[0].pos.y, sp[0].pos.z],
        [sp[sp.length - 1].pos.x, sp[sp.length - 1].pos.y, sp[sp.length - 1].pos.z],
      ];
    }
    return [[-6, 0, 0], [6, 0, 0]];
  }

  // One flag the player already placed stays put. Only the missing flag is chosen.
  function forgeMateFlag(world, kept) {
    const wps = world.waypoints;
    let best = -1;
    let mate = null;
    for (let i = 0; i < wps.length; i++) {
      if (Math.abs(wps[i].y - kept[1]) > 2) continue;
      const d = Math.hypot(wps[i].x - kept[0], wps[i].z - kept[2]);
      if (d < 1.5) continue;
      if (d > best) {
        best = d;
        mate = [wps[i].x, wps[i].y, wps[i].z];
      }
    }
    if (mate && best >= 6) return mate;
    return [kept[0] + 8, kept[1], kept[2]];
  }

  function forgeFillFlags(world, existing) {
    const flags = existing || [];
    if (flags.length === 1 && flags[0]) {
      const kept = [flags[0][0], flags[0][1], flags[0][2]];
      return [kept, forgeMateFlag(world, kept)];
    }
    return forgeFarFlags(world);
  }

  function forgeNearWp(world, flag) {
    let best = 1e9;
    const wps = world.waypoints;
    for (let i = 0; i < wps.length; i++) {
      if (Math.abs(wps[i].y - flag[1]) > 1.65) continue;
      best = Math.min(best, Math.hypot(wps[i].x - flag[0], wps[i].z - flag[2]));
    }
    if (best > 1.1) wp(world, flag[0], flag[1] + 0.05, flag[2]);
  }

  function forgeMat(mats, name) {
    if (!mats) return null;
    if (name === "cyan") return mats.emissiveCyan;
    if (name === "orange") return mats.emissiveOrange;
    if (name === "gold") return mats.emissiveGold;
    if (name === "peat" || name === "bog" || name === "leaf" || name === "reed") {
      const pack = ensureMireMats();
      if (name === "leaf") return pack.leaf;
      if (name === "reed") return pack.reed;
      return pack[name] || mats.concrete;
    }
    return mats[name] || mats.concrete;
  }

  RA.forgeAimAxes = function (aim) {
    if (aim === "e") return { fx: 1, fz: 0, rx: 0, rz: 1 };
    if (aim === "s") return { fx: 0, fz: 1, rx: -1, rz: 0 };
    if (aim === "w") return { fx: -1, fz: 0, rx: 0, rz: -1 };
    return { fx: 0, fz: -1, rx: 1, rz: 0 };
  };

  function axisAABB(cx, cz, ax, out0, out1, span0, span1) {
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    const outs = [out0, out1];
    const spans = [span0, span1];
    for (let i = 0; i < outs.length; i++) {
      for (let j = 0; j < spans.length; j++) {
        const x = cx + ax.fx * outs[i] + ax.rx * spans[j];
        const z = cz + ax.fz * outs[i] + ax.rz * spans[j];
        if (x < x0) x0 = x;
        if (x > x1) x1 = x;
        if (z < z0) z0 = z;
        if (z > z1) z1 = z;
      }
    }
    return { x0: x0, x1: x1, z0: z0, z1: z1 };
  }

  RA.forgeHoistLip = function (x, y, z, aim) {
    const ax = RA.forgeAimAxes(aim);
    const box = axisAABB(x, z, ax, 1.15, 2.8, -1.7, 1.7);
    return {
      minX: box.x0, maxX: box.x1, minZ: box.z0, maxZ: box.z1,
      minY: y + 10.3, maxY: y + 11.6,
      cx: x, cz: z, ox: ax.fx, oz: ax.fz,
      // The deck stays square. East and west run along X, where the half is 1.5.
      skipAlong: Math.abs(ax.fx) > 0.5 ? 1.5 : 1.35,
      armBelow: y + 6, cross: y + 10.55, kick: 7.6, kickY: 4.4, dmg: 44,
    };
  };

  RA.forgePropSpan = function (p) {
    if (!p) return null;
    const x = p.x, y = p.y, z = p.z;
    const ax = RA.forgeAimAxes(p.aim);
    const kind = p.kind;
    let box;
    if (kind === "crate") {
      const long = p.aim === "e" || p.aim === "w";
      const hx = long ? 0.65 : 0.8;
      const hz = long ? 0.8 : 0.65;
      return [x - hx, y, z - hz, x + hx, y + 1.1, z + hz];
    }
    if (kind === "belt") {
      box = axisAABB(x, z, ax, -16.4, 16.4, -1.5, 1.5);
      return [box.x0, y, box.z0, box.x1, y + 1.8, box.z1];
    }
    if (kind === "gantry") {
      box = axisAABB(x, z, ax, -6.1, 6.1, -0.9, 3.2);
      return [box.x0, y, box.z0, box.x1, y + 3.6, box.z1];
    }
    if (kind === "hoist") {
      box = axisAABB(x, z, ax, -1.6, 2.9, -1.7, 1.7);
      return [box.x0, y, box.z0, box.x1, y + 12.2, box.z1];
    }
    if (kind === "core") return [x - 2.3, y, z - 2.3, x + 2.3, y + 5.2, z + 2.3];
    if (kind === "field") {
      // The console sits past the bay. The ghost has to cover that pedestal.
      box = axisAABB(x, z, ax, -17.4, 0.5, -7.2, 7.2);
      return [box.x0, y, box.z0, box.x1, y + 3.6, box.z1];
    }
    if (kind === "tree") return [x - 1.6, y, z - 1.6, x + 1.6, y + 6.2, z + 1.6];
    if (kind === "boards") {
      box = axisAABB(x, z, ax, -2.1, 2.1, -1.1, 1.1);
      return [box.x0, y, box.z0, box.x1, y + 0.45, box.z1];
    }
    if (kind === "hummock") return [x - 0.8, y, z - 0.65, x + 0.85, y + 0.4, z + 0.65];
    if (kind === "lily") return [x - 0.7, y, z - 0.7, x + 0.7, y + 0.12, z + 0.7];
    if (kind === "reed") return [x - 0.3, y, z - 0.3, x + 0.35, y + 2.2, z + 0.35];
    if (kind === "tuft") return [x - 0.2, y, z - 0.2, x + 0.2, y + 1.1, z + 0.2];
    return [x - 0.5, y, z - 0.5, x + 0.5, y + 1, z + 0.5];
  };

  function tagProp(node, index) {
    forgeTag(node, "prop", index);
  }

  function placeCrate(world, mats, p, index) {
    const long = p.aim === "e" || p.aim === "w";
    const sx = long ? 1.3 : 1.6;
    const sz = long ? 1.6 : 1.3;
    const mesh = addBox(world, mats.wood, p.x - sx * 0.5, p.y, p.z - sz * 0.5, p.x + sx * 0.5, p.y + 1.1, p.z + sz * 0.5, { tile: 1.2 });
    const strap = addBox(world, mats.woodDark, p.x - sx * 0.5 - 0.02, p.y + 0.72, p.z - 0.05, p.x + sx * 0.5 + 0.02, p.y + 0.84, p.z + 0.05, { solid: false });
    if (mesh) tagProp(mesh, index);
    if (strap) tagProp(strap, index);
  }

  function beltBox(world, mat, p, ax, u0, u1, v0, v1, y0, y1, opts) {
    const box = axisAABB(p.x, p.z, ax, u0, u1, v0, v1);
    return addBox(world, mat, box.x0, p.y + y0, box.z0, box.x1, p.y + y1, box.z1, opts);
  }

  function placeBelt(world, mats, p, index) {
    const ax = RA.forgeAimAxes(p.aim);
    const travel = 10.5;
    const rate = 0.45;
    const alongX = Math.abs(ax.fx) > 0.5;
    // u is AIM. North maps u onto -Z, so these boxes land on the warehouse lane.
    const parts = [
      beltBox(world, mats.darkSteel, p, ax, -14.6, 14.6, -1.5, -1.22, 0, 1.12, { tile: 1 }),
      beltBox(world, mats.darkSteel, p, ax, -14.6, 14.6, 1.22, 1.5, 0, 1.12, { tile: 1 }),
      beltBox(world, mats.darkSteel, p, ax, 15.35, 16.4, -1.05, 1.05, 0, 0.72, { tile: 1 }),
      beltBox(world, mats.emissiveOrange, p, ax, 15.55, 16.15, -0.28, 0.28, 0.72, 0.96, { solid: false }),
      beltBox(world, mats.hazard, p, ax, 14.25, 14.6, -1.22, 1.22, 0.02, 0.07, { solid: false }),
      beltBox(world, mats.hazard, p, ax, -14.6, -14.25, -1.22, 1.22, 0.02, 0.07, { solid: false }),
    ];
    for (let i = 0; i < parts.length; i++) if (parts[i]) tagProp(parts[i], index);
    const rollerGeo = new THREE.CylinderGeometry(0.1, 0.1, 1.9, 8);
    const acrossX = Math.abs(ax.rx) > 0.5;
    for (let station = -13.5; station <= 13.5; station += 1.6) {
      const u = -station;
      const roller = new THREE.Mesh(rollerGeo, mats.steel);
      if (acrossX) roller.rotation.z = Math.PI / 2;
      else roller.rotation.x = Math.PI / 2;
      roller.position.set(p.x + ax.fx * u, p.y + 0.2, p.z + ax.fz * u);
      world.group.add(roller);
      tagProp(roller, index);
    }
    const belt = makeMover(world, {
      name: "belt",
      hx: alongX ? 0.82 : 0.78,
      hy: 0.65,
      hz: alongX ? 0.78 : 0.82,
      push: alongX ? "x" : "z",
      navSweep: true,
      period: Math.PI * 2 / rate,
      pose: function (t) {
        const s = Math.sin(t * rate) * travel;
        return { x: p.x + ax.fx * s, y: p.y + 1.07, z: p.z + ax.fz * s };
      },
      build: function (group) {
        group.add(new THREE.Mesh(new THREE.BoxGeometry(alongX ? 1.64 : 1.56, 1.3, alongX ? 1.56 : 1.64), mats.wood));
        const thick = 0.04;
        function strap(along0, along1, across0, across1) {
          const x0 = alongX ? along0 : across0;
          const x1 = alongX ? along1 : across1;
          const z0 = alongX ? across0 : along0;
          const z1 = alongX ? across1 : along1;
          const band = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 0.14, z1 - z0), mats.woodDark);
          band.position.set((x0 + x1) * 0.5, 0.18, (z0 + z1) * 0.5);
          group.add(band);
        }
        strap(-0.82, 0.82, 0.8, 0.8 + thick);
        strap(-0.82, 0.82, -0.8 - thick, -0.8);
        strap(0.84, 0.84 + thick, -0.78, 0.78);
        strap(-0.84 - thick, -0.84, -0.78, 0.78);
      },
    });
    belt.solid.belt = alongX ? "x" : true;
    tagProp(belt.group, index);
  }

  function placeGantry(world, mats, p, index) {
    const ax = RA.forgeAimAxes(p.aim);
    const rate = 0.41;
    const alongX = Math.abs(ax.fx) > 0.5;
    const gantry = makeMover(world, {
      name: "gantry",
      hx: 0.76, hy: 0.68, hz: 0.76,
      push: alongX ? "x" : "z",
      navSweep: true,
      period: Math.PI * 2 / rate,
      pose: function (t) {
        const s = Math.sin(t * rate + 1.3) * 5.2;
        return { x: p.x + ax.fx * s, y: p.y + 0.84, z: p.z + ax.fz * s };
      },
      build: function (group) {
        group.add(new THREE.Mesh(new THREE.BoxGeometry(1.52, 1.36, 1.52), mats.steel));
        const edge = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.05, 1.44), mats.emissiveCyan);
        edge.position.y = 0.725;
        group.add(edge);
        const trolley = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.26, 0.48), mats.emissiveOrange);
        trolley.position.y = 3.28;
        group.add(trolley);
        const left = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.5, 0.06), mats.darkSteel);
        left.position.set(-0.42, 1.95, 0);
        group.add(left);
        const right = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.5, 0.06), mats.darkSteel);
        right.position.set(0.42, 1.95, 0);
        group.add(right);
      },
    });
    const hitch = {
      attached: true, fallV: 0, rest: 0, owner: null,
      hx: 0.55, hy: 0.42, hz: 0.55,
      hangY: p.y + 3.05,
      hangOx: ax.rx * 2.4,
      hangOz: ax.rz * 2.4,
      floorY: p.y,
    };
    const hitchSolid = { min: new THREE.Vector3(), max: new THREE.Vector3(), mover: true, hitch: hitch };
    hitch.solid = hitchSolid;
    world.solids.push(hitchSolid);
    const hitchGroup = new THREE.Group();
    hitchGroup.name = "hitch";
    hitchGroup.add(new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.84, 1.1), mats.hazard));
    const pin = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.2, 0.18), mats.emissiveOrange);
    pin.position.y = 0.52;
    hitchGroup.add(pin);
    world.group.add(hitchGroup);
    hitch.group = hitchGroup;
    gantry.load = hitch;
    hitchAt(hitch, gantry);
    tagProp(gantry.group, index);
    tagProp(hitchGroup, index);
    const beam = axisAABB(p.x, p.z, ax, -5.4, 5.4, -0.16, 0.16);
    const rail = addBox(world, mats.darkSteel, beam.x0, p.y + 4.42, beam.z0, beam.x1, p.y + 4.7, beam.z1, { solid: false });
    if (rail) tagProp(rail, index);
  }

  function placeHoist(world, mats, p, index) {
    const ax = RA.forgeAimAxes(p.aim);
    const rate = 0.34;
    const hoist = makeMover(world, {
      name: "hoist",
      hx: 1.5, hy: 0.12, hz: 1.35,
      carry: true,
      push: false,
      period: Math.PI * 2 / rate,
      pose: function (t) {
        const top = p.y + 0.3 + 10.7 * (0.5 - 0.5 * Math.cos(t * rate));
        return { x: p.x, y: top - 0.12, z: p.z };
      },
      extras: [{ ox: -0.45, oy: 0.62, oz: 0.2, hx: 0.5, hy: 0.5, hz: 0.5 }],
      build: function (group) {
        group.add(new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.24, 2.7), mats.grate));
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.05, 0.14), mats.hazard);
        stripe.position.set(0, 0.165, 1.2);
        group.add(stripe);
        const load = new THREE.Mesh(new THREE.BoxGeometry(1.0, 1.0, 1.0), mats.hazard);
        load.position.set(-0.45, 0.62, 0.2);
        group.add(load);
      },
    });
    hoist.forge = true;
    hoist.lip = RA.forgeHoistLip(p.x, p.y, p.z, p.aim);
    hoist.ride = {
      floorY: p.y, loftY: p.y + 10, cx: p.x, cz: p.z,
      ox: ax.fx, oz: ax.fz, rx: ax.rx, rz: ax.rz,
    };
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 1, 6), mats.darkSteel);
    world.group.add(cable);
    const yTop = p.y + 12.55;
    hoist.onPose = function (pose) {
      const yBot = pose.y + 1.12;
      const len = Math.max(0.2, yTop - yBot);
      cable.scale.y = len;
      cable.position.set(pose.x - 0.45, (yTop + yBot) * 0.5, pose.z + 0.2);
    };
    applyPose(hoist, 0);
    tagProp(hoist.group, index);
    tagProp(cable, index);
  }

  function placeCore(world, mats, p, index) {
    if (!world.core) world.core = [];
    world.core.push({
      min: new THREE.Vector3(p.x - 3.4, p.y - 8, p.z - 4.8),
      max: new THREE.Vector3(p.x + 3.4, p.y + 3.2, p.z + 4.8),
      killY: p.y - 1.2,
    });
    const group = new THREE.Group();
    group.position.set(p.x, p.y + 2.4, p.z);
    group.add(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.85, 4.4, 12), mats.emissiveOrange));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.07, 6, 18), mats.emissiveGold);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.2;
    group.add(ring);
    const heart = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 5.4, 8), mats.emissiveGold);
    heart.position.y = 0.35;
    group.add(heart);
    world.group.add(group);
    if (!world.coreGroups) world.coreGroups = [];
    world.coreGroups.push(group);
    if (!world.coreGroup) world.coreGroup = group;
    tagProp(group, index);
    const glow = new THREE.PointLight(0xff6a22, 6, 20, 2);
    glow.position.set(p.x, p.y + 2.4, p.z);
    world.group.add(glow);
    const west = strip(world, mats.hazard, p.x - 3.6, p.y + 0.02, p.z - 4.8, p.x - 3.2, p.y + 0.08, p.z + 4.8);
    const east = strip(world, mats.hazard, p.x + 3.2, p.y + 0.02, p.z - 4.8, p.x + 3.6, p.y + 0.08, p.z + 4.8);
    if (west) tagProp(west, index);
    if (east) tagProp(east, index);
  }

  function placeField(world, mats, p, index) {
    const ax = RA.forgeAimAxes(p.aim);
    const door = axisAABB(p.x, p.z, ax, -0.28, 0.27, -7, 7);
    const fieldMat = new THREE.MeshBasicMaterial({
      color: 0x5ce8ff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(
      Math.max(0.2, door.x1 - door.x0), 3.6, Math.max(0.2, door.z1 - door.z0)
    ), fieldMat);
    mesh.position.set((door.x0 + door.x1) * 0.5, p.y + 1.8, (door.z0 + door.z1) * 0.5);
    world.group.add(mesh);
    const fieldSolid = {
      min: new THREE.Vector3(door.x0, p.y, door.z0),
      max: new THREE.Vector3(door.x1, p.y + 3.6, door.z1),
    };
    world.solids.push(fieldSolid);
    const bayIn = -13.2;
    const bay = axisAABB(p.x, p.z, ax, bayIn, 8, -13, 13);
    // The bay reaches bayIn. The carrier console stands 3.4 past that edge,
    // so the 1.8 m use radius is not inside the vent.
    const swAlong = bayIn - 3.4;
    const swx = p.x + ax.fx * swAlong + ax.rx * 3;
    const swz = p.z + ax.fz * swAlong + ax.rz * 3;
    const pedestal = addBox(world, mats.darkSteel, swx - 0.7, p.y, swz - 0.45, swx + 0.7, p.y + 0.82, swz + 0.45, { tile: 1.2 });
    const button = addBox(world, mats.emissiveCyan, swx - 0.55, p.y + 0.85, swz - 0.35, swx + 0.55, p.y + 1.55, swz + 0.35);
    const field = {
      down: false,
      solid: fieldSolid,
      mesh: mesh,
      mat: fieldMat,
      sw: { x: swx, y: p.y + 1.15, z: swz },
      use: new THREE.Vector3(swx - ax.fx * 1.7, p.y + 0.02, swz - ax.fz * 1.7),
      bay: {
        min: { x: bay.x0, y: p.y - 1.5, z: bay.z0 },
        max: { x: bay.x1, y: p.y + 4.7, z: bay.z1 },
      },
      cx: p.x, cz: p.z,
      ox: ax.fx, oz: ax.fz, sx: ax.rx, sz: ax.rz,
      planeOut: 0.325, doorHalf: 8, spanHalf: 7, blowY: p.y + 6,
    };
    if (button) world.solids[world.solids.length - 1].fieldSwitch = field;
    if (!world.fields) world.fields = [];
    world.fields.push(field);
    if (!world.field) world.field = field;
    tagProp(mesh, index);
    if (pedestal) tagProp(pedestal, index);
    if (button) tagProp(button, index);
  }

  function tagNodes(nodes, index) {
    for (let i = 0; i < nodes.length; i++) if (nodes[i]) tagProp(nodes[i], index);
  }

  function placeMireReed(world, x, y, z) {
    const reed = ensureMireMats().reed;
    const head = ensureMireMats().leafDark;
    const nodes = [];
    nodes.push(addBox(world, reed, x, y, z, x + 0.08, y + 1.8, z + 0.08, { solid: false }));
    nodes.push(addBox(world, reed, x + 0.16, y, z + 0.1, x + 0.22, y + 1.5, z + 0.18, { solid: false }));
    nodes.push(addBox(world, head, x - 0.02, y + 1.55, z - 0.02, x + 0.1, y + 1.72, z + 0.1, { solid: false }));
    return nodes;
  }

  function placeMireTuft(world, x, y, z) {
    const pack = ensureMireMats();
    return [
      addBox(world, pack.reed, x, y, z, x + 0.06, y + 0.7, z + 0.06, { solid: false }),
      addBox(world, pack.leaf, x - 0.07, y, z + 0.03, x - 0.01, y + 0.5, z + 0.1, { solid: false }),
    ];
  }

  function placeMireLily(world, x, y, z) {
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.5, 0.05, 8), ensureMireMats().leaf);
    pad.position.set(x, y + 0.04, z);
    return [mireDress(world, pad)];
  }

  function placeMireHummock(world, x, y, z) {
    const mesh = addBox(world, ensureMireMats().peat, x - 0.7, y, z - 0.55, x + 0.75, y + 0.26, z + 0.55, { tile: 1.4 });
    return [mesh];
  }

  function placeMireBoards(world, mats, p) {
    const ax = RA.forgeAimAxes(p.aim);
    const nodes = [];
    const pack = ensureMireMats();
    const y = p.y;
    const bed = axisAABB(p.x, p.z, ax, -2, 2, -1.05, 1.05);
    const plank = axisAABB(p.x, p.z, ax, -2, 2, -0.55, 0.55);
    nodes.push(addBox(world, pack.peat, bed.x0, y, bed.z0, bed.x1, y + 0.16, bed.z1, { tile: 1.6 }));
    nodes.push(addBox(world, mats.wood, plank.x0, y + 0.16, plank.z0, plank.x1, y + 0.34, plank.z1, { tile: 1.2 }));
    return nodes;
  }

  function placeForgeProp(world, mats, p, index) {
    if (!p) return;
    if (p.kind === "crate") placeCrate(world, mats, p, index);
    else if (p.kind === "belt") placeBelt(world, mats, p, index);
    else if (p.kind === "gantry") placeGantry(world, mats, p, index);
    else if (p.kind === "hoist") placeHoist(world, mats, p, index);
    else if (p.kind === "core") placeCore(world, mats, p, index);
    else if (p.kind === "field") placeField(world, mats, p, index);
    else if (p.kind === "tree") tagNodes(placeMireTree(world, mats, p.x, p.y, p.z, 4.6, (p.aim === "e" ? 1.2 : p.aim === "s" ? 2.4 : p.aim === "w" ? 3.6 : 0.4)), index);
    else if (p.kind === "reed") tagNodes(placeMireReed(world, p.x, p.y, p.z), index);
    else if (p.kind === "lily") tagNodes(placeMireLily(world, p.x, p.y, p.z), index);
    else if (p.kind === "tuft") tagNodes(placeMireTuft(world, p.x, p.y, p.z), index);
    else if (p.kind === "hummock") tagNodes(placeMireHummock(world, p.x, p.y, p.z), index);
    else if (p.kind === "boards") tagNodes(placeMireBoards(world, mats, p), index);
  }

  function buildCustom(def, mats, opts) {
    opts = opts || {};
    const theme = RA.THEMES[def.theme] || RA.THEMES.foundry;
    let low = 0;
    (def.boxes || []).forEach(function (b) { low = Math.min(low, b.y0, b.y1); });
    (def.lava || []).forEach(function (p) { low = Math.min(low, p.y); });
    const chosen = Number(def.killY);
    const killY = Math.min(Number.isFinite(chosen) ? chosen : theme.killY, low - 8);
    const world = newWorld(def.id, {
      fog: theme.fog,
      density: theme.density,
      hemiSky: theme.hemiSky,
      hemiGround: theme.hemiGround,
      dir: theme.dir,
      dirPos: theme.dirPos.slice(),
      killY: killY,
    });
    world.score = theme.sky;
    const sky = addSky(world, theme.sky);
    sky.raycast = function () {};

    let span = 14;
    function grow(x, z) { span = Math.max(span, Math.abs(x), Math.abs(z)); }

    (def.boxes || []).forEach(function (b, i) {
      if (b.mat === "bog") {
        const x0 = Math.min(b.x0, b.x1);
        const x1 = Math.max(b.x0, b.x1);
        const y0 = Math.min(b.y0, b.y1);
        const y1 = Math.max(b.y0, b.y1);
        const z0 = Math.min(b.z0, b.z1);
        const z1 = Math.max(b.z0, b.z1);
        const mesh = addBox(world, forgeMat(mats, "bog"), x0, y0, z0, x1, y1, z1, { solid: false, tile: 2.2 });
        if (mesh) {
          mesh.userData.raNoCast = 1;
          forgeTag(mesh, "box", i);
        }
        world.lava.push({
          min: new THREE.Vector3(x0, y0 - 0.2, z0),
          max: new THREE.Vector3(x1, y1 + 0.55, z1),
          kind: "bog",
        });
        grow(x0, z0);
        grow(x1, z1);
        return;
      }
      const mat = forgeMat(mats, b.mat);
      const parts = forgeSplitBox(b, def.doors || []);
      const dress = !!RA.FORGE_DRESS[b.mat];
      for (let p = 0; p < parts.length; p++) {
        const part = parts[p];
        const mesh = addBox(world, mat, part.x0, part.y0, part.z0, part.x1, part.y1, part.z1, { tile: 3, solid: !dress });
        forgeTag(mesh, "box", i);
      }
      grow(b.x0, b.z0);
      grow(b.x1, b.z1);
    });
    (def.doors || []).forEach(function (d, i) { forgeDoorFrame(world, d, i); });

    (def.stairs || []).forEach(function (s, i) {
      const before = world.group.children.length;
      const mat = forgeMat(mats, s.mat);
      addStairs(world, mat, s.x, s.z, s.y0, s.y1, s.dir, s.width || 2.2);
      stairWps(world, s.x, s.z, s.y0, s.y1, s.dir, s.width || 2.2);
      forgeTagRange(world, before, "stair", i);
      grow(s.x, s.z);
    });

    (def.lava || []).forEach(function (p, i) {
      const y = p.y;
      const pan = addBox(world, mats.rust, p.x0, y - 0.4, p.z0, p.x1, y, p.z1, { tile: 2 });
      forgeTag(pan, "lava", i);
      const x0 = Math.min(p.x0, p.x1);
      const x1 = Math.max(p.x0, p.x1);
      const z0 = Math.min(p.z0, p.z1);
      const z1 = Math.max(p.z0, p.z1);
      world.lava.push({
        min: new THREE.Vector3(x0, y - 0.05, z0),
        max: new THREE.Vector3(x1, y + 0.85, z1),
      });
      const pool = addBox(world, mats.lava, x0 + 0.12, y + 0.02, z0 + 0.12, x1 - 0.12, y + 0.4, z1 - 0.12, { solid: false, tile: 2 });
      if (pool) {
        world.lavaMeshes.push(pool);
        forgeTag(pool, "lava", i);
      }
      grow(x0, z0);
      grow(x1, z1);
    });

    (def.pads || []).forEach(function (p, i) {
      const vel = FORGE_LAUNCH[p.launch] || FORGE_LAUNCH.up;
      const at = pad(world, p.x, p.y, p.z, vel[0], vel[1], vel[2]);
      const plate = addBox(world, mats.emissiveGold, at.x - 0.7, at.y, at.z - 0.7, at.x + 0.7, at.y + 0.12, at.z + 0.7, { solid: false });
      forgeTag(plate, "pad", i);
    });

    (def.lights || []).forEach(function (p, i) {
      const before = world.group.children.length;
      lamp(world, p.x, p.y, p.z, mats);
      const glow = new THREE.PointLight(0xfff1d6, 0.85, 12, 2);
      glow.position.set(p.x, p.y - 0.2, p.z);
      world.group.add(glow);
      forgeTagRange(world, before, "light", i);
    });

    (def.props || []).forEach(function (p, i) {
      placeForgeProp(world, mats, p, i);
      grow(p.x, p.z);
    });

    (def.spawns || []).forEach(function (s) { spawn(world, s.x, s.y, s.z, s.yaw || 0); });
    (def.pickups || []).forEach(function (p) { pickup(world, p.type, p.x, p.y, p.z); });

    if (def.autoPaths !== false) fillWalk(world);
    else (def.waypoints || []).forEach(function (p) { wp(world, p[0], p[1], p[2]); });

    if (!def.flags || def.flags.length < 2) def.flags = forgeFillFlags(world, def.flags);
    RA.FLAG_HOMES[def.id] = def.flags;
    def.flags.forEach(function (f) { forgeNearWp(world, f); });
    world.flagHomes = def.flags.map(function (f) { return [f[0], f[1], f[2]]; });

    world.forgeSpan = Math.min(64, span * 0.7 + 8);

    if (opts.guide) forgeGuides(world, def);
    return world;
  }

  function forgeItemSprite(type) {
    const info = (RA.FORGE_ITEM_INFO && RA.FORGE_ITEM_INFO[type]) || { label: String(type || "").toUpperCase() };
    const cache = forgeItemSprite.cache || (forgeItemSprite.cache = {});
    if (!cache[type]) {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 128;
      const g = canvas.getContext("2d");
      g.fillStyle = "rgba(4, 10, 16, 0.82)";
      g.fillRect(0, 8, 512, 112);
      const glow = (RA.pickupDef && RA.pickupDef[type] && RA.pickupDef[type].glow) || 0x9fd7ff;
      g.fillStyle = "#" + (glow >>> 0).toString(16).padStart(6, "0").slice(-6);
      g.fillRect(0, 8, 18, 112);
      g.font = "700 64px sans-serif";
      g.textAlign = "center";
      g.textBaseline = "middle";
      g.fillStyle = "#f4fbff";
      g.fillText(info.label, 264, 64);
      const tex = new THREE.CanvasTexture(canvas);
      if (THREE.SRGBColorSpace) tex.colorSpace = THREE.SRGBColorSpace;
      cache[type] = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
    }
    const sprite = new THREE.Sprite(cache[type]);
    sprite.center.set(0.5, 0);
    sprite.position.y = 0.55;
    sprite.scale.set(2.2, 0.55, 1);
    sprite.raycast = function () {};
    return sprite;
  }

  function forgePickupGuide(type) {
    let vis;
    const kind = RA.pickupDef && RA.pickupDef[type] && RA.pickupDef[type].kind;
    const itemMat = forgePickupGuide.itemMat || (forgePickupGuide.itemMat = {});
    if (kind === "weapon" && RA.createPickupVisual) vis = RA.createPickupVisual(type);
    else {
      if (!itemMat[type]) {
        const glow = (RA.pickupDef && RA.pickupDef[type] && RA.pickupDef[type].glow) || 0xff6688;
        itemMat[type] = new THREE.MeshBasicMaterial({ color: glow });
      }
      vis = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.42, 0.42), itemMat[type]);
    }
    vis.add(forgeItemSprite(type));
    return vis;
  }

  RA.forgePickupGuide = forgePickupGuide;

  function forgeGuides(world, def) {
    const spawnMat = forgeGuides.spawnMat || (forgeGuides.spawnMat = new THREE.MeshBasicMaterial({ color: 0x5ce8ff }));
    const noseMat = forgeGuides.noseMat || (forgeGuides.noseMat = new THREE.MeshBasicMaterial({ color: 0xfff2c4 }));
    const flagMat = forgeGuides.flagMat || (forgeGuides.flagMat = [
      new THREE.MeshBasicMaterial({ color: 0x3a7cff }),
      new THREE.MeshBasicMaterial({ color: 0xff4d4d }),
    ]);
    const dotMat = forgeGuides.dotMat || (forgeGuides.dotMat = new THREE.MeshBasicMaterial({ color: 0x8fd8ff }));
    const hitMat = forgeGuides.hitMat || (forgeGuides.hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }));

    (def.spawns || []).forEach(function (s, i) {
      const g = new THREE.Group();
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.55, 8), spawnMat);
      post.position.y = 0.78;
      const nose = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.42), noseMat);
      const yaw = s.yaw || 0;
      nose.position.set(-Math.sin(yaw) * 0.55, 1.15, -Math.cos(yaw) * 0.55);
      const ringGeo = forgeGuides.ringGeo || (forgeGuides.ringGeo = new THREE.RingGeometry(0.32, 0.46, 20));
      const ring = new THREE.Mesh(ringGeo, noseMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.y = 0.04;
      ring.raycast = function () {};
      const hit = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 1.7, 8), hitMat);
      hit.position.y = 0.85;
      g.add(post);
      g.add(nose);
      g.add(ring);
      g.add(hit);
      g.position.set(s.x, s.y, s.z);
      world.group.add(g);
      forgeTag(g, "spawn", i);
    });

    (def.pickups || []).forEach(function (p, i) {
      const vis = forgePickupGuide(p.type);
      vis.position.set(p.x, p.y, p.z);
      const grab = new THREE.Mesh(new THREE.BoxGeometry(1.1, 1.15, 1.1), hitMat);
      grab.position.y = FORGE_MARK_LIFT.pickup;
      vis.add(grab);
      world.group.add(vis);
      forgeTag(vis, "pickup", i);
    });

    (def.flags || []).forEach(function (f, i) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 6), flagMat[i] || flagMat[0]);
      pole.position.set(f[0], f[1] + 0.7, f[2]);
      const grab = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.6, 8), hitMat);
      const at = RA.forgeMarkPoint("flag", f);
      grab.position.set(at.x, at.y, at.z);
      world.group.add(pole);
      world.group.add(grab);
      forgeTag(pole, "flag", i);
      forgeTag(grab, "flag", i);
    });

    const dots = world.waypoints;
    world.guideDots = [];
    for (let i = 0; i < dots.length; i++) {
      const dot = new THREE.Mesh(new THREE.SphereGeometry(0.1, 6, 4), dotMat);
      dot.position.copy(dots[i]);
      dot.raycast = function () {};
      world.group.add(dot);
      world.guideDots.push(dot);
    }

    (def.pads || []).forEach(function (p, i) {
      const at = RA.forgeMarkPoint("pad", p);
      if (!at) return;
      const grab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.7, 1.4), hitMat);
      grab.position.set(at.x, at.y, at.z);
      world.group.add(grab);
      forgeTag(grab, "pad", i);
    });

    (def.lights || []).forEach(function (p, i) {
      const at = RA.forgeMarkPoint("light", p);
      if (!at) return;
      const grab = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.9, 1.4), hitMat);
      grab.position.set(at.x, at.y, at.z);
      world.group.add(grab);
      forgeTag(grab, "light", i);
      const floor = RA.forgeLampFloor(def.boxes, p.x, p.y, p.z, p.y);
      const lightMat = forgeGuides.lightMat || (forgeGuides.lightMat = new THREE.MeshBasicMaterial({
        color: 0x5ce8ff, depthTest: false, transparent: true, opacity: 0.9,
      }));
      const ringGeo = forgeGuides.lightRing || (forgeGuides.lightRing = new THREE.RingGeometry(0.32, 0.5, 20));
      const ring = new THREE.Mesh(ringGeo, lightMat);
      ring.rotation.x = -Math.PI / 2;
      ring.position.set(p.x, floor + 0.06, p.z);
      ring.renderOrder = 4;
      ring.raycast = function () {};
      world.group.add(ring);
      const drop = p.y - floor;
      if (drop > 0.45) {
        const stem = new THREE.Mesh(new THREE.BoxGeometry(0.04, drop, 0.04), lightMat);
        stem.position.set(p.x, floor + drop * 0.5, p.z);
        stem.renderOrder = 4;
        stem.raycast = function () {};
        world.group.add(stem);
      }
      const foot = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.45, 1.2), hitMat);
      foot.position.set(p.x, floor + 0.28, p.z);
      world.group.add(foot);
      forgeTag(foot, "light", i);
    });
  }

  const auditA = new THREE.Vector3();
  const auditB = new THREE.Vector3();

  function walkOpen(world, ax, ay, az, bx, by, bz) {
    const horiz = Math.hypot(bx - ax, bz - az);
    if (horiz < 0.35) return footSupported(world.solids, ax, ay, az);
    const heights = [0.45, 1.1];
    for (let h = 0; h < heights.length; h++) {
      auditA.set(ax, ay + heights[h], az);
      auditB.set(bx - ax, by - ay, bz - az);
      const len = auditB.length();
      if (len < 0.35) continue;
      auditB.multiplyScalar(1 / len);
      if (RA.raycastWorld(auditA, auditB, len - 0.2, world.solids)) return false;
    }
    const samples = Math.max(2, Math.ceil(horiz / 0.4));
    for (let s = 0; s <= samples; s++) {
      const t = s / samples;
      if (!footSupported(world.solids, ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t)) return false;
    }
    return true;
  }

  // Nearest path node a fighter can walk to. The cap matches a nav link.
  // A straight walk that leaves the floor does not count, so a pit between
  // two platforms does not join them.
  function standNode(world, x, y, z) {
    let best = -1;
    let bd = 16.01;
    const wps = world.waypoints;
    for (let i = 0; i < wps.length; i++) {
      const p = wps[i];
      if (Math.abs(p.y - y) > 1.65) continue;
      const h = Math.hypot(p.x - x, p.z - z);
      if (h >= bd) continue;
      if (!walkOpen(world, x, y, z, p.x, p.y, p.z)) continue;
      bd = h;
      best = i;
    }
    return best;
  }

  function pointLava(world, x, y, z) {
    const lava = world.lava;
    for (let i = 0; i < lava.length; i++) {
      const l = lava[i];
      if (x > l.min.x && x < l.max.x && z > l.min.z && z < l.max.z && y > l.min.y - 0.2 && y < l.max.y + 0.2) return true;
    }
    return false;
  }

  function pointBuried(solids, x, y, z) {
    const chest = y + 0.9;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (x <= s.min.x + 0.05 || x >= s.max.x - 0.05) continue;
      if (z <= s.min.z + 0.05 || z >= s.max.z - 0.05) continue;
      if (chest > s.min.y + 0.05 && chest < s.max.y - 0.05) return true;
    }
    return false;
  }

  function routeComps(n, adj, links) {
    const extra = Array.from({ length: n }, function () { return []; });
    for (let i = 0; i < links.length; i++) {
      extra[links[i][0]].push(links[i][1]);
      extra[links[i][1]].push(links[i][0]);
    }
    const comp = new Int16Array(n);
    comp.fill(-1);
    const size = [];
    const stack = [];
    let id = 0;
    for (let i = 0; i < n; i++) {
      if (comp[i] >= 0) continue;
      stack.push(i);
      comp[i] = id;
      let count = 0;
      while (stack.length) {
        const u = stack.pop();
        count++;
        const edges = adj[u] || [];
        for (let e = 0; e < edges.length; e++) {
          const v = edges[e].to;
          if (comp[v] < 0) { comp[v] = id; stack.push(v); }
        }
        const more = extra[u];
        for (let e = 0; e < more.length; e++) {
          const v = more[e];
          if (comp[v] < 0) { comp[v] = id; stack.push(v); }
        }
      }
      size.push(count);
      id++;
    }
    return { comp: comp, size: size };
  }

  // The walker graph stops at a pad. Fly the launch with the game mover and
  // keep the landing as an audit-only link. Do not write it into world.adj
  // or bots will path across the gap in a straight line.
  function padLinks(world) {
    const links = [];
    if (!RA.moveActor) return links;
    const pads = world.pads || [];
    for (let i = 0; i < pads.length; i++) {
      const pad = pads[i];
      const cx = (pad.min.x + pad.max.x) * 0.5;
      const cz = (pad.min.z + pad.max.z) * 0.5;
      // Path dots are kept off the pad, so the walk-on node can sit several
      // meters back on the same floor.
      const source = standNode(world, cx, pad.min.y, cz);
      if (source < 0) continue;
      const land = flyPad(world, pad, cx, cz);
      if (!land) continue;
      const dest = standNode(world, land.x, land.y, land.z);
      if (dest < 0 || dest === source) continue;
      links.push([source, dest]);
    }
    return links;
  }

  function flyPad(world, pad, cx, cz) {
    const actor = {
      pos: new THREE.Vector3(cx, pad.min.y, cz),
      vel: new THREE.Vector3(),
      wish: new THREE.Vector3(),
      radius: RA.MOVE ? RA.MOVE.RADIUS : 0.42,
      height: RA.MOVE ? RA.MOVE.HEIGHT : 1.72,
      onGround: true,
      gravMul: 1,
      crouch: false,
      speedMul: 1,
      dead: false,
    };
    const dt = 1 / 60;
    let left = false;
    for (let n = 0; n < 240; n++) {
      RA.moveActor(actor, dt, world);
      if (actor.fell || actor.pos.y < world.killY) return null;
      const inside = actor.pos.x > pad.min.x && actor.pos.x < pad.max.x &&
        actor.pos.z > pad.min.z && actor.pos.z < pad.max.z;
      if (!inside) left = true;
      const away = Math.hypot(actor.pos.x - cx, actor.pos.z - cz);
      if (left && actor.onGround && (away > 1.4 || actor.pos.y > pad.min.y + 0.8)) {
        return { x: actor.pos.x, y: actor.pos.y, z: actor.pos.z };
      }
    }
    return null;
  }

  RA.auditForge = function (world) {
    const issues = [];
    const wps = world.waypoints || [];
    buildNav(world);
    let routed = routeComps(wps.length, world.adj, []);
    const links = routed.size.length > 1 ? padLinks(world) : [];
    if (links.length) routed = routeComps(wps.length, world.adj, links);
    const comp = routed.comp;
    const size = routed.size;
    const hot = [];
    function mark(node) {
      if (node >= 0) hot[comp[node]] = 1;
    }

    if (!wps.length) issues.push("Bot paths did not find a floor.");

    const spawnAt = [];
    let home = -1;
    let homeSpawn = -1;
    const spawns = world.spawns || [];
    if (!spawns.length) issues.push("Place a spawn.");
    for (let i = 0; i < spawns.length; i++) {
      const s = spawns[i].pos;
      const label = "Spawn " + (i + 1);
      if (pointBuried(world.solids, s.x, s.y, s.z)) {
        issues.push(label + " is inside a block.");
        continue;
      }
      if (pointLava(world, s.x, s.y, s.z)) {
        issues.push(label + " is in the lava.");
        continue;
      }
      if (!footSupported(world.solids, s.x, s.y, s.z)) {
        issues.push(label + " is not on a floor.");
        continue;
      }
      if (!wps.length) continue;
      const node = standNode(world, s.x, s.y, s.z);
      if (node < 0) {
        issues.push(label + " is not on a path.");
        continue;
      }
      spawnAt[i] = node;
      if (home < 0) { home = comp[node]; homeSpawn = i; }
    }
    for (let i = 0; i < spawns.length; i++) {
      if (spawnAt[i] == null || home < 0) continue;
      if (comp[spawnAt[i]] === home) continue;
      mark(spawnAt[i]);
      issues.push("Spawn " + (i + 1) + " cannot reach spawn " + (homeSpawn + 1) + ".");
    }

    const homes = world.flagHomes || [];
    const flagAt = [];
    const flagName = ["blue flag", "red flag"];
    for (let i = 0; i < homes.length && i < 2; i++) {
      const f = homes[i];
      const name = "The " + flagName[i];
      if (pointBuried(world.solids, f[0], f[1], f[2])) {
        issues.push(name + " is inside a block.");
        continue;
      }
      if (pointLava(world, f[0], f[1], f[2])) {
        issues.push(name + " is in the lava.");
        continue;
      }
      if (!footSupported(world.solids, f[0], f[1], f[2])) {
        issues.push(name + " is not on a floor.");
        continue;
      }
      if (!wps.length) continue;
      const node = standNode(world, f[0], f[1], f[2]);
      if (node < 0) {
        issues.push(name + " is not on a path.");
        continue;
      }
      flagAt[i] = node;
    }
    if (flagAt[0] != null && flagAt[1] != null && comp[flagAt[0]] !== comp[flagAt[1]]) {
      mark(flagAt[0]);
      mark(flagAt[1]);
      issues.push("The blue flag and the red flag have no route between them.");
    } else if (flagAt[0] != null && flagAt[1] != null && home >= 0 && comp[flagAt[0]] !== home) {
      mark(flagAt[0]);
      issues.push("The flags cannot be reached from the spawns.");
    }

    const picks = world.pickups || [];
    for (let i = 0; i < picks.length; i++) {
      const p = picks[i];
      const name = String(p.type || "item").toUpperCase();
      const feet = p.pos.y - 0.45;
      const feetOn = footSupported(world.solids, p.pos.x, feet, p.pos.z);
      const on = feetOn || footSupported(world.solids, p.pos.x, p.pos.y, p.pos.z);
      if (pointBuried(world.solids, p.pos.x, feetOn ? feet : p.pos.y, p.pos.z)) {
        issues.push(name + " is inside a block.");
        continue;
      }
      if (pointLava(world, p.pos.x, feetOn ? feet : p.pos.y, p.pos.z)) {
        issues.push(name + " is in the lava.");
        continue;
      }
      if (!on) {
        issues.push(name + " is not on a floor.");
        continue;
      }
      if (!wps.length || home < 0) continue;
      const node = standNode(world, p.pos.x, feetOn ? feet : p.pos.y, p.pos.z);
      if (node < 0 || comp[node] !== home) {
        if (node >= 0) mark(node);
        issues.push(name + " cannot be reached from the spawns.");
      }
    }

    if (home >= 0) {
      let extra = 0;
      for (let i = 0; i < size.length; i++) {
        if (i !== home && size[i] >= 3) extra++;
      }
      if (extra === 1) issues.push("Another floor is cut off from the spawns.");
      else if (extra > 1) issues.push(extra + " other floors are cut off from the spawns.");
    }

    const capped = issues.length > 8;
    const shown = capped ? issues.slice(0, 7) : issues;
    if (capped) shown.push((issues.length - 7) + " more.");

    const off = [];
    for (let i = 0; i < wps.length; i++) {
      const id = comp[i];
      const cut = home >= 0 && id !== home && (size[id] >= 3 || hot[id]);
      off.push(cut ? 1 : 0);
    }
    return { ok: issues.length === 0, issues: shown, off: off };
  };

  RA.buildCustom = buildCustom;

  RA.buildMap = function (id, mats) {
    const custom = RA.customMaps && RA.customMaps[id];
    const world = custom ? buildCustom(custom, mats) : id === "aether" ? buildAether(mats) : id === "aether-night" ? buildAether(mats, true) : id === "warehouse" ? buildWarehouse(mats) : id === "carrier" ? buildCarrier(mats) : id === "mire" ? buildMire(mats) : buildFoundry(mats);
    const swept = [];
    if (world.movers) {
      for (let i = 0; i < world.movers.length; i++) {
        if (world.movers[i].navSweep) swept.push(world.movers[i]);
      }
    }
    for (let i = 0; i < swept.length; i++) sweepMover(swept[i]);
    buildNav(world);
    for (let i = 0; i < swept.length; i++) applyPose(swept[i], 0);
    if (RA.bakeLightMap) RA.bakeLightMap(world);
    world.group.traverse(function (obj) {
      if (!obj.isMesh || !obj.geometry) return;
      const mat = obj.material;
      if (!mat || mat.transparent || mat.isShaderMaterial || mat.isMeshBasicMaterial) {
        obj.castShadow = false;
        obj.receiveShadow = false;
        return;
      }
      if (obj.userData && obj.userData.raNoCast) {
        obj.castShadow = false;
        obj.receiveShadow = true;
        return;
      }
      if (!obj.geometry.boundingBox) obj.geometry.computeBoundingBox();
      const bb = obj.geometry.boundingBox;
      // A thin deck that also casts paints its own top in shadow. The upper
      // bridge is 0.26 thick, so it receives shadows and does not throw one.
      const span = bb ? Math.min(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z) : 1;
      obj.receiveShadow = true;
      obj.castShadow = span >= 0.32;
    });
    return world;
  };
})(window.RA);
