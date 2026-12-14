window.RA = window.RA || {};

(function (RA) {
  const steel = 0x658095;
  const frame = 0x394b5d;
  const inset = 0x16242f;
  const amber = 0xffad53;
  const cyan = 0x80d9f5;
  const green = 0xa5ded1;
  const paint = 0xb4843b;
  const lettering = 'Menlo, "DejaVu Sans Mono", monospace';
  const lit = new THREE.MeshLambertMaterial({ color: 0xffffff });
  const unlit = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const panelMaterials = new Map();

  // A related set of instruments and wayfinding plates, drawn once per app session.
  function panelMaterial(title, subtitle, accent, schematic) {
    const cached = panelMaterials.get(title);
    if (cached) return cached;

    const canvas = document.createElement("canvas");
    canvas.width = schematic ? 1024 : 512;
    canvas.height = schematic ? 256 : 128;
    const g = canvas.getContext("2d");
    const w = canvas.width, h = canvas.height;
    g.fillStyle = "#09121d";
    g.fillRect(0, 0, w, h);
    g.strokeStyle = "#314858";
    g.lineWidth = 4;
    g.strokeRect(4, 4, w - 8, h - 8);
    g.fillStyle = accent;
    g.fillRect(14, 14, 7, h - 28);
    g.font = (schematic ? "bold 30px " : "bold 39px ") + lettering;
    g.fillText(title, 36, schematic ? 48 : 59);
    g.fillStyle = "#adc1ce";
    g.font = "20px " + lettering;
    g.fillText(subtitle, 36, schematic ? 80 : 93);
    if (schematic) {
      // Recognizable top-down ship outline and the three primary stations.
      g.strokeStyle = "#263b4c";
      g.lineWidth = 1;
      for (let x = 48; x <= 976; x += 32) {
        g.beginPath();
        g.moveTo(x, 104);
        g.lineTo(x, 226);
        g.stroke();
      }
      for (let y = 108; y <= 228; y += 24) {
        g.beginPath();
        g.moveTo(48, y);
        g.lineTo(976, y);
        g.stroke();
      }
      g.strokeStyle = accent;
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(82, 127);
      g.lineTo(809, 127);
      g.lineTo(932, 155);
      g.lineTo(932, 176);
      g.lineTo(809, 203);
      g.lineTo(82, 203);
      g.closePath();
      g.stroke();
      g.strokeRect(98, 148, 128, 34);
      g.strokeRect(442, 138, 154, 54);
      g.strokeRect(766, 148, 106, 34);
      g.fillStyle = "#8ecce1";
      g.font = "16px " + lettering;
      g.fillText("ENGINEERING", 100, 223);
      g.fillText("SHUTTLE BAY", 455, 223);
      g.fillText("COMMAND", 782, 223);
      g.fillStyle = "#ebad5f";
      g.fillRect(110, 157, 26, 16);
      g.fillRect(450, 144, 28, 16);
      g.fillStyle = accent;
      g.fillRect(836, 154, 24, 20);
    }
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    const material = new THREE.MeshBasicMaterial({ map: texture });
    panelMaterials.set(title, material);
    return material;
  }

  function addPanel(group, title, subtitle, accent, x, y, z, w, h, angle, schematic = false) {
    const panel = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      panelMaterial(title, subtitle, accent, schematic)
    );
    panel.position.set(x, y, z);
    panel.rotation.y = angle;
    group.add(panel);
  }

  // Group repeated hardware into a few draw calls per section. Geometry is
  // strictly visual and never enters the solid or waypoint arrays.
  function section(parent, name) {
    const group = new THREE.Group();
    group.name = name;
    parent.add(group);
    const hardware = [], signals = [], pipes = [];
    function box(color, x, y, z, w, h, d) {
      hardware.push([color, x, y, z, w, h, d, 0, 0]);
    }
    function signal(color, x, y, z, w, h, d) {
      signals.push([color, x, y, z, w, h, d, 0, 0]);
    }
    function pipe(color, x, y, z, radius, length, axis) {
      pipes.push([color, x, y, z, radius, length, radius,
        axis === "z" ? Math.PI / 2 : 0, axis === "x" ? Math.PI / 2 : 0]);
    }
    function finish() {
      function batch(items, geometry, material) {
        const mesh = new THREE.InstancedMesh(geometry, material, items.length);
        const transform = new THREE.Object3D();
        const color = new THREE.Color();
        items.forEach(([tint, x, y, z, w, h, d, rx, rz], index) => {
          transform.position.set(x, y, z);
          transform.scale.set(w, h, d);
          transform.rotation.set(rx, 0, rz);
          transform.updateMatrix();
          mesh.setMatrixAt(index, transform.matrix);
          mesh.setColorAt(index, color.setHex(tint));
        });
        mesh.computeBoundingSphere();
        group.add(mesh);
      }
      if (hardware.length) batch(hardware, new THREE.BoxGeometry(1, 1, 1), lit);
      if (signals.length) batch(signals, new THREE.BoxGeometry(1, 1, 1), unlit);
      if (pipes.length) batch(pipes, new THREE.CylinderGeometry(1, 1, 1, 10), lit);
    }
    return { group, box, signal, pipe, finish };
  }

  function engineering(parent) {
    const { group, box, signal, pipe, finish } = section(parent, "Engineering details");
    addPanel(group, "ENGINEERING", "DECK 01 / REACTOR ACCESS", "#ffad53",
      0, 4.25, -43.56, 4.1, 1.06, 0);
    addPanel(group, "REACTOR CORE", "KEEP CLEAR OF THE CORE", "#ffad53",
      0, 4.25, -44.04, 4.2, 1.08, Math.PI);
    for (const side of [-1, 1]) {
      for (const x of [9.8, 11.1]) {
        pipe(steel, side * x, 4.35, -58.8, 0.24, 24.4, "z");
        for (const z of [-69.5, -64.5, -58.8, -53.1, -48.1]) {
          pipe(frame, side * x, 4.35, z, 0.34, 0.24, "z");
        }
      }
      for (const z of [-69.5, -48.1]) {
        pipe(steel, side * 15.55, 4.35, z, 0.26, 9.1, "x");
        pipe(steel, side * 20.1, 3.41, z, 0.26, 1.9, "y");
        signal(amber, side * 20.1, 3.83, z + 0.25, 0.2, 0.15, 0.08);
      }
      for (const z of [-66.5, -58.5, -51.5]) {
        box(frame, side * 21.46, 2.65, z, 0.26, 1.45, 4.3);
        box(inset, side * 21.31, 2.65, z, 0.08, 1.16, 3.84);
        for (let slat = 0; slat < 6; slat++) {
          box(steel, side * 21.247, 2.22 + slat * 0.17, z, 0.06, 0.055, 3.58);
        }
        signal(amber, side * 21.227, 3.12, z, 0.035, 0.08, 3.7);
      }
      for (const z of [-63.8, -61.3, -58.8, -56.3]) {
        signal(paint, side * 4.92, 0.019, z, 0.14, 0.016, 1.75);
      }
    }
    finish();
  }

  function command(parent) {
    const { group, box, signal, finish } = section(parent, "Command details");
    addPanel(group, "COMMAND", "UPPER DECK / FORWARD", "#80d9f5",
      0, 9.22, 50.36, 5.2, 1.22, Math.PI);
    box(frame, 0, 6.57, 74.26, 13.1, 1.82, 0.22);
    addPanel(group, "CARRIER / SHIP SYSTEMS", "DECK OVERVIEW", "#80d9f5",
      0, 6.57, 74.13, 12.75, 1.66, Math.PI, true);
    for (const side of [-1, 1]) {
      for (const z of [56.5, 61.8, 67.2, 72.6]) {
        box(frame, side * 21.47, 7.65, z, 0.24, 2.55, 4.5);
        box(inset, side * 21.32, 7.73, z, 0.085, 1.66, 3.9);
        signal(cyan, side * 21.245, 8.37, z, 0.04, 0.055, 3.48);
        for (let cell = 0; cell < 4; cell++) {
          const offset = (cell - 1.5) * 0.76;
          signal(cell === 3 ? amber : green, side * 21.245, 7.42 + cell * 0.17,
            z + offset, 0.04, 0.075, 0.47);
          box(steel, side * 21.255, 7.08, z + offset, 0.06, 0.08, 0.38);
        }
      }
      for (const z of [54, 61.5, 69]) {
        box(frame, side * 10.2, 9.95, z, 8.3, 0.34, 0.58);
        signal(cyan, side * 10.2, 9.75, z, 7.5, 0.06, 0.16);
      }
      signal(0x477f93, side * 10.4, 5.219, 70.2, 0.10, 0.016, 6.8);
    }
    finish();
  }

  function shuttleBay(parent) {
    const { group, box, signal, finish } = section(parent, "Shuttle bay details");
    addPanel(group, "SHUTTLE BAY", "KEEP THE LAUNCH LANE CLEAR", "#ffad53",
      -18.95, 2.35, 1.96, 4.8, 1.13, Math.PI);
    addPanel(group, "BAY CONTROL", "FORCE FIELD OVERRIDE", "#80d9f5",
      -5.4, 2.52, -15.95, 3.22, 0.82, 0);
    for (const z of [-14.7, -6.1, -3.4]) {
      box(frame, -15.1, 4.61, z, 10.3, 0.36, 0.49);
      signal(amber, -15.1, 4.397, z, 8.6, 0.06, 0.17);
    }
    for (const z of [-12.6, -7.38]) {
      for (let x = -19.7; x <= -10; x += 1.6) {
        signal(paint, x, 0.019, z, 1.12, 0.016, 0.14);
      }
    }
    // Painted arrowheads point from the shuttle toward the field.
    for (const x of [-19.2, -15.9, -12.6]) {
      for (const side of [-1, 1]) {
        for (let step = 0; step < 4; step++) {
          signal(paint, x + step * 0.2, 0.023, -5 + side * (step + 0.5) * 0.19,
            0.16, 0.016, 0.16);
        }
      }
    }
    finish();
  }

  function serviceDecks(parent) {
    const { group, box, signal, finish } = section(parent, "Deck and corridor details");
    addPanel(group, "CREW QUARTERS", "DECK 02 / PORT", "#a5ded1",
      -2.16, 9.03, -2, 3.08, 0.77, Math.PI / 2);
    addPanel(group, "SERVICE DECK", "DECK 01 / FRAME 24", "#80d9f5",
      2.16, 3.96, 22, 3.12, 0.81, -Math.PI / 2);
    addPanel(group, "AFT STORES", "DECK 01 / STARBOARD", "#ffad53",
      2.16, 3.96, -36, 3.05, 0.78, -Math.PI / 2);

    const lower = [[-32.9, -27], [-20, -15], [-7, -3], [3.4, 14.2], [30.9, 40.9], [46.8, 55.4]];
    const upper = [[-22, -8], [6.9, 14.7], [28.9, 31.5], [36.8, 47.5]];
    for (const [runs, y, glow] of [[lower, 1.1, amber], [upper, 6.25, cyan]]) {
      for (const [start, end] of runs) {
        for (const side of [-1, 1]) {
          const z = (start + end) / 2;
          box(frame, side * 2.15, y, z, 0.10, 0.27, end - start);
          signal(glow, side * 2.089, y + 0.078, z, 0.024, 0.048, end - start - 0.2);
        }
      }
    }
    for (const side of [-1, 1]) {
      for (const z of [-25, -16.5, -4.5, 10, 18, 29, 40, 47]) {
        box(frame, side * 21.46, 7.64, z, 0.26, 2.74, 3.9);
        box(inset, side * 21.32, 7.54, z, 0.08, 2.26, 3.56);
        for (const offset of [-0.81, 0.81]) {
          box(steel, side * 21.255, 7.54, z + offset, 0.06, 2.04, 1.46);
          signal(green, side * 21.223, 8.3, z + offset, 0.035, 0.06, 1.15);
          box(frame, side * 21.218, 7.51, z + offset + 0.38, 0.05, 0.46, 0.09);
        }
      }
    }
    finish();
  }

  RA.addCarrierDetails = function (world) {
    const details = new THREE.Group();
    details.name = "Carrier interior detail";
    world.group.add(details);
    engineering(details);
    command(details);
    shuttleBay(details);
    serviceDecks(details);
  };
})(window.RA);
