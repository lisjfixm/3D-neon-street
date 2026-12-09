import * as THREE from 'three';

export interface HorrorMaterialSuite {
  // Architectural walls, ceilings & floors
  concreteWall: THREE.MeshStandardMaterial;
  concreteKickBand: THREE.MeshStandardMaterial;
  concreteCeiling: THREE.MeshStandardMaterial;
  concreteDark: THREE.MeshStandardMaterial;
  tileYellowedWall: THREE.MeshStandardMaterial;
  tileSkirtStained: THREE.MeshStandardMaterial;
  linoleumWorn: THREE.MeshStandardMaterial;
  tileFloorDamp: THREE.MeshStandardMaterial;
  rubberMatDark: THREE.MeshStandardMaterial;
  epoxyDark: THREE.MeshStandardMaterial;
  epoxyPaleStained: THREE.MeshStandardMaterial;
  stonePolishedDark: THREE.MeshStandardMaterial;
  hazardFloorFrame: THREE.MeshStandardMaterial;

  // Metals, woods, fabrics & institutional props
  steelOxidized: THREE.MeshStandardMaterial;
  steelDarkRack: THREE.MeshStandardMaterial;
  steelDoorHeavy: THREE.MeshStandardMaterial;
  stainlessBench: THREE.MeshStandardMaterial;
  brassAged: THREE.MeshStandardMaterial;
  woodAged: THREE.MeshStandardMaterial;
  woodBaton: THREE.MeshStandardMaterial;
  ceramicChipped: THREE.MeshStandardMaterial;
  curtainDampCloth: THREE.MeshStandardMaterial;
  curtainHeavyDark: THREE.MeshStandardMaterial;
  blanketGrey: THREE.MeshStandardMaterial;
  towelDamp: THREE.MeshStandardMaterial;
  apronWorn: THREE.MeshStandardMaterial;
  latexPale: THREE.MeshStandardMaterial;
  pipeLagged: THREE.MeshStandardMaterial;
  extinguisherMutedRed: THREE.MeshStandardMaterial;
  tapeBrown: THREE.MeshStandardMaterial;
  tapeGrey: THREE.MeshStandardMaterial;
  tapeOlive: THREE.MeshStandardMaterial;
  tapeSpoolDark: THREE.MeshStandardMaterial;

  // Glass, mirrors, liquids & screens
  frostedGlass: THREE.MeshStandardMaterial;
  mirrorFoggy: THREE.MeshStandardMaterial;
  oneWayGlass: THREE.MeshStandardMaterial;
  mirrorGhostMat: THREE.MeshBasicMaterial;
  jarGlass: THREE.MeshStandardMaterial;
  liquidMurky: THREE.MeshStandardMaterial;
  silhouetteMuted: THREE.MeshStandardMaterial;
  crtStaticSnow: THREE.ShaderMaterial;
  crtCorridorStillA: THREE.MeshStandardMaterial;
  crtCorridorStillB: THREE.MeshStandardMaterial;
  chartIllegible: THREE.MeshStandardMaterial;
  paperRegister: THREE.MeshStandardMaterial;
  clipboardGraphic: THREE.MeshStandardMaterial;
  labelStripBlurred: THREE.MeshStandardMaterial;

  // Lamp emitters (muted institutional Kelvin temps — zero neon)
  lamp4200K: THREE.MeshStandardMaterial;
  lamp4000K: THREE.MeshStandardMaterial;
  lamp4000KFlicker: THREE.MeshStandardMaterial;
  lamp2700K: THREE.MeshStandardMaterial;
  lamp4500KGreen: THREE.MeshStandardMaterial;
  lampWallSlot: THREE.MeshStandardMaterial;
  ledMutedRed: THREE.MeshStandardMaterial;
  ledMutedGreen: THREE.MeshStandardMaterial;

  // Decals & atmospheric layers
  decalScuff: THREE.MeshStandardMaterial;
  decalWaterPuddle: THREE.MeshStandardMaterial;
  decalChemicalSpill: THREE.MeshStandardMaterial;
  decalMoldPatch: THREE.MeshStandardMaterial;
  decalRustStreak: THREE.MeshStandardMaterial;
  floorFogSheet: THREE.ShaderMaterial;
  beamCold: THREE.ShaderMaterial;
  beamWarm: THREE.ShaderMaterial;
  beamGreenish: THREE.ShaderMaterial;

  allMaterials: THREE.Material[];
  dispose: () => void;
}

function makeRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createCanvasTex(
  w: number,
  h: number,
  draw: (ctx: CanvasRenderingContext2D, w: number, h: number) => void,
  opts: {
    repeatX?: number;
    repeatY?: number;
    srgb?: boolean;
    textures: THREE.Texture[];
    anisotropy?: number;
  },
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  if (opts.repeatX || opts.repeatY) {
    tex.repeat.set(opts.repeatX ?? 1, opts.repeatY ?? 1);
  }
  tex.anisotropy = opts.anisotropy ?? 4;
  opts.textures.push(tex);
  return tex;
}

function createCrtStaticShader(uTime: { value: number }): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uTint: { value: new THREE.Color(0x9bb2bd) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uTint;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        // Quantized CRT static snow + subtle rolling horizontal sync bar + dark bezel vignette
        vec2 grid = floor(vUv * vec2(88.0, 64.0));
        float tStep = floor(uTime * 16.0);
        float grain = hash(grid + vec2(tStep * 3.7, tStep * 1.9));
        float scan = 0.84 + 0.16 * sin(vUv.y * 190.0);
        float roll = smoothstep(0.16, 0.0, abs(fract(vUv.y - uTime * 0.22) - 0.5)) * 0.24;
        vec2 d = vUv - 0.5;
        float vig = clamp(1.0 - dot(d, d) * 2.1, 0.22, 1.0);
        float lum = (0.24 + grain * 0.44 + roll) * scan * vig;
        gl_FragColor = vec4(uTint * lum, 1.0);
      }
    `,
    toneMapped: true,
  });
}

function createFloorFogShader(uTime: { value: number }, colorHex: number): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: 0.14 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;

      float fogHash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float fogNoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        vec2 u = f * f * (3.0 - 2.0 * f);
        float a = fogHash(i);
        float b = fogHash(i + vec2(1.0, 0.0));
        float c = fogHash(i + vec2(0.0, 1.0));
        float d = fogHash(i + vec2(1.0, 1.0));
        return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
      }
      float fogFbm(vec2 p) {
        float v = 0.0;
        float a = 0.5;
        mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
        for (int i = 0; i < 3; i++) {
          v += a * fogNoise(p);
          p = rot * p * 2.04 + vec2(17.1, 31.7);
          a *= 0.5;
        }
        return v;
      }

      void main() {
        vec2 d = vUv - 0.5;
        float edge = smoothstep(0.5, 0.08, length(d));
        // Organic drifting damp haze: FBM advected horizontally, slow breathing only
        vec2 drift = vec2(vUv.x * 2.4 + uTime * 0.035, vUv.y * 2.4 - uTime * 0.026);
        float n1 = fogFbm(drift);
        float n2 = fogNoise(drift * 2.7 + vec2(uTime * 0.018, -uTime * 0.012));
        float density = edge * (0.40 + 0.60 * (n1 * 0.66 + n2 * 0.34));
        gl_FragColor = vec4(uColor, density * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

function createVolumetricBeamShader(
  uTime: { value: number },
  colorHex: number,
  opacity: number,
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime,
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vUv = uv;
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPos.xyz;
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      uniform float uTime;
      uniform vec3 uColor;
      uniform float uOpacity;

      void main() {
        vec3 vDir = normalize(vViewPos);
        float fresnel = pow(abs(dot(normalize(vNormal), vDir)), 1.45);
        float verticalFade = smoothstep(0.0, 0.35, vUv.y) * smoothstep(1.0, 0.72, vUv.y);
        float shimmer = 0.92 + 0.08 * sin(vUv.y * 14.0 - uTime * 0.65);
        float alpha = fresnel * verticalFade * shimmer * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
}

export function createHorrorMaterialSuite(uShaderTime: { value: number }): HorrorMaterialSuite {
  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const reg = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. Aged poured institutional concrete with moisture darkening at bottom & mottled grime
  const concreteTex = createCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(3001);
      ctx.fillStyle = '#5c6158';
      ctx.fillRect(0, 0, w, h);

      // Subtle formwork panel joints
      ctx.strokeStyle = 'rgba(28, 31, 27, 0.36)';
      ctx.lineWidth = 2;
      ctx.strokeRect(1, 1, w - 2, h - 2);
      ctx.beginPath();
      ctx.moveTo(0, h * 0.5);
      ctx.lineTo(w, h * 0.5);
      ctx.stroke();

      // Mottled damp patches & concrete pitting
      for (let i = 0; i < 420; i++) {
        const x = rng() * w;
        const y = rng() * h;
        const r = 3 + rng() * 20;
        const dark = rng() > 0.42;
        ctx.fillStyle = dark
          ? `rgba(34, 38, 32, ${0.05 + rng() * 0.11})`
          : `rgba(116, 122, 110, ${0.04 + rng() * 0.08})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }

      // Vertical water seepage streaks
      for (let i = 0; i < 16; i++) {
        const x = rng() * w;
        const sw = 2 + rng() * 5;
        const sh = 40 + rng() * 140;
        const g = ctx.createLinearGradient(0, 0, 0, sh);
        g.addColorStop(0, 'rgba(30, 34, 26, 0.28)');
        g.addColorStop(1, 'rgba(30, 34, 26, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, rng() * 40, sw, sh);
      }

      // Rising damp gradient at bottom edge
      const damp = ctx.createLinearGradient(0, h * 0.72, 0, h);
      damp.addColorStop(0, 'rgba(22, 25, 20, 0)');
      damp.addColorStop(1, 'rgba(20, 23, 18, 0.42)');
      ctx.fillStyle = damp;
      ctx.fillRect(0, h * 0.72, w, h * 0.28);
    },
    { repeatX: 2, repeatY: 1, textures },
  );

  // 2. Concrete with lower olive-grey institutional kick-paint band (Z30 west wall & corridor)
  const concreteKickTex = createCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(3002);
      ctx.fillStyle = '#5f645b';
      ctx.fillRect(0, 0, w, h * 0.58);
      ctx.fillStyle = '#3f473b';
      ctx.fillRect(0, h * 0.58, w, h * 0.42);
      // Darker scuffed dado line
      ctx.fillStyle = '#2b3029';
      ctx.fillRect(0, h * 0.57, w, 5);
      // Scuffs & peeling paint specks
      for (let i = 0; i < 280; i++) {
        const x = rng() * w;
        const y = rng() * h;
        ctx.fillStyle =
          y > h * 0.58
            ? `rgba(24, 27, 22, ${0.08 + rng() * 0.16})`
            : `rgba(42, 46, 39, ${0.05 + rng() * 0.1})`;
        ctx.fillRect(x, y, 2 + rng() * 14, 1 + rng() * 4);
      }
    },
    { repeatX: 2, repeatY: 1, textures },
  );

  // 3. Yellowed white institutional bathroom/lab tiles with dark mold grout & rust streaks
  const tileYellowedTex = createCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(3003);
      ctx.fillStyle = '#8b8e80';
      ctx.fillRect(0, 0, w, h);

      const cols = 8;
      const rows = 8;
      const tw = w / cols;
      const th = h / rows;

      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          const shade = (rng() - 0.5) * 14;
          const cr = Math.round(142 + shade);
          const cg = Math.round(145 + shade);
          const cb = Math.round(128 + shade);
          ctx.fillStyle = `rgb(${cr},${cg},${cb})`;
          ctx.fillRect(c * tw + 2, r * th + 2, tw - 4, th - 4);
          // Yellowed edge grime on random tiles
          if (rng() > 0.55) {
            ctx.fillStyle = 'rgba(98, 92, 58, 0.22)';
            ctx.fillRect(c * tw + 2, r * th + th - 6, tw - 4, 4);
          }
        }
      }
      // Grout lines
      ctx.strokeStyle = 'rgba(42, 46, 38, 0.72)';
      ctx.lineWidth = 2;
      for (let i = 0; i <= cols; i++) {
        ctx.beginPath();
        ctx.moveTo(i * tw, 0);
        ctx.lineTo(i * tw, h);
        ctx.stroke();
      }
      for (let j = 0; j <= rows; j++) {
        ctx.beginPath();
        ctx.moveTo(0, j * th);
        ctx.lineTo(w, j * th);
        ctx.stroke();
      }
      // Subtle aged moisture toning along grout lines (avoid repetitive circular blotches; localized decals provide organic mold)
      for (let i = 0; i < 6; i++) {
        const mx = Math.floor(rng() * cols) * tw;
        const my = Math.floor(rng() * rows) * th;
        const g = ctx.createRadialGradient(mx, my, 1, mx, my, 8 + rng() * 10);
        g.addColorStop(0, 'rgba(38, 44, 34, 0.22)');
        g.addColorStop(1, 'rgba(38, 44, 34, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(mx - 18, my - 18, 36, 36);
      }
      // Faint hairline vertical mineral streaks
      for (let i = 0; i < 5; i++) {
        const rx = rng() * w;
        const ry = rng() * h * 0.5;
        const g = ctx.createLinearGradient(0, ry, 0, ry + 58);
        g.addColorStop(0, 'rgba(98, 66, 40, 0.16)');
        g.addColorStop(1, 'rgba(98, 66, 40, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(rx, ry, 2 + rng() * 2, 58);
      }
    },
    { repeatX: 3, repeatY: 2, textures },
  );

  // 4. Chemical-stained lower tile skirt (Z40)
  const tileSkirtTex = createCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(3004);
      ctx.fillStyle = '#7e8375';
      ctx.fillRect(0, 0, w, h);
      const step = 32;
      ctx.strokeStyle = 'rgba(38, 42, 34, 0.65)';
      ctx.lineWidth = 2;
      for (let x = 0; x <= w; x += step) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let y = 0; y <= h; y += step) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let i = 0; i < 16; i++) {
        const sx = rng() * w;
        const sy = rng() * h * 0.6;
        const g = ctx.createLinearGradient(0, sy, 0, sy + 90);
        g.addColorStop(0, 'rgba(116, 98, 42, 0.48)');
        g.addColorStop(1, 'rgba(90, 80, 38, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(sx, sy, 6 + rng() * 14, 90);
      }
    },
    { repeatX: 3, repeatY: 1, textures },
  );

  // 5. Worn grey institutional linoleum floor (Z30)
  const linoleumTex = createCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(3005);
      ctx.fillStyle = '#535852';
      ctx.fillRect(0, 0, w, h);
      const step = 64;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const d = (rng() - 0.5) * 10;
          ctx.fillStyle = `rgb(${82 + d},${87 + d},${80 + d})`;
          ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
        }
      }
      // Fine terrazzo flecks & dark scuff tracks
      for (let i = 0; i < 360; i++) {
        ctx.fillStyle = rng() > 0.5 ? 'rgba(30,33,28,0.22)' : 'rgba(130,136,126,0.14)';
        ctx.fillRect(rng() * w, rng() * h, 2 + rng() * 3, 2);
      }
    },
    { repeatX: 3, repeatY: 3, textures },
  );

  // 6. Pale damp bathroom floor tile (Z32)
  const dampTileFloorTex = createCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(3006);
      ctx.fillStyle = '#6f756e';
      ctx.fillRect(0, 0, w, h);
      const step = 32;
      for (let y = 0; y < h; y += step) {
        for (let x = 0; x < w; x += step) {
          const d = (rng() - 0.5) * 14;
          ctx.fillStyle = `rgb(${112 + d},${118 + d},${110 + d})`;
          ctx.fillRect(x + 1.5, y + 1.5, step - 3, step - 3);
        }
      }
      // Damp dark puddles baked subtly
      for (let i = 0; i < 8; i++) {
        const px = rng() * w;
        const py = rng() * h;
        const g = ctx.createRadialGradient(px, py, 4, px, py, 32 + rng() * 28);
        g.addColorStop(0, 'rgba(28, 34, 32, 0.36)');
        g.addColorStop(1, 'rgba(28, 34, 32, 0)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
    },
    { repeatX: 3, repeatY: 4, textures },
  );

  // 7. Dark ribbed rubber matting (Z35)
  const rubberMatTex = createCanvasTex(
    256,
    256,
    (ctx, w, h) => {
      const rng = makeRng(3007);
      ctx.fillStyle = '#252825';
      ctx.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 8) {
        ctx.fillStyle = 'rgba(54, 58, 52, 0.45)';
        ctx.fillRect(0, y, w, 3);
      }
      for (let i = 0; i < 200; i++) {
        ctx.fillStyle = `rgba(72, 74, 66, ${0.06 + rng() * 0.1})`;
        ctx.fillRect(rng() * w, rng() * h, 4 + rng() * 14, 2);
      }
    },
    { repeatX: 4, repeatY: 3, textures },
  );

  // 8. Yellow-black worn hazard stripe border (Z38)
  const hazardTex = createCanvasTex(
    128,
    32,
    (ctx, w, h) => {
      ctx.fillStyle = '#22241f';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#8b7b35';
      for (let x = -32; x < w + 32; x += 28) {
        ctx.beginPath();
        ctx.moveTo(x, h);
        ctx.lineTo(x + 14, h);
        ctx.lineTo(x + 28, 0);
        ctx.lineTo(x + 14, 0);
        ctx.closePath();
        ctx.fill();
      }
      // Grime scuffs over stripes
      ctx.fillStyle = 'rgba(24, 26, 22, 0.32)';
      ctx.fillRect(0, 0, w, 6);
      ctx.fillRect(0, h - 6, w, 6);
    },
    { repeatX: 6, repeatY: 1, textures },
  );

  // 9. Dim greyscale empty institutional corridor stills for CRT monitors (NO text, NO people!)
  const makeCorridorStillTex = (seed: number, brightOffset: number) =>
    createCanvasTex(
      128,
      96,
      (ctx, w, h) => {
        const rng = makeRng(seed);
        ctx.fillStyle = '#182022';
        ctx.fillRect(0, 0, w, h);
        // Vanishing point institutional corridor perspective lines (abstract architecture only)
        const vx = w * (0.48 + (rng() - 0.5) * 0.12);
        const vy = h * 0.48;
        ctx.fillStyle = `rgba(116, 134, 138, ${0.22 + brightOffset})`;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(vx - 16, vy - 12);
        ctx.lineTo(vx - 16, vy + 14);
        ctx.lineTo(0, h);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = `rgba(98, 114, 118, ${0.18 + brightOffset})`;
        ctx.beginPath();
        ctx.moveTo(w, 0);
        ctx.lineTo(vx + 16, vy - 12);
        ctx.lineTo(vx + 16, vy + 14);
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();

        // Dim floor strip
        ctx.fillStyle = 'rgba(130, 148, 152, 0.24)';
        ctx.beginPath();
        ctx.moveTo(0, h);
        ctx.lineTo(vx - 16, vy + 14);
        ctx.lineTo(vx + 16, vy + 14);
        ctx.lineTo(w, h);
        ctx.closePath();
        ctx.fill();

        // Distant ceiling tube glint
        ctx.fillStyle = 'rgba(182, 206, 212, 0.45)';
        ctx.fillRect(vx - 8, vy - 22, 16, 3);
        ctx.fillRect(vx - 5, vy - 15, 10, 2);

        // Scanlines & dark vignette
        ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
        for (let y = 0; y < h; y += 3) {
          ctx.fillRect(0, y, w, 1);
        }
      },
      { textures },
    );

  // 10. Blurred illegible rota chart / graphic-mark record board / open register (ZERO text!)
  const chartTex = createCanvasTex(
    128,
    96,
    (ctx, w, h) => {
      const rng = makeRng(3010);
      ctx.fillStyle = '#9b9b88';
      ctx.fillRect(0, 0, w, h);
      // Grid lines only
      ctx.strokeStyle = 'rgba(42, 46, 40, 0.45)';
      ctx.lineWidth = 1;
      for (let x = 14; x < w; x += 18) {
        ctx.beginPath();
        ctx.moveTo(x, 12);
        ctx.lineTo(x, h - 10);
        ctx.stroke();
      }
      for (let y = 16; y < h; y += 12) {
        ctx.beginPath();
        ctx.moveTo(8, y);
        ctx.lineTo(w - 8, y);
        ctx.stroke();
      }
      // Blurred smudged horizontal bars (completely illegible)
      for (let r = 0; r < 6; r++) {
        for (let c = 0; c < 5; c++) {
          if (rng() > 0.35) {
            ctx.fillStyle = `rgba(38, 42, 36, ${0.22 + rng() * 0.25})`;
            ctx.fillRect(16 + c * 18, 19 + r * 12, 6 + rng() * 9, 3);
          }
        }
      }
      // Moisture yellowing stain
      const g = ctx.createRadialGradient(w * 0.78, h * 0.72, 4, w * 0.78, h * 0.72, 38);
      g.addColorStop(0, 'rgba(92, 80, 44, 0.42)');
      g.addColorStop(1, 'rgba(92, 80, 44, 0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, w, h);
    },
    { textures },
  );

  const registerTex = createCanvasTex(
    128,
    96,
    (ctx, w, h) => {
      const rng = makeRng(3011);
      ctx.fillStyle = '#a8a590';
      ctx.fillRect(0, 0, w, h);
      // Center book fold shadow
      ctx.fillStyle = 'rgba(30, 30, 24, 0.38)';
      ctx.fillRect(w * 0.5 - 3, 0, 6, h);
      // Horizontal blurred strokes only
      for (let y = 12; y < h - 10; y += 8) {
        ctx.fillStyle = 'rgba(42, 46, 38, 0.25)';
        ctx.fillRect(8, y, w * 0.36 * (0.5 + rng() * 0.5), 2);
        ctx.fillRect(w * 0.56, y, w * 0.34 * (0.4 + rng() * 0.6), 2);
      }
    },
    { textures },
  );

  const labelStripTex = createCanvasTex(
    128,
    24,
    (ctx, w, h) => {
      ctx.fillStyle = '#92917f';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = 'rgba(38, 40, 34, 0.45)';
      ctx.fillRect(10, 8, 28, 6);
      ctx.fillRect(48, 8, 34, 6);
      ctx.fillRect(92, 8, 24, 6);
    },
    { textures },
  );

  // 11. Procedural grime / scuff / puddle / spill / mold / rust decal textures
  const makeRadialDecalTex = (
    seed: number,
    innerRgba: string,
    midRgba: string,
    elongated = false,
  ) =>
    createCanvasTex(
      128,
      128,
      (ctx, w, h) => {
        const rng = makeRng(seed);
        ctx.clearRect(0, 0, w, h);
        const blobs = elongated ? 5 : 9;
        for (let i = 0; i < blobs; i++) {
          const cx = w * (0.5 + (rng() - 0.5) * (elongated ? 0.16 : 0.36));
          const cy = h * (0.5 + (rng() - 0.5) * (elongated ? 0.52 : 0.36));
          const r = elongated ? 14 + rng() * 18 : 18 + rng() * 28;
          const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
          g.addColorStop(0, innerRgba);
          g.addColorStop(0.55, midRgba);
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.fill();
        }
      },
      { textures },
    );

  const scuffDecalTex = makeRadialDecalTex(3020, 'rgba(20,22,19,0.52)', 'rgba(28,30,26,0.22)');
  const puddleDecalTex = makeRadialDecalTex(3021, 'rgba(32,42,40,0.62)', 'rgba(40,52,48,0.25)');
  const chemDecalTex = makeRadialDecalTex(3022, 'rgba(44,48,30,0.62)', 'rgba(66,64,34,0.24)');
  const moldDecalTex = makeRadialDecalTex(3023, 'rgba(26,34,24,0.62)', 'rgba(34,42,28,0.24)');
  const rustDecalTex = makeRadialDecalTex(3024, 'rgba(92,50,28,0.58)', 'rgba(78,44,24,0.22)', true);

  const makeMat = (params: THREE.MeshStandardMaterialParameters) =>
    reg(
      new THREE.MeshStandardMaterial({
        flatShading: true,
        ...params,
      }),
    );

  const concreteWall = makeMat({
    color: 0xffffff,
    map: concreteTex,
    roughness: 0.9,
    metalness: 0.04,
  });
  const concreteKickBand = makeMat({
    color: 0xffffff,
    map: concreteKickTex,
    roughness: 0.86,
    metalness: 0.05,
  });
  const concreteCeiling = makeMat({
    color: 0x484d45,
    map: concreteTex,
    roughness: 0.94,
    metalness: 0.03,
  });
  const concreteDark = makeMat({
    color: 0x353934,
    map: concreteTex,
    roughness: 0.92,
    metalness: 0.05,
  });
  const tileYellowedWall = makeMat({
    color: 0xffffff,
    map: tileYellowedTex,
    roughness: 0.48,
    metalness: 0.06,
  });
  const tileSkirtStained = makeMat({
    color: 0xffffff,
    map: tileSkirtTex,
    roughness: 0.52,
    metalness: 0.05,
  });
  const linoleumWorn = makeMat({
    color: 0xffffff,
    map: linoleumTex,
    roughness: 0.68,
    metalness: 0.05,
  });
  const tileFloorDamp = makeMat({
    color: 0xffffff,
    map: dampTileFloorTex,
    roughness: 0.34,
    metalness: 0.1,
  });
  const rubberMatDark = makeMat({
    color: 0xffffff,
    map: rubberMatTex,
    roughness: 0.84,
    metalness: 0.06,
  });
  const epoxyDark = makeMat({
    color: 0x343835,
    roughness: 0.42,
    metalness: 0.12,
  });
  const epoxyPaleStained = makeMat({
    color: 0x6c726b,
    map: linoleumTex,
    roughness: 0.38,
    metalness: 0.1,
  });
  const stonePolishedDark = makeMat({
    color: 0x262a28,
    roughness: 0.24,
    metalness: 0.18,
  });
  const hazardFloorFrame = makeMat({
    color: 0xffffff,
    map: hazardTex,
    roughness: 0.72,
    metalness: 0.06,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });

  const steelOxidized = makeMat({
    color: 0x4b514a,
    roughness: 0.56,
    metalness: 0.64,
  });
  const steelDarkRack = makeMat({
    color: 0x2c312d,
    roughness: 0.58,
    metalness: 0.58,
  });
  const steelDoorHeavy = makeMat({
    color: 0x424a42,
    roughness: 0.62,
    metalness: 0.52,
  });
  const stainlessBench = makeMat({
    color: 0x89908a,
    roughness: 0.34,
    metalness: 0.78,
  });
  const brassAged = makeMat({
    color: 0x8d7948,
    roughness: 0.44,
    metalness: 0.76,
  });
  const woodAged = makeMat({
    color: 0x5c4c3a,
    roughness: 0.86,
    metalness: 0.04,
  });
  const woodBaton = makeMat({
    color: 0x4e3c2c,
    roughness: 0.62,
    metalness: 0.06,
  });
  const ceramicChipped = makeMat({
    color: 0x9ea296,
    roughness: 0.36,
    metalness: 0.06,
  });
  const curtainDampCloth = makeMat({
    color: 0x7c8276,
    roughness: 0.92,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const curtainHeavyDark = makeMat({
    color: 0x2b302c,
    roughness: 0.94,
    metalness: 0.02,
    side: THREE.DoubleSide,
  });
  const blanketGrey = makeMat({
    color: 0x585d58,
    roughness: 0.94,
    metalness: 0.02,
  });
  const towelDamp = makeMat({
    color: 0x72786e,
    roughness: 0.95,
    metalness: 0.02,
  });
  const apronWorn = makeMat({
    color: 0x4d5446,
    roughness: 0.76,
    metalness: 0.06,
  });
  const latexPale = makeMat({
    color: 0xa4a38d,
    roughness: 0.58,
    metalness: 0.04,
  });
  const pipeLagged = makeMat({
    color: 0x6b6c5f,
    roughness: 0.92,
    metalness: 0.05,
  });
  const extinguisherMutedRed = makeMat({
    color: 0x6f322c,
    roughness: 0.5,
    metalness: 0.34,
  });
  const tapeBrown = makeMat({
    color: 0x64513f,
    roughness: 0.86,
    metalness: 0.04,
  });
  const tapeGrey = makeMat({
    color: 0x5b605c,
    roughness: 0.86,
    metalness: 0.04,
  });
  const tapeOlive = makeMat({
    color: 0x4c5642,
    roughness: 0.86,
    metalness: 0.04,
  });
  const tapeSpoolDark = makeMat({
    color: 0x262826,
    roughness: 0.54,
    metalness: 0.35,
  });

  const frostedGlass = makeMat({
    color: 0x8e9990,
    roughness: 0.56,
    metalness: 0.08,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const mirrorFoggy = makeMat({
    color: 0x747e78,
    roughness: 0.34,
    metalness: 0.78,
    flatShading: false,
  });
  const oneWayGlass = makeMat({
    color: 0x1b2322,
    roughness: 0.16,
    metalness: 0.72,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
    flatShading: false,
  });
  const mirrorGhostMat = reg(
    new THREE.MeshBasicMaterial({
      color: 0x9aa6a2,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    }),
  );
  const jarGlass = makeMat({
    color: 0xa0b2a0,
    roughness: 0.22,
    metalness: 0.16,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    flatShading: false,
  });
  const liquidMurky = makeMat({
    color: 0x6a724a,
    roughness: 0.24,
    metalness: 0.08,
    transparent: true,
    opacity: 0.84,
    flatShading: false,
  });
  const silhouetteMuted = makeMat({
    color: 0x262a20,
    roughness: 0.84,
    metalness: 0.04,
  });

  const crtStaticSnow = reg(createCrtStaticShader(uShaderTime));
  const crtCorridorStillA = makeMat({
    color: 0xffffff,
    map: makeCorridorStillTex(3031, 0.04),
    emissive: 0x6a8086,
    emissiveMap: makeCorridorStillTex(3031, 0.04),
    emissiveIntensity: 0.78,
    roughness: 0.58,
    metalness: 0.02,
    flatShading: false,
  });
  const crtCorridorStillB = makeMat({
    color: 0xffffff,
    map: makeCorridorStillTex(3032, -0.02),
    emissive: 0x5f747a,
    emissiveMap: makeCorridorStillTex(3032, -0.02),
    emissiveIntensity: 0.72,
    roughness: 0.58,
    metalness: 0.02,
    flatShading: false,
  });

  const chartIllegible = makeMat({
    color: 0xffffff,
    map: chartTex,
    roughness: 0.88,
    metalness: 0.02,
  });
  const paperRegister = makeMat({
    color: 0xffffff,
    map: registerTex,
    roughness: 0.9,
    metalness: 0.02,
  });
  const clipboardGraphic = makeMat({
    color: 0xffffff,
    map: chartTex,
    roughness: 0.86,
    metalness: 0.02,
  });
  const labelStripBlurred = makeMat({
    color: 0xffffff,
    map: labelStripTex,
    roughness: 0.88,
    metalness: 0.02,
  });

  // Institutional muted emitters (NO neon magenta/cyan)
  const lamp4200K = makeMat({
    color: 0xdbe6ec,
    emissive: 0xcadce5,
    emissiveIntensity: 2.1,
    roughness: 0.25,
    metalness: 0.04,
  });
  const lamp4000K = makeMat({
    color: 0xe0e6de,
    emissive: 0xd0dcd2,
    emissiveIntensity: 1.95,
    roughness: 0.25,
    metalness: 0.04,
  });
  const lamp4000KFlicker = makeMat({
    color: 0xd4dcd2,
    emissive: 0xc6d4c8,
    emissiveIntensity: 1.5,
    roughness: 0.25,
    metalness: 0.04,
  });
  const lamp2700K = makeMat({
    color: 0xefc68d,
    emissive: 0xe09e54,
    emissiveIntensity: 2.15,
    roughness: 0.24,
    metalness: 0.04,
  });
  const lamp4500KGreen = makeMat({
    color: 0xcfe2cb,
    emissive: 0xb0d1ae,
    emissiveIntensity: 2.0,
    roughness: 0.25,
    metalness: 0.04,
  });
  const lampWallSlot = makeMat({
    color: 0xc8d0ca,
    emissive: 0xaab6ae,
    emissiveIntensity: 1.45,
    roughness: 0.28,
    metalness: 0.05,
  });
  const ledMutedRed = makeMat({
    color: 0x8f342d,
    emissive: 0xb83a2d,
    emissiveIntensity: 1.6,
    roughness: 0.3,
    metalness: 0.05,
  });
  const ledMutedGreen = makeMat({
    color: 0x456f48,
    emissive: 0x5c9658,
    emissiveIntensity: 1.45,
    roughness: 0.3,
    metalness: 0.05,
  });

  // Procedural surface wear decals (polygonOffset prevents any coplanar Z-fighting)
  const makeDecalMat = (
    map: THREE.Texture,
    roughness: number,
    metalness: number,
    opacity = 0.88,
  ) =>
    makeMat({
      color: 0xffffff,
      map,
      transparent: true,
      opacity,
      depthWrite: false,
      roughness,
      metalness,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
      flatShading: false,
    });

  const decalScuff = makeDecalMat(scuffDecalTex, 0.92, 0.02, 0.78);
  const decalWaterPuddle = makeDecalMat(puddleDecalTex, 0.12, 0.28, 0.76);
  const decalChemicalSpill = makeDecalMat(chemDecalTex, 0.22, 0.16, 0.82);
  const decalMoldPatch = makeDecalMat(moldDecalTex, 0.95, 0.01, 0.74);
  const decalRustStreak = makeDecalMat(rustDecalTex, 0.86, 0.12, 0.76);

  const floorFogSheet = reg(createFloorFogShader(uShaderTime, 0x7b857e));
  const beamCold = reg(createVolumetricBeamShader(uShaderTime, 0xb8cad0, 0.075));
  const beamWarm = reg(createVolumetricBeamShader(uShaderTime, 0xd8a86a, 0.095));
  const beamGreenish = reg(createVolumetricBeamShader(uShaderTime, 0xa8c6a6, 0.085));

  return {
    concreteWall,
    concreteKickBand,
    concreteCeiling,
    concreteDark,
    tileYellowedWall,
    tileSkirtStained,
    linoleumWorn,
    tileFloorDamp,
    rubberMatDark,
    epoxyDark,
    epoxyPaleStained,
    stonePolishedDark,
    hazardFloorFrame,
    steelOxidized,
    steelDarkRack,
    steelDoorHeavy,
    stainlessBench,
    brassAged,
    woodAged,
    woodBaton,
    ceramicChipped,
    curtainDampCloth,
    curtainHeavyDark,
    blanketGrey,
    towelDamp,
    apronWorn,
    latexPale,
    pipeLagged,
    extinguisherMutedRed,
    tapeBrown,
    tapeGrey,
    tapeOlive,
    tapeSpoolDark,
    frostedGlass,
    mirrorFoggy,
    oneWayGlass,
    mirrorGhostMat,
    jarGlass,
    liquidMurky,
    silhouetteMuted,
    crtStaticSnow,
    crtCorridorStillA,
    crtCorridorStillB,
    chartIllegible,
    paperRegister,
    clipboardGraphic,
    labelStripBlurred,
    lamp4200K,
    lamp4000K,
    lamp4000KFlicker,
    lamp2700K,
    lamp4500KGreen,
    lampWallSlot,
    ledMutedRed,
    ledMutedGreen,
    decalScuff,
    decalWaterPuddle,
    decalChemicalSpill,
    decalMoldPatch,
    decalRustStreak,
    floorFogSheet,
    beamCold,
    beamWarm,
    beamGreenish,
    allMaterials: materials,
    dispose: () => {
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
