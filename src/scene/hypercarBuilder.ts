import * as THREE from 'three';
import {
  createAerodynamicMirrorGroup,
  createCantrailArchGeometry,
  createCurvedLightTube,
  createCurvedSplitterGeometry,
  createLoftedCanopyGeometry,
  createLoftedMonocoqueGeometry,
  getCockpitInteriorLayout,
  getHypercarSculptMetrics,
  sampleBodyPlanProfile,
  sampleFlushHeaderOpticalPose,
} from './hypercarSculpt';
import {
  createAeroWindStreamlineMaterial,
  createBattery800VXRayMaterial,
  createCarPaintFlakeIridescentMaterial,
  mergeStaticGeometries,
  normalizeWorldBoxUVs,
  type VeloxPbrTexturePack,
} from './veloxBespokeShaders';
import type { ComputedBuildSpec } from '../types/velox';

export interface DynamicCarRefs {
  chassisPivot: THREE.Group;
  paintMat: THREE.ShaderMaterial;
  glassMat: THREE.MeshStandardMaterial;
  sillBatteryMat: THREE.ShaderMaterial;
  xrayBatteryMat: THREE.ShaderMaterial;
  diffuserStreamMat: THREE.ShaderMaterial;
  fullWindStreamMat: THREE.ShaderMaterial;
  frontDrlMat: THREE.MeshStandardMaterial;
  matrixLensMat: THREE.MeshStandardMaterial;
  rearOledMat: THREE.MeshStandardMaterial;
  rearBladeMat: THREE.MeshStandardMaterial;
  rainLightMat: THREE.MeshStandardMaterial;
  brakeFlareGroup: THREE.Group;
  brakeFlareMat: THREE.MeshBasicMaterial;
  discMat: THREE.MeshStandardMaterial;
  caliperMat: THREE.MeshStandardMaterial;
  baseCaliperEmissive: number;
  interiorMat: THREE.MeshStandardMaterial;
  interiorAccentMat: THREE.MeshStandardMaterial;
  cabinAmbientMat: THREE.MeshStandardMaterial;
  yokeGroup: THREE.Group;
  headlightBeamGroup: THREE.Group;
  spoilerGroup: THREE.Group;
  spoilerBaseY: number;
  spoilerStruts: THREE.Mesh[];
  canopyGroup: THREE.Group;
  canopyGlassMesh: THREE.Mesh;
  underbodyMesh: THREE.Mesh;
  xrayChassisGroup: THREE.Group;
  xrayWireGroup: THREE.Group;
  wheelSpinners: THREE.Object3D[];
  frontWheelPivots: THREE.Group[];
  tireRadius: number;
  cockpitY: number;
  dashBaseY: number;
  canopyPeakY: number;
  cockpitPovCowl: THREE.Group;
  leftDoorPivot: THREE.Group;
  rightDoorPivot: THREE.Group;
  doorStruts: THREE.Mesh[];
  doorShellMeshes: THREE.Mesh[];
  windTunnelGroup: THREE.Group;
  raycastTargets: THREE.Object3D[];
}

function createAirfoilWingShape(): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(-0.18, 0.014);
  s.bezierCurveTo(-0.08, 0.03, 0.08, 0.022, 0.19, -0.008);
  s.bezierCurveTo(0.08, -0.022, -0.07, -0.036, -0.18, 0.014);
  return s;
}

export function createBrakeRotorTexture(): THREE.CanvasTexture | null {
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

export function createForgedCarbonTexture(): THREE.CanvasTexture | null {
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

export function disposeObjectTree(root: THREE.Object3D): void {
  const seenGeo = new Set<THREE.BufferGeometry>();
  const seenMat = new Set<THREE.Material>();
  root.traverse((obj) => {
    if (
      obj instanceof THREE.Mesh ||
      obj instanceof THREE.LineSegments ||
      obj instanceof THREE.Line ||
      obj instanceof THREE.Points
    ) {
      if (obj.geometry && !seenGeo.has(obj.geometry)) {
        seenGeo.add(obj.geometry);
        obj.geometry.dispose();
      }
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const m of mats) {
        if (m && !seenMat.has(m)) {
          seenMat.add(m);
          m.dispose();
        }
      }
    }
  });
}

function tagStreamKind(geo: THREE.BufferGeometry, kindValue: number): THREE.BufferGeometry {
  const pos = geo.getAttribute('position');
  if (pos) {
    const arr = new Float32Array(pos.count);
    arr.fill(kindValue);
    geo.setAttribute('aStreamKind', new THREE.BufferAttribute(arr, 1));
  }
  return geo;
}

export function buildVeloxHypercarGroup(
  spec: ComputedBuildSpec,
  oledTexture: THREE.CanvasTexture,
  rotorTexture: THREE.CanvasTexture | null,
  forgedCarbonTexture: THREE.CanvasTexture | null,
  contactShadowTexture: THREE.CanvasTexture | null,
  pbrPack: VeloxPbrTexturePack,
): { group: THREE.Group; refs: DynamicCarRefs } {
  const rootGroup = new THREE.Group();
  rootGroup.userData.isHeroRoot = true;

  const chassisPivot = new THREE.Group();
  chassisPivot.position.set(0, 0.36, 0);
  rootGroup.add(chassisPivot);

  const group = new THREE.Group();
  group.position.set(0, -0.36, 0);
  chassisPivot.add(group);

  const wheelSpinners: THREE.Object3D[] = [];
  const frontWheelPivots: THREE.Group[] = [];
  const doorStruts: THREE.Mesh[] = [];
  const doorShellMeshes: THREE.Mesh[] = [];
  const raycastTargets: THREE.Object3D[] = [];

  const { model, paint, rim, aeroPackage, wheelStyle, caliper, interior, autonomousFsd } = spec;
  const hasForgedCarbonAero = aeroPackage.id === 'forged-carbon';
  const isTrackMeshWheel = wheelStyle.id === 'track-mesh';
  const m = getHypercarSculptMetrics(model.id);

  // Custom GLSL Shader #1: CarPaintFlakeIridescentGLSL (ZERO MeshPhysicalMaterial clearcoat stall!)
  const paintMat = createCarPaintFlakeIridescentMaterial(paint);

  const carbonMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: pbrPack.carbonAlbedo,
    normalMap: pbrPack.carbonNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughnessMap: pbrPack.carbonRoughness,
    metalness: 0.48,
    roughness: 0.28,
    envMapIntensity: 1.35,
  });

  const aeroKitMat = hasForgedCarbonAero
    ? new THREE.MeshStandardMaterial({
        color: 0xdbe4f0,
        map: forgedCarbonTexture ?? pbrPack.carbonAlbedo,
        normalMap: pbrPack.carbonNormal,
        normalScale: new THREE.Vector2(0.16, 0.16),
        roughnessMap: pbrPack.carbonRoughness,
        metalness: 0.56,
        roughness: 0.3,
        envMapIntensity: 1.45,
      })
    : carbonMat;

  const wheelWellMat = new THREE.MeshStandardMaterial({
    color: 0x05070b,
    roughness: 0.92,
    metalness: 0.08,
    side: THREE.DoubleSide,
  });

  const opticalHousingMat = new THREE.MeshStandardMaterial({
    color: 0x050912,
    metalness: 0.42,
    roughness: 0.09,
    envMapIntensity: 1.65,
  });

  const trimChromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    metalness: 0.94,
    roughness: 0.12,
    envMapIntensity: 1.65,
  });

  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x050913,
    metalness: 0.28,
    roughness: 0.05,
    envMapIntensity: 2.1,
    transparent: true,
    opacity: 0.87,
  });

  const interiorMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(interior.swatchPrimary),
    map: pbrPack.leatherAlbedo,
    normalMap: pbrPack.leatherNormal,
    normalScale: new THREE.Vector2(0.16, 0.16),
    roughnessMap: pbrPack.leatherRoughness,
    roughness: 0.66,
    metalness: 0.12,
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

  const staticCarbonGeos: THREE.BufferGeometry[] = [];
  const staticAeroKitGeos: THREE.BufferGeometry[] = [];
  const staticOpticalGeos: THREE.BufferGeometry[] = [];
  const staticFrontDrlGeos: THREE.BufferGeometry[] = [];
  const staticRearBladeGeos: THREE.BufferGeometry[] = [];
  const staticLimeGeos: THREE.BufferGeometry[] = [];
  const staticChromeGeos: THREE.BufferGeometry[] = [];
  const staticCyanGeos: THREE.BufferGeometry[] = [];
  const staticInteriorGeos: THREE.BufferGeometry[] = [];
  const staticInteriorAccentGeos: THREE.BufferGeometry[] = [];

  // 1) CONTINUOUS C2 LOFTED AERODYNAMIC HYPERCAR MONOCOQUE
  const monocoqueGeo = createLoftedMonocoqueGeometry(model.id);
  const bodyMesh = new THREE.Mesh(monocoqueGeo, paintMat);
  bodyMesh.castShadow = true;
  bodyMesh.receiveShadow = true;
  bodyMesh.renderOrder = 3;
  bodyMesh.userData.hotspotId = 'body-smart';
  raycastTargets.push(bodyMesh);
  group.add(bodyMesh);

  ([-1, 1] as const).forEach((side) => {
    const scoopCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.92, m.floorY + 0.26, side * (m.waistHalfWidth - 0.095)),
      new THREE.Vector3(-0.15, m.floorY + 0.24, side * (m.waistHalfWidth - 0.115)),
      new THREE.Vector3(0.68, m.floorY + 0.34, side * (m.waistHalfWidth - 0.06)),
      new THREE.Vector3(0.95, m.floorY + 0.44, side * (m.rearHaunchHalfWidth - 0.085)),
    ]);
    staticCarbonGeos.push(new THREE.TubeGeometry(scoopCurve, 24, 0.018, 6, false));

    const intakeGeo = new THREE.BoxGeometry(0.18, 0.24, 0.06);
    intakeGeo.rotateY(side * 0.28);
    intakeGeo.translate(0.92, m.floorY + 0.36, side * (m.rearHaunchHalfWidth - 0.1));
    staticOpticalGeos.push(intakeGeo);

    const doorProf = sampleBodyPlanProfile(0.28, m);
    const recessGeo = new THREE.BoxGeometry(0.19, 0.028, 0.016);
    recessGeo.translate(0.28, doorProf.yShoulder - 0.13, side * (doorProf.shoulderZ - 0.025));
    staticOpticalGeos.push(recessGeo);

    const hairGeo = new THREE.BoxGeometry(0.14, 0.006, 0.019);
    hairGeo.translate(0.28, doorProf.yShoulder - 0.13, side * (doorProf.shoulderZ - 0.021));
    staticCyanGeos.push(hairGeo);
  });

  const xrayWireGroup = new THREE.Group();
  xrayWireGroup.visible = false;
  const wireMat = new THREE.LineBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.62,
  });
  const edgeLines = new THREE.LineSegments(new THREE.EdgesGeometry(monocoqueGeo, 15), wireMat);
  edgeLines.renderOrder = 4;
  xrayWireGroup.add(edgeLines);
  group.add(xrayWireGroup);

  // 2) DETAILED 3D COCKPIT INTERIOR (Batched, ZERO PointLights!)
  const cockpitGroup = new THREE.Group();

  const cabinFloorGeo = new THREE.BoxGeometry(1.56, 0.04, m.canopyBaseHalfW * 1.24);
  cabinFloorGeo.translate(0.18, cockpitY - 0.18, 0);
  staticCarbonGeos.push(cabinFloorGeo);

  const consoleGeo = new THREE.BoxGeometry(1.24, 0.16, 0.17);
  consoleGeo.translate(0.08, cockpitY - 0.08, 0);
  staticCarbonGeos.push(consoleGeo);

  [-0.088, 0.088].forEach((zBlade) => {
    const cLed = new THREE.BoxGeometry(1.12, 0.01, 0.01);
    cLed.translate(0.08, cockpitY, zBlade);
    staticCyanGeos.push(cLed);
  });

  [-0.29, 0.29].forEach((zOff) => {
    const shellGeo = new THREE.BoxGeometry(0.048, 0.42, 0.31);
    shellGeo.rotateZ(-0.28);
    shellGeo.translate(0.42, cockpitY + 0.04, zOff);
    staticCarbonGeos.push(shellGeo);

    const backGeo = new THREE.BoxGeometry(0.064, 0.38, 0.28);
    backGeo.rotateZ(-0.28);
    backGeo.translate(0.38, cockpitY + 0.035, zOff);
    staticInteriorGeos.push(backGeo);

    const cushionGeo = new THREE.BoxGeometry(0.36, 0.085, 0.31);
    cushionGeo.translate(0.21, cockpitY - 0.12, zOff);
    staticInteriorGeos.push(cushionGeo);

    [-0.145, 0.145].forEach((bZ) => {
      const bolsterGeo = new THREE.BoxGeometry(0.11, 0.28, 0.048);
      bolsterGeo.rotateZ(-0.28);
      bolsterGeo.translate(0.32, cockpitY + 0.01, zOff + bZ);
      staticInteriorAccentGeos.push(bolsterGeo);
    });

    const headGeo = new THREE.BoxGeometry(0.072, 0.11, 0.16);
    headGeo.rotateZ(-0.2);
    headGeo.translate(0.47, cockpitY + 0.23, zOff);
    staticInteriorAccentGeos.push(headGeo);
  });

  const rearBenchGeo = new THREE.BoxGeometry(0.3, 0.18, m.canopyBaseHalfW * 1.02);
  rearBenchGeo.translate(0.78, cockpitY - 0.04, 0);
  staticInteriorGeos.push(rearBenchGeo);

  const cockpitLayout = getCockpitInteriorLayout(model.id);
  const dashBaseY = cockpitLayout.dashBaseY;

  const alcantaraMat = new THREE.MeshStandardMaterial({
    color: 0x05080f,
    roughness: 0.95,
    metalness: 0.02,
    envMapIntensity: 0.08,
  });
  const yokeCarbonMat = new THREE.MeshStandardMaterial({
    color: 0x1e293b,
    metalness: 0.74,
    roughness: 0.24,
    envMapIntensity: 1.25,
  });

  const cockpitPovCowl = new THREE.Group();
  cockpitPovCowl.visible = false;
  const apronGeo = new THREE.BoxGeometry(
    cockpitLayout.cabinDeckApron.sizeX,
    cockpitLayout.cabinDeckApron.sizeY,
    cockpitLayout.cabinDeckApron.sizeZ,
  );
  apronGeo.translate(
    cockpitLayout.cabinDeckApron.x,
    cockpitLayout.cabinDeckApron.y,
    cockpitLayout.cabinDeckApron.z,
  );
  const bridgeGeo = new THREE.BoxGeometry(
    cockpitLayout.povCenterBridge.sizeX,
    cockpitLayout.povCenterBridge.sizeY,
    cockpitLayout.povCenterBridge.sizeZ,
  );
  bridgeGeo.translate(
    cockpitLayout.povCenterBridge.x,
    cockpitLayout.povCenterBridge.y,
    cockpitLayout.povCenterBridge.z,
  );
  cockpitPovCowl.add(new THREE.Mesh(mergeStaticGeometries([apronGeo, bridgeGeo], true), alcantaraMat));

  const povLeds: THREE.BufferGeometry[] = [];
  [-0.115, 0.115].forEach((zTrim) => {
    const bLed = new THREE.BoxGeometry(0.72, 0.008, 0.01);
    bLed.translate(
      cockpitLayout.povCenterBridge.x,
      dashBaseY + 0.078,
      cockpitLayout.povCenterBridge.z + zTrim,
    );
    povLeds.push(bLed);
  });
  cockpitPovCowl.add(new THREE.Mesh(mergeStaticGeometries(povLeds, true), cyanAmbientMat));
  cockpitGroup.add(cockpitPovCowl);

  const dashWing = new THREE.Mesh(
    new THREE.BoxGeometry(
      cockpitLayout.dashWing.sizeX,
      cockpitLayout.dashWing.sizeY,
      cockpitLayout.dashWing.sizeZ,
    ),
    alcantaraMat,
  );
  dashWing.position.set(cockpitLayout.dashWing.x, cockpitLayout.dashWing.y, cockpitLayout.dashWing.z);
  cockpitGroup.add(dashWing);

  const dashPipeGeo = new THREE.BoxGeometry(
    cockpitLayout.dashAmbientPipe.sizeX,
    cockpitLayout.dashAmbientPipe.sizeY,
    cockpitLayout.dashAmbientPipe.sizeZ,
  );
  dashPipeGeo.translate(
    cockpitLayout.dashAmbientPipe.x,
    cockpitLayout.dashAmbientPipe.y,
    cockpitLayout.dashAmbientPipe.z,
  );
  staticCyanGeos.push(dashPipeGeo);

  const oledBezel = new THREE.Mesh(
    new THREE.BoxGeometry(
      cockpitLayout.oledBezel.depthX,
      cockpitLayout.oledBezel.heightY,
      cockpitLayout.oledBezel.widthZ,
    ),
    carbonMat,
  );
  oledBezel.position.set(cockpitLayout.oledBezel.x, cockpitLayout.oledBezel.y, cockpitLayout.oledBezel.z);
  oledBezel.rotation.z = cockpitLayout.oledBezel.rotationZ;

  const oledDisplay = new THREE.Mesh(
    new THREE.PlaneGeometry(cockpitLayout.oledBezel.displayWidth, cockpitLayout.oledBezel.displayHeight),
    oledScreenMat,
  );
  oledDisplay.position.set(cockpitLayout.oledBezel.depthX * 0.5 + 0.0025, 0, 0);
  oledDisplay.rotation.y = Math.PI / 2;
  oledBezel.add(oledDisplay);
  cockpitGroup.add(oledBezel);

  const yokeGroup = new THREE.Group();
  yokeGroup.position.set(
    cockpitLayout.yokePosition.x,
    cockpitLayout.yokePosition.y,
    cockpitLayout.yokePosition.z,
  );

  const yokeAlcantaraGeos: THREE.BufferGeometry[] = [];
  const yokeCarbonGeos: THREE.BufferGeometry[] = [];
  const yokeChromeGeos: THREE.BufferGeometry[] = [];
  const yokeLedGeos: THREE.BufferGeometry[] = [];

  const columnGeo = new THREE.CylinderGeometry(0.024, 0.034, 0.26, 14);
  columnGeo.rotateZ(Math.PI / 2 + 0.14);
  columnGeo.translate(-0.13, -0.015, 0);
  yokeAlcantaraGeos.push(columnGeo);

  const bossGeo = new THREE.CylinderGeometry(0.044, 0.048, 0.026, 20);
  bossGeo.rotateZ(Math.PI / 2);
  bossGeo.translate(0.004, -0.006, 0);
  yokeAlcantaraGeos.push(bossGeo);

  const yokeRimCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.014, 0.042, -0.116),
    new THREE.Vector3(0.018, 0.01, -0.134),
    new THREE.Vector3(0.016, -0.03, -0.124),
    new THREE.Vector3(0.012, -0.052, -0.08),
    new THREE.Vector3(0.012, -0.058, 0.0),
    new THREE.Vector3(0.012, -0.052, 0.08),
    new THREE.Vector3(0.016, -0.03, 0.124),
    new THREE.Vector3(0.018, 0.01, 0.134),
    new THREE.Vector3(0.014, 0.042, 0.116),
  ]);
  yokeCarbonGeos.push(new THREE.TubeGeometry(yokeRimCurve, 32, 0.0145, 10, false));

  const bottomInlayCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.022, -0.052, -0.072),
    new THREE.Vector3(0.024, -0.058, 0.0),
    new THREE.Vector3(0.022, -0.052, 0.072),
  ]);
  yokeChromeGeos.push(new THREE.TubeGeometry(bottomInlayCurve, 14, 0.0045, 6, false));

  const bossRingGeo = new THREE.TorusGeometry(0.044, 0.0038, 8, 24);
  bossRingGeo.rotateY(Math.PI / 2);
  bossRingGeo.translate(0.018, -0.006, 0);
  yokeChromeGeos.push(bossRingGeo);

  for (let seg = -2; seg <= 2; seg += 1) {
    const ang = seg * 0.22;
    const ledSeg = new THREE.BoxGeometry(0.006, 0.0065, 0.011);
    ledSeg.rotateX(-ang);
    ledSeg.translate(0.02, 0.022 + Math.cos(ang) * 0.014, Math.sin(ang) * 0.038);
    yokeLedGeos.push(ledSeg);
  }

  ([-1, 1] as const).forEach((side) => {
    const gripGeo = new THREE.CapsuleGeometry(0.0175, 0.044, 6, 10);
    gripGeo.rotateX(side * 0.14);
    gripGeo.translate(0.018, 0.006, side * 0.134);
    yokeAlcantaraGeos.push(gripGeo);

    const gLed = new THREE.BoxGeometry(0.005, 0.042, 0.004);
    gLed.rotateX(side * 0.14);
    gLed.translate(0.026, 0.006, side * 0.118);
    yokeLedGeos.push(gLed);

    const spokeGeo = new THREE.CylinderGeometry(0.011, 0.014, 0.092, 10);
    spokeGeo.rotateX(Math.PI / 2);
    spokeGeo.translate(0.01, -0.004, side * 0.078);
    yokeCarbonGeos.push(spokeGeo);

    const wheelGeo = new THREE.CylinderGeometry(0.0085, 0.0085, 0.014, 12);
    wheelGeo.translate(0.022, 0.003, side * 0.082);
    yokeChromeGeos.push(wheelGeo);

    const paddleGeo = new THREE.BoxGeometry(0.007, 0.05, 0.026);
    paddleGeo.rotateX(side * -0.15);
    paddleGeo.translate(-0.018, 0.014, side * 0.088);
    yokeChromeGeos.push(paddleGeo);
  });

  yokeGroup.add(
    new THREE.Mesh(mergeStaticGeometries(yokeAlcantaraGeos, true), alcantaraMat),
    new THREE.Mesh(mergeStaticGeometries(yokeCarbonGeos, true), yokeCarbonMat),
    new THREE.Mesh(mergeStaticGeometries(yokeChromeGeos, true), trimChromeMat),
    new THREE.Mesh(mergeStaticGeometries(yokeLedGeos, true), cyanAmbientMat),
  );
  yokeGroup.rotation.z = -0.12;
  cockpitGroup.add(yokeGroup);
  group.add(cockpitGroup);

  // 3) ARTICULATED GULLWING DOORS + AERODYNAMIC WING MIRRORS
  const doorHingeY = m.canopyPeakY - 0.05;
  const doorHingeZ = m.canopyBaseHalfW * 0.72;
  const doorHeight = doorHingeY - (m.floorY + 0.12);
  const doorLength = model.id === 'urbans' ? 1.24 : 1.4;

  const createGullwingDoor = (side: -1 | 1): THREE.Group => {
    const pivot = new THREE.Group();
    pivot.position.set(-0.05, doorHingeY, side * doorHingeZ);

    const mirrorGroup = createAerodynamicMirrorGroup(side, paintMat, carbonMat, frontDrlMat);
    mirrorGroup.position.set(-doorLength * 0.44, -doorHeight * 0.46, side * 0.29);
    pivot.add(mirrorGroup);

    const lowerPanel = new THREE.Mesh(
      new THREE.BoxGeometry(doorLength, doorHeight * 0.48, 0.042),
      paintMat,
    );
    lowerPanel.position.set(0.02, -doorHeight * 0.72, side * 0.27);
    lowerPanel.visible = false;
    pivot.add(lowerPanel);
    doorShellMeshes.push(lowerPanel);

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
  leftDoorPivot.traverse((o) => {
    o.userData.hotspotId = 'doors';
  });
  rightDoorPivot.traverse((o) => {
    o.userData.hotspotId = 'doors';
  });
  raycastTargets.push(leftDoorPivot, rightDoorPivot);
  group.add(leftDoorPivot, rightDoorPivot);

  // 4) TEARDROP WRAPAROUND SMOKED-GLASS CANOPY + MERGED CANTRAIL ARCHES
  const canopyGroup = new THREE.Group();
  const canopyGeo = createLoftedCanopyGeometry(model.id);
  const canopyGlassMesh = new THREE.Mesh(canopyGeo, glassMat);
  canopyGlassMesh.renderOrder = 4;
  canopyGroup.add(canopyGlassMesh);

  const cantrailL = createCantrailArchGeometry(model.id, -1);
  const cantrailR = createCantrailArchGeometry(model.id, 1);
  const cantrailsMesh = new THREE.Mesh(mergeStaticGeometries([cantrailL, cantrailR], true), paintMat);
  cantrailsMesh.renderOrder = 4;
  canopyGroup.add(cantrailsMesh);

  if (autonomousFsd) {
    const opticalPose = sampleFlushHeaderOpticalPose(model.id);
    const slitGroup = new THREE.Group();
    slitGroup.position.set(opticalPose.x, opticalPose.y, 0);
    slitGroup.rotation.z = opticalPose.tiltZ;

    const slitHousing = new THREE.Mesh(
      new THREE.BoxGeometry(0.078, 0.015, 0.24),
      opticalHousingMat,
    );
    const slitAperture = new THREE.Mesh(
      new THREE.BoxGeometry(0.014, 0.006, 0.17),
      limeAccentMat,
    );
    slitAperture.position.set(-0.036, 0.001, 0);
    slitGroup.add(slitHousing, slitAperture);
    canopyGlassMesh.add(slitGroup);
  }
  group.add(canopyGroup);

  // 5) Custom GLSL Shader #3: Battery800VXRayGLSL
  const sillBatteryMat = createBattery800VXRayMaterial(0.95, 1.05);
  const sillConduitGeos: THREE.BufferGeometry[] = [];
  ([-1, 1] as const).forEach((side) => {
    const sGeo = new THREE.BoxGeometry(wheelbaseHalf * 1.18, 0.022, 0.026);
    const sp = sampleBodyPlanProfile(0.05, m);
    sGeo.translate(0.05, m.floorY + 0.042, side * (sp.rockerZ - 0.012));
    sillConduitGeos.push(sGeo);
  });
  const sillConduitMesh = new THREE.Mesh(mergeStaticGeometries(sillConduitGeos, true), sillBatteryMat);
  sillConduitMesh.userData.hotspotId = 'battery';
  raycastTargets.push(sillConduitMesh);
  group.add(sillConduitMesh);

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
  const xrayBatteryMat = createBattery800VXRayMaterial(0.94, 1.22);

  const trayLen = wheelbaseHalf * 1.52;
  const trayWidth = bodyDepth * 0.76;
  const trayFrame = new THREE.Mesh(new THREE.BoxGeometry(trayLen, 0.11, trayWidth), packFrameMat);
  trayFrame.position.set(0, 0.36, 0);
  xrayChassisGroup.add(trayFrame);

  const cellCols = 6;
  const cellRows = 2;
  const cellCount = cellCols * cellRows;
  const cellLen = (trayLen - 0.28) / cellCols - 0.05;
  const cellWid = (trayWidth - 0.18) / cellRows - 0.05;
  const cellGeo = new THREE.BoxGeometry(cellLen, 0.16, cellWid);
  const cellInst = new THREE.InstancedMesh(cellGeo, xrayBatteryMat, cellCount);
  const cellDummy = new THREE.Object3D();
  const cCellCyan = new THREE.Color(0x22d3ee);
  const cCellLime = new THREE.Color(0x84cc16);
  let cellIdx = 0;
  for (let col = 0; col < cellCols; col += 1) {
    for (let row = 0; row < cellRows; row += 1) {
      const cx = -trayLen / 2 + 0.14 + cellLen / 2 + col * (cellLen + 0.05);
      const cz = -trayWidth / 2 + 0.09 + cellWid / 2 + row * (cellWid + 0.05);
      cellDummy.position.set(cx, 0.45, cz);
      cellDummy.updateMatrix();
      cellInst.setMatrixAt(cellIdx, cellDummy.matrix);
      cellInst.setColorAt(cellIdx, col >= 1 && col <= 4 ? cCellCyan : cCellLime);
      cellIdx += 1;
    }
  }
  cellInst.instanceMatrix.needsUpdate = true;
  if (cellInst.instanceColor) cellInst.instanceColor.needsUpdate = true;
  xrayChassisGroup.add(cellInst);

  const motorAlloyGeos: THREE.BufferGeometry[] = [];
  const xrayFluxGeos: THREE.BufferGeometry[] = [];
  const isDualMotor = model.id !== 'urbans';
  const motorAxles: Array<{ x: number; trackHalf: number; primary: boolean }> = [
    { x: -wheelbaseHalf, trackHalf: m.frontTrackHalf, primary: isDualMotor },
    { x: wheelbaseHalf, trackHalf: m.rearTrackHalf, primary: true },
  ];

  motorAxles.forEach(({ x, trackHalf, primary }) => {
    const motorRadius = primary ? 0.19 : 0.13;
    const motorLen = primary ? 0.54 : 0.36;
    const mGeo = new THREE.CylinderGeometry(motorRadius, motorRadius, motorLen, 20);
    mGeo.rotateX(Math.PI / 2);
    mGeo.translate(x, tireRadius + 0.02, 0);
    motorAlloyGeos.push(mGeo);

    const sGeo = new THREE.TorusGeometry(motorRadius + 0.015, 0.024, 8, 24);
    sGeo.rotateY(Math.PI / 2);
    sGeo.translate(x, tireRadius + 0.02, 0);
    xrayFluxGeos.push(sGeo);

    const aGeo = new THREE.CylinderGeometry(0.026, 0.026, trackHalf * 1.92, 10);
    aGeo.rotateX(Math.PI / 2);
    aGeo.translate(x, tireRadius, 0);
    xrayFluxGeos.push(aGeo);

    [-trackHalf + 0.04, trackHalf - 0.04].forEach((wz) => {
      const tvGeo = new THREE.TorusGeometry(0.19, 0.017, 8, 20);
      tvGeo.translate(x, tireRadius, wz);
      xrayFluxGeos.push(tvGeo);
    });
  });

  [-0.22, 0.22].forEach((zRail) => {
    const busGeo = new THREE.BoxGeometry(wheelbaseHalf * 2.02, 0.038, 0.04);
    busGeo.translate(0, 0.56, zRail);
    xrayFluxGeos.push(busGeo);
  });

  xrayChassisGroup.add(
    new THREE.Mesh(mergeStaticGeometries(motorAlloyGeos, true), motorAlloyMat),
    new THREE.Mesh(mergeStaticGeometries(xrayFluxGeos, true), xrayBatteryMat),
  );
  group.add(xrayChassisGroup);

  // 6) CARBON UNDERBODY, NORMALIZED-UV SPLITTER, SILLS & BATCHED VENTURI DIFFUSER
  const underbodyMesh = new THREE.Mesh(
    new THREE.BoxGeometry(bodyHalfLen * 1.72, 0.08, m.waistHalfWidth * 1.48),
    carbonMat,
  );
  underbodyMesh.position.set(0, m.floorY + 0.01, 0);
  group.add(underbodyMesh);

  const splitterGeo = createCurvedSplitterGeometry(model.id, hasForgedCarbonAero);
  normalizeWorldBoxUVs(splitterGeo, 1.8);
  splitterGeo.translate(0, m.floorY + 0.018, 0);
  staticAeroKitGeos.push(splitterGeo);

  if (hasForgedCarbonAero) {
    const pMid = sampleBodyPlanProfile(-bodyHalfLen + 0.14, m);
    const pWide = sampleBodyPlanProfile(-bodyHalfLen + 0.34, m);
    const lipPts = [
      new THREE.Vector3(-bodyHalfLen + 0.32, m.floorY + 0.008, -(pWide.rockerZ + 0.08)),
      new THREE.Vector3(-bodyHalfLen + 0.04, m.floorY + 0.008, -(pMid.rockerZ + 0.04)),
      new THREE.Vector3(-bodyHalfLen - 0.155, m.floorY + 0.008, 0),
      new THREE.Vector3(-bodyHalfLen + 0.04, m.floorY + 0.008, pMid.rockerZ + 0.04),
      new THREE.Vector3(-bodyHalfLen + 0.32, m.floorY + 0.008, pWide.rockerZ + 0.08),
    ];
    staticLimeGeos.push(createCurvedLightTube(lipPts, 0.0065, 24));

    [-0.32, 0.32].forEach((tieZ) => {
      const tieGeo = new THREE.CylinderGeometry(0.0065, 0.0065, 0.16, 8);
      tieGeo.rotateZ(-0.34);
      tieGeo.translate(-bodyHalfLen - 0.02, m.floorY + 0.08, tieZ);
      staticChromeGeos.push(tieGeo);
    });
  }

  ([-1, 1] as const).forEach((side) => {
    const xStations = [-wheelbaseHalf + tireRadius + 0.1, -0.32, 0.42, wheelbaseHalf - tireRadius - 0.1];
    const sillOffset = hasForgedCarbonAero ? 0.048 : 0.012;
    const sillPts = xStations.map((sx) => {
      const sp = sampleBodyPlanProfile(sx, m);
      return new THREE.Vector3(sx, m.floorY + 0.02, side * (sp.rockerZ + sillOffset));
    });
    staticAeroKitGeos.push(createCurvedLightTube(sillPts, hasForgedCarbonAero ? 0.032 : 0.022, 20));

    const bargeProf = sampleBodyPlanProfile(0.84, m);
    const bargeGeo = new THREE.BoxGeometry(
      hasForgedCarbonAero ? 0.36 : 0.24,
      hasForgedCarbonAero ? 0.14 : 0.085,
      0.02,
    );
    bargeGeo.rotateY(side * 0.14);
    bargeGeo.translate(
      0.84,
      m.floorY + (hasForgedCarbonAero ? 0.075 : 0.048),
      side * (bargeProf.rockerZ + (hasForgedCarbonAero ? 0.055 : 0.018)),
    );
    staticAeroKitGeos.push(bargeGeo);

    if (hasForgedCarbonAero) {
      const limePts = sillPts.map((pt) => new THREE.Vector3(pt.x, pt.y - 0.008, pt.z + side * 0.026));
      staticLimeGeos.push(createCurvedLightTube(limePts, 0.006, 20));

      const noseSideProf = sampleBodyPlanProfile(-bodyHalfLen + 0.28, m);
      const endGeo = new THREE.BoxGeometry(0.32, 0.13, 0.022);
      endGeo.translate(-bodyHalfLen + 0.22, m.floorY + 0.068, side * (noseSideProf.rockerZ + 0.075));
      staticAeroKitGeos.push(endGeo);

      [0.34, 0.43].forEach((diveY, dIdx) => {
        const dp = sampleBodyPlanProfile(-bodyHalfLen + 0.32, m);
        const dpGeo = new THREE.BoxGeometry(0.24 - dIdx * 0.03, 0.016, 0.095);
        dpGeo.rotateZ(0.22);
        dpGeo.rotateY(side * -0.28);
        dpGeo.translate(-bodyHalfLen + 0.32, diveY, side * (dp.shoulderZ + 0.01));
        staticAeroKitGeos.push(dpGeo);
      });
    }
  });

  const rearTailProf = sampleBodyPlanProfile(bodyHalfLen - 0.14, m);
  const diffuserSpanZ = rearTailProf.rockerZ * (hasForgedCarbonAero ? 1.88 : 1.72);
  const diffHousingGeo = new THREE.BoxGeometry(
    hasForgedCarbonAero ? 0.28 : 0.22,
    hasForgedCarbonAero ? 0.2 : 0.17,
    diffuserSpanZ,
  );
  diffHousingGeo.translate(bodyHalfLen - 0.14, m.floorY + 0.13, 0);
  staticAeroKitGeos.push(diffHousingGeo);

  const finRange = hasForgedCarbonAero
    ? [-3.5, -2.5, -1.5, -0.5, 0.5, 1.5, 2.5, 3.5]
    : [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5];
  const finSpacing = (diffuserSpanZ * 0.92) / (hasForgedCarbonAero ? 7.4 : 5.4);
  finRange.forEach((slot) => {
    const zSlot = slot * finSpacing;
    const curveBack = zSlot * zSlot * 0.11;
    const strakeGeo = new THREE.BoxGeometry(
      hasForgedCarbonAero ? 0.26 : 0.2,
      hasForgedCarbonAero ? 0.17 : 0.14,
      0.02,
    );
    strakeGeo.rotateZ(0.14);
    strakeGeo.translate(
      bodyHalfLen - (hasForgedCarbonAero ? 0.06 : 0.1) - curveBack,
      m.floorY + 0.125,
      zSlot,
    );
    staticAeroKitGeos.push(strakeGeo);
  });

  if (hasForgedCarbonAero) {
    const diffPts = [
      new THREE.Vector3(bodyHalfLen - 0.08, m.floorY + 0.045, -diffuserSpanZ * 0.45),
      new THREE.Vector3(bodyHalfLen + 0.03, m.floorY + 0.055, 0),
      new THREE.Vector3(bodyHalfLen - 0.08, m.floorY + 0.045, diffuserSpanZ * 0.45),
    ];
    staticLimeGeos.push(createCurvedLightTube(diffPts, 0.0065, 18));
  }

  const rainBezelGeo = new THREE.BoxGeometry(0.048, 0.076, 0.06);
  rainBezelGeo.translate(bodyHalfLen - 0.01, m.floorY + 0.15, 0);
  staticOpticalGeos.push(rainBezelGeo);

  const rainLightLed = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.056, 0.038), rainLightMat);
  rainLightLed.position.set(bodyHalfLen + 0.008, m.floorY + 0.15, 0);
  group.add(rainLightLed);

  // 7) BATCHED FRONT MATRIX LED DRL & VOLUMETRIC BEAMS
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
  staticOpticalGeos.push(createCurvedLightTube(noseIntakePts, 0.036, 24));

  const bridgePts = [
    sampleNoseSurface(0.11, -0.42, -0.018),
    new THREE.Vector3(-bodyHalfLen + 0.032, m.noseTipY + 0.068, 0),
    sampleNoseSurface(0.11, 0.42, -0.018),
  ];
  staticFrontDrlGeos.push(createCurvedLightTube(bridgePts, 0.0085, 20));

  const prismGeos: THREE.BufferGeometry[] = [];
  const beamConeGeos: THREE.BufferGeometry[] = [];
  const beamPoolGeos: THREE.BufferGeometry[] = [];

  ([-1, 1] as const).forEach((side) => {
    const housingPts = [
      sampleNoseSurface(0.12, side * 0.44, -0.018),
      sampleNoseSurface(0.25, side * 0.76, -0.022),
      sampleNoseSurface(0.47, side * 0.94, -0.018),
    ];
    staticOpticalGeos.push(createCurvedLightTube(housingPts, 0.032, 20));

    const upperDrlPts = [
      sampleNoseSurface(0.095, side * 0.42, 0.01),
      sampleNoseSurface(0.225, side * 0.75, 0.01),
      sampleNoseSurface(0.49, side * 0.955, 0.016),
    ];
    staticFrontDrlGeos.push(createCurvedLightTube(upperDrlPts, 0.0105, 20));

    const lowerDrlPts = [
      sampleNoseSurface(0.105, side * 0.46, -0.04),
      sampleNoseSurface(0.245, side * 0.76, -0.048),
      sampleNoseSurface(0.44, side * 0.925, -0.042),
    ];
    staticFrontDrlGeos.push(createCurvedLightTube(lowerDrlPts, 0.0085, 18));

    const fangTop = sampleNoseSurface(0.26, side * 0.85, -0.045);
    const fangMid = sampleNoseSurface(0.24, side * 0.88, -0.115);
    const fangBot = sampleNoseSurface(0.22, side * 0.86, -0.175);
    staticFrontDrlGeos.push(createCurvedLightTube([fangTop, fangMid, fangBot], 0.0065, 12));

    const housingCurve = new THREE.CatmullRomCurve3(housingPts);
    for (let p = 0; p < 4; p += 1) {
      const pt = housingCurve.getPointAt(0.16 + p * 0.22);
      const pGeo = new THREE.OctahedronGeometry(0.019, 0);
      pGeo.scale(0.65, 0.72, 1.05);
      pGeo.translate(pt.x - 0.016, pt.y + 0.002, pt.z);
      prismGeos.push(pGeo);
    }

    const zBeam = side * 0.56;
    const coneGeo = new THREE.ConeGeometry(0.42, 2.25, 20, 1, true);
    coneGeo.rotateZ(-Math.PI / 2 + 0.08);
    coneGeo.translate(-bodyHalfLen - 1.12, m.frontLightY - 0.14, zBeam);
    beamConeGeos.push(coneGeo);

    const poolGeo = new THREE.CircleGeometry(0.68, 20);
    poolGeo.rotateX(-Math.PI / 2);
    poolGeo.scale(1.42, 1, 0.68);
    poolGeo.translate(-bodyHalfLen - 1.52, 0.015, zBeam * 1.12);
    beamPoolGeos.push(poolGeo);
  });

  const matrixPrismsMesh = new THREE.Mesh(mergeStaticGeometries(prismGeos, true), matrixLensMat);
  matrixPrismsMesh.userData.hotspotId = 'lights';
  raycastTargets.push(matrixPrismsMesh);
  group.add(matrixPrismsMesh);

  headlightBeamGroup.add(
    new THREE.Mesh(mergeStaticGeometries(beamConeGeos, true), beamConeMat),
    new THREE.Mesh(mergeStaticGeometries(beamPoolGeos, true), floorPoolMat),
  );
  group.add(headlightBeamGroup);

  // 8) BATCHED CRIMSON OLED REAR LIGHT BLADE & LOUVER FINS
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
  staticOpticalGeos.push(createCurvedLightTube(rearCurvePts, 0.048, 32));

  const rearPrimaryPts = rearCurvePts.map(
    (p) => new THREE.Vector3(p.x + 0.054, p.y + 0.012, p.z),
  );
  group.add(new THREE.Mesh(createCurvedLightTube(rearPrimaryPts, 0.013, 32), rearOledMat));

  const rearLowerPts = rearCurvePts.map(
    (p) => new THREE.Vector3(p.x + 0.051, p.y - 0.02, p.z * 0.94),
  );
  staticRearBladeGeos.push(createCurvedLightTube(rearLowerPts, 0.008, 32));

  const rearCurve = new THREE.CatmullRomCurve3(rearCurvePts);
  const finCount = 14;
  for (let i = 0; i < finCount; i += 1) {
    const frac = i / (finCount - 1);
    if (Math.abs(frac - 0.5) < 0.085) continue;
    const pt = rearCurve.getPointAt(0.05 + frac * 0.9);
    const tangent = rearCurve.getTangentAt(0.05 + frac * 0.9);
    const finGeo = new THREE.BoxGeometry(0.028, 0.052, 0.015);
    finGeo.rotateY(Math.atan2(tangent.x, tangent.z));
    finGeo.translate(pt.x + 0.046, pt.y - 0.004, pt.z);
    staticRearBladeGeos.push(finGeo);
  }

  if (staticCarbonGeos.length > 0) {
    group.add(new THREE.Mesh(mergeStaticGeometries(staticCarbonGeos, true), carbonMat));
  }
  if (staticAeroKitGeos.length > 0) {
    group.add(new THREE.Mesh(mergeStaticGeometries(staticAeroKitGeos, true), aeroKitMat));
  }
  if (staticOpticalGeos.length > 0) {
    group.add(new THREE.Mesh(mergeStaticGeometries(staticOpticalGeos, true), opticalHousingMat));
  }
  if (staticFrontDrlGeos.length > 0) {
    const drlMesh = new THREE.Mesh(mergeStaticGeometries(staticFrontDrlGeos, true), frontDrlMat);
    drlMesh.userData.hotspotId = 'lights';
    raycastTargets.push(drlMesh);
    group.add(drlMesh);
  }
  if (staticRearBladeGeos.length > 0) {
    group.add(new THREE.Mesh(mergeStaticGeometries(staticRearBladeGeos, true), rearBladeMat));
  }
  if (staticLimeGeos.length > 0) {
    group.add(new THREE.Mesh(mergeStaticGeometries(staticLimeGeos, true), limeAccentMat));
  }
  if (staticChromeGeos.length > 0) {
    group.add(new THREE.Mesh(mergeStaticGeometries(staticChromeGeos, true), trimChromeMat));
  }
  if (staticCyanGeos.length > 0) {
    group.add(new THREE.Mesh(mergeStaticGeometries(staticCyanGeos, true), cyanAmbientMat));
  }
  if (staticInteriorGeos.length > 0) {
    cockpitGroup.add(new THREE.Mesh(mergeStaticGeometries(staticInteriorGeos, true), interiorMat));
  }
  if (staticInteriorAccentGeos.length > 0) {
    cockpitGroup.add(new THREE.Mesh(mergeStaticGeometries(staticInteriorAccentGeos, true), interiorAccentMat));
  }

  const brakeFlareGroup = new THREE.Group();
  brakeFlareGroup.visible = false;
  const brakeFlareMat = new THREE.MeshBasicMaterial({
    color: 0xff1e2d,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  const tailGlowGeo = new THREE.PlaneGeometry(rearSpanHalf * 2.18, 0.34);
  tailGlowGeo.rotateY(Math.PI / 2);
  tailGlowGeo.translate(bodyHalfLen + 0.14, rearLightY, 0);
  const rearRoadGlowGeo = new THREE.PlaneGeometry(2.6, rearSpanHalf * 2.4);
  rearRoadGlowGeo.rotateX(-Math.PI / 2);
  rearRoadGlowGeo.translate(bodyHalfLen + 1.35, 0.03, 0);
  brakeFlareGroup.add(new THREE.Mesh(mergeStaticGeometries([tailGlowGeo, rearRoadGlowGeo], true), brakeFlareMat));
  group.add(brakeFlareGroup);

  // 9) ACTIVE REAR AERO WING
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
    curveSegments: 14,
  });
  airfoilGeo.translate(0, 0, -wingSpan / 2);
  normalizeWorldBoxUVs(airfoilGeo, 1.8);

  const wingBodyGeos: THREE.BufferGeometry[] = [airfoilGeo];
  const wingAccentGeos: THREE.BufferGeometry[] = [];
  const edgeAccGeo = new THREE.BoxGeometry(0.02, 0.011, wingSpan - 0.04);
  edgeAccGeo.translate(0.185, -0.004, 0);
  wingAccentGeos.push(edgeAccGeo);

  ([-1, 1] as const).forEach((side) => {
    const epGeo = new THREE.BoxGeometry(
      hasForgedCarbonAero ? 0.5 : 0.38,
      hasForgedCarbonAero ? 0.185 : 0.105,
      0.022,
    );
    epGeo.translate(0.01, hasForgedCarbonAero ? 0.02 : 0.005, side * (wingSpan / 2 + 0.008));
    wingBodyGeos.push(epGeo);

    const epAcc = new THREE.BoxGeometry(hasForgedCarbonAero ? 0.32 : 0.24, 0.013, 0.026);
    epAcc.translate(0.03, hasForgedCarbonAero ? 0.068 : 0.04, side * (wingSpan / 2 + 0.01));
    wingAccentGeos.push(epAcc);
  });

  [-0.42, 0.42].forEach((zOff) => {
    const sbGeo = new THREE.BoxGeometry(0.11, 0.032, 0.03);
    sbGeo.translate(-0.02, 0.018, zOff);
    wingBodyGeos.push(sbGeo);
  });

  spoilerGroup.add(
    new THREE.Mesh(mergeStaticGeometries(wingBodyGeos, true), aeroKitMat),
    new THREE.Mesh(
      mergeStaticGeometries(wingAccentGeos, true),
      hasForgedCarbonAero ? limeAccentMat : trimChromeMat,
    ),
  );

  const spoilerStruts: THREE.Mesh[] = [];
  [-0.42, 0.42].forEach((zOff) => {
    const strut = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.022, 0.22, 10),
      trimChromeMat,
    );
    strut.position.set(-0.04, -0.1, zOff);
    spoilerGroup.add(strut);
    spoilerStruts.push(strut);
  });
  spoilerGroup.traverse((o) => {
    o.userData.hotspotId = 'wing';
  });
  raycastTargets.push(spoilerGroup);
  group.add(spoilerGroup);

  // 10) FOUR STAGGERED FORGED WHEELS (Batched spokes/tires/paddles per spinner!)
  const rimRadius =
    rim.size === 21 ? tireRadius * 0.78 : rim.size === 20 ? tireRadius * 0.72 : tireRadius * 0.65;

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x0c0e13,
    normalMap: pbrPack.tireNormal,
    normalScale: new THREE.Vector2(0.18, 0.18),
    roughnessMap: pbrPack.tireRoughness,
    roughness: 0.92,
    metalness: 0.02,
  });

  const alloyMat = new THREE.MeshStandardMaterial({
    color: isTrackMeshWheel
      ? 0xc4b59b
      : rim.size === 21
        ? 0xf8fafc
        : rim.size === 20
          ? 0xdbe4f0
          : 0x9aa6b8,
    normalMap: pbrPack.alloyNormal,
    normalScale: new THREE.Vector2(0.14, 0.14),
    roughnessMap: pbrPack.alloyRoughness,
    metalness: isTrackMeshWheel ? 0.9 : 0.94,
    roughness: isTrackMeshWheel ? 0.22 : 0.14,
    envMapIntensity: 1.7,
  });

  const wheelAccentMat = new THREE.MeshStandardMaterial({
    color: isTrackMeshWheel ? 0x1e293b : 0x0f172a,
    metalness: 0.72,
    roughness: 0.24,
  });

  const discMat = new THREE.MeshStandardMaterial({
    color: rotorTexture ? 0xe2e8f0 : 0x788496,
    normalMap: pbrPack.rotorNormal,
    normalScale: new THREE.Vector2(0.2, 0.2),
    roughnessMap: pbrPack.rotorRoughness,
    emissive: new THREE.Color(0xff4500),
    emissiveIntensity: 0,
    metalness: 0.86,
    roughness: 0.26,
  });
  if (rotorTexture) discMat.map = rotorTexture;

  const baseCaliperEmissive = caliper.id === 'obsidian' ? 0.22 : 0.78;
  const caliperMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(caliper.hex),
    emissive: new THREE.Color(caliper.emissiveHex),
    emissiveIntensity: baseCaliperEmissive,
    metalness: 0.56,
    roughness: 0.18,
    envMapIntensity: 1.5,
  });

  const wheelDefs: Array<{ wx: number; wz: number; isRear: boolean }> = [
    { wx: -wheelbaseHalf, wz: m.frontTrackHalf, isRear: false },
    { wx: -wheelbaseHalf, wz: -m.frontTrackHalf, isRear: false },
    { wx: wheelbaseHalf, wz: m.rearTrackHalf, isRear: true },
    { wx: wheelbaseHalf, wz: -m.rearTrackHalf, isRear: true },
  ];

  const spokeCount = rim.size === 21 ? 10 : rim.size === 20 ? 8 : 5;
  const wheelWellGeos: THREE.BufferGeometry[] = [];

  wheelDefs.forEach(({ wx, wz, isRear }) => {
    const wheelMount = new THREE.Group();
    wheelMount.position.set(wx, tireRadius, wz);
    const outSign = wz > 0 ? 1 : -1;
    const localTireW = isRear ? tireWidth * 1.08 : tireWidth;

    const wellBarrelGeo = new THREE.CylinderGeometry(
      tireRadius + 0.03,
      tireRadius + 0.03,
      localTireW + 0.11,
      28,
      1,
      true,
      Math.PI * 0.5,
      Math.PI,
    );
    wellBarrelGeo.rotateX(Math.PI / 2);
    wellBarrelGeo.translate(wx, tireRadius, wz - outSign * 0.055);
    wheelWellGeos.push(wellBarrelGeo);

    const wellBackingGeo = new THREE.CircleGeometry(tireRadius + 0.028, 24, 0, Math.PI);
    wellBackingGeo.translate(wx, tireRadius, wz - outSign * (localTireW * 0.54));
    wheelWellGeos.push(wellBackingGeo);

    const archFlareGeo = new THREE.TorusGeometry(tireRadius + 0.042, 0.02, 10, 28, Math.PI);
    archFlareGeo.translate(wx, tireRadius, wz + outSign * (localTireW * 0.42));
    wheelWellGeos.push(archFlareGeo);

    const steerPivot = new THREE.Group();
    if (!isRear) {
      frontWheelPivots.push(steerPivot);
    }

    const discGeo = new THREE.CylinderGeometry(rimRadius * 0.87, rimRadius * 0.87, 0.028, 36);
    discGeo.rotateX(Math.PI / 2);
    const disc = new THREE.Mesh(discGeo, discMat);
    disc.position.z = outSign * (localTireW / 2 - 0.056);
    steerPivot.add(disc);

    const caliperGeo = new THREE.TorusGeometry(
      rimRadius * 0.69,
      0.048,
      10,
      22,
      Math.PI * 0.45,
    );
    const caliperBlock = new THREE.Mesh(caliperGeo, caliperMat);
    caliperBlock.position.set(0, 0, outSign * (localTireW / 2 - 0.032));
    caliperBlock.rotation.z = wx < 0 ? -0.34 : Math.PI - 1.02;
    steerPivot.add(caliperBlock);

    const spinner = new THREE.Group();

    const treadWidth = localTireW - 0.056;
    const tireGeos: THREE.BufferGeometry[] = [];
    const treadGeo = new THREE.CylinderGeometry(tireRadius, tireRadius, treadWidth, 36);
    treadGeo.rotateX(Math.PI / 2);
    tireGeos.push(treadGeo);

    [-1, 1].forEach((sideSign) => {
      const shGeo = new THREE.TorusGeometry(tireRadius - 0.028, 0.028, 8, 36);
      shGeo.translate(0, 0, sideSign * (treadWidth / 2));
      tireGeos.push(shGeo);
    });

    const swGeo = new THREE.RingGeometry(rimRadius - 0.008, tireRadius - 0.022, 32);
    if (outSign < 0) swGeo.rotateY(Math.PI);
    swGeo.translate(0, 0, outSign * (localTireW / 2 - 0.006));
    tireGeos.push(swGeo);
    spinner.add(new THREE.Mesh(mergeStaticGeometries(tireGeos, true), tireMat));

    const alloyGeos: THREE.BufferGeometry[] = [];
    const accentGeos: THREE.BufferGeometry[] = [];

    const barrelGeo = new THREE.CylinderGeometry(
      rimRadius,
      rimRadius,
      localTireW - 0.07,
      28,
      1,
      true,
    );
    barrelGeo.rotateX(Math.PI / 2);
    accentGeos.push(barrelGeo);

    const hatGeo = new THREE.CylinderGeometry(rimRadius * 0.34, rimRadius * 0.34, 0.042, 16);
    hatGeo.rotateX(Math.PI / 2);
    hatGeo.translate(0, 0, outSign * (localTireW / 2 - 0.05));
    accentGeos.push(hatGeo);

    const lipGeo = new THREE.TorusGeometry(rimRadius - 0.01, isTrackMeshWheel ? 0.015 : 0.013, 8, 34);
    lipGeo.translate(0, 0, outSign * (localTireW / 2 + 0.002));
    alloyGeos.push(lipGeo);

    if (isTrackMeshWheel) {
      const meshSpokes = 10;
      for (let s = 0; s < meshSpokes; s += 1) {
        const baseAngle = (s * Math.PI * 2) / meshSpokes;
        [-0.14, 0.14].forEach((spread) => {
          const armAngle = baseAngle + spread;
          const armLen = rimRadius * 0.92;
          const armGeo = new THREE.BoxGeometry(armLen, 0.014, 0.018);
          armGeo.rotateZ(armAngle);
          armGeo.translate(
            Math.cos(armAngle) * (armLen * 0.5),
            Math.sin(armAngle) * (armLen * 0.5),
            outSign * (localTireW / 2 - 0.01),
          );
          alloyGeos.push(armGeo);
        });
      }
      const inRingGeo = new THREE.TorusGeometry(rimRadius * 0.52, 0.012, 8, 24);
      inRingGeo.translate(0, 0, outSign * (localTireW / 2 - 0.012));
      alloyGeos.push(inRingGeo);

      const clGeo = new THREE.CylinderGeometry(0.056, 0.064, 0.048, 6);
      clGeo.rotateX(Math.PI / 2);
      clGeo.translate(0, 0, outSign * (localTireW / 2 + 0.004));
      alloyGeos.push(clGeo);
    } else {
      const aeroRingGeo = new THREE.TorusGeometry(rimRadius * 0.78, 0.025, 8, 28);
      aeroRingGeo.translate(0, 0, outSign * (localTireW / 2 - 0.006));
      accentGeos.push(aeroRingGeo);

      for (let s = 0; s < spokeCount; s += 1) {
        const angle = (s * Math.PI * 2) / spokeCount;
        const bladeGeo = new THREE.BoxGeometry(rimRadius * 0.94, 0.03, 0.016);
        bladeGeo.rotateZ(angle + 0.24 * outSign);
        bladeGeo.translate(
          Math.cos(angle) * (rimRadius * 0.47),
          Math.sin(angle) * (rimRadius * 0.47),
          outSign * (localTireW / 2 - 0.003),
        );
        alloyGeos.push(bladeGeo);

        const padGeo = new THREE.BoxGeometry(rimRadius * 0.78, 0.042, 0.012);
        padGeo.rotateZ(angle + 0.22 * outSign);
        padGeo.translate(
          Math.cos(angle + 0.16) * (rimRadius * 0.52),
          Math.sin(angle + 0.16) * (rimRadius * 0.52),
          outSign * (localTireW / 2 - 0.009),
        );
        accentGeos.push(padGeo);
      }

      const hubGeo = new THREE.CylinderGeometry(0.066, 0.066, 0.036, 16);
      hubGeo.rotateX(Math.PI / 2);
      hubGeo.translate(0, 0, outSign * (localTireW / 2 + 0.002));
      alloyGeos.push(hubGeo);
    }

    spinner.add(
      new THREE.Mesh(mergeStaticGeometries(alloyGeos, true), alloyMat),
      new THREE.Mesh(mergeStaticGeometries(accentGeos, true), wheelAccentMat),
    );

    steerPivot.add(spinner);
    steerPivot.traverse((o) => {
      o.userData.hotspotId = 'brakes';
    });
    raycastTargets.push(steerPivot);
    wheelMount.add(steerPivot);
    wheelSpinners.push(spinner);
    rootGroup.add(wheelMount);
  });

  rootGroup.add(new THREE.Mesh(mergeStaticGeometries(wheelWellGeos, true), wheelWellMat));

  // 11) Custom GLSL Shader #4: AeroWindStreamlineGLSL (Cd 0.19 velocity ribbons)
  const diffuserStreamMat = createAeroWindStreamlineMaterial(0.24);
  const diffStreamGeos: THREE.BufferGeometry[] = [];
  [-0.38, 0.38].forEach((z) => {
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bodyHalfLen - 0.65, 0.09, z * 0.88),
      new THREE.Vector3(bodyHalfLen - 0.08, 0.14, z * 0.96),
      new THREE.Vector3(bodyHalfLen + 0.45, 0.22, z * 1.05),
    ]);
    diffStreamGeos.push(tagStreamKind(new THREE.TubeGeometry(curve, 24, 0.007, 5, false), 2.0));
  });
  group.add(new THREE.Mesh(mergeStaticGeometries(diffStreamGeos, true), diffuserStreamMat));

  const windTunnelGroup = new THREE.Group();
  windTunnelGroup.visible = false;

  const fullWindStreamMat = createAeroWindStreamlineMaterial(0.84);
  const roofPeakY = m.canopyPeakY + 0.06;
  const hoodY = m.fenderCrestY + 0.04;
  const streamlineDefs: Array<{ z: number; yLift: number; kind: 'roof' | 'flank' | 'venturi' }> = [
    { z: 0, yLift: 0.04, kind: 'roof' },
    { z: -0.34, yLift: 0.01, kind: 'roof' },
    { z: 0.34, yLift: 0.01, kind: 'roof' },
    { z: -0.68, yLift: -0.09, kind: 'roof' },
    { z: 0.68, yLift: -0.09, kind: 'roof' },
    { z: -1.08, yLift: -0.34, kind: 'flank' },
    { z: 1.08, yLift: -0.34, kind: 'flank' },
    { z: -0.52, yLift: 0, kind: 'venturi' },
    { z: -0.18, yLift: 0, kind: 'venturi' },
    { z: 0.18, yLift: 0, kind: 'venturi' },
    { z: 0.52, yLift: 0, kind: 'venturi' },
  ];

  const fullWindGeos: THREE.BufferGeometry[] = [];
  streamlineDefs.forEach(({ z, yLift, kind }) => {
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
    const tubeRadius = kind === 'venturi' ? 0.015 : 0.012;
    const kindCode = kind === 'venturi' ? 2.0 : kind === 'flank' ? 1.0 : 0.0;
    fullWindGeos.push(tagStreamKind(new THREE.TubeGeometry(curve, 40, tubeRadius, 5, false), kindCode));
  });
  windTunnelGroup.add(new THREE.Mesh(mergeStaticGeometries(fullWindGeos, true), fullWindStreamMat));
  group.add(windTunnelGroup);

  // 12) SOFT ELLIPTICAL CONTACT SHADOW
  const shadowGeo = new THREE.PlaneGeometry(bodyHalfLen * 2.65, m.rearHaunchHalfWidth * 3.15);
  shadowGeo.rotateX(-Math.PI / 2);
  const shadowMat = new THREE.MeshBasicMaterial({
    color: contactShadowTexture ? 0xffffff : 0x000000,
    transparent: true,
    opacity: contactShadowTexture ? 0.88 : 0.45,
    depthWrite: false,
  });
  if (contactShadowTexture) shadowMat.map = contactShadowTexture;
  const shadowPlane = new THREE.Mesh(shadowGeo, shadowMat);
  shadowPlane.position.y = 0.008;
  rootGroup.add(shadowPlane);

  return {
    group: rootGroup,
    refs: {
      chassisPivot,
      paintMat,
      glassMat,
      sillBatteryMat,
      xrayBatteryMat,
      diffuserStreamMat,
      fullWindStreamMat,
      frontDrlMat,
      matrixLensMat,
      rearOledMat,
      rearBladeMat,
      rainLightMat,
      brakeFlareGroup,
      brakeFlareMat,
      discMat,
      caliperMat,
      baseCaliperEmissive,
      interiorMat,
      interiorAccentMat,
      cabinAmbientMat: cyanAmbientMat,
      yokeGroup,
      headlightBeamGroup,
      spoilerGroup,
      spoilerBaseY,
      spoilerStruts,
      canopyGroup,
      canopyGlassMesh,
      underbodyMesh,
      xrayChassisGroup,
      xrayWireGroup,
      wheelSpinners,
      frontWheelPivots,
      tireRadius,
      cockpitY,
      dashBaseY,
      canopyPeakY: m.canopyPeakY,
      cockpitPovCowl,
      leftDoorPivot,
      rightDoorPivot,
      doorStruts,
      doorShellMeshes,
      windTunnelGroup,
      raycastTargets,
    },
  };
}
