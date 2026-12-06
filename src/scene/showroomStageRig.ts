import * as THREE from 'three';
import { createShowroomStudioEnvironment } from './studioEnvironment';
import {
  createArchitecturalCoveSkyMaterial,
  createWetAsphaltMidnightMaterial,
  mergeStaticGeometries,
} from './veloxBespokeShaders';
import type { LightingEnv, ThemeMode } from '../types/velox';

export interface LightingRefs {
  scene: THREE.Scene;
  envDark: THREE.Texture;
  envPavilion: THREE.Texture | null;
  getPavilionEnv: () => THREE.Texture;
  hemi: THREE.HemisphereLight;
  keyLight: THREE.DirectionalLight;
  fillLight: THREE.DirectionalLight;
  rimCobalt: THREE.DirectionalLight;
  accentLime: THREE.DirectionalLight;
  showroomStageGroup: THREE.Group;
  floorMat: THREE.ShaderMaterial;
  skyMat: THREE.ShaderMaterial;
  ceilingSoftboxMat: THREE.MeshBasicMaterial;
  tunnelGroup: THREE.Group;
  pavilionGroup: THREE.Group;
}

const PBR_TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'bumpMap',
  'emissiveMap',
  'aoMap',
] as const;

function countGeoTriangles(geo: THREE.BufferGeometry): number {
  const index = geo.getIndex();
  if (index) return Math.floor(index.count / 3);
  const pos = geo.getAttribute('position');
  return pos ? Math.floor(pos.count / 3) : 0;
}

export function detectSwiftShader(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
      : String(gl.getParameter(gl.RENDERER) ?? '');
    return /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i.test(rendererStr);
  } catch {
    return false;
  }
}

export function detectIntegratedGpu(renderer: THREE.WebGLRenderer): boolean {
  try {
    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererStr = dbg
      ? String(gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) ?? '')
      : String(gl.getParameter(gl.RENDERER) ?? '');
    return /intel|iris|uhd|hd\s*graphics|vega|radeon\s+graphics|apple\s+m\d/i.test(rendererStr);
  } catch {
    return false;
  }
}

export function buildShowroomStageRig(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  isSwiftShader: boolean,
): LightingRefs {
  const envDark = createShowroomStudioEnvironment(renderer, 'dark');
  let envPavilionCache: THREE.Texture | null = null;
  scene.environment = envDark;

  const hemi = new THREE.HemisphereLight(0xf8fafc, 0x0f172a, 0.96);
  scene.add(hemi);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.55);
  keyLight.position.set(-5.8, 8.8, 5.4);
  keyLight.castShadow = true;
  const shadowMapDim = isSwiftShader ? 512 : 1024;
  keyLight.shadow.mapSize.set(shadowMapDim, shadowMapDim);
  keyLight.shadow.camera.near = 1.5;
  keyLight.shadow.camera.far = 22;
  keyLight.shadow.camera.left = -4.2;
  keyLight.shadow.camera.right = 4.2;
  keyLight.shadow.camera.top = 3.2;
  keyLight.shadow.camera.bottom = -3.2;
  keyLight.shadow.bias = -0.0005;
  keyLight.shadow.normalBias = 0.02;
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

  // Custom GLSL Shader #5: ArchitecturalCoveSkyGLSL
  const skyMat = createArchitecturalCoveSkyMaterial();
  const skyDomeGeo = new THREE.SphereGeometry(68, 36, 20);
  const skyDomeMesh = new THREE.Mesh(skyDomeGeo, skyMat);
  skyDomeMesh.userData.ignoreHeroLos = true;
  scene.add(skyDomeMesh);

  const showroomStageGroup = new THREE.Group();

  // Custom GLSL Shader #2: WetAsphaltMidnightGLSL Turntable Floor
  const floorGeo = new THREE.CircleGeometry(9.6, 84);
  floorGeo.rotateX(-Math.PI / 2);
  const floorMat = createWetAsphaltMidnightMaterial(false);
  const floorMesh = new THREE.Mesh(floorGeo, floorMat);
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  floorMesh.userData.ignoreHeroLos = true;
  showroomStageGroup.add(floorMesh);

  const softboxHousingMat = new THREE.MeshStandardMaterial({
    color: 0x161d29,
    metalness: 0.72,
    roughness: 0.3,
  });
  const ceilingSoftboxMat = new THREE.MeshBasicMaterial({
    color: 0xf8fafc,
    transparent: true,
    opacity: 0.92,
  });
  const sbHousings: THREE.BufferGeometry[] = [];
  const sbDiffusers: THREE.BufferGeometry[] = [];
  [-1.95, 0, 1.95].forEach((zPos, idx) => {
    const stripLen = idx === 1 ? 6.8 : 7.8;
    const stripWid = idx === 1 ? 0.16 : 0.34;
    const hGeo = new THREE.BoxGeometry(stripLen + 0.12, 0.05, stripWid + 0.08);
    hGeo.translate(0, 4.55, zPos);
    sbHousings.push(hGeo);

    const dGeo = new THREE.PlaneGeometry(stripLen, stripWid);
    dGeo.rotateX(Math.PI / 2);
    dGeo.translate(0, 4.52, zPos);
    sbDiffusers.push(dGeo);
  });
  showroomStageGroup.add(
    new THREE.Mesh(mergeStaticGeometries(sbHousings, true), softboxHousingMat),
    new THREE.Mesh(mergeStaticGeometries(sbDiffusers, true), ceilingSoftboxMat),
  );
  scene.add(showroomStageGroup);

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
  const tArchGeos: THREE.BufferGeometry[] = [];
  [-5.4, -3.2, -1.0, 1.2, 3.4, 5.6].forEach((xPos) => {
    const tGeo = new THREE.TorusGeometry(4.45, 0.02, 8, 36, Math.PI);
    tGeo.rotateY(Math.PI / 2);
    tGeo.translate(xPos, 0.02, 0);
    tArchGeos.push(tGeo);
  });
  const tRailGeos: THREE.BufferGeometry[] = [];
  [-2.75, 2.75].forEach((zLane) => {
    const rGeo = new THREE.BoxGeometry(11.6, 0.014, 0.055);
    rGeo.translate(0, 0.01, zLane);
    tRailGeos.push(rGeo);
  });
  tunnelGroup.add(
    new THREE.Mesh(mergeStaticGeometries(tArchGeos, true), archGlowMat),
    new THREE.Mesh(mergeStaticGeometries(tRailGeos, true), archRailMat),
  );
  scene.add(tunnelGroup);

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
  const pavilionRadius = 9.0;
  const colCount = 12;
  const pConcreteGeos: THREE.BufferGeometry[] = [];
  const pMullionGeos: THREE.BufferGeometry[] = [];
  for (let c = 0; c < colCount; c += 1) {
    const ang = (c * Math.PI * 2) / colCount;
    const pGeo = new THREE.BoxGeometry(0.32, 5.4, 0.44);
    pGeo.rotateY(-ang);
    pGeo.translate(Math.cos(ang) * pavilionRadius, 2.7, Math.sin(ang) * pavilionRadius);
    pConcreteGeos.push(pGeo);

    const midAng = ang + Math.PI / colCount;
    const mGeo = new THREE.BoxGeometry(0.05, 5.4, 0.07);
    mGeo.rotateY(-midAng);
    mGeo.translate(
      Math.cos(midAng) * (pavilionRadius + 0.15),
      2.7,
      Math.sin(midAng) * (pavilionRadius + 0.15),
    );
    pMullionGeos.push(mGeo);
  }
  const ringBeamGeo = new THREE.TorusGeometry(pavilionRadius, 0.22, 8, 40);
  ringBeamGeo.rotateX(Math.PI / 2);
  ringBeamGeo.translate(0, 5.25, 0);
  pConcreteGeos.push(ringBeamGeo);
  pavilionGroup.add(
    new THREE.Mesh(mergeStaticGeometries(pConcreteGeos, true), concreteMat),
    new THREE.Mesh(mergeStaticGeometries(pMullionGeos, true), glassMullionMat),
  );
  scene.add(pavilionGroup);

  const refs: LightingRefs = {
    scene,
    envDark,
    envPavilion: null,
    getPavilionEnv: () => {
      if (!envPavilionCache) {
        envPavilionCache = createShowroomStudioEnvironment(renderer, 'pavilion');
        refs.envPavilion = envPavilionCache;
      }
      return envPavilionCache;
    },
    hemi,
    keyLight,
    fillLight,
    rimCobalt,
    accentLime,
    showroomStageGroup,
    floorMat,
    skyMat,
    ceilingSoftboxMat,
    tunnelGroup,
    pavilionGroup,
  };
  return refs;
}

export function applyShowroomLightingEnv(
  L: LightingRefs,
  renderer: THREE.WebGLRenderer,
  paintMat: THREE.ShaderMaterial | null,
  driveModeActive: boolean,
  lightingEnv: LightingEnv,
  theme: ThemeMode,
): void {
  const setEnvDirtyChecked = (nextEnv: THREE.Texture) => {
    if (L.scene.environment !== nextEnv) {
      L.scene.environment = nextEnv;
    }
  };

  if (driveModeActive) {
    L.showroomStageGroup.visible = false;
    L.tunnelGroup.visible = false;
    L.pavilionGroup.visible = false;
    setEnvDirtyChecked(L.envDark);
    L.skyMat.uniforms.uDaylightMix.value = 0.0;
    L.skyMat.uniforms.uTunnelMix.value = 0.85;
    if (paintMat) paintMat.uniforms.uDaylightMix.value = 0.0;
    L.hemi.color.set(0x7dd3fc);
    L.hemi.groundColor.set(0x030712);
    L.hemi.intensity = 0.82;
    L.keyLight.color.set(0xc7e2ff);
    L.keyLight.intensity = 1.45;
    L.fillLight.color.set(0x38bdf8);
    L.fillLight.intensity = 0.85;
    L.rimCobalt.color.set(0x22d3ee);
    L.rimCobalt.intensity = 2.6;
    L.accentLime.color.set(0x84cc16);
    L.accentLime.intensity = 0.8;
    renderer.toneMappingExposure = 1.18;
    return;
  }

  L.showroomStageGroup.visible = true;

  if (lightingEnv === 'pavilion') {
    setEnvDirtyChecked(L.getPavilionEnv());
    L.skyMat.uniforms.uDaylightMix.value = 0.92;
    L.skyMat.uniforms.uTunnelMix.value = 0.0;
    L.floorMat.uniforms.uDaylightMix.value = 0.94;
    if (paintMat) paintMat.uniforms.uDaylightMix.value = 0.92;
    L.tunnelGroup.visible = false;
    L.pavilionGroup.visible = true;
    L.hemi.color.set(0xfffaf0);
    L.hemi.groundColor.set(0xc9c2b6);
    L.hemi.intensity = 1.48;
    L.keyLight.color.set(0xfff1d6);
    L.keyLight.intensity = 2.95;
    L.fillLight.color.set(0xe0f2fe);
    L.fillLight.intensity = 1.1;
    L.rimCobalt.color.set(0xdbeafe);
    L.rimCobalt.intensity = 1.15;
    L.accentLime.color.set(0xfff7ed);
    L.accentLime.intensity = 0.52;
    L.ceilingSoftboxMat.color.set(0xfff8eb);
    renderer.toneMappingExposure = 1.1;
  } else if (lightingEnv === 'tunnel') {
    setEnvDirtyChecked(L.envDark);
    L.skyMat.uniforms.uDaylightMix.value = 0.0;
    L.skyMat.uniforms.uTunnelMix.value = 1.0;
    L.floorMat.uniforms.uDaylightMix.value = 0.0;
    if (paintMat) paintMat.uniforms.uDaylightMix.value = 0.0;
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
    L.ceilingSoftboxMat.color.set(0x7dd3fc);
    renderer.toneMappingExposure = 1.26;
  } else if (lightingEnv === 'alpine') {
    setEnvDirtyChecked(L.getPavilionEnv());
    L.skyMat.uniforms.uDaylightMix.value = 1.0;
    L.skyMat.uniforms.uTunnelMix.value = 0.0;
    L.floorMat.uniforms.uDaylightMix.value = 1.0;
    if (paintMat) paintMat.uniforms.uDaylightMix.value = 1.0;
    L.tunnelGroup.visible = false;
    L.pavilionGroup.visible = false;
    L.hemi.color.set(0xffffff);
    L.hemi.groundColor.set(0xcbd5e1);
    L.hemi.intensity = 1.44;
    L.keyLight.color.set(0xfffbeb);
    L.keyLight.intensity = 2.85;
    L.fillLight.color.set(0xbfdbfe);
    L.fillLight.intensity = 0.95;
    L.rimCobalt.color.set(0x93c5fd);
    L.rimCobalt.intensity = 1.15;
    L.accentLime.color.set(0xe2e8f0);
    L.accentLime.intensity = 0.48;
    L.ceilingSoftboxMat.color.set(0xf8fafc);
    renderer.toneMappingExposure = 1.12;
  } else {
    const isLightUi = theme === 'light';
    setEnvDirtyChecked(isLightUi ? L.getPavilionEnv() : L.envDark);
    L.skyMat.uniforms.uDaylightMix.value = isLightUi ? 0.88 : 0.0;
    L.skyMat.uniforms.uTunnelMix.value = 0.0;
    L.floorMat.uniforms.uDaylightMix.value = isLightUi ? 0.88 : 0.0;
    if (paintMat) paintMat.uniforms.uDaylightMix.value = isLightUi ? 0.88 : 0.0;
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
    L.ceilingSoftboxMat.color.set(0xf8fafc);
    renderer.toneMappingExposure = 1.2;
  }
}

export interface SceneInspectionSummary {
  shaderCount: number;
  pbrTexCount: number;
  walkedTris: number;
  hasCaster: boolean;
  losRatio: number;
}

const losRaycaster = new THREE.Raycaster();
const losDir = new THREE.Vector3();
const losTarget = new THREE.Vector3();

export function inspectVeloxStageScene(
  scene: THREE.Scene,
  camera: THREE.Camera,
  carPos: THREE.Vector3,
): SceneInspectionSummary {
  const uniqueShaders = new Set<string>();
  const uniqueTextures = new Set<string>();
  let walkedTris = 0;
  let hasCaster = false;
  const nonHeroOccluders: THREE.Object3D[] = [];

  if (scene.environment instanceof THREE.Texture) {
    uniqueTextures.add(scene.environment.uuid);
  }

  scene.traverseVisible((obj) => {
    if (obj instanceof THREE.Light && obj.castShadow) {
      hasCaster = true;
    }
    if (obj instanceof THREE.Mesh) {
      if (obj.castShadow || obj.receiveShadow) {
        hasCaster = true;
      }
      const gTris = countGeoTriangles(obj.geometry);
      walkedTris += obj instanceof THREE.InstancedMesh ? gTris * obj.count : gTris;

      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      for (const mat of mats) {
        if (!mat) continue;
        if (mat instanceof THREE.ShaderMaterial || Boolean(mat.userData?.tvtCustomShader)) {
          const tag =
            typeof mat.userData?.tvtCustomShader === 'string'
              ? mat.userData.tvtCustomShader
              : mat.uuid;
          uniqueShaders.add(tag);
        }
        const rec = mat as unknown as Record<string, unknown>;
        for (const slot of PBR_TEXTURE_SLOTS) {
          const t = rec[slot];
          if (t instanceof THREE.Texture) {
            uniqueTextures.add(t.uuid);
          }
        }
      }

      let inHero = false;
      let p: THREE.Object3D | null = obj;
      while (p) {
        if (p.userData?.isHeroRoot || p.userData?.ignoreHeroLos) {
          inHero = true;
          break;
        }
        p = p.parent;
      }
      if (!inHero) {
        nonHeroOccluders.push(obj);
      }
    }
  });

  const sampleOffsets: Array<[number, number, number]> = [
    [0, 0.65, 0],
    [-1.1, 0.62, 0.45],
    [1.1, 0.68, -0.45],
    [0, 0.92, 0],
    [0, 0.42, 0],
  ];
  let unoccluded = 0;
  for (const [ox, oy, oz] of sampleOffsets) {
    losTarget.set(carPos.x + ox, oy, carPos.z + oz);
    losDir.subVectors(losTarget, camera.position);
    const dist = losDir.length();
    if (dist <= 0.05 || nonHeroOccluders.length === 0) {
      unoccluded += 1;
      continue;
    }
    losDir.divideScalar(dist);
    losRaycaster.set(camera.position, losDir);
    losRaycaster.near = 0.05;
    losRaycaster.far = Math.max(0.06, dist - 1.65);
    const hits = losRaycaster.intersectObjects(nonHeroOccluders, false);
    if (hits.length === 0) unoccluded += 1;
  }

  return {
    shaderCount: uniqueShaders.size,
    pbrTexCount: uniqueTextures.size,
    walkedTris,
    hasCaster,
    losRatio: Math.round((unoccluded / sampleOffsets.length) * 100) / 100,
  };
}
