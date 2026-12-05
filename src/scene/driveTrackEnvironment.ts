import * as THREE from 'three';
import type { DrivePhysicsState } from '../types/velox';
import {
  createLoftedCanopyGeometry,
  createLoftedMonocoqueGeometry,
  getHypercarSculptMetrics,
} from './hypercarSculpt';
import {
  createWetAsphaltMidnightMaterial,
  mergeStaticGeometries,
} from './veloxBespokeShaders';

export interface DriveTrackController {
  root: THREE.Group;
  ghostGroup: THREE.Group;
  update: (
    state: DrivePhysicsState,
    dtSec: number,
    elapsed: number,
    rivalAccentHex: string,
    isDriveMode: boolean,
    headlightsOn?: boolean,
  ) => void;
  dispose: () => void;
}

const ROAD_TILE_LENGTH_M = 20;
const ARCH_SPACING_M = 18;
const ARCH_COUNT = 12;
const PYLON_SPACING_M = 11;
const PYLON_ROW_COUNT = 18;
const GHOST_LANE_Z = -2.65;

function createDistanceSignTexture(
  label: string,
  sublabel: string,
  accentHex: string,
  isFinish: boolean,
): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#060c18';
  ctx.fillRect(0, 0, 512, 128);

  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);

  if (isFinish) {
    const sq = 16;
    for (let r = 0; r < 6; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? accentHex : '#0f172a';
        ctx.fillRect(14 + c * sq, 16 + r * sq, sq, sq);
        ctx.fillRect(512 - 14 - (c + 1) * sq, 16 + r * sq, sq, sq);
      }
    }
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = accentHex;
  ctx.font = '700 54px "JetBrains Mono", monospace';
  ctx.fillText(label, 256, 52);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = '600 20px "JetBrains Mono", monospace';
  ctx.fillText(sublabel, 256, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createSkylineTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 1024;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, w, h);

  const horizonGlow = ctx.createLinearGradient(0, h, 0, 0);
  horizonGlow.addColorStop(0.0, 'rgba(37, 99, 235, 0.36)');
  horizonGlow.addColorStop(0.28, 'rgba(14, 165, 233, 0.14)');
  horizonGlow.addColorStop(0.65, 'rgba(6, 12, 26, 0.0)');
  ctx.fillStyle = horizonGlow;
  ctx.fillRect(0, 0, w, h);

  let seed = 8080;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  let x = 0;
  while (x < w) {
    const bw = 18 + Math.floor(rand() * 38);
    const bh = 32 + Math.floor(rand() * 145);
    const y = h - bh;

    ctx.fillStyle = '#070d1c';
    ctx.fillRect(x, y, bw - 3, bh);

    if (bh > 110) {
      ctx.fillStyle = rand() > 0.4 ? 'rgba(56, 189, 248, 0.65)' : 'rgba(132, 204, 22, 0.55)';
      ctx.fillRect(x + 2, y, bw - 7, 2);
    }

    for (let wy = y + 10; wy < h - 14; wy += 9) {
      if (rand() > 0.42) {
        ctx.fillStyle =
          rand() > 0.25 ? 'rgba(186, 230, 253, 0.22)' : 'rgba(251, 191, 36, 0.2)';
        ctx.fillRect(x + 4, wy, Math.max(4, bw - 12), 2.5);
      }
    }
    x += bw + Math.floor(rand() * 10);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function createHologramGhostCarGroup(): {
  group: THREE.Group;
  shellMat: THREE.MeshBasicMaterial;
  wireMat: THREE.LineBasicMaterial;
  trailMat: THREE.MeshBasicMaterial;
  wheelInst: THREE.InstancedMesh;
  wheelPositions: Array<[number, number, number]>;
  beaconGroup: THREE.Group;
} {
  const group = new THREE.Group();
  const m = getHypercarSculptMetrics('gt9');

  const shellMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const wireMat = new THREE.LineBasicMaterial({
    color: 0xa5f3fc,
    transparent: true,
    opacity: 1.0,
    blending: THREE.AdditiveBlending,
  });

  const monocoqueGeo = createLoftedMonocoqueGeometry('gt9');
  const canopyGeo = createLoftedCanopyGeometry('gt9');
  const mergedShellGeo = mergeStaticGeometries([monocoqueGeo.clone(), canopyGeo.clone()], true);
  const bodyShell = new THREE.Mesh(mergedShellGeo, shellMat);
  group.add(bodyShell);

  const bodyWire = new THREE.LineSegments(new THREE.EdgesGeometry(monocoqueGeo, 16), wireMat);
  group.add(bodyWire);
  monocoqueGeo.dispose();
  canopyGeo.dispose();

  // Batched 4 holographic wheel rings into 1 InstancedMesh
  const wheelMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const wheelRingGeo = new THREE.TorusGeometry(m.tireRadius * 0.86, 0.045, 8, 24);
  const wheelInst = new THREE.InstancedMesh(wheelRingGeo, wheelMat, 4);
  const wheelPositions: Array<[number, number, number]> = [
    [-m.wheelbaseHalf, m.tireRadius, m.frontTrackHalf],
    [-m.wheelbaseHalf, m.tireRadius, -m.frontTrackHalf],
    [m.wheelbaseHalf, m.tireRadius, m.rearTrackHalf],
    [m.wheelbaseHalf, m.tireRadius, -m.rearTrackHalf],
  ];
  const dummy = new THREE.Object3D();
  wheelPositions.forEach(([wx, wy, wz], idx) => {
    dummy.position.set(wx, wy, wz);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    wheelInst.setMatrixAt(idx, dummy.matrix);
  });
  wheelInst.instanceMatrix.needsUpdate = true;
  group.add(wheelInst);

  // Merged rear hologram lightblade + twin slipstream ribbons + floor glow (1 draw call)
  const trailMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const rearBladeGeo = new THREE.BoxGeometry(0.06, 0.055, m.rearHaunchHalfWidth * 1.8);
  rearBladeGeo.translate(m.halfLen, m.rearLightY, 0);
  const ribbonL = new THREE.PlaneGeometry(4.2, 0.14);
  ribbonL.translate(m.halfLen + 2.15, m.rearLightY, -m.rearHaunchHalfWidth * 0.72);
  const ribbonR = new THREE.PlaneGeometry(4.2, 0.14);
  ribbonR.translate(m.halfLen + 2.15, m.rearLightY, m.rearHaunchHalfWidth * 0.72);
  const floorGlowGeo = new THREE.PlaneGeometry(m.halfLen * 2.3, m.rearHaunchHalfWidth * 2.5);
  floorGlowGeo.rotateX(-Math.PI / 2);
  floorGlowGeo.translate(0, 0.025, 0);

  const mergedTrailMesh = new THREE.Mesh(
    mergeStaticGeometries([rearBladeGeo, ribbonL, ribbonR, floorGlowGeo], true),
    trailMat,
  );
  group.add(mergedTrailMesh);

  // Floating holographic diamond chevron beacon above canopy (merged 1 draw call)
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(0.15, m.canopyPeakY + 0.56, 0);
  const diamondGeo = new THREE.OctahedronGeometry(0.14, 0);
  diamondGeo.scale(0.85, 1.35, 0.85);
  const ringGeo = new THREE.RingGeometry(0.2, 0.24, 20);
  ringGeo.rotateX(Math.PI / 2);
  ringGeo.translate(0, -0.18, 0);
  beaconGroup.add(new THREE.Mesh(mergeStaticGeometries([diamondGeo, ringGeo], true), trailMat));
  group.add(beaconGroup);

  group.position.set(0, 0, GHOST_LANE_Z);
  group.visible = false;

  return { group, shellMat, wireMat, trailMat, wheelInst, wheelPositions, beaconGroup };
}

export function createDriveTrackEnvironment(): DriveTrackController {
  const root = new THREE.Group();
  root.visible = false;

  const disposableTextures: THREE.Texture[] = [];

  // 1) WetAsphaltMidnightGLSL 3-Lane Rain-Slicked Highway (analytic wave derivatives + DRL/OLED streaks)
  const roadGeo = new THREE.PlaneGeometry(240, 14.4);
  roadGeo.rotateX(-Math.PI / 2);
  const roadMat = createWetAsphaltMidnightMaterial(true);
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.set(-60, 0.002, 0);
  roadMesh.receiveShadow = true;
  root.add(roadMesh);

  // Merged outer midnight apron shoulders (1 draw call)
  const apronL = new THREE.PlaneGeometry(240, 26);
  apronL.rotateX(-Math.PI / 2);
  apronL.translate(-60, -0.02, -20.2);
  const apronR = new THREE.PlaneGeometry(240, 26);
  apronR.rotateX(-Math.PI / 2);
  apronR.translate(-60, -0.02, 20.2);
  const apronMat = new THREE.MeshBasicMaterial({ color: 0x04070e });
  root.add(new THREE.Mesh(mergeStaticGeometries([apronL, apronR], true), apronMat));

  // Merged roadside guardrails & cobalt guide strips (2 draw calls total)
  const railMetalMat = new THREE.MeshStandardMaterial({
    color: 0x151e30,
    metalness: 0.78,
    roughness: 0.3,
  });
  const barrierL = new THREE.BoxGeometry(240, 0.58, 0.24);
  barrierL.translate(-60, 0.29, -4.75);
  const barrierR = new THREE.BoxGeometry(240, 0.58, 0.24);
  barrierR.translate(-60, 0.29, 4.75);
  root.add(new THREE.Mesh(mergeStaticGeometries([barrierL, barrierR], true), railMetalMat));

  const railLedMat = new THREE.MeshBasicMaterial({
    color: 0x3b82f6,
    transparent: true,
    opacity: 0.85,
  });
  const ledL = new THREE.BoxGeometry(240, 0.05, 0.06);
  ledL.translate(-60, 0.42, -4.6);
  const ledR = new THREE.BoxGeometry(240, 0.05, 0.06);
  ledR.translate(-60, 0.42, 4.6);
  root.add(new THREE.Mesh(mergeStaticGeometries([ledL, ledR], true), railLedMat));

  // 2) Batched Architectural Neon Light-Arches (3 InstancedMeshes instead of 36 Meshes!)
  const archPts = [
    new THREE.Vector3(0, 0, -5.6),
    new THREE.Vector3(0, 2.9, -5.3),
    new THREE.Vector3(0, 4.9, -3.4),
    new THREE.Vector3(0, 5.45, 0),
    new THREE.Vector3(0, 4.9, 3.4),
    new THREE.Vector3(0, 2.9, 5.3),
    new THREE.Vector3(0, 0, 5.6),
  ];
  const archCurve = new THREE.CatmullRomCurve3(archPts);
  const archFrameGeo = new THREE.TubeGeometry(archCurve, 32, 0.11, 6, false);
  const archNeonGeo = new THREE.TubeGeometry(archCurve, 32, 0.042, 6, false);
  const reflStripGeo = new THREE.PlaneGeometry(0.45, 10.6);
  reflStripGeo.rotateX(-Math.PI / 2);

  const archFrameMat = new THREE.MeshStandardMaterial({
    color: 0x101726,
    metalness: 0.82,
    roughness: 0.24,
  });
  const archNeonMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.9,
  });
  const floorReflectionMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const archFrameInst = new THREE.InstancedMesh(archFrameGeo, archFrameMat, ARCH_COUNT);
  const archNeonInst = new THREE.InstancedMesh(archNeonGeo, archNeonMat, ARCH_COUNT);
  const archReflInst = new THREE.InstancedMesh(reflStripGeo, floorReflectionMat, ARCH_COUNT);
  archFrameInst.frustumCulled = false;
  archNeonInst.frustumCulled = false;
  archReflInst.frustumCulled = false;

  const archXPositions = new Float32Array(ARCH_COUNT);
  const cLime = new THREE.Color(0x84cc16);
  const cCyan = new THREE.Color(0x38bdf8);
  const cCobalt = new THREE.Color(0x60a5fa);
  const tempMat = new THREE.Matrix4();

  for (let i = 0; i < ARCH_COUNT; i += 1) {
    const x = 24 - i * ARCH_SPACING_M;
    archXPositions[i] = x;
    tempMat.makeTranslation(x, 0, 0);
    archFrameInst.setMatrixAt(i, tempMat);
    tempMat.makeTranslation(x + 0.09, 0, 0);
    archNeonInst.setMatrixAt(i, tempMat);
    archNeonInst.setColorAt(i, i % 4 === 0 ? cLime : i % 2 === 0 ? cCyan : cCobalt);
    tempMat.makeTranslation(x, 0.012, 0);
    archReflInst.setMatrixAt(i, tempMat);
  }
  archFrameInst.instanceMatrix.needsUpdate = true;
  archNeonInst.instanceMatrix.needsUpdate = true;
  if (archNeonInst.instanceColor) archNeonInst.instanceColor.needsUpdate = true;
  archReflInst.instanceMatrix.needsUpdate = true;
  root.add(archFrameInst, archNeonInst, archReflInst);

  // 3) Batched Roadside 800V Energy Pylons (2 InstancedMeshes instead of 72 Meshes!)
  const pylonBodyL = new THREE.BoxGeometry(0.14, 1.85, 0.18);
  pylonBodyL.rotateX(0.14);
  pylonBodyL.translate(0, 0.92, -5.28);
  const pylonBodyR = new THREE.BoxGeometry(0.14, 1.85, 0.18);
  pylonBodyR.rotateX(-0.14);
  pylonBodyR.translate(0, 0.92, 5.28);
  const pylonRowBodyGeo = mergeStaticGeometries([pylonBodyL, pylonBodyR], true);

  const pylonTipL = new THREE.BoxGeometry(0.16, 0.34, 0.2);
  pylonTipL.rotateX(0.14);
  pylonTipL.translate(0, 1.82, -5.15);
  const pylonTipR = new THREE.BoxGeometry(0.16, 0.34, 0.2);
  pylonTipR.rotateX(-0.14);
  pylonTipR.translate(0, 1.82, 5.15);
  const pylonRowTipGeo = mergeStaticGeometries([pylonTipL, pylonTipR], true);

  const pylonBodyMat = new THREE.MeshStandardMaterial({
    color: 0x162033,
    metalness: 0.78,
    roughness: 0.28,
  });
  const pylonTipMat = new THREE.MeshBasicMaterial({ color: 0xffffff });

  const pylonBodyInst = new THREE.InstancedMesh(pylonRowBodyGeo, pylonBodyMat, PYLON_ROW_COUNT);
  const pylonTipInst = new THREE.InstancedMesh(pylonRowTipGeo, pylonTipMat, PYLON_ROW_COUNT);
  pylonBodyInst.frustumCulled = false;
  pylonTipInst.frustumCulled = false;

  const pylonXPositions = new Float32Array(PYLON_ROW_COUNT);
  const pCyan = new THREE.Color(0x22d3ee);
  const pLime = new THREE.Color(0xa3e635);
  for (let i = 0; i < PYLON_ROW_COUNT; i += 1) {
    const x = 22 - i * PYLON_SPACING_M;
    pylonXPositions[i] = x;
    tempMat.makeTranslation(x, 0, 0);
    pylonBodyInst.setMatrixAt(i, tempMat);
    pylonTipInst.setMatrixAt(i, tempMat);
    pylonTipInst.setColorAt(i, i % 3 === 0 ? pLime : pCyan);
  }
  pylonBodyInst.instanceMatrix.needsUpdate = true;
  pylonTipInst.instanceMatrix.needsUpdate = true;
  if (pylonTipInst.instanceColor) pylonTipInst.instanceColor.needsUpdate = true;
  root.add(pylonBodyInst, pylonTipInst);

  // 4) Glowing Distance Gantry Markers (100m / 200m / 300m / 400m FINISH)
  interface DistanceMarkerObj {
    distanceM: number;
    group: THREE.Group;
  }
  const distanceMarkers: DistanceMarkerObj[] = [];
  const markerSpecs: Array<{ dist: number; label: string; sub: string; accent: string; finish: boolean }> = [
    { dist: 100, label: '100M', sub: 'SECTOR 01 · ACCEL ZONE', accent: '#38bdf8', finish: false },
    { dist: 200, label: '200M', sub: 'HALF-TRACK SPLIT', accent: '#22d3ee', finish: false },
    { dist: 300, label: '300M', sub: 'HIGH-SPEED TRAP', accent: '#60a5fa', finish: false },
    { dist: 400, label: '400M FINISH', sub: 'QUARTER-MILE GATE', accent: '#84cc16', finish: true },
  ];

  markerSpecs.forEach((ms) => {
    const g = new THREE.Group();
    const signTex = createDistanceSignTexture(ms.label, ms.sub, ms.accent, ms.finish);
    if (signTex) disposableTextures.push(signTex);

    const signMat = new THREE.MeshBasicMaterial({
      map: signTex ?? undefined,
      color: 0xffffff,
      side: THREE.DoubleSide,
    });
    const signBoard = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.32), signMat);
    signBoard.rotation.y = Math.PI / 2;
    signBoard.position.set(0, 4.35, 0);
    g.add(signBoard);

    const roadLineMat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(ms.accent),
      transparent: true,
      opacity: ms.finish ? 0.92 : 0.62,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const roadLine = new THREE.Mesh(
      new THREE.PlaneGeometry(ms.finish ? 0.85 : 0.32, 9.0),
      roadLineMat,
    );
    roadLine.rotation.x = -Math.PI / 2;
    roadLine.position.y = 0.018;
    g.add(roadLine);

    g.visible = false;
    root.add(g);
    distanceMarkers.push({ distanceM: ms.dist, group: g });
  });

  // 5) Distant Midnight Metropolis Horizon Skyline
  const skylineTex = createSkylineTexture();
  if (skylineTex) disposableTextures.push(skylineTex);
  const skylineMat = new THREE.MeshBasicMaterial({
    map: skylineTex ?? undefined,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    fog: false,
  });
  const skylinePlane = new THREE.Mesh(new THREE.PlaneGeometry(170, 38), skylineMat);
  skylinePlane.rotation.y = Math.PI / 2;
  skylinePlane.position.set(-165, 16.5, 0);
  root.add(skylinePlane);

  // 6) Batched High-Speed 3D Slipstream Speed-Streaks (1 InstancedMesh instead of 72 Meshes!)
  const streakCount = 64;
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streakGeo = new THREE.BoxGeometry(1.0, 0.016, 0.016);
  const streakInst = new THREE.InstancedMesh(streakGeo, streakMat, streakCount);
  streakInst.frustumCulled = false;
  streakInst.visible = false;

  const streakX = new Float32Array(streakCount);
  const streakY = new Float32Array(streakCount);
  const streakZ = new Float32Array(streakCount);
  const streakSpeedFactor = new Float32Array(streakCount);

  let sSeed = 9191;
  const sRand = () => {
    sSeed = (sSeed * 16807) % 2147483647;
    return (sSeed - 1) / 2147483646;
  };
  for (let i = 0; i < streakCount; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    streakZ[i] = side * (1.55 + sRand() * 3.6);
    streakY[i] = 0.28 + sRand() * 3.4;
    streakX[i] = -48 + sRand() * 62;
    streakSpeedFactor[i] = 1.15 + sRand() * 0.55;
  }
  root.add(streakInst);

  // 7) Live 3D Cyan Hologram Ghost Rival Hypercar
  const ghost = createHologramGhostCarGroup();
  root.add(ghost.group);

  let ghostWheelRot = 0;
  const wheelDummy = new THREE.Object3D();
  const streakScale = new THREE.Vector3(1, 1, 1);
  const streakQuat = new THREE.Quaternion();
  const streakPos = new THREE.Vector3();
  const rivalColor = new THREE.Color();
  const whiteColor = new THREE.Color(0xffffff);

  const update = (
    state: DrivePhysicsState,
    dtSec: number,
    elapsed: number,
    rivalAccentHex: string,
    isDriveMode: boolean,
    headlightsOn = true,
  ) => {
    root.visible = isDriveMode;
    if (!isDriveMode) return;

    const speedMs = state.speedMs;
    const speedKmh = state.speedKmh;

    // Sync WetAsphaltMidnightGLSL uniforms
    roadMat.uniforms.uTime.value = elapsed;
    roadMat.uniforms.uScrollOffset.value = state.distanceM / ROAD_TILE_LENGTH_M;
    roadMat.uniforms.uSpeedKmh.value = speedKmh;
    roadMat.uniforms.uHeadlightGlow.value = headlightsOn ? 1.0 : 0.15;
    roadMat.uniforms.uBrakeFlare.value = state.brakeLightsOn ? 1.0 : 0.0;

    // Scroll instanced architectural neon light arches
    const totalArchSpan = ARCH_COUNT * ARCH_SPACING_M;
    for (let i = 0; i < ARCH_COUNT; i += 1) {
      let x = archXPositions[i] + speedMs * dtSec;
      if (x > 26) x -= totalArchSpan;
      archXPositions[i] = x;

      tempMat.makeTranslation(x, 0, 0);
      archFrameInst.setMatrixAt(i, tempMat);
      tempMat.makeTranslation(x + 0.09, 0, 0);
      archNeonInst.setMatrixAt(i, tempMat);
      tempMat.makeTranslation(x, 0.012, 0);
      archReflInst.setMatrixAt(i, tempMat);
    }
    archFrameInst.instanceMatrix.needsUpdate = true;
    archNeonInst.instanceMatrix.needsUpdate = true;
    archReflInst.instanceMatrix.needsUpdate = true;

    const hyperBoost = Math.max(0, (speedKmh - 160) / 160);
    archNeonMat.opacity = 0.78 + hyperBoost * 0.22;
    floorReflectionMat.opacity = 0.14 + hyperBoost * 0.14;

    // Scroll instanced roadside energy pylons
    const totalPylonSpan = PYLON_ROW_COUNT * PYLON_SPACING_M;
    for (let i = 0; i < PYLON_ROW_COUNT; i += 1) {
      let x = pylonXPositions[i] + speedMs * dtSec;
      if (x > 24) x -= totalPylonSpan;
      pylonXPositions[i] = x;
      tempMat.makeTranslation(x, 0, 0);
      pylonBodyInst.setMatrixAt(i, tempMat);
      pylonTipInst.setMatrixAt(i, tempMat);
    }
    pylonBodyInst.instanceMatrix.needsUpdate = true;
    pylonTipInst.instanceMatrix.needsUpdate = true;

    // Position 100m / 200m / 300m / 400m FINISH gantries
    const refDistM =
      state.racePhase === 'free'
        ? state.distanceM % 400
        : state.racePlayerDistanceM;

    for (let i = 0; i < distanceMarkers.length; i += 1) {
      const dm = distanceMarkers[i];
      let deltaAhead = dm.distanceM - refDistM;
      if (state.racePhase === 'free' && deltaAhead < -28) {
        deltaAhead += 400;
      }
      const xPos = -deltaAhead;
      dm.group.position.x = xPos;
      dm.group.visible = xPos > -165 && xPos < 26;
    }

    // High-speed 3D slipstream streaks (> 55 km/h)
    const streakNorm = Math.max(0, Math.min(1, (speedKmh - 55) / 225));
    streakInst.visible = streakNorm > 0.01;
    if (streakInst.visible) {
      streakMat.opacity = streakNorm * 0.68;
      streakScale.set(0.9 + streakNorm * 5.2, 1, 1);
      for (let i = 0; i < streakCount; i += 1) {
        let x = streakX[i] + Math.max(22, speedMs * 1.48) * streakSpeedFactor[i] * dtSec;
        if (x > 16) x -= 64;
        streakX[i] = x;
        streakPos.set(x, streakY[i], streakZ[i]);
        tempMat.compose(streakPos, streakQuat, streakScale);
        streakInst.setMatrixAt(i, tempMat);
      }
      streakInst.instanceMatrix.needsUpdate = true;
    }

    // Hologram Ghost Rival positioning & live animation
    const showGhost = state.racePhase !== 'free';
    ghost.group.visible = showGhost;
    if (showGhost) {
      const ghostX = Math.max(-135, Math.min(35, state.raceDeltaM));
      ghost.group.position.set(ghostX, 0, GHOST_LANE_Z);

      rivalColor.set(rivalAccentHex);
      ghost.shellMat.color.copy(rivalColor);
      ghost.shellMat.opacity = 0.28 + Math.sin(elapsed * 5.2) * 0.06;
      ghost.wireMat.color.copy(rivalColor).lerp(whiteColor, 0.48);
      ghost.trailMat.color.copy(rivalColor);
      ghost.trailMat.opacity = 0.58 + Math.min(0.4, state.raceGhostSpeedKmh / 260);

      const ghostLaunching =
        state.racePhase === 'racing' &&
        state.raceGhostSpeedKmh > 2 &&
        state.raceGhostSpeedKmh < 240;
      const targetGhostPitch = ghostLaunching ? -0.028 : 0;
      ghost.group.rotation.z += (targetGhostPitch - ghost.group.rotation.z) * (1 - Math.exp(-8 * dtSec));

      ghostWheelRot += ((state.raceGhostSpeedKmh / 3.6) / 0.365) * dtSec;
      for (let i = 0; i < ghost.wheelPositions.length; i += 1) {
        const [wx, wy, wz] = ghost.wheelPositions[i];
        wheelDummy.position.set(wx, wy, wz);
        wheelDummy.rotation.set(0, 0, ghostWheelRot);
        wheelDummy.updateMatrix();
        ghost.wheelInst.setMatrixAt(i, wheelDummy.matrix);
      }
      ghost.wheelInst.instanceMatrix.needsUpdate = true;

      ghost.beaconGroup.rotation.y += dtSec * 2.6;
      ghost.beaconGroup.position.y = 1.85 + Math.sin(elapsed * 4.0) * 0.08;
    }
  };

  const dispose = () => {
    disposableTextures.forEach((tex) => tex.dispose());
    root.traverse((obj) => {
      if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments) {
        obj.geometry.dispose();
        if (Array.isArray(obj.material)) {
          obj.material.forEach((m) => m.dispose());
        } else {
          obj.material.dispose();
        }
      }
    });
  };

  return { root, ghostGroup: ghost.group, update, dispose };
}
