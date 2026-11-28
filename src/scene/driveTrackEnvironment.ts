import * as THREE from 'three';
import type { DrivePhysicsState } from '../types/velox';
import {
  createLoftedCanopyGeometry,
  createLoftedMonocoqueGeometry,
  getHypercarSculptMetrics,
} from './hypercarSculpt';

export interface DriveTrackController {
  root: THREE.Group;
  ghostGroup: THREE.Group;
  update: (
    state: DrivePhysicsState,
    dtSec: number,
    elapsed: number,
    rivalAccentHex: string,
    isDriveMode: boolean,
  ) => void;
  dispose: () => void;
}

const ROAD_TILE_LENGTH_M = 20;
const ARCH_SPACING_M = 18;
const ARCH_COUNT = 12;
const PYLON_SPACING_M = 11;
const PYLON_COUNT = 18;
const GHOST_LANE_Z = -2.65;

function createWetAsphaltTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 1024;
  const h = 1024;

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Deep moody midnight wet-asphalt base (#060a12 -> #0d1524) — 100% immune to whiteout glare!
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0.0, '#04070e');
  baseGrad.addColorStop(0.18, '#080d17');
  baseGrad.addColorStop(0.5, '#0d1524');
  baseGrad.addColorStop(0.82, '#080d17');
  baseGrad.addColorStop(1.0, '#04070e');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  let seed = 4242;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  // Fine damp wet-asphalt micro-grain & subtle longitudinal rain-slick cobalt reflections
  for (let i = 0; i < 1800; i += 1) {
    const x = rand() * w;
    const y = rand() * h;
    const len = 14 + rand() * 92;
    const roll = rand();
    if (roll > 0.72) {
      ctx.fillStyle = `rgba(56, 189, 248, ${(0.024 + rand() * 0.042).toFixed(3)})`;
    } else if (roll > 0.45) {
      ctx.fillStyle = `rgba(37, 99, 235, ${(0.03 + rand() * 0.045).toFixed(3)})`;
    } else {
      ctx.fillStyle = `rgba(2, 4, 10, ${(0.3 + rand() * 0.35).toFixed(3)})`;
    }
    ctx.fillRect(x, y, len, 1.2 + rand() * 2.2);
  }

  // Subtle rain-slick longitudinal wet tire-track sheen inside all 3 highway lanes
  const laneCentersY = [h * 0.315, h * 0.5, h * 0.685];
  laneCentersY.forEach((cy) => {
    [-34, 34].forEach((offset) => {
      const sheen = ctx.createLinearGradient(0, cy + offset - 18, 0, cy + offset + 18);
      sheen.addColorStop(0, 'rgba(30, 64, 118, 0)');
      sheen.addColorStop(0.5, 'rgba(56, 189, 248, 0.095)');
      sheen.addColorStop(1, 'rgba(30, 64, 118, 0)');
      ctx.fillStyle = sheen;
      ctx.fillRect(0, cy + offset - 18, w, 36);
    });
  });

  // Delicate holographic cyan shimmer lane hint on right Ghost racing lane
  const ghostGrad = ctx.createLinearGradient(0, h * 0.22, 0, h * 0.4);
  ghostGrad.addColorStop(0, 'rgba(34, 211, 238, 0.01)');
  ghostGrad.addColorStop(0.5, 'rgba(34, 211, 238, 0.07)');
  ghostGrad.addColorStop(1, 'rgba(34, 211, 238, 0.01)');
  ctx.fillStyle = ghostGrad;
  ctx.fillRect(0, h * 0.22, w, h * 0.18);

  // Outer continuous luminous cobalt-cyan & kinetic-lime highway edge guide strips
  [
    { y: h * 0.21, outer: 'rgba(34, 211, 238, 0.38)', core: '#67e8f9' },
    { y: h * 0.79, outer: 'rgba(132, 204, 22, 0.34)', core: '#bef264' },
  ].forEach(({ y, outer, core }) => {
    ctx.fillStyle = outer;
    ctx.fillRect(0, y - 10, w, 20);
    ctx.fillStyle = core;
    ctx.fillRect(0, y - 2.6, w, 5.2);
  });

  // Crisp neon cyan/white dashed 3-lane highway dividers
  [h * 0.405, h * 0.595].forEach((divY) => {
    const dashCount = 4;
    const segW = w / dashCount;
    for (let i = 0; i < dashCount; i += 1) {
      const startX = i * segW + 26;
      const dashLen = segW * 0.44;
      ctx.fillStyle = 'rgba(34, 211, 238, 0.32)';
      ctx.fillRect(startX - 5, divY - 7, dashLen + 10, 14);
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(startX, divY - 2.4, dashLen, 4.8);
    }
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.repeat.set(240 / ROAD_TILE_LENGTH_M, 1);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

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

  // Outer glowing border
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 504, 120);

  if (isFinish) {
    // Crisp motorsport checker accents on left and right edges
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

  // Subtle midnight horizon atmospheric glow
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

  // Architectural glass towers silhouette
  let x = 0;
  while (x < w) {
    const bw = 18 + Math.floor(rand() * 38);
    const bh = 32 + Math.floor(rand() * 145);
    const y = h - bh;

    ctx.fillStyle = '#070d1c';
    ctx.fillRect(x, y, bw - 3, bh);

    // Subtle tower crown accent
    if (bh > 110) {
      ctx.fillStyle = rand() > 0.4 ? 'rgba(56, 189, 248, 0.65)' : 'rgba(132, 204, 22, 0.55)';
      ctx.fillRect(x + 2, y, bw - 7, 2);
    }

    // Delicate lit window ribbons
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
  wheelRings: THREE.Mesh[];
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
  const bodyShell = new THREE.Mesh(monocoqueGeo, shellMat);
  group.add(bodyShell);

  const bodyWire = new THREE.LineSegments(new THREE.EdgesGeometry(monocoqueGeo, 14), wireMat);
  group.add(bodyWire);

  const canopyGeo = createLoftedCanopyGeometry('gt9');
  const canopyShell = new THREE.Mesh(canopyGeo, shellMat);
  group.add(canopyShell);

  const canopyWire = new THREE.LineSegments(new THREE.EdgesGeometry(canopyGeo, 16), wireMat);
  group.add(canopyWire);

  // Holographic glowing 4 wheels
  const wheelRings: THREE.Mesh[] = [];
  const wheelMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.82,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const wheelPositions: Array<[number, number]> = [
    [-m.wheelbaseHalf, m.frontTrackHalf],
    [-m.wheelbaseHalf, -m.frontTrackHalf],
    [m.wheelbaseHalf, m.rearTrackHalf],
    [m.wheelbaseHalf, -m.rearTrackHalf],
  ];

  wheelPositions.forEach(([wx, wz]) => {
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(m.tireRadius * 0.86, 0.045, 8, 28),
      wheelMat,
    );
    ring.position.set(wx, m.tireRadius, wz);
    group.add(ring);
    wheelRings.push(ring);
  });

  // Luminous rear hologram lightblade & twin aerodynamic cyan slipstream ribbons
  const trailMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.62,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const rearBlade = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.055, m.rearHaunchHalfWidth * 1.8), trailMat);
  rearBlade.position.set(m.halfLen, m.rearLightY, 0);
  group.add(rearBlade);

  [-m.rearHaunchHalfWidth * 0.72, m.rearHaunchHalfWidth * 0.72].forEach((zOff) => {
    const ribbonGeo = new THREE.PlaneGeometry(4.2, 0.14);
    const ribbon = new THREE.Mesh(ribbonGeo, trailMat);
    ribbon.position.set(m.halfLen + 2.15, m.rearLightY, zOff);
    group.add(ribbon);
  });

  // Soft glowing holographic underbody floor projection ring
  const floorGlowGeo = new THREE.PlaneGeometry(m.halfLen * 2.3, m.rearHaunchHalfWidth * 2.5);
  floorGlowGeo.rotateX(-Math.PI / 2);
  const floorGlowMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
    transparent: true,
    opacity: 0.24,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const floorGlow = new THREE.Mesh(floorGlowGeo, floorGlowMat);
  floorGlow.position.y = 0.025;
  group.add(floorGlow);

  // Floating holographic diamond chevron beacon above canopy for instant track readability
  const beaconGroup = new THREE.Group();
  beaconGroup.position.set(0.15, m.canopyPeakY + 0.56, 0);
  const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(0.14, 0), trailMat);
  diamond.scale.set(0.85, 1.35, 0.85);
  beaconGroup.add(diamond);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.2, 0.24, 24), trailMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -0.18;
  beaconGroup.add(ring);
  group.add(beaconGroup);

  group.position.set(0, 0, GHOST_LANE_Z);
  group.visible = false;

  return { group, shellMat, wireMat, trailMat, wheelRings, beaconGroup };
}

export function createDriveTrackEnvironment(): DriveTrackController {
  const root = new THREE.Group();
  root.visible = false;

  const disposableTextures: THREE.Texture[] = [];

  // 1) Deep Midnight Wet-Asphalt 3-Lane Highway (art-directed obsidian wet tarmac — ZERO directional whiteout!)
  const roadTex = createWetAsphaltTexture();
  if (roadTex) disposableTextures.push(roadTex);

  const roadGeo = new THREE.PlaneGeometry(240, 14.4);
  roadGeo.rotateX(-Math.PI / 2);
  const roadMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    map: roadTex ?? undefined,
    fog: true,
  });
  const roadMesh = new THREE.Mesh(roadGeo, roadMat);
  roadMesh.position.set(-60, 0.002, 0);
  root.add(roadMesh);

  // Outer deep midnight apron shoulders extending seamlessly into indigo fog
  const apronMat = new THREE.MeshBasicMaterial({
    color: 0x04070e,
    fog: true,
  });
  [-1, 1].forEach((side) => {
    const apronGeo = new THREE.PlaneGeometry(240, 26);
    apronGeo.rotateX(-Math.PI / 2);
    const apron = new THREE.Mesh(apronGeo, apronMat);
    apron.position.set(-60, -0.02, side * 20.2);
    root.add(apron);
  });

  // Continuous sleek roadside aerodynamic guardrails + glowing cobalt guide strips
  const railMetalMat = new THREE.MeshStandardMaterial({
    color: 0x151e30,
    metalness: 0.78,
    roughness: 0.3,
  });
  const railLedMat = new THREE.MeshBasicMaterial({
    color: 0x3b82f6,
    transparent: true,
    opacity: 0.85,
  });
  [-1, 1].forEach((side) => {
    const barrier = new THREE.Mesh(new THREE.BoxGeometry(240, 0.58, 0.24), railMetalMat);
    barrier.position.set(-60, 0.29, side * 4.75);
    root.add(barrier);

    const ledStrip = new THREE.Mesh(new THREE.BoxGeometry(240, 0.05, 0.06), railLedMat);
    ledStrip.position.set(-60, 0.42, side * 4.6);
    root.add(ledStrip);
  });

  // 2) Sweeping Architectural Neon Light-Arches (scrolling pool)
  const archFrameMat = new THREE.MeshStandardMaterial({
    color: 0x101726,
    metalness: 0.82,
    roughness: 0.24,
  });
  const archCyanMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
  });
  const archCobaltMat = new THREE.MeshBasicMaterial({
    color: 0x60a5fa,
    transparent: true,
    opacity: 0.88,
  });
  const archLimeMat = new THREE.MeshBasicMaterial({
    color: 0x84cc16,
    transparent: true,
    opacity: 0.86,
  });
  const floorReflectionMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.16,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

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
  const archFrameGeo = new THREE.TubeGeometry(archCurve, 40, 0.11, 8, false);
  const archNeonGeo = new THREE.TubeGeometry(archCurve, 40, 0.042, 8, false);
  const reflStripGeo = new THREE.PlaneGeometry(0.45, 10.6);
  reflStripGeo.rotateX(-Math.PI / 2);

  const arches: THREE.Group[] = [];
  for (let i = 0; i < ARCH_COUNT; i += 1) {
    const archGroup = new THREE.Group();
    const frame = new THREE.Mesh(archFrameGeo, archFrameMat);
    archGroup.add(frame);

    const neonMat = i % 4 === 0 ? archLimeMat : i % 2 === 0 ? archCyanMat : archCobaltMat;
    const neon = new THREE.Mesh(archNeonGeo, neonMat);
    neon.position.x = 0.09;
    archGroup.add(neon);

    // Wet-asphalt specular arch light reflection band right across road
    const refl = new THREE.Mesh(reflStripGeo, floorReflectionMat);
    refl.position.y = 0.012;
    archGroup.add(refl);

    archGroup.position.x = 24 - i * ARCH_SPACING_M;
    root.add(archGroup);
    arches.push(archGroup);
  }

  // 3) Roadside Sculpted 800V Energy Pylons (scrolling pool)
  const pylonBodyGeo = new THREE.BoxGeometry(0.14, 1.85, 0.18);
  const pylonTipGeo = new THREE.BoxGeometry(0.16, 0.34, 0.2);
  const pylonBodyMat = new THREE.MeshStandardMaterial({
    color: 0x162033,
    metalness: 0.78,
    roughness: 0.28,
  });
  const pylonTipMat = new THREE.MeshBasicMaterial({
    color: 0x22d3ee,
  });
  const pylonLimeTipMat = new THREE.MeshBasicMaterial({
    color: 0xa3e635,
  });

  const pylonRows: THREE.Group[] = [];
  for (let i = 0; i < PYLON_COUNT; i += 1) {
    const row = new THREE.Group();
    const tipMat = i % 3 === 0 ? pylonLimeTipMat : pylonTipMat;
    [-1, 1].forEach((side) => {
      const post = new THREE.Mesh(pylonBodyGeo, pylonBodyMat);
      post.position.set(0, 0.92, side * 5.28);
      post.rotation.x = side * -0.14;
      row.add(post);

      const tip = new THREE.Mesh(pylonTipGeo, tipMat);
      tip.position.set(0, 1.82, side * 5.15);
      tip.rotation.x = side * -0.14;
      row.add(tip);
    });
    row.position.x = 22 - i * PYLON_SPACING_M;
    root.add(row);
    pylonRows.push(row);
  }

  // 4) Glowing Distance Gantry Markers (100m / 200m / 300m / 400m FINISH)
  interface DistanceMarkerObj {
    distanceM: number;
    group: THREE.Group;
  }
  const distanceMarkers: DistanceMarkerObj[] = [];
  const markerSpecs: Array<{ dist: number; label: string; sub: string; accent: string; finish: boolean }> = [
    { dist: 100, label: '100M', sub: 'SECTOR 01 • ACCEL ZONE', accent: '#38bdf8', finish: false },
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

    // Luminous road strip across all 3 lanes at exact meter line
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

  // 6) High-Speed 3D Slipstream Speed-Streak Particles (visceral velocity immersion > 55 km/h)
  const streakCount = 72;
  const streakGroup = new THREE.Group();
  const streakMat = new THREE.MeshBasicMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const streakGeo = new THREE.BoxGeometry(1.0, 0.016, 0.016);
  interface StreakItem {
    mesh: THREE.Mesh;
    speedFactor: number;
  }
  const streaks: StreakItem[] = [];
  let sSeed = 9191;
  const sRand = () => {
    sSeed = (sSeed * 16807) % 2147483647;
    return (sSeed - 1) / 2147483646;
  };
  for (let i = 0; i < streakCount; i += 1) {
    const mesh = new THREE.Mesh(streakGeo, streakMat);
    const side = i % 2 === 0 ? 1 : -1;
    // Keep center windshield corridor clear while surrounding the car in high-speed rush!
    const zBand = side * (1.55 + sRand() * 3.6);
    const yBand = 0.28 + sRand() * 3.4;
    const xPos = -48 + sRand() * 62;
    mesh.position.set(xPos, yBand, zBand);
    streakGroup.add(mesh);
    streaks.push({ mesh, speedFactor: 1.15 + sRand() * 0.55 });
  }
  root.add(streakGroup);

  // 7) Live 3D Cyan Hologram Ghost Rival Hypercar
  const ghost = createHologramGhostCarGroup();
  root.add(ghost.group);

  const update = (
    state: DrivePhysicsState,
    dtSec: number,
    elapsed: number,
    rivalAccentHex: string,
    isDriveMode: boolean,
  ) => {
    root.visible = isDriveMode;
    if (!isDriveMode) return;

    const speedMs = state.speedMs;
    const speedKmh = state.speedKmh;

    // Scroll deep midnight wet-asphalt texture seamlessly along road
    if (roadTex) {
      roadTex.offset.x = -((state.distanceM / ROAD_TILE_LENGTH_M) % 1);
    }

    // Scroll architectural neon light arches toward +X
    const totalArchSpan = ARCH_COUNT * ARCH_SPACING_M;
    for (let i = 0; i < arches.length; i += 1) {
      const a = arches[i];
      a.position.x += speedMs * dtSec;
      if (a.position.x > 26) {
        a.position.x -= totalArchSpan;
      }
    }

    // Subtle intensity boost above 200 km/h for tunnel-vision speed rush
    const hyperBoost = Math.max(0, (speedKmh - 160) / 160);
    archCyanMat.opacity = 0.78 + hyperBoost * 0.22;
    floorReflectionMat.opacity = 0.14 + hyperBoost * 0.14;

    // Scroll roadside energy pylons
    const totalPylonSpan = PYLON_COUNT * PYLON_SPACING_M;
    for (let i = 0; i < pylonRows.length; i += 1) {
      const p = pylonRows[i];
      p.position.x += speedMs * dtSec;
      if (p.position.x > 24) {
        p.position.x -= totalPylonSpan;
      }
    }

    // Position 100m / 200m / 300m / 400m FINISH gantries cleanly along the highway
    const refDistM =
      state.racePhase === 'free'
        ? state.distanceM % 400
        : state.racePlayerDistanceM;

    distanceMarkers.forEach(({ distanceM, group }) => {
      let deltaAhead = distanceM - refDistM;
      if (state.racePhase === 'free' && deltaAhead < -28) {
        deltaAhead += 400;
      }
      const xPos = -deltaAhead;
      group.position.x = xPos;
      group.visible = xPos > -165 && xPos < 26;
    });

    // High-speed 3D slipstream streaks (> 55 km/h)
    const streakNorm = Math.max(0, Math.min(1, (speedKmh - 55) / 225));
    streakGroup.visible = streakNorm > 0.01;
    if (streakGroup.visible) {
      streakMat.opacity = streakNorm * 0.68;
      const lenScale = 0.9 + streakNorm * 5.2;
      for (let i = 0; i < streaks.length; i += 1) {
        const s = streaks[i];
        s.mesh.scale.x = lenScale;
        s.mesh.position.x += Math.max(22, speedMs * 1.48) * s.speedFactor * dtSec;
        if (s.mesh.position.x > 16) {
          s.mesh.position.x -= 64;
        }
      }
    }

    // Hologram Ghost Rival positioning & live animation
    const showGhost = state.racePhase !== 'free';
    ghost.group.visible = showGhost;
    if (showGhost) {
      // raceDeltaM = playerDistance - ghostDistance:
      // negative => ghost is AHEAD => negative X; positive => ghost is BEHIND => positive X
      const ghostX = Math.max(-135, Math.min(35, state.raceDeltaM));
      ghost.group.position.set(ghostX, 0, GHOST_LANE_Z);

      // Vibrant holographic shimmer & rival color sync
      const col = new THREE.Color(rivalAccentHex);
      ghost.shellMat.color.copy(col);
      ghost.shellMat.opacity = 0.28 + Math.sin(elapsed * 5.2) * 0.06;
      ghost.wireMat.color.copy(col).lerp(new THREE.Color(0xffffff), 0.48);
      ghost.trailMat.color.copy(col);
      ghost.trailMat.opacity = 0.58 + Math.min(0.4, state.raceGhostSpeedKmh / 260);

      // Ghost launch pitch squat + wheel spin
      const ghostLaunching = state.racePhase === 'racing' && state.raceGhostSpeedKmh > 2 && state.raceGhostSpeedKmh < 240;
      const targetGhostPitch = ghostLaunching ? -0.028 : 0;
      ghost.group.rotation.z += (targetGhostPitch - ghost.group.rotation.z) * (1 - Math.exp(-8 * dtSec));

      const ghostWheelStep = ((state.raceGhostSpeedKmh / 3.6) / 0.365) * dtSec;
      ghost.wheelRings.forEach((w) => {
        w.rotation.z += ghostWheelStep;
      });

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
