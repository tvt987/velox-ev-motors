import * as THREE from 'three';
import {
  getPitCrewChoreographyTargets,
  type PitCrewChoreographyTargets,
  type PitCrewPhaseId,
} from '../engines/pitCrewActivityDirector';
import type { ModelId } from '../types/velox';
import { getHypercarSculptMetrics } from './hypercarSculpt';
import { disposeObjectTree } from './hypercarBuilder';
import { mergeStaticGeometries } from './veloxBespokeShaders';

export interface LivingPitCrewUpdateInput {
  phase: PitCrewPhaseId;
  dtSec: number;
  elapsed: number;
  windTunnelExternal: boolean;
  isDriveMode: boolean;
  isLightTheme: boolean;
  reducedMotion: boolean;
}

export interface LivingPitCrewFrameEffect {
  carStanceDropM: number;
  carLaunchRakeRad: number;
  carWingOverride: boolean;
  carWingAngleBoost: number;
  caliperAmberGlow: number;
  simulatedWheelSpeedKmh: number;
  aeroSmokeActive: boolean;
  shadowsDirty: boolean;
}

export interface LivingPitCrewController {
  root: THREE.Group;
  update: (input: LivingPitCrewUpdateInput) => LivingPitCrewFrameEffect;
  snapToPhase: (phase: PitCrewPhaseId, factor?: number) => void;
  rebuildForModel: (modelId: ModelId) => void;
  dispose: () => void;
}

// ============================================================================
// BESPOKE LIGHTWEIGHT GLSL SHADER: AeroSmokeRibbonGLSL
// Smooth luminous wind-tunnel aerodynamic smoke sheets sweeping over roof & wing
// ============================================================================

const AERO_SMOKE_VERTEX = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const AERO_SMOKE_FRAGMENT = /* glsl */ `
  uniform float uTime;
  uniform float uOpacity;
  uniform float uSpeed;

  varying vec2 vUv;

  void main() {
    // Cross-ribbon soft Gaussian smoke profile (vUv.y in [0, 1])
    float across = abs(vUv.y - 0.5) * 2.0;
    float edgeSoft = exp(-across * across * 3.8);

    // Leading/trailing smooth fade along streamline length (vUv.x in [0, 1])
    float lenFade = smoothstep(0.0, 0.14, vUv.x) * (1.0 - smoothstep(0.80, 1.0, vUv.x));

    // Multi-frequency flowing laminar smoke wisps
    float flowA = 0.5 + 0.5 * sin((vUv.x * 5.2 - uTime * uSpeed) * 6.2831853);
    float flowB = 0.5 + 0.5 * sin((vUv.x * 11.5 - uTime * uSpeed * 1.42 + vUv.y * 2.4) * 6.2831853);
    float wisp = 0.32 + 0.44 * pow(flowA, 2.2) + 0.24 * pow(flowB, 3.0);

    vec3 cyanCore = vec3(0.24, 0.86, 1.0);
    vec3 aquaEdge = vec3(0.10, 0.94, 0.76);
    vec3 whiteHot = vec3(0.82, 0.98, 1.0);

    vec3 col = mix(aquaEdge, cyanCore, edgeSoft);
    col = mix(col, whiteHot, pow(flowA, 4.0) * edgeSoft * 0.52);

    float alpha = edgeSoft * lenFade * wisp * uOpacity;
    if (alpha < 0.004) discard;
    gl_FragColor = vec4(col * (0.95 + wisp * 0.55), alpha);
  }
`;

function createAeroSmokeRibbonMaterial(): THREE.ShaderMaterial {
  const mat = new THREE.ShaderMaterial({
    vertexShader: AERO_SMOKE_VERTEX,
    fragmentShader: AERO_SMOKE_FRAGMENT,
    uniforms: {
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uSpeed: { value: 1.65 },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  mat.userData.tvtCustomShader = 'AeroSmokeRibbonGLSL';
  return mat;
}

/**
 * Generates a smooth twisted aerodynamic smoke ribbon strip along a 3D CatmullRomCurve3.
 */
function createFlatRibbonGeometry(
  curve: THREE.CatmullRomCurve3,
  segments: number,
  halfWidth: number,
  ribbonAxis: 'horizontal' | 'vertical' = 'horizontal',
): THREE.BufferGeometry {
  const positions = new Float32Array((segments + 1) * 2 * 3);
  const normals = new Float32Array((segments + 1) * 2 * 3);
  const uvs = new Float32Array((segments + 1) * 2 * 2);
  const indices: number[] = [];

  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const side = new THREE.Vector3();
  const upRef = new THREE.Vector3(0, 1, 0);
  const latRef = new THREE.Vector3(0, 0, 1);

  for (let i = 0; i <= segments; i += 1) {
    const u = i / segments;
    curve.getPointAt(u, pt);
    curve.getTangentAt(u, tan).normalize();

    if (ribbonAxis === 'horizontal') {
      side.crossVectors(tan, upRef);
      if (side.lengthSq() < 1e-4) side.copy(latRef);
      side.normalize();
    } else {
      side.set(0, 1, 0);
    }

    // Slight aerodynamic wake expansion past rear wing
    const wakeFlare = 1.0 + Math.max(0, u - 0.68) * 1.4;
    const hw = halfWidth * wakeFlare;

    const v0 = i * 2;
    const v1 = v0 + 1;

    positions[v0 * 3] = pt.x - side.x * hw;
    positions[v0 * 3 + 1] = pt.y - side.y * hw;
    positions[v0 * 3 + 2] = pt.z - side.z * hw;

    positions[v1 * 3] = pt.x + side.x * hw;
    positions[v1 * 3 + 1] = pt.y + side.y * hw;
    positions[v1 * 3 + 2] = pt.z + side.z * hw;

    normals[v0 * 3] = 0;
    normals[v0 * 3 + 1] = 1;
    normals[v0 * 3 + 2] = 0;
    normals[v1 * 3] = 0;
    normals[v1 * 3 + 1] = 1;
    normals[v1 * 3 + 2] = 0;

    uvs[v0 * 2] = u;
    uvs[v0 * 2 + 1] = 0;
    uvs[v1 * 2] = u;
    uvs[v1 * 2 + 1] = 1;

    if (i < segments) {
      const a = v0;
      const b = v1;
      const c = v0 + 2;
      const d = v1 + 2;
      indices.push(a, b, c, b, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

// ============================================================================
// PROCEDURAL CANVAS TEXTURES: Pit-Wall Telemetry Monitors & Actor Shadows
// ============================================================================

function createActorShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const grad = ctx.createRadialGradient(size / 2, size / 2, 6, size / 2, size / 2, size * 0.48);
  grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.55, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

interface TelemetryDisplayController {
  texture: THREE.CanvasTexture | null;
  redraw: (targets: PitCrewChoreographyTargets, elapsed: number) => void;
  dispose: () => void;
}

function createTelemetryDisplayController(): TelemetryDisplayController {
  if (typeof document === 'undefined') {
    return {
      texture: null,
      redraw: () => {},
      dispose: () => {},
    };
  }

  const width = 512;
  const height = 256;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;

  const redraw = (targets: PitCrewChoreographyTargets, elapsed: number) => {
    if (!ctx) return;

    const accentHex = `#${targets.statusColorInt.toString(16).padStart(6, '0')}`;
    ctx.fillStyle = '#040914';
    ctx.fillRect(0, 0, width, height);

    // Subtle engineering grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += 32) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += 32) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    // Header bar
    ctx.fillStyle = 'rgba(15, 23, 42, 0.94)';
    ctx.fillRect(0, 0, width, 44);
    ctx.fillStyle = accentHex;
    ctx.fillRect(0, 42, width, 3);

    ctx.font = 'bold 18px monospace';
    ctx.fillStyle = '#f8fafc';
    ctx.fillText('VELOX PIT-WALL 800V', 16, 28);

    ctx.font = 'bold 16px monospace';
    ctx.fillStyle = accentHex;
    ctx.textAlign = 'right';
    ctx.fillText(targets.telemetryHeadline, width - 16, 28);
    ctx.textAlign = 'left';

    // Left panel: Live Waveform Telemetry
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.strokeRect(14, 58, 244, 128);

    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let i = 0; i <= 48; i += 1) {
      const px = 22 + (i / 48) * 228;
      const waveA = Math.sin(i * 0.28 + elapsed * 2.4) * 22;
      const waveB = Math.cos(i * 0.55 - elapsed * 1.7) * 11;
      const py = 122 + waveA + waveB;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Secondary emerald trace
    ctx.strokeStyle = '#34d399';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = 0; i <= 48; i += 1) {
      const px = 22 + (i / 48) * 228;
      const py = 138 + Math.sin(i * 0.19 - elapsed * 1.9) * 16;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Right panel: 800V Cell Matrix & Tire/Charge Bars
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
    ctx.strokeRect(272, 58, 226, 128);

    const barCount = 6;
    for (let b = 0; b < barCount; b += 1) {
      const pulse = 0.55 + 0.4 * Math.sin(elapsed * 2.2 + b * 0.75);
      const fillRatio =
        targets.phase === 'pit-stop'
          ? 0.65 + 0.3 * ((elapsed * 0.6 + b * 0.14) % 1)
          : targets.phase === 'launch-mode'
            ? 0.92
            : 0.48 + 0.32 * pulse;
      const bx = 286 + b * 34;
      const bh = Math.round(86 * fillRatio);
      ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
      ctx.fillRect(bx, 74, 22, 92);
      ctx.fillStyle = targets.phase === 'launch-mode' ? '#84cc16' : accentHex;
      ctx.fillRect(bx, 74 + (92 - bh), 22, bh);
    }

    // Bottom readout strip
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(14, 198, 484, 44);
    ctx.strokeStyle = accentHex;
    ctx.lineWidth = 1.5;
    ctx.strokeRect(14, 198, 484, 44);

    ctx.font = 'bold 17px monospace';
    ctx.fillStyle = '#e2e8f0';
    ctx.fillText(targets.telemetryMetricA, 28, 226);

    ctx.textAlign = 'right';
    ctx.fillStyle = accentHex;
    ctx.fillText(targets.telemetryMetricB, width - 28, 226);
    ctx.textAlign = 'left';

    texture.needsUpdate = true;
  };

  return {
    texture,
    redraw,
    dispose: () => {
      texture.dispose();
    },
  };
}

// ============================================================================
// ARTICULATED HUMAN & CREW RIG INTERFACES
// ============================================================================

interface ChiefEngineerRig {
  root: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  launchBatonGroup: THREE.Group;
  launchBatonGlowMat: THREE.MeshStandardMaterial;
  headsetLedMat: THREE.MeshStandardMaterial;
}

interface PitCrewTechRig {
  root: THREE.Group;
  pelvis: THREE.Group;
  torso: THREE.Group;
  head: THREE.Group;
  leftHip: THREE.Group;
  leftKnee: THREE.Group;
  rightHip: THREE.Group;
  rightKnee: THREE.Group;
  leftShoulder: THREE.Group;
  leftElbow: THREE.Group;
  rightShoulder: THREE.Group;
  rightElbow: THREE.Group;
  toolGroup: THREE.Group;
  visorGlowMat: THREE.MeshStandardMaterial;
  toolGlowMat: THREE.MeshStandardMaterial;
}

// ============================================================================
// 1. SCULPTED CHIEF RACE ENGINEER (100% OPEN BRIGHT 3D FACE + COMMS HEADSET)
// ============================================================================

function buildChiefRaceEngineer(
  shadowTex: THREE.CanvasTexture | null,
): ChiefEngineerRig {
  const root = new THREE.Group();
  root.name = 'VeloxChiefRaceEngineer';

  // Ground contact shadow
  const shadowMat = new THREE.MeshBasicMaterial({
    color: shadowTex ? 0xffffff : 0x000000,
    ...(shadowTex ? { map: shadowTex } : {}),
    transparent: true,
    opacity: shadowTex ? 0.85 : 0.42,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.009;
  shadowDisc.userData.ignoreHeroLos = true;
  root.add(shadowDisc);

  // Materials (ZERO MeshPhysicalMaterial, ZERO PointLight!)
  const jacketMat = new THREE.MeshStandardMaterial({
    color: 0x16243b, // Tailored carbon-navy racing jacket
    roughness: 0.48,
    metalness: 0.18,
  });
  const trouserMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    roughness: 0.62,
    metalness: 0.1,
  });
  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x0b0f19,
    roughness: 0.36,
    metalness: 0.25,
  });
  const cyanStripeMat = new THREE.MeshStandardMaterial({
    color: 0x22d3ee,
    emissive: new THREE.Color(0x0ea5e9),
    emissiveIntensity: 1.55,
    roughness: 0.22,
    metalness: 0.3,
  });
  const limeBadgeMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    emissive: new THREE.Color(0x84cc16),
    emissiveIntensity: 1.4,
    roughness: 0.25,
  });
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xf4c7a6,
    emissive: new THREE.Color(0x3b2012),
    emissiveIntensity: 0.24,
    roughness: 0.54,
    metalness: 0.02,
  });
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x1f1918,
    roughness: 0.66,
    metalness: 0.08,
  });
  const scleraMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0x64748b),
    emissiveIntensity: 0.3,
    roughness: 0.18,
  });
  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x151e2e,
    roughness: 0.15,
    metalness: 0.1,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lipMat = new THREE.MeshStandardMaterial({
    color: 0xc26e5f,
    emissive: new THREE.Color(0x3a1612),
    emissiveIntensity: 0.16,
    roughness: 0.45,
  });
  const headsetMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    roughness: 0.28,
    metalness: 0.65,
  });
  const headsetLedMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 2.2,
    roughness: 0.15,
  });

  // Lower body (batched legs + boots for crisp silhouette & low draw calls)
  const legGeos: THREE.BufferGeometry[] = [];
  const bootGeos: THREE.BufferGeometry[] = [];
  const trimGeos: THREE.BufferGeometry[] = [];

  ([-1, 1] as const).forEach((side) => {
    const xOff = side * 0.115;

    // Boot
    const sole = new THREE.BoxGeometry(0.105, 0.045, 0.22);
    sole.translate(xOff, 0.024, 0.032);
    bootGeos.push(sole);

    const bootUpper = new THREE.CapsuleGeometry(0.052, 0.075, 6, 10);
    bootUpper.translate(xOff, 0.085, 0.0);
    bootGeos.push(bootUpper);

    const soleStripe = new THREE.BoxGeometry(0.11, 0.012, 0.224);
    soleStripe.translate(xOff, 0.014, 0.032);
    trimGeos.push(soleStripe);

    // Calf & Thigh
    const calf = new THREE.CapsuleGeometry(0.056, 0.31, 6, 12);
    calf.translate(xOff, 0.29, 0.0);
    legGeos.push(calf);

    const thigh = new THREE.CapsuleGeometry(0.074, 0.33, 6, 12);
    thigh.translate(xOff * 0.96, 0.66, 0.0);
    legGeos.push(thigh);
  });

  // Pelvis / Belt
  const hipGeo = new THREE.CapsuleGeometry(0.135, 0.08, 6, 14);
  hipGeo.rotateZ(Math.PI / 2);
  hipGeo.scale(1.0, 0.78, 0.72);
  hipGeo.translate(0, 0.86, 0);
  legGeos.push(hipGeo);

  const legsMesh = new THREE.Mesh(mergeStaticGeometries(legGeos, true), trouserMat);
  legsMesh.castShadow = true;
  const bootsMesh = new THREE.Mesh(mergeStaticGeometries(bootGeos, true), bootMat);
  bootsMesh.castShadow = true;
  const bootTrimMesh = new THREE.Mesh(mergeStaticGeometries(trimGeos, true), cyanStripeMat);
  root.add(legsMesh, bootsMesh, bootTrimMesh);

  // Articulated Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.9, 0);
  root.add(torso);

  const torsoGeos: THREE.BufferGeometry[] = [];
  const waistGeo = new THREE.CylinderGeometry(0.145, 0.128, 0.22, 16);
  waistGeo.scale(1.12, 1, 0.74);
  waistGeo.translate(0, 0.11, 0);
  torsoGeos.push(waistGeo);

  const chestGeo = new THREE.CylinderGeometry(0.175, 0.145, 0.28, 16);
  chestGeo.scale(1.18, 1, 0.72);
  chestGeo.translate(0, 0.34, 0);
  torsoGeos.push(chestGeo);

  const shoulderCapGeo = new THREE.CapsuleGeometry(0.088, 0.29, 6, 14);
  shoulderCapGeo.rotateZ(Math.PI / 2);
  shoulderCapGeo.scale(1, 0.84, 0.82);
  shoulderCapGeo.translate(0, 0.46, 0);
  torsoGeos.push(shoulderCapGeo);

  const collarGeo = new THREE.CylinderGeometry(0.072, 0.088, 0.075, 16);
  collarGeo.translate(0, 0.515, -0.005);
  torsoGeos.push(collarGeo);

  const torsoMesh = new THREE.Mesh(mergeStaticGeometries(torsoGeos, true), jacketMat);
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  // Electric Cyan Racing Stripes & Velox Chest Badge
  const jacketStripeGeos: THREE.BufferGeometry[] = [];
  const centerZip = new THREE.BoxGeometry(0.016, 0.44, 0.014);
  centerZip.translate(0, 0.28, 0.128);
  jacketStripeGeos.push(centerZip);

  ([-1, 1] as const).forEach((side) => {
    const chestStripe = new THREE.BoxGeometry(0.018, 0.34, 0.014);
    chestStripe.rotateZ(side * -0.14);
    chestStripe.translate(side * 0.105, 0.31, 0.12);
    jacketStripeGeos.push(chestStripe);

    const shoulderPiping = new THREE.BoxGeometry(0.11, 0.016, 0.08);
    shoulderPiping.translate(side * 0.165, 0.495, 0.01);
    jacketStripeGeos.push(shoulderPiping);
  });
  torso.add(new THREE.Mesh(mergeStaticGeometries(jacketStripeGeos, true), cyanStripeMat));

  const veloxBadge = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.022, 0.014), limeBadgeMat);
  veloxBadge.position.set(0.082, 0.39, 0.13);
  torso.add(veloxBadge);

  // Neck + Sculpted Expressive 3D Head (+Z is FRONT FACE!)
  const head = new THREE.Group();
  head.position.set(0, 0.54, 0.006);
  torso.add(head);

  const neckMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.056, 0.09, 14), skinMat);
  neckMesh.position.set(0, 0.03, 0);
  head.add(neckMesh);

  const craniumGeo = new THREE.SphereGeometry(0.118, 22, 18);
  craniumGeo.scale(0.92, 1.07, 0.96);
  const craniumMesh = new THREE.Mesh(craniumGeo, skinMat);
  craniumMesh.position.set(0, 0.145, 0);
  craniumMesh.castShadow = true;
  head.add(craniumMesh);

  // Ears
  ([-1, 1] as const).forEach((side) => {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.022, 4, 8), skinMat);
    ear.position.set(side * 0.108, 0.142, -0.008);
    head.add(ear);
  });

  // HAIR CRAFT: Strictly back-tilted dome (thetaLength <= PI*0.46, rot.x = -0.62, z = -0.026)
  // Guarantees 100% open bright forehead, eyebrows, eyes, nose, and smiling mouth!
  const hairGeos: THREE.BufferGeometry[] = [];
  const hairDome = new THREE.SphereGeometry(0.123, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.46);
  hairDome.scale(0.95, 1.04, 0.98);
  hairDome.rotateX(-0.62);
  hairDome.translate(0, 0.168, -0.026);
  hairGeos.push(hairDome);

  // Back nape volume strictly behind ears (z < -0.02)
  const hairBack = new THREE.SphereGeometry(0.112, 14, 10, Math.PI * 0.55, Math.PI * 0.9, 0.25, Math.PI * 0.56);
  hairBack.scale(0.94, 1.02, 0.92);
  hairBack.translate(0, 0.142, -0.022);
  hairGeos.push(hairBack);

  // Subtle swept top-crown wave strictly above forehead (y >= 0.245)
  const hairCrest = new THREE.CapsuleGeometry(0.024, 0.075, 5, 10);
  hairCrest.rotateZ(Math.PI / 2 - 0.12);
  hairCrest.translate(0.01, 0.258, 0.012);
  hairGeos.push(hairCrest);

  head.add(new THREE.Mesh(mergeStaticGeometries(hairGeos, true), hairMat));

  // Expressive 3D Eyes: White Sclera + Dark Iris + Bright White Catchlight (+Z face)
  ([-1, 1] as const).forEach((side) => {
    const eyeX = side * 0.039;
    const eyeY = 0.158;
    const eyeZ = 0.102;

    const sclera = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), scleraMat);
    sclera.scale.set(1.08, 0.92, 0.65);
    sclera.position.set(eyeX, eyeY, eyeZ);
    head.add(sclera);

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 10, 8), irisMat);
    iris.scale.set(1.0, 1.0, 0.55);
    iris.position.set(eyeX, eyeY, eyeZ + 0.0085);
    head.add(iris);

    const catchlight = new THREE.Mesh(new THREE.SphereGeometry(0.0038, 6, 6), catchlightMat);
    catchlight.position.set(eyeX + 0.0038, eyeY + 0.0042, eyeZ + 0.0138);
    head.add(catchlight);

    // Arched 3D Eyebrow
    const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0052, 0.026, 4, 8), hairMat);
    brow.rotation.z = Math.PI / 2 + side * -0.14;
    brow.position.set(eyeX, eyeY + 0.032, eyeZ + 0.006);
    head.add(brow);
  });

  // Sculpted Nose
  const nose = new THREE.Mesh(new THREE.CapsuleGeometry(0.0095, 0.018, 4, 8), skinMat);
  nose.rotation.x = -0.25;
  nose.position.set(0, 0.135, 0.114);
  head.add(nose);

  // Warm Confident Smiling Mouth (curved upward smile arc on +Z)
  const smileGeo = new THREE.TorusGeometry(0.024, 0.0048, 8, 14, Math.PI * 0.72);
  const smile = new THREE.Mesh(smileGeo, lipMat);
  smile.position.set(0, 0.108, 0.104);
  smile.rotation.z = Math.PI + Math.PI * 0.14;
  head.add(smile);

  // Racing Comms Headset (arched over crown + dual cyan LED ear-cups + lower-cheek boom mic)
  const headsetBodyGeos: THREE.BufferGeometry[] = [];
  const headband = new THREE.TorusGeometry(0.128, 0.011, 8, 22, Math.PI);
  headband.translate(0, 0.165, -0.006);
  headsetBodyGeos.push(headband);

  const headsetLedGeos: THREE.BufferGeometry[] = [];
  ([-1, 1] as const).forEach((side) => {
    const cup = new THREE.CylinderGeometry(0.036, 0.036, 0.024, 14);
    cup.rotateZ(Math.PI / 2);
    cup.translate(side * 0.122, 0.144, -0.006);
    headsetBodyGeos.push(cup);

    const ledRing = new THREE.TorusGeometry(0.024, 0.0045, 6, 16);
    ledRing.rotateY(Math.PI / 2);
    ledRing.translate(side * 0.135, 0.144, -0.006);
    headsetLedGeos.push(ledRing);
  });

  // Boom mic curves smoothly from left ear-cup BELOW the smile so face stays 100% open
  const micCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.124, 0.128, 0.006),
    new THREE.Vector3(0.112, 0.095, 0.072),
    new THREE.Vector3(0.048, 0.088, 0.114),
  ]);
  headsetBodyGeos.push(new THREE.TubeGeometry(micCurve, 12, 0.0042, 6, false));

  const micTip = new THREE.SphereGeometry(0.0075, 8, 6);
  micTip.translate(0.045, 0.088, 0.116);
  headsetLedGeos.push(micTip);

  head.add(
    new THREE.Mesh(mergeStaticGeometries(headsetBodyGeos, true), headsetMat),
    new THREE.Mesh(mergeStaticGeometries(headsetLedGeos, true), headsetLedMat),
  );

  // Articulated Left Arm (holds illuminated motorsport telemetry tablet)
  const leftShoulder = new THREE.Group();
  leftShoulder.position.set(0.22, 0.44, 0);
  torso.add(leftShoulder);

  const lUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 6, 10), jacketMat);
  lUpper.position.set(0, -0.13, 0);
  lUpper.castShadow = true;
  leftShoulder.add(lUpper);

  const leftElbow = new THREE.Group();
  leftElbow.position.set(0, -0.26, 0);
  leftShoulder.add(leftElbow);

  const lFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.041, 0.2, 6, 10), jacketMat);
  lFore.position.set(0, -0.115, 0);
  leftElbow.add(lFore);

  const lHand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), skinMat);
  lHand.position.set(0, -0.24, 0);
  leftElbow.add(lHand);

  // Illuminated Telemetry Tablet in left hand
  const tabletGroup = new THREE.Group();
  tabletGroup.position.set(-0.04, -0.24, 0.09);
  tabletGroup.rotation.set(-0.62, -0.25, 0.12);
  const tabletBezel = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.016, 0.16), headsetMat);
  const tabletScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.19, 0.13),
    new THREE.MeshStandardMaterial({
      color: 0x0c4a6e,
      emissive: new THREE.Color(0x22d3ee),
      emissiveIntensity: 1.5,
      roughness: 0.18,
    }),
  );
  tabletScreen.rotation.x = -Math.PI / 2;
  tabletScreen.position.y = 0.009;
  tabletGroup.add(tabletBezel, tabletScreen);
  leftElbow.add(tabletGroup);

  // Articulated Right Arm (gestures toward dual console & raises Green Launch Clearance Baton!)
  const rightShoulder = new THREE.Group();
  rightShoulder.position.set(-0.22, 0.44, 0);
  torso.add(rightShoulder);

  const rUpper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.22, 6, 10), jacketMat);
  rUpper.position.set(0, -0.13, 0);
  rUpper.castShadow = true;
  rightShoulder.add(rUpper);

  const rightElbow = new THREE.Group();
  rightElbow.position.set(0, -0.26, 0);
  rightShoulder.add(rightElbow);

  const rFore = new THREE.Mesh(new THREE.CapsuleGeometry(0.041, 0.2, 6, 10), jacketMat);
  rFore.position.set(0, -0.115, 0);
  rightElbow.add(rFore);

  const rHand = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), skinMat);
  rHand.position.set(0, -0.24, 0);
  rightElbow.add(rHand);

  // Illuminated Green Launch Clearance Signal Baton (illuminates during Launch Mode)
  const launchBatonGroup = new THREE.Group();
  launchBatonGroup.position.set(0, -0.25, 0.03);
  launchBatonGroup.rotation.x = Math.PI / 2;
  const batonHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.11, 10), headsetMat);
  batonHandle.position.y = 0.02;
  const launchBatonGlowMat = new THREE.MeshStandardMaterial({
    color: 0xa3e635,
    emissive: new THREE.Color(0x84cc16),
    emissiveIntensity: 3.4,
    roughness: 0.16,
  });
  const batonWand = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.022, 0.28, 6, 12),
    launchBatonGlowMat,
  );
  batonWand.position.y = 0.21;
  launchBatonGroup.add(batonHandle, batonWand);
  launchBatonGroup.visible = false;
  rightElbow.add(launchBatonGroup);

  return {
    root,
    torso,
    head,
    rightShoulder,
    rightElbow,
    leftShoulder,
    leftElbow,
    launchBatonGroup,
    launchBatonGlowMat,
    headsetLedMat,
  };
}

// ============================================================================
// 2. ILLUMINATED DUAL-SCREEN PIT-WALL TELEMETRY RIG (ZERO POINTLIGHTS)
// ============================================================================

interface TelemetryRigRefs {
  root: THREE.Group;
  statusBarMat: THREE.MeshStandardMaterial;
  podMats: THREE.MeshStandardMaterial[];
}

function buildPitWallTelemetryRig(
  screenTexture: THREE.CanvasTexture | null,
  shadowTex: THREE.CanvasTexture | null,
): TelemetryRigRefs {
  const root = new THREE.Group();
  root.name = 'VeloxPitWallTelemetryRig';

  const shadowMat = new THREE.MeshBasicMaterial({
    color: shadowTex ? 0xffffff : 0x000000,
    ...(shadowTex ? { map: shadowTex } : {}),
    transparent: true,
    opacity: shadowTex ? 0.8 : 0.38,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(1.42, 0.92), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.009;
  shadowPlane.userData.ignoreHeroLos = true;
  root.add(shadowPlane);

  const carbonFrameMat = new THREE.MeshStandardMaterial({
    color: 0x131b2b,
    metalness: 0.68,
    roughness: 0.28,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.88,
    roughness: 0.22,
  });
  const statusBarMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 3.1,
    roughness: 0.12,
  });

  // Batched structural frame
  const frameGeos: THREE.BufferGeometry[] = [];
  const alloyGeos: THREE.BufferGeometry[] = [];

  // Weighted base plinth
  const basePlate = new THREE.BoxGeometry(1.12, 0.055, 0.56);
  basePlate.translate(0, 0.028, 0);
  frameGeos.push(basePlate);

  // Twin angled vertical support struts
  ([-1, 1] as const).forEach((side) => {
    const strut = new THREE.BoxGeometry(0.068, 1.18, 0.095);
    strut.rotateX(-0.08);
    strut.translate(side * 0.38, 0.61, -0.06);
    frameGeos.push(strut);

    const accentRail = new THREE.CylinderGeometry(0.012, 0.012, 1.14, 8);
    accentRail.rotateX(-0.08);
    accentRail.translate(side * 0.42, 0.61, -0.01);
    alloyGeos.push(accentRail);

    // Overhead status arch legs
    const archPost = new THREE.CylinderGeometry(0.016, 0.02, 0.46, 8);
    archPost.translate(side * 0.48, 1.38, -0.06);
    alloyGeos.push(archPost);
  });

  // Angled waist-high telemetry keyboard console deck
  const desk = new THREE.BoxGeometry(1.06, 0.06, 0.42);
  desk.rotateX(0.24);
  desk.translate(0, 0.94, 0.14);
  frameGeos.push(desk);

  // Overhead light-bar housing
  const topBar = new THREE.BoxGeometry(1.04, 0.048, 0.075);
  topBar.translate(0, 1.62, -0.04);
  frameGeos.push(topBar);

  const frameMesh = new THREE.Mesh(mergeStaticGeometries(frameGeos, true), carbonFrameMat);
  frameMesh.castShadow = true;
  frameMesh.receiveShadow = true;
  root.add(
    frameMesh,
    new THREE.Mesh(mergeStaticGeometries(alloyGeos, true), alloyMat),
  );

  // Glowing floor plinth edge & overhead phase status bar
  const floorLed = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.014, 0.016), statusBarMat);
  floorLed.position.set(0, 0.03, 0.285);
  const topLed = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.022, 0.022), statusBarMat);
  topLed.position.set(0, 1.618, 0.002);
  root.add(floorLed, topLed);

  // 3 Launch-Tree Signal Pods above top arch
  const podMats: THREE.MeshStandardMaterial[] = [];
  [-0.24, 0, 0.24].forEach((px) => {
    const podHousing = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.068, 0.06), carbonFrameMat);
    podHousing.position.set(px, 1.68, -0.04);
    const podMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x38bdf8),
      emissiveIntensity: 2.2,
      roughness: 0.15,
    });
    podMats.push(podMat);
    const podLens = new THREE.Mesh(new THREE.CircleGeometry(0.022, 12), podMat);
    podLens.position.set(px, 1.68, -0.008);
    root.add(podHousing, podLens);
  });

  // Dual Angled Widescreen Glowing Telemetry Displays
  const screenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    ...(screenTexture ? { map: screenTexture, emissiveMap: screenTexture } : {}),
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.55,
    roughness: 0.14,
    metalness: 0.08,
  });

  ([-1, 1] as const).forEach((side) => {
    const bezel = new THREE.Group();
    bezel.position.set(side * 0.29, 1.30, 0.02);
    bezel.rotation.y = side * -0.17;
    bezel.rotation.x = -0.12;

    const casing = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.34, 0.032), carbonFrameMat);
    casing.castShadow = true;
    bezel.add(casing);

    const screenGeo = new THREE.PlaneGeometry(0.50, 0.30);
    // Split UV cleanly: left monitor shows left half (0..0.5), right monitor shows right half (0.5..1)
    const uvAttr = screenGeo.getAttribute('uv');
    for (let i = 0; i < uvAttr.count; i += 1) {
      const u = uvAttr.getX(i);
      uvAttr.setX(i, side < 0 ? u * 0.5 : 0.5 + u * 0.5);
    }
    uvAttr.needsUpdate = true;

    const display = new THREE.Mesh(screenGeo, screenMat);
    display.position.z = 0.018;
    bezel.add(display);

    const bezelEdge = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.009, 0.036), statusBarMat);
    bezelEdge.position.y = -0.17;
    bezel.add(bezelEdge);

    root.add(bezel);
  });

  // Glowing tactile keypad strip on waist deck
  const padMat = new THREE.MeshStandardMaterial({
    color: 0x0c4a6e,
    emissive: new THREE.Color(0x22d3ee),
    emissiveIntensity: 1.25,
    roughness: 0.25,
  });
  const keyPad = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.012, 0.16), padMat);
  keyPad.rotation.x = 0.24;
  keyPad.position.set(0, 0.975, 0.16);
  root.add(keyPad);

  return { root, statusBarMat, podMats };
}

// ============================================================================
// 3. ARTICULATED PIT-CREW TECHNICIANS (WHEEL-GUN & 800V FAST-CHARGE)
// ============================================================================

function buildPitCrewTechnician(
  role: 'wheel-gun' | 'fast-charge',
  shadowTex: THREE.CanvasTexture | null,
): PitCrewTechRig {
  const root = new THREE.Group();
  root.name = role === 'wheel-gun' ? 'VeloxPitTechWheelGun' : 'VeloxPitTechFastCharge';

  const shadowMat = new THREE.MeshBasicMaterial({
    color: shadowTex ? 0xffffff : 0x000000,
    ...(shadowTex ? { map: shadowTex } : {}),
    transparent: true,
    opacity: shadowTex ? 0.85 : 0.42,
    depthWrite: false,
  });
  const shadowDisc = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), shadowMat);
  shadowDisc.rotation.x = -Math.PI / 2;
  shadowDisc.position.y = 0.009;
  shadowDisc.userData.ignoreHeroLos = true;
  root.add(shadowDisc);

  const suitMat = new THREE.MeshStandardMaterial({
    color: 0x141b29,
    roughness: 0.5,
    metalness: 0.2,
  });
  const armorMat = new THREE.MeshStandardMaterial({
    color: 0x263449,
    roughness: 0.32,
    metalness: 0.62,
  });
  const helmetShellMat = new THREE.MeshStandardMaterial({
    color: 0xe8eef6,
    roughness: 0.18,
    metalness: 0.35,
  });
  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x061322,
    emissive: new THREE.Color(role === 'wheel-gun' ? 0x0284c7 : 0x059669),
    emissiveIntensity: 0.65,
    roughness: 0.08,
    metalness: 0.85,
  });
  const visorGlowMat = new THREE.MeshStandardMaterial({
    color: role === 'wheel-gun' ? 0x22d3ee : 0x10b981,
    emissive: new THREE.Color(role === 'wheel-gun' ? 0x22d3ee : 0x10b981),
    emissiveIntensity: 2.3,
    roughness: 0.16,
  });
  const accentMat = new THREE.MeshStandardMaterial({
    color: role === 'wheel-gun' ? 0x22d3ee : 0x84cc16,
    emissive: new THREE.Color(role === 'wheel-gun' ? 0x0ea5e9 : 0x65a30d),
    emissiveIntensity: 1.5,
    roughness: 0.24,
  });
  const toolGlowMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    emissive: new THREE.Color(0x10b981),
    emissiveIntensity: 2.4,
    roughness: 0.14,
  });

  // Pelvis root (drops smoothly during athletic pit-stop crouch!)
  const pelvis = new THREE.Group();
  pelvis.position.set(0, 0.88, 0);
  root.add(pelvis);

  const hipBlockGeo = new THREE.CapsuleGeometry(0.11, 0.12, 6, 12);
  hipBlockGeo.rotateZ(Math.PI / 2);
  hipBlockGeo.scale(1.0, 0.85, 0.82);
  const hipBlock = new THREE.Mesh(hipBlockGeo, armorMat);
  pelvis.add(hipBlock);

  const makeLeg = (side: -1 | 1): { hip: THREE.Group; knee: THREE.Group } => {
    const hip = new THREE.Group();
    hip.position.set(side * 0.105, -0.02, 0);
    pelvis.add(hip);

    const hipJoint = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), suitMat);
    hip.add(hipJoint);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.27, 6, 10), suitMat);
    thigh.position.set(0, -0.185, 0);
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.37, 0);
    hip.add(knee);

    const kneeBall = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), armorMat);
    knee.add(kneeBall);

    const kneePad = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.085, 0.055), armorMat);
    kneePad.position.set(0, 0.0, 0.042);
    knee.add(kneePad);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.27, 6, 10), suitMat);
    shin.position.set(0, -0.185, 0);
    shin.castShadow = true;
    knee.add(shin);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.072, 0.22), armorMat);
    boot.position.set(0, -0.39, 0.04);
    knee.add(boot);

    return { hip, knee };
  };

  const leftLeg = makeLeg(1);
  const rightLeg = makeLeg(-1);

  // Articulated Torso
  const torso = new THREE.Group();
  torso.position.set(0, 0.05, 0);
  pelvis.add(torso);

  const torsoGeos: THREE.BufferGeometry[] = [];
  const chest = new THREE.CylinderGeometry(0.172, 0.135, 0.44, 14);
  chest.scale(1.16, 1, 0.74);
  chest.translate(0, 0.23, 0);
  torsoGeos.push(chest);

  const shoulders = new THREE.CapsuleGeometry(0.082, 0.29, 6, 12);
  shoulders.rotateZ(Math.PI / 2);
  shoulders.scale(1, 0.85, 0.85);
  shoulders.translate(0, 0.43, 0);
  torsoGeos.push(shoulders);

  const torsoMesh = new THREE.Mesh(mergeStaticGeometries(torsoGeos, true), suitMat);
  torsoMesh.castShadow = true;
  torso.add(torsoMesh);

  // Armor Chest Plate & Racing Stripes
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.05), armorMat);
  chestPlate.position.set(0, 0.30, 0.115);
  torso.add(chestPlate);

  const stripeGeos: THREE.BufferGeometry[] = [];
  ([-1, 1] as const).forEach((s) => {
    const vStripe = new THREE.BoxGeometry(0.022, 0.36, 0.016);
    vStripe.translate(s * 0.095, 0.26, 0.138);
    stripeGeos.push(vStripe);
    const backStripe = new THREE.BoxGeometry(0.024, 0.32, 0.016);
    backStripe.translate(s * 0.085, 0.27, -0.125);
    stripeGeos.push(backStripe);
  });
  torso.add(new THREE.Mesh(mergeStaticGeometries(stripeGeos, true), accentMat));

  // Aerodynamic Visored Pit-Crew Helmet
  const head = new THREE.Group();
  head.position.set(0, 0.51, 0.01);
  torso.add(head);

  const neckCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.082, 0.08, 12), armorMat);
  neckCollar.position.y = 0.03;
  head.add(neckCollar);

  const shellGeos: THREE.BufferGeometry[] = [];
  const dome = new THREE.SphereGeometry(0.145, 20, 16);
  dome.scale(0.95, 1.0, 1.12);
  dome.translate(0, 0.16, 0);
  shellGeos.push(dome);

  // Chin guard & rear aero spoiler fin
  const chin = new THREE.BoxGeometry(0.16, 0.075, 0.12);
  chin.translate(0, 0.085, 0.095);
  shellGeos.push(chin);

  const aeroFin = new THREE.BoxGeometry(0.11, 0.032, 0.095);
  aeroFin.rotateX(0.32);
  aeroFin.translate(0, 0.23, -0.14);
  shellGeos.push(aeroFin);

  const helmetMesh = new THREE.Mesh(mergeStaticGeometries(shellGeos, true), helmetShellMat);
  helmetMesh.castShadow = true;
  head.add(helmetMesh);

  // Panoramic curved tinted visor (+Z face)
  const visorGeo = new THREE.CylinderGeometry(0.139, 0.136, 0.092, 18, 1, true, -Math.PI * 0.38, Math.PI * 0.76);
  const visor = new THREE.Mesh(visorGeo, visorMat);
  visor.position.set(0, 0.162, 0.022);
  head.add(visor);

  // Glowing Helmet Comms Ear Pods + Visor Brow Accent
  const podGeos: THREE.BufferGeometry[] = [];
  ([-1, 1] as const).forEach((s) => {
    const pod = new THREE.CylinderGeometry(0.024, 0.024, 0.022, 10);
    pod.rotateZ(Math.PI / 2);
    pod.translate(s * 0.142, 0.145, -0.01);
    podGeos.push(pod);
  });
  const browLed = new THREE.BoxGeometry(0.15, 0.01, 0.018);
  browLed.translate(0, 0.218, 0.148);
  podGeos.push(browLed);
  head.add(new THREE.Mesh(mergeStaticGeometries(podGeos, true), visorGlowMat));

  // Articulated Arms (with seamless shoulder & elbow ball joints)
  const makeArm = (side: -1 | 1): { shoulder: THREE.Group; elbow: THREE.Group } => {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.205, 0.425, 0);
    torso.add(shoulder);

    const shoulderBall = new THREE.Mesh(new THREE.SphereGeometry(0.058, 10, 8), armorMat);
    shoulder.add(shoulderBall);

    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.21, 6, 10), suitMat);
    upper.position.set(0, -0.125, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.25, 0);
    shoulder.add(elbow);

    const elbowBall = new THREE.Mesh(new THREE.SphereGeometry(0.046, 10, 8), armorMat);
    elbow.add(elbowBall);

    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.2, 6, 10), suitMat);
    fore.position.set(0, -0.115, 0);
    elbow.add(fore);

    const glove = new THREE.Mesh(new THREE.SphereGeometry(0.044, 10, 8), armorMat);
    glove.position.set(0, -0.235, 0);
    elbow.add(glove);

    return { shoulder, elbow };
  };

  const leftArm = makeArm(1);
  const rightArm = makeArm(-1);

  // Role-specific Tool mounted in right hand
  const toolGroup = new THREE.Group();
  toolGroup.position.set(0.02, -0.24, 0.06);
  rightArm.elbow.add(toolGroup);

  if (role === 'wheel-gun') {
    // Sculpted Cordless High-Torque Electric Wheel-Gun (bold motorsport silhouette + glowing torque ring)
    const gunGeos: THREE.BufferGeometry[] = [];
    const grip = new THREE.BoxGeometry(0.052, 0.15, 0.062);
    grip.rotateX(0.18);
    grip.translate(0, -0.03, 0);
    gunGeos.push(grip);

    const body = new THREE.CylinderGeometry(0.054, 0.048, 0.29, 12);
    body.rotateX(Math.PI / 2);
    body.translate(0, 0.06, 0.09);
    gunGeos.push(body);

    const barrel = new THREE.CylinderGeometry(0.03, 0.038, 0.19, 10);
    barrel.rotateX(Math.PI / 2);
    barrel.translate(0, 0.06, 0.30);
    gunGeos.push(barrel);

    const battery = new THREE.BoxGeometry(0.082, 0.068, 0.12);
    battery.translate(0, -0.115, 0.02);
    gunGeos.push(battery);

    toolGroup.add(new THREE.Mesh(mergeStaticGeometries(gunGeos, true), armorMat));

    const gunStrip = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.018, 0.24), toolGlowMat);
    gunStrip.position.set(0, 0.118, 0.10);
    const nozzleRing = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.01, 8, 16), toolGlowMat);
    nozzleRing.position.set(0, 0.06, 0.37);
    toolGroup.add(gunStrip, nozzleRing);
  } else {
    // Sculpted 800V Heavy-Duty Fast-Charge Coupler Handle
    const couplerGeos: THREE.BufferGeometry[] = [];
    const grip = new THREE.BoxGeometry(0.056, 0.16, 0.068);
    couplerGeos.push(grip);

    const plugBody = new THREE.CylinderGeometry(0.054, 0.048, 0.22, 12);
    plugBody.rotateX(Math.PI / 2);
    plugBody.translate(0, 0.05, 0.12);
    couplerGeos.push(plugBody);

    toolGroup.add(new THREE.Mesh(mergeStaticGeometries(couplerGeos, true), armorMat));

    const lockCollar = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.012, 8, 16), toolGlowMat);
    lockCollar.position.set(0, 0.05, 0.22);
    toolGroup.add(lockCollar);
  }

  return {
    root,
    pelvis,
    torso,
    head,
    leftHip: leftLeg.hip,
    leftKnee: leftLeg.knee,
    rightHip: rightLeg.hip,
    rightKnee: rightLeg.knee,
    leftShoulder: leftArm.shoulder,
    leftElbow: leftArm.elbow,
    rightShoulder: rightArm.shoulder,
    rightElbow: rightArm.elbow,
    toolGroup,
    visorGlowMat,
    toolGlowMat,
  };
}

// ============================================================================
// 4. 800V FAST-CHARGE PIT TOWER + GLOWING UMBILICAL & TORQUE PULSE RING
// ============================================================================

interface FastChargeHardwareRefs {
  towerGroup: THREE.Group;
  socBarMats: THREE.MeshStandardMaterial[];
  towerHaloMat: THREE.MeshStandardMaterial;
  stowedCableMesh: THREE.Mesh;
  engagedCableGroup: THREE.Group;
  engagedCableGlowMat: THREE.MeshStandardMaterial;
  energyPulses: THREE.Mesh[];
  energyCurve: THREE.CatmullRomCurve3;
  chargePortHalo: THREE.Mesh;
  torqueRingGroup: THREE.Group;
  torqueOuterRing: THREE.Mesh;
  torqueInnerRing: THREE.Mesh;
  torqueRingMat: THREE.MeshStandardMaterial;
}

function buildPitHardware(
  modelId: ModelId,
  shadowTex: THREE.CanvasTexture | null,
): FastChargeHardwareRefs {
  const m = getHypercarSculptMetrics(modelId);
  const towerX = m.halfLen + 0.16;
  const towerZ = -1.36;

  const towerGroup = new THREE.Group();
  towerGroup.name = 'Velox800VFastChargeTower';
  towerGroup.position.set(towerX, 0, towerZ);
  towerGroup.rotation.y = -0.42;

  const shadowMat = new THREE.MeshBasicMaterial({
    color: shadowTex ? 0xffffff : 0x000000,
    ...(shadowTex ? { map: shadowTex } : {}),
    transparent: true,
    opacity: shadowTex ? 0.8 : 0.38,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.95), shadowMat);
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = 0.009;
  shadowPlane.userData.ignoreHeroLos = true;
  towerGroup.add(shadowPlane);

  const housingMat = new THREE.MeshStandardMaterial({
    color: 0x111827,
    metalness: 0.7,
    roughness: 0.26,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x64748b,
    metalness: 0.86,
    roughness: 0.22,
  });

  const bodyGeos: THREE.BufferGeometry[] = [];
  const plinth = new THREE.BoxGeometry(0.50, 0.08, 0.44);
  plinth.translate(0, 0.04, 0);
  bodyGeos.push(plinth);

  const monolith = new THREE.BoxGeometry(0.38, 1.78, 0.32);
  monolith.translate(0, 0.95, 0);
  bodyGeos.push(monolith);

  const cap = new THREE.BoxGeometry(0.44, 0.06, 0.38);
  cap.translate(0, 1.86, 0);
  bodyGeos.push(cap);

  // Overhead umbilical boom cantilever extending cleanly toward the hypercar rear haunch
  const boomArm = new THREE.BoxGeometry(0.48, 0.06, 0.08);
  boomArm.translate(-0.34, 1.74, 0.04);
  bodyGeos.push(boomArm);

  const towerMesh = new THREE.Mesh(mergeStaticGeometries(bodyGeos, true), housingMat);
  towerMesh.castShadow = true;
  towerMesh.receiveShadow = true;
  towerGroup.add(towerMesh);

  const sideTrim = new THREE.Mesh(new THREE.BoxGeometry(0.40, 1.60, 0.04), trimMat);
  sideTrim.position.set(0, 0.95, 0);
  towerGroup.add(sideTrim);

  // Top Status Halo
  const towerHaloMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x38bdf8),
    emissiveIntensity: 3.0,
    roughness: 0.14,
  });
  const halo = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.036, 0.36), towerHaloMat);
  halo.position.set(0, 1.82, 0);
  towerGroup.add(halo);

  // 5 Vertical SoC LED Bars on front face (+Z)
  const socBarMats: THREE.MeshStandardMaterial[] = [];
  for (let i = 0; i < 5; i += 1) {
    const barMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: new THREE.Color(0x10b981),
      emissiveIntensity: 1.8,
      roughness: 0.16,
    });
    socBarMats.push(barMat);
    const bar = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.072, 0.018), barMat);
    bar.position.set(0, 0.90 + i * 0.14, 0.165);
    towerGroup.add(bar);
  }

  // Stowed umbilical cable holstered on tower when not in Pit-Stop
  const stowedCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-0.46, 1.70, 0.04),
    new THREE.Vector3(-0.36, 1.24, 0.14),
    new THREE.Vector3(-0.24, 0.86, 0.12),
    new THREE.Vector3(-0.18, 1.06, 0.08),
  ]);
  const stowedCableMesh = new THREE.Mesh(
    new THREE.TubeGeometry(stowedCurve, 22, 0.025, 8, false),
    housingMat,
  );
  towerGroup.add(stowedCableMesh);

  // Engaged High-Arching Glowing 800V Fast-Charge Umbilical Cable (Tower Boom -> Rear Haunch Charge Port!)
  const engagedCableGroup = new THREE.Group();
  engagedCableGroup.visible = false;

  const portPos = new THREE.Vector3(
    m.wheelbaseHalf + 0.50,
    m.rearHaunchY - 0.05,
    -(m.rearHaunchHalfWidth - 0.06),
  );
  // Exact world-space tip of rotated tower overhead boom arm (-0.56, 1.74, 0.04) at rotY = -0.42
  const boomTipPos = new THREE.Vector3(towerX - 0.51, 1.72, towerZ - 0.20);
  const energyCurve = new THREE.CatmullRomCurve3([
    boomTipPos,
    new THREE.Vector3(towerX - 0.32, 1.56, towerZ + 0.14),
    new THREE.Vector3(portPos.x + 0.24, 1.30, portPos.z - 0.12),
    new THREE.Vector3(portPos.x + 0.10, portPos.y + 0.14, portPos.z - 0.08),
    portPos.clone(),
  ]);

  const cableSheathMat = new THREE.MeshStandardMaterial({
    color: 0x0f172a,
    roughness: 0.36,
    metalness: 0.42,
  });
  const engagedCableGlowMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: new THREE.Color(0x10b981),
    emissiveIntensity: 3.8,
    roughness: 0.12,
  });

  const cableOuter = new THREE.Mesh(
    new THREE.TubeGeometry(energyCurve, 32, 0.032, 8, false),
    cableSheathMat,
  );
  const cableGlowCore = new THREE.Mesh(
    new THREE.TubeGeometry(energyCurve, 32, 0.02, 8, false),
    engagedCableGlowMat,
  );
  cableGlowCore.position.y = 0.022;
  engagedCableGroup.add(cableOuter, cableGlowCore);

  // 5 Sliding Glowing Emerald/Cyan Energy Pulse Rings along the high-arching umbilical
  const pulseGeo = new THREE.TorusGeometry(0.052, 0.015, 8, 16);
  const energyPulses: THREE.Mesh[] = [];
  for (let p = 0; p < 5; p += 1) {
    const ring = new THREE.Mesh(pulseGeo, engagedCableGlowMat);
    engagedCableGroup.add(ring);
    energyPulses.push(ring);
  }

  // Glowing Charge-Port Lock Halo at hypercar rear haunch charge socket
  const chargePortHalo = new THREE.Mesh(
    new THREE.TorusGeometry(0.115, 0.018, 8, 24),
    engagedCableGlowMat,
  );
  chargePortHalo.position.copy(portPos);
  engagedCableGroup.add(chargePortHalo);

  // Wheel-Hub Glowing Torque Lock Pulse Ring (concentric at Rear-Left wheel hub!)
  const torqueRingGroup = new THREE.Group();
  torqueRingGroup.position.set(
    m.wheelbaseHalf,
    m.tireRadius,
    m.rearTrackHalf + m.tireWidth * 0.56 + 0.045,
  );
  torqueRingGroup.visible = false;

  const torqueRingMat = new THREE.MeshStandardMaterial({
    color: 0x34d399,
    emissive: new THREE.Color(0x10b981),
    emissiveIntensity: 4.0,
    roughness: 0.1,
    transparent: true,
    opacity: 0.96,
  });
  const torqueCyanMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x22d3ee),
    emissiveIntensity: 3.8,
    roughness: 0.1,
    transparent: true,
    opacity: 0.94,
  });

  // Outer segmented torque ring (4 crisp glowing emerald arcs)
  const outerArcGeos: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 4; s += 1) {
    const arc = new THREE.TorusGeometry(0.28, 0.02, 8, 18, Math.PI * 0.36);
    arc.rotateZ((s * Math.PI) / 2);
    outerArcGeos.push(arc);
  }
  const torqueOuterRing = new THREE.Mesh(mergeStaticGeometries(outerArcGeos, true), torqueRingMat);

  // Inner counter-rotating center-lock socket ring (bright electric cyan)
  const innerArcGeos: THREE.BufferGeometry[] = [];
  for (let s = 0; s < 3; s += 1) {
    const arc = new THREE.TorusGeometry(0.16, 0.018, 8, 16, Math.PI * 0.48);
    arc.rotateZ((s * Math.PI * 2) / 3);
    innerArcGeos.push(arc);
  }
  const torqueInnerRing = new THREE.Mesh(mergeStaticGeometries(innerArcGeos, true), torqueCyanMat);

  // Translucent radial hub glow halo for dramatic pit-stop visual pop
  const hubGlowMat = new THREE.MeshBasicMaterial({
    color: 0x10b981,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const hubGlowDisc = new THREE.Mesh(new THREE.RingGeometry(0.08, 0.30, 28), hubGlowMat);
  torqueRingGroup.add(torqueOuterRing, torqueInnerRing, hubGlowDisc);

  return {
    towerGroup,
    socBarMats,
    towerHaloMat,
    stowedCableMesh,
    engagedCableGroup,
    engagedCableGlowMat,
    energyPulses,
    energyCurve,
    chargePortHalo,
    torqueRingGroup,
    torqueOuterRing,
    torqueInnerRing,
    torqueRingMat,
  };
}

// ============================================================================
// 5. ACTIVE AERO WIND-TUNNEL SMOKE RIBBONS (OVER ROOF & TILTED REAR WING)
// ============================================================================

function buildAeroSmokeRibbons(
  modelId: ModelId,
  smokeMat: THREE.ShaderMaterial,
): THREE.Group {
  const m = getHypercarSculptMetrics(modelId);
  const group = new THREE.Group();
  group.name = 'VeloxAeroSmokeRibbons';
  group.visible = false;

  const ribbonGeos: THREE.BufferGeometry[] = [];
  const roofPeak = m.canopyPeakY + 0.08;
  const hoodPeak = m.fenderCrestY + 0.07;

  // 5 Sweeping Upper-Body / Roof / Rear-Wing Smoke Sheets
  const roofLanes: Array<{ z: number; yOff: number; halfW: number }> = [
    { z: 0.0, yOff: 0.05, halfW: 0.095 },
    { z: -0.34, yOff: 0.02, halfW: 0.08 },
    { z: 0.34, yOff: 0.02, halfW: 0.08 },
    { z: -0.68, yOff: -0.09, halfW: 0.068 },
    { z: 0.68, yOff: -0.09, halfW: 0.068 },
  ];

  roofLanes.forEach(({ z, yOff, halfW }) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-m.halfLen - 1.55, 0.46 + yOff * 0.4, z * 0.92),
      new THREE.Vector3(-m.halfLen - 0.35, 0.54 + yOff * 0.6, z * 0.96),
      new THREE.Vector3(-m.wheelbaseHalf, hoodPeak + yOff, z),
      new THREE.Vector3(-0.55, roofPeak - 0.05 + yOff, z * 0.94),
      new THREE.Vector3(0.28, roofPeak + 0.09 + yOff, z * 0.92),
      new THREE.Vector3(1.42, roofPeak - 0.08 + yOff, z * 0.96),
      new THREE.Vector3(m.halfLen - 0.05, m.spoilerBaseY + 0.40 + yOff * 0.6, z * 1.02),
      new THREE.Vector3(m.halfLen + 1.45, m.spoilerBaseY + 0.62 + yOff * 0.5, z * 1.12),
    ]);
    ribbonGeos.push(createFlatRibbonGeometry(curve, 38, halfW, 'horizontal'));
  });

  // 2 Sculpted Side Aero-Curtain Flank Ribbons
  ([-1, 1] as const).forEach((side) => {
    const zBase = side * (m.waistHalfWidth + 0.14);
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-m.halfLen - 1.35, 0.38, zBase * 0.85),
      new THREE.Vector3(-m.wheelbaseHalf, 0.46, zBase * 1.04),
      new THREE.Vector3(0.0, 0.52, zBase * 0.98),
      new THREE.Vector3(m.wheelbaseHalf, 0.56, zBase * 1.08),
      new THREE.Vector3(m.halfLen + 1.25, 0.68, zBase * 0.94),
    ]);
    ribbonGeos.push(createFlatRibbonGeometry(curve, 32, 0.058, 'vertical'));
  });

  const mergedRibbons = new THREE.Mesh(mergeStaticGeometries(ribbonGeos, true), smokeMat);
  mergedRibbons.userData.ignoreHeroLos = true;
  group.add(mergedRibbons);

  return group;
}

// ============================================================================
// MAIN LIVING WORLD CONTROLLER FACTORY
// ============================================================================

export function createLivingPitCrewSystem(initialModelId: ModelId): LivingPitCrewController {
  const root = new THREE.Group();
  root.name = 'VeloxLivingPitWorldRoot';

  const shadowTex = createActorShadowTexture();
  const telemetryDisplay = createTelemetryDisplayController();
  const aeroSmokeMat = createAeroSmokeRibbonMaterial();

  const engineer = buildChiefRaceEngineer(shadowTex);
  const telemetryRig = buildPitWallTelemetryRig(telemetryDisplay.texture, shadowTex);
  const techWheel = buildPitCrewTechnician('wheel-gun', shadowTex);
  const techCharge = buildPitCrewTechnician('fast-charge', shadowTex);

  root.add(engineer.root, telemetryRig.root, techWheel.root, techCharge.root);

  let currentModelId: ModelId = initialModelId;
  let metrics = getHypercarSculptMetrics(initialModelId);
  let hardware = buildPitHardware(initialModelId, shadowTex);
  let aeroRibbons = buildAeroSmokeRibbons(initialModelId, aeroSmokeMat);

  root.add(
    hardware.towerGroup,
    hardware.engagedCableGroup,
    hardware.torqueRingGroup,
    aeroRibbons,
  );

  // Position static anchor actors cleanly in the Pit Bay frame (ZERO car occlusion!)
  const positionAnchoredActors = () => {
    const scaleX = metrics.halfLen / 2.48;
    // Chief Race Engineer: Left-Back, full body visible, 3/4 portrait angle toward camera & car
    engineer.root.position.set(-1.76 * scaleX, 0, -1.86);
    engineer.root.rotation.y = 0.22;

    // Dual-Screen Telemetry Rig: Arm's reach right of Engineer, facing camera & Engineer
    telemetryRig.root.position.set(-0.88 * scaleX, 0, -2.14);
    telemetryRig.root.rotation.y = -0.32;
  };
  positionAnchoredActors();

  // Pre-allocated animation state & scratch math objects (ZERO allocations inside rAF!)
  let blendKneel = 0;
  let blendWheelEngage = 0;
  let blendChargeEngage = 0;
  let blendClear = 0;
  let blendArmRaise = 0.24;
  let blendLaunchBaton = 0;
  let blendSmoke = 0;
  let blendStanceDrop = 0;
  let blendRake = 0;
  let blendAmberCaliper = 0;
  let blendWheelSpeed = 0;

  let lastDrawnPhase: PitCrewPhaseId | null = null;
  let lastCanvasDrawElapsed = -10;
  let lastShadowInvalidateElapsed = -10;

  const tmpColor = new THREE.Color();
  const pulsePos = new THREE.Vector3();
  const pulseTan = new THREE.Vector3();
  const lookAhead = new THREE.Vector3();

  const rebuildForModel = (modelId: ModelId) => {
    if (modelId === currentModelId) return;
    currentModelId = modelId;
    metrics = getHypercarSculptMetrics(modelId);

    root.remove(
      hardware.towerGroup,
      hardware.engagedCableGroup,
      hardware.torqueRingGroup,
      aeroRibbons,
    );
    disposeObjectTree(hardware.towerGroup);
    disposeObjectTree(hardware.engagedCableGroup);
    disposeObjectTree(hardware.torqueRingGroup);
    disposeObjectTree(aeroRibbons);

    hardware = buildPitHardware(modelId, shadowTex);
    aeroRibbons = buildAeroSmokeRibbons(modelId, aeroSmokeMat);
    root.add(
      hardware.towerGroup,
      hardware.engagedCableGroup,
      hardware.torqueRingGroup,
      aeroRibbons,
    );
    positionAnchoredActors();
  };

  const update = (input: LivingPitCrewUpdateInput): LivingPitCrewFrameEffect => {
    const { phase, dtSec, elapsed, windTunnelExternal, isDriveMode, reducedMotion } = input;

    if (isDriveMode) {
      root.visible = false;
      return {
        carStanceDropM: 0,
        carLaunchRakeRad: 0,
        carWingOverride: false,
        carWingAngleBoost: 0,
        caliperAmberGlow: 0,
        simulatedWheelSpeedKmh: 0,
        aeroSmokeActive: false,
        shadowsDirty: false,
      };
    }
    root.visible = true;

    const targets = getPitCrewChoreographyTargets(phase);
    const alpha = 1 - Math.exp(-9.5 * Math.min(0.05, Math.max(0.001, dtSec)));
    const motionScale = reducedMotion ? 0.25 : 1.0;

    // Track if poses are actively moving so we only invalidate shadows during transitions
    const prevKneel = blendKneel;
    const prevCharge = blendChargeEngage;
    const prevBaton = blendLaunchBaton;

    blendKneel += (targets.techWheelKneel - blendKneel) * alpha;
    blendWheelEngage += (targets.techWheelEngage - blendWheelEngage) * alpha;
    blendChargeEngage += (targets.techChargeEngage - blendChargeEngage) * alpha;
    blendClear += (targets.crewClearPerimeter - blendClear) * alpha;
    blendArmRaise += (targets.engineerArmRaise - blendArmRaise) * alpha;
    blendLaunchBaton += (targets.launchBatonActive - blendLaunchBaton) * alpha;

    const smokeTarget = Math.max(targets.aeroSmokeIntensity, windTunnelExternal ? 0.92 : 0);
    blendSmoke += (smokeTarget - blendSmoke) * alpha;
    blendStanceDrop += (targets.carStanceDropM - blendStanceDrop) * alpha;
    blendRake += (targets.carLaunchRakeRad - blendRake) * alpha;
    blendAmberCaliper += (targets.caliperAmberGlow - blendAmberCaliper) * alpha;
    blendWheelSpeed += (targets.simulatedWheelSpeedKmh - blendWheelSpeed) * alpha;

    // 1) Update Telemetry Canvas & Status Lights (throttled ~2.5Hz + instant on phase switch)
    if (lastDrawnPhase !== phase || elapsed - lastCanvasDrawElapsed >= 0.42) {
      telemetryDisplay.redraw(targets, elapsed);
      lastDrawnPhase = phase;
      lastCanvasDrawElapsed = elapsed;
    }

    tmpColor.setHex(targets.statusColorInt);
    telemetryRig.statusBarMat.color.lerp(tmpColor, alpha);
    telemetryRig.statusBarMat.emissive.lerp(tmpColor, alpha);
    engineer.headsetLedMat.color.lerp(tmpColor, alpha);
    engineer.headsetLedMat.emissive.lerp(tmpColor, alpha);
    hardware.towerHaloMat.color.lerp(tmpColor, alpha);
    hardware.towerHaloMat.emissive.lerp(tmpColor, alpha);

    // Launch-tree signal pods on top of telemetry stand
    for (let i = 0; i < telemetryRig.podMats.length; i += 1) {
      const pod = telemetryRig.podMats[i];
      pod.color.lerp(tmpColor, alpha);
      pod.emissive.lerp(tmpColor, alpha);
      const pulse =
        phase === 'launch-mode'
          ? 2.6 + Math.sin(elapsed * 8.0 + i * 0.9) * 1.4
          : 1.6 + Math.sin(elapsed * 2.5 + i * 1.1) * 0.5;
      pod.emissiveIntensity = pulse;
    }

    // 2) Animate Chief Race Engineer (breathing, natural head scan, gesturing, Launch Baton!)
    const breath = Math.sin(elapsed * 2.2) * 0.012 * motionScale;
    engineer.torso.position.y = 0.9 + breath;
    engineer.torso.rotation.x = 0.04 + blendWheelEngage * 0.05 - blendLaunchBaton * 0.04;
    engineer.torso.rotation.y =
      Math.sin(elapsed * 0.85) * 0.06 * motionScale +
      (targets.engineerLookAtCar - 0.5) * 0.22;

    // Expressive natural head scan between telemetry screen, car, and camera
    engineer.head.rotation.y =
      Math.sin(elapsed * 1.15) * 0.16 * motionScale - (1 - targets.engineerLookAtCar) * 0.18;
    engineer.head.rotation.x = -0.02 + Math.sin(elapsed * 1.7) * 0.035 * motionScale;

    // Left arm holds telemetry tablet poised at chest level
    engineer.leftShoulder.rotation.x = -0.52 + Math.sin(elapsed * 1.4) * 0.04 * motionScale;
    engineer.leftShoulder.rotation.z = 0.16;
    engineer.leftElbow.rotation.x = -0.92;

    // Right arm choreography: console gesture -> pit timer -> aero arc -> HIGH GREEN LAUNCH BATON!
    const gestureWave = Math.sin(elapsed * (phase === 'launch-mode' ? 5.6 : 2.1)) * motionScale;
    engineer.rightShoulder.rotation.x =
      -0.38 - blendArmRaise * 1.98 + (phase === 'launch-mode' ? 0 : gestureWave * 0.12);
    engineer.rightShoulder.rotation.z =
      -0.18 - blendLaunchBaton * 0.38 + (phase === 'launch-mode' ? gestureWave * 0.24 : 0);
    engineer.rightElbow.rotation.x = -0.78 + blendLaunchBaton * 0.58;

    const showBaton = blendLaunchBaton > 0.12;
    engineer.launchBatonGroup.visible = showBaton;
    if (showBaton) {
      engineer.launchBatonGroup.scale.setScalar(0.2 + blendLaunchBaton * 0.8);
      engineer.launchBatonGlowMat.emissiveIntensity = 2.8 + Math.sin(elapsed * 9.0) * 0.9;
    }

    // 3) Animate Pit-Crew Tech #1 (Wheel-Gun Specialist — side-profile crouch leaving hub torque ring 100% visible!)
    const wheelHubX = metrics.wheelbaseHalf;
    const wheelOuterZ = metrics.rearTrackHalf + metrics.tireWidth * 0.54;
    const tech1StandbyX = wheelHubX + 0.44;
    const tech1StandbyZ = wheelOuterZ + 0.90;
    const tech1EngagedX = wheelHubX + 0.44;
    const tech1EngagedZ = wheelOuterZ + 0.68;
    const tech1ClearX = wheelHubX + 0.52;
    const tech1ClearZ = wheelOuterZ + 1.12;

    const tech1X =
      tech1StandbyX +
      (tech1EngagedX - tech1StandbyX) * blendWheelEngage +
      (tech1ClearX - tech1StandbyX) * blendClear;
    const tech1Z =
      tech1StandbyZ +
      (tech1EngagedZ - tech1StandbyZ) * blendWheelEngage +
      (tech1ClearZ - tech1StandbyZ) * blendClear;

    techWheel.root.position.set(tech1X, 0, tech1Z);
    // Face straight toward Rear-Left wheel hub at (-0.44, -0.68) -> yaw = PI + 0.57
    techWheel.root.rotation.y = Math.PI + 0.36 + blendWheelEngage * 0.21;

    // Compact low athletic one-knee pit-stop kneel (ZERO tire clipping, grounded boots!)
    const tech1Breath = Math.sin(elapsed * 2.6 + 0.8) * 0.01 * motionScale;
    techWheel.pelvis.position.y = 0.86 - blendKneel * 0.38 + tech1Breath;
    techWheel.leftHip.rotation.x = -blendKneel * 1.04;
    techWheel.leftKnee.rotation.x = blendKneel * 1.72;
    techWheel.rightHip.rotation.x = blendKneel * 0.16;
    techWheel.rightKnee.rotation.x = blendKneel * 1.48;

    techWheel.torso.rotation.x = 0.05 + blendKneel * 0.42;
    techWheel.head.rotation.x = -blendKneel * 0.18 + Math.sin(elapsed * 1.9) * 0.04 * motionScale;
    techWheel.head.rotation.y = Math.sin(elapsed * 1.2) * 0.1 * motionScale * (1 - blendWheelEngage);

    // Wheel-gun aimed downward-forward directly into wheel hub center-lock nut (y = 0.37m)
    const gunVibe =
      blendWheelEngage > 0.45 ? Math.sin(elapsed * 42.0) * 0.022 * blendWheelEngage * motionScale : 0;
    const launchClearWave =
      phase === 'launch-mode' ? 0.95 + Math.sin(elapsed * 4.5) * 0.12 * motionScale : 0;

    techWheel.rightShoulder.rotation.x =
      -0.34 - blendWheelEngage * 0.72 - launchClearWave * 1.35 + gunVibe;
    techWheel.rightShoulder.rotation.z = -0.14 + blendWheelEngage * 0.14 - launchClearWave * 0.32;
    techWheel.rightElbow.rotation.x = -0.78 + blendWheelEngage * 0.54 + launchClearWave * 0.45;
    // Pitch cordless wheel-gun squarely into center-lock hub nut during Pit-Stop
    techWheel.toolGroup.rotation.x = blendWheelEngage * 0.88;

    techWheel.leftShoulder.rotation.x = -0.26 - blendWheelEngage * 0.72;
    techWheel.leftShoulder.rotation.z = 0.14 - blendWheelEngage * 0.26;
    techWheel.leftElbow.rotation.x = -0.70 + blendWheelEngage * 0.46;

    techWheel.visorGlowMat.emissive.lerp(tmpColor, alpha);
    techWheel.toolGlowMat.emissiveIntensity =
      0.9 + blendWheelEngage * (2.9 + Math.abs(Math.sin(elapsed * 16.0)) * 1.4);

    // Wheel-Hub Glowing Torque Pulse Ring
    const showTorque = blendWheelEngage > 0.15;
    hardware.torqueRingGroup.visible = showTorque;
    if (showTorque) {
      const pulseScale = 0.55 + blendWheelEngage * 0.48 + Math.sin(elapsed * 14.0) * 0.04 * motionScale;
      hardware.torqueRingGroup.scale.setScalar(pulseScale);
      hardware.torqueOuterRing.rotation.z += dtSec * 5.2 * motionScale;
      hardware.torqueInnerRing.rotation.z -= dtSec * 8.4 * motionScale;
      hardware.torqueRingMat.opacity = Math.min(0.96, blendWheelEngage * 0.96);
      hardware.torqueRingMat.emissiveIntensity = 3.0 + Math.sin(elapsed * 16.0) * 1.1;
    }

    // 4) Animate Pit-Crew Tech #2 (800V Fast-Charge Umbilical Specialist — cleanly clear left of glowing emerald cable!)
    const tech2StandbyX = metrics.wheelbaseHalf + 0.08;
    const tech2StandbyZ = -1.62;
    const tech2EngagedX = metrics.wheelbaseHalf + 0.04;
    const tech2EngagedZ = -1.44;
    const tech2ClearX = metrics.wheelbaseHalf + 0.16;
    const tech2ClearZ = -1.86;

    const tech2X =
      tech2StandbyX +
      (tech2EngagedX - tech2StandbyX) * blendChargeEngage +
      (tech2ClearX - tech2StandbyX) * blendClear;
    const tech2Z =
      tech2StandbyZ +
      (tech2EngagedZ - tech2StandbyZ) * blendChargeEngage +
      (tech2ClearZ - tech2StandbyZ) * blendClear;

    techCharge.root.position.set(tech2X, 0, tech2Z);
    // Angle slightly toward (+X, +Z) rear haunch charge socket so glowing emerald umbilical is 100% unobstructed!
    techCharge.root.rotation.y = 0.26 + blendChargeEngage * 0.36;

    const tech2Breath = Math.sin(elapsed * 2.4 + 2.1) * 0.01 * motionScale;
    techCharge.pelvis.position.y = 0.86 - blendChargeEngage * 0.10 + tech2Breath;
    techCharge.leftHip.rotation.x = -blendChargeEngage * 0.22;
    techCharge.leftKnee.rotation.x = blendChargeEngage * 0.34;
    techCharge.rightHip.rotation.x = blendChargeEngage * 0.16;
    techCharge.rightKnee.rotation.x = blendChargeEngage * 0.20;

    techCharge.torso.rotation.x = 0.06 + blendChargeEngage * 0.30;
    techCharge.head.rotation.x = -blendChargeEngage * 0.12;
    techCharge.head.rotation.y = Math.sin(elapsed * 1.1 + 1.2) * 0.12 * motionScale * (1 - blendChargeEngage);

    // Arms reach cleanly forward holding 800V fast-charge coupler into rear haunch port
    techCharge.rightShoulder.rotation.x = -0.34 - blendChargeEngage * 0.94;
    techCharge.rightShoulder.rotation.z = -0.14 + blendChargeEngage * 0.16;
    techCharge.rightElbow.rotation.x = -0.72 + blendChargeEngage * 0.48;

    techCharge.leftShoulder.rotation.x = -0.28 - blendChargeEngage * 0.88;
    techCharge.leftShoulder.rotation.z = 0.16 - blendChargeEngage * 0.22;
    techCharge.leftElbow.rotation.x = -0.68 + blendChargeEngage * 0.42;

    techCharge.visorGlowMat.emissive.lerp(tmpColor, alpha);
    techCharge.toolGlowMat.emissiveIntensity =
      0.8 + blendChargeEngage * (2.8 + Math.sin(elapsed * 10.0) * 0.9);

    // 800V Fast-Charge Umbilical Cable & Animated Emerald Energy Pulses
    const cableEngaged = blendChargeEngage > 0.25;
    hardware.stowedCableMesh.visible = !cableEngaged;
    hardware.engagedCableGroup.visible = cableEngaged;

    if (cableEngaged) {
      hardware.engagedCableGlowMat.emissiveIntensity = 2.6 + Math.sin(elapsed * 9.0) * 1.1;
      hardware.chargePortHalo.scale.setScalar(0.88 + Math.sin(elapsed * 12.0) * 0.12 * motionScale);

      const nPulses = hardware.energyPulses.length;
      for (let i = 0; i < nPulses; i += 1) {
        const u = (elapsed * 0.72 * motionScale + i / nPulses) % 1;
        hardware.energyCurve.getPointAt(u, pulsePos);
        hardware.energyCurve.getTangentAt(u, pulseTan);
        const ring = hardware.energyPulses[i];
        ring.position.copy(pulsePos);
        lookAhead.copy(pulsePos).add(pulseTan);
        ring.lookAt(lookAhead);
        const s = 0.75 + Math.sin(u * Math.PI) * 0.45;
        ring.scale.setScalar(s * Math.min(1, blendChargeEngage * 1.2));
      }
    }

    // 800V Charge Tower Vertical SoC LED Bars (surge rapidly upward in Pit-Stop!)
    for (let i = 0; i < hardware.socBarMats.length; i += 1) {
      const mat = hardware.socBarMats[i];
      if (phase === 'pit-stop') {
        const wave = ((elapsed * 2.8 - i * 0.28) % 1 + 1) % 1;
        mat.color.setHex(0x34d399);
        mat.emissive.setHex(0x10b981);
        mat.emissiveIntensity = 0.7 + Math.pow(wave, 2.0) * 3.2;
      } else {
        mat.color.lerp(tmpColor, alpha);
        mat.emissive.lerp(tmpColor, alpha);
        mat.emissiveIntensity = i < 4 ? 1.45 : 0.45;
      }
    }

    // 5) Active Aero Wind-Tunnel Smoke Ribbons
    const showSmoke = blendSmoke > 0.03;
    aeroRibbons.visible = showSmoke;
    if (showSmoke) {
      aeroSmokeMat.uniforms.uTime.value = elapsed;
      aeroSmokeMat.uniforms.uOpacity.value = Math.min(0.88, blendSmoke * 0.85);
      aeroSmokeMat.uniforms.uSpeed.value = phase === 'aero-tunnel' ? 1.85 : 1.15;
    }

    // Throttled shadow invalidation ONLY when actors are actively transitioning poses
    const poseMoving =
      Math.abs(blendKneel - prevKneel) > 0.004 ||
      Math.abs(blendChargeEngage - prevCharge) > 0.004 ||
      Math.abs(blendLaunchBaton - prevBaton) > 0.004;
    let shadowsDirty = false;
    if (poseMoving && elapsed - lastShadowInvalidateElapsed > 0.25) {
      shadowsDirty = true;
      lastShadowInvalidateElapsed = elapsed;
    }

    return {
      carStanceDropM: blendStanceDrop,
      carLaunchRakeRad: blendRake,
      carWingOverride: targets.carWingOverride,
      carWingAngleBoost: targets.carWingTargetAngleBoost,
      caliperAmberGlow: blendAmberCaliper,
      simulatedWheelSpeedKmh: blendWheelSpeed,
      aeroSmokeActive: showSmoke,
      shadowsDirty,
    };
  };

  const snapToPhase = (phase: PitCrewPhaseId, factor = 1.0) => {
    const f = Math.max(0, Math.min(1, factor));
    const targets = getPitCrewChoreographyTargets(phase);
    blendKneel += (targets.techWheelKneel - blendKneel) * f;
    blendWheelEngage += (targets.techWheelEngage - blendWheelEngage) * f;
    blendChargeEngage += (targets.techChargeEngage - blendChargeEngage) * f;
    blendClear += (targets.crewClearPerimeter - blendClear) * f;
    blendArmRaise += (targets.engineerArmRaise - blendArmRaise) * f;
    blendLaunchBaton += (targets.launchBatonActive - blendLaunchBaton) * f;
    blendSmoke += (targets.aeroSmokeIntensity - blendSmoke) * f;
    blendStanceDrop += (targets.carStanceDropM - blendStanceDrop) * f;
    blendRake += (targets.carLaunchRakeRad - blendRake) * f;
    blendAmberCaliper += (targets.caliperAmberGlow - blendAmberCaliper) * f;
    blendWheelSpeed += (targets.simulatedWheelSpeedKmh - blendWheelSpeed) * f;
    telemetryDisplay.redraw(targets, Math.max(0, lastCanvasDrawElapsed));
    lastDrawnPhase = phase;
  };

  const dispose = () => {
    disposeObjectTree(root);
    telemetryDisplay.dispose();
    shadowTex?.dispose();
    aeroSmokeMat.dispose();
  };

  return {
    root,
    update,
    snapToPhase,
    rebuildForModel,
    dispose,
  };
}
