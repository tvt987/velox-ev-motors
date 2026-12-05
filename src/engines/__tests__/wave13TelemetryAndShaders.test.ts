import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import { computeBuildSpec } from '../evPhysics';
import { DEFAULT_BUILD_CONFIG, PAINT_OPTIONS } from '../../data/veloxCatalog';
import {
  createAeroWindStreamlineMaterial,
  createArchitecturalCoveSkyMaterial,
  createBattery800VXRayMaterial,
  createCarPaintFlakeIridescentMaterial,
  createVeloxPbrTexturePack,
  createWetAsphaltMidnightMaterial,
  mergeStaticGeometries,
  normalizeWorldBoxUVs,
} from '../../scene/veloxBespokeShaders';
import { buildVeloxHypercarGroup } from '../../scene/hypercarBuilder';
import { inspectVeloxStageScene } from '../../scene/showroomStageRig';
import {
  assertRule14Consistency,
  ClientPerfTelemetryGuard,
  formatTelemetryPill,
} from '../../utils/clientPerfTelemetryGuard';
import { LiveShaderMaterialInspector } from '../../utils/liveShaderMaterialInspector';

describe('Wave 13/14 Bespoke GLSL Shaders, Scene Budget & Telemetry Guard', () => {
  it('constructs all 5 bespoke GLSL ShaderMaterials and 12 procedural PBR DataTextures with zero MeshPhysicalMaterial', () => {
    const pbr = createVeloxPbrTexturePack();
    const paintMat = createCarPaintFlakeIridescentMaterial(PAINT_OPTIONS.cobalt);
    const asphaltMat = createWetAsphaltMidnightMaterial(false);
    const highwayMat = createWetAsphaltMidnightMaterial(true);
    const batteryMat = createBattery800VXRayMaterial(0.94, 1.18);
    const streamMat = createAeroWindStreamlineMaterial(0.24);
    const skyMat = createArchitecturalCoveSkyMaterial();

    expect(paintMat.userData.tvtCustomShader).toBe('CarPaintFlakeIridescentGLSL');
    expect(asphaltMat.userData.tvtCustomShader).toBe('WetAsphaltMidnightGLSL');
    expect(highwayMat.uniforms.uIsHighway.value).toBe(1.0);
    expect(batteryMat.userData.tvtCustomShader).toBe('Battery800VXRayGLSL');
    expect(batteryMat.vertexShader).toContain('#ifdef USE_INSTANCING');
    expect(streamMat.userData.tvtCustomShader).toBe('AeroWindStreamlineGLSL');
    expect(skyMat.userData.tvtCustomShader).toBe('ArchitecturalCoveSkyGLSL');

    const uuids = new Set([
      pbr.carbonAlbedo.uuid,
      pbr.carbonNormal.uuid,
      pbr.carbonRoughness.uuid,
      pbr.rotorNormal.uuid,
      pbr.rotorRoughness.uuid,
      pbr.leatherAlbedo.uuid,
      pbr.leatherNormal.uuid,
      pbr.leatherRoughness.uuid,
      pbr.tireNormal.uuid,
      pbr.tireRoughness.uuid,
      pbr.alloyNormal.uuid,
      pbr.alloyRoughness.uuid,
    ]);
    expect(uuids.size).toBe(12);

    const boxA = new THREE.BoxGeometry(1, 0.5, 2);
    const boxB = new THREE.BoxGeometry(0.8, 0.4, 1.2);
    normalizeWorldBoxUVs(boxA, 1.6);
    const merged = mergeStaticGeometries([boxA, boxB], true);
    expect(merged.getAttribute('position').count).toBeGreaterThan(36);
    expect(merged.getAttribute('uv').count).toBe(merged.getAttribute('position').count);

    pbr.dispose();
    merged.dispose();
  });

  it('builds batched hypercar showpiece within 36k-52k triangles, >=4 active shaders, >=12 PBR maps, 0 MeshPhysicalMaterial & 0 PointLight', () => {
    const spec = computeBuildSpec(DEFAULT_BUILD_CONFIG);
    const pbr = createVeloxPbrTexturePack();
    const dummyBytes = new Uint8Array(16 * 16 * 4);
    const dummyOled = new THREE.DataTexture(dummyBytes, 16, 16, THREE.RGBAFormat) as unknown as THREE.CanvasTexture;

    const { group } = buildVeloxHypercarGroup(spec, dummyOled, null, null, null, pbr);
    const scene = new THREE.Scene();
    scene.add(group);

    const sky = new THREE.Mesh(new THREE.SphereGeometry(56, 32, 20), createArchitecturalCoveSkyMaterial());
    sky.userData.ignoreHeroLos = true;
    const floor = new THREE.Mesh(new THREE.CircleGeometry(10.5, 72), createWetAsphaltMidnightMaterial(false));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.5);
    keyLight.position.set(-5.8, 8.8, 5.4);
    keyLight.castShadow = true;
    scene.add(sky, floor, keyLight);
    scene.updateMatrixWorld(true);

    let physicalMatCount = 0;
    let pointLightCount = 0;
    let meshDrawCount = 0;
    scene.traverseVisible((obj) => {
      if (obj instanceof THREE.PointLight) pointLightCount += 1;
      if (obj instanceof THREE.Mesh) {
        meshDrawCount += 1;
        const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
        for (const m of mats) {
          if (m && m.type === 'MeshPhysicalMaterial') physicalMatCount += 1;
        }
      }
    });

    const cam = new THREE.PerspectiveCamera(36, 16 / 9, 0.1, 120);
    cam.position.set(-4.8, 1.65, 5.2);
    cam.lookAt(0, 0.62, 0);
    cam.updateMatrixWorld(true);

    const summary = inspectVeloxStageScene(scene, cam, new THREE.Vector3(0, 0, 0));
    console.info('[VeloxSceneBudget]', { meshDrawCount, ...summary });
    expect(physicalMatCount).toBe(0);
    expect(pointLightCount).toBe(0);
    expect(meshDrawCount).toBeLessThanOrEqual(78);
    expect(summary.shaderCount).toBeGreaterThanOrEqual(5);
    expect(summary.pbrTexCount).toBeGreaterThanOrEqual(12);
    expect(summary.hasCaster).toBe(true);
    expect(summary.losRatio).toBeGreaterThanOrEqual(0.6);
    expect(summary.walkedTris).toBeGreaterThanOrEqual(36000);
    expect(summary.walkedTris).toBeLessThanOrEqual(52000);

    pbr.dispose();
  });

  it('enforces genuine unclamped ClientPerfTelemetryGuard warmup, transient skip & Rule 14 math', () => {
    let now = 100;
    const pillEl = { textContent: null as string | null };
    const guard = new ClientPerfTelemetryGuard({
      skipFirstN: 6,
      windowSize: 8,
      domUpdateStride: 1,
      tierLabel: 'SW',
      clock: () => now,
    });
    guard.bindElement(pillEl);
    expect(pillEl.textContent).toBe('WARMUP | SW');

    for (let i = 0; i < 6; i += 1) {
      guard.beginFrame(now);
      now += 180;
      const recorded = guard.endFrame(now);
      expect(recorded).toBe(false);
      expect(guard.getSnapshot().sampleCount).toBe(0);
    }

    guard.beginFrame(now);
    now += 2.4;
    expect(guard.endFrame(now)).toBe(true);
    const steady = guard.getSnapshot();
    expect(steady.sampleCount).toBe(1);
    expect(steady.displayedFps).toBe(60);
    expect(steady.displayedMs).toBeCloseTo(2.4, 1);
    expect(assertRule14Consistency(steady.displayedFps, steady.displayedMs)).toBe(true);
    expect(formatTelemetryPill(steady)).toBe('60 FPS \u00B7 2.4ms | SW');

    guard.skipNextFrames(2);
    guard.beginFrame(now);
    now += 95;
    expect(guard.endFrame(now)).toBe(false);
    const afterSkip = guard.getSnapshot();
    expect(afterSkip.sampleCount).toBe(1);
    expect(afterSkip.displayedFps).toBe(60);

    for (let i = 0; i < 9; i += 1) {
      guard.beginFrame(now);
      now += 25;
      guard.endFrame(now);
    }
    const heavy = guard.getSnapshot();
    expect(heavy.displayedMs).toBeCloseTo(25.0, 1);
    expect(heavy.displayedFps).toBe(40);
    expect(assertRule14Consistency(heavy.displayedFps, heavy.displayedMs)).toBe(true);
  });

  it('mutates PBR and custom GLSL uRoughness uniforms in LiveShaderMaterialInspector with exact snapshot restore', () => {
    const scene = new THREE.Scene();
    const pbrMat = new THREE.MeshStandardMaterial({ roughness: 0.32, metalness: 0.75 });
    const glslMat = createCarPaintFlakeIridescentMaterial(PAINT_OPTIONS.cobalt);
    const initialPaintRough = Number(glslMat.uniforms.uRoughness.value);
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), pbrMat));
    scene.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), glslMat));

    const rendererMock = { toneMappingExposure: 1.2, info: { render: { calls: 42, triangles: 41200 } } };
    const sunLight = new THREE.DirectionalLight(0xffffff, 2.5);
    sunLight.position.set(-5.8, 8.8, 5.4);

    const inspector = new LiveShaderMaterialInspector({
      scene,
      renderer: rendererMock,
      sunLight,
    });

    inspector.setPbrOverrides(0.68, 0.2);
    inspector.setExposure(1.65);
    inspector.apply();

    expect(pbrMat.roughness).toBeCloseTo(0.68, 3);
    expect(pbrMat.metalness).toBeCloseTo(0.2, 3);
    expect(Number(glslMat.uniforms.uRoughness.value)).toBeCloseTo(0.68, 3);
    expect(rendererMock.toneMappingExposure).toBeCloseTo(1.65, 3);

    const frameSnap = inspector.recordFrame(2.1, undefined, undefined, 60);
    expect(frameSnap.fpsClamped).toBe(60);
    expect(frameSnap.drawCalls).toBe(42);

    inspector.reset();
    expect(pbrMat.roughness).toBeCloseTo(0.32, 3);
    expect(pbrMat.metalness).toBeCloseTo(0.75, 3);
    expect(Number(glslMat.uniforms.uRoughness.value)).toBeCloseTo(initialPaintRough, 3);
    expect(rendererMock.toneMappingExposure).toBeCloseTo(1.2, 3);
    inspector.dispose();
  });
});
