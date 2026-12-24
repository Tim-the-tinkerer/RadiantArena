window.RA = window.RA || {};

(function (RA) {
  function hash(x, y) {
    const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
    return n - Math.floor(n);
  }
  function noise(x, y) {
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    return (
      (hash(xi, yi) * (1 - u) + hash(xi + 1, yi) * u) * (1 - v) +
      (hash(xi, yi + 1) * (1 - u) + hash(xi + 1, yi + 1) * u) * v
    );
  }
  function canvasTex(size, fn, aniso) {
    const c = document.createElement("canvas");
    c.width = c.height = size;
    const ctx = c.getContext("2d");
    const img = ctx.createImageData(size, size);
    const d = img.data;
    // Patterns are authored on a 128 grid. A larger canvas samples that same
    // pattern more finely, so the panels stay the same size on the wall.
    const basis = 128;
    const scale = size / basis;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const col = fn(x / scale, y / scale, basis);
        const i = (y * size + x) * 4;
        d[i] = col[0];
        d[i + 1] = col[1];
        d[i + 2] = col[2];
        d[i + 3] = col[3] == null ? 255 : col[3];
      }
    }
    ctx.putImageData(img, 0, 0);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.anisotropy = aniso || 8;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  }

  function metalPanels(size, base, accent, aniso) {
    return canvasTex(size, (x, y) => {
      const cell = 64;
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const lx = x - cx * cell;
      const ly = y - cy * cell;
      // Flat color per panel. Value noise is a different picture at each mip
      // level, so the surface swims as the camera moves.
      let v = 0.3 + hash(cx, cy) * 0.045;
      const edge = Math.min(lx, ly, cell - lx, cell - ly);
      const groove = Math.min(1, edge / 6);
      v *= 0.74 + 0.26 * groove;
      const d = Math.min(Math.hypot(lx - 10, ly - 10), Math.hypot(lx - (cell - 10), ly - 10));
      if (d < 7) {
        const t = 1 - d / 7;
        v += t * t * 0.07;
      }
      const rust = hash(cx + 5, cy - 2);
      const r = Math.min(255, base[0] * v + (rust > 0.84 ? accent[0] * 0.14 : 0));
      const g = Math.min(255, base[1] * v + (rust > 0.84 ? accent[1] * 0.08 : 0));
      const b = Math.min(255, base[2] * v);
      return [r, g, b];
    }, aniso);
  }

  function hazard(size, aniso) {
    return canvasTex(size, (x, y) => {
      const period = 36;
      const u = (x + y) / period;
      const frac = u - Math.floor(u);
      const stripe = (Math.floor(u) & 1) === 0;
      const edge = Math.min(frac, 1 - frac);
      const blend = Math.min(1, edge / 0.14);
      const dark = [34, 34, 36];
      const yellow = [198, 150, 36];
      const a = stripe ? yellow : dark;
      const b = stripe ? dark : yellow;
      return [
        a[0] * blend + b[0] * (1 - blend),
        a[1] * blend + b[1] * (1 - blend),
        a[2] * blend + b[2] * (1 - blend),
      ];
    }, aniso);
  }

  function concrete(size, aniso) {
    return canvasTex(size, (x, y) => {
      const cell = 64;
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const lx = x - cx * cell;
      const ly = y - cy * cell;
      let v = 98 + hash(cx, cy) * 12;
      const edge = Math.min(lx, ly, cell - lx, cell - ly);
      if (edge < 4) v *= 0.86 + 0.14 * (edge / 4);
      return [v, v * 0.98, v * 0.94];
    }, aniso);
  }

  function grate(size, aniso) {
    return canvasTex(size, (x, y) => {
      const g = 32;
      const bar = 8;
      const gx = x % g;
      const gy = y % g;
      const inset = Math.min(gx - bar, g - bar - gx, gy - bar, g - bar - gy);
      const barCol = [52, 58, 64];
      const hole = [12, 14, 16];
      const t = inset <= 0 ? 0 : Math.min(1, inset / 3);
      return [
        barCol[0] + (hole[0] - barCol[0]) * t,
        barCol[1] + (hole[1] - barCol[1]) * t,
        barCol[2] + (hole[2] - barCol[2]) * t,
      ];
    }, aniso);
  }

  function lava(size, aniso) {
    return canvasTex(size, (x, y) => {
      // One broad octave. A fine octave sparkles while this map scrolls.
      const n = noise(x / 48, y / 36);
      const t = n * n;
      const r = 48 + t * 200;
      const g = 10 + t * 72;
      const b = 6 + (1 - t) * 8;
      return [r, g, b];
    }, aniso);
  }

  function stone(size, aniso) {
    return canvasTex(size, (x, y) => {
      const cell = 40;
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const lx = x - cx * cell;
      const ly = y - cy * cell;
      let v = 100 + hash(cx, cy) * 16;
      const edge = Math.min(lx, ly, cell - lx, cell - ly);
      const mortar = Math.min(1, edge / 4);
      v *= 0.76 + 0.24 * mortar;
      return [v * 0.55, v * 0.72, v * 0.84];
    }, aniso);
  }

  function tealPanels(size, aniso) {
    return metalPanels(size, [70, 110, 130], [30, 80, 90], aniso);
  }

  // Broad patches only. Fine noise turns into a different picture at each mip
  // and the ground swims as the camera moves.
  function peat(size, aniso) {
    return canvasTex(size, (x, y) => {
      const cell = 36;
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const n = hash(cx, cy);
      const v = 0.86 + hash(cx + 8, cy - 3) * 0.22;
      let r = 58, g = 46, b = 30;
      if (n > 0.74) { r = 46; g = 82; b = 38; }
      else if (n < 0.18) { r = 24; g = 40; b = 36; }
      else if (hash(cx - 2, cy + 5) > 0.82) { r = 78; g = 58; b = 34; }
      return [r * v, g * v, b * v];
    }, aniso);
  }

  function bogWater(size, aniso) {
    return canvasTex(size, (x, y) => {
      const cell = 48;
      const cx = Math.floor(x / cell);
      const cy = Math.floor(y / cell);
      const n = hash(cx, cy);
      const v = 0.88 + hash(cx + 3, cy + 6) * 0.2;
      let r = 16, g = 42, b = 40;
      if (n > 0.7) { r = 36; g = 78; b = 48; }
      else if (n < 0.22) { r = 8; g = 24; b = 26; }
      return [r * v, g * v, b * v];
    }, aniso);
  }

  RA.mireTex = function (aniso) {
    return { peat: peat(256, aniso || 8), bog: bogWater(256, aniso || 8) };
  };

  RA.tiledBox = function (w, h, d, tile) {
    const g = new THREE.BoxGeometry(w, h, d);
    const uv = g.attributes.uv;
    const scales = [
      [d, h], [d, h],
      [w, d], [w, d],
      [w, h], [w, h],
    ];
    for (let f = 0; f < 6; f++) {
      for (let i = 0; i < 4; i++) {
        const idx = f * 4 + i;
        uv.setXY(idx, uv.getX(idx) * scales[f][0] / tile, uv.getY(idx) * scales[f][1] / tile);
      }
    }
    uv.needsUpdate = true;
    return g;
  };

  RA.createMaterials = function (renderer) {
    const cap = renderer && renderer.capabilities ? renderer.capabilities.getMaxAnisotropy() : 8;
    // 1 left floors and walls blurry on the slant and sparkling as you moved.
    const aniso = Math.min(16, cap || 8);
    const tex = 256;

    const steelMap = metalPanels(tex, [78, 92, 110], [140, 70, 30], aniso);
    const darkMap = metalPanels(tex, [36, 42, 52], [90, 50, 20], aniso);
    const rustMap = metalPanels(tex, [92, 48, 28], [180, 60, 20], aniso);
    const tealMap = tealPanels(tex, aniso);

    function std(map, extra) {
      extra = extra || {};
      // No polygon offset. The bias scales with slope, so floors and walls
      // crawled along every seam as the view moved.
      return new THREE.MeshLambertMaterial({
        map,
        color: extra.color != null ? extra.color : 0xffffff,
      });
    }

    const emissive = (color) => new THREE.MeshBasicMaterial({
      color,
    });

    const lavaMap = lava(tex, aniso);

    const outMats = {
      steel: std(steelMap),
      darkSteel: std(darkMap, { color: 0xb8c4d4 }),
      rust: std(rustMap),
      hazard: std(hazard(tex, aniso)),
      concrete: std(concrete(tex, aniso), { color: 0xd8d2c8 }),
      grate: std(grate(tex, aniso)),
      lava: new THREE.MeshLambertMaterial({
        map: lavaMap,
        emissive: 0xff5510,
        emissiveMap: lavaMap,
        emissiveIntensity: 1.2,
      }),
      tealMetal: std(tealMap, { color: 0xcfe8f2 }),
      stone: std(stone(tex, aniso)),
      goldTrim: emissive(0xf0c75e),
      emissiveCyan: emissive(0x5ce8ff),
      emissiveOrange: emissive(0xff7a30),
      emissiveGold: emissive(0xffe08a),
      glass: new THREE.MeshLambertMaterial({
        color: 0x6aa8c8,
        transparent: true,
        opacity: 0.45,
        depthWrite: true,
      }),
      black: new THREE.MeshLambertMaterial({ color: 0x0b0d12 }),
      trim: new THREE.MeshLambertMaterial({ color: 0x1c2430 }),
      wood: new THREE.MeshLambertMaterial({ color: 0x8a5a32 }),
      woodDark: new THREE.MeshLambertMaterial({ color: 0x5c3c22 }),
    };
    const names = Object.keys(outMats);
    for (let i = 0; i < names.length; i++) {
      if (RA.installShadowSoft) RA.installShadowSoft(outMats[names[i]]);
    }
    return outMats;
  };

  RA.weather = {
    time: { value: 0 },
    on: { value: 0 },
    wind: { value: new THREE.Vector2(0.92, 0.28) },
  };

  RA.makeSky = function (kind) {
    // The ray is rebuilt per pixel. Interpolating a coarse dome made the sun
    // wobble across facets as the camera turned.
    const geo = new THREE.SphereGeometry(180, 48, 32);
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      depthTest: true,
      uniforms: {
        kind: { value: kind === "aether-night" ? 5 : kind === "mire" ? 4 : kind === "carrier" ? 3 : kind === "warehouse" ? 2 : kind === "aether" ? 1 : 0 },
        invProjView: { value: new THREE.Matrix4() },
        resolution: { value: new THREE.Vector2(1, 1) },
        uTime: RA.weather.time,
        uWind: RA.weather.wind,
      },
      vertexShader: `
        void main() {
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform float kind;
        uniform mat4 invProjView;
        uniform vec2 resolution;
        uniform float uTime;
        uniform vec2 uWind;
        float raHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float raNoise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          f = f * f * (3.0 - 2.0 * f);
          float a = raHash(i);
          float b = raHash(i + vec2(1.0, 0.0));
          float c = raHash(i + vec2(0.0, 1.0));
          float d = raHash(i + vec2(1.0, 1.0));
          return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
        }
        void main() {
          vec2 ndc = (gl_FragCoord.xy / resolution) * 2.0 - 1.0;
          vec4 far = invProjView * vec4(ndc, 1.0, 1.0);
          vec3 dir = normalize(far.xyz / far.w - cameraPosition);
          float h = dir.y * 0.5 + 0.5;
          vec3 col;
          if (kind > 4.5) {
            vec3 horizon = vec3(0.05, 0.07, 0.12);
            vec3 midn = vec3(0.015, 0.02, 0.055);
            vec3 zenith = vec3(0.004, 0.005, 0.016);
            col = mix(horizon, midn, smoothstep(0.28, 0.55, h));
            col = mix(col, zenith, smoothstep(0.55, 1.0, h));
            vec3 cell = floor(dir * 48.0);
            vec3 fr = dir * 48.0 - cell;
            float n = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
            float star = step(0.985, n) * smoothstep(0.38, 0.06, length(fr - 0.5));
            col += vec3(0.75, 0.82, 1.0) * star * 0.55;
            vec3 moonDir = normalize(vec3(-8.0, 26.0, 10.0));
            float facing = max(dot(dir, moonDir), 0.0);
            float disc = smoothstep(0.993, 0.998, facing);
            float halo = smoothstep(0.94, 0.993, facing);
            col += vec3(0.94, 0.96, 1.0) * disc;
            col += vec3(0.28, 0.36, 0.58) * halo * 0.7;
            vec2 cuv = dir.xz / max(dir.y, 0.18) * 0.22 + uWind * uTime * 0.012;
            float cl = raNoise(cuv) * 0.55 + raNoise(cuv * 2.05) * 0.3 + raNoise(cuv * 4.1) * 0.15;
            cl = smoothstep(0.55, 0.82, cl) * smoothstep(0.04, 0.28, dir.y);
            cl *= 1.0 - smoothstep(0.9, 0.99, facing);
            col = mix(col, vec3(0.55, 0.62, 0.78), cl * 0.45);
          } else if (kind > 3.5) {
            vec3 horizon = vec3(0.62, 0.68, 0.52);
            vec3 midc = vec3(0.30, 0.42, 0.40);
            vec3 zenith = vec3(0.12, 0.18, 0.20);
            col = mix(horizon, midc, smoothstep(0.32, 0.58, h));
            col = mix(col, zenith, smoothstep(0.58, 1.0, h));
            float sun = pow(max(dot(dir, normalize(vec3(0.5, 0.28, 0.42))), 0.0), 40.0);
            col += vec3(1.0, 0.92, 0.72) * sun * 0.55;
            vec2 cuv = dir.xz / max(dir.y, 0.18) * 0.22 + uWind * uTime * 0.015;
            float cl = raNoise(cuv) * 0.55 + raNoise(cuv * 2.05) * 0.3 + raNoise(cuv * 4.1) * 0.15;
            cl = smoothstep(0.5, 0.8, cl) * smoothstep(0.05, 0.3, dir.y);
            cl *= 1.0 - sun;
            col = mix(col, vec3(0.78, 0.82, 0.76), cl * 0.75);
          } else if (kind > 2.5) {
            col = vec3(0.004, 0.006, 0.014);
            float neb = sin(dir.x * 2.4 + dir.z * 1.7) * sin(dir.y * 1.8 + dir.x);
            col += vec3(0.07, 0.03, 0.11) * smoothstep(0.15, 0.85, neb) * 0.45;
            col += vec3(0.03, 0.05, 0.1) * pow(max(-dir.z, 0.0), 3.0) * 0.35;
            vec3 cell = floor(dir * 42.0);
            vec3 fr = dir * 42.0 - cell;
            float n = fract(sin(dot(cell, vec3(127.1, 311.7, 74.7))) * 43758.5453);
            float star = step(0.975, n) * smoothstep(0.42, 0.08, length(fr - 0.5));
            col += vec3(0.85, 0.92, 1.0) * star;
          } else if (kind > 1.5) {
            vec3 low = vec3(0.62, 0.48, 0.36);
            vec3 mid = vec3(0.30, 0.38, 0.46);
            vec3 zenith = vec3(0.07, 0.09, 0.13);
            col = mix(low, mid, smoothstep(0.34, 0.58, h));
            col = mix(col, zenith, smoothstep(0.58, 1.0, h));
            float lamp = pow(max(dot(dir, normalize(vec3(-0.25, 0.08, -0.55))), 0.0), 28.0);
            col += vec3(1.0, 0.74, 0.42) * lamp * 0.45;
          } else if (kind > 0.5) {
            vec3 horizon = vec3(0.95, 0.48, 0.22);
            vec3 mid = vec3(0.18, 0.22, 0.55);
            vec3 zenith = vec3(0.02, 0.03, 0.10);
            col = mix(horizon, mid, smoothstep(0.42, 0.62, h));
            col = mix(col, zenith, smoothstep(0.62, 1.0, h));
            float sun = pow(max(dot(dir, normalize(vec3(0.45, 0.15, 0.7))), 0.0), 64.0);
            col += vec3(1.0, 0.74, 0.38) * sun;
            vec2 cuv = dir.xz / max(dir.y, 0.18) * 0.22 + uWind * uTime * 0.015;
            float cl = raNoise(cuv) * 0.55 + raNoise(cuv * 2.05) * 0.3 + raNoise(cuv * 4.1) * 0.15;
            cl = smoothstep(0.48, 0.78, cl) * smoothstep(0.06, 0.32, dir.y);
            cl *= 1.0 - sun;
            col = mix(col, vec3(1.0, 0.78, 0.58), cl * 0.82);
          } else {
            vec3 low = vec3(0.18, 0.07, 0.03);
            vec3 high = vec3(0.03, 0.035, 0.05);
            col = mix(low, high, h);
            col += vec3(0.12, 0.04, 0.01) * pow(1.0 - h, 3.0);
          }
          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.renderOrder = -10;
    mesh.frustumCulled = false;
    mesh.onBeforeRender = function (renderer, scene, camera) {
      mat.uniforms.invProjView.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
      const size = renderer.getDrawingBufferSize(mat.uniforms.resolution.value);
      if (size.x < 1 || size.y < 1) mat.uniforms.resolution.value.set(1, 1);
      RA.weather.time.value = performance.now() * 0.001;
      RA.weather.on.value = (kind === "aether" || kind === "aether-night" || kind === "mire") ? 1 : 0;
    };
    return mesh;
  };

  // Dust streaks for an open sky. They do not push the player.
  RA.makeWeather = function (kind) {
    const wind = RA.weather.wind.value;
    const w = new THREE.Vector3(wind.x, 0, wind.y).normalize();
    const side = new THREE.Vector3(-w.z, 0, w.x);
    const wide = kind === "mire";
    const count = wide ? 64 : 42;
    const positions = new Float32Array(count * 18);
    const seeds = new Float32Array(count * 6);
    const reachX = wide ? 80 : 50;
    const reachZ = wide ? 68 : 38;
    let v = 0;
    for (let i = 0; i < count; i++) {
      const seed = Math.random();
      const origin = new THREE.Vector3(
        (Math.random() - 0.5) * reachX,
        (wide ? 1.15 : 0.45) + Math.random() * (wide ? 3.4 : 2.8),
        (Math.random() - 0.5) * reachZ
      );
      const len = 1.2 + Math.random() * 1.5;
      const half = 0.02 + Math.random() * 0.018;
      const a = origin.clone().addScaledVector(side, half);
      const b = origin.clone().addScaledVector(side, -half);
      const c = b.clone().addScaledVector(w, len);
      const d = a.clone().addScaledVector(w, len);
      c.y += 0.05;
      d.y += 0.05;
      const tris = [a, b, d, b, c, d];
      for (let k = 0; k < 6; k++) {
        positions[v * 3] = tris[k].x;
        positions[v * 3 + 1] = tris[k].y;
        positions[v * 3 + 2] = tris[k].z;
        seeds[v] = seed;
        v++;
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("aSeed", new THREE.BufferAttribute(seeds, 1));
    const mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: RA.weather.time,
        uWind: RA.weather.wind,
        uSpan: { value: wide ? 110 : 72 },
        uTint: { value: new THREE.Color(wide ? 0xc5d2bc : kind === "aether-night" ? 0xb9c7e4 : 0xffd6a3) },
        uFar: { value: wide ? 72 : 46 },
      },
      vertexShader: `
        attribute float aSeed;
        uniform float uTime;
        uniform vec2 uWind;
        uniform float uSpan;
        varying float vDist;
        void main() {
          vec3 p = position;
          vec2 dir = normalize(uWind);
          vec2 across = vec2(-dir.y, dir.x);
          vec2 xz = vec2(p.x, p.z);
          float s = dot(xz, dir);
          float t = dot(xz, across);
          s += fract(aSeed + uTime * 0.02) * uSpan;
          s = mod(s + uSpan * 0.5, uSpan) - uSpan * 0.5;
          xz = dir * s + across * t;
          p.x = xz.x;
          p.z = xz.y;
          p.y += sin(uTime * 0.8 + aSeed * 14.0) * 0.1;
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vDist = length(mv.xyz);
          gl_Position = projectionMatrix * mv;
        }
      `,
      fragmentShader: `
        uniform vec3 uTint;
        uniform float uFar;
        varying float vDist;
        void main() {
          float a = 0.26 * smoothstep(uFar, uFar * 0.28, vDist);
          gl_FragColor = vec4(uTint, a);
        }
      `,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.frustumCulled = false;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.raycast = function () {};
    mesh.renderOrder = 2;
    return mesh;
  };
})(window.RA);
