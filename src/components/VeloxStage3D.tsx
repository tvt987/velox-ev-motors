import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createCockpitOledController,
  type CockpitOledController,
} from '../scene/cockpitOledTexture';
import { createShowroomStudioEnvironment } from '../scene/studioEnvironment';
import type {
  CameraPreset,
  ComputedBuildSpec,
  DriveMode,
  Language,
  LightingEnv,
  ThemeMode,
} from '../types/velox';
import { EvStudioBlueprint } from './EvStudioBlueprint';

export interface VeloxStage3DProps {
  spec: ComputedBuildSpec;
  theme: ThemeMode;
  lang: Language;
  cameraPreset: CameraPreset;
  autoRotate: boolean;
  xrayMode: boolean;
  headlightsOn: boolean;
  spoilerDeployed: boolean;
  openDoors: boolean;
  windTunnelOn: boolean;
  rollingSpeedKmh: number;
  driveMode: DriveMode;
  downforceKg: number;
  powerDrawKw: number;
  lightingEnv: LightingEnv;
}

interface OrbitState {
  targetYaw: number;
  targetPitch: number;
  targetRadius: number;
  targetLookX: number;
  targetLookY: number;
  targetLookZ: number;
  currentYaw: number;
  currentPitch: number;
  currentRadius: number;
  currentLookX: number;
  currentLookY: number;
  currentLookZ: number;
  dragging: boolean;
  lastX: number;
  lastY: number;
}

interface CameraPresetTarget {
  yaw: number;
  pitch: number;
  radius: number;
  lookAt: [number, number, number];
}

// Front nose points along -X; smooth cinematic showroom camera presets
const CAMERA_PRESETS: Record<CameraPreset, CameraPresetTarget> = {
  hero: { yaw: -0.76, pitch: 0.23, radius: 5.75, lookAt: [0, 0.62, 0] },
  front: { yaw: -1.42, pitch: 0.13, radius: 4.35, lookAt: [-1.45, 0.56, 0] },
  rear: { yaw: 2.26, pitch: 0.2, radius: 4.65, lookAt: [1.22, 0.66, 0] },
  gullwing: { yaw: -0.54, pitch: 0.34, radius: 5.35, lookAt: [0.05, 0.92, 0] },
  cockpit: { yaw: 1.57, pitch: 0.09, radius: 0.72, lookAt: [-0.62, 1.15, 0.0] },
  xray: { yaw: -0.92, pitch: 0.44, radius: 6.05, lookAt: [0, 0.64, 0] },
  wheel: { yaw: -0.2, pitch: 0.11, radius: 2.26, lookAt: [-1.45, 0.41, 0.82] },
  roof: { yaw: -0.38, pitch: 1.16, radius: 6.25, lookAt: [0, 0.68, 0] },
  track: { yaw: 2.58, pitch: 0.13, radius: 4.85, lookAt: [0.35, 0.56, 0] },
};

interface AirflowParticleMeta {
  curveIdx: number;
  t: number;
  speedJitter: number;
  isUnderbodyVenturi: boolean;
}

interface DynamicCarRefs {
  paintMat: THREE.MeshPhysicalMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  frontDrlMat: THREE.MeshStandardMaterial;
  matrixLensMat: THREE.MeshStandardMaterial;
  rearOledMat: THREE.MeshStandardMaterial;
  rearBladeMat: THREE.MeshStandardMaterial;
  rainLightMat: THREE.MeshStandardMaterial;
  caliperMat: THREE.MeshPhysicalMaterial;
  baseCaliperEmissive: number;
  headlightBeamGroup: THREE.Group;
  spoilerGroup: THREE.Group;
  spoilerBaseY: number;
  spoilerStruts: THREE.Mesh[];
  canopyGroup: THREE.Group;
  underbodyMesh: THREE.Mesh;
  xrayChassisGroup: THREE.Group;
  xrayWireGroup: THREE.Group;
  torqueLineMats: THREE.MeshStandardMaterial[];
  batteryCellMats: THREE.MeshStandardMaterial[];
  wheelSpinners: THREE.Object3D[];
  tireRadius: number;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  doorStruts: THREE.Mesh[];
  windTunnelGroup: THREE.Group;
  airflowCurves: THREE.CatmullRomCurve3[];
  airflowParticlesGeo: THREE.BufferGeometry;
  airflowParticleMeta: AirflowParticleMeta[];
  airflowRibbonMats: THREE.MeshBasicMaterial[];
}

interface LightingRefs {
  scene: THREE.Scene;
  hemi: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimCobalt: THREE.DirectionalLight;
  accentLime: THREE.DirectionalLight;
  floorMat: THREE.MeshPhysicalMaterial;
  ringMat: THREE.MeshBasicMaterial;
  outerRingMat: THREE.MeshBasicMaterial;
  innerRingMat: THREE.MeshBasicMaterial;
  grid: THREE.GridHelper;
  tunnelGroup: THREE.Group;
}

function createLowerBodyShape(modelId: ComputedBuildSpec['model']['id']): THREE.Shape {
  const s = new THREE.Shape();
  if (modelId === 'crossx') {
    s.moveTo(-2.36, 0.34);
    s.bezierCurveTo(-2.42, 0.62, -2.26, 0.85, -1.96, 0.93);
    s.bezierCurveTo(-1.66, 1.0, -1.32, 1.03, -1.04, 1.05);
    s.lineTo(1.52, 1.09);
    s.bezierCurveTo(1.94, 1.08, 2.25, 0.96, 2.35, 0.72);
    s.lineTo(2.36, 0.36);
    s.lineTo(-2.36, 0.34);
  } else if (modelId === 'urbans') {
    s.moveTo(-2.14, 0.3);
    s.bezierCurveTo(-2.19, 0.54, -2.02, 0.75, -1.7, 0.83);
    s.bezierCurveTo(-1.4, 0.9, -1.12, 0.93, -0.84, 0.94);
    s.lineTo(1.42, 0.98);
    s.bezierCurveTo(1.82, 0.96, 2.08, 0.8, 2.15, 0.56);
    s.lineTo(2.14, 0.32);
    s.lineTo(-2.14, 0.3);
  } else {
    // Low-slung hypercar wedge with sculpted nose dip & muscular rear deck haunch
    s.moveTo(-2.5, 0.25);
    s.bezierCurveTo(-2.54, 0.46, -2.35, 0.66, -1.96, 0.76);
    s.bezierCurveTo(-1.56, 0.84, -1.24, 0.86, -0.94, 0.88);
    s.lineTo(1.56, 0.95);
    s.bezierCurveTo(2.02, 0.95, 2.36, 0.79, 2.48, 0.54);
    s.lineTo(2.47, 0.27);
    s.lineTo(-2.5, 0.25);
  }
  return s;
}

function createGlassGreenhouseShape(modelId: ComputedBuildSpec['model']['id']): THREE.Shape {
  const s = new THREE.Shape();
  if (modelId === 'crossx') {
    s.moveTo(-1.12, 1.0);
    s.bezierCurveTo(-0.84, 1.36, -0.52, 1.56, -0.06, 1.58);
    s.bezierCurveTo(0.56, 1.59, 1.18, 1.54, 1.52, 1.42);
    s.bezierCurveTo(1.74, 1.34, 1.94, 1.16, 2.04, 1.0);
    s.lineTo(-1.12, 1.0);
  } else if (modelId === 'urbans') {
    s.moveTo(-0.96, 0.9);
    s.bezierCurveTo(-0.68, 1.22, -0.34, 1.39, 0.12, 1.4);
    s.bezierCurveTo(0.68, 1.4, 1.18, 1.28, 1.54, 1.08);
    s.lineTo(1.78, 0.92);
    s.lineTo(-0.96, 0.9);
  } else {
    s.moveTo(-1.08, 0.85);
    s.bezierCurveTo(-0.72, 1.18, -0.32, 1.34, 0.2, 1.34);
    s.bezierCurveTo(0.84, 1.34, 1.44, 1.18, 1.88, 0.94);
    s.lineTo(1.98, 0.88);
    s.lineTo(-1.08, 0.85);
  }
  return s;
}

function createRoofArchShape(modelId: ComputedBuildSpec['model']['id']): THREE.Shape {
  const s = new THREE.Shape();
  if (modelId === 'crossx') {
    s.moveTo(-0.66, 1.44);
    s.bezierCurveTo(-0.34, 1.6, 0.2, 1.63, 0.78, 1.61);
    s.bezierCurveTo(1.18, 1.59, 1.46, 1.52, 1.64, 1.42);
    s.lineTo(1.52, 1.37);
    s.bezierCurveTo(1.16, 1.49, 0.48, 1.55, -0.1, 1.53);
    s.bezierCurveTo(-0.36, 1.52, -0.52, 1.47, -0.66, 1.44);
  } else if (modelId === 'urbans') {
    s.moveTo(-0.56, 1.28);
    s.bezierCurveTo(-0.24, 1.42, 0.24, 1.44, 0.76, 1.39);
    s.bezierCurveTo(1.1, 1.34, 1.34, 1.24, 1.52, 1.14);
    s.lineTo(1.38, 1.11);
    s.bezierCurveTo(1.04, 1.26, 0.42, 1.36, -0.04, 1.35);
    s.bezierCurveTo(-0.28, 1.34, -0.44, 1.31, -0.56, 1.28);
  } else {
    s.moveTo(-0.6, 1.22);
    s.bezierCurveTo(-0.24, 1.37, 0.3, 1.38, 0.88, 1.31);
    s.bezierCurveTo(1.26, 1.25, 1.56, 1.14, 1.8, 1.0);
    s.lineTo(1.66, 0.98);
    s.bezierCurveTo(1.3, 1.15, 0.62, 1.29, 0.08, 1.29);
    s.bezierCurveTo(-0.22, 1.29, -0.44, 1.26, -0.6, 1.22);
  }
  return s;
}

/**
 * Creates a sculpted widebody aerodynamic fender arch silhouette wrapping each wheel well.
 */
function createFenderArchShape(tireRadius: number): THREE.Shape {
  const outerR = tireRadius + 0.145;
  const innerR = tireRadius + 0.042;
  const s = new THREE.Shape();
  s.absarc(0, 0, outerR, -0.12, Math.PI + 0.12, false);
  s.lineTo(-innerR * 1.02, -0.02);
  s.absarc(0, 0, innerR, Math.PI + 0.04, -0.04, true);
  s.closePath();
  return s;
}

/**
 * Creates a true cambered inverted-downforce NACA-style airfoil cross-section for the active rear wing.
 */
function createAirfoilWingShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.18, 0.014);
  s.bezierCurveTo(-0.08, 0.03, 0.08, 0.022, 0.19, -0.008);
  s.bezierCurveTo(0.08, -0.022, -0.07, -0.036, -0.18, 0.014);
  return s;
}

/**
 * Generates a high-contrast procedural cross-drilled & slotted carbon-ceramic brake rotor texture.
 */
function createBrakeRotorTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;

  // Dark ceramic-metallic disc substrate with radial brushed grain
  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 122);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.36, '#334155');
  grad.addColorStop(0.4, '#64748b');
  grad.addColorStop(0.75, '#94a3b8');
  grad.addColorStop(0.95, '#64748b');
  grad.addColorStop(1, '#334155');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Subtle concentric rotor scoring grooves
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 1.2;
  for (let r = 56; r <= 116; r += 8) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Swept J-hook ventilation slots & cross-drilled cooling holes
  for (let i = 0; i < 12; i += 1) {
    const baseAngle = (i * Math.PI * 2) / 12;
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(baseAngle) * 56, cy + Math.sin(baseAngle) * 56);
    ctx.lineTo(cx + Math.cos(baseAngle + 0.18) * 112, cy + Math.sin(baseAngle + 0.18) * 112);
    ctx.stroke();

    for (let d = 0; d < 3; d += 1) {
      const r = 64 + d * 18;
      const a = baseAngle + 0.25 + d * 0.06;
      ctx.fillStyle = '#090d14';
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a procedural marbled Forged Satin Carbon weave CanvasTexture for the Aero Kit.
 */
function createForgedCarbonTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#0d1118';
  ctx.fillRect(0, 0, size, size);

  // Deterministic chopped carbon-fiber marble flakes
  let seed = 1337;
  const nextRand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 240; i += 1) {
    const x = nextRand() * size;
    const y = nextRand() * size;
    const w = 10 + nextRand() * 24;
    const h = 4 + nextRand() * 10;
    const angle = nextRand() * Math.PI;
    const shade = Math.floor(18 + nextRand() * 44);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = `rgb(${shade}, ${shade + 4}, ${shade + 10})`;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.Points
    ) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}

function buildVeloxHypercarGroup(
  spec: ComputedBuildSpec,
  oledTexture: THREE.CanvasTexture,
  rotorTexture: THREE.CanvasTexture | null,
  forgedCarbonTexture: THREE.CanvasTexture | null,
): { group: THREE.Group; refs: DynamicCarRefs } {
  const group = new THREE.Group();
  const wheelSpinners: THREE.Object3D[] = [];
  const torqueLineMats: THREE.MeshStandardMaterial[] = [];
  const batteryCellMats: THREE.MeshStandardMaterial[] = [];
  const doorStruts: THREE.Mesh[] = [];
  const airflowRibbonMats: THREE.MeshBasicMaterial[] = [];
  const { model, paint, rim, aeroPackage, wheelStyle, caliper, interior, autonomousFsd } = spec;
  const hasForgedCarbonAero = aeroPackage.id === 'forged-carbon';
  const isTrackMeshWheel = wheelStyle.id === 'track-mesh';

  // Hyper-Realistic Procedural Clearcoat Metallic Car Paint
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paint.hex),
    metalness: Math.max(0.86, paint.metalness),
    roughness: Math.min(0.17, paint.roughness),
    clearcoat: 1.0,
    clearcoatRoughness: 0.045,
    envMapIntensity: 1.75,
    ior: 1.54,
    reflectivity: 1.0,
    transparent: true,
    opacity: 1.0,
    depthWrite: true,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x0e131d,
    metalness: 0.56,
    roughness: 0.25,
    clearcoat: 0.72,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.32,
  });

  const aeroKitMat = hasForgedCarbonAero
    ? new THREE.MeshPhysicalMaterial({
        color: 0x262e3d,
        map: forgedCarbonTexture ?? undefined,
        metalness: 0.62,
        roughness: 0.34,
        clearcoat: 0.42,
        clearcoatRoughness: 0.28,
        envMapIntensity: 1.48,
      })
    : carbonMat;

  const opticalHousingMat = new THREE.MeshPhysicalMaterial({
    color: 0x05080f,
    metalness: 0.35,
    roughness: 0.08,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.6,
  });

  const trimChromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.1,
    envMapIntensity: 1.6,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x060b14,
    metalness: 0.18,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    envMapIntensity: 1.75,
    reflectivity: 1.0,
    transparent: true,
    opacity: 0.84,
  });

  const interiorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(interior.swatchPrimary),
    roughness: 0.62,
    metalness: 0.14,
  });

  const interiorAccentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(interior.swatchSecondary),
    roughness: 0.36,
    metalness: 0.42,
  });

  // Illuminated Crystalline Matrix LED DRL & Optical Prisms
  const frontDrlMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color(0xdbeafe),
    emissiveIntensity: 3.8,
    roughness: 0.06,
    metalness: 0.15,
  });

  const matrixLensMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: new THREE.Color(0x60a5fa),
    emissiveIntensity: 4.2,
    roughness: 0.04,
    metalness: 0.25,
  });

  // Full-Width Red OLED Rear Tail Lightbar + 3D Optical Blades
  const rearOledMat = new THREE.MeshStandardMaterial({
    color: 0xff2b38,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 3.4,
    roughness: 0.08,
  });

  const rearBladeMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    emissive: new THREE.Color(0xdc2626),
    emissiveIntensity: 3.8,
    roughness: 0.06,
  });

  const rainLightMat = new THREE.MeshStandardMaterial({
    color: 0xff1e2d,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 2.6,
    roughness: 0.1,
  });

  const limeAccentMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    emissive: new THREE.Color(0x84cc16),
    emissiveIntensity: 2.0,
    roughness: 0.2,
  });

  const cyanAmbientMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x22d3ee),
    emissiveIntensity: 2.4,
    roughness: 0.12,
  });

  const oledScreenMat = new THREE.MeshStandardMaterial({
    map: oledTexture,
    emissiveMap: oledTexture,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.28,
    roughness: 0.12,
    metalness: 0.1,
  });

  const bodyDepth = model.id === 'urbans' ? 1.48 : 1.64;
  const bodyHalfLen = model.id === 'gt9' ? 2.46 : model.id === 'crossx' ? 2.34 : 2.12;
  const wheelbaseHalf = model.id === 'gt9' ? 1.48 : model.id === 'crossx' ? 1.42 : 1.32;
  const trackHalf = bodyDepth / 2 + 0.15;
  const tireRadius = model.id === 'crossx' ? 0.41 : 0.37;
  const canopyDepth = bodyDepth - 0.34;
  const cockpitY = model.id === 'crossx' ? 1.12 : 0.96;

  // 1) Main Sculpted Lower Body Shell
  const lowerBodyGeo = new THREE.ExtrudeGeometry(createLowerBodyShape(model.id), {
    depth: bodyDepth,
    bevelEnabled: true,
    bevelThickness: 0.18,
    bevelSize: 0.1,
    bevelSegments: 8,
    curveSegments: 38,
  });
  lowerBodyGeo.translate(0, 0, -bodyDepth / 2);
  const bodyMesh = new THREE.Mesh(lowerBodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.renderOrder = 3;
  group.add(bodyMesh);

  // Sculpted Widebody Aerodynamic Fender Arches + Air-Curtain Extractor Vents
  const fenderArchShape = createFenderArchShape(tireRadius);
  const fenderArchGeo = new THREE.ExtrudeGeometry(fenderArchShape, {
    depth: 0.14,
    bevelEnabled: true,
    bevelThickness: 0.032,
    bevelSize: 0.022,
    bevelSegments: 4,
    curveSegments: 24,
  });
  fenderArchGeo.translate(0, 0, -0.07);

  const fenderCoords: Array<[number, number]> = [
    [-wheelbaseHalf, -1],
    [-wheelbaseHalf, 1],
    [wheelbaseHalf, -1],
    [wheelbaseHalf, 1],
  ];

  fenderCoords.forEach(([fx, side]) => {
    const isRear = fx > 0;
    const fender = new THREE.Mesh(fenderArchGeo, paintMat);
    fender.position.set(fx, tireRadius + 0.015, side * (bodyDepth / 2 + (isRear ? 0.145 : 0.125)));
    fender.scale.set(isRear ? 1.08 : 1.02, isRear ? 1.06 : 1.0, isRear ? 1.18 : 1.0);
    fender.renderOrder = 3;
    group.add(fender);

    // Carbon aerodynamic air-curtain extractor behind front fenders & intake scoop ahead of rear haunches
    const ventX = isRear ? fx - tireRadius - 0.18 : fx + tireRadius + 0.16;
    const ventFrame = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, 0.045), carbonMat);
    ventFrame.position.set(ventX, tireRadius + 0.08, side * (bodyDepth / 2 + 0.155));
    ventFrame.rotation.y = side * (isRear ? 0.16 : -0.18);
    group.add(ventFrame);

    for (let slat = -1; slat <= 1; slat += 1) {
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.018, 0.056), trimChromeMat);
      fin.position.set(ventX, tireRadius + 0.08 + slat * 0.055, side * (bodyDepth / 2 + 0.162));
      fin.rotation.y = side * (isRear ? 0.16 : -0.18);
      group.add(fin);
    }
  });

  // Sculpted hood power-dome crease & twin recessed aero hood extractor ducts
  const hoodCrease = new THREE.Mesh(
    new THREE.BoxGeometry(1.22, 0.046, bodyDepth * 0.56),
    paintMat,
  );
  hoodCrease.position.set(-1.54, model.id === 'crossx' ? 0.99 : 0.845, 0);
  hoodCrease.rotation.z = 0.095;
  group.add(hoodCrease);

  [-0.36, 0.36].forEach((zDuct) => {
    const duct = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.028, 0.16), carbonMat);
    duct.position.set(-1.68, model.id === 'crossx' ? 0.97 : 0.825, zDuct);
    duct.rotation.z = 0.12;
    group.add(duct);
  });

  // X-Ray Crisp Cyan Wireframe Contour Shell
  const xrayWireGroup = new THREE.Group();
  xrayWireGroup.visible = false;
  const wireMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.74,
  });
  const bodyEdges = new THREE.EdgesGeometry(lowerBodyGeo, 18);
  const edgeLines = new THREE.LineSegments(bodyEdges, wireMat);
  edgeLines.renderOrder = 4;
  xrayWireGroup.add(edgeLines);
  group.add(xrayWireGroup);

  // 2) DETAILED 3D COCKPIT INTERIOR (Carbon Bucket Seats + F1 Steering Yoke + Live CanvasTexture Widescreen OLED)
  const cockpitGroup = new THREE.Group();

  const cabinFloor = new THREE.Mesh(
    new THREE.BoxGeometry(1.9, 0.05, bodyDepth * 0.72),
    carbonMat,
  );
  cabinFloor.position.set(0.08, cockpitY - 0.2, 0);
  cockpitGroup.add(cabinFloor);

  const centerConsole = new THREE.Mesh(
    new THREE.BoxGeometry(1.55, 0.22, 0.22),
    carbonMat,
  );
  centerConsole.position.set(-0.02, cockpitY - 0.09, 0);
  cockpitGroup.add(centerConsole);

  [-0.115, 0.115].forEach((zBlade) => {
    const consoleLed = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.014, 0.012),
      cyanAmbientMat,
    );
    consoleLed.position.set(-0.02, cockpitY + 0.015, zBlade);
    cockpitGroup.add(consoleLed);
  });

  [-0.36, 0.36].forEach((zOff) => {
    const seatGroup = new THREE.Group();
    seatGroup.position.set(0.28, cockpitY, zOff);

    const carbonShell = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.54, 0.38), carbonMat);
    carbonShell.position.set(0.11, 0.08, 0);
    carbonShell.rotation.z = -0.24;
    seatGroup.add(carbonShell);

    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.48, 0.34), interiorMat);
    seatBack.position.set(0.06, 0.07, 0);
    seatBack.rotation.z = -0.24;
    seatGroup.add(seatBack);

    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.11, 0.38), interiorMat);
    seatCushion.position.set(-0.14, -0.13, 0);
    seatGroup.add(seatCushion);

    [-0.18, 0.18].forEach((bZ) => {
      const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.36, 0.06), interiorAccentMat);
      bolster.position.set(0.0, 0.04, bZ);
      bolster.rotation.z = -0.24;
      seatGroup.add(bolster);
    });

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.14, 0.2), interiorAccentMat);
    headrest.position.set(0.16, 0.32, 0);
    headrest.rotation.z = -0.15;
    seatGroup.add(headrest);

    cockpitGroup.add(seatGroup);
  });

  const rearBench = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.24, bodyDepth * 0.64),
    interiorMat,
  );
  rearBench.position.set(0.78, cockpitY - 0.04, 0);
  cockpitGroup.add(rearBench);

  const dashWing = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.16, bodyDepth * 0.72),
    carbonMat,
  );
  dashWing.position.set(-0.74, cockpitY + 0.01, 0);
  cockpitGroup.add(dashWing);

  const oledBezel = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.27, 1.06), carbonMat);
  oledBezel.position.set(-0.62, cockpitY + 0.19, 0);
  oledBezel.rotation.z = -0.1;
  cockpitGroup.add(oledBezel);

  const oledDisplay = new THREE.Mesh(new THREE.PlaneGeometry(1.01, 0.24), oledScreenMat);
  oledDisplay.position.set(-0.592, cockpitY + 0.192, 0);
  oledDisplay.rotation.order = 'YXZ';
  oledDisplay.rotation.y = Math.PI / 2;
  oledDisplay.rotation.x = -0.1;
  cockpitGroup.add(oledDisplay);

  const yokeGroup = new THREE.Group();
  yokeGroup.position.set(-0.34, cockpitY + 0.11, 0.28);

  const columnGeo = new THREE.CylinderGeometry(0.028, 0.034, 0.26, 12);
  columnGeo.rotateZ(Math.PI / 2);
  const columnMesh = new THREE.Mesh(columnGeo, carbonMat);
  columnMesh.position.set(-0.12, -0.02, 0);
  columnMesh.rotation.z = 0.2;
  yokeGroup.add(columnMesh);

  yokeGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.08, 0.11), carbonMat));
  const yokeCrest = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.016, 0.06), limeAccentMat);
  yokeCrest.position.set(0.005, 0.01, 0);
  yokeGroup.add(yokeCrest);

  const yokeBottom = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.028, 0.28), trimChromeMat);
  yokeBottom.position.set(0.01, -0.075, 0);
  yokeGroup.add(yokeBottom);

  [-0.135, 0.135].forEach((gripZ) => {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.14, 0.032), interiorAccentMat);
    grip.position.set(0.015, -0.01, gripZ);
    yokeGroup.add(grip);

    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.06, 0.028), trimChromeMat);
    paddle.position.set(-0.025, 0.02, gripZ * 0.72);
    yokeGroup.add(paddle);
  });

  yokeGroup.rotation.z = -0.18;
  cockpitGroup.add(yokeGroup);
  group.add(cockpitGroup);

  // 3) ARTICULATED GULLWING / BUTTERFLY DOORS
  const doorHingeY = model.id === 'crossx' ? 1.48 : model.id === 'urbans' ? 1.33 : 1.28;
  const doorHingeZ = canopyDepth / 2 + 0.01;
  const doorHeight = doorHingeY - 0.34;
  const doorLength = model.id === 'urbans' ? 1.28 : 1.46;

  const createGullwingDoor = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(-0.06, doorHingeY, side * doorHingeZ);

    const lowerPanel = new THREE.Mesh(
      new THREE.BoxGeometry(doorLength, doorHeight * 0.56, 0.055),
      paintMat,
    );
    lowerPanel.position.set(0, -doorHeight * 0.72, side * 0.14);
    pivot.add(lowerPanel);

    const doorBladeAccent = new THREE.Mesh(
      new THREE.BoxGeometry(doorLength * 0.78, 0.045, 0.068),
      carbonMat,
    );
    doorBladeAccent.position.set(0.06, -doorHeight * 0.84, side * 0.155);
    pivot.add(doorBladeAccent);

    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.022, 0.022), trimChromeMat);
    handle.position.set(0.32, -doorHeight * 0.52, side * 0.165);
    pivot.add(handle);

    const doorWindow = new THREE.Mesh(
      new THREE.BoxGeometry(doorLength * 0.88, doorHeight * 0.44, 0.024),
      glassMat,
    );
    doorWindow.position.set(0.02, -doorHeight * 0.24, side * 0.075);
    doorWindow.rotation.x = side * -0.26;
    pivot.add(doorWindow);

    const innerCard = new THREE.Mesh(
      new THREE.BoxGeometry(doorLength * 0.9, doorHeight * 0.48, 0.03),
      interiorMat,
    );
    innerCard.position.set(0, -doorHeight * 0.7, side * 0.1);
    pivot.add(innerCard);

    const innerAmbient = new THREE.Mesh(
      new THREE.BoxGeometry(doorLength * 0.72, 0.016, 0.016),
      cyanAmbientMat,
    );
    innerAmbient.position.set(0, -doorHeight * 0.55, side * 0.08);
    pivot.add(innerAmbient);

    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.046, 0.12), carbonMat);
    stalk.position.set(-doorLength * 0.44, -doorHeight * 0.44, side * 0.21);
    pivot.add(stalk);

    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.072, 0.15), paintMat);
    mirrorHousing.position.set(-doorLength * 0.43, -doorHeight * 0.42, side * 0.3);
    pivot.add(mirrorHousing);

    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.015, 0.34, 8),
      trimChromeMat,
    );
    strut.position.set(-doorLength * 0.34, -0.18, side * 0.04);
    strut.rotation.x = side * 0.4;
    strut.visible = false;
    pivot.add(strut);
    doorStruts.push(strut);

    return pivot;
  };

  const leftDoorPivot = createGullwingDoor(-1);
  const rightDoorPivot = createGullwingDoor(1);
  group.add(leftDoorPivot);
  group.add(rightDoorPivot);

  // 4) Explodable Canopy Group (Panoramic Glass Greenhouse + Roof Cantrail + LiDAR)
  const canopyGroup = new THREE.Group();
  const canopyGeo = new THREE.ExtrudeGeometry(createGlassGreenhouseShape(model.id), {
    depth: canopyDepth,
    bevelEnabled: true,
    bevelThickness: 0.09,
    bevelSize: 0.042,
    bevelSegments: 5,
    curveSegments: 28,
  });
  canopyGeo.translate(0, 0, -canopyDepth / 2);
  canopyGroup.add(new THREE.Mesh(canopyGeo, glassMat));

  const archDepth = canopyDepth + 0.04;
  const archGeo = new THREE.ExtrudeGeometry(createRoofArchShape(model.id), {
    depth: archDepth,
    bevelEnabled: true,
    bevelThickness: 0.035,
    bevelSize: 0.02,
    bevelSegments: 3,
    curveSegments: 20,
  });
  archGeo.translate(0, 0, -archDepth / 2);
  canopyGroup.add(new THREE.Mesh(archGeo, paintMat));

  if (autonomousFsd) {
    const lidarY = model.id === 'crossx' ? 1.63 : model.id === 'urbans' ? 1.44 : 1.38;
    const lidarBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.072, 0.42), carbonMat);
    lidarBase.position.set(-0.46, lidarY, 0);
    canopyGroup.add(lidarBase);

    const lidarLens = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 0.3), limeAccentMat);
    lidarLens.position.set(-0.62, lidarY + 0.005, 0);
    canopyGroup.add(lidarLens);
  }
  group.add(canopyGroup);

  // 5) EXPLODED X-RAY 800V CHASSIS
  const xrayChassisGroup = new THREE.Group();
  xrayChassisGroup.visible = false;

  const packFrameMat = new THREE.MeshStandardMaterial({
    color: 0x334155,
    metalness: 0.85,
    roughness: 0.25,
  });
  const motorAlloyMat = new THREE.MeshStandardMaterial({
    color: 0x94a3b8,
    metalness: 0.9,
    roughness: 0.18,
  });
  const statorGlowMat = new THREE.MeshStandardMaterial({
    color: 0x06b6d4,
    emissive: new THREE.Color(0x22d3ee),
    emissiveIntensity: 2.6,
    roughness: 0.15,
  });
  torqueLineMats.push(statorGlowMat);

  const trayLen = wheelbaseHalf * 1.52;
  const trayWidth = bodyDepth * 0.78;
  const trayFrame = new THREE.Mesh(new THREE.BoxGeometry(trayLen, 0.12, trayWidth), packFrameMat);
  trayFrame.position.set(0, 0.42, 0);
  xrayChassisGroup.add(trayFrame);

  const cellCols = 6;
  const cellRows = 2;
  const cellLen = (trayLen - 0.28) / cellCols - 0.05;
  const cellWid = (trayWidth - 0.18) / cellRows - 0.05;

  for (let col = 0; col < cellCols; col += 1) {
    for (let row = 0; row < cellRows; row += 1) {
      const isCenter = col >= 1 && col <= 4;
      const cellColor = isCenter ? 0x22d3ee : 0x84cc16;
      const cellMat = new THREE.MeshStandardMaterial({
        color: cellColor,
        emissive: new THREE.Color(cellColor),
        emissiveIntensity: 2.3,
        metalness: 0.3,
        roughness: 0.18,
      });
      batteryCellMats.push(cellMat);

      const cx = -trayLen / 2 + 0.14 + cellLen / 2 + col * (cellLen + 0.05);
      const cz = -trayWidth / 2 + 0.09 + cellWid / 2 + row * (cellWid + 0.05);
      const cellMesh = new THREE.Mesh(new THREE.BoxGeometry(cellLen, 0.18, cellWid), cellMat);
      cellMesh.position.set(cx, 0.52, cz);
      xrayChassisGroup.add(cellMesh);
    }
  }

  const isDualMotor = model.id !== 'urbans';
  const motorAxles: Array<{ x: number; primary: boolean }> = [
    { x: -wheelbaseHalf, primary: isDualMotor },
    { x: wheelbaseHalf, primary: true },
  ];

  motorAxles.forEach(({ x, primary }) => {
    const motorRadius = primary ? 0.2 : 0.13;
    const motorLen = primary ? 0.56 : 0.36;
    const motorGeo = new THREE.CylinderGeometry(motorRadius, motorRadius, motorLen, 24);
    motorGeo.rotateX(Math.PI / 2);
    const motorHousing = new THREE.Mesh(motorGeo, motorAlloyMat);
    motorHousing.position.set(x, tireRadius + 0.03, 0);
    xrayChassisGroup.add(motorHousing);

    const statorRing = new THREE.Mesh(
      new THREE.TorusGeometry(motorRadius + 0.015, 0.025, 10, 28),
      statorGlowMat,
    );
    statorRing.position.set(x, tireRadius + 0.03, 0);
    statorRing.rotation.y = Math.PI / 2;
    xrayChassisGroup.add(statorRing);

    const inverter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.38), carbonMat);
    inverter.position.set(x, tireRadius + motorRadius + 0.05, 0);
    xrayChassisGroup.add(inverter);

    const shaftMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x06b6d4),
      emissiveIntensity: 2.5,
      roughness: 0.15,
    });
    torqueLineMats.push(shaftMat);

    const axleShaftGeo = new THREE.CylinderGeometry(0.028, 0.028, trackHalf * 1.92, 12);
    axleShaftGeo.rotateX(Math.PI / 2);
    const axleShaft = new THREE.Mesh(axleShaftGeo, shaftMat);
    axleShaft.position.set(x, tireRadius, 0);
    xrayChassisGroup.add(axleShaft);

    [-trackHalf + 0.04, trackHalf - 0.04].forEach((wz) => {
      const tvRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 8, 24), shaftMat);
      tvRing.position.set(x, tireRadius, wz);
      xrayChassisGroup.add(tvRing);
    });
  });

  [-0.24, 0.24].forEach((zRail) => {
    const busMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: new THREE.Color(0x22d3ee),
      emissiveIntensity: 3.1,
      roughness: 0.12,
    });
    torqueLineMats.push(busMat);
    const busbar = new THREE.Mesh(
      new THREE.BoxGeometry(wheelbaseHalf * 2.04, 0.044, 0.046),
      busMat,
    );
    busbar.position.set(0, 0.63, zRail);
    xrayChassisGroup.add(busbar);
  });

  group.add(xrayChassisGroup);

  // Side aero carbon rockers, side aero blades & bargeboard winglets
  [-1, 1].forEach((side) => {
    const rockerWidth = hasForgedCarbonAero ? 0.185 : 0.115;
    const rocker = new THREE.Mesh(
      new THREE.BoxGeometry(hasForgedCarbonAero ? 2.42 : 2.22, 0.088, rockerWidth),
      aeroKitMat,
    );
    rocker.position.set(0, 0.258, side * (bodyDepth / 2 + (hasForgedCarbonAero ? 0.185 : 0.145)));
    group.add(rocker);

    const bargeFin = new THREE.Mesh(
      new THREE.BoxGeometry(hasForgedCarbonAero ? 0.48 : 0.32, hasForgedCarbonAero ? 0.19 : 0.12, 0.026),
      aeroKitMat,
    );
    bargeFin.position.set(0.72, hasForgedCarbonAero ? 0.31 : 0.29, side * (bodyDepth / 2 + (hasForgedCarbonAero ? 0.275 : 0.205)));
    group.add(bargeFin);

    if (hasForgedCarbonAero) {
      // Sculpted full-length Forged Satin Carbon lateral aero blade + front vortex strake + lime edge pinstripe
      const sideBlade = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.024, 0.095), aeroKitMat);
      sideBlade.position.set(0.02, 0.212, side * (bodyDepth / 2 + 0.265));
      group.add(sideBlade);

      const frontSideFin = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.16, 0.024), aeroKitMat);
      frontSideFin.position.set(-0.78, 0.29, side * (bodyDepth / 2 + 0.275));
      frontSideFin.rotation.y = side * -0.14;
      group.add(frontSideFin);

      const bladeAccent = new THREE.Mesh(new THREE.BoxGeometry(2.32, 0.011, 0.014), limeAccentMat);
      bladeAccent.position.set(0.02, 0.214, side * (bodyDepth / 2 + 0.312));
      group.add(bladeAccent);
    }
  });

  // 6) Carbon Underbody Floorpan, Sculpted Front Splitter & Venturi Rear Diffuser + F1 Rain Beacon
  const underbodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(bodyHalfLen * 1.96, 0.13, bodyDepth + 0.28),
    carbonMat,
  );
  underbodyMesh.position.set(0, 0.23, 0);
  group.add(underbodyMesh);

  const frontFascia = new THREE.Mesh(
    new THREE.BoxGeometry(0.14, 0.23, bodyDepth * 0.84),
    opticalHousingMat,
  );
  frontFascia.position.set(-bodyHalfLen - 0.06, 0.37, 0);
  group.add(frontFascia);

  const splitterDepthX = hasForgedCarbonAero ? 0.68 : 0.42;
  const splitterSpanZ = hasForgedCarbonAero ? bodyDepth + 0.5 : bodyDepth + 0.34;
  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(splitterDepthX, hasForgedCarbonAero ? 0.052 : 0.044, splitterSpanZ),
    aeroKitMat,
  );
  splitter.position.set(-bodyHalfLen - (hasForgedCarbonAero ? 0.11 : -0.02), 0.178, 0);
  group.add(splitter);

  if (hasForgedCarbonAero) {
    // Extended forged-carbon front splitter lip pinstripe + twin CNC tie-rod struts
    const splitterTrim = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.016, splitterSpanZ - 0.04),
      limeAccentMat,
    );
    splitterTrim.position.set(-bodyHalfLen - 0.445, 0.18, 0);
    group.add(splitterTrim);

    [-0.36, 0.36].forEach((tieZ) => {
      const tieRod = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.22, 8), trimChromeMat);
      tieRod.position.set(-bodyHalfLen - 0.22, 0.28, tieZ);
      tieRod.rotation.z = -0.34;
      group.add(tieRod);
    });
  }

  // Front splitter endplate winglets & Forged Carbon dual dive-plane canards
  [-1, 1].forEach((side) => {
    const canard = new THREE.Mesh(
      new THREE.BoxGeometry(hasForgedCarbonAero ? 0.44 : 0.28, hasForgedCarbonAero ? 0.18 : 0.11, 0.028),
      aeroKitMat,
    );
    canard.position.set(
      -bodyHalfLen - (hasForgedCarbonAero ? 0.1 : -0.04),
      hasForgedCarbonAero ? 0.265 : 0.24,
      side * (splitterSpanZ / 2),
    );
    group.add(canard);

    if (hasForgedCarbonAero) {
      // Twin angled upper & lower motorsport dive-planes on front bumper corners
      [0.36, 0.48].forEach((diveY, dIdx) => {
        const divePlane = new THREE.Mesh(new THREE.BoxGeometry(0.32 - dIdx * 0.04, 0.02, 0.13), aeroKitMat);
        divePlane.position.set(-bodyHalfLen + 0.02, diveY, side * (bodyDepth / 2 + 0.2));
        divePlane.rotation.z = 0.22;
        divePlane.rotation.y = side * -0.2;
        group.add(divePlane);
      });
    }
  });

  const diffuserHousing = new THREE.Mesh(
    new THREE.BoxGeometry(hasForgedCarbonAero ? 0.44 : 0.28, hasForgedCarbonAero ? 0.27 : 0.22, bodyDepth * (hasForgedCarbonAero ? 1.04 : 0.94)),
    aeroKitMat,
  );
  diffuserHousing.position.set(bodyHalfLen + (hasForgedCarbonAero ? 0.05 : -0.02), 0.27, 0);
  group.add(diffuserHousing);

  const finRange = hasForgedCarbonAero ? [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5] : [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];
  finRange.forEach((slot) => {
    const strake = new THREE.Mesh(
      new THREE.BoxGeometry(hasForgedCarbonAero ? 0.56 : 0.36, hasForgedCarbonAero ? 0.25 : 0.17, 0.028),
      aeroKitMat,
    );
    strake.position.set(
      bodyHalfLen + (hasForgedCarbonAero ? 0.13 : 0.04),
      hasForgedCarbonAero ? 0.245 : 0.24,
      slot * (hasForgedCarbonAero ? 0.21 : 0.23),
    );
    strake.rotation.z = hasForgedCarbonAero ? 0.09 : 0;
    group.add(strake);
  });

  if (hasForgedCarbonAero) {
    // Rear diffuser outer aero spats + lower lime edge diffuser blade
    const diffuserEdge = new THREE.Mesh(
      new THREE.BoxGeometry(0.02, 0.014, bodyDepth * 1.02),
      limeAccentMat,
    );
    diffuserEdge.position.set(bodyHalfLen + 0.4, 0.155, 0);
    group.add(diffuserEdge);
  }

  // F1-style center rear rain/telemetry brake beacon inside diffuser tunnel
  const rainLightBezel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.095, 0.075), opticalHousingMat);
  rainLightBezel.position.set(bodyHalfLen + 0.12, 0.27, 0);
  group.add(rainLightBezel);
  const rainLightLed = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.072, 0.05), rainLightMat);
  rainLightLed.position.set(bodyHalfLen + 0.145, 0.27, 0);
  group.add(rainLightLed);

  // 7) ILLUMINATED CRYSTALLINE MATRIX LED HEADLIGHT DRL BLADES + VOLUMETRIC BEAMS
  const frontLightY = model.id === 'crossx' ? 0.68 : 0.56;
  const frontLightX = model.id === 'gt9' ? -bodyHalfLen + 0.12 : -bodyHalfLen + 0.08;
  const headlightBeamGroup = new THREE.Group();

  const beamConeMat = new THREE.MeshBasicMaterial({
    color: 0xbfdbfe,
    transparent: true,
    opacity: 0.12,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const floorPoolMat = new THREE.MeshBasicMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.17,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  [-1, 1].forEach((side) => {
    const zPos = side * 0.56;

    // Recessed glossy polycarbonate Matrix LED optical pod
    const podHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.24, 0.11, 0.5),
      opticalHousingMat,
    );
    podHousing.position.set(frontLightX + 0.04, frontLightY, zPos);
    podHousing.rotation.y = side * -0.18;
    group.add(podHousing);

    // 4 Faceted Crystalline Matrix LED Micro-Prism Projectors inside each housing
    for (let p = 0; p < 4; p += 1) {
      const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.028, 0), matrixLensMat);
      prism.scale.set(0.65, 0.85, 1.15);
      prism.position.set(
        frontLightX - 0.04 + p * 0.025,
        frontLightY - 0.008,
        zPos + side * (-0.15 + p * 0.1),
      );
      group.add(prism);
    }

    // Upper swept razor crystalline DRL eyebrow blade
    const upperBlade = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.024, 0.48), frontDrlMat);
    upperBlade.position.set(frontLightX - 0.01, frontLightY + 0.042, zPos);
    upperBlade.rotation.y = side * -0.18;
    group.add(upperBlade);

    // Lower crystalline boomerang signature blade + vertical air-curtain DRL fang
    const lowerBlade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.018, 0.36), frontDrlMat);
    lowerBlade.position.set(frontLightX - 0.02, frontLightY - 0.042, zPos - side * 0.04);
    lowerBlade.rotation.y = side * -0.18;
    group.add(lowerBlade);

    const fang = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.165, 0.024), frontDrlMat);
    fang.position.set(frontLightX + 0.05, frontLightY - 0.1, zPos + side * 0.2);
    fang.rotation.z = -0.12;
    group.add(fang);

    // Volumetric projection cone + tarmac pool
    const beamConeGeo = new THREE.ConeGeometry(0.46, 2.45, 24, 1, true);
    beamConeGeo.rotateZ(-Math.PI / 2);
    const beamCone = new THREE.Mesh(beamConeGeo, beamConeMat);
    beamCone.position.set(frontLightX - 1.28, frontLightY - 0.12, zPos);
    beamCone.rotation.z = 0.08;
    headlightBeamGroup.add(beamCone);

    const poolGeo = new THREE.CircleGeometry(0.76, 24);
    poolGeo.rotateX(-Math.PI / 2);
    const pool = new THREE.Mesh(poolGeo, floorPoolMat);
    pool.position.set(frontLightX - 1.68, 0.015, zPos * 1.14);
    pool.scale.set(1.5, 1, 0.72);
    headlightBeamGroup.add(pool);
  });

  // Illuminated horizontal crystalline front nose bridge
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.018, 0.72), frontDrlMat);
  noseBridge.position.set(frontLightX - 0.06, frontLightY - 0.008, 0);
  group.add(noseBridge);
  group.add(headlightBeamGroup);

  // 8) FULL-WIDTH RED OLED REAR TAIL LIGHTBAR (Multi-Element 3D Optical Fins)
  const rearLightY = model.id === 'crossx' ? 0.92 : 0.785;
  const rearLightSpan = bodyDepth + 0.22;

  const rearOpticalChannel = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.12, rearLightSpan),
    opticalHousingMat,
  );
  rearOpticalChannel.position.set(bodyHalfLen + 0.025, rearLightY, 0);
  group.add(rearOpticalChannel);

  // Primary continuous crimson OLED horizon strip
  const rearBarPrimary = new THREE.Mesh(
    new THREE.BoxGeometry(0.055, 0.028, rearLightSpan - 0.02),
    rearOledMat,
  );
  rearBarPrimary.position.set(bodyHalfLen + 0.072, rearLightY + 0.018, 0);
  group.add(rearBarPrimary);

  // Secondary lower micro-OLED signature filament
  const rearBarLower = new THREE.Mesh(
    new THREE.BoxGeometry(0.042, 0.014, rearLightSpan - 0.08),
    rearBladeMat,
  );
  rearBarLower.position.set(bodyHalfLen + 0.068, rearLightY - 0.028, 0);
  group.add(rearBarLower);

  // 14 Sculpted 3D Vertical Red OLED Optical Fins spanning the rear lightbar
  const finCount = 14;
  for (let i = 0; i < finCount; i += 1) {
    const frac = i / (finCount - 1) - 0.5;
    if (Math.abs(frac) < 0.09) continue; // Keep clean center Velox emblem gap
    const oledFin = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.068, 0.018), rearBladeMat);
    oledFin.position.set(bodyHalfLen + 0.066, rearLightY - 0.004, frac * (rearLightSpan - 0.14));
    group.add(oledFin);
  }

  // 9) VELOCITY-RESPONSIVE ACTIVE REAR AERO WING (Cam-Profiled Airfoil + CNC Swan-Neck Struts)
  const spoilerBaseY = model.id === 'crossx' ? 1.12 : model.id === 'urbans' ? 1.0 : 0.97;
  const spoilerGroup = new THREE.Group();
  spoilerGroup.position.set(bodyHalfLen - 0.16, spoilerBaseY, 0);

  const wingSpan = bodyDepth + (hasForgedCarbonAero ? 0.42 : 0.24);
  const airfoilGeo = new THREE.ExtrudeGeometry(createAirfoilWingShape(), {
    depth: wingSpan,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 16,
  });
  airfoilGeo.translate(0, 0, -wingSpan / 2);
  const wingBlade = new THREE.Mesh(airfoilGeo, aeroKitMat);
  spoilerGroup.add(wingBlade);

  // Illuminated Lime Aero Trailing Gurney Flap Accent
  const wingEdgeAccent = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.012, wingSpan - 0.04),
    limeAccentMat,
  );
  wingEdgeAccent.position.set(0.185, -0.004, 0);
  spoilerGroup.add(wingEdgeAccent);

  // Slotted Carbon Aero Wing Endplates (enlarged GT3 profiles for Forged Carbon Aero Kit)
  [-1, 1].forEach((side) => {
    const endplate = new THREE.Mesh(
      new THREE.BoxGeometry(hasForgedCarbonAero ? 0.52 : 0.4, hasForgedCarbonAero ? 0.19 : 0.115, 0.024),
      aeroKitMat,
    );
    endplate.position.set(0.01, hasForgedCarbonAero ? 0.02 : 0.005, side * (wingSpan / 2 + 0.008));
    spoilerGroup.add(endplate);

    const endplateAccent = new THREE.Mesh(
      new THREE.BoxGeometry(hasForgedCarbonAero ? 0.34 : 0.26, 0.014, 0.028),
      hasForgedCarbonAero ? limeAccentMat : trimChromeMat,
    );
    endplateAccent.position.set(0.03, hasForgedCarbonAero ? 0.07 : 0.045, side * (wingSpan / 2 + 0.01));
    spoilerGroup.add(endplateAccent);
  });

  // Twin CNC Swan-Neck Hydraulic Struts
  const spoilerStruts: THREE.Mesh[] = [];
  [-0.44, 0.44].forEach((zOff) => {
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.024, 0.24, 12),
      trimChromeMat,
    );
    strut.position.set(-0.04, -0.11, zOff);
    spoilerGroup.add(strut);
    spoilerStruts.push(strut);

    const swanBracket = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.035, 0.032), carbonMat);
    swanBracket.position.set(-0.02, 0.02, zOff);
    spoilerGroup.add(swanBracket);
  });
  group.add(spoilerGroup);

  // 10) FOUR FORGED AERO WHEELS + CROSS-DRILLED CARBON-CERAMIC DISCS + GLOWING 6-PISTON CALIPERS
  const rimRadius =
    rim.size === 21 ? tireRadius * 0.78 : rim.size === 20 ? tireRadius * 0.72 : tireRadius * 0.65;
  const tireWidth = 0.285;

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0c0f15,
    roughness: 0.82,
    metalness: 0.08,
  });
  const alloyMat = new THREE.MeshPhysicalMaterial({
    color: isTrackMeshWheel
      ? 0xc4b59b // Forged satin champagne-magnesium motorsport finish
      : rim.size === 21
        ? 0xf8fafc
        : rim.size === 20
          ? 0xdbe4f0
          : 0x9aa6b8,
    metalness: isTrackMeshWheel ? 0.92 : 0.95,
    roughness: isTrackMeshWheel ? 0.22 : 0.13,
    clearcoat: isTrackMeshWheel ? 0.55 : 0.85,
    envMapIntensity: 1.65,
  });
  const wheelAccentMat = new THREE.MeshPhysicalMaterial({
    color: isTrackMeshWheel ? 0x1e293b : 0x0f172a,
    metalness: 0.72,
    roughness: 0.22,
    clearcoat: 0.9,
  });
  const centerLockMat = new THREE.MeshPhysicalMaterial({
    color: isTrackMeshWheel ? 0xd97706 : 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.16,
    clearcoat: 0.9,
  });
  const discMat = new THREE.MeshStandardMaterial({
    color: rotorTexture ? 0xe2e8f0 : 0x788496,
    map: rotorTexture ?? undefined,
    metalness: 0.86,
    roughness: 0.26,
  });
  const baseCaliperEmissive = caliper.id === 'obsidian' ? 0.22 : 0.78;
  const caliperMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(caliper.hex),
    emissive: new THREE.Color(caliper.emissiveHex),
    emissiveIntensity: baseCaliperEmissive,
    metalness: 0.56,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
  });

  const wheelPositions: Array<[number, number, number]> = [
    [-wheelbaseHalf, tireRadius, trackHalf],
    [-wheelbaseHalf, tireRadius, -trackHalf],
    [wheelbaseHalf, tireRadius, trackHalf],
    [wheelbaseHalf, tireRadius, -trackHalf],
  ];

  const spokeCount = rim.size === 21 ? 10 : rim.size === 20 ? 8 : 5;

  wheelPositions.forEach(([wx, wy, wz]) => {
    const wheelMount = new THREE.Group();
    wheelMount.position.set(wx, wy, wz);
    const outSign = wz > 0 ? 1 : -1;

    // Inner carbon arch liner lip
    const archRingGeo = new THREE.TorusGeometry(tireRadius + 0.044, 0.032, 10, 28, Math.PI);
    const archRing = new THREE.Mesh(archRingGeo, carbonMat);
    archRing.position.z = outSign * (tireWidth * 0.34);
    wheelMount.add(archRing);

    // Visible Cross-Drilled Carbon-Ceramic Brake Rotor + Alloy Bell Hat
    const discGeo = new THREE.CylinderGeometry(rimRadius * 0.86, rimRadius * 0.86, 0.028, 32);
    discGeo.rotateX(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.z = outSign * (tireWidth / 2 - 0.056);
    wheelMount.add(disc);

    const discHatGeo = new THREE.CylinderGeometry(rimRadius * 0.34, rimRadius * 0.34, 0.042, 20);
    discHatGeo.rotateX(Math.PI / 2);
    const discHat = new THREE.Mesh(discHatGeo, carbonMat);
    discHat.position.z = outSign * (tireWidth / 2 - 0.05);
    wheelMount.add(discHat);

    // Glowing Sculpted 6-Piston Ceramic Monobloc Brake Caliper
    const caliperGeo = new THREE.TorusGeometry(
      rimRadius * 0.69,
      0.048,
      12,
      20,
      Math.PI * 0.45,
    );
    const caliperBlock = new THREE.Mesh(caliperGeo, caliperMat);
    caliperBlock.position.set(0, 0, outSign * (tireWidth / 2 - 0.032));
    caliperBlock.rotation.z = wx < 0 ? -0.34 : Math.PI - 1.02;
    wheelMount.add(caliperBlock);

    const spinner = new THREE.Group();

    const tireGeo = new THREE.CylinderGeometry(tireRadius, tireRadius, tireWidth, 36);
    tireGeo.rotateX(Math.PI / 2);
    spinner.add(new THREE.Mesh(tireGeo, tireMat));

    const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, tireWidth - 0.08, 32, 1, true);
    barrelGeo.rotateX(Math.PI / 2);
    spinner.add(new THREE.Mesh(barrelGeo, carbonMat));

    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(rimRadius - 0.012, isTrackMeshWheel ? 0.023 : 0.02, 10, 32),
      alloyMat,
    );
    lip.position.z = outSign * (tireWidth / 2 + 0.004);
    spinner.add(lip);

    if (isTrackMeshWheel) {
      // Track-Mesh 10-Spoke Forged Magnesium Y-Split Lattice + Anodized Center-Lock Nut
      const meshSpokes = 10;
      for (let s = 0; s < meshSpokes; s += 1) {
        const baseAngle = (s * Math.PI * 2) / meshSpokes;
        [-0.14, 0.14].forEach((spread) => {
          const armAngle = baseAngle + spread;
          const armLen = rimRadius * 0.92;
          const arm = new THREE.Mesh(
            new THREE.BoxGeometry(armLen, 0.014, 0.018),
            alloyMat,
          );
          arm.position.set(
            Math.cos(armAngle) * (armLen * 0.5),
            Math.sin(armAngle) * (armLen * 0.5),
            outSign * (tireWidth / 2 - 0.008),
          );
          arm.rotation.z = armAngle;
          spinner.add(arm);
        });
      }

      // Inner structural magnesium ring + deep recessed center-lock titanium hex nut
      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(rimRadius * 0.52, 0.012, 8, 28),
        alloyMat,
      );
      innerRing.position.z = outSign * (tireWidth / 2 - 0.01);
      spinner.add(innerRing);

      const centerLockGeo = new THREE.CylinderGeometry(0.056, 0.064, 0.048, 6);
      centerLockGeo.rotateX(Math.PI / 2);
      const centerLock = new THREE.Mesh(centerLockGeo, centerLockMat);
      centerLock.position.z = outSign * (tireWidth / 2 + 0.006);
      spinner.add(centerLock);
    } else {
      // Aero-Blade 21" Directional Sculpted Turbine Blades + Low-Turbulence Carbon Aero Shroud
      const aeroRing = new THREE.Mesh(
        new THREE.TorusGeometry(rimRadius * 0.78, 0.026, 8, 32),
        wheelAccentMat,
      );
      aeroRing.position.z = outSign * (tireWidth / 2 - 0.005);
      spinner.add(aeroRing);

      for (let s = 0; s < spokeCount; s += 1) {
        const angle = (s * Math.PI * 2) / spokeCount;
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(rimRadius * 0.94, 0.032, 0.016),
          alloyMat,
        );
        blade.position.set(
          Math.cos(angle) * (rimRadius * 0.47),
          Math.sin(angle) * (rimRadius * 0.47),
          outSign * (tireWidth / 2 - 0.002),
        );
        blade.rotation.z = angle + 0.24 * outSign;
        spinner.add(blade);

        const carbonPaddle = new THREE.Mesh(
          new THREE.BoxGeometry(rimRadius * 0.78, 0.044, 0.012),
          wheelAccentMat,
        );
        carbonPaddle.position.set(
          Math.cos(angle + 0.16) * (rimRadius * 0.52),
          Math.sin(angle + 0.16) * (rimRadius * 0.52),
          outSign * (tireWidth / 2 - 0.008),
        );
        carbonPaddle.rotation.z = angle + 0.22 * outSign;
        spinner.add(carbonPaddle);
      }

      const hubGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.036, 18);
      hubGeo.rotateX(Math.PI / 2);
      const hub = new THREE.Mesh(hubGeo, alloyMat);
      hub.position.z = outSign * (tireWidth / 2 + 0.003);
      spinner.add(hub);
    }

    wheelMount.add(spinner);
    wheelSpinners.push(spinner);
    group.add(wheelMount);
  });

  // 11) WIND-TUNNEL ROOFLINE & 3D UNDERBODY VENTURI AIRFLOW STREAMLINES (Cd 0.19) + ANIMATED PHOTONS
  const windTunnelGroup = new THREE.Group();
  windTunnelGroup.visible = false;

  const roofPeakY = model.id === 'crossx' ? 1.66 : model.id === 'urbans' ? 1.46 : 1.41;
  const hoodY = model.id === 'crossx' ? 1.04 : 0.89;
  const streamlineDefs: Array<{
    z: number;
    yLift: number;
    color: number;
    kind: 'roof' | 'flank' | 'venturi';
  }> = [
    // Upper Roofline Laminar Airflow Streamlines
    { z: 0, yLift: 0.04, color: 0x22d3ee, kind: 'roof' },
    { z: -0.34, yLift: 0.01, color: 0x34d399, kind: 'roof' },
    { z: 0.34, yLift: 0.01, color: 0x34d399, kind: 'roof' },
    { z: -0.68, yLift: -0.09, color: 0x38bdf8, kind: 'roof' },
    { z: 0.68, yLift: -0.09, color: 0x38bdf8, kind: 'roof' },
    // Sculpted Flank Boundary Layer Streamlines
    { z: -1.08, yLift: -0.34, color: 0x84cc16, kind: 'flank' },
    { z: 1.08, yLift: -0.34, color: 0x84cc16, kind: 'flank' },
    // 4 Glowing 3D Underbody Venturi Ground-Effect Tunnel Streamlines (compress beneath floorpan & upwash out diffuser)
    { z: -0.52, yLift: 0, color: 0x38bdf8, kind: 'venturi' },
    { z: -0.18, yLift: 0, color: 0xa3e635, kind: 'venturi' },
    { z: 0.18, yLift: 0, color: 0xa3e635, kind: 'venturi' },
    { z: 0.52, yLift: 0, color: 0x38bdf8, kind: 'venturi' },
  ];

  const airflowCurves: THREE.CatmullRomCurve3[] = [];
  streamlineDefs.forEach(({ z, yLift, color, kind }) => {
    let pts: THREE.Vector3[];
    if (kind === 'venturi') {
      const diffuserLift = hasForgedCarbonAero ? 0.68 : 0.52;
      const lateralFlare = z * (hasForgedCarbonAero ? 1.42 : 1.24);
      pts = [
        new THREE.Vector3(-4.05, 0.28, z * 1.15),
        new THREE.Vector3(-2.85, 0.16, z * 1.04),
        new THREE.Vector3(-1.85, 0.095, z * 0.92),
        new THREE.Vector3(-0.4, 0.082, z * 0.86),
        new THREE.Vector3(1.15, 0.095, z * 0.92),
        new THREE.Vector3(2.35, 0.24, z * 1.08),
        new THREE.Vector3(3.15, diffuserLift, lateralFlare),
        new THREE.Vector3(4.15, diffuserLift + 0.32, lateralFlare * 1.12),
      ];
    } else if (kind === 'flank') {
      pts = [
        new THREE.Vector3(-3.95, 0.44, z * 0.94),
        new THREE.Vector3(-2.65, 0.42, z * 1.02),
        new THREE.Vector3(-1.3, 0.56, z * 1.08),
        new THREE.Vector3(0.0, 0.64, z * 1.09),
        new THREE.Vector3(1.5, 0.62, z * 1.05),
        new THREE.Vector3(2.65, 0.58, z * 0.96),
        new THREE.Vector3(3.95, 0.54, z * 0.86),
      ];
    } else {
      pts = [
        new THREE.Vector3(-3.95, 0.54 + yLift, z),
        new THREE.Vector3(-2.65, 0.58 + yLift, z),
        new THREE.Vector3(-1.65, hoodY + 0.08 + yLift, z),
        new THREE.Vector3(-0.72, roofPeakY - 0.06 + yLift, z),
        new THREE.Vector3(0.25, roofPeakY + 0.1 + yLift, z),
        new THREE.Vector3(1.48, roofPeakY - 0.12 + yLift, z),
        new THREE.Vector3(2.42, spoilerBaseY + 0.34 + yLift, z),
        new THREE.Vector3(3.95, spoilerBaseY + 0.48 + yLift, z),
      ];
    }

    const curve = new THREE.CatmullRomCurve3(pts);
    airflowCurves.push(curve);

    const tubeRadius = kind === 'venturi' ? 0.015 : 0.011;
    const tubeGeo = new THREE.TubeGeometry(curve, 64, tubeRadius, 6, false);
    const tubeMat = new THREE.MeshBasicMaterial({
      color,
      transparent: true,
      opacity: kind === 'venturi' ? 0.64 : 0.5,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    airflowRibbonMats.push(tubeMat);
    windTunnelGroup.add(new THREE.Mesh(tubeGeo, tubeMat));
  });

  // Glowing Underbody Venturi Ground-Effect Low-Pressure Suction Sheet
  const venturiGlowGeo = new THREE.PlaneGeometry(bodyHalfLen * 1.88, bodyDepth * 0.88);
  venturiGlowGeo.rotateX(-Math.PI / 2);
  const venturiGlowMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.22,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  airflowRibbonMats.push(venturiGlowMat);
  const venturiGlowSheet = new THREE.Mesh(venturiGlowGeo, venturiGlowMat);
  venturiGlowSheet.position.set(0.08, 0.045, 0);
  windTunnelGroup.add(venturiGlowSheet);

  const particlesPerCurve = 28;
  const totalParticles = airflowCurves.length * particlesPerCurve;
  const particlePositions = new Float32Array(totalParticles * 3);
  const particleColors = new Float32Array(totalParticles * 3);
  const airflowParticleMeta: AirflowParticleMeta[] = [];

  let pIdx = 0;
  airflowCurves.forEach((curve, curveIdx) => {
    const def = streamlineDefs[curveIdx];
    const col = new THREE.Color(def.color);
    const isUnderbodyVenturi = def.kind === 'venturi';
    for (let i = 0; i < particlesPerCurve; i += 1) {
      const t = i / particlesPerCurve;
      const pt = curve.getPointAt(t);
      particlePositions[pIdx * 3] = pt.x;
      particlePositions[pIdx * 3 + 1] = pt.y;
      particlePositions[pIdx * 3 + 2] = pt.z;

      particleColors[pIdx * 3] = col.r;
      particleColors[pIdx * 3 + 1] = col.g;
      particleColors[pIdx * 3 + 2] = col.b;

      airflowParticleMeta.push({
        curveIdx,
        t,
        speedJitter: (isUnderbodyVenturi ? 1.38 : 0.94) + ((i * 17) % 10) * 0.018,
        isUnderbodyVenturi,
      });
      pIdx += 1;
    }
  });

  const airflowParticlesGeo = new THREE.BufferGeometry();
  airflowParticlesGeo.setAttribute('position', new THREE.BufferAttribute(particlePositions, 3));
  airflowParticlesGeo.setAttribute('color', new THREE.BufferAttribute(particleColors, 3));
  const airflowParticlesMat = new THREE.PointsMaterial({
    size: 0.095,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  windTunnelGroup.add(new THREE.Points(airflowParticlesGeo, airflowParticlesMat));
  group.add(windTunnelGroup);

  // Studio contact shadow plane
  const shadowGeo = new THREE.PlaneGeometry(bodyHalfLen * 2.28, bodyDepth + 0.98);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.56,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.012;
  group.add(shadowPlane);

  return {
    group,
    refs: {
      paintMat,
      glassMat,
      frontDrlMat,
      matrixLensMat,
      rearOledMat,
      rearBladeMat,
      rainLightMat,
      caliperMat,
      baseCaliperEmissive,
      headlightBeamGroup,
      spoilerGroup,
      spoilerBaseY,
      spoilerStruts,
      canopyGroup,
      underbodyMesh,
      xrayChassisGroup,
      xrayWireGroup,
      torqueLineMats,
      batteryCellMats,
      wheelSpinners,
      tireRadius,
      leftDoorPivot,
      rightDoorPivot,
      doorStruts,
      windTunnelGroup,
      airflowCurves,
      airflowParticlesGeo,
      airflowParticleMeta,
      airflowRibbonMats,
    },
  };
}

export function VeloxStage3D({
  spec,
  theme,
  lang,
  cameraPreset,
  autoRotate,
  xrayMode,
  headlightsOn,
  spoilerDeployed,
  openDoors,
  windTunnelOn,
  rollingSpeedKmh,
  driveMode,
  downforceKg,
  powerDrawKw,
  lightingEnv,
}: VeloxStage3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const carContainerRef = useRef<THREE.Group | null>(null);
  const dynamicRefs = useRef<DynamicCarRefs | null>(null);
  const lightingRefs = useRef<LightingRefs | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const oledControllerRef = useRef<CockpitOledController | null>(null);
  const rotorTextureRef = useRef<THREE.CanvasTexture | null>(null);
  const forgedCarbonTextureRef = useRef<THREE.CanvasTexture | null>(null);

  const autoRotateRef = useRef(autoRotate);
  const xrayModeRef = useRef(xrayMode);
  const headlightsRef = useRef(headlightsOn);
  const spoilerRef = useRef(spoilerDeployed);
  const openDoorsRef = useRef(openDoors);
  const windTunnelRef = useRef(windTunnelOn);
  const rollingSpeedRef = useRef(rollingSpeedKmh);
  const driveModeRef = useRef(driveMode);
  const cameraPresetRef = useRef(cameraPreset);
  const isVisibleRef = useRef(true);

  const orbitRef = useRef<OrbitState>({
    targetYaw: CAMERA_PRESETS.hero.yaw,
    targetPitch: CAMERA_PRESETS.hero.pitch,
    targetRadius: CAMERA_PRESETS.hero.radius,
    targetLookX: CAMERA_PRESETS.hero.lookAt[0],
    targetLookY: CAMERA_PRESETS.hero.lookAt[1],
    targetLookZ: CAMERA_PRESETS.hero.lookAt[2],
    currentYaw: CAMERA_PRESETS.hero.yaw,
    currentPitch: CAMERA_PRESETS.hero.pitch,
    currentRadius: CAMERA_PRESETS.hero.radius,
    currentLookX: CAMERA_PRESETS.hero.lookAt[0],
    currentLookY: CAMERA_PRESETS.hero.lookAt[1],
    currentLookZ: CAMERA_PRESETS.hero.lookAt[2],
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    xrayModeRef.current = xrayMode;
  }, [xrayMode]);

  useEffect(() => {
    headlightsRef.current = headlightsOn;
  }, [headlightsOn]);

  useEffect(() => {
    spoilerRef.current = spoilerDeployed;
  }, [spoilerDeployed]);

  useEffect(() => {
    openDoorsRef.current = openDoors;
  }, [openDoors]);

  useEffect(() => {
    windTunnelRef.current = windTunnelOn;
  }, [windTunnelOn]);

  useEffect(() => {
    rollingSpeedRef.current = rollingSpeedKmh;
  }, [rollingSpeedKmh]);

  useEffect(() => {
    driveModeRef.current = driveMode;
  }, [driveMode]);

  // Smooth damped cinematic camera transition across all angles
  useEffect(() => {
    cameraPresetRef.current = cameraPreset;
    const preset = CAMERA_PRESETS[cameraPreset] ?? CAMERA_PRESETS.hero;
    orbitRef.current.targetYaw = preset.yaw;
    orbitRef.current.targetPitch = preset.pitch;
    orbitRef.current.targetRadius = preset.radius;
    orbitRef.current.targetLookX = preset.lookAt[0];
    orbitRef.current.targetLookY = preset.lookAt[1];
    orbitRef.current.targetLookZ = preset.lookAt[2];
  }, [cameraPreset]);

  // Update Live Cockpit Widescreen OLED CanvasTexture whenever telemetry updates
  useEffect(() => {
    const ctrl = oledControllerRef.current;
    if (!ctrl) return;
    const isAwd = spec.model.id !== 'urbans';
    const frontTorquePct = !isAwd
      ? 0
      : driveMode === 'track'
        ? 44
        : driveMode === 'sport'
          ? 40
          : 30;
    const rearTorquePct = 100 - frontTorquePct;
    const simulatedSoc = Math.max(64, Math.round(92 - (rollingSpeedKmh / 260) * 8));
    ctrl.update({
      speedKmh: rollingSpeedKmh,
      batterySocPct: simulatedSoc,
      frontTorquePct,
      rearTorquePct,
      driveMode,
      downforceKg,
      powerKw: powerDrawKw,
      modelCode: spec.model.code,
    });
  }, [rollingSpeedKmh, driveMode, downforceKg, powerDrawKw, spec.model.code, spec.model.id]);

  // Initialize Three.js WebGL2 Studio Renderer once
  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: 'high-performance',
      });
    } catch {
      setWebglFailed(true);
      return;
    }
    rendererRef.current = renderer;

    const oledCtrl = createCockpitOledController();
    oledControllerRef.current = oledCtrl;

    const rotorTex = createBrakeRotorTexture();
    rotorTextureRef.current = rotorTex;

    const forgedCarbonTex = createForgedCarbonTexture();
    forgedCarbonTextureRef.current = forgedCarbonTex;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.26;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'grab';
    renderer.domElement.dataset.testid = 'velox-webgl-canvas';
    container.appendChild(renderer.domElement);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      setWebglFailed(true);
    };
    renderer.domElement.addEventListener('webglcontextlost', onContextLost);

    const scene = new THREE.Scene();

    // Hyper-Realistic Procedural Studio Softbox HDRI Environment Map via PMREMGenerator
    const envTexture = createShowroomStudioEnvironment(renderer);
    scene.environment = envTexture;

    const camera = new THREE.PerspectiveCamera(
      34,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80,
    );

    // Studio key, rim & overhead softbox lighting
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x0f172a, 0.92);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
    keyLight.position.set(-5.5, 8.6, 5.5);
    scene.add(keyLight);

    const rimCobalt = new THREE.DirectionalLight(0x3b82f6, 1.6);
    rimCobalt.position.set(6, 4.5, -5);
    scene.add(rimCobalt);

    const accentLime = new THREE.DirectionalLight(0x84cc16, 0.5);
    accentLime.position.set(0, 3.2, 7);
    scene.add(accentLime);

    scene.fog = new THREE.FogExp2(0x090c14, 0.055);
    const floorGeo = new THREE.CircleGeometry(8.8, 72);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshPhysicalMaterial({
      color: 0x070a10,
      roughness: 0.34,
      metalness: 0.52,
      clearcoat: 0.35,
      clearcoatRoughness: 0.26,
      envMapIntensity: 0.42,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = 0;
    scene.add(floorMesh);

    const innerRingGeo = new THREE.RingGeometry(2.58, 2.615, 72);
    innerRingGeo.rotateX(-Math.PI / 2);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const innerRingMesh = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRingMesh.position.y = 0.005;
    scene.add(innerRingMesh);

    const ringGeo = new THREE.RingGeometry(3.25, 3.31, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.006;
    scene.add(ringMesh);

    const outerRingGeo = new THREE.RingGeometry(4.18, 4.21, 72);
    outerRingGeo.rotateX(-Math.PI / 2);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    });
    const outerRingMesh = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRingMesh.position.y = 0.005;
    scene.add(outerRingMesh);

    const grid = new THREE.GridHelper(13, 26, 0x2563eb, 0x1e293b);
    grid.position.y = 0.004;
    if (Array.isArray(grid.material)) {
      grid.material.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.2;
      });
    } else {
      grid.material.transparent = true;
      grid.material.opacity = 0.2;
    }
    scene.add(grid);

    const tunnelGroup = new THREE.Group();
    tunnelGroup.visible = false;
    const archGlowMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.44,
    });
    const archRailMat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.65,
    });

    [-5.4, -3.2, -1.0, 1.2, 3.4, 5.6].forEach((xPos) => {
      const tunnelArchGeo = new THREE.TorusGeometry(4.45, 0.02, 10, 48, Math.PI);
      tunnelArchGeo.rotateY(Math.PI / 2);
      const tunnelArch = new THREE.Mesh(tunnelArchGeo, archGlowMat);
      tunnelArch.position.set(xPos, 0.02, 0);
      tunnelGroup.add(tunnelArch);
    });

    [-2.75, 2.75].forEach((zLane) => {
      const strip = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.014, 0.055), archRailMat);
      strip.position.set(0, 0.01, zLane);
      tunnelGroup.add(strip);
    });
    scene.add(tunnelGroup);

    lightingRefs.current = {
      scene,
      hemi,
      keyLight,
      rimCobalt,
      accentLime,
      floorMat,
      ringMat,
      outerRingMat,
      innerRingMat,
      grid,
      tunnelGroup,
    };

    const carContainer = new THREE.Group();
    carContainerRef.current = carContainer;
    scene.add(carContainer);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      camera.fov = aspect < 1.1 ? 49 : aspect < 1.38 ? 44 : 34;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    handleResize();

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 },
    );
    intersectionObserver.observe(container);

    const dom = renderer.domElement;
    const onPointerDown = (e: PointerEvent) => {
      orbitRef.current.dragging = true;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      dom.style.cursor = 'grabbing';
      dom.setPointerCapture(e.pointerId);
    };
    const onPointerMove = (e: PointerEvent) => {
      if (!orbitRef.current.dragging) return;
      const dx = e.clientX - orbitRef.current.lastX;
      const dy = e.clientY - orbitRef.current.lastY;
      orbitRef.current.lastX = e.clientX;
      orbitRef.current.lastY = e.clientY;
      orbitRef.current.targetYaw -= dx * 0.0075;
      orbitRef.current.targetPitch = Math.max(
        0.09,
        Math.min(1.24, orbitRef.current.targetPitch + dy * 0.0055),
      );
    };
    const onPointerUp = (e: PointerEvent) => {
      orbitRef.current.dragging = false;
      dom.style.cursor = 'grab';
      if (dom.hasPointerCapture(e.pointerId)) {
        dom.releasePointerCapture(e.pointerId);
      }
    };

    dom.addEventListener('pointerdown', onPointerDown);
    dom.addEventListener('pointermove', onPointerMove);
    dom.addEventListener('pointerup', onPointerUp);
    dom.addEventListener('pointercancel', onPointerUp);

    let rafId = 0;
    let elapsed = 0;
    let lastTimestamp = performance.now();
    const tempPt = new THREE.Vector3();

    const animate = (nowMs: number) => {
      rafId = window.requestAnimationFrame(animate);
      const dtSec = Math.min(0.05, Math.max(0.001, (nowMs - lastTimestamp) / 1000));
      lastTimestamp = nowMs;
      if (!isVisibleRef.current) return;
      elapsed += dtSec * 1.5;

      const o = orbitRef.current;
      if (autoRotateRef.current && !o.dragging && cameraPresetRef.current !== 'cockpit') {
        o.targetYaw += 0.145 * dtSec;
      }

      // Frame-rate independent smooth exponential camera damping
      const camLambda = cameraPresetRef.current === 'cockpit' ? 11.5 : 7.5;
      const camAlpha = 1 - Math.exp(-camLambda * dtSec);
      o.currentYaw += (o.targetYaw - o.currentYaw) * camAlpha;
      o.currentPitch += (o.targetPitch - o.currentPitch) * camAlpha;
      o.currentRadius += (o.targetRadius - o.currentRadius) * camAlpha;
      o.currentLookX += (o.targetLookX - o.currentLookX) * camAlpha;
      o.currentLookY += (o.targetLookY - o.currentLookY) * camAlpha;
      o.currentLookZ += (o.targetLookZ - o.currentLookZ) * camAlpha;

      const horizontalR = o.currentRadius * Math.cos(o.currentPitch);
      camera.position.set(
        o.currentLookX + Math.sin(o.currentYaw) * horizontalR,
        o.currentLookY + Math.sin(o.currentPitch) * o.currentRadius,
        o.currentLookZ + Math.cos(o.currentYaw) * horizontalR,
      );
      camera.lookAt(o.currentLookX, o.currentLookY, o.currentLookZ);

      const dyn = dynamicRefs.current;
      if (dyn) {
        const mechAlpha = 1 - Math.exp(-8.0 * dtSec);
        const speedKmh = rollingSpeedRef.current;
        const wtOn = windTunnelRef.current;
        const effectiveAeroSpeed = wtOn ? Math.max(135, speedKmh) : speedKmh;

        // 1) Dynamic Driving Speed Wheel Spin
        if (speedKmh > 0) {
          const speedMs = speedKmh / 3.6;
          const omegaStep = (speedMs / dyn.tireRadius) * dtSec;
          dyn.wheelSpinners.forEach((w) => {
            w.rotation.z += omegaStep;
          });
        } else if (autoRotateRef.current) {
          dyn.wheelSpinners.forEach((w) => {
            w.rotation.z += 0.72 * dtSec;
          });
        }

        // 2) Velocity-Responsive Active Rear Aero Wing (rises & pitches dynamically with Rolling Road / Wind Tunnel speed)
        const wingAuto = effectiveAeroSpeed > 120;
        const wingDeployed = spoilerRef.current || wingAuto;
        const velocityRatio = Math.max(0, Math.min(1, (effectiveAeroSpeed - 80) / 180));
        const targetSpoilerY = wingDeployed
          ? dyn.spoilerBaseY + 0.16 + velocityRatio * 0.12
          : dyn.spoilerBaseY + velocityRatio * 0.04;
        const targetSpoilerRotZ = wingDeployed
          ? 0.24 + velocityRatio * 0.22
          : 0.04 + velocityRatio * 0.06;

        dyn.spoilerGroup.position.y += (targetSpoilerY - dyn.spoilerGroup.position.y) * mechAlpha;
        dyn.spoilerGroup.rotation.z += (targetSpoilerRotZ - dyn.spoilerGroup.rotation.z) * mechAlpha;
        const strutScaleY = wingDeployed ? 1.55 + velocityRatio * 0.35 : 0.65;
        dyn.spoilerStruts.forEach((s) => {
          s.scale.y += (strutScaleY - s.scale.y) * mechAlpha;
        });

        // 3) Glowing Ceramic Brake Caliper Thermal Intensity at Track Velocity
        const trackThermalBoost =
          (driveModeRef.current === 'track' ? 0.24 : 0.06) + (speedKmh / 260) * 0.42;
        const targetCaliperEmissive = dyn.baseCaliperEmissive + trackThermalBoost;
        dyn.caliperMat.emissiveIntensity +=
          (targetCaliperEmissive - dyn.caliperMat.emissiveIntensity) * mechAlpha;

        // 4) Articulated Gullwing Doors Animation
        const doorsOpen = openDoorsRef.current;
        const targetLeftDoorRotX = doorsOpen ? 1.88 : 0.0;
        const targetRightDoorRotX = doorsOpen ? -1.88 : 0.0;
        dyn.leftDoorPivot.rotation.x += (targetLeftDoorRotX - dyn.leftDoorPivot.rotation.x) * mechAlpha;
        dyn.rightDoorPivot.rotation.x += (targetRightDoorRotX - dyn.rightDoorPivot.rotation.x) * mechAlpha;
        const showStruts = Math.abs(dyn.leftDoorPivot.rotation.x) > 0.15;
        dyn.doorStruts.forEach((strut) => {
          strut.visible = showStruts;
        });

        // 5) Exploded X-Ray 800V Chassis OR Unobstructed Cockpit POV
        const isXray = xrayModeRef.current;
        const isCockpitPov = cameraPresetRef.current === 'cockpit';
        const targetCanopyY = isXray ? 0.34 : 0.0;
        dyn.canopyGroup.position.y += (targetCanopyY - dyn.canopyGroup.position.y) * mechAlpha;
        dyn.canopyGroup.visible = !isCockpitPov;

        const targetBodyOpacity = isXray ? 0.13 : 1.0;
        dyn.paintMat.opacity += (targetBodyOpacity - dyn.paintMat.opacity) * mechAlpha;
        dyn.paintMat.depthWrite = !isXray && dyn.paintMat.opacity > 0.95;

        const targetGlassOpacity = isXray ? 0.22 : isCockpitPov ? 0.12 : 0.84;
        dyn.glassMat.opacity += (targetGlassOpacity - dyn.glassMat.opacity) * mechAlpha;

        dyn.underbodyMesh.visible = !isXray;
        dyn.xrayChassisGroup.visible = isXray;
        dyn.xrayWireGroup.visible = isXray;

        if (isXray) {
          const pulse = 2.4 + Math.sin(elapsed * 3.2) * 0.95;
          dyn.torqueLineMats.forEach((m) => {
            m.emissiveIntensity = pulse;
          });
          dyn.batteryCellMats.forEach((m, idx) => {
            m.emissiveIntensity = 2.0 + Math.sin(elapsed * 2.4 + idx * 0.45) * 0.55;
          });
        }

        // 6) Matrix LED DRL & Full-Width Red OLED Tailbar Optics
        const lightsOn = headlightsRef.current;
        dyn.headlightBeamGroup.visible = lightsOn && !isXray;
        const drlPulse = lightsOn ? 3.7 + Math.sin(elapsed * 2.2) * 0.25 : 0.25;
        dyn.frontDrlMat.emissiveIntensity += (drlPulse - dyn.frontDrlMat.emissiveIntensity) * mechAlpha;
        dyn.matrixLensMat.emissiveIntensity +=
          ((lightsOn ? 4.3 : 0.3) - dyn.matrixLensMat.emissiveIntensity) * mechAlpha;
        dyn.rearOledMat.emissiveIntensity +=
          ((lightsOn ? 3.4 : 0.45) - dyn.rearOledMat.emissiveIntensity) * mechAlpha;
        dyn.rearBladeMat.emissiveIntensity +=
          ((lightsOn ? 3.8 : 0.5) - dyn.rearBladeMat.emissiveIntensity) * mechAlpha;
        dyn.rainLightMat.emissiveIntensity =
          driveModeRef.current === 'track'
            ? 2.2 + Math.abs(Math.sin(elapsed * 5.0)) * 2.4
            : lightsOn
              ? 1.8
              : 0.4;

        // 7) Interactive 3D Wind-Tunnel Aerodynamic Streamlines
        dyn.windTunnelGroup.visible = wtOn;
        if (wtOn) {
          const flowStep = (effectiveAeroSpeed / 120) * 0.54 * dtSec;
          const posAttr = dyn.airflowParticlesGeo.getAttribute('position') as THREE.BufferAttribute;

          for (let i = 0; i < dyn.airflowParticleMeta.length; i += 1) {
            const meta = dyn.airflowParticleMeta[i];
            const venturiBoost =
              meta.isUnderbodyVenturi && meta.t > 0.25 && meta.t < 0.72 ? 1.32 : 1.0;
            meta.t = (meta.t + flowStep * meta.speedJitter * venturiBoost) % 1.0;
            dyn.airflowCurves[meta.curveIdx].getPointAt(meta.t, tempPt);
            const wakeLift =
              !meta.isUnderbodyVenturi && wingDeployed && meta.t > 0.72
                ? (meta.t - 0.72) * 0.36
                : 0;
            posAttr.setXYZ(i, tempPt.x, tempPt.y + wakeLift, tempPt.z);
          }
          posAttr.needsUpdate = true;

          const ribbonOpacity = Math.min(0.74, 0.36 + (effectiveAeroSpeed / 260) * 0.34);
          dyn.airflowRibbonMats.forEach((m, idx) => {
            m.opacity = ribbonOpacity * (0.85 + Math.sin(elapsed * 4 + idx) * 0.15);
          });
        }
      }

      renderer.render(scene, camera);
    };
    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      dom.removeEventListener('webglcontextlost', onContextLost);
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      disposeObjectTree(scene);
      oledCtrl.dispose();
      rotorTex?.dispose();
      forgedCarbonTex?.dispose();
      envTexture.dispose();
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  // Rebuild 3D hypercar cleanly whenever build specification changes
  useEffect(() => {
    const carContainer = carContainerRef.current;
    const oledCtrl = oledControllerRef.current;
    if (!carContainer || !oledCtrl) return;

    while (carContainer.children.length > 0) {
      const child = carContainer.children[0];
      carContainer.remove(child);
      disposeObjectTree(child);
    }

    const { group, refs } = buildVeloxHypercarGroup(
      spec,
      oledCtrl.texture,
      rotorTextureRef.current,
      forgedCarbonTextureRef.current,
    );
    refs.xrayChassisGroup.visible = xrayModeRef.current;
    refs.xrayWireGroup.visible = xrayModeRef.current;
    refs.underbodyMesh.visible = !xrayModeRef.current;
    if (xrayModeRef.current) {
      refs.paintMat.opacity = 0.13;
      refs.paintMat.depthWrite = false;
      refs.glassMat.opacity = 0.22;
      refs.canopyGroup.position.y = 0.34;
    }
    refs.headlightBeamGroup.visible = headlightsRef.current && !xrayModeRef.current;
    if (spoilerRef.current || rollingSpeedRef.current > 120) {
      refs.spoilerGroup.position.y = refs.spoilerBaseY + 0.17;
      refs.spoilerGroup.rotation.z = 0.26;
    }
    if (openDoorsRef.current) {
      refs.leftDoorPivot.rotation.x = 1.88;
      refs.rightDoorPivot.rotation.x = -1.88;
    }
    refs.windTunnelGroup.visible = windTunnelRef.current;

    carContainer.add(group);
    dynamicRefs.current = refs;
  }, [spec]);

  // Apply 3 Studio Lighting Environments
  useEffect(() => {
    const L = lightingRefs.current;
    const renderer = rendererRef.current;
    if (!L || !renderer) return;

    if (lightingEnv === 'tunnel') {
      L.scene.fog = new THREE.FogExp2(0x040814, 0.048);
      L.tunnelGroup.visible = true;
      L.hemi.color.set(0x38bdf8);
      L.hemi.groundColor.set(0x020617);
      L.hemi.intensity = 0.72;
      L.keyLight.color.set(0xbae6fd);
      L.keyLight.intensity = 2.05;
      L.rimCobalt.color.set(0x22d3ee);
      L.rimCobalt.intensity = 2.75;
      L.accentLime.color.set(0x84cc16);
      L.accentLime.intensity = 0.92;
      L.floorMat.color.set(0x04070f);
      L.floorMat.roughness = 0.2;
      L.floorMat.metalness = 0.72;
      L.floorMat.envMapIntensity = 0.45;
      L.ringMat.color.set(0x22d3ee);
      L.ringMat.opacity = 0.85;
      L.outerRingMat.color.set(0x3b82f6);
      L.outerRingMat.opacity = 0.48;
      L.innerRingMat.opacity = 0.35;
      renderer.toneMappingExposure = 1.32;
    } else if (lightingEnv === 'alpine') {
      L.scene.fog = new THREE.FogExp2(0xd8e0ec, 0.036);
      L.tunnelGroup.visible = false;
      L.hemi.color.set(0xffffff);
      L.hemi.groundColor.set(0xcbd5e1);
      L.hemi.intensity = 1.45;
      L.keyLight.color.set(0xfffbeb);
      L.keyLight.intensity = 3.1;
      L.rimCobalt.color.set(0x93c5fd);
      L.rimCobalt.intensity = 1.1;
      L.accentLime.color.set(0xe2e8f0);
      L.accentLime.intensity = 0.5;
      L.floorMat.color.set(0xdbe3ee);
      L.floorMat.roughness = 0.42;
      L.floorMat.metalness = 0.18;
      L.floorMat.envMapIntensity = 0.35;
      L.ringMat.color.set(0x1d4ed8);
      L.ringMat.opacity = 0.45;
      L.outerRingMat.color.set(0x0284c7);
      L.outerRingMat.opacity = 0.24;
      L.innerRingMat.opacity = 0.18;
      renderer.toneMappingExposure = 1.16;
    } else {
      L.scene.fog = new THREE.FogExp2(theme === 'light' ? 0xdbe2ec : 0x090c14, 0.055);
      L.tunnelGroup.visible = false;
      L.hemi.color.set(0xf8fafc);
      L.hemi.groundColor.set(theme === 'light' ? 0x94a3b8 : 0x0f172a);
      L.hemi.intensity = theme === 'light' ? 1.15 : 0.92;
      L.keyLight.color.set(0xffffff);
      L.keyLight.intensity = 2.5;
      L.rimCobalt.color.set(0x3b82f6);
      L.rimCobalt.intensity = 1.6;
      L.accentLime.color.set(0x84cc16);
      L.accentLime.intensity = 0.5;
      L.floorMat.color.set(theme === 'light' ? 0xdbe2ec : 0x070a10);
      L.floorMat.roughness = 0.34;
      L.floorMat.metalness = 0.52;
      L.floorMat.envMapIntensity = 0.42;
      L.ringMat.color.set(theme === 'light' ? 0x1d4ed8 : 0x3b82f6);
      L.ringMat.opacity = 0.65;
      L.outerRingMat.color.set(theme === 'light' ? 0x0284c7 : 0x22d3ee);
      L.outerRingMat.opacity = 0.32;
      L.innerRingMat.opacity = 0.22;
      renderer.toneMappingExposure = 1.26;
    }
  }, [lightingEnv, theme]);

  if (webglFailed) {
    return <EvStudioBlueprint spec={spec} mode="side" theme={theme} lang={lang} />;
  }

  return (
    <div
      ref={containerRef}
      data-testid="velox-stage-3d"
      className="relative h-full w-full touch-pan-y select-none"
      aria-label={`${spec.model.name} Interactive 3D Hypercar Studio Stage`}
    />
  );
}

export default VeloxStage3D;
