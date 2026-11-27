import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import {
  createCockpitOledController,
  type CockpitOledController,
} from '../scene/cockpitOledTexture';
import {
  createAerodynamicMirrorGroup,
  createCantrailArchGeometry,
  createCurvedLightTube,
  createCurvedSplitterGeometry,
  createLoftedCanopyGeometry,
  createLoftedMonocoqueGeometry,
  createRadialTurntableFloorTexture,
  createSoftContactShadowTexture,
  getHypercarSculptMetrics,
  sampleBodyPlanProfile,
  sampleFlushHeaderOpticalPose,
} from '../scene/hypercarSculpt';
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
  onCaptureReady?: (captureFn: (() => HTMLCanvasElement | null) | null) => void;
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

// Front nose points along -X; smooth museum showroom camera presets
const CAMERA_PRESETS: Record<CameraPreset, CameraPresetTarget> = {
  hero: { yaw: -0.78, pitch: 0.21, radius: 5.55, lookAt: [0, 0.58, 0] },
  front: { yaw: -1.44, pitch: 0.13, radius: 4.25, lookAt: [-1.42, 0.52, 0] },
  rear: { yaw: 2.28, pitch: 0.19, radius: 4.55, lookAt: [1.18, 0.62, 0] },
  gullwing: { yaw: -0.56, pitch: 0.32, radius: 5.25, lookAt: [0.05, 0.88, 0] },
  cockpit: { yaw: 1.57, pitch: 0.08, radius: 0.68, lookAt: [-0.38, 0.91, 0.0] },
  xray: { yaw: -0.92, pitch: 0.42, radius: 5.9, lookAt: [0, 0.62, 0] },
  wheel: { yaw: -0.22, pitch: 0.11, radius: 2.18, lookAt: [-1.46, 0.39, 0.84] },
  roof: { yaw: -0.38, pitch: 1.14, radius: 6.1, lookAt: [0, 0.64, 0] },
  track: { yaw: 2.58, pitch: 0.12, radius: 4.7, lookAt: [0.32, 0.52, 0] },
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
  doorShellMeshes: THREE.Mesh[];
  windTunnelGroup: THREE.Group;
  airflowCurves: THREE.CatmullRomCurve3[];
  airflowParticlesGeo: THREE.BufferGeometry;
  airflowParticleMeta: AirflowParticleMeta[];
  airflowRibbonMats: THREE.MeshBasicMaterial[];
}

interface LightingRefs {
  scene: THREE.Scene;
  envDark: THREE.Texture;
  envPavilion: THREE.Texture;
  hemi: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  rimCobalt: THREE.DirectionalLight;
  accentLime: THREE.DirectionalLight;
  floorMat: THREE.MeshPhysicalMaterial;
  floorTexDark: THREE.CanvasTexture | null;
  floorTexLight: THREE.CanvasTexture | null;
  ringMat: THREE.MeshBasicMaterial;
  outerRingMat: THREE.MeshBasicMaterial;
  innerRingMat: THREE.MeshBasicMaterial;
  ceilingSoftboxMats: THREE.MeshBasicMaterial[];
  tunnelGroup: THREE.Group;
  pavilionGroup: THREE.Group;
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

  const grad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 122);
  grad.addColorStop(0, '#1e293b');
  grad.addColorStop(0.36, '#334155');
  grad.addColorStop(0.4, '#64748b');
  grad.addColorStop(0.75, '#94a3b8');
  grad.addColorStop(0.95, '#64748b');
  grad.addColorStop(1, '#334155');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.28)';
  ctx.lineWidth = 1.2;
  for (let r = 56; r <= 116; r += 8) {
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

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
  contactShadowTexture: THREE.CanvasTexture | null,
): { group: THREE.Group; refs: DynamicCarRefs } {
  const group = new THREE.Group();
  const wheelSpinners: THREE.Object3D[] = [];
  const torqueLineMats: THREE.MeshStandardMaterial[] = [];
  const batteryCellMats: THREE.MeshStandardMaterial[] = [];
  const doorStruts: THREE.Mesh[] = [];
  const doorShellMeshes: THREE.Mesh[] = [];
  const airflowRibbonMats: THREE.MeshBasicMaterial[] = [];

  const { model, paint, rim, aeroPackage, wheelStyle, caliper, interior, autonomousFsd } = spec;
  const hasForgedCarbonAero = aeroPackage.id === 'forged-carbon';
  const isTrackMeshWheel = wheelStyle.id === 'track-mesh';
  const m = getHypercarSculptMetrics(model.id);

  // Museum-Grade Liquid Clearcoat Metallic Car Paint
  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paint.hex),
    metalness: Math.max(0.84, paint.metalness),
    roughness: Math.min(0.15, paint.roughness),
    clearcoat: 1.0,
    clearcoatRoughness: 0.035,
    envMapIntensity: 1.9,
    ior: 1.54,
    reflectivity: 1.0,
    transparent: true,
    opacity: 1.0,
    depthWrite: true,
  });

  const carbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x0d121c,
    metalness: 0.56,
    roughness: 0.24,
    clearcoat: 0.74,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.38,
  });

  const wheelWellMat = new THREE.MeshStandardMaterial({
    color: 0x05070b,
    roughness: 0.92,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const aeroKitMat = hasForgedCarbonAero
    ? new THREE.MeshPhysicalMaterial({
        color: 0x262e3d,
        map: forgedCarbonTexture ?? undefined,
        metalness: 0.64,
        roughness: 0.32,
        clearcoat: 0.45,
        clearcoatRoughness: 0.24,
        envMapIntensity: 1.52,
      })
    : carbonMat;

  const opticalHousingMat = new THREE.MeshPhysicalMaterial({
    color: 0x04070e,
    metalness: 0.35,
    roughness: 0.06,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    envMapIntensity: 1.75,
  });

  const trimChromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.96,
    roughness: 0.1,
    envMapIntensity: 1.65,
  });

  // Wraparound Teardrop Smoked-Glass Canopy Material (liquid obsidian clearcoat with subtle interior silhouette)
  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x04070e,
    metalness: 0.24,
    roughness: 0.035,
    clearcoat: 1.0,
    clearcoatRoughness: 0.018,
    envMapIntensity: 2.25,
    reflectivity: 1.0,
    transparent: true,
    opacity: 0.87,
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

  const frontDrlMat = new THREE.MeshStandardMaterial({
    color: 0xf8fafc,
    emissive: new THREE.Color(0xdbeafe),
    emissiveIntensity: 3.9,
    roughness: 0.06,
    metalness: 0.12,
  });

  const matrixLensMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    emissive: new THREE.Color(0x60a5fa),
    emissiveIntensity: 4.3,
    roughness: 0.04,
    metalness: 0.25,
  });

  const rearOledMat = new THREE.MeshStandardMaterial({
    color: 0xff2b38,
    emissive: new THREE.Color(0xff1e2e),
    emissiveIntensity: 4.8,
    roughness: 0.06,
  });

  const rearBladeMat = new THREE.MeshStandardMaterial({
    color: 0xff6b75,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 4.4,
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
    emissiveIntensity: 2.1,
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
    emissiveIntensity: 1.32,
    roughness: 0.12,
    metalness: 0.1,
  });

  const bodyHalfLen = m.halfLen;
  const wheelbaseHalf = m.wheelbaseHalf;
  const tireRadius = m.tireRadius;
  const tireWidth = m.tireWidth;
  const cockpitY = m.cockpitY;
  const bodyDepth = m.waistHalfWidth * 1.82;

  // 1) CONTINUOUS LOFTED AERODYNAMIC HYPERCAR MONOCOQUE BODY (Pininfarina / Rimac Nevera / Taycan Sculpt)
  const monocoqueGeo = createLoftedMonocoqueGeometry(model.id);
  const bodyMesh = new THREE.Mesh(monocoqueGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.renderOrder = 3;
  group.add(bodyMesh);

  // Recessed side Venturi air-curtain intake blades sculpted cleanly into the rear haunch cove
  [-1, 1].forEach((side) => {
    const scoopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.92, m.floorY + 0.26, side * (m.waistHalfWidth - 0.095)),
      new THREE.Vector3(-0.15, m.floorY + 0.24, side * (m.waistHalfWidth - 0.115)),
      new THREE.Vector3(0.68, m.floorY + 0.34, side * (m.waistHalfWidth - 0.06)),
      new THREE.Vector3(0.95, m.floorY + 0.44, side * (m.rearHaunchHalfWidth - 0.085)),
    ]);
    const scoopAccent = new THREE.Mesh(
      new THREE.TubeGeometry(scoopCurve, 28, 0.018, 8, false),
      carbonMat,
    );
    group.add(scoopAccent);

    // Dark recessed aero intake mouth ahead of rear widebody haunch
    const intakeMouth = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.24, 0.06),
      opticalHousingMat,
    );
    intakeMouth.position.set(0.92, m.floorY + 0.36, side * (m.rearHaunchHalfWidth - 0.1));
    intakeMouth.rotation.y = side * 0.28;
    group.add(intakeMouth);

    // Flush illuminated aerodynamic door-handle recess slot (seamlessly integrated into flank)
    const handleRecess = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.028, 0.016),
      opticalHousingMat,
    );
    const doorProf = sampleBodyPlanProfile(0.28, m);
    handleRecess.position.set(0.28, doorProf.yShoulder - 0.13, side * (doorProf.shoulderZ - 0.025));
    group.add(handleRecess);

    const handleHairline = new THREE.Mesh(
      new THREE.BoxGeometry(0.14, 0.006, 0.019),
      cyanAmbientMat,
    );
    handleHairline.position.set(
      0.28,
      doorProf.yShoulder - 0.13,
      side * (doorProf.shoulderZ - 0.021),
    );
    group.add(handleHairline);
  });

  // X-Ray Crisp Cyan Wireframe Contour Shell
  const xrayWireGroup = new THREE.Group();
  xrayWireGroup.visible = false;
  const wireMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.65,
  });
  const bodyEdges = new THREE.EdgesGeometry(monocoqueGeo, 14);
  const edgeLines = new THREE.LineSegments(bodyEdges, wireMat);
  edgeLines.renderOrder = 4;
  xrayWireGroup.add(edgeLines);
  group.add(xrayWireGroup);

  // 2) DETAILED 3D COCKPIT INTERIOR (100% recessed cleanly inside the teardrop smoked-glass canopy)
  const cockpitGroup = new THREE.Group();

  const cabinFloor = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 0.04, m.canopyBaseHalfW * 1.24),
    carbonMat,
  );
  cabinFloor.position.set(0.18, cockpitY - 0.18, 0);
  cockpitGroup.add(cabinFloor);

  const centerConsole = new THREE.Mesh(
    new THREE.BoxGeometry(1.24, 0.16, 0.17),
    carbonMat,
  );
  centerConsole.position.set(0.08, cockpitY - 0.08, 0);
  cockpitGroup.add(centerConsole);

  [-0.088, 0.088].forEach((zBlade) => {
    const consoleLed = new THREE.Mesh(
      new THREE.BoxGeometry(1.12, 0.01, 0.01),
      cyanAmbientMat,
    );
    consoleLed.position.set(0.08, cockpitY, zBlade);
    cockpitGroup.add(consoleLed);
  });

  [-0.29, 0.29].forEach((zOff) => {
    const seatGroup = new THREE.Group();
    seatGroup.position.set(0.32, cockpitY - 0.02, zOff);

    const carbonShell = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.42, 0.31), carbonMat);
    carbonShell.position.set(0.1, 0.06, 0);
    carbonShell.rotation.z = -0.28;
    seatGroup.add(carbonShell);

    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.38, 0.28), interiorMat);
    seatBack.position.set(0.06, 0.055, 0);
    seatBack.rotation.z = -0.28;
    seatGroup.add(seatBack);

    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.085, 0.31), interiorMat);
    seatCushion.position.set(-0.11, -0.1, 0);
    seatGroup.add(seatCushion);

    [-0.145, 0.145].forEach((bZ) => {
      const bolster = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.28, 0.048), interiorAccentMat);
      bolster.position.set(0.0, 0.03, bZ);
      bolster.rotation.z = -0.28;
      seatGroup.add(bolster);
    });

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.11, 0.16), interiorAccentMat);
    headrest.position.set(0.15, 0.25, 0);
    headrest.rotation.z = -0.2;
    seatGroup.add(headrest);

    cockpitGroup.add(seatGroup);
  });

  const rearBench = new THREE.Mesh(
    new THREE.BoxGeometry(0.3, 0.18, m.canopyBaseHalfW * 1.02),
    interiorMat,
  );
  rearBench.position.set(0.78, cockpitY - 0.04, 0);
  cockpitGroup.add(rearBench);

  const dashWing = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.12, m.canopyBaseHalfW * 1.08),
    carbonMat,
  );
  dashWing.position.set(-0.46, cockpitY + 0.01, 0);
  cockpitGroup.add(dashWing);

  const oledBezel = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.165, 0.72), carbonMat);
  oledBezel.position.set(-0.38, cockpitY + 0.135, 0);
  oledBezel.rotation.z = -0.1;
  cockpitGroup.add(oledBezel);

  const oledDisplay = new THREE.Mesh(new THREE.PlaneGeometry(0.68, 0.145), oledScreenMat);
  oledDisplay.position.set(-0.364, cockpitY + 0.137, 0);
  oledDisplay.rotation.order = 'YXZ';
  oledDisplay.rotation.y = Math.PI / 2;
  oledDisplay.rotation.x = -0.1;
  cockpitGroup.add(oledDisplay);

  const yokeGroup = new THREE.Group();
  yokeGroup.position.set(-0.14, cockpitY + 0.08, 0.24);

  const columnGeo = new THREE.CylinderGeometry(0.024, 0.028, 0.22, 12);
  columnGeo.rotateZ(Math.PI / 2);
  const columnMesh = new THREE.Mesh(columnGeo, carbonMat);
  columnMesh.position.set(-0.1, -0.02, 0);
  columnMesh.rotation.z = 0.2;
  yokeGroup.add(columnMesh);

  yokeGroup.add(new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.07, 0.098), carbonMat));
  const yokeCrest = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.014, 0.052), limeAccentMat);
  yokeCrest.position.set(0.005, 0.01, 0);
  yokeGroup.add(yokeCrest);

  const yokeBottom = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.024, 0.24), trimChromeMat);
  yokeBottom.position.set(0.01, -0.068, 0);
  yokeGroup.add(yokeBottom);

  [-0.115, 0.115].forEach((gripZ) => {
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.12, 0.028), interiorAccentMat);
    grip.position.set(0.014, -0.01, gripZ);
    yokeGroup.add(grip);

    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.011, 0.052, 0.024), trimChromeMat);
    paddle.position.set(-0.022, 0.016, gripZ * 0.72);
    yokeGroup.add(paddle);
  });

  yokeGroup.rotation.z = -0.18;
  cockpitGroup.add(yokeGroup);
  group.add(cockpitGroup);

  // 3) ARTICULATED GULLWING / BUTTERFLY DOORS + AERODYNAMIC TEARDROP WING MIRRORS
  const doorHingeY = m.canopyPeakY - 0.05;
  const doorHingeZ = m.canopyBaseHalfW * 0.72;
  const doorHeight = doorHingeY - (m.floorY + 0.12);
  const doorLength = model.id === 'urbans' ? 1.24 : 1.4;

  const createGullwingDoor = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(-0.05, doorHingeY, side * doorHingeZ);

    // Sculpted aerodynamic wing mirror on sleek carbon stalk (always visible, swings up with gullwing door!)
    const mirrorGroup = createAerodynamicMirrorGroup(side, paintMat, carbonMat, frontDrlMat);
    mirrorGroup.position.set(-doorLength * 0.44, -doorHeight * 0.46, side * 0.29);
    pivot.add(mirrorGroup);

    // Sleek butterfly door wing & frameless side window (reveals dramatically when Gullwing Doors open)
    const lowerPanel = new THREE.Mesh(
      new THREE.BoxGeometry(doorLength, doorHeight * 0.48, 0.042),
      paintMat,
    );
    lowerPanel.position.set(0.02, -doorHeight * 0.72, side * 0.27);
    lowerPanel.visible = false;
    pivot.add(lowerPanel);
    doorShellMeshes.push(lowerPanel);

    const doorBladeAccent = new THREE.Mesh(
      new THREE.BoxGeometry(doorLength * 0.82, 0.034, 0.052),
      carbonMat,
    );
    doorBladeAccent.position.set(0.06, -doorHeight * 0.86, side * 0.28);
    doorBladeAccent.visible = false;
    pivot.add(doorBladeAccent);
    doorShellMeshes.push(doorBladeAccent);

    const doorWindow = new THREE.Mesh(
      new THREE.BoxGeometry(doorLength * 0.86, doorHeight * 0.44, 0.018),
      glassMat,
    );
    doorWindow.position.set(0.04, -doorHeight * 0.25, side * 0.14);
    doorWindow.rotation.x = side * -0.44;
    doorWindow.visible = false;
    pivot.add(doorWindow);
    doorShellMeshes.push(doorWindow);

    const innerCard = new THREE.Mesh(
      new THREE.BoxGeometry(doorLength * 0.88, doorHeight * 0.44, 0.024),
      interiorMat,
    );
    innerCard.position.set(0.02, -doorHeight * 0.71, side * 0.24);
    innerCard.visible = false;
    pivot.add(innerCard);
    doorShellMeshes.push(innerCard);

    const innerAmbient = new THREE.Mesh(
      new THREE.BoxGeometry(doorLength * 0.72, 0.014, 0.014),
      cyanAmbientMat,
    );
    innerAmbient.position.set(0.02, -doorHeight * 0.56, side * 0.22);
    innerAmbient.visible = false;
    pivot.add(innerAmbient);
    doorShellMeshes.push(innerAmbient);

    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.014, 0.36, 8),
      trimChromeMat,
    );
    strut.position.set(-doorLength * 0.32, -0.18, side * 0.05);
    strut.rotation.x = side * 0.42;
    strut.visible = false;
    pivot.add(strut);
    doorStruts.push(strut);

    return pivot;
  };

  const leftDoorPivot = createGullwingDoor(-1);
  const rightDoorPivot = createGullwingDoor(1);
  group.add(leftDoorPivot);
  group.add(rightDoorPivot);

  // 4) CONTINUOUS TEARDROP WRAPAROUND SMOKED-GLASS CANOPY + CANTRAIL ARCHES + FLUSH WINDSHIELD-HEADER OPTICAL SLIT
  const canopyGroup = new THREE.Group();
  const canopyGeo = createLoftedCanopyGeometry(model.id);
  const canopyMesh = new THREE.Mesh(canopyGeo, glassMat);
  canopyMesh.renderOrder = 4;
  canopyGroup.add(canopyMesh);

  // Sculpted painted A-to-C pillar cantrail roof arches hugging the teardrop dome
  ([-1, 1] as const).forEach((side) => {
    const cantrailGeo = createCantrailArchGeometry(model.id, side);
    const cantrail = new THREE.Mesh(cantrailGeo, paintMat);
    cantrail.renderOrder = 4;
    canopyGroup.add(cantrail);
  });

  // ZERO BOXY ROOF LIDAR BRICK! Flush razor-slim optical windshield-header slit (height 0.015 <= 0.025)
  if (autonomousFsd) {
    const opticalPose = sampleFlushHeaderOpticalPose(model.id);
    const slitGroup = new THREE.Group();
    slitGroup.position.set(opticalPose.x, opticalPose.y, 0);
    slitGroup.rotation.z = opticalPose.tiltZ;

    // Seamless recessed satin-carbon optical surround (height 0.015, embedded flush in windshield glass)
    const slitHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.078, 0.015, 0.24),
      opticalHousingMat,
    );
    slitGroup.add(slitHousing);

    // Razor-thin micro-optical laser aperture filament (height 0.006)
    const slitAperture = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.006, 0.17),
      limeAccentMat,
    );
    slitAperture.position.set(-0.036, 0.001, 0);
    slitGroup.add(slitAperture);

    canopyGroup.add(slitGroup);
  }
  group.add(canopyGroup);

  // 5) EXPLODED X-RAY 800V SOLID-STATE CHASSIS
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
  const trayWidth = bodyDepth * 0.76;
  const trayFrame = new THREE.Mesh(new THREE.BoxGeometry(trayLen, 0.11, trayWidth), packFrameMat);
  trayFrame.position.set(0, 0.36, 0);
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
      const cellMesh = new THREE.Mesh(new THREE.BoxGeometry(cellLen, 0.16, cellWid), cellMat);
      cellMesh.position.set(cx, 0.45, cz);
      xrayChassisGroup.add(cellMesh);
    }
  }

  const isDualMotor = model.id !== 'urbans';
  const motorAxles: Array<{ x: number; trackHalf: number; primary: boolean }> = [
    { x: -wheelbaseHalf, trackHalf: m.frontTrackHalf, primary: isDualMotor },
    { x: wheelbaseHalf, trackHalf: m.rearTrackHalf, primary: true },
  ];

  motorAxles.forEach(({ x, trackHalf, primary }) => {
    const motorRadius = primary ? 0.19 : 0.13;
    const motorLen = primary ? 0.54 : 0.36;
    const motorGeo = new THREE.CylinderGeometry(motorRadius, motorRadius, motorLen, 24);
    motorGeo.rotateX(Math.PI / 2);
    const motorHousing = new THREE.Mesh(motorGeo, motorAlloyMat);
    motorHousing.position.set(x, tireRadius + 0.02, 0);
    xrayChassisGroup.add(motorHousing);

    const statorRing = new THREE.Mesh(
      new THREE.TorusGeometry(motorRadius + 0.015, 0.024, 10, 28),
      statorGlowMat,
    );
    statorRing.position.set(x, tireRadius + 0.02, 0);
    statorRing.rotation.y = Math.PI / 2;
    xrayChassisGroup.add(statorRing);

    const inverter = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.36), carbonMat);
    inverter.position.set(x, tireRadius + motorRadius + 0.04, 0);
    xrayChassisGroup.add(inverter);

    const shaftMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: new THREE.Color(0x06b6d4),
      emissiveIntensity: 2.5,
      roughness: 0.15,
    });
    torqueLineMats.push(shaftMat);

    const axleShaftGeo = new THREE.CylinderGeometry(0.026, 0.026, trackHalf * 1.92, 12);
    axleShaftGeo.rotateX(Math.PI / 2);
    const axleShaft = new THREE.Mesh(axleShaftGeo, shaftMat);
    axleShaft.position.set(x, tireRadius, 0);
    xrayChassisGroup.add(axleShaft);

    [-trackHalf + 0.04, trackHalf - 0.04].forEach((wz) => {
      const tvRing = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.017, 8, 24), shaftMat);
      tvRing.position.set(x, tireRadius, wz);
      xrayChassisGroup.add(tvRing);
    });
  });

  [-0.22, 0.22].forEach((zRail) => {
    const busMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: new THREE.Color(0x22d3ee),
      emissiveIntensity: 3.1,
      roughness: 0.12,
    });
    torqueLineMats.push(busMat);
    const busbar = new THREE.Mesh(
      new THREE.BoxGeometry(wheelbaseHalf * 2.02, 0.04, 0.042),
      busMat,
    );
    busbar.position.set(0, 0.56, zRail);
    xrayChassisGroup.add(busbar);
  });

  group.add(xrayChassisGroup);

  // 6) CARBON UNDERBODY FLOORPAN, CONTOURED CURVED FRONT SPLITTER, LATERAL SILLS & VENTURI DIFFUSER
  const underbodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(bodyHalfLen * 1.72, 0.08, m.waistHalfWidth * 1.48),
    carbonMat,
  );
  underbodyMesh.position.set(0, m.floorY + 0.01, 0);
  group.add(underbodyMesh);

  // Curved Conformal Front Aero Splitter matching nose cone taper
  const splitterGeo = createCurvedSplitterGeometry(model.id, hasForgedCarbonAero);
  const splitter = new THREE.Mesh(splitterGeo, aeroKitMat);
  splitter.position.set(0, m.floorY + 0.018, 0);
  group.add(splitter);

  if (hasForgedCarbonAero) {
    // Curved lime leading-edge splitter accent filament hugging front splitter edge + CNC tie-rod struts
    const pMid = sampleBodyPlanProfile(-bodyHalfLen + 0.14, m);
    const pWide = sampleBodyPlanProfile(-bodyHalfLen + 0.34, m);
    const lipPts = [
      new THREE.Vector3(-bodyHalfLen + 0.32, m.floorY + 0.008, -(pWide.rockerZ + 0.08)),
      new THREE.Vector3(-bodyHalfLen + 0.04, m.floorY + 0.008, -(pMid.rockerZ + 0.04)),
      new THREE.Vector3(-bodyHalfLen - 0.155, m.floorY + 0.008, 0),
      new THREE.Vector3(-bodyHalfLen + 0.04, m.floorY + 0.008, pMid.rockerZ + 0.04),
      new THREE.Vector3(-bodyHalfLen + 0.32, m.floorY + 0.008, pWide.rockerZ + 0.08),
    ];
    group.add(new THREE.Mesh(createCurvedLightTube(lipPts, 0.0065, 32), limeAccentMat));

    [-0.32, 0.32].forEach((tieZ) => {
      const tieRod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0065, 0.0065, 0.16, 8),
        trimChromeMat,
      );
      tieRod.position.set(-bodyHalfLen - 0.02, m.floorY + 0.08, tieZ);
      tieRod.rotation.z = -0.34;
      group.add(tieRod);
    });
  }

  // Sculpted Side Carbon Rockers & Aero Blades tucked FLUSH underneath the coke-bottle rocker sill
  ([-1, 1] as const).forEach((side) => {
    const xStations = [-wheelbaseHalf + tireRadius + 0.1, -0.32, 0.42, wheelbaseHalf - tireRadius - 0.1];
    const sillOffset = hasForgedCarbonAero ? 0.048 : 0.012;
    const sillPts = xStations.map((sx) => {
      const sp = sampleBodyPlanProfile(sx, m);
      return new THREE.Vector3(sx, m.floorY + 0.02, side * (sp.rockerZ + sillOffset));
    });
    const sillTube = new THREE.Mesh(
      createCurvedLightTube(sillPts, hasForgedCarbonAero ? 0.032 : 0.022, 24),
      aeroKitMat,
    );
    group.add(sillTube);

    // Sculpted rear bargeboard aero winglet tucked ahead of rear haunch
    const bargeProf = sampleBodyPlanProfile(0.84, m);
    const bargeFin = new THREE.Mesh(
      new THREE.BoxGeometry(hasForgedCarbonAero ? 0.36 : 0.24, hasForgedCarbonAero ? 0.14 : 0.085, 0.02),
      aeroKitMat,
    );
    bargeFin.position.set(
      0.84,
      m.floorY + (hasForgedCarbonAero ? 0.075 : 0.048),
      side * (bargeProf.rockerZ + (hasForgedCarbonAero ? 0.055 : 0.018)),
    );
    bargeFin.rotation.y = side * 0.14;
    group.add(bargeFin);

    if (hasForgedCarbonAero) {
      // Forged Carbon lateral sill lime pinstripe + flush front dive-plane canards
      const limePts = sillPts.map((pt) => new THREE.Vector3(pt.x, pt.y - 0.008, pt.z + side * 0.026));
      group.add(new THREE.Mesh(createCurvedLightTube(limePts, 0.006, 24), limeAccentMat));

      const noseSideProf = sampleBodyPlanProfile(-bodyHalfLen + 0.28, m);
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.13, 0.022), aeroKitMat);
      endplate.position.set(
        -bodyHalfLen + 0.22,
        m.floorY + 0.068,
        side * (noseSideProf.rockerZ + 0.075),
      );
      group.add(endplate);

      [0.34, 0.43].forEach((diveY, dIdx) => {
        const dp = sampleBodyPlanProfile(-bodyHalfLen + 0.32, m);
        const divePlane = new THREE.Mesh(
          new THREE.BoxGeometry(0.24 - dIdx * 0.03, 0.016, 0.095),
          aeroKitMat,
        );
        divePlane.position.set(-bodyHalfLen + 0.32, diveY, side * (dp.shoulderZ + 0.01));
        divePlane.rotation.z = 0.22;
        divePlane.rotation.y = side * -0.28;
        group.add(divePlane);
      });
    }
  });

  // Flush Sculpted Rear Venturi Diffuser Tunnel integrated directly into the lower Kammback transom
  const rearTailProf = sampleBodyPlanProfile(bodyHalfLen - 0.14, m);
  const diffuserSpanZ = rearTailProf.rockerZ * (hasForgedCarbonAero ? 1.88 : 1.72);
  const diffuserHousing = new THREE.Mesh(
    new THREE.BoxGeometry(hasForgedCarbonAero ? 0.28 : 0.22, hasForgedCarbonAero ? 0.2 : 0.17, diffuserSpanZ),
    aeroKitMat,
  );
  diffuserHousing.position.set(bodyHalfLen - 0.14, m.floorY + 0.13, 0);
  group.add(diffuserHousing);

  const finRange = hasForgedCarbonAero
    ? [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5]
    : [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];
  const finSpacing = (diffuserSpanZ * 0.92) / (hasForgedCarbonAero ? 7.4 : 5.4);
  finRange.forEach((slot) => {
    const zSlot = slot * finSpacing;
    const curveBack = (zSlot * zSlot) * 0.11;
    const strake = new THREE.Mesh(
      new THREE.BoxGeometry(hasForgedCarbonAero ? 0.26 : 0.2, hasForgedCarbonAero ? 0.17 : 0.14, 0.02),
      aeroKitMat,
    );
    strake.position.set(
      bodyHalfLen - (hasForgedCarbonAero ? 0.06 : 0.1) - curveBack,
      m.floorY + 0.125,
      zSlot,
    );
    strake.rotation.z = 0.14;
    group.add(strake);
  });

  if (hasForgedCarbonAero) {
    const diffPts = [
      new THREE.Vector3(bodyHalfLen - 0.08, m.floorY + 0.045, -diffuserSpanZ * 0.45),
      new THREE.Vector3(bodyHalfLen + 0.03, m.floorY + 0.055, 0),
      new THREE.Vector3(bodyHalfLen - 0.08, m.floorY + 0.045, diffuserSpanZ * 0.45),
    ];
    group.add(new THREE.Mesh(createCurvedLightTube(diffPts, 0.0065, 20), limeAccentMat));
  }

  const rainLightBezel = new THREE.Mesh(
    new THREE.BoxGeometry(0.048, 0.076, 0.06),
    opticalHousingMat,
  );
  rainLightBezel.position.set(bodyHalfLen - 0.01, m.floorY + 0.15, 0);
  group.add(rainLightBezel);
  const rainLightLed = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.056, 0.038), rainLightMat);
  rainLightLed.position.set(bodyHalfLen + 0.008, m.floorY + 0.15, 0);
  group.add(rainLightLed);

  // 7) SIGNATURE CONFORMAL CURVED FRONT MATRIX LED TWIN-BLADE DRL LIGHTBARS + VOLUMETRIC BEAMS
  const headlightBeamGroup = new THREE.Group();

  const beamConeMat = new THREE.MeshBasicMaterial({
    color: 0xbfdbfe,
    transparent: true,
    opacity: 0.1,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const floorPoolMat = new THREE.MeshBasicMaterial({
    color: 0x93c5fd,
    transparent: true,
    opacity: 0.13,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  // Recessed dark aerodynamic lower nose air-curtain intake grille conforming flush to nose prow
  const sampleNoseSurface = (dxFromTip: number, zFrac: number, yOffset: number) => {
    const x = -bodyHalfLen + dxFromTip;
    const p = sampleBodyPlanProfile(x, m);
    return new THREE.Vector3(x - 0.018, p.yShoulder + yOffset, zFrac * p.shoulderZ);
  };

  const noseIntakePts = [
    sampleNoseSurface(0.24, -0.78, -0.17),
    sampleNoseSurface(0.09, -0.45, -0.14),
    new THREE.Vector3(-bodyHalfLen + 0.015, m.noseTipY - 0.06, 0),
    sampleNoseSurface(0.09, 0.45, -0.14),
    sampleNoseSurface(0.24, 0.78, -0.17),
  ];
  group.add(new THREE.Mesh(createCurvedLightTube(noseIntakePts, 0.036, 28), opticalHousingMat));

  // Flush full-width recessed center front DRL lightbar filament following nose curvature
  const bridgePts = [
    sampleNoseSurface(0.11, -0.42, -0.018),
    new THREE.Vector3(-bodyHalfLen + 0.032, m.noseTipY + 0.068, 0),
    sampleNoseSurface(0.11, 0.42, -0.018),
  ];
  group.add(new THREE.Mesh(createCurvedLightTube(bridgePts, 0.0085, 22), frontDrlMat));

  ([-1, 1] as const).forEach((side) => {
    // Curved dark polycarbonate Matrix LED recessed optical housing hugging front fender nose
    const housingPts = [
      sampleNoseSurface(0.12, side * 0.44, -0.018),
      sampleNoseSurface(0.25, side * 0.76, -0.022),
      sampleNoseSurface(0.47, side * 0.94, -0.018),
    ];
    group.add(new THREE.Mesh(createCurvedLightTube(housingPts, 0.032, 24), opticalHousingMat));

    // Swept razor-thin upper crystalline Matrix DRL eyebrow blade
    const upperDrlPts = [
      sampleNoseSurface(0.095, side * 0.42, 0.01),
      sampleNoseSurface(0.225, side * 0.75, 0.01),
      sampleNoseSurface(0.49, side * 0.955, 0.016),
    ];
    group.add(new THREE.Mesh(createCurvedLightTube(upperDrlPts, 0.0105, 24), frontDrlMat));

    // Twin lower razor DRL signature blade
    const lowerDrlPts = [
      sampleNoseSurface(0.105, side * 0.46, -0.04),
      sampleNoseSurface(0.245, side * 0.76, -0.048),
      sampleNoseSurface(0.44, side * 0.925, -0.042),
    ];
    group.add(new THREE.Mesh(createCurvedLightTube(lowerDrlPts, 0.0085, 22), frontDrlMat));

    // Vertical air-curtain DRL fang sculpted into bumper cheek
    const fangTop = sampleNoseSurface(0.26, side * 0.85, -0.045);
    const fangMid = sampleNoseSurface(0.24, side * 0.88, -0.115);
    const fangBot = sampleNoseSurface(0.22, side * 0.86, -0.175);
    group.add(new THREE.Mesh(createCurvedLightTube([fangTop, fangMid, fangBot], 0.0065, 14), frontDrlMat));

    // 4 Faceted Crystalline Matrix LED Micro-Prism Projectors recessed inside the curved housing
    const housingCurve = new THREE.CatmullRomCurve3(housingPts);
    for (let p = 0; p < 4; p += 1) {
      const pt = housingCurve.getPointAt(0.16 + p * 0.22);
      const prism = new THREE.Mesh(new THREE.OctahedronGeometry(0.019, 0), matrixLensMat);
      prism.scale.set(0.65, 0.72, 1.05);
      prism.position.set(pt.x - 0.016, pt.y + 0.002, pt.z);
      group.add(prism);
    }

    // Volumetric projection beam & floor pool
    const zBeam = side * 0.56;
    const beamConeGeo = new THREE.ConeGeometry(0.42, 2.25, 24, 1, true);
    beamConeGeo.rotateZ(-Math.PI / 2);
    const beamCone = new THREE.Mesh(beamConeGeo, beamConeMat);
    beamCone.position.set(-bodyHalfLen - 1.12, m.frontLightY - 0.14, zBeam);
    beamCone.rotation.z = 0.08;
    headlightBeamGroup.add(beamCone);

    const poolGeo = new THREE.CircleGeometry(0.68, 24);
    poolGeo.rotateX(-Math.PI / 2);
    const pool = new THREE.Mesh(poolGeo, floorPoolMat);
    pool.position.set(-bodyHalfLen - 1.52, 0.015, zBeam * 1.12);
    pool.scale.set(1.42, 1, 0.68);
    headlightBeamGroup.add(pool);
  });

  group.add(headlightBeamGroup);

  // 8) CONCAVE RECESSED FULL-WIDTH CRIMSON OLED REAR LIGHT BLADE WITH 3D DEPTH HOUSING
  const rearLightY = m.rearLightY;
  const rearMidProf = sampleBodyPlanProfile(bodyHalfLen - 0.12, m);
  const rearSpanHalf = rearMidProf.shoulderZ * 0.98;
  const rearCurvePts = [
    new THREE.Vector3(bodyHalfLen - 0.17, rearLightY - 0.006, -rearSpanHalf),
    new THREE.Vector3(bodyHalfLen - 0.045, rearLightY, -rearSpanHalf * 0.55),
    new THREE.Vector3(bodyHalfLen - 0.005, rearLightY + 0.004, 0),
    new THREE.Vector3(bodyHalfLen - 0.045, rearLightY, rearSpanHalf * 0.55),
    new THREE.Vector3(bodyHalfLen - 0.17, rearLightY - 0.006, rearSpanHalf),
  ];

  // Dark satin recessed full-width optical transom channel
  const rearChannelMesh = new THREE.Mesh(
    createCurvedLightTube(rearCurvePts, 0.048, 40),
    opticalHousingMat,
  );
  group.add(rearChannelMesh);

  // Primary continuous full-width blazing crimson OLED horizon blade (proud of recessed dark channel!)
  const rearPrimaryPts = rearCurvePts.map(
    (p) => new THREE.Vector3(p.x + 0.054, p.y + 0.012, p.z),
  );
  group.add(new THREE.Mesh(createCurvedLightTube(rearPrimaryPts, 0.013, 40), rearOledMat));

  // Secondary lower micro-OLED signature filament
  const rearLowerPts = rearCurvePts.map(
    (p) => new THREE.Vector3(p.x + 0.051, p.y - 0.02, p.z * 0.94),
  );
  group.add(new THREE.Mesh(createCurvedLightTube(rearLowerPts, 0.008, 40), rearBladeMat));

  // 14 Sculpted 3D Recessed Crimson Optical Louver Fins following tail curvature
  const rearCurve = new THREE.CatmullRomCurve3(rearCurvePts);
  const finCount = 14;
  for (let i = 0; i < finCount; i += 1) {
    const frac = i / (finCount - 1);
    if (Math.abs(frac - 0.5) < 0.085) continue;
    const pt = rearCurve.getPointAt(0.05 + frac * 0.9);
    const tangent = rearCurve.getTangentAt(0.05 + frac * 0.9);
    const oledFin = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.052, 0.015), rearBladeMat);
    oledFin.position.set(pt.x + 0.046, pt.y - 0.004, pt.z);
    oledFin.rotation.y = Math.atan2(tangent.x, tangent.z);
    group.add(oledFin);
  }

  // 9) VELOCITY-RESPONSIVE ACTIVE REAR AERO WING (Cambered Airfoil + CNC Swan-Neck Struts)
  const spoilerBaseY = m.spoilerBaseY;
  const spoilerGroup = new THREE.Group();
  spoilerGroup.position.set(bodyHalfLen - 0.24, spoilerBaseY, 0);

  const wingSpan = rearSpanHalf * 2 + (hasForgedCarbonAero ? 0.34 : 0.14);
  const airfoilGeo = new THREE.ExtrudeGeometry(createAirfoilWingShape(), {
    depth: wingSpan,
    bevelEnabled: true,
    bevelThickness: 0.012,
    bevelSize: 0.008,
    bevelSegments: 3,
    curveSegments: 16,
  });
  airfoilGeo.translate(0, 0, -wingSpan / 2);
  spoilerGroup.add(new THREE.Mesh(airfoilGeo, aeroKitMat));

  const wingEdgeAccent = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.011, wingSpan - 0.04),
    limeAccentMat,
  );
  wingEdgeAccent.position.set(0.185, -0.004, 0);
  spoilerGroup.add(wingEdgeAccent);

  [-1, 1].forEach((side) => {
    const endplate = new THREE.Mesh(
      new THREE.BoxGeometry(
        hasForgedCarbonAero ? 0.5 : 0.38,
        hasForgedCarbonAero ? 0.185 : 0.105,
        0.022,
      ),
      aeroKitMat,
    );
    endplate.position.set(
      0.01,
      hasForgedCarbonAero ? 0.02 : 0.005,
      side * (wingSpan / 2 + 0.008),
    );
    spoilerGroup.add(endplate);

    const endplateAccent = new THREE.Mesh(
      new THREE.BoxGeometry(hasForgedCarbonAero ? 0.32 : 0.24, 0.013, 0.026),
      hasForgedCarbonAero ? limeAccentMat : trimChromeMat,
    );
    endplateAccent.position.set(
      0.03,
      hasForgedCarbonAero ? 0.068 : 0.04,
      side * (wingSpan / 2 + 0.01),
    );
    spoilerGroup.add(endplateAccent);
  });

  const spoilerStruts: THREE.Mesh[] = [];
  [-0.42, 0.42].forEach((zOff) => {
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.022, 0.22, 12),
      trimChromeMat,
    );
    strut.position.set(-0.04, -0.1, zOff);
    spoilerGroup.add(strut);
    spoilerStruts.push(strut);

    const swanBracket = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.032, 0.03), carbonMat);
    swanBracket.position.set(-0.02, 0.018, zOff);
    spoilerGroup.add(swanBracket);
  });
  group.add(spoilerGroup);

  // 10) FOUR STAGGERED FORGED WHEELS + DEEP DARK WHEEL WELLS + CROSS-DRILLED CERAMIC ROTORS + 6-PISTON CALIPERS
  const rimRadius =
    rim.size === 21 ? tireRadius * 0.78 : rim.size === 20 ? tireRadius * 0.72 : tireRadius * 0.65;

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0c0e13,
    roughness: 0.94,
    metalness: 0.02,
  });
  const sidewallMat = new THREE.MeshStandardMaterial({
    color: 0x090b10,
    roughness: 0.97,
    metalness: 0.0,
  });
  const alloyMat = new THREE.MeshPhysicalMaterial({
    color: isTrackMeshWheel
      ? 0xc4b59b
      : rim.size === 21
        ? 0xf8fafc
        : rim.size === 20
          ? 0xdbe4f0
          : 0x9aa6b8,
    metalness: isTrackMeshWheel ? 0.92 : 0.95,
    roughness: isTrackMeshWheel ? 0.21 : 0.12,
    clearcoat: isTrackMeshWheel ? 0.55 : 0.88,
    envMapIntensity: 1.75,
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

  const wheelDefs: Array<{ wx: number; wz: number; isRear: boolean }> = [
    { wx: -wheelbaseHalf, wz: m.frontTrackHalf, isRear: false },
    { wx: -wheelbaseHalf, wz: -m.frontTrackHalf, isRear: false },
    { wx: wheelbaseHalf, wz: m.rearTrackHalf, isRear: true },
    { wx: wheelbaseHalf, wz: -m.rearTrackHalf, isRear: true },
  ];

  const spokeCount = rim.size === 21 ? 10 : rim.size === 20 ? 8 : 5;

  wheelDefs.forEach(({ wx, wz, isRear }) => {
    const wheelMount = new THREE.Group();
    wheelMount.position.set(wx, tireRadius, wz);
    const outSign = wz > 0 ? 1 : -1;
    const localTireW = isRear ? tireWidth * 1.08 : tireWidth;

    // Deep Matte-Obsidian Wheel-Well Housing Barrel & Backing Drum tucked strictly INSIDE painted widebody fenders
    const wellBarrelGeo = new THREE.CylinderGeometry(
      tireRadius + 0.034,
      tireRadius + 0.034,
      localTireW + 0.12,
      32,
      1,
      true,
      0,
      Math.PI * 0.94,
    );
    wellBarrelGeo.rotateX(Math.PI / 2);
    wellBarrelGeo.rotateZ(Math.PI * 0.03);
    const wellBarrel = new THREE.Mesh(wellBarrelGeo, wheelWellMat);
    wellBarrel.position.z = -outSign * 0.065;
    wheelMount.add(wellBarrel);

    const wellBackingGeo = new THREE.CircleGeometry(tireRadius + 0.032, 28);
    const wellBacking = new THREE.Mesh(wellBackingGeo, wheelWellMat);
    wellBacking.position.z = -outSign * (localTireW * 0.56);
    if (outSign < 0) {
      wellBacking.rotation.y = Math.PI;
    }
    wheelMount.add(wellBacking);

    // Visible Cross-Drilled Carbon-Ceramic Brake Rotor + Alloy Bell Hat
    const discGeo = new THREE.CylinderGeometry(rimRadius * 0.87, rimRadius * 0.87, 0.028, 32);
    discGeo.rotateX(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.z = outSign * (localTireW / 2 - 0.056);
    wheelMount.add(disc);

    const discHatGeo = new THREE.CylinderGeometry(rimRadius * 0.34, rimRadius * 0.34, 0.042, 20);
    discHatGeo.rotateX(Math.PI / 2);
    const discHat = new THREE.Mesh(discHatGeo, carbonMat);
    discHat.position.z = outSign * (localTireW / 2 - 0.05);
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
    caliperBlock.position.set(0, 0, outSign * (localTireW / 2 - 0.032));
    caliperBlock.rotation.z = wx < 0 ? -0.34 : Math.PI - 1.02;
    wheelMount.add(caliperBlock);

    const spinner = new THREE.Group();

    // Sculpted matte black motorsport tire (tread + twin rounded shoulder tori + recessed matte sidewall)
    const treadWidth = localTireW - 0.056;
    const tireGeo = new THREE.CylinderGeometry(tireRadius, tireRadius, treadWidth, 40);
    tireGeo.rotateX(Math.PI / 2);
    spinner.add(new THREE.Mesh(tireGeo, tireMat));

    [-1, 1].forEach((sideSign) => {
      const shoulder = new THREE.Mesh(
        new THREE.TorusGeometry(tireRadius - 0.028, 0.028, 10, 40),
        tireMat,
      );
      shoulder.position.z = sideSign * (treadWidth / 2);
      spinner.add(shoulder);
    });

    const sidewallGeo = new THREE.RingGeometry(rimRadius - 0.008, tireRadius - 0.022, 36);
    const outerSidewall = new THREE.Mesh(sidewallGeo, sidewallMat);
    outerSidewall.position.z = outSign * (localTireW / 2 - 0.006);
    if (outSign < 0) outerSidewall.rotation.y = Math.PI;
    spinner.add(outerSidewall);

    const barrelGeo = new THREE.CylinderGeometry(
      rimRadius,
      rimRadius,
      localTireW - 0.07,
      32,
      1,
      true,
    );
    barrelGeo.rotateX(Math.PI / 2);
    spinner.add(new THREE.Mesh(barrelGeo, carbonMat));

    const lip = new THREE.Mesh(
      new THREE.TorusGeometry(rimRadius - 0.01, isTrackMeshWheel ? 0.015 : 0.013, 10, 36),
      alloyMat,
    );
    lip.position.z = outSign * (localTireW / 2 + 0.002);
    spinner.add(lip);

    if (isTrackMeshWheel) {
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
            outSign * (localTireW / 2 - 0.01),
          );
          arm.rotation.z = armAngle;
          spinner.add(arm);
        });
      }

      const innerRing = new THREE.Mesh(
        new THREE.TorusGeometry(rimRadius * 0.52, 0.012, 8, 28),
        alloyMat,
      );
      innerRing.position.z = outSign * (localTireW / 2 - 0.012);
      spinner.add(innerRing);

      const centerLockGeo = new THREE.CylinderGeometry(0.056, 0.064, 0.048, 6);
      centerLockGeo.rotateX(Math.PI / 2);
      const centerLock = new THREE.Mesh(centerLockGeo, centerLockMat);
      centerLock.position.z = outSign * (localTireW / 2 + 0.004);
      spinner.add(centerLock);
    } else {
      const aeroRing = new THREE.Mesh(
        new THREE.TorusGeometry(rimRadius * 0.78, 0.025, 8, 32),
        wheelAccentMat,
      );
      aeroRing.position.z = outSign * (localTireW / 2 - 0.006);
      spinner.add(aeroRing);

      for (let s = 0; s < spokeCount; s += 1) {
        const angle = (s * Math.PI * 2) / spokeCount;
        const blade = new THREE.Mesh(
          new THREE.BoxGeometry(rimRadius * 0.94, 0.03, 0.016),
          alloyMat,
        );
        blade.position.set(
          Math.cos(angle) * (rimRadius * 0.47),
          Math.sin(angle) * (rimRadius * 0.47),
          outSign * (localTireW / 2 - 0.003),
        );
        blade.rotation.z = angle + 0.24 * outSign;
        spinner.add(blade);

        const carbonPaddle = new THREE.Mesh(
          new THREE.BoxGeometry(rimRadius * 0.78, 0.042, 0.012),
          wheelAccentMat,
        );
        carbonPaddle.position.set(
          Math.cos(angle + 0.16) * (rimRadius * 0.52),
          Math.sin(angle + 0.16) * (rimRadius * 0.52),
          outSign * (localTireW / 2 - 0.009),
        );
        carbonPaddle.rotation.z = angle + 0.22 * outSign;
        spinner.add(carbonPaddle);
      }

      const hubGeo = new THREE.CylinderGeometry(0.066, 0.066, 0.036, 18);
      hubGeo.rotateX(Math.PI / 2);
      const hub = new THREE.Mesh(hubGeo, alloyMat);
      hub.position.z = outSign * (localTireW / 2 + 0.002);
      spinner.add(hub);
    }

    wheelMount.add(spinner);
    wheelSpinners.push(spinner);
    group.add(wheelMount);
  });

  // 11) WIND-TUNNEL ROOFLINE & 3D UNDERBODY VENTURI AIRFLOW STREAMLINES (Cd 0.19) + ANIMATED PHOTONS
  const windTunnelGroup = new THREE.Group();
  windTunnelGroup.visible = false;

  const roofPeakY = m.canopyPeakY + 0.06;
  const hoodY = m.fenderCrestY + 0.04;
  const streamlineDefs: Array<{
    z: number;
    yLift: number;
    color: number;
    kind: 'roof' | 'flank' | 'venturi';
  }> = [
    { z: 0, yLift: 0.04, color: 0x22d3ee, kind: 'roof' },
    { z: -0.34, yLift: 0.01, color: 0x34d399, kind: 'roof' },
    { z: 0.34, yLift: 0.01, color: 0x34d399, kind: 'roof' },
    { z: -0.68, yLift: -0.09, color: 0x38bdf8, kind: 'roof' },
    { z: 0.68, yLift: -0.09, color: 0x38bdf8, kind: 'roof' },
    { z: -1.08, yLift: -0.34, color: 0x84cc16, kind: 'flank' },
    { z: 1.08, yLift: -0.34, color: 0x84cc16, kind: 'flank' },
    { z: -0.52, yLift: 0, color: 0x38bdf8, kind: 'venturi' },
    { z: -0.18, yLift: 0, color: 0xa3e635, kind: 'venturi' },
    { z: 0.18, yLift: 0, color: 0xa3e635, kind: 'venturi' },
    { z: 0.52, yLift: 0, color: 0x38bdf8, kind: 'venturi' },
  ];

  const airflowCurves: THREE.CatmullRomCurve3[] = [];
  streamlineDefs.forEach(({ z, yLift, color, kind }) => {
    let pts: THREE.Vector3[];
    if (kind === 'venturi') {
      const diffuserLift = hasForgedCarbonAero ? 0.66 : 0.5;
      const lateralFlare = z * (hasForgedCarbonAero ? 1.4 : 1.22);
      pts = [
        new THREE.Vector3(-4.05, 0.26, z * 1.12),
        new THREE.Vector3(-2.85, 0.14, z * 1.02),
        new THREE.Vector3(-1.85, 0.088, z * 0.9),
        new THREE.Vector3(-0.4, 0.076, z * 0.85),
        new THREE.Vector3(1.15, 0.088, z * 0.9),
        new THREE.Vector3(2.35, 0.22, z * 1.06),
        new THREE.Vector3(3.15, diffuserLift, lateralFlare),
        new THREE.Vector3(4.15, diffuserLift + 0.3, lateralFlare * 1.12),
      ];
    } else if (kind === 'flank') {
      pts = [
        new THREE.Vector3(-3.95, 0.42, z * 0.92),
        new THREE.Vector3(-2.65, 0.4, z * 1.0),
        new THREE.Vector3(-1.3, 0.54, z * 1.06),
        new THREE.Vector3(0.0, 0.6, z * 1.04),
        new THREE.Vector3(1.5, 0.6, z * 1.08),
        new THREE.Vector3(2.65, 0.56, z * 0.96),
        new THREE.Vector3(3.95, 0.52, z * 0.86),
      ];
    } else {
      pts = [
        new THREE.Vector3(-3.95, 0.48 + yLift, z),
        new THREE.Vector3(-2.65, 0.5 + yLift, z),
        new THREE.Vector3(-1.65, hoodY + 0.05 + yLift, z),
        new THREE.Vector3(-0.72, roofPeakY - 0.08 + yLift, z),
        new THREE.Vector3(0.22, roofPeakY + 0.06 + yLift, z),
        new THREE.Vector3(1.48, roofPeakY - 0.14 + yLift, z),
        new THREE.Vector3(2.42, spoilerBaseY + 0.32 + yLift, z),
        new THREE.Vector3(3.95, spoilerBaseY + 0.46 + yLift, z),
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

  const venturiGlowGeo = new THREE.PlaneGeometry(bodyHalfLen * 1.84, m.waistHalfWidth * 1.56);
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

  // 12) SOFT ELLIPTICAL RADIAL-GRADIENT CONTACT SHADOW (ZERO rectangular edges!)
  const shadowGeo = new THREE.PlaneGeometry(bodyHalfLen * 2.65, m.rearHaunchHalfWidth * 3.15);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    map: contactShadowTexture ?? undefined,
    color: contactShadowTexture ? 0xffffff : 0x000000,
    transparent: true,
    opacity: contactShadowTexture ? 0.92 : 0.45,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.008;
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
      doorShellMeshes,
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
  onCaptureReady,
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
  const contactShadowTextureRef = useRef<THREE.CanvasTexture | null>(null);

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
  const onCaptureReadyRef = useRef(onCaptureReady);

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
    onCaptureReadyRef.current = onCaptureReady;
  }, [onCaptureReady]);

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
        preserveDrawingBuffer: true,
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

    const contactShadowTex = createSoftContactShadowTexture();
    contactShadowTextureRef.current = contactShadowTex;

    const floorTexDark = createRadialTurntableFloorTexture(false);
    const floorTexLight = createRadialTurntableFloorTexture(true);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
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

    // Dual Procedural PMREM HDRI Maps: Obsidian Studio & Architectural Daylight Pavilion
    const envDark = createShowroomStudioEnvironment(renderer, 'dark');
    const envPavilion = createShowroomStudioEnvironment(renderer, 'pavilion');
    scene.environment = envDark;

    const camera = new THREE.PerspectiveCamera(
      33,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80,
    );

    // 4-Point Architectural Showroom Lighting Rig
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x0f172a, 0.96);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.55);
    keyLight.position.set(-5.8, 8.8, 5.4);
    scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight(0xe2e8f0, 0.85);
    fillLight.position.set(4.5, 5.5, 6.2);
    scene.add(fillLight);

    const rimCobalt = new THREE.DirectionalLight(0x3b82f6, 1.55);
    rimCobalt.position.set(6.2, 4.4, -5.2);
    scene.add(rimCobalt);

    const accentLime = new THREE.DirectionalLight(0x84cc16, 0.45);
    accentLime.position.set(0, 3.1, 7.2);
    scene.add(accentLime);

    scene.fog = new THREE.FogExp2(0x090c14, 0.048);

    // High-Precision Radial Studio Turntable Floor with metric scale ticks & subtle specular clearcoat
    const floorGeo = new THREE.CircleGeometry(9.6, 84);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshPhysicalMaterial({
      color: 0xffffff,
      map: floorTexDark ?? undefined,
      roughness: 0.28,
      metalness: 0.36,
      clearcoat: 0.48,
      clearcoatRoughness: 0.2,
      envMapIntensity: 0.52,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = 0;
    scene.add(floorMesh);

    const innerRingGeo = new THREE.RingGeometry(2.58, 2.61, 72);
    innerRingGeo.rotateX(-Math.PI / 2);
    const innerRingMat = new THREE.MeshBasicMaterial({
      color: 0xe2e8f0,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
    });
    const innerRingMesh = new THREE.Mesh(innerRingGeo, innerRingMat);
    innerRingMesh.position.y = 0.004;
    scene.add(innerRingMesh);

    const ringGeo = new THREE.RingGeometry(3.25, 3.3, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.56,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.005;
    scene.add(ringMesh);

    const outerRingGeo = new THREE.RingGeometry(4.18, 4.21, 72);
    outerRingGeo.rotateX(-Math.PI / 2);
    const outerRingMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.26,
      side: THREE.DoubleSide,
    });
    const outerRingMesh = new THREE.Mesh(outerRingGeo, outerRingMat);
    outerRingMesh.position.y = 0.004;
    scene.add(outerRingMesh);

    // Overhead Physical Architectural Softbox Ceiling Diffuser Strips (reflected & softly visible overhead)
    const ceilingSoftboxMats: THREE.MeshBasicMaterial[] = [];
    const softboxHousingMat = new THREE.MeshStandardMaterial({
      color: 0x161d29,
      metalness: 0.72,
      roughness: 0.3,
    });
    [-1.95, 0, 1.95].forEach((zPos, idx) => {
      const stripLen = idx === 1 ? 6.8 : 7.8;
      const stripWid = idx === 1 ? 0.16 : 0.34;
      const housing = new THREE.Mesh(
        new THREE.BoxGeometry(stripLen + 0.12, 0.05, stripWid + 0.08),
        softboxHousingMat,
      );
      housing.position.set(0, 4.55, zPos);
      scene.add(housing);

      const diffMat = new THREE.MeshBasicMaterial({
        color: idx === 1 ? 0xe0f2fe : 0xf8fafc,
        transparent: true,
        opacity: 0.92,
      });
      ceilingSoftboxMats.push(diffMat);
      const diffuser = new THREE.Mesh(new THREE.PlaneGeometry(stripLen, stripWid), diffMat);
      diffuser.rotation.x = Math.PI / 2;
      diffuser.position.set(0, 4.52, zPos);
      scene.add(diffuser);
    });

    // Midnight Tunnel Arches Group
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

    // 4th Studio Environment: Full 360-Degree Architectural Daylight Pavilion (Concrete & Glass Polestar/Porsche Gallery)
    const pavilionGroup = new THREE.Group();
    pavilionGroup.visible = false;
    const concreteMat = new THREE.MeshStandardMaterial({
      color: 0xd8d3ca,
      roughness: 0.78,
      metalness: 0.05,
    });
    const glassMullionMat = new THREE.MeshStandardMaterial({
      color: 0x3b485b,
      roughness: 0.35,
      metalness: 0.65,
    });

    // 12-column circular concrete-and-glass architectural pavilion surrounding the turntable 360 degrees
    const pavilionRadius = 9.0;
    const colCount = 12;
    for (let c = 0; c < colCount; c += 1) {
      const ang = (c * Math.PI * 2) / colCount;
      const cx = Math.cos(ang) * pavilionRadius;
      const cz = Math.sin(ang) * pavilionRadius;

      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.32, 5.4, 0.44), concreteMat);
      pillar.position.set(cx, 2.7, cz);
      pillar.rotation.y = -ang;
      pavilionGroup.add(pillar);

      const midAng = ang + Math.PI / colCount;
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.05, 5.4, 0.07), glassMullionMat);
      mullion.position.set(
        Math.cos(midAng) * (pavilionRadius + 0.15),
        2.7,
        Math.sin(midAng) * (pavilionRadius + 0.15),
      );
      mullion.rotation.y = -midAng;
      pavilionGroup.add(mullion);
    }

    // Continuous overhead concrete gallery ring beam
    const ringBeamGeo = new THREE.TorusGeometry(pavilionRadius, 0.22, 10, 48);
    ringBeamGeo.rotateX(Math.PI / 2);
    const ringBeam = new THREE.Mesh(ringBeamGeo, concreteMat);
    ringBeam.position.y = 5.25;
    pavilionGroup.add(ringBeam);
    scene.add(pavilionGroup);

    lightingRefs.current = {
      scene,
      envDark,
      envPavilion,
      hemi,
      keyLight,
      fillLight,
      rimCobalt,
      accentLime,
      floorMat,
      floorTexDark,
      floorTexLight,
      ringMat,
      outerRingMat,
      innerRingMat,
      ceilingSoftboxMats,
      tunnelGroup,
      pavilionGroup,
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
      camera.fov = aspect < 1.1 ? 48 : aspect < 1.38 ? 42 : 33;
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

    // Expose synchronous render-before-capture hook for 1-click 1600x900 Studio Spec Poster PNG export
    const captureFrame = (): HTMLCanvasElement | null => {
      try {
        renderer.render(scene, camera);
        return renderer.domElement;
      } catch {
        return null;
      }
    };
    onCaptureReadyRef.current?.(captureFrame);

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

        // 2) Velocity-Responsive Active Rear Aero Wing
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

        // 3) Glowing Ceramic Brake Caliper Thermal Intensity
        const trackThermalBoost =
          (driveModeRef.current === 'track' ? 0.24 : 0.06) + (speedKmh / 260) * 0.42;
        const targetCaliperEmissive = dyn.baseCaliperEmissive + trackThermalBoost;
        dyn.caliperMat.emissiveIntensity +=
          (targetCaliperEmissive - dyn.caliperMat.emissiveIntensity) * mechAlpha;

        // 4) Articulated Gullwing Doors Animation (flush closed contour -> dramatic open wing)
        const doorsOpen = openDoorsRef.current;
        const targetLeftDoorRotX = doorsOpen ? 1.85 : 0.0;
        const targetRightDoorRotX = doorsOpen ? -1.85 : 0.0;
        dyn.leftDoorPivot.rotation.x += (targetLeftDoorRotX - dyn.leftDoorPivot.rotation.x) * mechAlpha;
        dyn.rightDoorPivot.rotation.x += (targetRightDoorRotX - dyn.rightDoorPivot.rotation.x) * mechAlpha;
        const showDoorWings = Math.abs(dyn.leftDoorPivot.rotation.x) > 0.08;
        dyn.doorStruts.forEach((strut) => {
          strut.visible = showDoorWings;
        });
        dyn.doorShellMeshes.forEach((mesh) => {
          mesh.visible = showDoorWings;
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

        const targetGlassOpacity = isXray ? 0.2 : isCockpitPov ? 0.12 : 0.87;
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
        const drlPulse = lightsOn ? 3.8 + Math.sin(elapsed * 2.2) * 0.24 : 0.22;
        dyn.frontDrlMat.emissiveIntensity += (drlPulse - dyn.frontDrlMat.emissiveIntensity) * mechAlpha;
        dyn.matrixLensMat.emissiveIntensity +=
          ((lightsOn ? 4.3 : 0.28) - dyn.matrixLensMat.emissiveIntensity) * mechAlpha;
        dyn.rearOledMat.emissiveIntensity +=
          ((lightsOn ? 3.6 : 0.42) - dyn.rearOledMat.emissiveIntensity) * mechAlpha;
        dyn.rearBladeMat.emissiveIntensity +=
          ((lightsOn ? 3.9 : 0.48) - dyn.rearBladeMat.emissiveIntensity) * mechAlpha;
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
      onCaptureReadyRef.current?.(null);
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
      contactShadowTex?.dispose();
      floorTexDark?.dispose();
      floorTexLight?.dispose();
      envDark.dispose();
      envPavilion.dispose();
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
      contactShadowTextureRef.current,
    );
    refs.xrayChassisGroup.visible = xrayModeRef.current;
    refs.xrayWireGroup.visible = xrayModeRef.current;
    refs.underbodyMesh.visible = !xrayModeRef.current;
    if (xrayModeRef.current) {
      refs.paintMat.opacity = 0.13;
      refs.paintMat.depthWrite = false;
      refs.glassMat.opacity = 0.2;
      refs.canopyGroup.position.y = 0.34;
    }
    refs.headlightBeamGroup.visible = headlightsRef.current && !xrayModeRef.current;
    if (spoilerRef.current || rollingSpeedRef.current > 120) {
      refs.spoilerGroup.position.y = refs.spoilerBaseY + 0.17;
      refs.spoilerGroup.rotation.z = 0.26;
    }
    if (openDoorsRef.current) {
      refs.leftDoorPivot.rotation.x = 1.85;
      refs.rightDoorPivot.rotation.x = -1.85;
      refs.doorShellMeshes.forEach((m) => {
        m.visible = true;
      });
      refs.doorStruts.forEach((s) => {
        s.visible = true;
      });
    }
    refs.windTunnelGroup.visible = windTunnelRef.current;

    carContainer.add(group);
    dynamicRefs.current = refs;
  }, [spec]);

  // Apply 4 Studio Lighting Environments (Obsidian Studio, Midnight Tunnel, Alpine Daylight, Architectural Daylight Pavilion)
  useEffect(() => {
    const L = lightingRefs.current;
    const renderer = rendererRef.current;
    if (!L || !renderer) return;

    if (lightingEnv === 'pavilion') {
      // 4th Studio Environment: Architectural Daylight Pavilion (Concrete & Glass Polestar/Porsche Gallery + Warm Sunlight)
      L.scene.background = new THREE.Color(0xeae6de);
      L.scene.environment = L.envPavilion;
      L.scene.fog = new THREE.FogExp2(0xeae6de, 0.026);
      L.tunnelGroup.visible = false;
      L.pavilionGroup.visible = true;
      L.hemi.color.set(0xfffaf0);
      L.hemi.groundColor.set(0xc9c2b6);
      L.hemi.intensity = 1.52;
      L.keyLight.color.set(0xfff1d6);
      L.keyLight.intensity = 3.25;
      L.fillLight.color.set(0xe0f2fe);
      L.fillLight.intensity = 1.15;
      L.rimCobalt.color.set(0xdbeafe);
      L.rimCobalt.intensity = 1.15;
      L.accentLime.color.set(0xfff7ed);
      L.accentLime.intensity = 0.55;
      L.floorMat.map = L.floorTexLight;
      L.floorMat.color.set(0xf5f2eb);
      L.floorMat.roughness = 0.34;
      L.floorMat.metalness = 0.14;
      L.floorMat.clearcoat = 0.38;
      L.floorMat.envMapIntensity = 0.55;
      L.floorMat.needsUpdate = true;
      L.ringMat.color.set(0x334155);
      L.ringMat.opacity = 0.34;
      L.outerRingMat.color.set(0x64748b);
      L.outerRingMat.opacity = 0.22;
      L.innerRingMat.color.set(0x475569);
      L.innerRingMat.opacity = 0.2;
      L.ceilingSoftboxMats.forEach((m) => m.color.set(0xfff8eb));
      renderer.toneMappingExposure = 1.14;
    } else if (lightingEnv === 'tunnel') {
      L.scene.background = new THREE.Color(0x040814);
      L.scene.environment = L.envDark;
      L.scene.fog = new THREE.FogExp2(0x040814, 0.044);
      L.tunnelGroup.visible = true;
      L.pavilionGroup.visible = false;
      L.hemi.color.set(0x38bdf8);
      L.hemi.groundColor.set(0x020617);
      L.hemi.intensity = 0.78;
      L.keyLight.color.set(0xbae6fd);
      L.keyLight.intensity = 2.15;
      L.fillLight.color.set(0x38bdf8);
      L.fillLight.intensity = 0.65;
      L.rimCobalt.color.set(0x22d3ee);
      L.rimCobalt.intensity = 2.8;
      L.accentLime.color.set(0x84cc16);
      L.accentLime.intensity = 0.92;
      L.floorMat.map = L.floorTexDark;
      L.floorMat.color.set(0x94a3b8);
      L.floorMat.roughness = 0.18;
      L.floorMat.metalness = 0.66;
      L.floorMat.clearcoat = 0.72;
      L.floorMat.envMapIntensity = 0.58;
      L.floorMat.needsUpdate = true;
      L.ringMat.color.set(0x22d3ee);
      L.ringMat.opacity = 0.82;
      L.outerRingMat.color.set(0x3b82f6);
      L.outerRingMat.opacity = 0.45;
      L.innerRingMat.color.set(0xbae6fd);
      L.innerRingMat.opacity = 0.34;
      L.ceilingSoftboxMats.forEach((m) => m.color.set(0x7dd3fc));
      renderer.toneMappingExposure = 1.3;
    } else if (lightingEnv === 'alpine') {
      L.scene.background = new THREE.Color(0xdbe4f0);
      L.scene.environment = L.envPavilion;
      L.scene.fog = new THREE.FogExp2(0xdbe4f0, 0.032);
      L.tunnelGroup.visible = false;
      L.pavilionGroup.visible = false;
      L.hemi.color.set(0xffffff);
      L.hemi.groundColor.set(0xcbd5e1);
      L.hemi.intensity = 1.48;
      L.keyLight.color.set(0xfffbeb);
      L.keyLight.intensity = 3.05;
      L.fillLight.color.set(0xbfdbfe);
      L.fillLight.intensity = 0.95;
      L.rimCobalt.color.set(0x93c5fd);
      L.rimCobalt.intensity = 1.15;
      L.accentLime.color.set(0xe2e8f0);
      L.accentLime.intensity = 0.5;
      L.floorMat.map = L.floorTexLight;
      L.floorMat.color.set(0xe4ecf7);
      L.floorMat.roughness = 0.38;
      L.floorMat.metalness = 0.18;
      L.floorMat.clearcoat = 0.35;
      L.floorMat.envMapIntensity = 0.45;
      L.floorMat.needsUpdate = true;
      L.ringMat.color.set(0x1d4ed8);
      L.ringMat.opacity = 0.42;
      L.outerRingMat.color.set(0x0284c7);
      L.outerRingMat.opacity = 0.24;
      L.innerRingMat.color.set(0x64748b);
      L.innerRingMat.opacity = 0.18;
      L.ceilingSoftboxMats.forEach((m) => m.color.set(0xf8fafc));
      renderer.toneMappingExposure = 1.15;
    } else {
      const isLightUi = theme === 'light';
      L.scene.background = isLightUi ? new THREE.Color(0xdde4ee) : null;
      L.scene.environment = isLightUi ? L.envPavilion : L.envDark;
      L.scene.fog = new THREE.FogExp2(isLightUi ? 0xdbe2ec : 0x090c14, 0.048);
      L.tunnelGroup.visible = false;
      L.pavilionGroup.visible = false;
      L.hemi.color.set(0xf8fafc);
      L.hemi.groundColor.set(isLightUi ? 0x94a3b8 : 0x0f172a);
      L.hemi.intensity = isLightUi ? 1.2 : 0.96;
      L.keyLight.color.set(0xffffff);
      L.keyLight.intensity = 2.55;
      L.fillLight.color.set(0xe2e8f0);
      L.fillLight.intensity = 0.85;
      L.rimCobalt.color.set(0x3b82f6);
      L.rimCobalt.intensity = 1.55;
      L.accentLime.color.set(0x84cc16);
      L.accentLime.intensity = 0.45;
      L.floorMat.map = isLightUi ? L.floorTexLight : L.floorTexDark;
      L.floorMat.color.set(isLightUi ? 0xebeff5 : 0xffffff);
      L.floorMat.roughness = 0.28;
      L.floorMat.metalness = isLightUi ? 0.2 : 0.36;
      L.floorMat.clearcoat = 0.48;
      L.floorMat.envMapIntensity = 0.52;
      L.floorMat.needsUpdate = true;
      L.ringMat.color.set(isLightUi ? 0x1d4ed8 : 0x3b82f6);
      L.ringMat.opacity = 0.56;
      L.outerRingMat.color.set(isLightUi ? 0x0284c7 : 0x22d3ee);
      L.outerRingMat.opacity = 0.26;
      L.innerRingMat.color.set(isLightUi ? 0x64748b : 0xe2e8f0);
      L.innerRingMat.opacity = 0.22;
      L.ceilingSoftboxMats.forEach((m) => m.color.set(0xf8fafc));
      renderer.toneMappingExposure = 1.24;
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
