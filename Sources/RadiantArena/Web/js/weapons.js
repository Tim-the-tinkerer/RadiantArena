window.RA = window.RA || {};

(function (RA) {
  RA.WEAPONS = [
    { id: "gauntlet", name: "IMPACT GAUNTLET", short: "GNT", slot: 1, color: 0xffc14a, ammo: Infinity, maxAmmo: Infinity, startAmmo: Infinity, rate: 0.55, altRate: 0.9, hold: false, hitscan: true, melee: true, damage: 55, altDamage: 80, range: 2.1, knock: 14 },
    { id: "enforcer", name: "ENFORCER", short: "ENF", slot: 2, color: 0xe8d8a8, ammo: 50, maxAmmo: 150, startAmmo: 50, boxAmmo: 40, rate: 0.16, altRate: 0.28, hold: false, hitscan: true, damage: 18, altDamage: 28, range: 80, spread: 0.012 },
    { id: "shock", name: "SHOCK LANCE", short: "SHK", slot: 3, color: 0xb08cff, ammo: 30, maxAmmo: 80, startAmmo: 30, boxAmmo: 15, rate: 0.22, altRate: 0.55, hold: false, hitscan: true, damage: 32, altDamage: 36, range: 90, orbSpeed: 18 },
    { id: "shard", name: "SHARD CANNON", short: "SHD", slot: 4, color: 0xffaa33, ammo: 20, maxAmmo: 50, startAmmo: 20, boxAmmo: 8, rate: 0.85, altRate: 0.9, hold: false, hitscan: true, pellets: 7, damage: 14, spread: 0.12, range: 28, grenadeSpeed: 22 },
    { id: "rocket", name: "ROCKET POD", short: "RKT", slot: 5, color: 0xff6a3a, ammo: 10, maxAmmo: 30, startAmmo: 10, boxAmmo: 5, rate: 0.85, altRate: 0.7, hold: false, projectile: true, damage: 100, radius: 4.2, speed: 28, altSpeed: 16 },
    { id: "stinger", name: "STINGER", short: "STG", slot: 6, color: 0x7af0ff, ammo: 80, maxAmmo: 220, startAmmo: 80, boxAmmo: 45, rate: 0.055, altRate: 0.055, hold: true, spin: 0.45, hitscan: true, damage: 9, range: 55, spread: 0.045 },
    { id: "sludge", name: "SLUDGE GUN", short: "SLD", slot: 7, color: 0x66ff88, ammo: 25, maxAmmo: 75, startAmmo: 25, boxAmmo: 12, rate: 0.18, altRate: 0.7, hold: true, projectile: true, damage: 18, altDamage: 55, speed: 16, sticky: true },
    { id: "rail", name: "ION RAIL", short: "RAIL", slot: 8, color: 0x4dff9c, ammo: 8, maxAmmo: 20, startAmmo: 8, boxAmmo: 4, rate: 1.15, altRate: 0, hold: false, charge: 0.7, hitscan: true, damage: 90, range: 140, zoom: true },
    { id: "nova", name: "NOVA CORE", short: "NVA", slot: 9, color: 0xffe08a, ammo: 1, maxAmmo: 1, startAmmo: 1, rate: 1.6, altRate: 1.6, hold: false, projectile: true, damage: 220, radius: 12, speed: 14 },
  ];

  RA.weaponById = {};
  RA.weaponBySlot = {};
  RA.WEAPONS.forEach((w) => {
    RA.weaponById[w.id] = w;
    RA.weaponBySlot[w.slot] = w;
  });

  const MAT = {};
  function mat(key, color, basic) {
    if (!MAT[key]) {
      if (basic === true) {
        MAT[key] = new THREE.MeshBasicMaterial({ color });
      } else if (basic && basic.phong) {
        MAT[key] = new THREE.MeshPhongMaterial({
          color,
          shininess: basic.shininess == null ? 18 : basic.shininess,
          specular: new THREE.Color(basic.specular == null ? 0x666666 : basic.specular),
        });
      } else {
        MAT[key] = new THREE.MeshLambertMaterial({ color });
      }
    }
    return MAT[key];
  }

  const ALONG = Math.PI / 2;

  function box(g, material, x, y, z, w, h, d) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    m.position.set(x, y, z);
    g.add(m);
    return m;
  }
  function cyl(g, material, x, y, z, rTop, rBot, h, rx, rz, segs) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, segs || 10), material);
    m.position.set(x, y, z);
    if (rx) m.rotation.x = rx;
    if (rz) m.rotation.z = rz;
    g.add(m);
    return m;
  }
  function sph(g, material, x, y, z, r, sx, sy, sz) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), material);
    m.position.set(x, y, z);
    if (sx) m.scale.set(sx, sy || sx, sz || sx);
    g.add(m);
    return m;
  }
  function grip(g, material, dark, x, y, z) {
    box(g, material, x, y, z, 0.052, 0.15, 0.072);
    for (let i = 0; i < 4; i++) box(g, dark, x, y - 0.05 + i * 0.03, z + 0.03, 0.054, 0.008, 0.016);
    box(g, dark, x, y + 0.02, z - 0.02, 0.04, 0.05, 0.02);
  }
  function irons(g, dark, y, zRear, zFront) {
    box(g, dark, 0, y, zRear, 0.01, 0.028, 0.012);
    box(g, dark, -0.014, y - 0.004, zFront, 0.006, 0.02, 0.008);
    box(g, dark, 0.014, y - 0.004, zFront, 0.006, 0.02, 0.008);
  }
  function barrel(g, material, dark, x, y, z, len, radius) {
    cyl(g, material, x, y, z, radius, radius, len, ALONG, 0, 12);
    cyl(g, dark, x, y, z - len * 0.5 - 0.012, radius * 1.25, radius * 1.05, 0.028, ALONG, 0, 12);
  }

  RA.buildWeaponMesh = function (id, kind) {
    const g = new THREE.Group();
    const dark = mat("wdark", 0x14181f, { phong: true, shininess: 14, specular: 0x22262c });
    const steel = mat("wsteel", 0xb4c0ce, { phong: true, shininess: 88, specular: 0xd5dee8 });
    const gun = mat("wgun", 0x2a303a, { phong: true, shininess: 26, specular: 0x5c6570 });
    const wood = mat("wgrip", 0x3a2418, { phong: true, shininess: 10, specular: 0x2a1a12 });
    const view = kind === "view";
    const s = view ? 1 : kind === "pickup" ? 0.62 : 0.78;
    let muzzle = new THREE.Vector3(0, 0.04, -0.4);

    if (id === "gauntlet") {
      cyl(g, gun, 0, 0, 0.08, 0.08, 0.1, 0.22, ALONG, 0, 12);
      cyl(g, steel, 0, 0, 0.02, 0.09, 0.09, 0.04, ALONG, 0, 12);
      box(g, steel, 0, 0.02, -0.1, 0.2, 0.14, 0.16);
      box(g, dark, 0, 0.02, -0.18, 0.16, 0.1, 0.06);
      box(g, mat("gntk", 0xffc14a, true), 0, 0.03, -0.22, 0.16, 0.1, 0.04);
      for (let i = -1; i <= 1; i++) {
        cyl(g, steel, i * 0.055, 0.035, -0.28, 0.018, 0.012, 0.14, ALONG, 0, 8);
        sph(g, mat("gntg", 0xffe08a, true), i * 0.055, 0.035, -0.36, 0.02);
      }
      box(g, wood, 0, -0.06, 0.06, 0.08, 0.08, 0.1);
      muzzle.set(0, 0.035, -0.38);
    } else if (id === "enforcer") {
      box(g, gun, 0, 0.02, 0.04, 0.07, 0.09, 0.16);
      box(g, steel, 0, 0.055, -0.06, 0.064, 0.05, 0.2);
      for (let i = 0; i < 5; i++) box(g, dark, 0.034, 0.06, 0.0 - i * 0.018, 0.006, 0.02, 0.008);
      barrel(g, steel, dark, 0, 0.045, -0.22, 0.16, 0.016);
      box(g, dark, 0, 0.02, 0.0, 0.05, 0.03, 0.04);
      box(g, steel, 0, -0.005, 0.02, 0.05, 0.012, 0.07);
      grip(g, wood, dark, 0, -0.08, 0.07);
      box(g, steel, 0, 0.09, 0.08, 0.012, 0.028, 0.012);
      irons(g, dark, 0.09, 0.1, -0.14);
      muzzle.set(0, 0.045, -0.32);
    } else if (id === "shock") {
      box(g, gun, 0, 0.02, 0.06, 0.08, 0.09, 0.42);
      box(g, steel, 0, 0.015, 0.22, 0.07, 0.08, 0.16);
      box(g, dark, 0, 0.08, 0.02, 0.09, 0.035, 0.22);
      cyl(g, steel, 0, 0.11, 0.02, 0.028, 0.028, 0.12, ALONG, 0, 10);
      cyl(g, dark, 0, 0.11, -0.02, 0.04, 0.04, 0.05, ALONG, 0, 10);
      grip(g, wood, dark, 0, -0.08, 0.14);
      box(g, gun, 0, -0.02, -0.02, 0.05, 0.1, 0.04);
      const glow = mat("shkg", 0x9b7cff, true);
      cyl(g, steel, -0.055, 0.055, -0.22, 0.012, 0.012, 0.28, ALONG, 0, 8);
      cyl(g, steel, 0.055, 0.055, -0.22, 0.012, 0.012, 0.28, ALONG, 0, 8);
      cyl(g, glow, -0.055, 0.055, -0.22, 0.006, 0.006, 0.26, ALONG, 0, 6);
      cyl(g, glow, 0.055, 0.055, -0.22, 0.006, 0.006, 0.26, ALONG, 0, 6);
      box(g, dark, 0, 0.04, -0.36, 0.14, 0.04, 0.04);
      sph(g, mat("shkc", 0xccbbff, true), 0, 0.07, -0.05, 0.035);
      muzzle.set(0, 0.055, -0.4);
    } else if (id === "shard") {
      box(g, gun, 0, 0.03, 0.08, 0.1, 0.1, 0.28);
      box(g, wood, 0, 0.02, 0.26, 0.07, 0.08, 0.22);
      box(g, dark, 0, -0.02, 0.28, 0.06, 0.04, 0.08);
      barrel(g, steel, dark, 0, 0.045, -0.2, 0.32, 0.028);
      cyl(g, dark, 0, -0.01, -0.08, 0.02, 0.02, 0.34, ALONG, 0, 8);
      box(g, wood, 0, -0.01, -0.02, 0.07, 0.04, 0.12);
      grip(g, wood, dark, 0, -0.09, 0.1);
      irons(g, dark, 0.1, 0.16, -0.32);
      muzzle.set(0, 0.045, -0.38);
    } else if (id === "rocket") {
      box(g, gun, 0, 0.02, 0.1, 0.14, 0.12, 0.22);
      box(g, steel, 0, 0.02, 0.22, 0.16, 0.16, 0.04);
      grip(g, wood, dark, 0, -0.09, 0.12);
      box(g, dark, 0, 0.1, 0.08, 0.04, 0.04, 0.1);
      [[-0.05, 0.07], [0.05, 0.07], [-0.05, -0.02], [0.05, -0.02]].forEach(function (p) {
        cyl(g, steel, p[0], p[1], -0.14, 0.034, 0.034, 0.4, ALONG, 0, 10);
        cyl(g, dark, p[0], p[1], -0.35, 0.04, 0.032, 0.04, ALONG, 0, 10);
        cyl(g, mat("rktip", 0xff6a3a, true), p[0], p[1], -0.32, 0.012, 0.012, 0.02, ALONG, 0, 6);
      });
      muzzle.set(0, 0.025, -0.38);
    } else if (id === "stinger") {
      box(g, gun, 0, 0.0, 0.14, 0.12, 0.11, 0.22);
      box(g, dark, 0.11, -0.02, 0.12, 0.1, 0.12, 0.16);
      box(g, steel, 0.11, 0.05, 0.12, 0.09, 0.03, 0.14);
      grip(g, wood, dark, 0, -0.1, 0.16);
      box(g, steel, -0.02, -0.02, 0.22, 0.05, 0.04, 0.08);
      const spin = new THREE.Group();
      spin.position.set(0, 0.02, -0.16);
      spin.name = "spin";
      const shroud = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.28, 12, 1, true), steel);
      shroud.rotation.x = ALONG;
      spin.add(shroud);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const b = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.42, 8), dark);
        b.rotation.x = ALONG;
        b.position.set(Math.cos(a) * 0.046, Math.sin(a) * 0.046, -0.04);
        spin.add(b);
      }
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.08, 0.04, 12), gun);
      crown.rotation.x = ALONG;
      crown.position.z = -0.2;
      spin.add(crown);
      g.add(spin);
      muzzle.set(0, 0.02, -0.42);
    } else if (id === "sludge") {
      box(g, gun, 0, 0.0, 0.1, 0.1, 0.09, 0.22);
      cyl(g, steel, 0.1, 0.04, 0.08, 0.07, 0.07, 0.16, 0, ALONG, 10);
      cyl(g, mat("sldr", 0x1a6628, true), 0.1, 0.04, 0.08, 0.055, 0.055, 0.17, 0, ALONG, 10);
      cyl(g, dark, 0.06, 0.06, 0.02, 0.012, 0.012, 0.1, 0, ALONG, 6);
      barrel(g, steel, dark, 0, 0.015, -0.16, 0.26, 0.028);
      sph(g, mat("sldg", 0x66ff88, true), 0, 0.015, -0.32, 0.035);
      box(g, mat("sldt", 0x2d8a44, true), 0, 0.08, 0.08, 0.08, 0.04, 0.1);
      grip(g, wood, dark, 0, -0.09, 0.12);
      muzzle.set(0, 0.015, -0.34);
    } else if (id === "rail") {
      box(g, gun, 0, 0.02, 0.1, 0.07, 0.08, 0.28);
      box(g, wood, 0, 0.03, 0.28, 0.06, 0.07, 0.18);
      box(g, dark, 0, 0.0, 0.34, 0.07, 0.04, 0.06);
      barrel(g, steel, dark, 0, 0.035, -0.24, 0.55, 0.014);
      const coil = mat("railc", 0x39ff9a, true);
      for (let i = 0; i < 6; i++) {
        cyl(g, coil, 0, 0.035, -0.02 - i * 0.08, 0.036, 0.036, 0.012, ALONG, 0, 10);
      }
      cyl(g, steel, 0, 0.09, 0.04, 0.022, 0.028, 0.14, ALONG, 0, 10);
      cyl(g, dark, 0, 0.09, -0.02, 0.034, 0.034, 0.06, ALONG, 0, 10);
      cyl(g, mat("railg", 0x123322, true), 0, 0.09, -0.02, 0.02, 0.02, 0.04, ALONG, 0, 8);
      grip(g, wood, dark, 0, -0.08, 0.12);
      box(g, steel, -0.04, -0.02, -0.05, 0.012, 0.08, 0.012);
      box(g, steel, 0.04, -0.02, -0.05, 0.012, 0.08, 0.012);
      muzzle.set(0, 0.035, -0.54);
    } else if (id === "nova") {
      box(g, gun, 0, 0.04, 0.12, 0.16, 0.12, 0.26);
      box(g, dark, 0, 0.04, 0.26, 0.18, 0.14, 0.08);
      cyl(g, steel, 0, 0.05, -0.12, 0.08, 0.07, 0.32, ALONG, 0, 12);
      cyl(g, dark, 0, 0.05, -0.3, 0.09, 0.075, 0.06, ALONG, 0, 12);
      sph(g, mat("nva", 0xffe08a, true), 0, 0.05, -0.28, 0.045);
      box(g, steel, -0.1, 0.05, 0.0, 0.03, 0.1, 0.18);
      box(g, steel, 0.1, 0.05, 0.0, 0.03, 0.1, 0.18);
      box(g, dark, 0, 0.14, 0.06, 0.08, 0.04, 0.14);
      grip(g, wood, dark, 0, -0.08, 0.14);
      muzzle.set(0, 0.05, -0.36);
    }

    g.scale.setScalar(s);
    g.userData.weaponId = id;
    g.userData.muzzle = muzzle;
    return g;
  };

  RA.buildProjectileMesh = function (kind) {
    const g = new THREE.Group();
    if (kind === "rocket") {
      cyl(g, mat("rktd", 0x333840, { phong: true, shininess: 40, specular: 0x888888 }), 0, 0, 0, 0.045, 0.05, 0.26, Math.PI / 2, 0, 10);
      const nose = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.12, 10), mat("rktn", 0xff6622, true));
      nose.rotation.x = -Math.PI / 2;
      nose.position.z = -0.19;
      g.add(nose);
      cyl(g, mat("rktf", 0xffaa55, true), 0, 0, 0.16, 0.02, 0.055, 0.1, Math.PI / 2, 0, 8);
      for (let i = 0; i < 4; i++) {
        const fin = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.08), mat("rktfin", 0x8a9098, { phong: true, shininess: 30 }));
        fin.position.set(0, 0, 0.08);
        fin.rotation.z = (i / 4) * Math.PI * 2;
        g.add(fin);
      }
    } else if (kind === "shockOrb") {
      sph(g, mat("orbo", 0xaa88ff, true), 0, 0, 0, 0.12);
      sph(g, mat("orbi", 0xffffff, true), 0, 0, 0, 0.05);
    } else if (kind === "sludge") {
      sph(g, mat("sldb", 0x44ff66, true), 0, 0, 0, 0.1, 1.2, 0.8, 1.1);
    } else if (kind === "nova") {
      sph(g, mat("nvac", 0xffe08a, true), 0, 0, 0, 0.16);
      cyl(g, mat("nvar", 0xffcc66, true), 0, 0, 0, 0.22, 0.22, 0.04, Math.PI / 2, 0, 10);
    } else if (kind === "grenade") {
      sph(g, mat("grn", 0xf0a020, true), 0, 0, 0, 0.08);
      cyl(g, mat("grnd", 0x333333), 0, 0.08, 0, 0.03, 0.03, 0.06, 0, 0, 6);
    } else {
      sph(g, mat("pdef", 0xffaa33, true), 0, 0, 0, 0.08);
    }
    return g;
  };
})(window.RA);
