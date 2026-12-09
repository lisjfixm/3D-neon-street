import * as THREE from 'three';

/**
 * Generates a balanced high-dynamic-range procedural Night-City Neon Environment Map (PMREM).
 * Uses smooth radial soft-edged sky & skyline glow cards so Version 2 wet puddles, car clearcoat,
 * brushed metal, and dark glass receive silky cinema-grade nocturnal reflections without harsh hotspots.
 */
export function createNeonCityEnvironment(renderer: THREE.WebGLRenderer): THREE.WebGLRenderTarget {
  const envScene = new THREE.Scene();

  // 1. Deep nocturnal zenith-to-horizon gradient sky dome
  const skyGeo = new THREE.SphereGeometry(60, 28, 18);
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      varying vec3 vDir;
      void main() {
        float h = clamp(vDir.y, -1.0, 1.0);
        vec3 zenith = vec3(0.025, 0.045, 0.13);
        vec3 midSky = vec3(0.055, 0.075, 0.19);
        vec3 horizonCyan = vec3(0.07, 0.16, 0.28);
        vec3 horizonMagenta = vec3(0.18, 0.06, 0.20);
        vec3 ground = vec3(0.02, 0.025, 0.06);

        float az = 0.5 + 0.5 * sin(atan(vDir.z, vDir.x) * 2.0 + 0.6);
        vec3 horizon = mix(horizonCyan, horizonMagenta, az);

        vec3 col = h >= 0.0
          ? mix(horizon, mix(midSky, zenith, smoothstep(0.16, 0.80, h)), smoothstep(0.0, 0.36, h))
          : mix(horizon * 0.4, ground, smoothstep(0.0, -0.35, h));

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  envScene.add(skyDome);

  const tempGeos: THREE.BufferGeometry[] = [skyGeo];
  const tempMats: THREE.Material[] = [skyMat];

  // Soft-edged radial HDR light cards prevent harsh rectangular reflection slabs on glossy puddles & glass
  const addSoftLightCard = (
    w: number,
    h: number,
    pos: [number, number, number],
    rgb: [number, number, number],
  ) => {
    const geo = new THREE.PlaneGeometry(w, h);
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uColor: { value: new THREE.Vector3(rgb[0], rgb[1], rgb[2]) },
      },
      vertexShader: `
        varying vec2 vUv;
        void main() {
          vUv = uv;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec2 vUv;
        void main() {
          vec2 d = (vUv - 0.5) * 2.0;
          float falloff = smoothstep(1.0, 0.0, length(d));
          falloff = pow(falloff, 1.65);
          gl_FragColor = vec4(uColor * falloff, falloff);
        }
      `,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
    });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(...pos);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
    tempGeos.push(geo);
    tempMats.push(mat);
  };

  // Cool moonlight zenith softbox (clean rim reflections on roofs, canopies & car hoods)
  addSoftLightCard(36, 28, [-14, 34, -12], [1.15, 1.55, 2.45]);
  // Secondary twilight fill canopy
  addSoftLightCard(30, 24, [16, 28, 14], [0.65, 0.85, 1.65]);

  // Balanced nocturnal neon skyline bokeh cards (elevated so ground gets moody sheen, never blown out)
  addSoftLightCard(18, 22, [28, 15, -10], [1.95, 0.25, 1.25]);
  addSoftLightCard(20, 12, [-26, 16, 14], [1.65, 0.28, 1.1]);
  addSoftLightCard(14, 20, [14, 15, 26], [1.55, 0.22, 1.05]);

  // Electric cyan high-rise reflection strips
  addSoftLightCard(14, 26, [-28, 16, -12], [0.2, 1.85, 2.35]);
  addSoftLightCard(22, 10, [10, 17, -28], [0.18, 1.65, 2.15]);
  addSoftLightCard(14, 20, [-14, 15, 28], [0.22, 1.45, 1.95]);

  // Warm sodium-amber storefront bounce glow along mid-horizon
  addSoftLightCard(18, 8, [24, 9, 18], [1.65, 0.92, 0.3]);
  addSoftLightCard(18, 8, [-24, 9, -20], [1.5, 0.82, 0.28]);
  addSoftLightCard(16, 7, [0, 10, -28], [1.35, 0.78, 0.32]);

  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();
  const envRT = pmrem.fromScene(envScene, 0.04);
  pmrem.dispose();

  for (const g of tempGeos) g.dispose();
  for (const m of tempMats) m.dispose();

  return envRT;
}

const GLSL_NOISE_HELPERS = `
float aaaHash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float aaaNoise2D(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  float a = aaaHash21(i);
  float b = aaaHash21(i + vec2(1.0, 0.0));
  float c = aaaHash21(i + vec2(0.0, 1.0));
  float d = aaaHash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
}
float aaaFbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 3; i++) {
    v += a * aaaNoise2D(p);
    p = rot * p * 2.04 + vec2(17.1, 31.7);
    a *= 0.5;
  }
  return v;
}
`;

/**
 * AAA Wet Rain-Slicked Ground Shader (`onBeforeCompile`):
 * Creates authentic Unreal Engine 5 / Cyberpunk dry-damp vs mirror-wet puddle contrast:
 * - Organic world-space FBM rainwater pools darken porous asphalt & stone
 * - Per-pixel puddle-modulated physical clearcoat & roughness (matte damp concrete outside puddles,
 *   mirror-smooth water film inside puddles)
 * - Subtle animated concentric raindrop impact normal ripples inside puddles
 * Strictly gated by `uV2Quality > 0.5` so Version 1 has zero visual change.
 */
export function applyAaaWetGroundShader(
  mat: THREE.MeshStandardMaterial,
  uTime: { value: number },
  uV2Quality: { value: number },
  puddleStrength = 0.85,
  cacheKeySuffix = 'road',
): void {
  mat.customProgramCacheKey = () => `aaa-wet-ground-${cacheKeySuffix}-v2`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uV2Quality = uV2Quality;
    shader.uniforms.uPuddleStrength = { value: puddleStrength };

    shader.vertexShader =
      `varying vec3 vAaaWorldPos;\nvarying vec3 vAaaWorldNormal;\nvarying vec3 vAaaViewTanX;\nvarying vec3 vAaaViewTanZ;\n` +
      shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec4 aaaLocalPos = vec4(transformed, 1.0);
      vec3 aaaLocalNrm = objectNormal;
      #ifdef USE_INSTANCING
        aaaLocalPos = instanceMatrix * aaaLocalPos;
        aaaLocalNrm = mat3(instanceMatrix) * aaaLocalNrm;
      #endif
      vAaaWorldPos = (modelMatrix * aaaLocalPos).xyz;
      vAaaWorldNormal = normalize(mat3(modelMatrix) * aaaLocalNrm);
      vAaaViewTanX = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz);
      vAaaViewTanZ = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
      `,
    );

    shader.fragmentShader =
      `uniform float uTime;\nuniform float uV2Quality;\nuniform float uPuddleStrength;\nvarying vec3 vAaaWorldPos;\nvarying vec3 vAaaWorldNormal;\nvarying vec3 vAaaViewTanX;\nvarying vec3 vAaaViewTanZ;\n` +
      GLSL_NOISE_HELPERS +
      `
      vec2 aaaRainRipples(vec2 p, float t) {
        vec2 total = vec2(0.0);
        for (int i = 0; i < 2; i++) {
          float fi = float(i);
          vec2 cellScale = p * (1.85 + fi * 0.72) + vec2(fi * 7.3, fi * 4.1);
          vec2 id = floor(cellScale);
          vec2 gv = fract(cellScale) - 0.5;
          float rnd = aaaHash21(id + fi * 19.7);
          float life = fract(t * (0.58 + rnd * 0.28) + rnd * 6.28);
          vec2 center = (vec2(aaaHash21(id + 1.3), aaaHash21(id + 5.7)) - 0.5) * 0.44;
          vec2 dVec = gv - center;
          float dist = length(dVec) + 0.0001;
          float radius = life * 0.44;
          float ring = exp(-pow((dist - radius) * 24.0, 2.0)) * sin((dist - radius) * 48.0);
          float fade = (1.0 - life) * smoothstep(0.0, 0.08, life);
          total += (dVec / dist) * ring * fade;
        }
        return total;
      }
      ` +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float aaaPuddle = 0.0;
      vec2 aaaRip = vec2(0.0);
      float aaaUpMask = smoothstep(0.55, 0.85, vAaaWorldNormal.y);
      if (uV2Quality > 0.5 && aaaUpMask > 0.01) {
        float n1 = aaaFbm(vAaaWorldPos.xz * 0.22);
        float n2 = aaaNoise2D(vAaaWorldPos.xz * 0.78);
        float rawPool = n1 * 0.76 + n2 * 0.24;
        aaaPuddle = smoothstep(0.50, 0.68, rawPool) * aaaUpMask * uPuddleStrength;
        // Real rainwater darkens porous asphalt & stone pavers via internal light trapping
        float dampGrain = 0.90 + 0.16 * aaaNoise2D(vAaaWorldPos.xz * 4.2);
        diffuseColor.rgb *= dampGrain * mix(1.0, 0.56, aaaPuddle);
        if (aaaPuddle > 0.04) {
          aaaRip = aaaRainRipples(vAaaWorldPos.xz, uTime);
        }
      }
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
      #include <roughnessmap_fragment>
      if (uV2Quality > 0.5 && aaaPuddle > 0.01) {
        roughnessFactor = mix(roughnessFactor, 0.04, aaaPuddle);
      }
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `
      #include <normal_fragment_maps>
      if (uV2Quality > 0.5 && aaaPuddle > 0.04) {
        normal = normalize(normal + (vAaaViewTanX * aaaRip.x + vAaaViewTanZ * aaaRip.y) * 0.055 * aaaPuddle);
      }
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <clearcoat_normal_fragment_maps>',
      `
      #include <clearcoat_normal_fragment_maps>
      #ifdef USE_CLEARCOAT
        if (uV2Quality > 0.5 && aaaPuddle > 0.04) {
          clearcoatNormal = normalize(clearcoatNormal + (vAaaViewTanX * aaaRip.x + vAaaViewTanZ * aaaRip.y) * 0.06 * aaaPuddle);
        }
      #endif
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <lights_physical_fragment>',
      `
      #include <lights_physical_fragment>
      #ifdef USE_CLEARCOAT
        if (uV2Quality > 0.5) {
          // Matte-damp texture outside puddles; mirror-wet rainwater clearcoat inside puddles!
          material.clearcoat *= mix(0.10, 1.0, aaaPuddle);
          material.clearcoatRoughness = mix(0.42, 0.04, aaaPuddle);
        }
      #endif
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      if (uV2Quality > 0.5 && aaaPuddle > 0.08) {
        // Subtle grazing nocturnal sky glint inside puddles (keeps ground moody, never washed out)
        vec3 aaaViewDir = normalize(vViewPosition);
        float aaaFres = pow(1.0 - max(dot(normal, aaaViewDir), 0.0), 4.0);
        totalEmissiveRadiance += vec3(0.04, 0.09, 0.16) * aaaFres * aaaPuddle * 0.35;
      }
      `,
    );
  };
}

/**
 * AAA World-Space Architectural Surface Shader (`onBeforeCompile`):
 * Eliminates flat-box look across all buildings by injecting world-space concrete/stone grain,
 * ground-up damp splash-zone ambient occlusion (y = 0..1.8m), vertical rain-drip sheen streaks,
 * and subtle nocturnal moonlight edge Fresnel rim lighting in Version 2.
 */
export function applyAaaArchitectureShader(
  mat: THREE.MeshStandardMaterial,
  uV2Quality: { value: number },
  cacheKeySuffix = 'wall',
): void {
  mat.customProgramCacheKey = () => `aaa-arch-surface-${cacheKeySuffix}-v1`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uV2Quality = uV2Quality;

    shader.vertexShader =
      `varying vec3 vAaaWorldPos;\nvarying vec3 vAaaWorldNormal;\n` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec4 aaaLocalPos = vec4(transformed, 1.0);
      vec3 aaaLocalNrm = objectNormal;
      #ifdef USE_INSTANCING
        aaaLocalPos = instanceMatrix * aaaLocalPos;
        aaaLocalNrm = mat3(instanceMatrix) * aaaLocalNrm;
      #endif
      vAaaWorldPos = (modelMatrix * aaaLocalPos).xyz;
      vAaaWorldNormal = normalize(mat3(modelMatrix) * aaaLocalNrm);
      `,
    );

    shader.fragmentShader =
      `uniform float uV2Quality;\nvarying vec3 vAaaWorldPos;\nvarying vec3 vAaaWorldNormal;\n` +
      GLSL_NOISE_HELPERS +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      float aaaWallWetStreak = 0.0;
      if (uV2Quality > 0.5) {
        float wallHoriz = abs(vAaaWorldNormal.x) > 0.5 ? vAaaWorldPos.z : vAaaWorldPos.x;
        // Ground-up damp splash-zone ambient occlusion (real cities are darkest & dampest near sidewalk)
        float groundAo = mix(0.66, 1.0, smoothstep(-0.1, 1.85, vAaaWorldPos.y));
        // Subtle world-space weathered concrete/masonry variation (eliminates uniform tiling!)
        float macroWear = 0.86 + 0.24 * aaaFbm(vec2(wallHoriz * 0.28, vAaaWorldPos.y * 0.24));
        // Fine vertical rainwater weathering streaks descending from ledges
        float streak = aaaNoise2D(vec2(wallHoriz * 2.2, vAaaWorldPos.y * 0.22));
        aaaWallWetStreak = smoothstep(0.56, 0.84, streak) * (1.0 - abs(vAaaWorldNormal.y));
        // Subtle floor-level horizontal architectural relief bands every ~3.2m
        float floorBand = 1.0 - 0.1 * smoothstep(0.92, 0.99, fract(vAaaWorldPos.y / 3.2));
        diffuseColor.rgb *= groundAo * macroWear * floorBand * mix(1.0, 0.84, aaaWallWetStreak * 0.7);
      }
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>',
      `
      #include <roughnessmap_fragment>
      if (uV2Quality > 0.5) {
        float dampBase = 1.0 - smoothstep(0.0, 1.4, vAaaWorldPos.y);
        float wetGloss = max(aaaWallWetStreak * 0.55, dampBase * 0.45);
        roughnessFactor = mix(roughnessFactor, 0.24, wetGloss);
      }
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      if (uV2Quality > 0.5) {
        // Subtle nocturnal moonlight / neon grazing rim highlight so architectural silhouettes read crisp
        vec3 aaaV = normalize(vViewPosition);
        float aaaRim = pow(1.0 - max(dot(normal, aaaV), 0.0), 3.6);
        float heightBoost = smoothstep(0.4, 5.5, vAaaWorldPos.y);
        totalEmissiveRadiance += vec3(0.045, 0.075, 0.145) * aaaRim * (0.35 + 0.65 * heightBoost);
      }
      `,
    );
  };
}

/**
 * AAA 3D Parallax Interior Mapping Window Shader (`onBeforeCompile`):
 * Performs analytical ray-box intersection inside the fragment shader so every lit building
 * window reveals an authentic 3D recessed interior room (illuminated ceiling troffer, walls,
 * shelving silhouettes, floor, room AO, and unique per-room warmth) that shifts in true 3D
 * parallax as the camera orbits — an unmistakable Spider-Man / Cyberpunk 2077 AAA signature.
 */
export function applyInteriorMappingWindowShader(
  mat: THREE.MeshStandardMaterial,
  uV2Quality: { value: number },
  isStorefront = false,
  cacheKeySuffix = 'win',
): void {
  mat.customProgramCacheKey = () => `aaa-interior-map-${cacheKeySuffix}-v1`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uV2Quality = uV2Quality;
    shader.uniforms.uIsStorefront = { value: isStorefront ? 1.0 : 0.0 };

    shader.vertexShader =
      `varying vec3 vAaaWorldPos;\nvarying vec3 vAaaWorldNormal;\n` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec4 aaaLocalPos = vec4(transformed, 1.0);
      vec3 aaaLocalNrm = objectNormal;
      #ifdef USE_INSTANCING
        aaaLocalPos = instanceMatrix * aaaLocalPos;
        aaaLocalNrm = mat3(instanceMatrix) * aaaLocalNrm;
      #endif
      vAaaWorldPos = (modelMatrix * aaaLocalPos).xyz;
      vAaaWorldNormal = normalize(mat3(modelMatrix) * aaaLocalNrm);
      `,
    );

    shader.fragmentShader =
      `uniform float uV2Quality;\nuniform float uIsStorefront;\nvarying vec3 vAaaWorldPos;\nvarying vec3 vAaaWorldNormal;\n` +
      GLSL_NOISE_HELPERS +
      `
      vec3 computeAaaInteriorRoom(vec3 worldPos, vec3 worldN, vec3 camPos, float isShop) {
        vec3 roomScale = isShop > 0.5 ? vec3(3.4, 3.2, 3.4) : vec3(2.4, 2.8, 2.6);
        vec3 scaled = worldPos / roomScale;
        vec3 roomId = floor(scaled);
        // Push ray origin slightly inside room cell along inward normal to avoid wall self-hit
        vec3 p = fract(scaled - worldN * 0.015);
        vec3 rd = normalize((worldPos - camPos) / roomScale);
        // Prevent zero division
        vec3 invRd = 1.0 / (rd + vec3(equal(rd, vec3(0.0))) * 0.0001);
        vec3 tPlane = (step(0.0, rd) - p) * invRd;
        float tMin = min(min(tPlane.x, tPlane.y), tPlane.z);
        vec3 hit = clamp(p + rd * tMin, 0.0, 1.0);

        float rndRoom = aaaHash21(roomId.xz + roomId.y * 13.7);
        float rndTone = aaaHash21(roomId.xy * 2.3 + roomId.z * 7.1);

        // Room surface shading by which interior plane the ray struck
        float isCeil = step(0.985, hit.y);
        float isFloor = step(hit.y, 0.015);
        float isBackWall = 1.0 - max(isCeil, isFloor);

        // Soft 3D interior room corner ambient occlusion
        vec3 edgeDist = min(hit, 1.0 - hit);
        float cornerAo = smoothstep(0.0, 0.16, edgeDist.x + edgeDist.y)
                       * smoothstep(0.0, 0.16, edgeDist.y + edgeDist.z)
                       * smoothstep(0.0, 0.16, edgeDist.x + edgeDist.z);

        // Glowing overhead architectural ceiling light fixture
        float lightBoxX = smoothstep(0.22, 0.28, hit.x) * (1.0 - smoothstep(0.72, 0.78, hit.x));
        float lightBoxZ = smoothstep(0.24, 0.30, hit.z) * (1.0 - smoothstep(0.70, 0.76, hit.z));
        float ceilingLamp = isCeil * lightBoxX * lightBoxZ;

        // Vertical room wall illumination + subtle framed furniture / bookshelf silhouettes
        float wallGrad = mix(0.42, 1.08, smoothstep(0.05, 0.88, hit.y));
        float horizCoord = fract(hit.x + hit.z);
        float shelfMask = isBackWall * step(hit.y, 0.42 + rndRoom * 0.18) * step(0.15, abs(horizCoord - 0.5));
        float frameMask = isBackWall * step(0.55, hit.y) * step(hit.y, 0.80) * step(0.32, horizCoord) * step(horizCoord, 0.68);

        float luma = 0.0;
        luma += isCeil * (0.72 + 1.15 * ceilingLamp);
        luma += isFloor * (0.36 + 0.32 * (1.0 - length(hit.xz - 0.5)));
        luma += isBackWall * wallGrad * (1.0 - 0.36 * shelfMask - 0.18 * frameMask);

        // Upper translucent venetian blind / curtain depth across window opening
        float blindHeight = 0.68 + 0.24 * rndRoom;
        float blindMask = step(blindHeight, p.y) * (0.55 + 0.45 * sin(p.y * 95.0));
        luma *= mix(1.0, 0.58, blindMask * (1.0 - isShop));

        // Unique per-room occupancy brightness & warm/cool color temperature variation
        float roomDim = mix(0.62, 1.24, rndRoom);
        vec3 tempShift = mix(vec3(1.12, 0.94, 0.82), vec3(0.86, 0.98, 1.14), rndTone * 0.55);

        return vec3(luma * (0.45 + 0.55 * cornerAo) * roomDim) * tempShift;
      }
      ` +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      if (uV2Quality > 0.5) {
        vec3 roomIrrad = computeAaaInteriorRoom(vAaaWorldPos, vAaaWorldNormal, cameraPosition, uIsStorefront);
        // Blend 3D parallax interior depth with window base emissive color
        totalEmissiveRadiance *= mix(vec3(0.32), roomIrrad * 1.18, 0.88);
        // Subtle exterior glass grazing Fresnel reflection sheen over the 3D interior room
        vec3 aaaV = normalize(vViewPosition);
        float glassFres = pow(1.0 - max(dot(normal, aaaV), 0.0), 3.0);
        totalEmissiveRadiance += vec3(0.14, 0.24, 0.38) * glassFres * 0.45;
      }
      `,
    );
  };
}

/**
 * Single-pass AAA Cinematic Post-Processing ShaderPass (GPU EffectComposer):
 * Adds subtle anamorphic horizontal neon glare streaks, delicate edge chromatic aberration,
 * filmic S-curve contrast separation, cinematic lens vignette, and whisper-fine organic grain.
 */
export function createCinematicFinishShader() {
  return {
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uResolution: { value: new THREE.Vector2(1440, 900) },
      uIntensity: { value: 1.0 },
    },
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform vec2 uResolution;
      uniform float uIntensity;
      varying vec2 vUv;

      float cinHash(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }

      void main() {
        vec2 centered = vUv - 0.5;
        float distSq = dot(centered, centered);

        // Ultra-subtle optical edge chromatic aberration (zero center blur!)
        vec2 caOffset = centered * (0.0014 * distSq * 4.0 * uIntensity);
        float r = texture2D(tDiffuse, vUv + caOffset).r;
        float g = texture2D(tDiffuse, vUv).g;
        float b = texture2D(tDiffuse, vUv - caOffset).b;
        vec3 col = vec3(r, g, b);

        // Subtle horizontal anamorphic cinema lens streak on brightest neon highlights
        vec2 texel = vec2(1.0 / max(1.0, uResolution.x), 0.0);
        vec3 anamorphic = vec3(0.0);
        for (int i = 1; i <= 4; i++) {
          float fi = float(i);
          float w = (5.0 - fi) * 0.045;
          vec3 sL = texture2D(tDiffuse, vUv - texel * fi * 5.0).rgb;
          vec3 sR = texture2D(tDiffuse, vUv + texel * fi * 5.0).rgb;
          anamorphic += max(sL - 0.78, 0.0) * w + max(sR - 0.78, 0.0) * w;
        }
        col += anamorphic * vec3(0.75, 0.92, 1.18) * 0.32 * uIntensity;

        // Subtle filmic S-curve micro-contrast & shadow richness
        vec3 curved = col * col * (3.0 - 2.0 * col);
        col = mix(col, curved, 0.14 * uIntensity);

        // Gentle cinematic lens vignette framing the hero subject
        float vig = smoothstep(0.92, 0.24, length(centered * vec2(1.15, 1.0)));
        col *= mix(1.0, 0.78 + 0.22 * vig, uIntensity);

        // Whisper-fine organic 35mm cinema film grain (eliminates dark gradient banding)
        float grain = (cinHash(vUv * uResolution + fract(uTime) * 137.0) - 0.5) * 0.016 * uIntensity;
        col = clamp(col + grain, 0.0, 1.0);

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  };
}

/**
 * Single-draw-call GPU-animated slanted nocturnal rain streak curtain for Version 2 outdoor scenes.
 * Uses pure GPU modulo cycling on `uTime` so 900 crisp rain streaks cost zero CPU time per frame.
 */
export function createV2RainCurtain(
  streakCount: number,
  uTime: { value: number },
  primaryHex: number,
  secondaryHex: number,
  seedStart: number,
): THREE.LineSegments {
  const positions = new Float32Array(streakCount * 2 * 3);
  const seeds = new Float32Array(streakCount * 2 * 3);
  const endpoints = new Float32Array(streakCount * 2);

  let s = (seedStart * 4999 + 79) % 2147483647;
  if (s <= 0) s += 2147483646;
  const rand = () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };

  for (let i = 0; i < streakCount; i++) {
    const x = (rand() - 0.5) * 44;
    const y = rand() * 19;
    const z = (rand() - 0.5) * 44;
    const speed = 11.0 + rand() * 6.5;
    const phase = rand() * 20.0;
    const tint = rand();

    for (let v = 0; v < 2; v++) {
      const idx = (i * 2 + v) * 3;
      positions[idx] = x;
      positions[idx + 1] = y;
      positions[idx + 2] = z;

      seeds[idx] = speed;
      seeds[idx + 1] = phase;
      seeds[idx + 2] = tint;

      endpoints[i * 2 + v] = v; // 0 = head (bottom), 1 = tail (top)
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 3));
  geo.setAttribute('aEnd', new THREE.BufferAttribute(endpoints, 1));

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uColorA: { value: new THREE.Color(primaryHex) },
      uColorB: { value: new THREE.Color(secondaryHex) },
    },
    vertexShader: `
      uniform float uTime;
      attribute vec3 aSeed;
      attribute float aEnd;
      varying float vEnd;
      varying float vTint;
      varying float vAlpha;

      void main() {
        float speed = aSeed.x;
        float phase = aSeed.y;
        vTint = aSeed.z;
        vEnd = aEnd;

        float fallH = 19.0;
        float yBase = mod(position.y - uTime * speed - phase, fallH);
        vec3 p = vec3(position.x, yBase, position.z);
        // Subtle wind slant & length stretch from head (0) to tail (1)
        p.x += aEnd * 0.12;
        p.y += aEnd * 0.62;
        p.z += aEnd * 0.06;

        vec4 mvPos = modelViewMatrix * vec4(p, 1.0);
        float dist = length(mvPos.xyz);
        float distFade = smoothstep(46.0, 12.0, dist) * smoothstep(2.0, 6.5, dist);
        float groundFade = smoothstep(0.05, 1.1, p.y) * smoothstep(18.8, 15.5, p.y);
        vAlpha = distFade * groundFade;

        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: `
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying float vEnd;
      varying float vTint;
      varying float vAlpha;

      void main() {
        vec3 baseTint = mix(vec3(0.76, 0.88, 1.0), mix(uColorA, uColorB, vTint), 0.36);
        float headBright = mix(0.28, 0.04, vEnd);
        gl_FragColor = vec4(baseTint, headBright * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  const lines = new THREE.LineSegments(geo, mat);
  lines.name = 'v2RainCurtain';
  lines.frustumCulled = false;
  lines.renderOrder = 6;
  return lines;
}

/**
 * GPU-animated turbulent rising steam/vapor plume ShaderMaterial for Version 2 street vents,
 * manholes, and rooftop HVAC exhausts. Single shared material allows static batching!
 */
export function createV2SteamPlumeMaterial(
  uTime: { value: number },
  colorHex = 0x9ec8ff,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uColor: { value: new THREE.Color(colorHex) },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader:
      `uniform float uTime;\nuniform vec3 uColor;\nvarying vec2 vUv;\nvarying vec3 vWorldPos;\n` +
      GLSL_NOISE_HELPERS +
      `
      void main() {
        float seed = vWorldPos.x * 0.37 + vWorldPos.z * 0.53;
        vec2 flowUv = vec2(vUv.x * 2.6 + sin(vUv.y * 4.5 - uTime * 0.9 + seed) * 0.22, vUv.y * 2.4 - uTime * 0.42);
        float n = aaaFbm(flowUv + vec2(seed, 0.0));
        float horizFade = smoothstep(0.0, 0.42, vUv.x) * smoothstep(1.0, 0.58, vUv.x);
        float vertFade = smoothstep(0.0, 0.18, vUv.y) * pow(1.0 - vUv.y, 1.35);
        float wisp = smoothstep(0.28, 0.78, n) * horizFade * vertFade;
        gl_FragColor = vec4(uColor, wisp * 0.22);
      }
      `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
  });
}

/**
 * AAA Botanical Foliage Shader (`onBeforeCompile`):
 * Injects world-space organic dappled leaf-cluster variation, underside canopy ambient occlusion,
 * subtle rain-dampened leaf roughness glints, and nocturnal translucent backlit foliage rim in V2.
 */
export function applyAaaFoliageShader(
  mat: THREE.MeshStandardMaterial,
  uV2Quality: { value: number },
  cacheKeySuffix = 'leaf',
): void {
  mat.customProgramCacheKey = () => `aaa-foliage-${cacheKeySuffix}-v1`;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uV2Quality = uV2Quality;

    shader.vertexShader =
      `varying vec3 vAaaLeafWorldPos;\nvarying vec3 vAaaLeafWorldNrm;\n` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      vec4 aaaLeafPos = vec4(transformed, 1.0);
      vec3 aaaLeafNrm = objectNormal;
      #ifdef USE_INSTANCING
        aaaLeafPos = instanceMatrix * aaaLeafPos;
        aaaLeafNrm = mat3(instanceMatrix) * aaaLeafNrm;
      #endif
      vAaaLeafWorldPos = (modelMatrix * aaaLeafPos).xyz;
      vAaaLeafWorldNrm = normalize(mat3(modelMatrix) * aaaLeafNrm);
      `,
    );

    shader.fragmentShader =
      `uniform float uV2Quality;\nvarying vec3 vAaaLeafWorldPos;\nvarying vec3 vAaaLeafWorldNrm;\n` +
      GLSL_NOISE_HELPERS +
      shader.fragmentShader;

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      if (uV2Quality > 0.5) {
        // World-space leaf-cluster dappled texture (eliminates uniform plastic canopy tone)
        float leafA = aaaNoise2D(vAaaLeafWorldPos.xz * 7.5 + vAaaLeafWorldPos.y * 4.2);
        float leafB = aaaNoise2D(vAaaLeafWorldPos.xy * 13.0 - vAaaLeafWorldPos.z * 6.5);
        float dapple = 0.78 + 0.42 * (leafA * 0.65 + leafB * 0.35);
        // Natural botanical canopy occlusion (richer shadow underneath, fresher emerald crown tops)
        float crownLift = mix(0.66, 1.18, smoothstep(-0.45, 0.75, vAaaLeafWorldNrm.y));
        diffuseColor.rgb *= dapple * crownLift;
      }
      `,
    );

    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `
      #include <emissivemap_fragment>
      if (uV2Quality > 0.5) {
        // Subtle nocturnal moonlight / neon subsurface scattering glow along leaf edges
        vec3 aaaV = normalize(vViewPosition);
        float sssRim = pow(1.0 - max(dot(normal, aaaV), 0.0), 3.0);
        float topMask = smoothstep(-0.2, 0.7, vAaaLeafWorldNrm.y);
        totalEmissiveRadiance += vec3(0.03, 0.11, 0.10) * sssRim * (0.4 + 0.6 * topMask);
      }
      `,
    );
  };
}

/**
 * GPU-animated low-lying ground mist sheet ShaderMaterial for Version 2 open scenes.
 * Differs from the rising `createV2SteamPlumeMaterial` vent plume: this layer hugs the
 * pavement, drifts horizontally with FBM advection, and fades to zero at the plane edges.
 * Time is driven exclusively through the shared `uTime` uniform (no per-frame CPU config).
 * Normal blending keeps the mist a soft light-blocking haze rather than an additive glow.
 */
export function createV2GroundMistMaterial(
  uTime: { value: number },
  colorHex = 0x8fb6c9,
  density = 0.18,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uColor: { value: new THREE.Color(colorHex) },
      uDensity: { value: density },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader:
      `uniform float uTime;\nuniform vec3 uColor;\nuniform float uDensity;\nvarying vec2 vUv;\nvarying vec3 vWorldPos;\n` +
      GLSL_NOISE_HELPERS +
      `
      void main() {
        // Slow horizontal drift + gentle cellular breathing so the haze never looks static
        vec2 driftUv = vec2(vWorldPos.x * 0.16 + uTime * 0.028, vWorldPos.z * 0.16 - uTime * 0.020);
        float n1 = aaaFbm(driftUv);
        float n2 = aaaNoise2D(driftUv * 2.6 + vec2(uTime * 0.015, -uTime * 0.011));
        float densityField = smoothstep(0.34, 0.82, n1 * 0.72 + n2 * 0.28);
        // Feather the rectangular plane into an organic mist bank on all four edges
        vec2 edge = smoothstep(0.0, 0.34, vUv) * smoothstep(1.0, 0.66, vUv);
        float edgeMask = edge.x * edge.y;
        float alpha = densityField * edgeMask * uDensity;
        gl_FragColor = vec4(uColor, alpha);
      }
      `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.NormalBlending,
  });
}
