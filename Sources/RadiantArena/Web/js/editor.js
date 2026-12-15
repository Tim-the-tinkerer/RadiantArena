window.RA = window.RA || {};

(function (RA) {
  const KEY = "ra.forge.v1";
  const TOOLS = [
    ["look", "1", "LOOK"],
    ["select", "2", "SELECT"],
    ["floor", "3", "FLOOR"],
    ["wall", "4", "WALL"],
    ["block", "5", "BLOCK"],
    ["stair", "6", "STAIRS"],
    ["spawn", "7", "SPAWN"],
    ["item", "8", "ITEM"],
    ["pad", "9", "PAD"],
    ["light", "0", "LIGHT"],
    ["lava", "L", "LAVA"],
    ["flag", "G", "FLAG"],
    ["erase", "X", "ERASE"],
  ];
  const HINT = {
    look: "Drag to look. Scroll zooms. WASD slides the view. The cyan post is north.",
    select: "Click a piece, then drag it. RAISE and LOWER sit on the right.",
    floor: "Drag a floor. The top of the slab is the working level.",
    wall: "Drag a wall along the longer direction. It sits on this level.",
    block: "Drag a crate or a pillar. BLOCK sets how tall it is.",
    stair: "Click the start. Stairs climb toward AIM, by the rise, onto the next floor.",
    spawn: "Click to plant a spawn. Fighters appear on this level.",
    item: "Click to plant the highlighted item.",
    pad: "Click to plant a gold jump pad. Leave a walk around it.",
    light: "Click to hang a lamp.",
    lava: "Drag a pool on this level. Leave a hole in the floor, or the pool sits inside it.",
    flag: "Click for the blue flag, then the red flag. Put both on a floor.",
    erase: "Click a piece to remove it.",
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
  };
  const ITEM_LABEL = {
    health: "HEALTH", vial: "VIAL", mega: "MEGA", armor: "ARMOR", ammo: "AMMO",
    shock: "SHOCK", shard: "SHARD", rocket: "ROCKET", stinger: "STINGER",
    sludge: "SLUDGE", rail: "RAIL", nova: "NOVA",
  };
  const AIM_DIR = { n: "-z", s: "+z", e: "+x", w: "-x" };
  const GHOST_COLOR = { floor: 0x8fd0ff, wall: 0xffb070, block: 0xd5dbe4, lava: 0xff5510 };

  let host = null;
  let open = false;
  let lib = [];
  let doc = null;
  let tool = "look";
  let matName = "concrete";
  let itemType = "health";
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
  let aimButtons = [];
  let launchButtons = [];
  let themeButtons = [];
  let fallButtons = [];
  let stepRead = {};

  let grid, ghost, selectLines, northPost;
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
      return raw.maps.map(RA.normalizeForgeMap).filter(Boolean).slice(0, 24);
    } catch (err) {
      return [];
    }
  }

  function persist() {
    try {
      localStorage.setItem(KEY, JSON.stringify({ maps: lib }));
    } catch (err) {
      setStatus("This Mac could not store the map. Use SAVE A COPY.");
    }
    lib.forEach(RA.registerCustom);
    if (host) host.refreshMaps();
    renderLib();
  }

  function setStatus(text) {
    if (hintEl) hintEl.textContent = text;
  }

  function updateCounts() {
    if (!countEl || !doc) return;
    const pieces = doc.boxes.length + doc.stairs.length + doc.lava.length;
    countEl.textContent = pieces + " PIECES · " + doc.spawns.length + " SPAWNS · " + pathCount + " PATHS";
  }

  function showAudit(report) {
    lastAudit = report || lastAudit;
    if (playBtn) playBtn.classList.toggle("bad", !lastAudit.ok);
    if (!auditEl) return;
    auditEl.classList.toggle("ok", !!lastAudit.ok);
    auditEl.textContent = "";
    const lines = lastAudit.ok ? ["Spawns, flags, and items share one route."] : (lastAudit.issues || []);
    for (let i = 0; i < lines.length; i++) auditEl.appendChild(el("div", "", lines[i]));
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
    if (kind === "stair") return doc.stairs;
    if (kind === "spawn") return doc.spawns;
    if (kind === "pickup") return doc.pickups;
    if (kind === "pad") return doc.pads;
    if (kind === "light") return doc.lights;
    if (kind === "lava") return doc.lava;
    if (kind === "flag") return doc.flags;
    return null;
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
    const cp = Math.cos(orbit.pitch);
    const sp = Math.sin(orbit.pitch);
    camera.position.set(
      orbit.tx + Math.sin(orbit.yaw) * cp * orbit.dist,
      orbit.ty + sp * orbit.dist,
      orbit.tz + Math.cos(orbit.yaw) * cp * orbit.dist
    );
    camera.lookAt(orbit.tx, orbit.ty, orbit.tz);
  }

  function showHelpers(on) {
    if (grid) grid.visible = on;
    if (northPost) northPost.visible = on;
    if (!on) {
      if (ghost) ghost.visible = false;
      if (selectLines) selectLines.visible = false;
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
    if (kind === "lava") return [obj.x0, obj.y - 0.4, obj.z0, obj.x1, obj.y + 0.45, obj.z1];
    if (kind === "stair") return stairBounds(obj);
    if (kind === "flag") return [obj[0] - 0.25, obj[1], obj[2] - 0.25, obj[0] + 0.25, obj[1] + 1.45, obj[2] + 0.25];
    const y = obj.y || 0;
    return [obj.x - 0.45, y, obj.z - 0.45, obj.x + 0.45, y + 0.9, obj.z + 0.45];
  }

  function updateSelectBox() {
    if (!selectLines) return;
    const obj = piece(selected);
    if (!obj) {
      selectLines.visible = false;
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
  }

  function showGhost(box, color) {
    const sx = Math.max(0.08, box.x1 - box.x0);
    const sy = Math.max(0.08, box.y1 - box.y0);
    const sz = Math.max(0.08, box.z1 - box.z0);
    ghost.scale.set(sx, sy, sz);
    ghost.position.set((box.x0 + box.x1) * 0.5, (box.y0 + box.y1) * 0.5, (box.z0 + box.z1) * 0.5);
    ghost.material.color.setHex(color);
    ghost.visible = true;
  }

  function growSpan(a, b, min) {
    if (b - a >= min) return [a, b];
    const c = (a + b) * 0.5;
    return [c - min * 0.5, c + min * 0.5];
  }

  function floorBox(a, b) {
    const x = growSpan(Math.min(a.x, b.x), Math.max(a.x, b.x), 4);
    const z = growSpan(Math.min(a.z, b.z), Math.max(a.z, b.z), 4);
    return { mat: matName, x0: x[0], x1: x[1], z0: z[0], z1: z[1], y0: levelY - 0.4, y1: levelY };
  }

  function wallBox(a, b) {
    const alongX = Math.abs(b.x - a.x) >= Math.abs(b.z - a.z);
    const box = { mat: matName, y0: levelY - 0.02, y1: levelY + wallH };
    if (alongX) {
      const span = growSpan(Math.min(a.x, b.x), Math.max(a.x, b.x), 4);
      box.x0 = span[0];
      box.x1 = span[1];
      box.z0 = a.z - 0.5;
      box.z1 = a.z + 0.5;
    } else {
      const span = growSpan(Math.min(a.z, b.z), Math.max(a.z, b.z), 4);
      box.z0 = span[0];
      box.z1 = span[1];
      box.x0 = a.x - 0.5;
      box.x1 = a.x + 0.5;
    }
    return box;
  }

  function blockBox(a, b) {
    const x = growSpan(Math.min(a.x, b.x), Math.max(a.x, b.x), 2);
    const z = growSpan(Math.min(a.z, b.z), Math.max(a.z, b.z), 2);
    return { mat: matName, x0: x[0], x1: x[1], z0: z[0], z1: z[1], y0: levelY - 0.02, y1: levelY + blockH };
  }

  function lavaBox(a, b) {
    const x = growSpan(Math.min(a.x, b.x), Math.max(a.x, b.x), 3);
    const z = growSpan(Math.min(a.z, b.z), Math.max(a.z, b.z), 3);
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
    host.replace(world);
    pathCount = world.waypoints.length;
    if (grid) grid.position.y = levelY + 0.05;
    if (northPost) northPost.position.set(0, levelY + 1.3, -52);
    if (ghost) ghost.visible = false;
    updateSelectBox();
    updateCounts();
    if (JSON.stringify(doc.flags || []) !== flagsBefore) persist();
  }

  function mutate(fn) {
    undo.push(JSON.stringify(doc));
    if (undo.length > 50) undo.shift();
    redo = [];
    fn();
    persist();
    rebuild();
  }

  function swapDoc(next) {
    const i = lib.findIndex(function (m) { return m.id === next.id; });
    doc = next;
    if (i >= 0) lib[i] = doc;
    else lib.push(doc);
    selected = null;
    RA.registerCustom(doc);
    persist();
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
    tool = name;
    toolButtons.forEach(function (b) { b.classList.toggle("on", b.dataset.tool === name); });
    setStatus(HINT[name] || HINT.look);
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
    if (grid) grid.position.y = levelY + 0.05;
    if (northPost) northPost.position.set(0, levelY + 1.3, -52);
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
    if (lib.length >= 24) {
      setStatus("The forge keeps 24 maps. Delete one, then make another.");
      return;
    }
    lib.push(map);
    doc = map;
    selected = null;
    undo = [];
    redo = [];
    levelY = 0;
    fillForm();
    frameMap();
    persist();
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
      persist();
      if (wasLobby) host.setMap("foundry");
      closeForge();
      return;
    }
    doc = lib[0];
    if (wasLobby) host.setMap(doc.id);
    fillForm();
    frameMap();
    persist();
    rebuild();
  }

  function duplicate() {
    if (!doc) return;
    const copy = RA.normalizeForgeMap(JSON.parse(JSON.stringify(doc)));
    if (!copy) return;
    copy.id = newId();
    copy.title = cleanTitle(doc.title + " COPY");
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

  function ingestText(text) {
    let raw;
    try { raw = JSON.parse(text); } catch (err) {
      setStatus("That file is not a forge map.");
      return;
    }
    const map = RA.normalizeForgeMap(raw);
    if (!map || !map.boxes) {
      setStatus("That file is not a forge map.");
      return;
    }
    if (lib.some(function (m) { return m.id === map.id; })) map.id = newId();
    addMap(map);
    setStatus("Loaded " + map.title + ".");
  }

  function ingest64(b64) {
    try {
      const bin = atob(b64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      ingestText(new TextDecoder().decode(bytes));
    } catch (err) {
      setStatus("That file could not be read.");
    }
  }

  function openCopy() {
    if (nativePost({ type: "openMap" })) return;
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

  function pick(ev) {
    ndc(ev);
    raycaster.setFromCamera(pointer, host.camera());
    const root = host.worldGroup();
    if (!root) return null;
    const hits = raycaster.intersectObjects(root.children, true);
    for (let i = 0; i < hits.length; i++) {
      let node = hits[i].object;
      while (node) {
        if (node.userData && node.userData.forge) return node.userData.forge;
        node = node.parent;
      }
    }
    return null;
  }

  function stairCorner(x, z, dir) {
    const w = 2.2;
    if (dir === "+z" || dir === "-z") return { x: x - w * 0.5, z: z };
    return { x: x, z: z - w * 0.5 };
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
      const yaw = Math.hypot(x, z) < 1 ? 0 : Math.atan2(x, z);
      mutate(function () { doc.spawns.push({ x: x, y: levelY, z: z, yaw: yaw }); });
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
      mutate(function () { doc.lights.push({ x: x, y: levelY + Math.max(3, wallH - 0.4), z: z }); });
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

  function eraseHit(hit) {
    if (!hit) {
      setStatus("Click a floor, wall, item, or marker.");
      return;
    }
    const list = listFor(hit.kind);
    if (!list || list[hit.index] == null) return;
    const index = hit.index;
    mutate(function () { list.splice(index, 1); });
    selected = null;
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
      eraseHit(pick(ev));
      return;
    }
    if (tool === "select") {
      const hit = pick(ev);
      selected = hit;
      updateSelectBox();
      if (!hit) {
        setStatus("Nothing there. Click a piece.");
        return;
      }
      const obj = piece(hit);
      const y = hit.kind === "lava" ? obj.y : hit.kind === "flag" ? obj[1] : (obj.y != null ? obj.y : obj.y0);
      const p = planePoint(ev, y || levelY);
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
    const point = { x: snap(p.x), z: snap(p.z) };
    gesture = { kind: "draw", a: point, b: point, x: ev.clientX, y: ev.clientY };
    holdPointer(ev);
  }

  function onPointerMove(ev) {
    if (!open || !gesture) return;
    if (gesture.kind === "orbit") {
      const dx = ev.clientX - gesture.x;
      const dy = ev.clientY - gesture.y;
      gesture.x = ev.clientX;
      gesture.y = ev.clientY;
      orbit.yaw -= dx * 0.005;
      orbit.pitch = clamp(orbit.pitch + dy * 0.005, 0.15, 1.35);
      applyOrbit();
      return;
    }
    if (gesture.kind === "move") {
      const obj = piece(gesture.sel);
      if (!obj) return;
      const y = gesture.sel.kind === "lava" ? gesture.orig.y : gesture.sel.kind === "flag" ? gesture.orig[1] : (gesture.orig.y != null ? gesture.orig.y : gesture.orig.y0);
      const p = planePoint(ev, y || levelY);
      if (!p) return;
      const dx = snap(p.x) - gesture.sx;
      const dz = snap(p.z) - gesture.sz;
      if (!dx && !dz) return;
      gesture.moved = true;
      gesture.dx = dx;
      gesture.dz = dz;
      const next = shifted(gesture.orig, dx, dz);
      const b = boundsOf(gesture.sel.kind, next);
      showGhost({ x0: b[0], y0: b[1], z0: b[2], x1: b[3], y1: b[4], z1: b[5] }, 0xffe08a);
      return;
    }
    if (gesture.kind === "draw") {
      const p = planePoint(ev, levelY);
      if (!p) return;
      gesture.b = { x: snap(p.x), z: snap(p.z) };
      const box = draftBox(gesture.a, gesture.b);
      if (box) showGhost(box, GHOST_COLOR[tool] || 0x8fd0ff);
    }
  }

  function onPointerUp(ev) {
    if (!open || !gesture) return;
    const g = gesture;
    gesture = null;
    if (g.kind === "orbit") return;
    if (g.kind === "move") {
      if (g.moved) {
        const next = shifted(g.orig, g.dx || 0, g.dz || 0);
        selected = g.sel;
        mutate(function () {
          const list = listFor(g.sel.kind);
          list[g.sel.index] = next;
        });
      }
      return;
    }
    if (g.kind !== "draw") return;
    if (ghost) ghost.visible = false;
    const pointTool = tool === "stair" || tool === "spawn" || tool === "item" || tool === "pad" || tool === "light" || tool === "flag";
    const moved = Math.hypot(ev.clientX - g.x, ev.clientY - g.y);
    if (pointTool) {
      if (moved < 6) placePoint(g.a);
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
    mutate(function () {
      if (kind === "box" || kind === "stair") { obj.y0 += dy; obj.y1 += dy; }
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
    if (!obj || selected.kind !== "spawn") {
      setStatus("Select a spawn, then turn it.");
      return;
    }
    mutate(function () { obj.yaw = (obj.yaw || 0) + Math.PI / 2; });
  }

  function onKeyDown(ev) {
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
      KeyL: "lava", KeyG: "flag", KeyX: "erase",
    };
    if (toolKey[code]) {
      setTool(toolKey[code]);
      ev.preventDefault();
      return;
    }
    if (code === "BracketLeft") { setLevel(levelY - 1); ev.preventDefault(); return; }
    if (code === "BracketRight") { setLevel(levelY + 1); ev.preventDefault(); return; }
    if (code === "Escape") {
      ev.preventDefault();
      if (gesture) { gesture = null; if (ghost) ghost.visible = false; return; }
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
      const sin = Math.sin(orbit.yaw);
      const cos = Math.cos(orbit.yaw);
      const step = 16 * dt * (orbit.dist / 24);
      orbit.tx += ix * cos * step + iz * sin * step;
      orbit.tz += -ix * sin * step + iz * cos * step;
    }
    applyOrbit();
  }

  function makeHelpers() {
    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2();
    plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
    hitV = new THREE.Vector3();
    const scene = host.scene();

    grid = new THREE.GridHelper(96, 96, 0x5ce8ff, 0x23424c);
    [].concat(grid.material).forEach(function (m) {
      m.transparent = true;
      m.opacity = 0.35;
    });
    grid.visible = false;
    scene.add(grid);

    ghost = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshBasicMaterial({ color: 0x8fd0ff, transparent: true, opacity: 0.38, depthWrite: false })
    );
    ghost.visible = false;
    scene.add(ghost);

    const seed = new THREE.BoxGeometry(1, 1, 1);
    selectLines = new THREE.LineSegments(new THREE.EdgesGeometry(seed), new THREE.LineBasicMaterial({ color: 0x5ce8ff }));
    seed.dispose();
    selectLines.visible = false;
    scene.add(selectLines);

    northPost = new THREE.Mesh(new THREE.BoxGeometry(0.2, 2.6, 0.2), new THREE.MeshBasicMaterial({ color: 0x5ce8ff }));
    northPost.visible = false;
    scene.add(northPost);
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
      b.title = name === "darkSteel" ? "DARK STEEL" : name === "tealMetal" ? "TEAL" : name.toUpperCase();
      b.style.background = MAT_COLOR[name];
      b.addEventListener("click", function () {
        matName = name;
        markChoice(matButtons, "mat", matName);
        const obj = piece(selected);
        if (obj && (selected.kind === "box" || selected.kind === "stair") && obj.mat !== name) {
          mutate(function () { obj.mat = name; });
        }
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
      });
      launchRow.appendChild(b);
      launchButtons.push(b);
    });
    left.appendChild(launchRow);

    left.appendChild(el("div", "forge-k", "ITEM"));
    const items = el("div", "forge-items");
    RA.FORGE_ITEMS.forEach(function (name) {
      const b = btn("", ITEM_LABEL[name]);
      b.dataset.item = name;
      b.addEventListener("click", function () {
        itemType = name;
        markChoice(itemButtons, "item", itemType);
        const obj = piece(selected);
        if (obj && selected.kind === "pickup" && obj.type !== name) mutate(function () { obj.type = name; });
        else setTool("item");
      });
      items.appendChild(b);
      itemButtons.push(b);
    });
    left.appendChild(items);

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
      persist();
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
      persist();
    });
    right.appendChild(noteInput);

    right.appendChild(el("div", "forge-k", "LOOK"));
    const themes = el("div", "forge-row");
    ["foundry", "aether", "warehouse", "carrier"].forEach(function (name) {
      const b = btn("", name.toUpperCase());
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
    const saveB = btn("", "SAVE A COPY");
    const loadB = btn("", "LOAD A COPY");
    saveB.addEventListener("click", exportMap);
    loadB.addEventListener("click", openCopy);
    ioRow.appendChild(saveB);
    ioRow.appendChild(loadB);
    right.appendChild(ioRow);
    const file = el("input");
    file.id = "forge-file";
    file.type = "file";
    file.accept = "application/json,.json";
    file.className = "forge-file";
    file.addEventListener("change", function () {
      const f = file.files && file.files[0];
      file.value = "";
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () { ingestText(String(reader.result || "")); };
      reader.readAsText(f);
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
    byId("game-root").appendChild(shell);
    setTool("look");
  }

  function bindPointers() {
    const canvas = host.canvas();
    canvas.addEventListener("pointerdown", onPointerDown);
    canvas.addEventListener("pointermove", onPointerMove);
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
      persist();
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
    setTool(tool);
  }

  function closeForge() {
    if (!open) return;
    open = false;
    held = {};
    gesture = null;
    shell.classList.add("hidden");
    showHelpers(false);
    persist();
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
    persist();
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
    },
    open: openForge,
    frame: frame,
    list: function () { return lib.slice(); },
    ingest64: ingest64,
    label: labelOf,
  };
})(window.RA);
