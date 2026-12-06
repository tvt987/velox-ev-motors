import * as THREE from 'three';
import type { PaintOption } from '../types/velox';

/**
 * Normalizes ExtrudeGeometry / LatheGeometry UVs using world-space box projection
 * so top caps and vertical beveled side walls share identical texel density (Rule 2: zero zebra stripes).
 */
export function normalizeWorldBoxUVs(geo: THREE.BufferGeometry, texelsPerMeter = 1.6): void {
  geo.computeVertexNormals();
  const pos = geo.getAttribute('position');
  const norm = geo.getAttribute('normal');
  if (!pos || !norm) return;

  const uvArray = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ax = Math.abs(norm.getX(i));
    const ay = Math.abs(norm.getY(i));
    const az = Math.abs(norm.getZ(i));

    let u: number;
    let v: number;
    if (ay >= ax && ay >= az) {
      u = x * texelsPerMeter;
      v = z * texelsPerMeter;
    } else if (ax >= az) {
      u = z * texelsPerMeter;
      v = y * texelsPerMeter;
    } else {
      u = x * texelsPerMeter;
      v = y * texelsPerMeter;
    }
    uvArray[i * 2] = u;
    uvArray[i * 2 + 1] = v;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uvArray, 2));
}

/**
 * Merges static BufferGeometries sharing a material into ONE draw call, disposing temporary inputs.
 */
export function mergeStaticGeometries(
  geometries: THREE.BufferGeometry[],
  disposeInputs = true,
): THREE.BufferGeometry {
  if (geometries.length === 0) {
    return new THREE.BufferGeometry();
  }

  const nonIndexedList = geometries.map((g) => (g.index ? g.toNonIndexed() : g.clone()));
  let totalVerts = 0;
  let hasStreamMeta = false;
  for (let i = 0; i < nonIndexedList.length; i += 1) {
    const g = nonIndexedList[i];
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    const p = g.getAttribute('position');
    totalVerts += p ? p.count : 0;
    if (g.getAttribute('aStreamKind')) hasStreamMeta = true;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const streamKinds = hasStreamMeta ? new Float32Array(totalVerts) : null;

  let vOffset = 0;
  for (let i = 0; i < nonIndexedList.length; i += 1) {
    const g = nonIndexedList[i];
    const pos = g.getAttribute('position');
    const norm = g.getAttribute('normal');
    const uv = g.getAttribute('uv');
    const sk = g.getAttribute('aStreamKind');
    const count = pos ? pos.count : 0;

    for (let v = 0; v < count; v += 1) {
      const dst3 = (vOffset + v) * 3;
      const dst2 = (vOffset + v) * 2;
      positions[dst3] = pos.getX(v);
      positions[dst3 + 1] = pos.getY(v);
      positions[dst3 + 2] = pos.getZ(v);

      if (norm) {
        normals[dst3] = norm.getX(v);
        normals[dst3 + 1] = norm.getY(v);
        normals[dst3 + 2] = norm.getZ(v);
      } else {
        normals[dst3 + 1] = 1;
      }

      if (uv) {
        uvs[dst2] = uv.getX(v);
        uvs[dst2 + 1] = uv.getY(v);
      } else {
        uvs[dst2] = positions[dst3] * 0.5;
        uvs[dst2 + 1] = positions[dst3 + 2] * 0.5;
      }

      if (streamKinds) {
        streamKinds[vOffset + v] = sk ? sk.getX(v) : 0;
      }
    }

    vOffset += count;
    g.dispose();
  }

  if (disposeInputs) {
    for (let i = 0; i < geometries.length; i += 1) {
      geometries[i].dispose();
    }
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  if (streamKinds) {
    merged.setAttribute('aStreamKind', new THREE.BufferAttribute(streamKinds, 1));
  }
  return merged;
}

// ============================================================================
// PROCEDURAL PBR TEXTURE FOUNDRY (Rule 2: normalScale <= 0.24, tiling >= 0.35)
// ============================================================================

export interface VeloxPbrTexturePack {
  carbonAlbedo: THREE.DataTexture;
  carbonNormal: THREE.DataTexture;
  carbonRoughness: THREE.DataTexture;
  rotorNormal: THREE.DataTexture;
  rotorRoughness: THREE.DataTexture;
  leatherAlbedo: THREE.DataTexture;
  leatherNormal: THREE.DataTexture;
  leatherRoughness: THREE.DataTexture;
  tireNormal: THREE.DataTexture;
  tireRoughness: THREE.DataTexture;
  alloyNormal: THREE.DataTexture;
  alloyRoughness: THREE.DataTexture;
  dispose: () => void;
}

function makeHeightToNormalAndRoughness(
  size: number,
  heightFn: (u: number, v: number, ix: number, iy: number) => number,
  roughBase: number,
  roughSpan: number,
  normalStrength: number,
  repeat: number,
): { normal: THREE.DataTexture; roughness: THREE.DataTexture; heights: Float32Array } {
  const heights = new Float32Array(size * size);
  for (let y = 0; y < size; y += 1) {
    const v = y / size;
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      heights[y * size + x] = heightFn(u, v, x, y);
    }
  }

  const strength = Math.min(0.6, Math.max(0.05, normalStrength));
  const normBytes = new Uint8Array(size * size * 4);
  const roughBytes = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y += 1) {
    const ym = (y - 1 + size) % size;
    const yp = (y + 1) % size;
    for (let x = 0; x < size; x += 1) {
      const xm = (x - 1 + size) % size;
      const xp = (x + 1) % size;
      const hC = heights[y * size + x];
      const dX = (heights[y * size + xp] - heights[y * size + xm]) * strength;
      const dY = (heights[yp * size + x] - heights[ym * size + x]) * strength;
      const invLen = 1 / Math.hypot(dX, dY, 1);
      const nx = -dX * invLen;
      const ny = -dY * invLen;
      const nz = invLen;

      const idx = (y * size + x) * 4;
      normBytes[idx] = Math.round((nx * 0.5 + 0.5) * 255);
      normBytes[idx + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      normBytes[idx + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      normBytes[idx + 3] = 255;

      const rVal = Math.max(0.04, Math.min(0.98, roughBase + (hC - 0.5) * roughSpan));
      const rByte = Math.round(rVal * 255);
      roughBytes[idx] = rByte;
      roughBytes[idx + 1] = rByte;
      roughBytes[idx + 2] = rByte;
      roughBytes[idx + 3] = 255;
    }
  }

  const setupTex = (bytes: Uint8Array, srgb: boolean): THREE.DataTexture => {
    const tex = new THREE.DataTexture(bytes, size, size, THREE.RGBAFormat);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeat, repeat);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.needsUpdate = true;
    return tex;
  };

  return {
    normal: setupTex(normBytes, false),
    roughness: setupTex(roughBytes, false),
    heights,
  };
}

export function createVeloxPbrTexturePack(): VeloxPbrTexturePack {
  const size = 64;

  // 1) Forged Satin Carbon Weave PBR Stack
  const carbonStack = makeHeightToNormalAndRoughness(
    size,
    (u, v) => {
      const a = Math.sin((u * 14 + v * 6) * Math.PI * 2);
      const b = Math.cos((v * 14 - u * 6) * Math.PI * 2);
      const flake = Math.sin(u * 37.0) * Math.cos(v * 41.0);
      return 0.5 + 0.24 * (a * b) + 0.2 * flake;
    },
    0.28,
    0.16,
    0.45,
    2.4,
  );
  const carbonAlbedoBytes = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    const h = carbonStack.heights[i];
    const c = Math.round(18 + h * 36);
    carbonAlbedoBytes[i * 4] = c;
    carbonAlbedoBytes[i * 4 + 1] = c + 4;
    carbonAlbedoBytes[i * 4 + 2] = c + 10;
    carbonAlbedoBytes[i * 4 + 3] = 255;
  }
  const carbonAlbedo = new THREE.DataTexture(carbonAlbedoBytes, size, size, THREE.RGBAFormat);
  carbonAlbedo.wrapS = THREE.RepeatWrapping;
  carbonAlbedo.wrapT = THREE.RepeatWrapping;
  carbonAlbedo.repeat.set(2.4, 2.4);
  carbonAlbedo.colorSpace = THREE.SRGBColorSpace;
  carbonAlbedo.generateMipmaps = true;
  carbonAlbedo.needsUpdate = true;

  // 2) Cross-Drilled Carbon-Ceramic Brake Rotor Micro-Grooves
  const rotorStack = makeHeightToNormalAndRoughness(
    size,
    (u, v) => {
      const dx = u - 0.5;
      const dy = v - 0.5;
      const r = Math.hypot(dx, dy) * 2;
      const ang = Math.atan2(dy, dx);
      const rings = Math.sin(r * 48.0) * 0.25;
      const slots = Math.cos(ang * 12.0 + r * 3.0) > 0.92 && r > 0.38 && r < 0.94 ? -0.35 : 0;
      return 0.5 + rings + slots;
    },
    0.26,
    0.18,
    0.48,
    1.0,
  );

  // 3) Perforated Nappa & Alcantara Micro-Grain
  const leatherStack = makeHeightToNormalAndRoughness(
    size,
    (u, v, ix, iy) => {
      const cell = ((ix % 6 === 0 && iy % 6 === 0) ? -0.28 : 0.08);
      const grain = Math.sin(u * 53.0 + Math.cos(v * 47.0)) * 0.14;
      return 0.5 + cell + grain;
    },
    0.64,
    0.18,
    0.36,
    3.2,
  );
  const leatherAlbedoBytes = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i += 1) {
    const h = leatherStack.heights[i];
    const c = Math.round(200 + (h - 0.5) * 48);
    const cl = Math.max(150, Math.min(250, c));
    leatherAlbedoBytes[i * 4] = cl;
    leatherAlbedoBytes[i * 4 + 1] = cl;
    leatherAlbedoBytes[i * 4 + 2] = Math.min(255, cl + 4);
    leatherAlbedoBytes[i * 4 + 3] = 255;
  }
  const leatherAlbedo = new THREE.DataTexture(leatherAlbedoBytes, size, size, THREE.RGBAFormat);
  leatherAlbedo.wrapS = THREE.RepeatWrapping;
  leatherAlbedo.wrapT = THREE.RepeatWrapping;
  leatherAlbedo.repeat.set(3.2, 3.2);
  leatherAlbedo.colorSpace = THREE.SRGBColorSpace;
  leatherAlbedo.generateMipmaps = true;
  leatherAlbedo.needsUpdate = true;

  // 4) Motorsport Semi-Slick Tire Tread & Sidewall Ribbing
  const tireStack = makeHeightToNormalAndRoughness(
    size,
    (u, v) => {
      const sipes = Math.sin((u * 18.0 + Math.abs(v - 0.5) * 8.0) * Math.PI * 2) * 0.28;
      const centerChannel = Math.abs(v - 0.34) < 0.035 || Math.abs(v - 0.66) < 0.035 ? -0.35 : 0.05;
      return 0.5 + sipes + centerChannel;
    },
    0.88,
    0.12,
    0.42,
    2.0,
  );

  // 5) Anodized Brushed Forged Alloy
  const alloyStack = makeHeightToNormalAndRoughness(
    size,
    (u, v) => 0.5 + Math.sin(u * 96.0) * 0.22 + Math.cos(v * 24.0) * 0.06,
    0.18,
    0.1,
    0.3,
    2.0,
  );

  const allTextures: THREE.Texture[] = [
    carbonAlbedo,
    carbonStack.normal,
    carbonStack.roughness,
    rotorStack.normal,
    rotorStack.roughness,
    leatherAlbedo,
    leatherStack.normal,
    leatherStack.roughness,
    tireStack.normal,
    tireStack.roughness,
    alloyStack.normal,
    alloyStack.roughness,
  ];

  return {
    carbonAlbedo,
    carbonNormal: carbonStack.normal,
    carbonRoughness: carbonStack.roughness,
    rotorNormal: rotorStack.normal,
    rotorRoughness: rotorStack.roughness,
    leatherAlbedo,
    leatherNormal: leatherStack.normal,
    leatherRoughness: leatherStack.roughness,
    tireNormal: tireStack.normal,
    tireRoughness: tireStack.roughness,
    alloyNormal: alloyStack.normal,
    alloyRoughness: alloyStack.roughness,
    dispose: () => {
      for (let i = 0; i < allTextures.length; i += 1) {
        allTextures[i].dispose();
      }
    },
  };
}

// ============================================================================
// 1. CarPaintFlakeIridescentGLSL — Dual-Lobe GGX Clearcoat + Micro-Flakes + Fresnel Iridescence
// ============================================================================

const CAR_PAINT_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = position;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const CAR_PAINT_FRAGMENT = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uAccentColor;
  uniform vec3 uIridescentColor;
  uniform float uRoughness;
  uniform float uDaylightMix;
  uniform float uXrayMix;
  uniform float uTime;
  uniform vec3 uKeyLightDir;
  uniform vec3 uRimLightDir;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vLocalPos;

  float ggxD(float NdotH, float rough) {
    float a = max(0.025, rough * rough);
    float a2 = a * a;
    float d = (NdotH * NdotH) * (a2 - 1.0) + 1.0;
    return a2 / max(0.0001, 3.14159265 * d * d);
  }

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float NdotV = max(0.001, dot(N, V));

    // Metallic micro-flake perturbation in object space (consistent under turntable rotation)
    vec3 flakeCell = floor(vLocalPos * 72.0);
    float f1 = hash31(flakeCell);
    float f2 = hash31(flakeCell + vec3(13.7, 7.1, 19.3));
    vec3 flakeOffset = normalize(vec3(f1 - 0.5, f2 - 0.5, (f1 * f2) - 0.25)) * 0.055;
    vec3 Nf = normalize(N + flakeOffset);

    // Grazing-angle thin-film Fresnel iridescence shift
    float fresnel = pow(1.0 - NdotV, 3.1);
    float midShift = pow(1.0 - NdotV, 1.45);
    vec3 pigment = mix(uBaseColor, uAccentColor, midShift * 0.48);
    pigment = mix(pigment, uIridescentColor, fresnel * 0.56);

    vec3 L1 = normalize(uKeyLightDir);
    vec3 H1 = normalize(L1 + V);
    float NdotL1 = max(0.0, dot(N, L1));
    float NdotH1 = max(0.0, dot(Nf, H1));
    float NdotH1Clear = max(0.0, dot(N, H1));

    vec3 L2 = normalize(uRimLightDir);
    vec3 H2 = normalize(L2 + V);
    float NdotL2 = max(0.0, dot(N, L2));
    float NdotH2 = max(0.0, dot(Nf, H2));
    float NdotH2Clear = max(0.0, dot(N, H2));

    // Base metallic GGX lobe + micro-flake glint
    float baseD1 = ggxD(NdotH1, uRoughness);
    float baseD2 = ggxD(NdotH2, uRoughness * 1.15);
    float flakeSparkle = smoothstep(0.86, 0.995, hash31(flakeCell * 1.7)) * pow(max(0.0, dot(Nf, H1)), 18.0);

    // Razor-sharp polyurethane clearcoat GGX lobe (replaces expensive SwiftShader clearcoat pass!)
    float ccF = 0.045 + 0.955 * pow(1.0 - NdotV, 4.5);
    float ccD1 = min(14.0, ggxD(NdotH1Clear, 0.052));
    float ccD2 = min(10.0, ggxD(NdotH2Clear, 0.068));

    // Analytical studio softbox & Alpine sky reflection ribbons
    vec3 R = reflect(-V, N);
    float topRibbonA = smoothstep(0.42, 0.72, R.y) * (1.0 - smoothstep(0.18, 0.44, abs(abs(R.z) - 0.36)));
    float spineRibbon = smoothstep(0.55, 0.88, R.y) * (1.0 - smoothstep(0.04, 0.14, abs(R.z)));
    float sideCove = smoothstep(0.02, 0.24, R.y) * (1.0 - smoothstep(0.26, 0.52, R.y)) * smoothstep(0.52, 0.85, abs(R.z));
    float horizonCut = 1.0 - 0.45 * smoothstep(-0.08, 0.05, R.y) * (1.0 - smoothstep(0.05, 0.16, R.y));

    vec3 darkEnv =
      pigment * (0.24 + 0.38 * smoothstep(-0.3, 0.8, R.y)) * horizonCut +
      vec3(0.95, 0.98, 1.0) * (topRibbonA * 0.72 + spineRibbon * 0.56) * (0.35 + 0.65 * ccF) +
      vec3(0.38, 0.72, 1.0) * (sideCove * 0.46);

    vec3 daylightEnv =
      pigment * (0.48 + 0.52 * smoothstep(-0.4, 0.9, R.y)) +
      vec3(1.0, 0.98, 0.95) * (topRibbonA * 0.62 + spineRibbon * 0.48) +
      vec3(0.76, 0.88, 1.0) * (sideCove * 0.38 + fresnel * 0.34);

    vec3 envRefl = mix(darkEnv, daylightEnv, uDaylightMix);

    vec3 keyCol = mix(vec3(0.96, 0.98, 1.0), vec3(1.0, 0.97, 0.91), uDaylightMix);
    vec3 rimCol = mix(vec3(0.22, 0.68, 0.98), vec3(0.68, 0.84, 1.0), uDaylightMix);

    vec3 directColor =
      pigment * (0.16 + 0.74 * NdotL1) * keyCol +
      pigment * (0.32 * NdotL2) * rimCol +
      pigment * (baseD1 * 0.24 * NdotL1 + baseD2 * 0.16 * NdotL2) +
      (uAccentColor * 1.35 + vec3(0.35)) * flakeSparkle * 0.85 +
      keyCol * (ccD1 * 0.15 * NdotL1) +
      rimCol * (ccD2 * 0.11 * NdotL2);

    vec3 litPaint = mix(directColor, envRefl + directColor * 0.58, 0.62);

    // X-Ray 800V Cutaway holographic monocoque ghost blend
    float scanLine = 0.5 + 0.5 * sin(vLocalPos.x * 18.0 - uTime * 3.4);
    vec3 xrayShell = mix(vec3(0.06, 0.32, 0.56), vec3(0.22, 0.86, 0.98), fresnel) + vec3(0.12, 0.78, 0.65) * scanLine * 0.18;
    vec3 finalRgb = mix(litPaint, xrayShell, uXrayMix);
    float finalAlpha = mix(1.0, clamp(0.11 + fresnel * 0.44, 0.11, 0.62), uXrayMix);

    gl_FragColor = vec4(finalRgb, finalAlpha);
  }
`;

const PAINT_IRIDESCENT_HEX: Record<string, number> = {
  cobalt: 0x38bdf8,
  obsidian: 0x60a5fa,
  glacier: 0xe0f2fe,
  lime: 0x34d399,
  tungsten: 0xfbbf24,
  magma: 0xfb923c,
};

export function applyPaintToCarMaterial(
  mat: THREE.ShaderMaterial,
  paint: PaintOption,
): void {
  const baseUniform = mat.uniforms.uBaseColor?.value as THREE.Color | undefined;
  const accentUniform = mat.uniforms.uAccentColor?.value as THREE.Color | undefined;
  const iridUniform = mat.uniforms.uIridescentColor?.value as THREE.Color | undefined;
  if (baseUniform) baseUniform.set(paint.hex);
  if (accentUniform) accentUniform.set(paint.accentHex);
  if (iridUniform) iridUniform.setHex(PAINT_IRIDESCENT_HEX[paint.id] ?? 0x38bdf8);
  if (mat.uniforms.uRoughness) {
    mat.uniforms.uRoughness.value = Math.max(0.12, Math.min(0.26, paint.roughness));
  }
}

export function createCarPaintFlakeIridescentMaterial(paint: PaintOption): THREE.ShaderMaterial {
  const base = new THREE.Color(paint.hex);
  const accent = new THREE.Color(paint.accentHex);
  const irid = new THREE.Color(PAINT_IRIDESCENT_HEX[paint.id] ?? 0x38bdf8);

  const mat = new THREE.ShaderMaterial({
    vertexShader: CAR_PAINT_VERTEX,
    fragmentShader: CAR_PAINT_FRAGMENT,
    uniforms: {
      uBaseColor: { value: base },
      uAccentColor: { value: accent },
      uIridescentColor: { value: irid },
      uRoughness: { value: Math.max(0.12, Math.min(0.26, paint.roughness)) },
      uDaylightMix: { value: 0.0 },
      uXrayMix: { value: 0.0 },
      uTime: { value: 0.0 },
      uKeyLightDir: { value: new THREE.Vector3(-5.8, 8.8, 5.4).normalize() },
      uRimLightDir: { value: new THREE.Vector3(6.2, 4.4, -5.2).normalize() },
    },
    transparent: false,
    depthWrite: true,
  });
  mat.userData.tvtCustomShader = 'CarPaintFlakeIridescentGLSL';
  return mat;
}

// ============================================================================
// 2. WetAsphaltMidnightGLSL — Rain-Slicked Turntable & Highway + DRL/OLED Streaks
//    (Rule 10: Analytic wave partial derivatives dh/dx, dh/dz — zero fbm3 stalls!)
// ============================================================================

const WET_ASPHALT_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec2 vUv;

  void main() {
    vUv = uv;
    vec4 wp = modelMatrix * vec4(position, 1.0);
    vWorldPos = wp.xyz;
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const WET_ASPHALT_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uScrollOffset;
  uniform float uSpeedKmh;
  uniform float uDaylightMix;
  uniform float uHeadlightGlow;
  uniform float uBrakeFlare;
  uniform float uIsHighway;

  varying vec3 vWorldPos;
  varying vec2 vUv;

  float hash21(vec2 p) {
    p = fract(p * vec2(123.34, 456.21));
    p += dot(p, p + 45.32);
    return fract(p.x * p.y);
  }

  float noise2(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    vec2 u = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x),
      mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x),
      u.y
    );
  }

  void main() {
    float scrollX = vWorldPos.x - uScrollOffset * 20.0;
    vec2 surfCoord = vec2(scrollX, vWorldPos.z);

    // Lightweight 2-octave damp puddle mask + analytic wave derivatives (Rule 10)
    float puddle = noise2(surfCoord * 0.42) * 0.65 + noise2(surfCoord * 1.15) * 0.35;
    float wetness = smoothstep(0.32, 0.74, puddle) * (1.0 - uDaylightMix * 0.82);

    float wPhaseA = surfCoord.x * 3.4 + surfCoord.y * 2.7 - uTime * 1.8;
    float wPhaseB = surfCoord.x * -2.1 + surfCoord.y * 4.3 + uTime * 1.35;
    float dhdx = (3.4 * cos(wPhaseA) - 2.1 * cos(wPhaseB)) * 0.012 * wetness;
    float dhdz = (2.7 * cos(wPhaseA) + 4.3 * cos(wPhaseB)) * 0.012 * wetness;
    vec3 N = normalize(vec3(-dhdx, 1.0, -dhdz));

    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(0.02, dot(N, V)), 3.6);
    float microGrain = (hash21(floor(surfCoord * 28.0)) - 0.5) * 0.035;

    // Base tarmac / Alpine honed stone albedo
    vec3 darkTarmac = vec3(0.032, 0.048, 0.082) + microGrain * (1.0 - wetness * 0.7);
    vec3 wetMirrorTint = vec3(0.055, 0.11, 0.20) * (0.45 + 0.55 * fresnel);
    vec3 midnightCol = mix(darkTarmac, wetMirrorTint, wetness * 0.78);

    vec3 alpineStone = vec3(0.84, 0.87, 0.92) + microGrain * 0.6;
    vec3 col = mix(midnightCol, alpineStone, uDaylightMix);

    if (uIsHighway < 0.5) {
      // SHOWROOM ATELIER TURNTABLE RINGS & RADIAL FALLOFF
      float r = length(vWorldPos.xz);
      float edgeFade = 1.0 - smoothstep(6.2, 9.5, r);

      float ringInner = 1.0 - smoothstep(0.0, 0.022, abs(r - 2.60));
      float ringMain = 1.0 - smoothstep(0.0, 0.028, abs(r - 3.28));
      float ringOuter = 1.0 - smoothstep(0.0, 0.022, abs(r - 4.20));

      vec3 ringColDark = vec3(0.18, 0.62, 0.98) * ringMain * 0.72 +
                         vec3(0.52, 0.82, 0.12) * ringInner * 0.35 +
                         vec3(0.14, 0.78, 0.92) * ringOuter * 0.38;
      vec3 ringColLight = vec3(0.15, 0.32, 0.68) * (ringMain * 0.42 + ringOuter * 0.22 + ringInner * 0.18);
      col += mix(ringColDark, ringColLight, uDaylightMix);

      // Overhead softbox mirror reflection ribbons on wet obsidian plinth
      vec3 R = reflect(-V, N);
      float softboxRefl = smoothstep(0.45, 0.85, R.y) * (1.0 - smoothstep(0.12, 0.38, abs(abs(vWorldPos.z) - 1.55)));
      col += vec3(0.42, 0.66, 0.96) * softboxRefl * wetness * 0.32 * edgeFade;

      // Car contact ambient occlusion shadow ellipse
      float carAo = exp(-pow(vWorldPos.x / 2.35, 2.0) - pow(vWorldPos.z / 1.08, 2.0));
      col *= (1.0 - carAo * mix(0.68, 0.44, uDaylightMix));

      // Front Matrix DRL ice-blue wet reflection streak & Rear Crimson OLED tailblade pool
      float frontPool = exp(-pow((vWorldPos.x + 3.35) / 1.35, 2.0) - pow((abs(vWorldPos.z) - 0.58) / 0.52, 2.0));
      float rearPool = exp(-pow((vWorldPos.x - 3.15) / 1.25, 2.0) - pow(vWorldPos.z / 1.15, 2.0));
      float wetBoost = mix(0.65 + wetness * 0.85, 0.14, uDaylightMix);
      col += vec3(0.45, 0.78, 1.0) * frontPool * uHeadlightGlow * 0.48 * wetBoost;
      col += vec3(1.0, 0.14, 0.22) * rearPool * (0.28 + uBrakeFlare * 0.65) * wetBoost;

      col *= mix(0.35 + 0.65 * edgeFade, 0.82 + 0.18 * edgeFade, uDaylightMix);
    } else {
      // 3-LANE WET-ASPHALT MIDNIGHT HIGHWAY
      float absZ = abs(vWorldPos.z);
      float outerCyan = (1.0 - smoothstep(0.0, 0.11, abs(vWorldPos.z + 4.35)));
      float outerLime = (1.0 - smoothstep(0.0, 0.11, abs(vWorldPos.z - 4.35)));
      float laneDiv = (1.0 - smoothstep(0.0, 0.075, abs(absZ - 1.48))) * step(0.42, fract(scrollX * 0.16));

      // Wet tire-track specular sheen along all 3 lanes
      float trackSheen = exp(-pow((abs(fract((vWorldPos.z + 4.5) / 3.0) - 0.5) - 0.22) / 0.12, 2.0));
      col += vec3(0.14, 0.46, 0.78) * trackSheen * (0.16 + wetness * 0.34) * (0.5 + 0.5 * fresnel);

      col += vec3(0.22, 0.84, 0.96) * outerCyan * 0.85;
      col += vec3(0.58, 0.88, 0.16) * outerLime * 0.78;
      col += vec3(0.78, 0.92, 1.0) * laneDiv * 0.72;

      // Elongated wet-asphalt headlight & crimson OLED brake streaks around player hypercar
      float aheadMask = smoothstep(-1.5, -4.5, vWorldPos.x) * (1.0 - smoothstep(-14.0, -28.0, vWorldPos.x));
      float beamZ = exp(-pow((abs(vWorldPos.z) - 0.62) / 0.85, 2.0));
      col += vec3(0.52, 0.82, 1.0) * aheadMask * beamZ * uHeadlightGlow * 0.42;

      float behindMask = smoothstep(1.8, 3.2, vWorldPos.x) * (1.0 - smoothstep(6.5, 16.0, vWorldPos.x));
      float tailZ = exp(-pow(vWorldPos.z / 1.35, 2.0));
      col += vec3(1.0, 0.12, 0.20) * behindMask * tailZ * (0.34 + uBrakeFlare * 0.95);

      // Exponential midnight horizon fog blend
      float distFog = smoothstep(28.0, 145.0, length(vWorldPos - cameraPosition));
      col = mix(col, vec3(0.018, 0.032, 0.068), distFog);
    }

    gl_FragColor = vec4(col, 1.0);
  }
`;

export function createWetAsphaltMidnightMaterial(isHighway = false): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: WET_ASPHALT_VERTEX,
    fragmentShader: WET_ASPHALT_FRAGMENT,
    uniforms: {
      uTime: { value: 0.0 },
      uScrollOffset: { value: 0.0 },
      uSpeedKmh: { value: 0.0 },
      uDaylightMix: { value: 0.0 },
      uHeadlightGlow: { value: 1.0 },
      uBrakeFlare: { value: 0.0 },
      uIsHighway: { value: isHighway ? 1.0 : 0.0 },
    },
  });
  mat.userData.tvtCustomShader = 'WetAsphaltMidnightGLSL';
  return mat;
}

// ============================================================================
// 3. Battery800VXRayGLSL — 800V Solid-State Cells, Cooling Manifold & e-AWD Flux
// ============================================================================

const BATTERY_XRAY_VERTEX = /* glsl */ `
  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vFlowPos;
  varying vec3 vInstColor;

  void main() {
    vec4 localPos = vec4(position, 1.0);
    vec3 localNorm = normal;
    #ifdef USE_INSTANCING
      localPos = instanceMatrix * localPos;
      localNorm = mat3(instanceMatrix) * localNorm;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vInstColor = instanceColor;
    #else
      vInstColor = vec3(0.14, 0.82, 0.94);
    #endif
    vFlowPos = localPos.xyz;
    vec4 wp = modelMatrix * localPos;
    vWorldPos = wp.xyz;
    vWorldNormal = normalize(mat3(modelMatrix) * localNorm);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const BATTERY_XRAY_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uFluxSpeed;
  uniform float uIntensity;
  uniform float uOpacity;

  varying vec3 vWorldPos;
  varying vec3 vWorldNormal;
  varying vec3 vFlowPos;
  varying vec3 vInstColor;

  void main() {
    vec3 N = normalize(vWorldNormal);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float fresnel = pow(1.0 - max(0.0, dot(N, V)), 2.2);

    // Bi-directional 800V SiC current wave + liquid-cooling manifold micro-channels
    float waveFwd = 0.5 + 0.5 * sin(vFlowPos.x * 9.5 - uTime * uFluxSpeed);
    float waveCool = 0.5 + 0.5 * cos(vFlowPos.z * 18.0 + uTime * (uFluxSpeed * 0.65));
    float cellGrid = smoothstep(0.84, 0.98, abs(sin(vFlowPos.x * 26.0))) +
                     smoothstep(0.86, 0.98, abs(sin(vFlowPos.z * 26.0)));

    vec3 coreCol = mix(vInstColor, vec3(0.52, 0.92, 0.22), waveFwd * 0.45);
    vec3 coolCol = vec3(0.22, 0.85, 0.98) * waveCool * 0.35;
    vec3 rimCol = vec3(0.68, 0.96, 1.0) * fresnel * 0.85;

    vec3 rgb = (coreCol * (0.58 + 0.42 * waveFwd) + coolCol + rimCol + vec3(0.28, 0.92, 0.85) * cellGrid * 0.22) * uIntensity;
    gl_FragColor = vec4(rgb, uOpacity);
  }
`;

export function createBattery800VXRayMaterial(opacity = 0.94, intensity = 1.15): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: BATTERY_XRAY_VERTEX,
    fragmentShader: BATTERY_XRAY_FRAGMENT,
    uniforms: {
      uTime: { value: 0.0 },
      uFluxSpeed: { value: 4.2 },
      uIntensity: { value: intensity },
      uOpacity: { value: opacity },
    },
    transparent: opacity < 0.99,
    depthWrite: opacity >= 0.95,
  });
  mat.userData.tvtCustomShader = 'Battery800VXRayGLSL';
  return mat;
}

// ============================================================================
// 4. AeroWindStreamlineGLSL — Cd 0.19 Laminar Cyan -> High-Downforce Emerald Ribbons
// ============================================================================

const AERO_STREAM_VERTEX = /* glsl */ `
  attribute float aStreamKind;
  varying vec2 vUv;
  varying float vKind;

  void main() {
    vUv = uv;
    vKind = aStreamKind;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AERO_STREAM_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uSpeedNorm;
  uniform float uOpacity;

  varying vec2 vUv;
  varying float vKind;

  void main() {
    // Longitudinal velocity packet pulse along streamline u in [0, 1]
    float flowRate = 1.35 + uSpeedNorm * 3.8 + (vKind > 1.5 ? 0.65 : 0.0);
    float pulseA = pow(0.5 + 0.5 * sin((vUv.x * 4.5 - uTime * flowRate) * 6.2831853), 3.0);
    float pulseB = pow(0.5 + 0.5 * sin((vUv.x * 9.0 - uTime * flowRate * 1.35 + vKind * 1.7) * 6.2831853), 4.0);

    vec3 laminarCyan = vec3(0.20, 0.78, 0.98);
    vec3 downforceEmerald = vec3(0.12, 0.92, 0.58);
    vec3 venturiLime = vec3(0.64, 0.92, 0.22);

    vec3 baseHue = vKind > 1.5
      ? mix(laminarCyan, venturiLime, 0.55 + 0.45 * uSpeedNorm)
      : mix(laminarCyan, downforceEmerald, clamp(uSpeedNorm * 0.85 + vUv.x * 0.35, 0.0, 1.0));

    float endFade = smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.84, 1.0, vUv.x));
    float energy = 0.34 + pulseA * 0.52 + pulseB * 0.38;
    vec3 rgb = baseHue * (0.75 + energy * 0.95);
    float alpha = endFade * uOpacity * (0.42 + 0.58 * energy);

    gl_FragColor = vec4(rgb, alpha);
  }
`;

export function createAeroWindStreamlineMaterial(initialOpacity = 0.22): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: AERO_STREAM_VERTEX,
    fragmentShader: AERO_STREAM_FRAGMENT,
    uniforms: {
      uTime: { value: 0.0 },
      uSpeedNorm: { value: 0.35 },
      uOpacity: { value: initialOpacity },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  mat.userData.tvtCustomShader = 'AeroWindStreamlineGLSL';
  return mat;
}

// ============================================================================
// 5. ArchitecturalCoveSkyGLSL — Cyclorama Cove & Alpine Noon Horizon Haze (Rules 2 & 6)
// ============================================================================

const COVE_SKY_VERTEX = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = normalize(position);
    vec4 wp = modelMatrix * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * wp;
  }
`;

const COVE_SKY_FRAGMENT = /* glsl */ `
  uniform float uDaylightMix;
  uniform float uTunnelMix;

  varying vec3 vDir;

  void main() {
    vec3 d = normalize(vDir);
    float h = clamp(d.y, -0.35, 1.0);
    float az = atan(d.z, d.x);

    // Midnight Rain-Slicked Atelier Cyclorama (zero flat solid wall!)
    vec3 darkNadir = vec3(0.022, 0.032, 0.058);
    vec3 darkHorizon = vec3(0.058, 0.098, 0.175);
    vec3 darkZenith = vec3(0.028, 0.046, 0.088);
    float coveBand = exp(-pow((h - 0.08) / 0.22, 2.0));
    float overheadSkylight = smoothstep(0.62, 0.96, h) * 0.14;
    vec3 darkCove = mix(darkNadir, darkZenith, smoothstep(-0.2, 0.85, h)) +
                    darkHorizon * coveBand * 0.85 +
                    vec3(0.16, 0.38, 0.68) * overheadSkylight;

    // Tunnel / Midnight Highway deep cyan-indigo glow
    vec3 tunnelSky = mix(vec3(0.012, 0.022, 0.048), vec3(0.035, 0.12, 0.24), coveBand);
    vec3 nocturnal = mix(darkCove, tunnelSky, uTunnelMix);

    // Crisp 12:30 Alpine Noon Daylight Sky + Exponential Horizon Mountain Haze (Rule 2 & Rule 6)
    vec3 alpineZenith = vec3(0.68, 0.79, 0.93);
    vec3 alpineHorizon = vec3(0.89, 0.93, 0.97);
    vec3 alpineGround = vec3(0.79, 0.83, 0.89);
    vec3 alpineSky = h >= 0.0
      ? mix(alpineHorizon, alpineZenith, pow(h, 0.62))
      : mix(alpineHorizon, alpineGround, smoothstep(0.0, -0.25, h));

    // Subtle multi-layered Alpine ridge silhouette softened by aerial perspective haze
    float ridge1 = 0.045 + 0.032 * sin(az * 3.0 + 0.7) + 0.018 * cos(az * 7.0 - 1.2) + 0.008 * sin(az * 13.0);
    float ridge2 = 0.024 + 0.022 * cos(az * 4.0 - 0.4) + 0.012 * sin(az * 9.0 + 2.1);
    if (h > -0.02 && h < ridge1) {
      vec3 farMountain = mix(vec3(0.66, 0.74, 0.85), alpineHorizon, 0.68); // exponential horizon haze
      alpineSky = mix(alpineSky, farMountain, smoothstep(ridge1, ridge1 - 0.012, h));
    }
    if (h > -0.02 && h < ridge2) {
      vec3 midMountain = mix(vec3(0.56, 0.65, 0.78), alpineHorizon, 0.52);
      alpineSky = mix(alpineSky, midMountain, smoothstep(ridge2, ridge2 - 0.01, h));
    }

    vec3 finalSky = mix(nocturnal, alpineSky, uDaylightMix);
    gl_FragColor = vec4(finalSky, 1.0);
  }
`;

export function createArchitecturalCoveSkyMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: COVE_SKY_VERTEX,
    fragmentShader: COVE_SKY_FRAGMENT,
    uniforms: {
      uDaylightMix: { value: 0.0 },
      uTunnelMix: { value: 0.0 },
    },
    side: THREE.BackSide,
    depthWrite: false,
  });
  mat.userData.tvtCustomShader = 'ArchitecturalCoveSkyGLSL';
  return mat;
}
