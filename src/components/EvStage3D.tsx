import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type {
  CameraPreset,
  ComputedBuildSpec,
  Language,
  LightingEnv,
  ThemeMode,
} from '../types/velox';
import { EvStudioBlueprint } from './EvStudioBlueprint';

interface EvStage3DProps {
  spec: ComputedBuildSpec;
  theme: ThemeMode;
  lang: Language;
  cameraPreset: CameraPreset;
  autoRotate: boolean;
  xrayMode: boolean;
  headlightsOn: boolean;
  spoilerDeployed: boolean;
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

// Front nose points along -X; negative yaw puts camera in front-3/4 hero perspective
const CAMERA_PRESETS: Record<CameraPreset, CameraPresetTarget> = {
  hero: { yaw: -0.76, pitch: 0.24, radius: 5.95, lookAt: [0, 0.62, 0] },
  front: { yaw: -1.46, pitch: 0.14, radius: 4.85, lookAt: [-1.4, 0.56, 0] },
  rear: { yaw: 2.34, pitch: 0.22, radius: 5.25, lookAt: [1.1, 0.66, 0] },
  roof: { yaw: -0.38, pitch: 1.16, radius: 6.35, lookAt: [0, 0.68, 0] },
  wheel: { yaw: -0.22, pitch: 0.12, radius: 2.48, lookAt: [-1.38, 0.42, 0.72] },
  cockpit: { yaw: -0.58, pitch: 0.68, radius: 3.15, lookAt: [-0.08, 1.04, 0] },
};

interface DynamicCarRefs {
  paintMat: THREE.MeshPhysicalMaterial;
  glassMat: THREE.MeshPhysicalMaterial;
  frontDrlMat: THREE.MeshStandardMaterial;
  rearLightMat: THREE.MeshStandardMaterial;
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
}

interface LightingRefs {
  hemi: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  rimCobalt: THREE.DirectionalLight;
  accentLime: THREE.DirectionalLight;
  floorMat: THREE.MeshStandardMaterial;
  ringMat: THREE.MeshBasicMaterial;
  grid: THREE.GridHelper;
  tunnelGroup: THREE.Group;
}

function createLowerBodyShape(modelId: ComputedBuildSpec['model']['id']): THREE.Shape {
  const s = new THREE.Shape();
  if (modelId === 'crossx') {
    s.moveTo(-2.36, 0.34);
    s.bezierCurveTo(-2.4, 0.62, -2.26, 0.84, -1.96, 0.92);
    s.bezierCurveTo(-1.66, 0.99, -1.32, 1.02, -1.04, 1.04);
    s.lineTo(1.52, 1.08);
    s.bezierCurveTo(1.94, 1.08, 2.24, 0.96, 2.34, 0.72);
    s.lineTo(2.36, 0.36);
    s.lineTo(-2.36, 0.34);
  } else if (modelId === 'urbans') {
    s.moveTo(-2.14, 0.3);
    s.bezierCurveTo(-2.18, 0.54, -2.02, 0.74, -1.7, 0.82);
    s.bezierCurveTo(-1.4, 0.89, -1.12, 0.92, -0.84, 0.93);
    s.lineTo(1.42, 0.97);
    s.bezierCurveTo(1.82, 0.96, 2.08, 0.8, 2.15, 0.56);
    s.lineTo(2.14, 0.32);
    s.lineTo(-2.14, 0.3);
  } else {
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

function disposeObjectTree(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh || obj instanceof THREE.LineSegments || obj instanceof THREE.Line) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
}

function buildEvMeshGroup(
  spec: ComputedBuildSpec,
): { group: THREE.Group; refs: DynamicCarRefs } {
  const group = new THREE.Group();
  const wheelSpinners: THREE.Object3D[] = [];
  const torqueLineMats: THREE.MeshStandardMaterial[] = [];
  const batteryCellMats: THREE.MeshStandardMaterial[] = [];
  const { model, paint, rim, interior, autonomousFsd } = spec;

  const paintMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(paint.hex),
    metalness: paint.metalness,
    roughness: paint.roughness,
    clearcoat: paint.clearcoat,
    clearcoatRoughness: 0.05,
    reflectivity: 1.0,
    transparent: true,
    opacity: 1.0,
    depthWrite: true,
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
    opacity: 0.88,
  });

  const interiorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(interior.swatchPrimary),
    roughness: 0.7,
    metalness: 0.12,
  });

  const interiorAccentMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(interior.swatchSecondary),
    roughness: 0.45,
    metalness: 0.35,
  });

  const frontDrlMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: new THREE.Color(0xbfdbfe),
    emissiveIntensity: 3.4,
    roughness: 0.08,
  });

  const rearLightMat = new THREE.MeshStandardMaterial({
    color: 0xff3b3b,
    emissive: new THREE.Color(0xef4444),
    emissiveIntensity: 2.8,
    roughness: 0.12,
  });

  const limeAccentMat = new THREE.MeshStandardMaterial({
    color: 0x84cc16,
    emissive: new THREE.Color(0x84cc16),
    emissiveIntensity: 1.8,
    roughness: 0.2,
  });

  const cyanHudMat = new THREE.MeshStandardMaterial({
    color: 0x38bdf8,
    emissive: new THREE.Color(0x22d3ee),
    emissiveIntensity: 2.2,
    roughness: 0.12,
  });

  const bodyDepth = model.id === 'urbans' ? 1.48 : 1.62;
  const bodyHalfLen = model.id === 'gt9' ? 2.44 : model.id === 'crossx' ? 2.34 : 2.12;
  const wheelbaseHalf = model.id === 'gt9' ? 1.48 : model.id === 'crossx' ? 1.42 : 1.32;
  const trackHalf = bodyDepth / 2 + 0.14;
  const tireRadius = model.id === 'crossx' ? 0.41 : 0.37;

  // 1) Main Sculpted Lower Body Shell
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
  bodyMesh.renderOrder = 3;
  group.add(bodyMesh);

  // X-Ray Crisp Cyan Wireframe Contour Shell (shown when X-Ray mode is active)
  const xrayWireGroup = new THREE.Group();
  xrayWireGroup.visible = false;
  const wireMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.72,
  });
  const bodyEdges = new THREE.EdgesGeometry(lowerBodyGeo, 18);
  const edgeLines = new THREE.LineSegments(bodyEdges, wireMat);
  edgeLines.renderOrder = 4;
  xrayWireGroup.add(edgeLines);
  group.add(xrayWireGroup);

  // Sculpted hood power-dome crease
  const hoodCreaseGeo = new THREE.BoxGeometry(1.15, 0.045, bodyDepth * 0.56);
  const hoodCrease = new THREE.Mesh(hoodCreaseGeo, paintMat);
  hoodCrease.position.set(-1.52, model.id === 'crossx' ? 0.98 : 0.84, 0);
  hoodCrease.rotation.z = 0.09;
  group.add(hoodCrease);

  // 2) Interior Cockpit Assembly (seats, console, steering yoke, panoramic OLED HUD)
  const cockpitY = model.id === 'crossx' ? 1.12 : 0.98;
  [-0.31, 0.31].forEach((zOff) => {
    const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.44, 0.36), interiorMat);
    seatBack.position.set(0.08, cockpitY + 0.05, zOff);
    seatBack.rotation.z = -0.26;
    group.add(seatBack);

    const seatCushion = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.38), interiorMat);
    seatCushion.position.set(-0.14, cockpitY - 0.12, zOff);
    group.add(seatCushion);

    const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.13, 0.2), interiorAccentMat);
    headrest.position.set(0.15, cockpitY + 0.27, zOff);
    group.add(headrest);
  });

  // Rear bench seating
  const rearBench = new THREE.Mesh(
    new THREE.BoxGeometry(0.38, 0.26, bodyDepth * 0.62),
    interiorMat,
  );
  rearBench.position.set(0.76, cockpitY - 0.02, 0);
  group.add(rearBench);

  // Dashboard wing + steering yoke + glowing dual panoramic cockpit OLED displays
  const dashWing = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.14, bodyDepth * 0.68),
    carbonMat,
  );
  dashWing.position.set(-0.66, cockpitY + 0.02, 0);
  group.add(dashWing);

  const centerOled = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.28), cyanHudMat);
  centerOled.position.set(-0.56, cockpitY + 0.08, 0);
  centerOled.rotation.z = -0.25;
  group.add(centerOled);

  const driverCluster = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.1, 0.32), cyanHudMat);
  driverCluster.position.set(-0.62, cockpitY + 0.1, -0.32);
  driverCluster.rotation.z = -0.18;
  group.add(driverCluster);

  const yokeRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.12, 0.018, 8, 20),
    interiorAccentMat,
  );
  yokeRing.position.set(-0.46, cockpitY + 0.07, -0.32);
  yokeRing.rotation.y = Math.PI / 2;
  yokeRing.rotation.x = 0.22;
  group.add(yokeRing);

  // 3) Explodable Canopy Group (Panoramic Glass Greenhouse + Roof Cantrail + LiDAR)
  const canopyGroup = new THREE.Group();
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
  canopyGroup.add(canopyMesh);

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
  canopyGroup.add(archMesh);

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

  // 4) EXPLODED X-RAY 800V CHASSIS: 118 kWh Solid-State Battery Pack + Dual-Motor e-AWD + Cyan Torque Vectoring Lines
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

  // Structural 800V skateboard tray frame
  const trayLen = wheelbaseHalf * 1.52;
  const trayWidth = bodyDepth * 0.78;
  const trayFrame = new THREE.Mesh(
    new THREE.BoxGeometry(trayLen, 0.12, trayWidth),
    packFrameMat,
  );
  trayFrame.position.set(0, 0.42, 0);
  xrayChassisGroup.add(trayFrame);

  // 12 Illuminated 118 kWh Solid-State Battery Cell Modules (2 rows x 6 cols)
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
      const cellMesh = new THREE.Mesh(
        new THREE.BoxGeometry(cellLen, 0.18, cellWid),
        cellMat,
      );
      cellMesh.position.set(cx, 0.52, cz);
      xrayChassisGroup.add(cellMesh);
    }
  }

  // Dual-Motor e-AWD Propulsion Units (Front & Rear axles)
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

    // Glowing SiC Stator Ring inside each motor
    const statorGeo = new THREE.TorusGeometry(motorRadius + 0.015, 0.025, 10, 28);
    const statorRing = new THREE.Mesh(statorGeo, statorGlowMat);
    statorRing.position.set(x, tireRadius + 0.03, 0);
    statorRing.rotation.y = Math.PI / 2;
    xrayChassisGroup.add(statorRing);

    // SiC 800V Inverter Controller top box
    const inverter = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.1, 0.38), carbonMat);
    inverter.position.set(x, tireRadius + motorRadius + 0.05, 0);
    xrayChassisGroup.add(inverter);

    // Glowing Cyan Torque Vectoring Half-Shafts to Left & Right Wheels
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

    // Cyan Torque Vectoring Hub Rings on each driven wheel
    [-trackHalf + 0.04, trackHalf - 0.04].forEach((wz) => {
      const tvRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.2, 0.018, 8, 24),
        shaftMat,
      );
      tvRing.position.set(x, tireRadius, wz);
      xrayChassisGroup.add(tvRing);
    });
  });

  // High-Voltage 800V Longitudinal Cyan Busbars connecting 118 kWh Pack to Front & Rear e-AWD Motors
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

  // Side window chrome beltline & carbon aero side-skirts
  const trimY = model.id === 'crossx' ? 1.06 : model.id === 'urbans' ? 0.94 : 0.9;
  [-1, 1].forEach((side) => {
    const beltTrim = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.022, 0.02), trimChromeMat);
    beltTrim.position.set(0.18, trimY, side * (bodyDepth / 2 + 0.12));
    group.add(beltTrim);

    const rocker = new THREE.Mesh(new THREE.BoxGeometry(2.15, 0.085, 0.09), carbonMat);
    rocker.position.set(0, 0.27, side * (bodyDepth / 2 + 0.14));
    group.add(rocker);
  });

  // 5) Carbon Underbody Floorpan, Front Splitter & Rear Aero Diffuser
  const underbodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(bodyHalfLen * 1.96, 0.13, bodyDepth + 0.26),
    carbonMat,
  );
  underbodyMesh.position.set(0, 0.23, 0);
  group.add(underbodyMesh);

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

  // 6) Signature Flush Front Thor-Blade LEDs + Volumetric Headlight Projection Beams
  const frontLightY = model.id === 'crossx' ? 0.68 : 0.56;
  const frontLightX = model.id === 'gt9' ? -bodyHalfLen + 0.16 : -bodyHalfLen + 0.1;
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
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });

  [-0.54, 0.54].forEach((zPos) => {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.042, 0.42), frontDrlMat);
    blade.position.set(frontLightX, frontLightY, zPos);
    blade.rotation.y = zPos > 0 ? -0.18 : 0.18;
    group.add(blade);

    const fang = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.14, 0.028), frontDrlMat);
    fang.position.set(frontLightX + 0.06, frontLightY - 0.09, zPos + (zPos > 0 ? 0.16 : -0.16));
    group.add(fang);

    // Volumetric headlight beam cone extending ahead of vehicle (-X)
    const beamConeGeo = new THREE.ConeGeometry(0.46, 2.4, 24, 1, true);
    beamConeGeo.rotateZ(-Math.PI / 2);
    const beamCone = new THREE.Mesh(beamConeGeo, beamConeMat);
    beamCone.position.set(frontLightX - 1.24, frontLightY - 0.12, zPos);
    beamCone.rotation.z = 0.08;
    headlightBeamGroup.add(beamCone);

    // Soft illuminated floor pool ahead of each lamp
    const poolGeo = new THREE.CircleGeometry(0.75, 24);
    poolGeo.rotateX(-Math.PI / 2);
    const pool = new THREE.Mesh(poolGeo, floorPoolMat);
    pool.position.set(frontLightX - 1.65, 0.015, zPos * 1.15);
    pool.scale.set(1.5, 1, 0.72);
    headlightBeamGroup.add(pool);
  });

  const noseBridge = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.018, 0.68), frontDrlMat);
  noseBridge.position.set(frontLightX - 0.04, frontLightY - 0.008, 0);
  group.add(noseBridge);
  group.add(headlightBeamGroup);

  // 7) Full-Width Rear Crimson Light Bar + Interactive Deployable Active Rear Spoiler
  const rearLightY = model.id === 'crossx' ? 0.92 : 0.78;
  const rearBar = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.044, bodyDepth + 0.16),
    rearLightMat,
  );
  rearBar.position.set(bodyHalfLen + 0.05, rearLightY, 0);
  group.add(rearBar);

  const spoilerBaseY = model.id === 'crossx' ? 1.12 : model.id === 'urbans' ? 1.0 : 0.96;
  const spoilerGroup = new THREE.Group();
  spoilerGroup.position.set(bodyHalfLen - 0.18, spoilerBaseY, 0);

  const wingBlade = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.032, bodyDepth + 0.14),
    carbonMat,
  );
  spoilerGroup.add(wingBlade);

  const wingEdgeAccent = new THREE.Mesh(
    new THREE.BoxGeometry(0.024, 0.014, bodyDepth + 0.12),
    limeAccentMat,
  );
  wingEdgeAccent.position.set(0.14, 0.004, 0);
  spoilerGroup.add(wingEdgeAccent);

  // Twin side endplates
  [-1, 1].forEach((side) => {
    const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.09, 0.02), carbonMat);
    endplate.position.set(0.02, 0.015, side * (bodyDepth / 2 + 0.07));
    spoilerGroup.add(endplate);
  });

  // Hydraulic actuator struts mounted below wing
  const spoilerStruts: THREE.Mesh[] = [];
  [-0.42, 0.42].forEach((zOff) => {
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.018, 0.022, 0.22, 10),
      trimChromeMat,
    );
    strut.position.set(-0.02, -0.1, zOff);
    spoilerGroup.add(strut);
    spoilerStruts.push(strut);
  });
  group.add(spoilerGroup);

  // 8) Sculpted Aero Side Mirrors
  const mirrorY = model.id === 'crossx' ? 1.1 : 0.96;
  [-1, 1].forEach((side) => {
    const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.05, 0.12), carbonMat);
    stalk.position.set(-0.78, mirrorY - 0.02, side * (bodyDepth / 2 + 0.14));
    group.add(stalk);

    const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.075, 0.16), paintMat);
    mirrorHousing.position.set(-0.76, mirrorY, side * (bodyDepth / 2 + 0.24));
    group.add(mirrorHousing);
  });

  // 9) Four Forged Aero Wheels + Wheel Arch Flares + Carbon-Ceramic Brakes + Colored Calipers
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
    emissiveIntensity: 0.34,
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

    const archRingGeo = new THREE.TorusGeometry(tireRadius + 0.045, 0.036, 10, 28, Math.PI);
    const archRing = new THREE.Mesh(archRingGeo, carbonMat);
    archRing.position.z = outSign * (tireWidth * 0.35);
    wheelMount.add(archRing);

    const discGeo = new THREE.CylinderGeometry(rimRadius * 0.78, rimRadius * 0.78, 0.035, 24);
    discGeo.rotateX(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.z = outSign * (tireWidth * 0.22);
    wheelMount.add(disc);

    const caliper = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.2, 0.07), caliperMat);
    caliper.position.set(0.14, 0.04, outSign * (tireWidth * 0.3));
    wheelMount.add(caliper);

    const spinner = new THREE.Group();

    const tireGeo = new THREE.CylinderGeometry(tireRadius, tireRadius, tireWidth, 36);
    tireGeo.rotateX(Math.PI / 2);
    spinner.add(new THREE.Mesh(tireGeo, tireMat));

    const barrelGeo = new THREE.CylinderGeometry(rimRadius, rimRadius, tireWidth - 0.08, 32);
    barrelGeo.rotateX(Math.PI / 2);
    spinner.add(new THREE.Mesh(barrelGeo, carbonMat));

    const lipGeo = new THREE.TorusGeometry(rimRadius - 0.014, 0.022, 10, 32);
    const lip = new THREE.Mesh(lipGeo, alloyMat);
    lip.position.z = outSign * (tireWidth / 2 + 0.004);
    spinner.add(lip);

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

    const hubGeo = new THREE.CylinderGeometry(0.068, 0.068, 0.036, 18);
    hubGeo.rotateX(Math.PI / 2);
    const hub = new THREE.Mesh(hubGeo, alloyMat);
    hub.position.z = outSign * (tireWidth / 2 + 0.002);
    spinner.add(hub);

    wheelMount.add(spinner);
    wheelSpinners.push(spinner);
    group.add(wheelMount);
  });

  // Studio contact shadow plane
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

  return {
    group,
    refs: {
      paintMat,
      glassMat,
      frontDrlMat,
      rearLightMat,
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
    },
  };
}

export function EvStage3D({
  spec,
  theme,
  lang,
  cameraPreset,
  autoRotate,
  xrayMode,
  headlightsOn,
  spoilerDeployed,
  lightingEnv,
}: EvStage3DProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  const carContainerRef = useRef<THREE.Group | null>(null);
  const dynamicRefs = useRef<DynamicCarRefs | null>(null);
  const lightingRefs = useRef<LightingRefs | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);

  const autoRotateRef = useRef(autoRotate);
  const xrayModeRef = useRef(xrayMode);
  const headlightsRef = useRef(headlightsOn);
  const spoilerRef = useRef(spoilerDeployed);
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

  // Smooth damped lerp to any of the 6 camera presets
  useEffect(() => {
    const preset = CAMERA_PRESETS[cameraPreset];
    orbitRef.current.targetYaw = preset.yaw;
    orbitRef.current.targetPitch = preset.pitch;
    orbitRef.current.targetRadius = preset.radius;
    orbitRef.current.targetLookX = preset.lookAt[0];
    orbitRef.current.targetLookY = preset.lookAt[1];
    orbitRef.current.targetLookZ = preset.lookAt[2];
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
    rendererRef.current = renderer;

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.22;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.cursor = 'grab';
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();

    // Procedural RoomEnvironment for crisp PBR clearcoat reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTexture = pmrem.fromScene(roomEnv, 0.04).texture;
    roomEnv.dispose();
    scene.environment = envTexture;

    const camera = new THREE.PerspectiveCamera(
      34,
      Math.max(1, container.clientWidth) / Math.max(1, container.clientHeight),
      0.1,
      80,
    );

    // Studio key, rim & overhead softbox lighting
    const hemi = new THREE.HemisphereLight(0xf8fafc, 0x0f172a, 0.85);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xffffff, 2.35);
    keyLight.position.set(-5.5, 8.2, 5.5);
    scene.add(keyLight);

    const rimCobalt = new THREE.DirectionalLight(0x3b82f6, 1.45);
    rimCobalt.position.set(6, 4.5, -5);
    scene.add(rimCobalt);

    const accentLime = new THREE.DirectionalLight(0x84cc16, 0.45);
    accentLime.position.set(0, 3.2, 7);
    scene.add(accentLime);

    // Studio turntable plinth
    const floorGeo = new THREE.CircleGeometry(7.8, 64);
    floorGeo.rotateX(-Math.PI / 2);
    const floorMat = new THREE.MeshStandardMaterial({
      color: 0x0b0e14,
      roughness: 0.3,
      metalness: 0.5,
    });
    const floorMesh = new THREE.Mesh(floorGeo, floorMat);
    floorMesh.position.y = 0;
    scene.add(floorMesh);

    // Calibrated outer turntable ring
    const ringGeo = new THREE.RingGeometry(3.25, 3.3, 72);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x3b82f6,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
    });
    const ringMesh = new THREE.Mesh(ringGeo, ringMat);
    ringMesh.position.y = 0.006;
    scene.add(ringMesh);

    const grid = new THREE.GridHelper(13, 26, 0x2563eb, 0x1e293b);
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

    // Midnight Tunnel Light-Arch Architecture (wide sleek framing arches)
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
      hemi,
      keyLight,
      rimCobalt,
      accentLime,
      floorMat,
      ringMat,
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

    // Pause WebGL rendering cleanly when scrolled out of viewport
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
    const animate = () => {
      rafId = window.requestAnimationFrame(animate);
      if (!isVisibleRef.current) return;
      elapsed += 0.025;

      const o = orbitRef.current;
      if (autoRotateRef.current && !o.dragging) {
        o.targetYaw += 0.0024;
      }

      // Smooth damped lerp on camera orbit + lookAt target
      o.currentYaw += (o.targetYaw - o.currentYaw) * 0.085;
      o.currentPitch += (o.targetPitch - o.currentPitch) * 0.085;
      o.currentRadius += (o.targetRadius - o.currentRadius) * 0.085;
      o.currentLookX += (o.targetLookX - o.currentLookX) * 0.085;
      o.currentLookY += (o.targetLookY - o.currentLookY) * 0.085;
      o.currentLookZ += (o.targetLookZ - o.currentLookZ) * 0.085;

      const horizontalR = o.currentRadius * Math.cos(o.currentPitch);
      camera.position.set(
        o.currentLookX + Math.sin(o.currentYaw) * horizontalR,
        o.currentLookY + Math.sin(o.currentPitch) * o.currentRadius,
        o.currentLookZ + Math.cos(o.currentYaw) * horizontalR,
      );
      camera.lookAt(o.currentLookX, o.currentLookY, o.currentLookZ);

      const dyn = dynamicRefs.current;
      if (dyn) {
        // 1) Spin wheels when turntable is active
        if (autoRotateRef.current) {
          dyn.wheelSpinners.forEach((w) => {
            w.rotation.z += 0.015;
          });
        }

        // 2) Smooth Active Rear Spoiler deploy animation
        const targetSpoilerY = spoilerRef.current ? dyn.spoilerBaseY + 0.17 : dyn.spoilerBaseY;
        const targetSpoilerRotZ = spoilerRef.current ? 0.28 : 0.06;
        dyn.spoilerGroup.position.y += (targetSpoilerY - dyn.spoilerGroup.position.y) * 0.12;
        dyn.spoilerGroup.rotation.z += (targetSpoilerRotZ - dyn.spoilerGroup.rotation.z) * 0.12;
        const strutScaleY = spoilerRef.current ? 1.55 : 0.65;
        dyn.spoilerStruts.forEach((s) => {
          s.scale.y += (strutScaleY - s.scale.y) * 0.12;
        });

        // 3) Smooth Exploded X-Ray 800V Chassis transition + Cyan Torque Vectoring pulse
        const isXray = xrayModeRef.current;
        const targetCanopyY = isXray ? 0.34 : 0.0;
        dyn.canopyGroup.position.y += (targetCanopyY - dyn.canopyGroup.position.y) * 0.14;

        const targetBodyOpacity = isXray ? 0.13 : 1.0;
        dyn.paintMat.opacity += (targetBodyOpacity - dyn.paintMat.opacity) * 0.16;
        dyn.paintMat.depthWrite = !isXray && dyn.paintMat.opacity > 0.95;

        const targetGlassOpacity = isXray ? 0.24 : 0.88;
        dyn.glassMat.opacity += (targetGlassOpacity - dyn.glassMat.opacity) * 0.16;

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

        // 4) Headlights & DRL Beams toggle
        const lightsOn = headlightsRef.current;
        dyn.headlightBeamGroup.visible = lightsOn && !isXray;
        dyn.frontDrlMat.emissiveIntensity += ((lightsOn ? 3.5 : 0.25) - dyn.frontDrlMat.emissiveIntensity) * 0.15;
        dyn.rearLightMat.emissiveIntensity += ((lightsOn ? 2.8 : 0.45) - dyn.rearLightMat.emissiveIntensity) * 0.15;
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
      disposeObjectTree(scene);
      envTexture.dispose();
      pmrem.dispose();
      renderer.dispose();
      if (dom.parentNode === container) {
        container.removeChild(dom);
      }
    };
  }, []);

  // Rebuild 3D EV sculpture cleanly whenever build specification changes
  useEffect(() => {
    const carContainer = carContainerRef.current;
    if (!carContainer) return;

    while (carContainer.children.length > 0) {
      const child = carContainer.children[0];
      carContainer.remove(child);
      disposeObjectTree(child);
    }

    const { group, refs } = buildEvMeshGroup(spec);
    // Sync immediate toggle states so spec changes don't flash
    refs.xrayChassisGroup.visible = xrayModeRef.current;
    refs.xrayWireGroup.visible = xrayModeRef.current;
    refs.underbodyMesh.visible = !xrayModeRef.current;
    if (xrayModeRef.current) {
      refs.paintMat.opacity = 0.13;
      refs.paintMat.depthWrite = false;
      refs.glassMat.opacity = 0.24;
      refs.canopyGroup.position.y = 0.34;
    }
    refs.headlightBeamGroup.visible = headlightsRef.current && !xrayModeRef.current;
    if (spoilerRef.current) {
      refs.spoilerGroup.position.y = refs.spoilerBaseY + 0.17;
      refs.spoilerGroup.rotation.z = 0.28;
    }

    carContainer.add(group);
    dynamicRefs.current = refs;
  }, [spec]);

  // Apply 3 Studio Lighting Environments (`obsidian`, `tunnel`, `alpine`) + Light/Dark theme harmony
  useEffect(() => {
    const L = lightingRefs.current;
    const renderer = rendererRef.current;
    if (!L || !renderer) return;

    if (lightingEnv === 'tunnel') {
      L.tunnelGroup.visible = true;
      L.hemi.color.set(0x38bdf8);
      L.hemi.groundColor.set(0x020617);
      L.hemi.intensity = 0.7;
      L.keyLight.color.set(0xbae6fd);
      L.keyLight.intensity = 1.9;
      L.rimCobalt.color.set(0x22d3ee);
      L.rimCobalt.intensity = 2.6;
      L.accentLime.color.set(0x84cc16);
      L.accentLime.intensity = 0.85;
      L.floorMat.color.set(0x050811);
      L.floorMat.roughness = 0.14;
      L.floorMat.metalness = 0.82;
      L.ringMat.color.set(0x22d3ee);
      L.ringMat.opacity = 0.78;
      renderer.toneMappingExposure = 1.32;
    } else if (lightingEnv === 'alpine') {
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
      L.floorMat.color.set(0xe2e8f0);
      L.floorMat.roughness = 0.38;
      L.floorMat.metalness = 0.22;
      L.ringMat.color.set(0x1d4ed8);
      L.ringMat.opacity = 0.42;
      renderer.toneMappingExposure = 1.15;
    } else {
      // Obsidian Studio (adapts smoothly to dark/light UI theme)
      L.tunnelGroup.visible = false;
      L.hemi.color.set(0xf8fafc);
      L.hemi.groundColor.set(theme === 'light' ? 0x94a3b8 : 0x0f172a);
      L.hemi.intensity = theme === 'light' ? 1.15 : 0.85;
      L.keyLight.color.set(0xffffff);
      L.keyLight.intensity = 2.4;
      L.rimCobalt.color.set(0x3b82f6);
      L.rimCobalt.intensity = 1.5;
      L.accentLime.color.set(0x84cc16);
      L.accentLime.intensity = 0.5;
      L.floorMat.color.set(theme === 'light' ? 0xdbe2ec : 0x0b0e14);
      L.floorMat.roughness = 0.28;
      L.floorMat.metalness = 0.52;
      L.ringMat.color.set(theme === 'light' ? 0x1d4ed8 : 0x3b82f6);
      L.ringMat.opacity = 0.54;
      renderer.toneMappingExposure = 1.22;
    }
  }, [lightingEnv, theme]);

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
