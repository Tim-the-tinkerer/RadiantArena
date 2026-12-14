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

    return {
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
    };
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
        kind: { value: kind === "carrier" ? 3 : kind === "warehouse" ? 2 : kind === "aether" ? 1 : 0 },
        invProjView: { value: new THREE.Matrix4() },
        resolution: { value: new THREE.Vector2(1, 1) },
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
        void main() {
          vec2 ndc = (gl_FragCoord.xy / resolution) * 2.0 - 1.0;
          vec4 far = invProjView * vec4(ndc, 1.0, 1.0);
          vec3 dir = normalize(far.xyz / far.w - cameraPosition);
          float h = dir.y * 0.5 + 0.5;
          vec3 col;
          if (kind > 2.5) {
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
    };
    return mesh;
  };
})(window.RA);
