import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { CameraPreset, ComputedBuildSpec, Language, ThemeMode } from '../types/velox';
import { EvStudioBlueprint } from './EvStudioBlueprint';

interface EvStage3DProps {
  spec: ComputedBuildSpec;
  theme: ThemeMode;
  lang: Language;
  cameraPreset: CameraPreset;
  autoRotate: boolean;
}

interface OrbitState {
  targetYaw: number;
  targetPitch: number;
  targetRadius: number;
  currentYaw: number;
  currentPitch: number;
  currentRadius: number;
  dragging: boolean;
  lastX: number;
  lastY: number;
}

// Front nose is along -X; negative yaw places camera in front-3/4 hero perspective
const CAMERA_PRESETS: Record<CameraPreset, { yaw: number; pitch: number; radius: number }> = {
  hero: { yaw: -0.76, pitch: 0.24, radius: 5.95 },
  side: { yaw: 0.0, pitch: 0.14, radius: 6.15 },
  top: { yaw: -0.42, pitch: 1.16, radius: 6.7 },
  rear: { yaw: 2.38, pitch: 0.24, radius: 6.0 },
};

/**
 * Lower sculpted body shell (beltline, hood, muscular rear haunches) — leaves
 * the upper greenhouse free for the contrasting panoramic glass canopy & pillars.
 */
function createLowerBodyShape(modelId: ComputedBuildSpec['model']['id']): THREE.Shape {
  const s = new THREE.Shape();
  if (modelId === 'crossx') {
    // Athletic Performance Electric SUV lower hull
    s.moveTo(-2.36, 0.34);
    s.bezierCurveTo(-2.4, 0.62, -2.26, 0.84, -1.96, 0.92);
    s.bezierCurveTo(-1.66, 0.99, -1.32, 1.02, -1.04, 1.04);
    s.lineTo(1.52, 1.08);
    s.bezierCurveTo(1.94, 1.08, 2.24, 0.96, 2.34, 0.72);
    s.lineTo(2.36, 0.36);
    s.lineTo(-2.36, 0.34);
  } else if (modelId === 'urbans') {
    // Compact Electric Sportback lower hull
    s.moveTo(-2.14, 0.3);
    s.bezierCurveTo(-2.18, 0.54, -2.02, 0.74, -1.7, 0.82);
    s.bezierCurveTo(-1.4, 0.89, -1.12, 0.92, -0.84, 0.93);
    s.lineTo(1.42, 0.97);
    s.bezierCurveTo(1.82, 0.96, 2.08, 0.8, 2.15, 0.56);
    s.lineTo(2.14, 0.32);
    s.lineTo(-2.14, 0.3);
  } else {
    // Velox GT-9 Low-Slung Grand Tourer Fastback lower hull
    s.moveTo(-2.48, 0.26);
    s.bezierCurveTo(-2.5, 0.48, -2.32, 0.68, -1.94, 0.77);
    s.bezierCurveTo(-1.56, 0.84, -1.24, 0.86, -0.94, 0.88);
    s.lineTo(1.54, 0.94);
    s.bezierCurveTo(1.98, 0.94, 2.34, 0.78, 2.46, 0.54);
    s.lineTo(2.46, 0.28);
    s.lineTo(-2.48, 0.26);
  }
  return s;
}

/**
 * Contrasting tapered panoramic glass greenhouse sitting atop the beltline.
 */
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

/**
 * Painted aerodynamic roof arch / central spine framing the panoramic glass.
 */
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

function buildEvMeshGroup(
  spec: ComputedBuildSpec,
): { group: THREE.Group; wheelSpinners: THREE.Object3D[] } {
  const group = new THREE.Group();
  const wheelSpinners: THREE.Object3D[] = [];
  const { model, paint, rim, interior, autonomousFsd } = spec;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paint.hex),
    metalness: paint.metalness,
    roughness: paint.roughness,
    clearcoat: paint.clearcoat,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
  });

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0x0f131b,
    metalness: 0.45,
    roughness: 0.34,
  });

  const trimChromeMat = new THREE.MeshStandardMaterial({
    color: 0xcbd5e1,
    metalness: 0.9,
    roughness: 0.16,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x070b12,
    metalness: 0.25,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.02,
    reflectivity: 1.0,
    transparent: true,
    opacity: 0.92,
  });

  const interiorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(interior.swatchPrimary),
    roughness: 0.72,
    metalness: 0.1,
  });

  const frontDrlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xbfdbfe),
    emissiveIntensity: 2.8,
    roughness: 0.08,
  });

  const rearLightMat = new THREE.MeshStandardMaterial({
    color: 0xff3b3b,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 2.6,
    roughness: 0.12,
  });

  const limeAccentMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    emissive: new THREE.Color(0x84cc16),
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const bodyDepth = model.id === 'urbans' ? 1.48 : 1.62;
  const bodyHalfLen = model.id === 'gt9' ? 2.44 : model.id === 'crossx' ? 2.34 : 2.12;

  // 1) Main Sculpted Lower Body Shell (with crisp aerodynamic bevels)
  const lowerBodyGeo = new THREE.ExtrudeGeometry(createLowerBodyShape(model.id), {
    depth: bodyDepth,
    bevelEnabled: true,
    bevelThickness: 0.17,
    bevelSize: 0.1,
    bevelSegments: 7,
    curveSegments: 32,
  });
  lowerBodyGeo.translate(0, 0, -bodyDepth / 2);
  const bodyMesh = new THREE.Mesh(lowerBodyGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  group.add(bodyMesh);

  // Sculpted hood power-dome crease
  const hoodCreaseGeo = new THREE.BoxGeometry(1.15, 0.045, bodyDepth * 0.56);
  const hoodCrease = new THREE.Mesh(hoodCreaseGeo, paintMat);
  hoodCrease.position.set(-1.52, model.id === 'crossx' ? 0.98 : 0.84, 0);
  hoodCrease.rotation.z = 0.09;
  group.add(hoodCrease);

  // 2) Contrasting Tapered Panoramic Glass Greenhouse Cabin
  const canopyDepth = bodyDepth - 0.34;
  const canopyGeo = new THREE.ExtrudeGeometry(createGlassGreenhouseShape(model.id), {
    depth: canopyDepth,
    bevelEnabled: true,
    bevelThickness: 0.1,
    bevelSize: 0.045,
    bevelSegments: 5,
    curveSegments: 28,
  });
  canopyGeo.translate(0, 0, -canopyDepth / 2);
  const canopyMesh = new THREE.Mesh(canopyGeo, glassMat);
  group.add(canopyMesh);

  // Interior twin bucket seat silhouettes subtle cue matching chosen interior swatch
  [-0.28, 0.28].forEach((zOff) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.34, 0.36), interiorMat);
    seat.position.set(-0.08, model.id === 'crossx' ? 1.18 : 1.04, zOff);
    seat.rotation.z = -0.22;
    group.add(seat);
  });

  // 3) Painted Roof Arch Cantrail Spine (frames glasshouse cleanly like Polestar / Taycan)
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
  const archMesh = new THREE.Mesh(archGeo, paintMat);
  group.add(archMesh);

  // Side window metallic daylight opening accent trim (left & right)
  const trimY = model.id === 'crossx' ? 1.06 : model.id === 'urbans' ? 0.94 : 0.9;
  [-1, 1].forEach((side) => {
    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.022, 0.02), trimChromeMat);
    beltTrim.position.set(0.18, trimY, side * (bodyDepth / 2 + 0.12));
    group.add(beltTrim);

    // Sculpted side-skirt aero rocker blade
    const rocker = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.085, 0.09), carbonMat);
    rocker.position.set(0, 0.27, side * (bodyDepth / 2 + 0.14));
    group.add(rocker);
  });

  // 4) Carbon Underbody Floorpan, Front Splitter & Rear Aero Diffuser
  const underbodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(bodyHalfLen * 1.96, 0.13, bodyDepth + 0.26),
    carbonMat,
  );
  underbodyMesh.position.set(0, 0.23, 0);
  group.add(underbodyMesh);

  // Front aerodynamic intake grille fascia + carbon splitter
  const frontFascia = new THREE.Mesh(
    new THREE.BoxGeometry(0.12, 0.22, bodyDepth * 0.78),
    carbonMat,
  );
  frontFascia.position.set(-bodyHalfLen - 0.06, 0.37, 0);
  group.add(frontFascia);

  const splitter = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.045, bodyDepth + 0.3),
    carbonMat,
  );
  splitter.position.set(-bodyHalfLen + 0.04, 0.19, 0);
  group.add(splitter);

  // Rear diffuser housing & 5 vertical carbon aero strakes
  const diffuserHousing = new THREE.Mesh(
    new THREE.BoxGeometry(0.24, 0.2, bodyDepth * 0.88),
    carbonMat,
  );
  diffuserHousing.position.set(bodyHalfLen - 0.02, 0.27, 0);
  group.add(diffuserHousing);

  for (let i = -2; i <= 2; i += 1) {
    const strake = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.15, 0.028), carbonMat);
    strake.position.set(bodyHalfLen + 0.02, 0.24, i * 0.24);
    group.add(strake);
  }

  // 5) Signature Flush-Integrated Front LED Thor-Blade Headlights + Nose Bridge
  const frontLightY = model.id === 'crossx' ? 0.68 : 0.56;
  const frontLightX = model.id === 'gt9' ? -bodyHalfLen + 0.16 : -bodyHalfLen + 0.1;
  [-0.54, 0.54].forEach((zPos) => {
    // Main sleek recessed horizontal LED blade
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.042, 0.42), frontDrlMat);
    blade.position.set(frontLightX, frontLightY, zPos);
    blade.rotation.y = zPos > 0 ? -0.18 : 0.18;
    group.add(blade);

    // Subtle vertical air-curtain DRL accent recessed inside front intake
    const fang = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.028), frontDrlMat);
    fang.position.set(frontLightX + 0.06, frontLightY - 0.09, zPos + (zPos > 0 ? 0.16 : -0.16));
    group.add(fang);
  });

  // Flush illuminated Velox nose bridge strip
  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.68), frontDrlMat);
  noseBridge.position.set(frontLightX - 0.04, frontLightY - 0.008, 0);
  group.add(noseBridge);

  // 6) Full-Width Rear Crimson LED Light Bar + Subtle Active Lip Spoiler
  const rearLightY = model.id === 'crossx' ? 0.92 : 0.78;
  const rearBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.044, bodyDepth + 0.16),
    rearLightMat,
  );
  rearBar.position.set(bodyHalfLen + 0.05, rearLightY, 0);
  group.add(rearBar);

  if (model.id === 'gt9') {
    const spoiler = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.03, bodyDepth + 0.08), carbonMat);
    spoiler.position.set(bodyHalfLen - 0.16, 0.96, 0);
    spoiler.rotation.z = 0.14;
    group.add(spoiler);
  }

  // 7) Sculpted Aero Side Mirrors
  const mirrorY = model.id === 'crossx' ? 1.1 : 0.96;
  [-1, 1].forEach((side) => {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.12), carbonMat);
    stalk.position.set(-0.78, mirrorY - 0.02, side * (bodyDepth / 2 + 0.14));
    group.add(stalk);

    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.16), paintMat);
    mirrorHousing.position.set(-0.76, mirrorY, side * (bodyDepth / 2 + 0.24));
    group.add(mirrorHousing);
  });

  // 8) Roof Solid-State LiDAR Pod when Autonomous Pilot FSD is active
  if (autonomousFsd) {
    const lidarY = model.id === 'crossx' ? 1.63 : model.id === 'urbans' ? 1.44 : 1.38;
    const lidarBase = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.072, 0.42), carbonMat);
    lidarBase.position.set(-0.46, lidarY, 0);
    group.add(lidarBase);

    const lidarLens = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.032, 0.3), limeAccentMat);
    lidarLens.position.set(-0.62, lidarY + 0.005, 0);
    group.add(lidarLens);
  }

  // 9) Four Forged Aero Wheels + Wheel Arch Flares + Colored Brake Calipers
  const wheelbaseHalf = model.id === 'gt9' ? 1.48 : model.id === 'crossx' ? 1.42 : 1.32;
  const trackHalf = bodyDepth / 2 + 0.14;
  const tireRadius = model.id === 'crossx' ? 0.41 : 0.37;
  const rimRadius =
    rim.size === 21 ? tireRadius * 0.78 : rim.size === 20 ? tireRadius * 0.72 : tireRadius * 0.65;
  const tireWidth = 0.28;

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0d1015,
    roughness: 0.85,
    metalness: 0.06,
  });
  const alloyMat = new THREE.MeshStandardMaterial({
    color: rim.size === 21 ? 0xe2e8f0 : rim.size === 20 ? 0xc0cad8 : 0x9aa6b8,
    metalness: 0.92,
    roughness: 0.16,
  });
  const discMat = new THREE.MeshStandardMaterial({
    color: 0x475569,
    metalness: 0.85,
    roughness: 0.28,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(rim.caliperHex),
    emissive: new THREE.Color(rim.caliperHex),
    emissiveIntensity: 0.28,
    metalness: 0.5,
    roughness: 0.25,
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

    // Dark recessed wheel well arch ring
    const archRingGeo = new THREE.TorusGeometry(tireRadius + 0.045, 0.036, 10, 28, Math.PI);
    const archRing = new THREE.Mesh(archRingGeo, carbonMat);
    archRing.position.z = outSign * (tireWidth * 0.35);
    wheelMount.add(archRing);

    // Ventilated carbon-ceramic brake rotor (recessed cleanly behind spokes)
    const discGeo = new THREE.CylinderGeometry(rimRadius * 0.78, rimRadius * 0.78, 0.035, 24);
    discGeo.rotateX(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.z = outSign * (tireWidth * 0.22);
    wheelMount.add(disc);

    // Static multi-piston colored brake caliper (visible cleanly behind spokes)
    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.07), caliperMat);
    caliper.position.set(0.14, 0.04, outSign * (tireWidth * 0.3));
    wheelMount.add(caliper);

    const spinner = new THREE.Group();

    // Tire cylinder
    const tireGeo = new THREE.CylinderGeometry(tireRadius, tireRadius, tireWidth, 36);
    tireGeo.rotateX(Math.PI / 2);
    const tire = new THREE.Mesh(tireGeo, tireMat);
    spinner.add(tire);

    // Inner dark rim barrel (recessed behind outer face so spokes & calipers shine!)
    const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, tireWidth - 0.08, 32);
    barrelGeo.rotateX(Math.PI / 2);
    const barrel = new THREE.Mesh(barrelGeo, carbonMat);
    spinner.add(barrel);

    // Machined outer alloy lip ring
    const lipGeo = new THREE.TorusGeometry(rimRadius - 0.014, 0.022, 10, 32);
    const lip = new THREE.Mesh(lipGeo, alloyMat);
    lip.position.z = outSign * (tireWidth / 2 + 0.004);
    spinner.add(lip);

    // Precision forged radial spokes mounted flush on outer wheel face
    for (let s = 0; s < spokeCount; s += 1) {
      const angle = (s * Math.PI * 2) / spokeCount;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(rimRadius * 1.9, rim.size === 21 ? 0.024 : 0.038, 0.024),
        alloyMat,
      );
      spoke.rotation.z = angle;
      spoke.position.z = outSign * (tireWidth / 2 - 0.006);
      spinner.add(spoke);
    }

    // Center hub cap with metallic ring
    const hubGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.036, 18);
    hubGeo.rotateX(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, alloyMat);
    hub.position.z = outSign * (tireWidth / 2 + 0.002);
    spinner.add(hub);

    wheelMount.add(spinner);
    wheelSpinners.push(spinner);
    group.add(wheelMount);
  });

  // Soft studio contact shadow plane beneath chassis
  const shadowGeo = new THREE.PlaneGeometry(bodyHalfLen * 2.25, bodyDepth + 0.95);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.52,
    depthWrite: false,
  });
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.012;
  group.add(shadowPlane);

  return { group, wheelSpinners };
}

export function EvStage3D({ spec, theme, lang, cameraPreset, autoRotate }: EvStage3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const sceneRef = useRef<THREE.Scene | null>(null);
  const carContainerRef = useRef<THREE.Group | null>(null);
  const wheelSpinnersRef = useRef<THREE.Object3D[]>([]);
  const floorMatRef = useRef<THREE.MeshStandardMaterial | null>(null);
  const ringMatRef = useRef<THREE.MeshBasicMaterial | null>(null);
  const autoRotateRef = useRef(autoRotate);
  const isVisibleRef = useRef(true);

  const orbitRef = useRef<OrbitState>({
    targetYaw: CAMERA_PRESETS.hero.yaw,
    targetPitch: CAMERA_PRESETS.hero.pitch,
    targetRadius: CAMERA_PRESETS.hero.radius,
    currentYaw: CAMERA_PRESETS.hero.yaw,
    currentPitch: CAMERA_PRESETS.hero.pitch,
    currentRadius: CAMERA_PRESETS.hero.radius,
    dragging: false,
    lastX: 0,
    lastY: 0,
  });

  useEffect(() => {
    autoRotateRef.current = autoRotate;
  }, [autoRotate]);

  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
    orbitRef.current.targetYaw = preset.yaw;
    orbitRef.current.targetPitch = preset.pitch;
    orbitRef.current.targetRadius = preset.radius;
  }, [cameraPreset]);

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

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.2;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'grab';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    sceneRef.current = scene;

    // Procedural RoomEnvironment for crisp studio clearcoat reflections (zero external HDR fetches)
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTexture = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTexture;

    const camera = new THREE.PerspectiveCamera(
      34,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      60,
    );

    // Studio key, rim & overhead softbox lighting
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x0f172a, 0.8);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.35);
    keyLight.position.set(-5.5, 8.2, 5.5);
    scene.add(keyLight);

    const rimCobalt = new THREE.DirectionalLight(0x3b82f6, 1.4);
    rimCobalt.position.set(6, 4.5, -5);
    scene.add(rimCobalt);

    const accentLime = new THREE.DirectionalLight(0x84cc16, 0.45);
    accentLime.position.set(0, 3.2, 7);
    scene.add(accentLime);

    // Studio turntable plinth & technical floor grid
    const floorGeo = new THREE.CircleGeometry(7.2, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e14,
      roughness: 0.32,
      metalness: 0.48,
    });
    floorMatRef.current = floorMat;
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = 0;
    scene.add(floorMesh);

    // Outer calibrated turntable ring
    const ringGeo = new THREE.RingGeometry(3.25, 3.29, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
    });
    ringMatRef.current = ringMat;
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.006;
    scene.add(ringMesh);

    const grid = new THREE.GridHelper(12, 24, 0x2563eb, 0x1e293b);
    grid.position.y = 0.004;
    if (Array.isArray(grid.material)) {
      grid.material.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.24;
      });
    } else {
      grid.material.transparent = true;
      grid.material.opacity = 0.24;
    }
    scene.add(grid);

    const carContainer = new THREE.Group();
    carContainerRef.current = carContainer;
    scene.add(carContainer);

    const handleResize = () => {
      if (!container) return;
      const w = Math.max(1, container.clientWidth);
      const h = Math.max(1, container.clientHeight);
      const aspect = w / h;
      camera.aspect = aspect;
      // Widen FOV cleanly on narrow mobile viewports so full vehicle silhouette stays in frame
      camera.fov = aspect < 1.25 ? 44 : 34;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
    };
    handleResize();

    const resizeObserver = new ResizeObserver(handleResize);
    resizeObserver.observe(container);

    // Pause WebGL rendering cleanly when scrolled out of viewport to save GPU/battery
    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        isVisibleRef.current = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.02 },
    );
    intersectionObserver.observe(container);

    // Pointer orbit interaction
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
        0.1,
        Math.min(1.22, orbitRef.current.targetPitch + dy * 0.0055),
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
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (!isVisibleRef.current) return;

      const o = orbitRef.current;
      if (autoRotateRef.current && !o.dragging) {
        o.targetYaw += 0.0024;
      }

      o.currentYaw += (o.targetYaw - o.currentYaw) * 0.085;
      o.currentPitch += (o.targetPitch - o.currentPitch) * 0.085;
      o.currentRadius += (o.targetRadius - o.currentRadius) * 0.085;

      const horizontalR = o.currentRadius * Math.cos(o.currentPitch);
      camera.position.set(
        Math.sin(o.currentYaw) * horizontalR,
        Math.sin(o.currentPitch) * o.currentRadius + 0.55,
        Math.cos(o.currentYaw) * horizontalR,
      );
      camera.lookAt(0, 0.62, 0);

      if (autoRotateRef.current) {
        wheelSpinnersRef.current.forEach((w) => {
          w.rotation.z += 0.015;
        });
      }

      renderer.render(scene, camera);
    };
    animate();

    return () => {
      window.cancelAnimationFrame(rafId);
      resizeObserver.disconnect();
      intersectionObserver.disconnect();
      dom.removeEventListener('pointerdown', onPointerDown);
      dom.removeEventListener('pointermove', onPointerMove);
      dom.removeEventListener('pointerup', onPointerUp);
      dom.removeEventListener('pointercancel', onPointerUp);
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  // Update 3D EV sculpture whenever build specification changes
  useEffect(() => {
    const carContainer = carContainerRef.current;
    if (!carContainer) return;

    while (carContainer.children.length > 0) {
      const child = carContainer.children[0];
      carContainer.remove(child);
      child.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) {
            obj.material.forEach((m) => m.dispose());
          } else {
            obj.material.dispose();
          }
        }
      });
    }

    const { group, wheelSpinners } = buildEvMeshGroup(spec);
    carContainer.add(group);
    wheelSpinnersRef.current = wheelSpinners;
  }, [spec]);

  // Update studio floor color on Dark / Light theme switch
  useEffect(() => {
    if (floorMatRef.current) {
      floorMatRef.current.color.set(theme === 'light' ? 0xdbe2ec : 0x0b0e14);
    }
    if (ringMatRef.current) {
      ringMatRef.current.color.set(theme === 'light' ? 0x1d4ed8 : 0x3b82f6);
    }
  }, [theme]);

  if (webglFailed) {
    return <EvStudioBlueprint spec={spec} mode="side" theme={theme} lang={lang} />;
  }

  return (
    <div
      ref={containerRef}
      className="relative h-full w-full touch-pan-y select-none"
      aria-label={`${spec.model.name} Interactive 3D Studio Stage`}
    />
  );
}
