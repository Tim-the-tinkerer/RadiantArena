window.RA = window.RA || {};

(function (RA) {
  const KEY = "ra.forge.v1";
  const TOOLS = [
    ["look", "1", "LOOK"],
    ["select", "2", "SELECT"],
    ["floor", "3", "FLOOR"],
    ["wall", "4", "WALL"],
    ["door", "O", "DOOR"],
    ["block", "5", "BLOCK"],
    ["stair", "6", "STAIRS"],
    ["spawn", "7", "SPAWN"],
    ["item", "8", "ITEM"],
    ["pad", "9", "PAD"],
    ["light", "0", "LIGHT"],
    ["lava", "L", "LAVA"],
    ["flag", "G", "FLAG"],
    ["machine", "M", "MACHINE"],
    ["erase", "X", "ERASE"],
  ];
  const HINT = {
    look: "Drag to look around. Scroll zooms. WASD slides the view. TOP puts north up.",
    select: "Click a piece, or a spawn named in the route list. Drag it, or move it one square with N, E, S, and W.",
    floor: "Drag a floor from a corner. A short drag grows through the cursor. The top is this level.",
    wall: "Drag along the grid. The first click stays a corner, and a face sits on the line under the cursor.",
    door: "Click a wall. A walk opens there, with a header above it.",
    block: "Drag a block from a corner. A short drag grows through the cursor. BLOCK sets how tall it is.",
    stair: "Click the start. The gold cross is the grid point. Stairs climb toward AIM, by the rise, onto the next floor.",
    spawn: "Click the gold post. It lands on that square, clear of walls, and faces AIM.",
    item: "Click to plant the highlighted item. The key under the list says what each one does.",
    pad: "Click to plant a gold jump pad on the cross. Leave a walk around it.",
    light: "Click the cross. The lamp hangs on that square, under the ceiling when there is one.",
    lava: "Drag a pool from a corner. A short drag grows through the cursor. Leave a hole in the floor, or the pool sits inside it.",
    flag: "Click the cross for the blue flag, then the red flag. Put both on a floor.",
    machine: "Click the cross. AIM is the run, the knock, and the blow. The hoist deck stays square to the grid.",
    erase: "Click a piece or its name to remove it. A roof gives way to the piece under the cursor.",
  };
  const MAT_COLOR = {
    concrete: "#c8c2b8",
    steel: "#7d8ea0",
    darkSteel: "#2c3644",
    rust: "#a85a32",
    hazard: "#e2c04a",
    grate: "#4a5966",
    stone: "#a49884",
    tealMetal: "#3d8a96",
    trim: "#1c2430",
    black: "#0b0d12",
    wood: "#8a5a32",
    peat: "#5a4630",
    bog: "#1c4a42",
    leaf: "#2f7a42",
    reed: "#4e7a45",
    glass: "#6aa8c8",
    cyan: "#5ce8ff",
    orange: "#ff7a30",
    gold: "#ffe08a",
  };
  const PROP_COLOR = {
    crate: "#8a5a32",
    belt: "#c47a3a",
    gantry: "#7d8ea0",
    hoist: "#4a5966",
    core: "#ff7a30",
    field: "#5ce8ff",
    tree: "#2f7a42",
    reed: "#4e7a45",
    lily: "#3d8a4a",
    tuft: "#6a9a52",
    hummock: "#5a4630",
    boards: "#8a5a32",
  };
  const ITEM_LABEL = {
    health: "HEALTH", vial: "VIAL", mega: "MEGA", armor: "ARMOR", ammo: "AMMO",
    shock: "SHOCK", shard: "SHARD", rocket: "ROCKET", stinger: "STINGER",
    sludge: "SLUDGE", rail: "RAIL", nova: "NOVA",
  };
  const AIM_DIR = { n: "-z", s: "+z", e: "+x", w: "-x" };
  // Same yaw as lookDir: 0 faces -Z. East is -PI/2, south is PI, west is PI/2.
  const AIM_YAW = { n: 0, e: -Math.PI / 2, s: Math.PI, w: Math.PI / 2 };
  const GHOST_COLOR = { floor: 0x8fd0ff, wall: 0xffb070, block: 0xd5dbe4, lava: 0xff5510 };

  let host = null;
  let open = false;
  let choosing = false;
  let choiceDone = null;
  let lib = [];
  let doc = null;
  let tool = "look";
  let matName = "concrete";
  let itemType = "health";
  let propType = "crate";
  let aim = "n";
  let launch = "up";
  let levelY = 0;
  let wallH = 4;
  let blockH = 2;
  let rise = 4;
  let flagSlot = 0;
  let selected = null;
  let undo = [];
  let redo = [];
  let pathCount = 0;
  let armDelete = false;

  let shell, hintEl, countEl, nameInput, noteInput, libEl, delBtn, pathsBox, auditEl, playBtn;
  let lastAudit = { ok: true, issues: [], off: [] };
  let toolButtons = [];
  let matButtons = [];
  let itemButtons = [];
  let machineButtons = [];
  let aimButtons = [];
  let launchButtons = [];
  let themeButtons = [];
  let fallButtons = [];
  let stepRead = {};

  let grid, ghost, selectLines, northPost, cursorMark, spawnMark;
  let cutMode = "up";
  let cutBtn = null;
  let topBtn = null;
  let northEl = null;
  let topView = true;
  let gridMajor = null;
  let ghostEdges = null;
  let selectEl = null;
  let shownPreview = null;
  let hoverPoint = null;
  let hoverDoor = null;
  const itemPreviews = {};
  const cutCam = new THREE.Vector3();
  let viewWorld = null;
  let raycaster, pointer, plane, hitV;
  let orbit = { yaw: 0.7, pitch: 0.95, dist: 28, tx: 0, ty: 0, tz: 0 };
  let held = {};
  let gesture = null;

  function byId(id) { return document.getElementById(id); }

  function el(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  }

  function newId() {
    return "forge-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  }

  function cleanTitle(s) {
    const t = String(s || "").toUpperCase().replace(/[^A-Z0-9 \-]/g, "").replace(/\s+/g, " ").trim().slice(0, 24);
    return t || "CUSTOM";
  }

  function labelOf(title) {
    let t = cleanTitle(title).replace(/^DM-/, "").replace(/^CTF-/, "");
    if (t.length > 10) t = t.slice(0, 9) + "…";
    return t || "CUSTOM";
  }

  function clamp(n, lo, hi) { return Math.max(lo, Math.min(hi, n)); }

  function snap(v) { return clamp(Math.round(v), -48, 48); }

  function typing(ev) {
    const t = ev.target;
    if (!t || !t.tagName) return false;
    const tag = t.tagName;
    return tag === "INPUT" || tag === "TEXTAREA";
  }

  function template() {
    return RA.normalizeForgeMap({
      id: newId(),
      title: "DM-YARD",
      blurb: "A square yard with a gold pad in the middle. Built in the forge.",
      theme: "foundry",
      killY: -16,
      autoPaths: true,
      boxes: [
        { mat: "concrete", x0: -18, y0: -0.4, z0: -18, x1: 18, y1: 0, z1: 18 },
        { mat: "darkSteel", x0: -18, y0: -0.02, z0: -18, x1: 18, y1: 5, z1: -17 },
        { mat: "darkSteel", x0: -18, y0: -0.02, z0: 17, x1: 18, y1: 5, z1: 18 },
        { mat: "darkSteel", x0: -18, y0: -0.02, z0: -16.98, x1: -17, y1: 5, z1: 16.98 },
        { mat: "darkSteel", x0: 17, y0: -0.02, z0: -16.98, x1: 18, y1: 5, z1: 16.98 },
        { mat: "steel", x0: -9, y0: -0.02, z0: -1, x1: -7, y1: 3, z1: 1 },
        { mat: "steel", x0: 7, y0: -0.02, z0: -1, x1: 9, y1: 3, z1: 1 },
      ],
      spawns: [
        { x: -12, y: 0, z: -10, yaw: Math.atan2(-12, -10) },
        { x: 12, y: 0, z: -10, yaw: Math.atan2(12, -10) },
        { x: -12, y: 0, z: 10, yaw: Math.atan2(-12, 10) },
        { x: 12, y: 0, z: 10, yaw: Math.atan2(12, 10) },
      ],
      pickups: [
        { type: "health", x: 0, y: 0.45, z: -8 },
        { type: "armor", x: 8, y: 0.45, z: 8 },
        { type: "rocket", x: -8, y: 0.45, z: 8 },
        { type: "rail", x: 8, y: 0.45, z: -8 },
        { type: "mega", x: -8, y: 0.45, z: -8 },
      ],
      pads: [{ x: 0, y: 0.02, z: 0, launch: "up" }],
      lights: [
        { x: -8, y: 4.4, z: -8 },
        { x: 8, y: 4.4, z: -8 },
        { x: -8, y: 4.4, z: 8 },
        { x: 8, y: 4.4, z: 8 },
      ],
      flags: [[-12, 0, 0], [12, 0, 0]],
    });
  }

  function loadLib() {
    try {
      const raw = JSON.parse(localStorage.getItem(KEY) || "null");
      if (!raw || !raw.maps) return [];
      return raw.maps.map(RA.normalizeForgeMap).filter(Boolean);
    } catch (err) {
      return [];
    }
  }

  function persist(which) {
    try {
      localStorage.setItem(KEY, JSON.stringify({ maps: lib }));
    } catch (err) {
      setStatus("This Mac could not store the map. Use SAVE A COPY.");
    }
    // Only the map that just changed is written. A dropped file stays as the
    // player left it until that map itself is edited.
    const list = which === false ? [] : Array.isArray(which) ? which : (which && which.file ? [which] : []);
    const files = [];
    list.forEach(function (m) {
      if (!m || !m.file || !m.folder) return;
      files.push({ name: m.file, folder: m.folder, json: JSON.stringify(m, null, 2) });
    });
    if (files.length) nativePost({ type: "writeMaps", files: files });
    lib.forEach(RA.registerCustom);
    if (host) host.refreshMaps();
    renderLib();
  }

  function setStatus(text) {
    if (hintEl) hintEl.textContent = text;
  }

  function updateCounts() {
    if (!countEl || !doc) return;
    const pieces = doc.boxes.length + doc.stairs.length + doc.lava.length + (doc.props ? doc.props.length : 0);
    countEl.textContent = pieces + " PIECES · " + doc.spawns.length + " SPAWNS · " + pathCount + " PATHS";
  }

  function showAudit(report) {
    lastAudit = report || lastAudit;
    if (playBtn) playBtn.classList.toggle("bad", !lastAudit.ok);
    if (!auditEl) return;
    auditEl.classList.toggle("ok", !!lastAudit.ok);
    auditEl.textContent = "";
    const lines = lastAudit.ok ? ["Spawns, flags, and items share one route."] : (lastAudit.issues || []);
    for (let i = 0; i < lines.length; i++) {
      const row = el("div", "", lines[i]);
      const named = /Spawn (\d+)/.exec(lines[i]);
      if (named) {
        const index = parseInt(named[1], 10) - 1;
        row.className = "forge-audit-hit";
        row.title = "Show spawn " + named[1];
        row.addEventListener("click", function () { focusSpawn(index); });
      }
      auditEl.appendChild(row);
    }
  }

  function focusSpawn(index) {
    const spawn = doc && doc.spawns && doc.spawns[index];
    if (!spawn) return;
    setTool("select");
    selected = { kind: "spawn", index: index };
    aim = nearestAim(spawn.yaw || 0);
    markChoice(aimButtons, "aim", aim);
    topView = true;
    syncTop();
    orbit.tx = spawn.x;
    orbit.ty = spawn.y;
    orbit.tz = spawn.z;
    orbit.dist = 14;
    updateSelectBox();
    applyOrbit();
    setStatus("Spawn " + (index + 1) + " is at " + numText(spawn.x) + ", " + numText(spawn.y) + ", " + numText(spawn.z) + ". N, E, S, or W moves it one square.");
  }

  function paintRoutes(world, report) {
    const dots = world && world.guideDots;
    const off = report && report.off;
    if (!dots || !off) return;
    const good = paintRoutes.good || (paintRoutes.good = new THREE.MeshBasicMaterial({ color: 0x8fd8ff }));
    const bad = paintRoutes.bad || (paintRoutes.bad = new THREE.MeshBasicMaterial({ color: 0xff6a3d }));
    for (let i = 0; i < dots.length; i++) dots[i].material = off[i] ? bad : good;
  }

  function listFor(kind) {
    if (!doc) return null;
    if (kind === "box") return doc.boxes;
    if (kind === "door") {
      if (!doc.doors) doc.doors = [];
      return doc.doors;
    }
    if (kind === "stair") return doc.stairs;
    if (kind === "spawn") return doc.spawns;
    if (kind === "pickup") return doc.pickups;
    if (kind === "pad") return doc.pads;
    if (kind === "light") return doc.lights;
    if (kind === "lava") return doc.lava;
    if (kind === "flag") return doc.flags;
    if (kind === "prop") {
      if (!doc.props) doc.props = [];
      return doc.props;
    }
    return null;
  }

  function propInfo(kind) {
    const list = RA.FORGE_PROPS || [];
    for (let i = 0; i < list.length; i++) if (list[i].id === kind) return list[i];
    return { label: String(kind || "MACHINE").toUpperCase(), note: "" };
  }

  function itemInfo(name) {
    const info = RA.FORGE_ITEM_INFO && RA.FORGE_ITEM_INFO[name];
    return info || { label: ITEM_LABEL[name] || String(name || "").toUpperCase(), note: "" };
  }

  function itemColor(name) {
    const glow = RA.pickupDef && RA.pickupDef[name] && RA.pickupDef[name].glow;
    if (glow == null) return "#9fd7ff";
    return "#" + (glow >>> 0).toString(16).padStart(6, "0").slice(-6);
  }

  function keyRow(color, name, note) {
    const row = el("div", "forge-key");
    const chip = el("span", "forge-chip");
    chip.style.background = color;
    row.appendChild(chip);
    row.appendChild(el("b", "", name));
    row.appendChild(el("span", "", note));
    return row;
  }

  function pieceNote(hit, obj) {
    if (!hit || !obj) return HINT.select;
    if (hit.kind === "pickup") {
      const info = itemInfo(obj.type);
      return info.label + ". " + info.note;
    }
    if (hit.kind === "spawn") return "Spawn. The pale nose is the way a fighter faces.";
    if (hit.kind === "pad") return "Jump pad. PAD LAUNCH sets the direction.";
    if (hit.kind === "light") return "Lamp. The ring is the square it hangs over.";
    if (hit.kind === "lava") return "Lava. A fighter who touches it falls to the pit.";
    if (hit.kind === "flag") return hit.index === 0 ? "Blue flag." : "Red flag.";
    if (hit.kind === "stair") return "Stairs. They climb toward AIM.";
    if (hit.kind === "door") return "Door. A walk through this wall.";
    if (hit.kind === "prop") {
      const info = propInfo(obj.kind);
      return info.label + ". " + info.note;
    }
    if (hit.kind === "box") return String(obj.mat || "solid").toUpperCase() + " piece.";
    return HINT.select;
  }

  function piece(sel) {
    if (!sel) return null;
    const list = listFor(sel.kind);
    return list ? list[sel.index] : null;
  }

  function roomFor(list, cap, what) {
    if (list.length >= cap) {
      setStatus("This map already has " + cap + " " + what + ".");
      return false;
    }
    return true;
  }

  function spanOf(map) {
    let s = 16;
    (map.boxes || []).forEach(function (b) {
      s = Math.max(s, Math.abs(b.x0), Math.abs(b.x1), Math.abs(b.z0), Math.abs(b.z1));
    });
    (map.props || []).forEach(function (p) {
      const span = RA.forgePropSpan && RA.forgePropSpan(p);
      if (span) s = Math.max(s, Math.abs(span[0]), Math.abs(span[3]), Math.abs(span[2]), Math.abs(span[5]));
      else s = Math.max(s, Math.abs(p.x), Math.abs(p.z));
    });
    return s;
  }

  function frameMap() {
    const s = doc ? spanOf(doc) : 18;
    orbit.tx = 0;
    orbit.ty = levelY;
    orbit.tz = 0;
    orbit.dist = clamp(s * 1.2, 22, 80);
    orbit.yaw = 0.7;
    orbit.pitch = 0.95;
  }

  function applyOrbit() {
    if (!host) return;
    const camera = host.camera();
    if (topView) {
      // North is -Z. camera.up (0, 0, -1) makes that direction screen up.
      // Screen right is then world +X. A straight-down lookAt with up +Y is unstable.
      camera.up.set(0, 0, -1);
      camera.position.set(orbit.tx, orbit.ty + orbit.dist, orbit.tz);
      camera.lookAt(orbit.tx, orbit.ty, orbit.tz);
    } else {
      camera.up.set(0, 1, 0);
      const cp = Math.cos(orbit.pitch);
      const sp = Math.sin(orbit.pitch);
      camera.position.set(
        orbit.tx + Math.sin(orbit.yaw) * cp * orbit.dist,
        orbit.ty + sp * orbit.dist,
        orbit.tz + Math.cos(orbit.yaw) * cp * orbit.dist
      );
      camera.lookAt(orbit.tx, orbit.ty, orbit.tz);
    }
    poseGrids();
    applyCutaway();
  }

  function syncTop() {
    if (topBtn) topBtn.classList.toggle("on", topView);
    if (northEl) northEl.classList.toggle("on", topView);
  }

  function toggleTop() {
    topView = !topView;
    syncTop();
    applyOrbit();
    setStatus(topView ? "North is up. The fine grid is one square." : "The orbit view is back.");
  }

  function cycleCutaway() {
    cutMode = cutMode === "up" ? "cut" : cutMode === "cut" ? "down" : "up";
    if (cutBtn) {
      cutBtn.textContent = cutMode === "up" ? "WALLS UP" : cutMode === "cut" ? "CUTAWAY" : "WALLS DOWN";
    }
    applyCutaway();
    if (cutMode === "up") setStatus("Walls and ceilings are up.");
    else if (cutMode === "cut") setStatus("The roof is hidden. The walls stay put. WALLS UP brings the roof back.");
    else setStatus("Walls and roofs are down. WALLS UP puts them back.");
  }

  function applyCutaway() {
    if (!viewWorld || !viewWorld.group || !doc || !host) return;
    host.camera().getWorldPosition(cutCam);
    const cam = { x: cutCam.x, y: cutCam.y, z: cutCam.z };
    const target = { x: orbit.tx, y: orbit.ty, z: orbit.tz };
    const boxes = doc.boxes || [];
    const hidden = [];
    for (let i = 0; i < boxes.length; i++) {
      hidden[i] = !!RA.forgeCutHidden(boxes[i], boxes, cutMode, levelY, cam, target);
    }
    const doors = doc.doors || [];
    const hideDoor = [];
    for (let i = 0; i < doors.length; i++) {
      let on = false;
      let shown = false;
      for (let b = 0; b < boxes.length; b++) {
        if (!RA.forgeDoorPierces(doors[i], boxes[b])) continue;
        on = true;
        if (!hidden[b]) shown = true;
      }
      hideDoor[i] = on && !shown;
    }
    const kids = viewWorld.group.children;
    for (let i = 0; i < kids.length; i++) {
      const tag = kids[i].userData && kids[i].userData.forge;
      if (!tag) continue;
      if (tag.kind === "box") kids[i].visible = !hidden[tag.index];
      else if (tag.kind === "door") kids[i].visible = !hideDoor[tag.index];
    }
  }

  function showHelpers(on) {
    if (grid) grid.visible = on;
    if (gridMajor) gridMajor.visible = on;
    if (northPost) northPost.visible = on;
    if (!on) {
      hideGhost();
      hideItemPreview();
      if (selectLines) selectLines.visible = false;
      if (cursorMark) cursorMark.visible = false;
      if (spawnMark) spawnMark.visible = false;
      const camera = host && host.camera();
      if (camera) camera.up.set(0, 1, 0);
    }
  }

  function stairBounds(s) {
    const width = s.width || 2.2;
    const steps = Math.max(2, Math.round((s.y1 - s.y0) / 0.28));
    const len = steps * 0.62;
    if (s.dir === "+z") return [s.x, s.y0, s.z, s.x + width, s.y1, s.z + len];
    if (s.dir === "-z") return [s.x, s.y0, s.z - len, s.x + width, s.y1, s.z];
    if (s.dir === "+x") return [s.x, s.y0, s.z, s.x + len, s.y1, s.z + width];
    return [s.x - len, s.y0, s.z, s.x, s.y1, s.z + width];
  }

  function boundsOf(kind, obj) {
    if (kind === "box") return [obj.x0, obj.y0, obj.z0, obj.x1, obj.y1, obj.z1];
    if (kind === "door") return [obj.x0, obj.y, obj.z0, obj.x1, obj.y + obj.h, obj.z1];
    if (kind === "lava") return [obj.x0, obj.y - 0.4, obj.z0, obj.x1, obj.y + 0.45, obj.z1];
    if (kind === "stair") return stairBounds(obj);
    if (kind === "prop" && RA.forgePropSpan) {
      const span = RA.forgePropSpan(obj);
      if (span) return span;
    }
    if (kind === "flag") return [obj[0] - 0.25, obj[1], obj[2] - 0.25, obj[0] + 0.25, obj[1] + 1.45, obj[2] + 0.25];
    const y = obj.y || 0;
    return [obj.x - 0.45, y, obj.z - 0.45, obj.x + 0.45, y + 0.9, obj.z + 0.45];
  }

  function updateSelectBox() {
    if (!selectLines) return;
    const obj = piece(selected);
    if (!obj) {
      selectLines.visible = false;
      updatePanel();
      return;
    }
    const b = boundsOf(selected.kind, obj);
    const sx = Math.max(0.08, b[3] - b[0]);
    const sy = Math.max(0.08, b[4] - b[1]);
    const sz = Math.max(0.08, b[5] - b[2]);
    const box = new THREE.BoxGeometry(sx, sy, sz);
    const edges = new THREE.EdgesGeometry(box);
    box.dispose();
    if (selectLines.geometry) selectLines.geometry.dispose();
    selectLines.geometry = edges;
    selectLines.position.set((b[0] + b[3]) * 0.5, (b[1] + b[4]) * 0.5, (b[2] + b[5]) * 0.5);
    selectLines.visible = true;
    updatePanel();
  }

  function numText(n) {
    const v = Math.round(Number(n) * 100) / 100;
    if (Object.is(v, -0)) return "0";
    return String(v);
  }

  function boxLabel(obj) {
    const sx = Math.abs(obj.x1 - obj.x0);
    const sy = Math.abs(obj.y1 - obj.y0);
    const sz = Math.abs(obj.z1 - obj.z0);
    if (sy <= 0.55 && sx >= 1 && sz >= 1) return "FLOOR";
    const thinX = sx <= 1.05 && sz > sx + 0.25;
    const thinZ = sz <= 1.05 && sx > sz + 0.25;
    if ((thinX || thinZ) && sy > 0.55) return "WALL";
    return "BLOCK";
  }

  function boxReadout(obj) {
    const x0 = Math.min(obj.x0, obj.x1), x1 = Math.max(obj.x0, obj.x1);
    const y0 = Math.min(obj.y0, obj.y1), y1 = Math.max(obj.y0, obj.y1);
    const z0 = Math.min(obj.z0, obj.z1), z1 = Math.max(obj.z0, obj.z1);
    return boxLabel(obj) + "\n" +
      "Corners (" + numText(x0) + ", " + numText(y0) + ", " + numText(z0) + ") and (" +
      numText(x1) + ", " + numText(y1) + ", " + numText(z1) + ")\n" +
      numText(x1 - x0) + " × " + numText(y1 - y0) + " × " + numText(z1 - z0);
  }

  function spawnReadout(obj, index) {
    return "SPAWN " + (index + 1) + "\n" +
      "x " + numText(obj.x) + "\n" +
      "y " + numText(obj.y) + "\n" +
      "z " + numText(obj.z) + "\n" +
      "Facing " + nearestAim(obj.yaw || 0).toUpperCase();
  }

  function pointReadout(title, x, y, z, extra) {
    let text = title + "\nx " + numText(x) + "\ny " + numText(y) + "\nz " + numText(z);
    if (extra) text += "\n" + extra;
    return text;
  }

  function describePiece(kind, obj, index) {
    if (!obj) return "";
    if (kind === "spawn") return spawnReadout(obj, index);
    if (kind === "box") return boxReadout(obj);
    if (kind === "pickup") {
      const info = itemInfo(obj.type);
      return pointReadout(info.label, obj.x, obj.y, obj.z);
    }
    if (kind === "door") {
      const x0 = Math.min(obj.x0, obj.x1), x1 = Math.max(obj.x0, obj.x1);
      const z0 = Math.min(obj.z0, obj.z1), z1 = Math.max(obj.z0, obj.z1);
      return "DOOR\n" +
        "Corners (" + numText(x0) + ", " + numText(obj.y) + ", " + numText(z0) + ") and (" +
        numText(x1) + ", " + numText(obj.y + obj.h) + ", " + numText(z1) + ")\n" +
        numText(x1 - x0) + " × " + numText(obj.h) + " × " + numText(z1 - z0);
    }
    if (kind === "lava") return boxReadout({ x0: obj.x0, y0: obj.y - 0.4, z0: obj.z0, x1: obj.x1, y1: obj.y + 0.45, z1: obj.z1 }).replace("BLOCK", "LAVA").replace("FLOOR", "LAVA").replace("WALL", "LAVA");
    if (kind === "stair") return "STAIRS\n" + boxReadout({ x0: boundsOf("stair", obj)[0], y0: boundsOf("stair", obj)[1], z0: boundsOf("stair", obj)[2], x1: boundsOf("stair", obj)[3], y1: boundsOf("stair", obj)[4], z1: boundsOf("stair", obj)[5] }).split("\n").slice(1).join("\n");
    if (kind === "flag") return pointReadout(index === 0 ? "BLUE FLAG" : "RED FLAG", obj[0], obj[1], obj[2]);
    if (kind === "pad") return pointReadout("PAD", obj.x, obj.y, obj.z, "Launch " + String(obj.launch || "up").toUpperCase());
    if (kind === "light") return pointReadout("LIGHT", obj.x, obj.y, obj.z);
    if (kind === "prop") {
      const info = propInfo(obj.kind);
      return pointReadout(info.label, obj.x, obj.y, obj.z, "Aim " + String(obj.aim || "n").toUpperCase());
    }
    return "";
  }

  function pointCommitText(p) {
    const x = p.x;
    const z = p.z;
    if (tool === "item") return pointReadout(itemInfo(itemType).label, x, levelY + 0.45, z);
    if (tool === "spawn") {
      const stand = spawnStand(x, z);
      return spawnReadout({ x: stand.x, y: levelY, z: stand.z, yaw: aimYaw(aim) }, doc && doc.spawns ? doc.spawns.length : 0);
    }
    if (tool === "pad") return pointReadout("PAD", x, levelY + 0.02, z, "Launch " + String(launch || "up").toUpperCase());
    if (tool === "flag") return pointReadout(flagSlot % 2 === 0 ? "BLUE FLAG" : "RED FLAG", x, levelY, z);
    if (tool === "light") return pointReadout("LIGHT", x, RA.forgeLampY(doc.boxes, x, z, levelY), z);
    if (tool === "machine") return describePiece("prop", { kind: propType, x: x, y: levelY, z: z, aim: aim }, 0);
    if (tool === "stair") {
      const dir = AIM_DIR[aim] || "-z";
      const corner = stairCorner(x, z, dir);
      const stair = { x: corner.x, z: corner.z, y0: levelY, y1: levelY + rise, dir: dir, width: 2.2 };
      return describePiece("stair", stair, 0);
    }
    return "";
  }

  function pendingText() {
    if (!gesture) {
      if (tool === "door" && hoverDoor) return describePiece("door", hoverDoor, 0);
      if (hoverPoint) return pointCommitText(hoverPoint);
      return "";
    }
    if (gesture.kind === "move") {
      if (!(gesture.dx || gesture.dz)) return "";
      if (gesture.sel.kind === "door") {
        return gesture.preview ? describePiece("door", gesture.preview, gesture.sel.index) : "";
      }
      return describePiece(gesture.sel.kind, shifted(gesture.orig, gesture.dx || 0, gesture.dz || 0), gesture.sel.index);
    }
    if (gesture.kind !== "draw" || !gesture.b) return "";
    if (tool === "floor" || tool === "wall" || tool === "block" || tool === "lava") {
      const box = draftBox(gesture.a, gesture.b);
      if (!box) return "";
      const text = boxReadout(box);
      if (tool !== "lava") return text;
      return text.replace("BLOCK", "LAVA").replace("FLOOR", "LAVA").replace("WALL", "LAVA");
    }
    return pointCommitText(gesture.b);
  }

  function updatePanel() {
    if (!selectEl) return;
    const pending = pendingText();
    if (pending) {
      const verb = gesture && gesture.kind === "move" ? "Release moves it here." : tool === "door" ? "Click places this." : "Release places this.";
      selectEl.textContent = pending + "\n" + verb;
      return;
    }
    const obj = piece(selected);
    selectEl.textContent = obj
      ? describePiece(selected.kind, obj, selected.index)
      : "Click a piece, or a spawn named in the route list.";
  }

  function showGhost(box, color) {
    const sx = Math.max(0.08, box.x1 - box.x0);
    const sy = Math.max(0.08, box.y1 - box.y0);
    const sz = Math.max(0.08, box.z1 - box.z0);
    ghost.scale.set(sx, sy, sz);
    ghost.position.set((box.x0 + box.x1) * 0.5, (box.y0 + box.y1) * 0.5, (box.z0 + box.z1) * 0.5);
    ghost.material.color.setHex(color);
    ghost.visible = true;
    if (shownPreview) shownPreview.visible = false;
    shownPreview = null;
    if (ghostEdges) {
      ghostEdges.scale.copy(ghost.scale);
      ghostEdges.position.copy(ghost.position);
      ghostEdges.visible = true;
    }
  }

  function hideGhost() {
    if (ghost) ghost.visible = false;
    if (ghostEdges) ghostEdges.visible = false;
  }

  function hideItemPreview() {
    if (shownPreview) shownPreview.visible = false;
    shownPreview = null;
  }

  function pickupPreview(type) {
    if (!itemPreviews[type]) {
      const mesh = RA.forgePickupGuide(type);
      mesh.traverse(function (node) { node.raycast = function () {}; });
      mesh.visible = false;
      host.scene().add(mesh);
      itemPreviews[type] = mesh;
    }
    return itemPreviews[type];
  }

  function showItemAt(type, x, y, z) {
    hideGhost();
    const mesh = pickupPreview(type);
    if (shownPreview && shownPreview !== mesh) shownPreview.visible = false;
    mesh.position.set(x, y, z);
    mesh.visible = true;
    shownPreview = mesh;
  }

  function showFootprint(kind, obj, color) {
    const b = boundsOf(kind, obj);
    showGhost({ x0: b[0], y0: b[1], z0: b[2], x1: b[3], y1: b[4], z1: b[5] }, color || 0xffe08a);
  }

  function dismissPreview() {
    hideGhost();
    hideItemPreview();
    if (spawnMark) spawnMark.visible = false;
  }

  // The mesh or footprint placePoint, commitDrag, or applyShift will write.
  function showCommitAt(p) {
    if (!p) return;
    const x = p.x;
    const z = p.z;
    if (tool === "item") {
      showItemAt(itemType, x, levelY + 0.45, z);
      return;
    }
    if (tool === "spawn") {
      const stand = spawnStand(x, z);
      hideGhost();
      hideItemPreview();
      poseSpawnMark(stand.x, levelY, stand.z, aimYaw(aim));
      return;
    }
    if (tool === "pad") {
      showGhost({
        x0: x - 0.7, y0: levelY + 0.02, z0: z - 0.7,
        x1: x + 0.7, y1: levelY + 0.14, z1: z + 0.7,
      }, 0xffe08a);
      return;
    }
    if (tool === "flag") {
      const slot = flagSlot % 2;
      showFootprint("flag", [x, levelY, z], slot === 0 ? 0x3a7cff : 0xff4d4d);
      return;
    }
    if (tool === "light") {
      showLightGhost(x, z);
      return;
    }
    if (tool === "stair") {
      const dir = AIM_DIR[aim] || "-z";
      const corner = stairCorner(x, z, dir);
      showFootprint("stair", {
        x: corner.x, z: corner.z, y0: levelY, y1: levelY + rise, dir: dir, width: 2.2,
      }, 0xc9b6ff);
      return;
    }
    if (tool === "machine") {
      showFootprint("prop", { kind: propType, x: x, y: levelY, z: z, aim: aim }, PROP_COLOR[propType] ? parseInt(PROP_COLOR[propType].slice(1), 16) : 0xffb070);
    }
  }

  function showMovePreview(sel, orig, dx, dz) {
    if (sel.kind === "door") {
      const slid = RA.forgeSlideDoor(orig, dx, dz, doc.boxes);
      if (!slid) {
        hideGhost();
        return null;
      }
      showFootprint("door", slid, 0x9be7ff);
      return slid;
    }
    const next = shifted(orig, dx, dz);
    if (sel.kind === "pickup") {
      showItemAt(next.type, next.x, next.y, next.z);
      return next;
    }
    if (sel.kind === "spawn") {
      hideGhost();
      hideItemPreview();
      poseSpawnMark(next.x, next.y, next.z, next.yaw || 0);
      return next;
    }
    if (sel.kind === "pad") {
      showGhost({
        x0: next.x - 0.7, y0: next.y, z0: next.z - 0.7,
        x1: next.x + 0.7, y1: next.y + 0.12, z1: next.z + 0.7,
      }, 0xffe08a);
      return next;
    }
    if (sel.kind === "light") {
      showGhost({
        x0: next.x - 0.35, y0: next.y - 0.08, z0: next.z - 0.35,
        x1: next.x + 0.35, y1: next.y + 0.25, z1: next.z + 0.35,
      }, 0x5ce8ff);
      return next;
    }
    const propHex = sel.kind === "prop" && PROP_COLOR[next.kind] ? parseInt(PROP_COLOR[next.kind].slice(1), 16) : 0;
    const color = sel.kind === "lava" ? 0xff5510 : sel.kind === "flag" ? (sel.index === 0 ? 0x3a7cff : 0xff4d4d) : propHex || 0xffe08a;
    showFootprint(sel.kind, next, color);
    return next;
  }

  // First click stays an edge. A short drag grows through the cursor, never recenters.
  function dragSpan(a, b, min) {
    if (b === a) return [a, a + min];
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    if (hi - lo >= min) return [lo, hi];
    if (b > a) return [a, a + min];
    return [a - min, a];
  }

  // One grid cell. `line` is a face. The cell sits toward `toward`.
  function cellFromLine(line, toward) {
    if (toward >= line) return [line, line + 1];
    return [line - 1, line];
  }

  // Wall thickness is the cell on the cursor's grid line, toward the first click.
  function wallCross(cursorLine, anchorLine) {
    return cellFromLine(cursorLine, anchorLine === cursorLine ? cursorLine + 1 : anchorLine);
  }

  function floorBox(a, b) {
    const x = dragSpan(a.x, b.x, 4);
    const z = dragSpan(a.z, b.z, 4);
    return { mat: matName, x0: x[0], x1: x[1], z0: z[0], z1: z[1], y0: levelY - 0.4, y1: levelY };
  }

  function wallBox(a, b) {
    const alongX = Math.abs(b.x - a.x) >= Math.abs(b.z - a.z);
    const box = { mat: matName, y0: levelY - 0.02, y1: levelY + wallH };
    if (alongX) {
      const span = dragSpan(a.x, b.x, 4);
      const cross = wallCross(b.z, a.z);
      box.x0 = span[0];
      box.x1 = span[1];
      box.z0 = cross[0];
      box.z1 = cross[1];
    } else {
      const span = dragSpan(a.z, b.z, 4);
      const cross = wallCross(b.x, a.x);
      box.z0 = span[0];
      box.z1 = span[1];
      box.x0 = cross[0];
      box.x1 = cross[1];
    }
    return box;
  }

  function blockBox(a, b) {
    const x = dragSpan(a.x, b.x, 2);
    const z = dragSpan(a.z, b.z, 2);
    return { mat: matName, x0: x[0], x1: x[1], z0: z[0], z1: z[1], y0: levelY - 0.02, y1: levelY + blockH };
  }

  function lavaBox(a, b) {
    const x = dragSpan(a.x, b.x, 3);
    const z = dragSpan(a.z, b.z, 3);
    return { x0: x[0], x1: x[1], z0: z[0], z1: z[1], y: levelY, y0: levelY - 0.4, y1: levelY + 0.45 };
  }

  function draftBox(a, b) {
    if (tool === "floor") return floorBox(a, b);
    if (tool === "wall") return wallBox(a, b);
    if (tool === "block") return blockBox(a, b);
    if (tool === "lava") return lavaBox(a, b);
    return null;
  }

  function rebuild() {
    if (!doc || !host) return;
    const flagsBefore = JSON.stringify(doc.flags || []);
    let world;
    try {
      world = RA.buildCustom(doc, host.mats(), { guide: true });
    } catch (err) {
      setStatus((err && err.message) || "This map could not be built.");
      showAudit({ ok: false, issues: [(err && err.message) || "This map could not be built."], off: [] });
      return;
    }
    let report;
    try {
      report = RA.auditForge(world);
    } catch (err2) {
      report = { ok: false, issues: ["The routes could not be checked."], off: [] };
    }
    paintRoutes(world, report);
    showAudit(report);
    viewWorld = world;
    host.replace(world);
    pathCount = world.waypoints.length;
    poseGrids();
    hideGhost();
    hideItemPreview();
    updateSelectBox();
    updateCounts();
    applyCutaway();
    if (JSON.stringify(doc.flags || []) !== flagsBefore) persist(doc);
  }

  function mutate(fn) {
    undo.push(JSON.stringify(doc));
    if (undo.length > 50) undo.shift();
    redo = [];
    fn();
    persist(doc);
    rebuild();
  }

  function swapDoc(next) {
    const i = lib.findIndex(function (m) { return m.id === next.id; });
    doc = next;
    if (i >= 0) lib[i] = doc;
    else lib.push(doc);
    selected = null;
    RA.registerCustom(doc);
    persist(doc);
    fillForm();
    rebuild();
  }

  function doUndo() {
    if (!undo.length || !doc) return;
    redo.push(JSON.stringify(doc));
    const prev = RA.normalizeForgeMap(JSON.parse(undo.pop()));
    if (!prev) return;
    prev.id = doc.id;
    swapDoc(prev);
  }

  function doRedo() {
    if (!redo.length || !doc) return;
    undo.push(JSON.stringify(doc));
    const next = RA.normalizeForgeMap(JSON.parse(redo.pop()));
    if (!next) return;
    next.id = doc.id;
    swapDoc(next);
  }

  function setTool(name) {
    if (name !== tool) {
      hoverPoint = null;
      hoverDoor = null;
      dismissPreview();
    }
    tool = name;
    toolButtons.forEach(function (b) { b.classList.toggle("on", b.dataset.tool === name); });
    if (name !== "spawn" && spawnMark) spawnMark.visible = false;
    if (name === "look" || name === "door") hideCursor();
    if (name === "look") {
      setStatus(topView
        ? "North is up. Drag slides the map. TOP brings the orbit back. Scroll zooms."
        : "Drag to look around. Scroll zooms. WASD slides the view. TOP puts north up.");
    } else setStatus(HINT[name] || HINT.look);
    updatePanel();
  }

  function markChoice(list, key, value) {
    list.forEach(function (b) { b.classList.toggle("on", b.dataset[key] === value); });
  }

  function refreshSteps() {
    if (stepRead.level) stepRead.level.textContent = String(levelY);
    if (stepRead.wall) stepRead.wall.textContent = String(wallH);
    if (stepRead.block) stepRead.block.textContent = String(blockH);
    if (stepRead.rise) stepRead.rise.textContent = String(rise);
  }

  function setLevel(n) {
    levelY = clamp(n, -8, 24);
    orbit.ty = levelY;
    refreshSteps();
    if (cursorMark && cursorMark.visible) cursorMark.position.y = levelY + 0.08;
    if (spawnMark && spawnMark.visible) spawnMark.position.y = levelY;
    applyOrbit();
    setStatus("Working level " + levelY + ". New floors top out here.");
  }

  function fillForm() {
    if (!doc) return;
    if (document.activeElement !== nameInput) nameInput.value = doc.title;
    if (document.activeElement !== noteInput) noteInput.value = doc.blurb;
    markChoice(themeButtons, "theme", doc.theme);
    markChoice(fallButtons, "fall", String(doc.killY));
    pathsBox.checked = doc.autoPaths !== false;
    markChoice(matButtons, "mat", matName);
    markChoice(itemButtons, "item", itemType);
    markChoice(machineButtons, "machine", propType);
    markChoice(aimButtons, "aim", aim);
    markChoice(launchButtons, "launch", launch);
    refreshSteps();
    renderLib();
    disarmDelete();
  }

  function renderLib() {
    if (!libEl) return;
    libEl.innerHTML = "";
    lib.forEach(function (m) {
      const b = el("button", "forge-lib" + (doc && m.id === doc.id ? " on" : ""), labelOf(m.title));
      b.type = "button";
      b.title = m.title;
      b.addEventListener("click", function () { switchMap(m.id); });
      libEl.appendChild(b);
    });
  }

  function switchMap(id) {
    const next = lib.find(function (m) { return m.id === id; });
    if (!next || (doc && next.id === doc.id)) return;
    doc = next;
    selected = null;
    undo = [];
    redo = [];
    levelY = 0;
    fillForm();
    frameMap();
    rebuild();
  }

  function addMap(map) {
    lib.push(map);
    doc = map;
    selected = null;
    undo = [];
    redo = [];
    levelY = 0;
    fillForm();
    frameMap();
    persist(map);
    rebuild();
  }

  function disarmDelete() {
    armDelete = false;
    if (delBtn) delBtn.textContent = "DELETE";
  }

  function deleteMap() {
    if (!doc) return;
    if (!armDelete) {
      armDelete = true;
      delBtn.textContent = "CONFIRM DELETE";
      setStatus("Click CONFIRM DELETE to remove this map.");
      return;
    }
    disarmDelete();
    const id = doc.id;
    const file = doc.file;
    const folder = doc.folder;
    if (file) nativePost({ type: "deleteMap", file: file, folder: folder || "documents" });
    const wasLobby = host.mapId() === id;
    lib = lib.filter(function (m) { return m.id !== id; });
    delete RA.customMaps[id];
    delete RA.MAP_INFO[id];
    delete RA.FLAG_HOMES[id];
    selected = null;
    undo = [];
    redo = [];
    if (!lib.length) {
      doc = null;
      persist(false);
      if (wasLobby) host.setMap("foundry");
      closeForge();
      return;
    }
    doc = lib[0];
    if (wasLobby) host.setMap(doc.id);
    fillForm();
    frameMap();
    persist(false);
    rebuild();
  }

  function duplicate() {
    if (!doc) return;
    const copy = RA.normalizeForgeMap(JSON.parse(JSON.stringify(doc)));
    if (!copy) return;
    copy.id = newId();
    copy.title = cleanTitle(doc.title + " COPY");
    copy.file = "";
    copy.folder = "";
    copy.origin = "";
    addMap(copy);
  }

  function nativePost(payload) {
    try {
      if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.arena) {
        window.webkit.messageHandlers.arena.postMessage(payload);
        return true;
      }
    } catch (err) { /* browser */ }
    return false;
  }

  function saveToFolder() {
    if (!doc) return;
    if (!doc.boxes.length) {
      setStatus("Paint a floor before you save.");
      return;
    }
    const first = !doc.file || doc.folder !== "documents";
    if (first) {
      doc.file = uniqueFile(fileFromTitle(doc.title), doc);
      doc.folder = "documents";
      if (!doc.origin) doc.origin = doc.id;
      const nextId = takeFileId(doc.file, doc.folder);
      if (nextId && nextId !== doc.id) {
        delete RA.customMaps[doc.id];
        delete RA.MAP_INFO[doc.id];
        delete RA.FLAG_HOMES[doc.id];
        doc.id = nextId;
      }
    }
    persist(doc);
    setStatus("Saved " + doc.title + " in Documents.");
  }

  function exportMap() {
    if (!doc) return;
    const json = JSON.stringify(doc, null, 2);
    const name = cleanTitle(doc.title).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "map";
    if (nativePost({ type: "saveMap", name: name, json: json })) {
      setStatus("Choose where to keep the copy.");
      return;
    }
    const blob = new Blob([json], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name + ".json";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1500);
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(json).catch(function () {});
    }
    setStatus("A copy was saved. If no file appeared, the map text is on the clipboard.");
  }

  function mapFileName(name) {
    const base = String(name || "").split(/[/\\]/).pop();
    return /^[A-Za-z0-9][A-Za-z0-9._-]{0,80}\.json$/.test(base) ? base : "";
  }

  function idFromFile(name) {
    const stem = String(name || "").replace(/\.json$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
    const id = "forge-" + stem;
    return /^forge-[a-z0-9-]{4,48}$/.test(id) ? id : "";
  }

  function titleTaken(title, except) {
    return lib.some(function (m) { return m !== except && m.title === title; });
  }

  function spareId(name) {
    const alt = idFromFile(name);
    if (alt && !lib.some(function (m) { return m.id === alt; })) return alt;
    let id = "";
    for (let n = 0; n < 8; n++) {
      id = newId();
      if (!lib.some(function (m) { return m.id === id; })) return id;
    }
    return "";
  }

  function knownFolder(folder) {
    return folder === "documents" ? folder : "";
  }

  function cleanFile(name) {
    const base = String(name || "").split(/[/\\]/).pop();
    if (mapFileName(base)) return base;
    const stem = base.replace(/\.json$/i, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
    return (stem || "map") + ".json";
  }

  function fileFromTitle(title) {
    const stem = String(title || "map").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 48);
    return (stem || "map") + ".json";
  }

  function fileTaken(name, except) {
    return lib.some(function (m) { return m !== except && m.file === name; });
  }

  function uniqueFile(name, except) {
    const file = cleanFile(name);
    if (!fileTaken(file, except)) return file;
    const stem = file.replace(/\.json$/i, "");
    for (let n = 2; n < 40; n++) {
      const next = (stem + "-" + n).slice(0, 60) + ".json";
      if (mapFileName(next) && !fileTaken(next, except)) return next;
    }
    return "map-" + Date.now().toString(36) + ".json";
  }

  function published(id) {
    return lib.some(function (m) { return m.id === id && m.file && m.folder === "documents"; });
  }

  function takeFileId(name, folder) {
    const guesses = [idFromFile(name)];
    if (folder) guesses.push(idFromFile(folder + "-" + String(name || "").replace(/\.json$/i, "")));
    for (let g = 0; g < guesses.length; g++) {
      const id = guesses[g];
      if (id && !lib.some(function (m) { return m.id === id; })) return id;
    }
    return spareId(name);
  }

  function distinctTitle(map, name) {
    if (!titleTaken(map.title, map)) return map.title;
    const stem = String(name || "").toUpperCase();
    if (stem.indexOf("NIGHT") >= 0 && map.title.indexOf("NIGHT") < 0) {
      const night = cleanTitle(map.title + " NIGHT");
      if (!titleTaken(night, map)) return night;
    }
    if (stem.indexOf("DAY") >= 0 && map.title.indexOf("DAY") < 0) {
      const day = cleanTitle(map.title + " DAY");
      if (!titleTaken(day, map)) return day;
    }
    return spareTitle(map, name);
  }

  function spareTitle(map, name) {
    if (!titleTaken(map.title, map)) return map.title;
    const stem = String(name || "").replace(/\.json$/i, "").replace(/[^A-Za-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
    const named = cleanTitle(stem);
    if (named && named !== "CUSTOM" && !titleTaken(named, map)) return named;
    const base = String(map.title || "CUSTOM").replace(/ \d+$/, "");
    for (let n = 2; n < 20; n++) {
      const next = cleanTitle(base + " " + n);
      if (!titleTaken(next, map)) return next;
    }
    return cleanTitle(base + " COPY");
  }

  function bindChoice() {
    const root = document.getElementById("map-choice");
    if (!root || root.dataset.bound) return;
    root.dataset.bound = "1";
    document.getElementById("map-choice-replace").addEventListener("click", function () { finishChoice("replace"); });
    document.getElementById("map-choice-both").addEventListener("click", function () { finishChoice("both"); });
    document.getElementById("map-choice-skip").addEventListener("click", function () { finishChoice("skip"); });
    window.addEventListener("keydown", function (ev) {
      if (!choiceDone) return;
      ev.preventDefault();
      ev.stopPropagation();
      if (ev.key === "Escape") finishChoice("skip");
    }, true);
  }

  function finishChoice(kind) {
    const done = choiceDone;
    choiceDone = null;
    choosing = false;
    const root = document.getElementById("map-choice");
    if (root) root.classList.add("hidden");
    if (done) done(kind);
  }

  function askRevision(prior, map, name, done) {
    bindChoice();
    const root = document.getElementById("map-choice");
    const body = document.getElementById("map-choice-body");
    const both = document.getElementById("map-choice-both");
    if (!root || !body) { done("skip"); return; }
    const file = String(name || "this file").split(/[/\\]/).pop();
    const slot = prior.title + (prior.file ? " (" + prior.file + ")" : "");
    body.textContent = slot + " is already in the list. " + file + " uses that same map id. Replace plays this file in that slot. Keep both lists them as two maps.";
    if (both) both.disabled = false;
    choosing = true;
    choiceDone = done;
    root.classList.remove("hidden");
  }

  function mapOrigin(map) {
    return (map && (map.origin || map.id)) || "";
  }

  function findPrior(map, name) {
    const origin = mapOrigin(map);
    const file = cleanFile(name);
    const hits = lib.filter(function (m) {
      return mapOrigin(m) === origin || (file && m.file === file);
    });
    if (!hits.length) return null;
    for (let i = 0; i < hits.length; i++) if (hits[i].file === file) return hits[i];
    for (let i = 0; i < hits.length; i++) if (hits[i].theme === map.theme) return hits[i];
    return hits[0];
  }

  function readFileMap(item) {
    let raw;
    try { raw = JSON.parse(item.text); } catch (err) { return null; }
    const embedded = String((raw && raw.id) || "");
    const map = RA.normalizeForgeMap(raw);
    if (!map || !map.boxes || !map.boxes.length) return null;
    if (!map.origin && /^forge-[a-z0-9-]{4,48}$/.test(embedded)) map.origin = embedded;
    if (!map.origin) map.origin = map.id;
    map.file = cleanFile(item.name);
    map.folder = knownFolder(item.folder) || "documents";
    return map;
  }

  function dropMissing(ids) {
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (lib.some(function (m) { return m.id === id; })) continue;
      delete RA.customMaps[id];
      delete RA.MAP_INFO[id];
      delete RA.FLAG_HOMES[id];
    }
  }

  // Every map file is its own lobby entry. A shared id does not drop one.
  function adoptDisk(items) {
    const incoming = [];
    (items || []).forEach(function (item) {
      const map = readFileMap(item);
      if (map) incoming.push(map);
    });
    incoming.sort(function (a, b) { return a.file < b.file ? -1 : a.file > b.file ? 1 : 0; });
    const origins = {};
    incoming.forEach(function (m) { origins[mapOrigin(m)] = 1; });
    const oldIds = lib.map(function (m) { return m.id; });
    lib = lib.filter(function (m) {
      if (m.file) return false;
      if (origins[mapOrigin(m)]) return false;
      return true;
    });
    incoming.forEach(function (map) {
      map.id = takeFileId(map.file, map.folder);
      map.title = distinctTitle(map, map.file);
      lib.push(map);
    });
    dropMissing(oldIds);
    persist(false);
  }

  function applyReplace(prior, map) {
    const id = prior.id;
    const file = prior.file;
    const folder = prior.folder;
    const origin = mapOrigin(prior) || mapOrigin(map);
    const keys = Object.keys(prior);
    for (let i = 0; i < keys.length; i++) delete prior[keys[i]];
    const incoming = Object.keys(map);
    for (let i = 0; i < incoming.length; i++) prior[incoming[i]] = map[incoming[i]];
    prior.id = id;
    prior.file = file;
    prior.folder = folder || "documents";
    prior.origin = origin;
    prior.title = distinctTitle(prior, prior.file || map.file);
  }

  function applyKeepBoth(map, name) {
    map.origin = mapOrigin(map);
    map.file = uniqueFile(name);
    map.folder = "documents";
    map.id = takeFileId(map.file, map.folder);
    if (!map.id) return null;
    map.title = distinctTitle(map, map.file);
    lib.push(map);
    return map;
  }

  function placeNew(map, name) {
    map.origin = mapOrigin(map);
    map.file = uniqueFile(name);
    map.folder = "documents";
    map.id = takeFileId(map.file, map.folder);
    if (!map.id) return null;
    map.title = distinctTitle(map, map.file);
    lib.push(map);
    return map;
  }

  function installTexts(items, focus) {
    if (focus !== "menu" && focus !== "forge") {
      adoptDisk(items);
      return;
    }
    const list = items || [];
    let rejected = 0;
    let skipped = 0;
    let index = 0;
    let play = null;
    const wrote = [];

    function finish() {
      if (!play) {
        setStatus(rejected && !skipped ? "That file is not a forge map." : "Left the map that was already in the list.");
        return;
      }
      persist(wrote);
      if (focus === "menu" && host) host.setMap(play.id);
      if (focus === "forge" || open) {
        doc = play;
        selected = null;
        undo = [];
        redo = [];
        if (open) {
          fillForm();
          frameMap();
          rebuild();
        }
      }
      setStatus("Playing " + play.title + ".");
    }

    function step() {
      if (index >= list.length) { finish(); return; }
      const item = list[index];
      index += 1;
      const map = readFileMap(item);
      if (!map) { rejected++; step(); return; }
      const prior = findPrior(map, item.name);
      if (!prior) {
        const placed = placeNew(map, item.name);
        if (placed) { play = placed; wrote.push(placed); }
        else rejected++;
        step();
        return;
      }
      askRevision(prior, map, item.name, function (kind) {
        if (kind === "replace") {
          applyReplace(prior, map);
          play = prior;
          wrote.push(prior);
        } else if (kind === "both") {
          const kept = applyKeepBoth(map, item.name);
          if (kept) { play = kept; wrote.push(kept); }
          else skipped++;
        } else skipped++;
        step();
      });
    }

    step();
  }

  function decode64(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }

  function install64(list, focus) {
    const items = [];
    (list || []).forEach(function (row) {
      if (!row || !row.b64) return;
      try { items.push({ name: row.name || "", folder: row.folder || "", text: decode64(row.b64) }); } catch (err) { /* skip */ }
    });
    installTexts(items, focus || "boot");
  }

  function readFiles(files, focus) {
    const list = files ? Array.prototype.slice.call(files) : [];
    if (!list.length) return;
    let left = list.length;
    const items = [];
    list.forEach(function (f) {
      const reader = new FileReader();
      reader.onload = function () {
        items.push({ name: f.name, text: String(reader.result || "") });
        left -= 1;
        if (left === 0) installTexts(items, focus);
      };
      reader.readAsText(f);
    });
  }

  function openCopy() {
    if (nativePost({ type: "addMaps", focus: "forge" })) return;
    const input = byId("forge-file");
    if (input) input.click();
  }

  function ndc(ev) {
    const rect = host.canvas().getBoundingClientRect();
    pointer.x = ((ev.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((ev.clientY - rect.top) / rect.height) * 2 + 1;
  }

  function planePoint(ev, y) {
    ndc(ev);
    raycaster.setFromCamera(pointer, host.camera());
    plane.constant = -y;
    if (!raycaster.ray.intersectPlane(plane, hitV)) return null;
    return { x: hitV.x, z: hitV.z };
  }

  function collectHits(ev) {
    ndc(ev);
    raycaster.setFromCamera(pointer, host.camera());
    const root = host.worldGroup();
    if (!root) return [];
    const raw = raycaster.intersectObjects(root.children, true);
    const hits = [];
    for (let i = 0; i < raw.length; i++) {
      if (RA.forgeShown && !RA.forgeShown(raw[i].object)) continue;
      let node = raw[i].object;
      while (node) {
        if (node.userData && node.userData.forge) {
          const tag = node.userData.forge;
          const p = raw[i].point;
          hits.push({
            kind: tag.kind,
            index: tag.index,
            dist: raw[i].distance,
            point: { x: p.x, y: p.y, z: p.z },
          });
          break;
        }
        node = node.parent;
      }
    }
    return hits;
  }

  function pick(ev) {
    const hits = collectHits(ev);
    return hits.length ? hits[0] : null;
  }

  function hitIsSlab(h) {
    return !!(h && h.kind === "box" && doc && RA.forgeBoxSlab(doc.boxes[h.index]));
  }

  function hitIsLid(h) {
    return !!(h && h.kind === "box" && doc && RA.forgeIsLid(doc.boxes[h.index], doc.boxes, levelY));
  }

  function hitFloor(h) {
    if (!h || !doc || !RA.forgePieceFloor) return null;
    const list = listFor(h.kind);
    if (!list) return null;
    return RA.forgePieceFloor(h.kind, list[h.index], doc.boxes);
  }

  // A click that misses the body but passes near it. Walls stay on the ray hit.
  function markerCandidates(ray) {
    if (!ray || !doc || !RA.forgeMarkPoint) return [];
    const kinds = ["pickup", "spawn", "flag", "pad", "light", "prop"];
    const reach2 = 0.95 * 0.95;
    const origin = ray.origin;
    const dir = ray.direction;
    const found = [];
    for (let k = 0; k < kinds.length; k++) {
      const kind = kinds[k];
      const list = listFor(kind) || [];
      for (let i = 0; i < list.length; i++) {
        const pt = RA.forgeMarkPoint(kind, list[i]);
        if (!pt) continue;
        const ox = pt.x - origin.x;
        const oy = pt.y - origin.y;
        const oz = pt.z - origin.z;
        const t = ox * dir.x + oy * dir.y + oz * dir.z;
        if (t < 0.15) continue;
        const px = origin.x + dir.x * t;
        const py = origin.y + dir.y * t;
        const pz = origin.z + dir.z * t;
        const dd = (px - pt.x) * (px - pt.x) + (py - pt.y) * (py - pt.y) + (pz - pt.z) * (pz - pt.z);
        if (dd > reach2) continue;
        found.push({ kind: kind, index: i, dist: t, miss: dd, point: { x: pt.x, y: pt.y, z: pt.z } });
      }
    }
    return found;
  }

  function nearestMarker(ray) {
    const found = markerCandidates(ray);
    let best = null;
    for (let i = 0; i < found.length; i++) {
      const h = found[i];
      if (best && (h.miss > best.miss + 1e-6 || (Math.abs(h.miss - best.miss) <= 1e-6 && h.dist >= best.dist))) continue;
      best = h;
    }
    return best;
  }

  function pickReach(ev) {
    const hits = collectHits(ev);
    if (topView && RA.forgePreferLevel) {
      const cands = hits.slice();
      const marks = markerCandidates(raycaster.ray);
      for (let i = 0; i < marks.length; i++) cands.push(marks[i]);
      return RA.forgePreferLevel(cands, levelY, hitFloor);
    }
    const marker = nearestMarker(raycaster.ray);
    if (!RA.forgeChoosePick) return hits.length ? hits[0] : null;
    return RA.forgeChoosePick(hits, marker, hitIsLid, hitIsSlab) || null;
  }

  function stairCorner(x, z, dir) {
    const w = 2.2;
    if (dir === "+z" || dir === "-z") return { x: x - w * 0.5, z: z };
    return { x: x, z: z - w * 0.5 };
  }

  function aimYaw(dir) {
    return AIM_YAW[dir] != null ? AIM_YAW[dir] : 0;
  }

  // Feet on the working level. A point on a wall face puts the body inside it.
  function bodyHits(x, y, z) {
    const solids = viewWorld && viewWorld.solids;
    if (!solids) return null;
    const r = RA.MOVE.RADIUS;
    const h = RA.MOVE.HEIGHT;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (x + r <= s.min.x || x - r >= s.max.x) continue;
      if (z + r <= s.min.z || z - r >= s.max.z) continue;
      if (y + h <= s.min.y || y >= s.max.y) continue;
      return s;
    }
    return null;
  }

  function spawnStand(x, z) {
    const y = levelY;
    const sx = snap(x);
    const sz = snap(z);
    if (!bodyHits(sx, y, sz)) return { x: sx, z: sz };
    let best = null;
    let bestD = 1e9;
    let bestRaw = 1e9;
    for (let dx = -2; dx <= 2; dx++) {
      for (let dz = -2; dz <= 2; dz++) {
        const cx = sx + dx;
        const cz = sz + dz;
        if (cx < -48 || cx > 48 || cz < -48 || cz > 48) continue;
        if (bodyHits(cx, y, cz)) continue;
        const d = dx * dx + dz * dz;
        const raw = (cx - x) * (cx - x) + (cz - z) * (cz - z);
        if (d < bestD || (d === bestD && raw < bestRaw)) {
          bestD = d;
          bestRaw = raw;
          best = { x: cx, z: cz };
        }
      }
    }
    return best || { x: sx, z: sz };
  }

  function placePoint(p) {
    const x = snap(p.x);
    const z = snap(p.z);
    if (tool === "stair") {
      if (!roomFor(doc.stairs, 48, "stairs")) return;
      const dir = AIM_DIR[aim] || "-z";
      const corner = stairCorner(x, z, dir);
      mutate(function () {
        doc.stairs.push({ mat: matName, x: corner.x, z: corner.z, y0: levelY, y1: levelY + rise, dir: dir, width: 2.2 });
      });
      return;
    }
    if (tool === "spawn") {
      if (!roomFor(doc.spawns, 16, "spawns")) return;
      const stand = spawnStand(p.x, p.z);
      const yaw = aimYaw(aim);
      mutate(function () { doc.spawns.push({ x: stand.x, y: levelY, z: stand.z, yaw: yaw }); });
      if (stand.x !== x || stand.z !== z) setStatus("That square is inside a wall. The spawn stands on the nearest open one.");
      return;
    }
    if (tool === "item") {
      if (!roomFor(doc.pickups, 48, "items")) return;
      mutate(function () { doc.pickups.push({ type: itemType, x: x, y: levelY + 0.45, z: z }); });
      return;
    }
    if (tool === "pad") {
      if (!roomFor(doc.pads, 24, "pads")) return;
      mutate(function () { doc.pads.push({ x: x, y: levelY + 0.02, z: z, launch: launch }); });
      return;
    }
    if (tool === "light") {
      if (!roomFor(doc.lights, 40, "lights")) return;
      mutate(function () { doc.lights.push({ x: x, y: RA.forgeLampY(doc.boxes, x, z, levelY), z: z }); });
      return;
    }
    if (tool === "flag") {
      const slot = flagSlot % 2;
      mutate(function () {
        doc.flags[slot] = [x, levelY, z];
        if (doc.flags.length < 2) doc.flags = forgeTwoFlags(doc.flags, x, z);
      });
      flagSlot = slot + 1;
      setStatus(slot === 0 ? "Blue flag set. Click again for the red flag." : "Red flag set.");
      return;
    }
    if (tool === "machine") {
      const props = listFor("prop");
      if (!roomFor(props, 64, "pieces")) return;
      const kind = propType;
      const face = aim;
      mutate(function () { props.push({ kind: kind, x: x, y: levelY, z: z, aim: face }); });
    }
  }

  function forgeTwoFlags(flags, x, z) {
    const a = flags[0] || [x, levelY, z];
    const b = flags[1] || [x + 8, levelY, z];
    return [a, b];
  }

  function commitDrag(g) {
    if (!g || !g.b) return;
    const box = draftBox(g.a, g.b);
    if (!box) return;
    if (tool === "lava") {
      if (!roomFor(doc.lava, 16, "pools")) return;
      mutate(function () {
        doc.lava.push({ x0: box.x0, x1: box.x1, z0: box.z0, z1: box.z1, y: box.y });
      });
      return;
    }
    if (!roomFor(doc.boxes, 400, "pieces")) return;
    mutate(function () {
      doc.boxes.push({ mat: box.mat, x0: box.x0, y0: box.y0, z0: box.z0, x1: box.x1, y1: box.y1, z1: box.z1 });
    });
  }

  function shifted(orig, dx, dz) {
    const obj = JSON.parse(JSON.stringify(orig));
    if (Array.isArray(obj)) {
      obj[0] += dx;
      obj[2] += dz;
      return obj;
    }
    if (obj.x0 != null) {
      obj.x0 += dx;
      obj.x1 += dx;
      obj.z0 += dz;
      obj.z1 += dz;
      return obj;
    }
    obj.x += dx;
    obj.z += dz;
    return obj;
  }

  function placeDoor(hit) {
    if (!hit || !hit.point) {
      setStatus("Click a wall.");
      return;
    }
    if (hit.kind === "door") {
      setStatus("A door is already there.");
      return;
    }
    if (hit.kind !== "box") {
      setStatus("Click a wall.");
      return;
    }
    const box = doc.boxes[hit.index];
    const door = box && RA.forgeDoorOnWall(box, snap(hit.point.x), snap(hit.point.z));
    if (!door) {
      setStatus("Click a wall. Floors and thick blocks stay solid.");
      return;
    }
    const doors = listFor("door");
    for (let i = 0; i < doors.length; i++) {
      if (RA.forgeDoorsOverlap(doors[i], door)) {
        setStatus("A door is already there.");
        return;
      }
    }
    if (!roomFor(doors, 64, "doors")) return;
    mutate(function () { doors.push(door); });
    setStatus("Door cut. Walk through the opening.");
  }

  function doorSame(a, b) {
    return Math.abs(a.x0 - b.x0) < 1e-6 && Math.abs(a.x1 - b.x1) < 1e-6 &&
      Math.abs(a.z0 - b.z0) < 1e-6 && Math.abs(a.z1 - b.z1) < 1e-6 &&
      Math.abs(a.y - b.y) < 1e-6 && Math.abs(a.h - b.h) < 1e-6;
  }

  function eraseHit(hit) {
    if (!hit) {
      setStatus("Click a floor, wall, door, machine, item, or marker.");
      return;
    }
    const list = listFor(hit.kind);
    if (!list || list[hit.index] == null) return;
    const index = hit.index;
    const doomed = hit.kind === "box" ? list[index] : null;
    // Rebuild draws the selection. Clear it first, or the next piece of this
    // kind is shown as selected after the splice.
    selected = null;
    mutate(function () {
      if (doomed && doc.doors) {
        doc.doors = doc.doors.filter(function (d) {
          return !RA.forgeDoorOwns(d, doomed);
        });
      }
      list.splice(index, 1);
    });
  }

  function holdPointer(ev) {
    const canvas = host.canvas();
    if (!canvas.setPointerCapture) return;
    try { canvas.setPointerCapture(ev.pointerId); } catch (err) {}
  }

  function onPointerDown(ev) {
    if (!open || !doc) return;
    if (ev.button === 2 || ev.button === 1 || tool === "look" || held.space) {
      gesture = { kind: "orbit", x: ev.clientX, y: ev.clientY };
      holdPointer(ev);
      return;
    }
    if (ev.button !== 0) return;
    if (tool === "erase") {
      eraseHit(pickReach(ev));
      return;
    }
    if (tool === "door") {
      hoverDoor = null;
      dismissPreview();
      placeDoor(pick(ev));
      return;
    }
    if (tool === "select") {
      const hit = pickReach(ev);
      selected = hit;
      updateSelectBox();
      if (!hit) {
        setStatus("Nothing there. Click a piece.");
        return;
      }
      const obj = piece(hit);
      if (!obj) return;
      if (hit.kind === "spawn") {
        aim = nearestAim(obj.yaw || 0);
        markChoice(aimButtons, "aim", aim);
      }
      if (hit.kind === "prop") {
        aim = obj.aim || "n";
        propType = obj.kind || propType;
        markChoice(aimButtons, "aim", aim);
        markChoice(machineButtons, "machine", propType);
      }
      setStatus(pieceNote(hit, obj));
      const y = dragPlane(hit.kind, obj);
      const p = planePoint(ev, y);
      if (!p) return;
      gesture = {
        kind: "move",
        x: ev.clientX,
        y: ev.clientY,
        sx: snap(p.x),
        sz: snap(p.z),
        orig: JSON.parse(JSON.stringify(obj)),
        sel: { kind: hit.kind, index: hit.index },
        moved: false,
      };
      holdPointer(ev);
      return;
    }
    const p = planePoint(ev, levelY);
    if (!p) {
      setStatus("Look down a little, then try again.");
      return;
    }
    hoverPoint = null;
    hoverDoor = null;
    const point = { x: snap(p.x), z: snap(p.z) };
    gesture = { kind: "draw", a: point, b: point, x: ev.clientX, y: ev.clientY };
    holdPointer(ev);
  }

  function hideCursor() {
    if (cursorMark) cursorMark.visible = false;
    if (spawnMark) spawnMark.visible = false;
  }

  function poseSpawnMark(x, y, z, yaw) {
    if (!spawnMark) return;
    const face = yaw == null ? aimYaw(aim) : yaw;
    spawnMark.position.set(x, y, z);
    spawnMark.userData.nose.position.set(-Math.sin(face) * 0.55, 1.15, -Math.cos(face) * 0.55);
    spawnMark.visible = true;
  }

  function previewDoor(ev) {
    hideCursor();
    const hit = pick(ev);
    const box = hit && hit.kind === "box" && hit.point ? doc.boxes[hit.index] : null;
    const door = box && RA.forgeDoorOnWall(box, snap(hit.point.x), snap(hit.point.z));
    if (!door || !ghost) {
      hoverDoor = null;
      hideGhost();
      return;
    }
    hoverDoor = door;
    showGhost({ x0: door.x0, y0: door.y, z0: door.z0, x1: door.x1, y1: door.y + door.h, z1: door.z1 }, 0x9be7ff);
  }

  // A light moves on the floor under it. The lamp height stays put.
  function dragPlane(kind, obj) {
    if (kind === "light" && obj && doc) return RA.forgeLampFloor(doc.boxes, obj.x, obj.y, obj.z, levelY);
    return RA.forgeDragY(kind, obj, levelY);
  }

  function showLightGhost(x, z) {
    if (!ghost || !doc) return;
    const y = RA.forgeLampY(doc.boxes, x, z, levelY);
    showGhost({
      x0: x - 0.35, y0: y - 0.08, z0: z - 0.35,
      x1: x + 0.35, y1: y + 0.25, z1: z + 0.35,
    }, 0x5ce8ff);
  }

  function showCursor(p, y) {
    if (!cursorMark) return;
    if (!p || tool === "look") {
      hideCursor();
      return;
    }
    const py = y == null ? levelY : y;
    if (tool === "spawn" || tool === "item" || tool === "pad" || tool === "flag" || tool === "light" || tool === "stair" || tool === "machine") {
      cursorMark.visible = false;
      return;
    }
    if (spawnMark && tool !== "select") spawnMark.visible = false;
    cursorMark.position.set(snap(p.x), py + 0.08, snap(p.z));
    cursorMark.visible = true;
  }

  // Offset from the grab square. Zero means the piece is back where it started.
  // A move that ignores zero used to keep the last square the drag crossed.
  function noteMove(g, dx, dz) {
    g.dx = dx;
    g.dz = dz;
    if (!dx && !dz) g.preview = null;
    return !!(dx || dz);
  }

  function moveCommit(g) {
    if (!g.moved || !(g.dx || g.dz)) return null;
    return { dx: g.dx || 0, dz: g.dz || 0 };
  }

  // Same write as a select-drag release. North is dz -1. East is dx +1.
  // orig is a clone. Snap is not applied, so a stored half-cell stays a half-cell.
  function applyShift(sel, orig, dx, dz) {
    if (!sel || !orig || !(dx || dz)) return false;
    if (sel.kind === "door") {
      const next = RA.forgeSlideDoor(orig, dx, dz, doc.boxes);
      if (!next || doorSame(next, orig)) {
        if (!next) setStatus("That door has to stay on its wall.");
        return false;
      }
      const doors = listFor("door");
      for (let i = 0; i < doors.length; i++) {
        if (i !== sel.index && RA.forgeDoorsOverlap(doors[i], next)) {
          setStatus("A door is already there.");
          return false;
        }
      }
      selected = sel;
      mutate(function () { doors[sel.index] = next; });
      return true;
    }
    const next = shifted(orig, dx, dz);
    selected = sel;
    mutate(function () {
      if (sel.kind === "box" && doc.doors) {
        doc.doors.forEach(function (d) {
          if (!RA.forgeDoorOwns(d, orig)) return;
          d.x0 += dx;
          d.x1 += dx;
          d.z0 += dz;
          d.z1 += dz;
        });
      }
      const list = listFor(sel.kind);
      list[sel.index] = next;
    });
    return true;
  }

  function nudgeSelected(dx, dz) {
    const obj = piece(selected);
    if (!obj) {
      setStatus("Select a piece first.");
      return;
    }
    const sel = { kind: selected.kind, index: selected.index };
    const orig = JSON.parse(JSON.stringify(obj));
    if (!applyShift(sel, orig, dx, dz)) return;
    const way = dz < 0 ? "north" : dz > 0 ? "south" : dx > 0 ? "east" : "west";
    setStatus("Moved one square " + way + ".");
  }

  function onPointerMove(ev) {
    if (!open) return;
    if (!gesture) {
      if (tool === "door") {
        hoverPoint = null;
        previewDoor(ev);
        updatePanel();
        return;
      }
      hoverDoor = null;
      const p = planePoint(ev, levelY);
      showCursor(p, levelY);
      const pointTool = tool === "item" || tool === "spawn" || tool === "pad" || tool === "flag" || tool === "light" || tool === "stair" || tool === "machine";
      if (pointTool && p) {
        hoverPoint = { x: snap(p.x), z: snap(p.z) };
        showCommitAt(hoverPoint);
      } else {
        hoverPoint = null;
        hideGhost();
        hideItemPreview();
      }
      updatePanel();
      return;
    }
    if (gesture.kind === "orbit") {
      hideCursor();
      const dx = ev.clientX - gesture.x;
      const dy = ev.clientY - gesture.y;
      gesture.x = ev.clientX;
      gesture.y = ev.clientY;
      if (topView) {
        // Screen right is +X and screen down is +Z. A drag grabs the map,
        // so the look target moves opposite the cursor.
        const canvas = host.canvas();
        const h = Math.max(1, canvas.clientHeight);
        const fov = host.camera().fov * Math.PI / 180;
        const worldPerPx = (2 * orbit.dist * Math.tan(fov / 2)) / h;
        orbit.tx -= dx * worldPerPx;
        orbit.tz -= dy * worldPerPx;
      } else {
        orbit.yaw -= dx * 0.005;
        orbit.pitch = clamp(orbit.pitch + dy * 0.005, 0.15, 1.35);
      }
      applyOrbit();
      return;
    }
    if (gesture.kind === "move") {
      const obj = piece(gesture.sel);
      if (!obj) return;
      const y = dragPlane(gesture.sel.kind, gesture.orig);
      const p = planePoint(ev, y);
      if (!p) return;
      showCursor(p, y);
      const dx = snap(p.x) - gesture.sx;
      const dz = snap(p.z) - gesture.sz;
      if (!noteMove(gesture, dx, dz)) {
        dismissPreview();
        updatePanel();
        return;
      }
      gesture.moved = true;
      const preview = showMovePreview(gesture.sel, gesture.orig, dx, dz);
      if (gesture.sel.kind === "door") gesture.preview = preview;
      updatePanel();
      return;
    }
    if (gesture.kind === "draw") {
      const p = planePoint(ev, levelY);
      if (!p) return;
      showCursor(p, levelY);
      gesture.b = { x: snap(p.x), z: snap(p.z) };
      if (tool === "floor" || tool === "wall" || tool === "block" || tool === "lava") {
        const box = draftBox(gesture.a, gesture.b);
        if (box) showGhost(box, GHOST_COLOR[tool] || 0x8fd0ff);
        else hideGhost();
      } else showCommitAt(gesture.b);
      updatePanel();
    }
  }

  function onPointerUp(ev) {
    if (!open || !gesture) return;
    const g = gesture;
    gesture = null;
    hoverPoint = null;
    hoverDoor = null;
    if (g.kind === "orbit") return;
    if (g.kind === "move") {
      const y = dragPlane(g.sel.kind, g.orig);
      const p = planePoint(ev, y);
      if (p) noteMove(g, snap(p.x) - g.sx, snap(p.z) - g.sz);
      const off = moveCommit(g);
      dismissPreview();
      if (!off) {
        updatePanel();
        return;
      }
      applyShift(g.sel, g.orig, off.dx, off.dz);
      return;
    }
    if (g.kind !== "draw") return;
    dismissPreview();
    const pointTool = tool === "stair" || tool === "spawn" || tool === "item" || tool === "pad" || tool === "light" || tool === "flag" || tool === "machine";
    if (pointTool) {
      placePoint(g.b || g.a);
      return;
    }
    commitDrag(g);
  }

  function onWheel(ev) {
    orbit.dist = clamp(orbit.dist * (ev.deltaY > 0 ? 1.08 : 0.92), 8, 90);
    applyOrbit();
  }

  function blockMouse(ev) {
    if (!open) return;
    ev.stopPropagation();
  }

  function shiftSelected(dy) {
    const obj = piece(selected);
    if (!obj) {
      setStatus("Select a piece first.");
      return;
    }
    const kind = selected.kind;
    if (kind === "door") {
      const trial = { x0: obj.x0, x1: obj.x1, z0: obj.z0, z1: obj.z1, y: obj.y + dy, h: obj.h };
      let on = false;
      for (let i = 0; i < doc.boxes.length; i++) {
        if (RA.forgeDoorPierces(trial, doc.boxes[i])) { on = true; break; }
      }
      if (!on) {
        setStatus("That door has to stay on its wall.");
        return;
      }
    }
    mutate(function () {
      if (kind === "box" || kind === "stair") {
        if (kind === "box" && doc.doors) {
          const riding = doc.doors.filter(function (d) { return RA.forgeDoorOwns(d, obj); });
          riding.forEach(function (d) { d.y += dy; });
        }
        obj.y0 += dy;
        obj.y1 += dy;
      }
      else if (kind === "lava") obj.y += dy;
      else if (kind === "flag") obj[1] += dy;
      else obj.y += dy;
    });
  }

  function resizeSelected(dy) {
    const obj = piece(selected);
    if (!obj) {
      setStatus("Select a floor, wall, block, or stair.");
      return;
    }
    if (selected.kind === "box") {
      if (obj.y1 + dy < obj.y0 + 0.4) {
        setStatus("That piece is already thin.");
        return;
      }
      mutate(function () { obj.y1 += dy; });
      return;
    }
    if (selected.kind === "stair") {
      if (obj.y1 + dy < obj.y0 + 1) {
        setStatus("Those stairs are already short.");
        return;
      }
      mutate(function () { obj.y1 += dy; });
      return;
    }
    setStatus("TALLER works on floors, walls, blocks, and stairs.");
  }

  function turnSelected() {
    const obj = piece(selected);
    if (obj && selected.kind === "prop") {
      const order = ["n", "e", "s", "w"];
      const i = order.indexOf(obj.aim || "n");
      aim = order[(i + 1) % 4];
      markChoice(aimButtons, "aim", aim);
      mutate(function () { obj.aim = aim; });
      return;
    }
    if (!obj || selected.kind !== "spawn") {
      setStatus("Select a spawn or a machine, then turn it.");
      return;
    }
    const next = (obj.yaw || 0) + Math.PI / 2;
    aim = nearestAim(next);
    markChoice(aimButtons, "aim", aim);
    mutate(function () { obj.yaw = next; });
  }

  function nearestAim(yaw) {
    const dirs = ["n", "e", "s", "w"];
    let best = "n";
    let bd = 1e9;
    for (let i = 0; i < dirs.length; i++) {
      const d = Math.atan2(Math.sin(yaw - AIM_YAW[dirs[i]]), Math.cos(yaw - AIM_YAW[dirs[i]]));
      const ad = Math.abs(d);
      if (ad < bd) { bd = ad; best = dirs[i]; }
    }
    return best;
  }

  function onKeyDown(ev) {
    if (choosing) {
      ev.preventDefault();
      return;
    }
    if (!open) return;
    if (typing(ev)) {
      if (ev.key === "Escape") ev.target.blur();
      return;
    }
    const cmd = ev.metaKey || ev.ctrlKey;
    if (cmd && (ev.key === "z" || ev.key === "Z")) {
      ev.preventDefault();
      if (ev.shiftKey) doRedo();
      else doUndo();
      return;
    }
    if (cmd && (ev.key === "y" || ev.key === "Y")) {
      ev.preventDefault();
      doRedo();
      return;
    }
    const code = ev.code;
    const toolKey = {
      Digit1: "look", Digit2: "select", Digit3: "floor", Digit4: "wall", Digit5: "block",
      Digit6: "stair", Digit7: "spawn", Digit8: "item", Digit9: "pad", Digit0: "light",
      KeyO: "door", KeyL: "lava", KeyG: "flag", KeyM: "machine", KeyX: "erase",
    };
    if (toolKey[code]) {
      setTool(toolKey[code]);
      ev.preventDefault();
      return;
    }
    if (code === "KeyV") {
      cycleCutaway();
      ev.preventDefault();
      return;
    }
    if (code === "BracketLeft") { setLevel(levelY - 1); ev.preventDefault(); return; }
    if (code === "BracketRight") { setLevel(levelY + 1); ev.preventDefault(); return; }
    if (code === "Escape") {
      ev.preventDefault();
      if (gesture) {
        gesture = null;
        hoverPoint = null;
        hoverDoor = null;
        dismissPreview();
        updatePanel();
        return;
      }
      if (selected) { selected = null; updateSelectBox(); return; }
      closeForge();
      return;
    }
    if ((code === "Backspace" || code === "Delete") && selected) {
      ev.preventDefault();
      eraseHit(selected);
      return;
    }
    const pan = { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", ArrowUp: "w", ArrowDown: "s", ArrowLeft: "a", ArrowRight: "d", Space: "space" };
    if (pan[code]) {
      held[pan[code]] = true;
      ev.preventDefault();
    }
  }

  function onKeyUp(ev) {
    if (!open) return;
    const pan = { KeyW: "w", KeyA: "a", KeyS: "s", KeyD: "d", ArrowUp: "w", ArrowDown: "s", ArrowLeft: "a", ArrowRight: "d", Space: "space" };
    if (pan[ev.code]) held[pan[ev.code]] = false;
  }

  function frame(dt) {
    if (!open) return;
    let ix = 0;
    let iz = 0;
    if (held.d) ix += 1;
    if (held.a) ix -= 1;
    if (held.s) iz += 1;
    if (held.w) iz -= 1;
    if (ix || iz) {
      const step = 16 * dt * (orbit.dist / 24);
      if (topView) {
        orbit.tx += ix * step;
        orbit.tz += iz * step;
      } else {
        const sin = Math.sin(orbit.yaw);
        const cos = Math.cos(orbit.yaw);
        orbit.tx += ix * cos * step + iz * sin * step;
        orbit.tz += -ix * sin * step + iz * cos * step;
      }
    }
    applyOrbit();
  }

  function makeForgeGrid(divisions, center, line, opacity) {
    const g = new THREE.GridHelper(96, divisions, center, line);
    [].concat(g.material).forEach(function (m) {
      m.transparent = true;
      m.opacity = opacity;
      m.depthWrite = false;
    });
    g.visible = false;
    return g;
  }

  function poseGrids() {
    const y = levelY;
    if (grid) grid.position.y = y + 0.04;
    if (gridMajor) gridMajor.position.y = y + 0.08;
    if (northPost) northPost.position.set(0, y + 1.3, -52);
    const over = !!topView;
    [grid, gridMajor].forEach(function (g) {
      if (!g) return;
      [].concat(g.material).forEach(function (m) { m.depthTest = !over; });
    });
  }

  function makeHelpers() {
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();
    plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    hitV = new THREE.Vector3();
    const scene = host.scene();

    grid = makeForgeGrid(96, 0x8fdfff, 0x6a9aaa, 0.72);
    gridMajor = makeForgeGrid(24, 0xffe7a8, 0xffe7a8, 0.95);
    scene.add(grid);
    scene.add(gridMajor);

    ghost = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.38, depthWrite: false })
    );
    ghost.visible = false;
    scene.add(ghost);
    const edgeBox = new THREE.BoxGeometry(1, 1, 1);
    ghostEdges = new THREE.LineSegments(
      new THREE.EdgesGeometry(edgeBox),
      new THREE.LineBasicMaterial({ color: 0xfff6d8, transparent: true, depthTest: false })
    );
    edgeBox.dispose();
    ghostEdges.visible = false;
    ghostEdges.renderOrder = 5;
    scene.add(ghostEdges);

    const seed = new THREE.BoxGeometry(1, 1, 1);
    selectLines = new THREE.LineSegments(new THREE.EdgesGeometry(seed), new THREE.LineBasicMaterial({ color: 0x5ce8ff, depthTest: false, transparent: true }));
    seed.dispose();
    selectLines.visible = false;
    selectLines.renderOrder = 6;
    scene.add(selectLines);

    northPost = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 0.2), new THREE.MeshBasicMaterial({ color: 0x5ce8ff }));
    northPost.visible = false;
    scene.add(northPost);

    const markMat = new THREE.MeshBasicMaterial({ color: 0xffe08a, depthTest: false, transparent: true, opacity: 0.95 });
    cursorMark = new THREE.Group();
    const armX = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.04, 0.06), markMat);
    const armZ = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 0.72), markMat);
    armX.renderOrder = 4;
    armZ.renderOrder = 4;
    cursorMark.add(armX);
    cursorMark.add(armZ);
    cursorMark.visible = false;
    scene.add(cursorMark);

    const postMat = new THREE.MeshBasicMaterial({ color: 0x5ce8ff, transparent: true, opacity: 0.85, depthWrite: false });
    const noseMat = new THREE.MeshBasicMaterial({ color: 0xfff2c4, depthTest: false });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1.55, 8), postMat);
    post.position.y = 0.78;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.12, 0.42), noseMat);
    nose.renderOrder = 4;
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.32, 0.46, 20), noseMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.04;
    spawnMark = new THREE.Group();
    spawnMark.add(post);
    spawnMark.add(nose);
    spawnMark.add(ring);
    spawnMark.userData.nose = nose;
    spawnMark.visible = false;
    scene.add(spawnMark);
  }

  function btn(cls, text) {
    const b = el("button", cls, text);
    b.type = "button";
    return b;
  }

  function stepper(key, title, get, set, lo, hi) {
    const row = el("div", "forge-step");
    row.appendChild(el("span", "", title));
    const minus = btn("", "−");
    const val = el("em", "", String(get()));
    const plus = btn("", "+");
    stepRead[key] = val;
    minus.addEventListener("click", function () { set(clamp(get() - 1, lo, hi)); refreshSteps(); });
    plus.addEventListener("click", function () { set(clamp(get() + 1, lo, hi)); refreshSteps(); });
    row.appendChild(minus);
    row.appendChild(val);
    row.appendChild(plus);
    return row;
  }

  function buildShell() {
    shell = el("div", "hidden");
    shell.id = "forge";

    const top = el("div", "forge-top");
    top.appendChild(el("div", "forge-brand", "MAP FORGE"));
    const undoB = btn("forge-mini", "UNDO");
    const redoB = btn("forge-mini", "REDO");
    undoB.addEventListener("click", doUndo);
    redoB.addEventListener("click", doRedo);
    top.appendChild(undoB);
    top.appendChild(redoB);
    cutBtn = btn("forge-mini", "WALLS UP");
    cutBtn.title = "V. Drop the roof so you can see inside. The walls stay.";
    cutBtn.addEventListener("click", cycleCutaway);
    top.appendChild(cutBtn);
    topBtn = btn("forge-mini", "TOP");
    topBtn.title = "North up. The fine grid is one square. Scroll to read it.";
    topBtn.addEventListener("click", toggleTop);
    top.appendChild(topBtn);
    const playB = btn("forge-play", "PLAY THIS MAP");
    playBtn = playB;
    const backB = btn("forge-mini", "LOBBY");
    playB.addEventListener("click", playForge);
    backB.addEventListener("click", closeForge);
    top.appendChild(playB);
    top.appendChild(backB);

    const left = el("div", "forge-side forge-left");
    const tools = el("div", "forge-tools");
    TOOLS.forEach(function (spec) {
      const b = btn("forge-tool", spec[2]);
      b.dataset.tool = spec[0];
      b.title = spec[1];
      b.addEventListener("click", function () { setTool(spec[0]); });
      tools.appendChild(b);
      toolButtons.push(b);
    });
    left.appendChild(tools);

    const mats = el("div", "forge-swatches");
    RA.FORGE_MATS.forEach(function (name) {
      const b = btn("swatch", "");
      b.dataset.mat = name;
      b.title = name === "darkSteel" ? "DARK STEEL" : name === "tealMetal" ? "TEAL" : name === "peat" ? "PEAT" : name === "bog" ? "BOG" : name.toUpperCase();
      b.style.background = MAT_COLOR[name];
      b.addEventListener("click", function () {
        matName = name;
        markChoice(matButtons, "mat", matName);
        const obj = piece(selected);
        if (obj && (selected.kind === "box" || selected.kind === "stair") && obj.mat !== name) {
          mutate(function () { obj.mat = name; });
        }
        if (RA.FORGE_DRESS[name]) setStatus(b.title + " does not hold a fighter.");
      });
      mats.appendChild(b);
      matButtons.push(b);
    });
    left.appendChild(el("div", "forge-k", "SURFACE"));
    left.appendChild(mats);

    left.appendChild(stepper("level", "LEVEL", function () { return levelY; }, setLevel, -8, 24));
    left.appendChild(stepper("wall", "WALL", function () { return wallH; }, function (n) { wallH = n; }, 1, 16));
    left.appendChild(stepper("block", "BLOCK", function () { return blockH; }, function (n) { blockH = n; }, 1, 12));
    left.appendChild(stepper("rise", "RISE", function () { return rise; }, function (n) { rise = n; }, 1, 12));

    left.appendChild(el("div", "forge-k", "AIM"));
    const aimRow = el("div", "forge-row");
    [["n", "N"], ["e", "E"], ["s", "S"], ["w", "W"]].forEach(function (pair) {
      const b = btn("", pair[1]);
      b.dataset.aim = pair[0];
      b.addEventListener("click", function () {
        aim = pair[0];
        markChoice(aimButtons, "aim", aim);
        const obj = piece(selected);
        if (obj && selected.kind === "stair") mutate(function () { obj.dir = AIM_DIR[aim]; });
        else if (obj && selected.kind === "spawn") mutate(function () { obj.yaw = aimYaw(aim); });
        else if (obj && selected.kind === "prop") mutate(function () { obj.aim = aim; });
        else if (spawnMark && spawnMark.visible) poseSpawnMark(spawnMark.position.x, levelY, spawnMark.position.z);
        if (hoverPoint && tool === "machine") showCommitAt(hoverPoint);
        updatePanel();
      });
      aimRow.appendChild(b);
      aimButtons.push(b);
    });
    left.appendChild(aimRow);

    left.appendChild(el("div", "forge-k", "PAD LAUNCH"));
    const launchRow = el("div", "forge-row");
    [["up", "UP"], ["n", "N"], ["e", "E"], ["s", "S"], ["w", "W"]].forEach(function (pair) {
      const b = btn("", pair[1]);
      b.dataset.launch = pair[0];
      b.addEventListener("click", function () {
        launch = pair[0];
        markChoice(launchButtons, "launch", launch);
        const obj = piece(selected);
        if (obj && selected.kind === "pad") mutate(function () { obj.launch = launch; });
        updatePanel();
      });
      launchRow.appendChild(b);
      launchButtons.push(b);
    });
    left.appendChild(launchRow);

    left.appendChild(el("div", "forge-k", "ITEM"));
    const items = el("div", "forge-items");
    RA.FORGE_ITEMS.forEach(function (name) {
      const info = itemInfo(name);
      const b = btn("forge-item", "");
      const chip = el("span", "forge-chip");
      chip.style.background = itemColor(name);
      b.appendChild(chip);
      b.appendChild(document.createTextNode(info.label));
      b.dataset.item = name;
      b.title = info.note;
      b.addEventListener("click", function () {
        itemType = name;
        markChoice(itemButtons, "item", itemType);
        const obj = piece(selected);
        if (obj && selected.kind === "pickup" && obj.type !== name) mutate(function () { obj.type = name; });
        else setTool("item");
        if (hoverPoint && tool === "item") showCommitAt(hoverPoint);
        updatePanel();
        setStatus(info.label + ". " + info.note);
      });
      items.appendChild(b);
      itemButtons.push(b);
    });
    left.appendChild(items);

    left.appendChild(el("div", "forge-k", "MACHINE"));
    const machines = el("div", "forge-items");
    (RA.FORGE_PROPS || []).filter(function (spec) { return !spec.scenery; }).forEach(function (spec) {
      const b = btn("forge-item", "");
      const chip = el("span", "forge-chip");
      chip.style.background = PROP_COLOR[spec.id] || "#9fd7ff";
      b.appendChild(chip);
      b.appendChild(document.createTextNode(spec.label));
      b.dataset.machine = spec.id;
      b.title = spec.note;
      b.addEventListener("click", function () {
        propType = spec.id;
        markChoice(machineButtons, "machine", propType);
        const obj = piece(selected);
        if (obj && selected.kind === "prop" && obj.kind !== spec.id) mutate(function () { obj.kind = spec.id; });
        else setTool("machine");
        if (hoverPoint && tool === "machine") showCommitAt(hoverPoint);
        updatePanel();
        setStatus(spec.label + ". " + spec.note);
      });
      machines.appendChild(b);
      machineButtons.push(b);
    });
    left.appendChild(machines);
    left.appendChild(el("div", "forge-k", "MIRE"));
    const scenery = el("div", "forge-items");
    (RA.FORGE_PROPS || []).filter(function (spec) { return spec.scenery; }).forEach(function (spec) {
      const b = btn("forge-item", "");
      const chip = el("span", "forge-chip");
      chip.style.background = PROP_COLOR[spec.id] || "#9fd7ff";
      b.appendChild(chip);
      b.appendChild(document.createTextNode(spec.label));
      b.dataset.machine = spec.id;
      b.title = spec.note;
      b.addEventListener("click", function () {
        propType = spec.id;
        markChoice(machineButtons, "machine", propType);
        const obj = piece(selected);
        if (obj && selected.kind === "prop" && obj.kind !== spec.id) mutate(function () { obj.kind = spec.id; });
        else setTool("machine");
        if (hoverPoint && tool === "machine") showCommitAt(hoverPoint);
        updatePanel();
        setStatus(spec.label + ". " + spec.note);
      });
      scenery.appendChild(b);
      machineButtons.push(b);
    });
    left.appendChild(scenery);
    const machineKeys = el("div", "forge-keys");
    (RA.FORGE_PROPS || []).forEach(function (spec) {
      machineKeys.appendChild(keyRow(PROP_COLOR[spec.id] || "#9fd7ff", spec.label, spec.note));
    });
    left.appendChild(machineKeys);

    left.appendChild(el("div", "forge-k", "KEY"));
    const keys = el("div", "forge-keys");
    RA.FORGE_ITEMS.forEach(function (name) {
      const info = itemInfo(name);
      keys.appendChild(keyRow(itemColor(name), info.label, info.note));
    });
    left.appendChild(keys);
    left.appendChild(el("div", "forge-k", "MARKS"));
    const marks = el("div", "forge-keys");
    [
      ["#9be7ff", "DOOR", "A walk cut through a wall."],
      ["#5ce8ff", "SPAWN", "Cyan post. The nose is the facing."],
      ["#ffe08a", "PAD", "Gold plate. It throws you the launch way."],
      ["#5ce8ff", "LIGHT", "A lamp on the cross. The ring is that square."],
      ["#ff5510", "LAVA", "Orange pool. Touch it and you fall."],
      ["#3a7cff", "BLUE", "Blue flag pole."],
      ["#ff4d4d", "RED", "Red flag pole."],
      ["#8fd8ff", "PATH", "A dot bots can walk through."],
      ["#ff6a3d", "CUT OFF", "A path with no route to the spawns."],
    ].forEach(function (row) { marks.appendChild(keyRow(row[0], row[1], row[2])); });
    left.appendChild(marks);

    const right = el("div", "forge-side forge-right");
    right.appendChild(el("div", "forge-k", "MAP NAME"));
    nameInput = el("input");
    nameInput.type = "text";
    nameInput.maxLength = 24;
    nameInput.spellcheck = false;
    nameInput.addEventListener("change", function () {
      if (!doc) return;
      doc.title = cleanTitle(nameInput.value);
      nameInput.value = doc.title;
      RA.registerCustom(doc);
      persist(doc);
    });
    right.appendChild(nameInput);
    right.appendChild(el("div", "forge-k", "NOTE"));
    noteInput = el("input");
    noteInput.type = "text";
    noteInput.maxLength = 140;
    noteInput.addEventListener("change", function () {
      if (!doc) return;
      doc.blurb = String(noteInput.value || "").replace(/\s+/g, " ").trim().slice(0, 140) || "A map built in the forge.";
      noteInput.value = doc.blurb;
      RA.registerCustom(doc);
      persist(doc);
    });
    right.appendChild(noteInput);

    right.appendChild(el("div", "forge-k", "LOOK"));
    const themes = el("div", "forge-row");
    ["foundry", "aether", "aether-night", "warehouse", "carrier", "mire"].forEach(function (name) {
      const b = btn("", name === "aether-night" ? "NIGHT" : name.toUpperCase());
      b.dataset.theme = name;
      b.addEventListener("click", function () {
        if (!doc || doc.theme === name) return;
        mutate(function () { doc.theme = name; });
        markChoice(themeButtons, "theme", name);
      });
      themes.appendChild(b);
      themeButtons.push(b);
    });
    right.appendChild(themes);

    right.appendChild(el("div", "forge-k", "FALL LINE"));
    const falls = el("div", "forge-row");
    [-8, -16, -30].forEach(function (n) {
      const b = btn("", String(n));
      b.dataset.fall = String(n);
      b.addEventListener("click", function () {
        if (!doc) return;
        mutate(function () { doc.killY = n; });
        markChoice(fallButtons, "fall", String(n));
      });
      falls.appendChild(b);
      fallButtons.push(b);
    });
    right.appendChild(falls);

    const pathRow = el("label", "forge-check");
    pathsBox = document.createElement("input");
    pathsBox.type = "checkbox";
    pathRow.appendChild(pathsBox);
    pathRow.appendChild(el("span", "", "Bot paths"));
    pathsBox.addEventListener("change", function () {
      if (!doc) return;
      mutate(function () { doc.autoPaths = pathsBox.checked; });
      if (!pathsBox.checked) setStatus("Bots need paths. Turn this back on or they will stand still.");
    });
    right.appendChild(pathRow);
    right.appendChild(el("div", "forge-k", "ROUTES"));
    auditEl = el("div", "forge-audit ok", "");
    right.appendChild(auditEl);

    right.appendChild(el("div", "forge-k", "SELECTED"));
    selectEl = el("div", "forge-select", "Click a piece, or a spawn named in the route list.");
    right.appendChild(selectEl);
    right.appendChild(el("div", "forge-k", "ONE SQUARE"));
    const nudgeRow = el("div", "forge-row");
    [["N", 0, -1], ["E", 1, 0], ["S", 0, 1], ["W", -1, 0]].forEach(function (step) {
      const b = btn("", step[0]);
      b.title = "Move the selected piece one square " + step[0];
      b.addEventListener("click", function () { nudgeSelected(step[1], step[2]); });
      nudgeRow.appendChild(b);
    });
    right.appendChild(nudgeRow);
    right.appendChild(el("div", "forge-k", "PIECE"));
    const pieceRow = el("div", "forge-row");
    [["RAISE", function () { shiftSelected(1); }], ["LOWER", function () { shiftSelected(-1); }], ["TALLER", function () { resizeSelected(1); }], ["SHORTER", function () { resizeSelected(-1); }]].forEach(function (pair) {
      const b = btn("", pair[0]);
      b.addEventListener("click", pair[1]);
      pieceRow.appendChild(b);
    });
    right.appendChild(pieceRow);
    const pieceRow2 = el("div", "forge-row");
    const turnB = btn("", "TURN");
    const delPiece = btn("", "REMOVE");
    turnB.addEventListener("click", turnSelected);
    delPiece.addEventListener("click", function () { eraseHit(selected); });
    pieceRow2.appendChild(turnB);
    pieceRow2.appendChild(delPiece);
    right.appendChild(pieceRow2);

    right.appendChild(el("div", "forge-k", "YOUR MAPS"));
    libEl = el("div", "forge-lib-list");
    right.appendChild(libEl);
    const fileRow = el("div", "forge-row");
    const newB = btn("", "NEW");
    const copyB = btn("", "DUPLICATE");
    delBtn = btn("", "DELETE");
    newB.addEventListener("click", function () { addMap(template()); });
    copyB.addEventListener("click", duplicate);
    delBtn.addEventListener("click", deleteMap);
    fileRow.appendChild(newB);
    fileRow.appendChild(copyB);
    fileRow.appendChild(delBtn);
    right.appendChild(fileRow);
    const ioRow = el("div", "forge-row");
    const keepB = btn("", "SAVE");
    const saveB = btn("", "SAVE A COPY");
    const loadB = btn("", "LOAD A COPY");
    keepB.addEventListener("click", saveToFolder);
    saveB.addEventListener("click", exportMap);
    loadB.addEventListener("click", openCopy);
    ioRow.appendChild(keepB);
    ioRow.appendChild(saveB);
    ioRow.appendChild(loadB);
    right.appendChild(ioRow);
    const file = el("input");
    file.id = "forge-file";
    file.type = "file";
    file.accept = "application/json,.json";
    file.multiple = true;
    file.className = "forge-file";
    file.addEventListener("change", function () {
      const chosen = file.files;
      file.value = "";
      readFiles(chosen, "forge");
    });
    right.appendChild(file);

    const bottom = el("div", "forge-bottom");
    hintEl = el("div", "forge-hint", HINT.look);
    countEl = el("div", "forge-count", "");
    bottom.appendChild(hintEl);
    bottom.appendChild(countEl);

    shell.appendChild(top);
    shell.appendChild(left);
    shell.appendChild(right);
    shell.appendChild(bottom);
    northEl = el("div", "forge-north", "N");
    shell.appendChild(northEl);
    byId("game-root").appendChild(shell);
    syncTop();
    setTool("look");
  }

  function bindPointers() {
    const canvas = host.canvas();
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
    canvas.addEventListener("pointerleave", function () {
      if (!gesture || gesture.kind === "orbit") hideCursor();
      if (!gesture) {
        hoverPoint = null;
        hoverDoor = null;
        dismissPreview();
        updatePanel();
      }
    });
    window.addEventListener("pointerup", onPointerUp);
    canvas.addEventListener("mousedown", blockMouse);
    canvas.addEventListener("mouseup", blockMouse);
    canvas.addEventListener("mousemove", blockMouse);
    canvas.addEventListener("wheel", function (ev) {
      if (!open) return;
      ev.preventDefault();
      ev.stopPropagation();
      onWheel(ev);
    }, { passive: false });
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
  }

  function openForge() {
    if (!host) return;
    if (!lib.length) {
      doc = template();
      lib.push(doc);
      persist(false);
    }
    if (!doc || !lib.some(function (m) { return m.id === doc.id; })) doc = lib[0];
    open = true;
    held = {};
    gesture = null;
    shell.classList.remove("hidden");
    showHelpers(true);
    host.enter();
    fillForm();
    frameMap();
    rebuild();
    syncTop();
    applyOrbit();
    setTool(tool);
  }

  function closeForge() {
    if (!open) return;
    open = false;
    held = {};
    gesture = null;
    shell.classList.add("hidden");
    showHelpers(false);
    persist(doc);
    host.leave();
  }

  function playForge() {
    if (!doc) return;
    if (!doc.boxes.length) {
      setStatus("Paint a floor before you play.");
      return;
    }
    if (!doc.spawns.length) {
      setStatus("Place a spawn before you play.");
      return;
    }
    if (lastAudit && !lastAudit.ok) {
      setStatus(lastAudit.issues[0] || "This map is not ready to play.");
      return;
    }
    open = false;
    held = {};
    gesture = null;
    shell.classList.add("hidden");
    showHelpers(false);
    persist(doc);
    host.play(doc.id);
  }

  RA.forge = {
    attach: function (next) {
      host = next;
      lib = loadLib();
      lib.forEach(RA.registerCustom);
      buildShell();
      makeHelpers();
      bindPointers();
      host.refreshMaps();
      nativePost({ type: "listMaps" });
    },
    open: openForge,
    frame: frame,
    list: function () {
      return lib.filter(function (m) { return m.file && m.folder === "documents"; });
    },
    published: published,
    addMaps: function () { return nativePost({ type: "addMaps", focus: "menu" }); },
    readFiles: readFiles,
    install64: install64,
    label: labelOf,
  };
})(window.RA);
