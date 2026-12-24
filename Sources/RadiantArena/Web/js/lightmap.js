/* Baked light maps for static arena boxes, plus a soft floor on the
   realtime sun shadow. The texture multiplies the sun, sky, and fill.
   Sun occlusion is the shadow map. This bake keeps lamps and contact
   occlusion. Ratios above 1 are stored against PEAK. */
(function (RA) {
  const ATLAS = 1024;
  const TEXEL = 1.15;
  const PEAK = 2.6;
  let shadowFloor = 0.38;
  const AO = [
    [0.4, 0.86, 0.22],
    [-0.48, 0.78, 0.28],
    [0.12, 0.72, -0.62],
    [-0.33, 0.88, -0.18],
    [0.62, 0.68, -0.22],
  ];
  for (let i = 0; i < AO.length; i++) {
    const d = AO[i];
    const len = Math.hypot(d[0], d[1], d[2]) || 1;
    d[0] /= len;
    d[1] /= len;
    d[2] /= len;
  }

  // getShadow returns 0 in shade. Lift that so a ceiling does not black out a deck.
  const SHADOW_RETURN = "#endif\n\t\t}\n\t\treturn shadow;\n\t}\n\tvec2 cubeToUV";
  RA.shadowFloor = { value: 0.4 };

  function softenShadow(shader) {
    const chunk = THREE.ShaderChunk && THREE.ShaderChunk.shadowmap_pars_fragment;
    if (!chunk || chunk.indexOf(SHADOW_RETURN) < 0) return;
    if (shader.fragmentShader.indexOf("#include <shadowmap_pars_fragment>") < 0) return;
    const body = chunk.replace(
      SHADOW_RETURN,
      "#endif\n\t\t}\n\t\treturn mix(uRaShadowFloor, 1.0, shadow);\n\t}\n\tvec2 cubeToUV"
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <shadowmap_pars_fragment>",
      "uniform float uRaShadowFloor;\n" + body
    );
    shader.uniforms.uRaShadowFloor = RA.shadowFloor;
  }

  const CLOUD_FN = [
    "float raHash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}",
    "float raNoise(vec2 p){",
    "\tvec2 i=floor(p); vec2 f=fract(p); f=f*f*(3.0-2.0*f);",
    "\tfloat a=raHash(i); float b=raHash(i+vec2(1.0,0.0));",
    "\tfloat c=raHash(i+vec2(0.0,1.0)); float d=raHash(i+vec2(1.0,1.0));",
    "\treturn mix(mix(a,b,f.x),mix(c,d,f.x),f.y);",
    "}",
    "float raCloud(vec2 xz){",
    "\tvec2 p=xz*0.035+uRaWind*uRaTime*0.012;",
    "\tfloat n=raNoise(p)*0.55+raNoise(p*2.05)*0.3+raNoise(p*4.1)*0.15;",
    "\treturn smoothstep(0.46,0.74,n);",
    "}",
  ].join("\n");

  function injectAfterDefine(src, header) {
    const nl = src.indexOf("\n");
    if (nl < 0) return header + src;
    return src.slice(0, nl + 1) + header + src.slice(nl + 1);
  }

  // Open-sky cloud shadows. The uniform is 0 on a roofed map, so the multiply stays off.
  function dressWeather(shader) {
    if (shader.fragmentShader.indexOf("uRaWeather") >= 0) return;
    const out = "vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;";
    shader.vertexShader = injectAfterDefine(shader.vertexShader, "varying vec3 raWorldPos;\nvarying vec3 raWorldN;\n");
    shader.vertexShader = shader.vertexShader.replace(
      "#include <project_vertex>",
      "#include <project_vertex>\n\traWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\n\traWorldN = normalize(mat3(modelMatrix) * objectNormal);"
    );
    shader.fragmentShader = injectAfterDefine(
      shader.fragmentShader,
      "uniform float uRaWeather;\nuniform float uRaTime;\nuniform vec2 uRaWind;\nvarying vec3 raWorldPos;\nvarying vec3 raWorldN;\n" + CLOUD_FN + "\n"
    );
    if (shader.fragmentShader.indexOf(out) >= 0) {
      shader.fragmentShader = shader.fragmentShader.replace(
        out,
        "if (uRaWeather > 0.5 && raWorldN.y > 0.35) {\n" +
        "\tfloat raShade = raCloud(raWorldPos.xz);\n" +
        "\treflectedLight.directDiffuse *= mix(1.0, 0.62, raShade);\n" +
        "}\n" + out
      );
    }
    shader.uniforms.uRaWeather = RA.weather.on;
    shader.uniforms.uRaTime = RA.weather.time;
    shader.uniforms.uRaWind = RA.weather.wind;
  }

  RA.installShadowSoft = function (mat) {
    if (!mat || mat.isShaderMaterial || mat.isMeshBasicMaterial || mat.userData.raShadow) return;
    mat.userData.raShadow = 1;
    const prev = mat.onBeforeCompile;
    mat.onBeforeCompile = function (shader, renderer) {
      if (prev && prev !== mat.onBeforeCompile) prev.call(this, shader, renderer);
      softenShadow(shader);
      if (RA.weather) dressWeather(shader);
    };
  };

  function patch(mat) {
    mat.lightMapIntensity = PEAK;
    mat.userData.raShadow = 1;
    mat.onBeforeCompile = function (shader) {
      const maps = "#include <lights_fragment_maps>";
      const out = "vec3 outgoingLight = reflectedLight.directDiffuse + reflectedLight.indirectDiffuse + totalEmissiveRadiance;";
      let src = shader.fragmentShader;
      softenShadow(shader);
      if (RA.weather) dressWeather(shader);
      src = shader.fragmentShader;
      if (src.indexOf(maps) < 0 || src.indexOf(out) < 0) return;
      shader.fragmentShader = src.replace(
        maps,
        "#if defined( RE_IndirectDiffuse )\n#endif"
      ).replace(
        out,
        "#ifdef USE_LIGHTMAP\n" +
        "\tvec3 raLit = texture2D( lightMap, vLightMapUv ).rgb * lightMapIntensity;\n" +
        "\treflectedLight.directDiffuse *= raLit;\n" +
        "\treflectedLight.indirectDiffuse *= raLit;\n" +
        "#endif\n" +
        out
      );
    };
    mat.customProgramCacheKey = function () { return "ra-lightmap-5"; };
  }

  function hexRgb(hex) {
    return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
  }

  function clampRatio(v) {
    if (v < shadowFloor) return shadowFloor;
    if (v > PEAK) return PEAK;
    return v;
  }

  function byte(v) {
    return Math.max(0, Math.min(255, Math.round(v / PEAK * 255)));
  }

  RA.releaseLightMap = function (world) {
    const baked = world && world.lightMap;
    if (!baked) return;
    if (baked.texture) baked.texture.dispose();
    const mats = baked.materials || [];
    for (let i = 0; i < mats.length; i++) mats[i].dispose();
    world.lightMap = null;
  };

  RA.bakeLightMap = function (world) {
    if (!world || !world.group || !world.env) return null;
    RA.releaseLightMap(world);
    const env = world.env;
    const L = new THREE.Vector3(env.dirPos[0], env.dirPos[1], env.dirPos[2]).normalize();
    const sky = hexRgb(env.hemiSky);
    const ground = hexRgb(env.hemiGround);
    const sunCol = hexRgb(env.dir);
    // game.js keeps these intensities. Ambient color is 0x5a6880.
    const amb = hexRgb(0x5a6880);
    amb[0] *= 0.55;
    amb[1] *= 0.55;
    amb[2] *= 0.55;
    const hemiI = 1.05;
    const dirI = 1.35;
    const sunUp = Math.max(0, L.y);
    const open = [
      amb[0] + hemiI * sky[0] + dirI * sunUp * sunCol[0],
      amb[1] + hemiI * sky[1] + dirI * sunUp * sunCol[1],
      amb[2] + hemiI * sky[2] + dirI * sunUp * sunCol[2],
    ];
    shadowFloor = 0.38;
    const lights = world.lights || [];
    let bulbs = [];
    const solids = world.solids || [];
    const pack = { x: 2, y: 2, row: 2 };
    const clones = new Map();
    const cloned = [];
    const v = new THREE.Vector3();
    const n = new THREE.Vector3();
    const mid = new THREE.Vector3();
    const center = new THREE.Vector3();
    const p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    const rayO = new THREE.Vector3();
    const rayD = new THREE.Vector3();
    const aoT = new THREE.Vector3();
    const aoB = new THREE.Vector3();
    let skipped = 0;

    function frozen(mesh) {
      if (mesh.matrixAutoUpdate !== false) return false;
      let parent = mesh.parent;
      while (parent && parent !== world.group) {
        if (parent.matrixAutoUpdate !== false) return false;
        parent = parent.parent;
      }
      return true;
    }

    function shelf(w, h) {
      if (pack.x + w > ATLAS - 1) {
        pack.x = 2;
        pack.y = pack.row;
      }
      if (pack.y + h > ATLAS - 1) return null;
      const rect = { x: pack.x, y: pack.y, w: w, h: h };
      pack.x += w;
      pack.row = Math.max(pack.row, pack.y + h);
      return rect;
    }

    function occluded(origin, dir, reach) {
      // Skip a solid the sample is already inside, then keep looking.
      const hit = RA.raycastWorld(origin, dir, reach, solids, 0.08);
      return !!(hit && hit.dist < reach - 0.05);
    }

    function aoAt(pos, normal) {
      if (Math.abs(normal.y) > 0.92) aoT.set(1, 0, 0);
      else aoT.set(0, 1, 0);
      aoT.cross(normal).normalize();
      aoB.crossVectors(normal, aoT);
      let hit = 0;
      for (let i = 0; i < AO.length; i++) {
        const d = AO[i];
        rayD.copy(aoT).multiplyScalar(d[0]).addScaledVector(normal, d[1]).addScaledVector(aoB, d[2]);
        rayO.copy(pos).addScaledVector(normal, 0.14);
        if (occluded(rayO, rayD, 1.35)) hit++;
      }
      return 1 - (hit / AO.length) * 0.4;
    }

    function shade(pos, normal) {
      const nd = Math.max(0, normal.dot(L));
      const ao = aoAt(pos, normal);
      const hemiT = normal.y * 0.5 + 0.5;
      const hemi = [
        ground[0] + (sky[0] - ground[0]) * hemiT,
        ground[1] + (sky[1] - ground[1]) * hemiT,
        ground[2] + (sky[2] - ground[2]) * hemiT,
      ];
      let lr = 0, lg = 0, lb = 0;
      for (let i = 0; i < bulbs.length; i++) {
        const bulb = bulbs[i];
        rayD.set(bulb.x - pos.x, bulb.y - pos.y, bulb.z - pos.z);
        const dist = rayD.length();
        if (dist < 0.3 || dist > 34) continue;
        rayD.multiplyScalar(1 / dist);
        const facing = Math.max(0, normal.dot(rayD));
        if (facing < 0.02) continue;
        rayO.copy(pos).addScaledVector(normal, 0.18);
        if (occluded(rayO, rayD, dist)) continue;
        let w = facing * bulb.power / (1 + (dist / bulb.scale) * (dist / bulb.scale));
        if (dist > 24) w *= (34 - dist) / 10;
        lr += w * bulb.rgb[0];
        lg += w * bulb.rgb[1];
        lb += w * bulb.rgb[2];
      }
      return [
        clampRatio((amb[0] + hemiI * hemi[0] + dirI * nd * sunCol[0]) / open[0] * ao + lr),
        clampRatio((amb[1] + hemiI * hemi[1] + dirI * nd * sunCol[1]) / open[1] * ao + lg),
        clampRatio((amb[2] + hemiI * hemi[2] + dirI * nd * sunCol[2]) / open[2] * ao + lb),
      ];
    }

    function paint(rect, corners, normal) {
      const x0 = rect.x + 1, y0 = rect.y + 1;
      const w = rect.w - 2, h = rect.h - 2;
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const u = (x + 0.5) / w;
          const vv = (y + 0.5) / h;
          const a = 1 - u, b = 1 - vv;
          v.set(0, 0, 0);
          v.addScaledVector(corners[0], a * b);
          v.addScaledVector(corners[1], u * b);
          v.addScaledVector(corners[2], a * vv);
          v.addScaledVector(corners[3], u * vv);
          const col = shade(v, normal);
          const i = ((y0 + y) * ATLAS + (x0 + x)) * 4;
          data[i] = byte(col[0]);
          data[i + 1] = byte(col[1]);
          data[i + 2] = byte(col[2]);
          data[i + 3] = 255;
        }
      }
      for (let y = rect.y; y < rect.y + rect.h; y++) {
        for (let x = rect.x; x < rect.x + rect.w; x++) {
          const sx = Math.max(x0, Math.min(x0 + w - 1, x));
          const sy = Math.max(y0, Math.min(y0 + h - 1, y));
          if (sx === x && sy === y) continue;
          const si = (sy * ATLAS + sx) * 4;
          const di = (y * ATLAS + x) * 4;
          data[di] = data[si];
          data[di + 1] = data[si + 1];
          data[di + 2] = data[si + 2];
          data[di + 3] = 255;
        }
      }
    }

    world.group.updateMatrixWorld(true);
    bulbs = [];
    for (let i = 0; i < lights.length; i++) {
      const lamp = lights[i];
      bulbs.push({
        x: lamp.x, y: lamp.y, z: lamp.z,
        power: 2.15, scale: 9.5,
        rgb: [0.68, 1.08, 1.42],
      });
    }
    world.group.traverse(function (obj) {
      if (!obj.isPointLight || (obj.userData && obj.userData.raLive)) return;
      obj.getWorldPosition(v);
      for (let i = 0; i < bulbs.length; i++) {
        const b = bulbs[i];
        const dx = b.x - v.x, dy = b.y - v.y, dz = b.z - v.z;
        if (dx * dx + dy * dy + dz * dz < 6.25) return;
      }
      const c = obj.color;
      bulbs.push({
        x: v.x, y: v.y, z: v.z,
        power: Math.min(2.5, Math.max(1.15, (obj.intensity || 0) * 0.9)),
        scale: 10,
        rgb: [Math.max(0.2, c.r), Math.max(0.2, c.g), Math.max(0.2, c.b)],
      });
    });
    const meshes = [];
    world.group.traverse(function (mesh) {
      if (!mesh.isMesh || mesh.isInstancedMesh) return;
      if (!frozen(mesh)) return;
      if (!mesh.geometry || !mesh.geometry.attributes.position) return;
      const mat = mesh.material;
      if (!mat || !mat.isMeshLambertMaterial || mat.transparent) return;
      if (mat.emissive && mat.emissive.getHex && mat.emissive.getHex() !== 0 && mat.emissiveIntensity > 0) return;
      if (mesh.geometry.attributes.position.count !== 24) return;
      meshes.push(mesh);
    });
    if (!meshes.length) return null;

    const data = new Uint8Array(ATLAS * ATLAS * 4);
    const neu = byte(1);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = neu;
      data[i + 1] = neu;
      data[i + 2] = neu;
      data[i + 3] = 255;
    }

    for (let m = 0; m < meshes.length; m++) {
      const mesh = meshes[m];
      let geo = mesh.geometry;
      if (geo.userData.raLit) {
        geo = geo.clone();
        mesh.geometry = geo;
      }
      geo.userData.raLit = 1;
      const pos = geo.attributes.position;
      if (!geo.attributes.uv1) {
        geo.setAttribute("uv1", new THREE.BufferAttribute(new Float32Array(pos.count * 2), 2));
      }
      const uv1 = geo.attributes.uv1;
      const neutralU = 1.5 / ATLAS;
      for (let i = 0; i < pos.count; i++) uv1.setXY(i, neutralU, neutralU);
      for (let f = 0; f < 6; f++) {
        const base = f * 4;
        for (let k = 0; k < 4; k++) {
          p[k].fromBufferAttribute(pos, base + k).applyMatrix4(mesh.matrixWorld);
        }
        mid.copy(p[0]).add(p[1]).add(p[2]).add(p[3]).multiplyScalar(0.25);
        mesh.getWorldPosition(center);
        n.copy(mid).sub(center);
        if (n.lengthSq() < 1e-6) { skipped++; continue; }
        n.normalize();
        const eu = p[0].distanceTo(p[1]);
        const ev = p[0].distanceTo(p[2]);
        if (eu * ev < 0.02) { skipped++; continue; }
        const tw = Math.max(2, Math.min(36, Math.ceil(eu / TEXEL)));
        const th = Math.max(2, Math.min(36, Math.ceil(ev / TEXEL)));
        const rect = shelf(tw + 2, th + 2);
        if (!rect) { skipped++; continue; }
        paint(rect, p, n);
        const u0 = (rect.x + 1) / ATLAS;
        const v0 = (rect.y + 1) / ATLAS;
        const u1 = (rect.x + rect.w - 1) / ATLAS;
        const v1 = (rect.y + rect.h - 1) / ATLAS;
        uv1.setXY(base, u0, v0);
        uv1.setXY(base + 1, u1, v0);
        uv1.setXY(base + 2, u0, v1);
        uv1.setXY(base + 3, u1, v1);
      }
      uv1.needsUpdate = true;
      const src = mesh.material;
      let bakedMat = clones.get(src);
      if (!bakedMat) {
        bakedMat = src.clone();
        clones.set(src, bakedMat);
        cloned.push(bakedMat);
      }
      mesh.material = bakedMat;
    }

    const tex = new THREE.DataTexture(data, ATLAS, ATLAS, THREE.RGBAFormat);
    tex.colorSpace = THREE.LinearSRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.flipY = false;
    tex.channel = 1;
    tex.needsUpdate = true;
    for (let i = 0; i < cloned.length; i++) {
      cloned[i].lightMap = tex;
      cloned[i].needsUpdate = true;
      patch(cloned[i]);
    }
    world.lightMap = { texture: tex, materials: cloned, peak: PEAK, skipped: skipped, row: pack.row };
    return world.lightMap;
  };

  // Put the sun shadow camera just outside the arena, along the same sun ray.
  RA.fitSunShadow = function (light, world) {
    if (!light || !light.shadow || !world || !world.env || !world.solids || !world.solids.length) return;
    const solids = world.solids;
    let x0 = Infinity, y0 = Infinity, z0 = Infinity;
    let x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let i = 0; i < solids.length; i++) {
      const s = solids[i];
      if (!s.min || !s.max) continue;
      if (s.min.x < x0) x0 = s.min.x;
      if (s.min.y < y0) y0 = s.min.y;
      if (s.min.z < z0) z0 = s.min.z;
      if (s.max.x > x1) x1 = s.max.x;
      if (s.max.y > y1) y1 = s.max.y;
      if (s.max.z > z1) z1 = s.max.z;
    }
    if (x0 === Infinity) return;
    const cx = (x0 + x1) * 0.5, cy = (y0 + y1) * 0.5, cz = (z0 + z1) * 0.5;
    const dir = world.env.dirPos;
    const len = Math.hypot(dir[0], dir[1], dir[2]) || 1;
    const dx = dir[0] / len, dy = dir[1] / len, dz = dir[2] / len;
    const radius = Math.hypot((x1 - x0) * 0.5, (y1 - y0) * 0.5, (z1 - z0) * 0.5) + 6;
    light.target.position.set(cx, cy, cz);
    light.position.set(cx + dx * radius, cy + dy * radius, cz + dz * radius);
    light.target.updateMatrixWorld();
    light.updateMatrixWorld();
    const cam = light.shadow.camera;
    cam.position.copy(light.position);
    cam.up.set(Math.abs(dy) > 0.92 ? 1 : 0, Math.abs(dy) > 0.92 ? 0 : 1, 0);
    cam.lookAt(cx, cy, cz);
    cam.updateMatrixWorld();
    const inv = cam.matrixWorldInverse;
    const corner = new THREE.Vector3();
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    const xs = [x0, x1], ys = [y0, y1], zs = [z0, z1];
    for (let a = 0; a < 2; a++) {
      for (let b = 0; b < 2; b++) {
        for (let c = 0; c < 2; c++) {
          corner.set(xs[a], ys[b], zs[c]).applyMatrix4(inv);
          if (corner.x < minX) minX = corner.x;
          if (corner.x > maxX) maxX = corner.x;
          if (corner.y < minY) minY = corner.y;
          if (corner.y > maxY) maxY = corner.y;
          if (corner.z < minZ) minZ = corner.z;
          if (corner.z > maxZ) maxZ = corner.z;
        }
      }
    }
    const pad = 3;
    cam.left = minX - pad;
    cam.right = maxX + pad;
    cam.bottom = minY - pad;
    cam.top = maxY + pad;
    cam.near = Math.max(0.5, -maxZ * 0.5);
    cam.far = Math.max(cam.near + 8, -minZ + 8);
    cam.updateProjectionMatrix();
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.bias = -0.00035;
    light.shadow.normalBias = 0.05;
    const sky = hexRgb(world.env.hemiSky);
    const skyLum = sky[0] * 0.3 + sky[1] * 0.55 + sky[2] * 0.15;
    RA.shadowFloor.value = skyLum < 0.4 ? 0.58 : 0.32;
  };
})(window.RA = window.RA || {});
