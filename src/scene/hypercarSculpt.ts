import * as THREE from 'three';
import type { ModelId } from '../types/velox';

export interface HypercarSculptMetrics {
  halfLen: number;
  wheelbaseHalf: number;
  frontTrackHalf: number;
  rearTrackHalf: number;
  tireRadius: number;
  tireWidth: number;
  frontHalfWidth: number;
  waistHalfWidth: number;
  rearHaunchHalfWidth: number;
  noseTipY: number;
  hoodCenterY: number;
  fenderCrestY: number;
  shoulderMidY: number;
  rearHaunchY: number;
  tailDeckY: number;
  floorY: number;
  canopyStartX: number;
  canopyPeakX: number;
  canopyEndX: number;
  canopyPeakY: number;
  canopyBaseHalfW: number;
  cockpitY: number;
  spoilerBaseY: number;
  frontLightY: number;
  rearLightY: number;
  lidarHeaderX: number;
  lidarHeaderY: number;
  lidarTiltZ: number;
}

export function getHypercarSculptMetrics(modelId: ModelId): HypercarSculptMetrics {
  if (modelId === 'crossx') {
    return {
      halfLen: 2.38,
      wheelbaseHalf: 1.42,
      frontTrackHalf: 0.84,
      rearTrackHalf: 0.865,
      tireRadius: 0.4,
      tireWidth: 0.275,
      frontHalfWidth: 1.01,
      waistHalfWidth: 0.94,
      rearHaunchHalfWidth: 1.04,
      noseTipY: 0.41,
      hoodCenterY: 0.91,
      fenderCrestY: 1.0,
      shoulderMidY: 1.01,
      rearHaunchY: 1.08,
      tailDeckY: 1.02,
      floorY: 0.24,
      canopyStartX: -1.08,
      canopyPeakX: 0.14,
      canopyEndX: 2.02,
      canopyPeakY: 1.54,
      canopyBaseHalfW: 0.82,
      cockpitY: 0.93,
      spoilerBaseY: 1.06,
      frontLightY: 0.72,
      rearLightY: 0.89,
      lidarHeaderX: -0.52,
      lidarHeaderY: 1.42,
      lidarTiltZ: 0.34,
    };
  }

  if (modelId === 'urbans') {
    return {
      halfLen: 2.16,
      wheelbaseHalf: 1.32,
      frontTrackHalf: 0.775,
      rearTrackHalf: 0.8,
      tireRadius: 0.36,
      tireWidth: 0.25,
      frontHalfWidth: 0.93,
      waistHalfWidth: 0.86,
      rearHaunchHalfWidth: 0.96,
      noseTipY: 0.35,
      hoodCenterY: 0.78,
      fenderCrestY: 0.87,
      shoulderMidY: 0.88,
      rearHaunchY: 0.94,
      tailDeckY: 0.88,
      floorY: 0.195,
      canopyStartX: -0.94,
      canopyPeakX: 0.1,
      canopyEndX: 1.84,
      canopyPeakY: 1.37,
      canopyBaseHalfW: 0.74,
      cockpitY: 0.81,
      spoilerBaseY: 0.93,
      frontLightY: 0.61,
      rearLightY: 0.78,
      lidarHeaderX: -0.44,
      lidarHeaderY: 1.26,
      lidarTiltZ: 0.35,
    };
  }

  // Flagship GT-9: Wide, low-slung Pininfarina / Rimac Nevera / Porsche Taycan aerodynamic hypercar
  return {
    halfLen: 2.48,
    wheelbaseHalf: 1.48,
    frontTrackHalf: 0.84,
    rearTrackHalf: 0.88,
    tireRadius: 0.365,
    tireWidth: 0.27,
    frontHalfWidth: 1.02,
    waistHalfWidth: 0.92,
    rearHaunchHalfWidth: 1.07,
    noseTipY: 0.335,
    hoodCenterY: 0.74,
    fenderCrestY: 0.875,
    shoulderMidY: 0.865,
    rearHaunchY: 0.97,
    tailDeckY: 0.89,
    floorY: 0.18,
    canopyStartX: -1.06,
    canopyPeakX: 0.08,
    canopyEndX: 2.02,
    canopyPeakY: 1.29,
    canopyBaseHalfW: 0.78,
    cockpitY: 0.77,
    spoilerBaseY: 0.92,
    frontLightY: 0.56,
    rearLightY: 0.77,
    lidarHeaderX: -0.54,
    lidarHeaderY: 1.18,
    lidarTiltZ: 0.33,
  };
}

function clamp01(t: number): number {
  return Math.max(0, Math.min(1, t));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

function gaussian(x: number, center: number, sigma: number): number {
  const d = (x - center) / sigma;
  return Math.exp(-0.5 * d * d);
}

function evalCatmullRom2D(pts: Array<[number, number]>, t: number): [number, number] {
  const n = pts.length - 1;
  const scaled = clamp01(t) * n;
  const seg = Math.min(n - 1, Math.floor(scaled));
  const localT = scaled - seg;

  const p0 = pts[Math.max(0, seg - 1)];
  const p1 = pts[seg];
  const p2 = pts[seg + 1];
  const p3 = pts[Math.min(n, seg + 2)];

  const t2 = localT * localT;
  const t3 = t2 * localT;

  const evalAxis = (a: number, b: number, c: number, d: number) =>
    0.5 *
    (2 * b +
      (-a + c) * localT +
      (2 * a - 5 * b + 4 * c - d) * t2 +
      (-a + 3 * b - 3 * c + d) * t3);

  return [
    evalAxis(p0[0], p1[0], p2[0], p3[0]),
    evalAxis(p0[1], p1[1], p2[1], p3[1]),
  ];
}

/**
 * Evaluates wide, planted supercar plan-view half-widths & sculpted vertical contours along x in [-halfLen, +halfLen].
 */
export function sampleBodyPlanProfile(
  x: number,
  m: HypercarSculptMetrics,
): {
  shoulderZ: number;
  flankScoopZ: number;
  rockerZ: number;
  yFloor: number;
  yShoulder: number;
  yTopCenter: number;
  yFenderCrest: number;
  noseEndBlend: number;
  tailEndBlend: number;
} {
  const L = m.halfLen;
  const u = clamp01((x + L) / (2 * L)); // 0 at nose tip (-L), 1 at tail (+L)

  // Wide athletic Rimac/Taycan nose bumper rounding cleanly at corners (NOT a skinny pointy cone!)
  const noseRound = Math.pow(smoothstep(0.0, 0.068, u), 0.34);
  // Crisp athletic Kammback tail taper closing cleanly across rear transom
  const tailTaper = 1.0 - 0.1 * smoothstep(0.75, 0.96, u);
  const tailClose = Math.pow(1.0 - smoothstep(0.965, 1.0, u), 0.3);

  // Muscular widebody front fenders + coke-bottle sculpted waist + wide rear haunches
  const frontFenderBulge = gaussian(x, -m.wheelbaseHalf + 0.02, 0.58);
  const rearHaunchBulge = gaussian(x, m.wheelbaseHalf - 0.08, 0.66);
  const waistPinch = gaussian(x, -0.05, 0.72);

  const rawWidth =
    m.waistHalfWidth +
    (m.frontHalfWidth - m.waistHalfWidth) * frontFenderBulge +
    (m.rearHaunchHalfWidth - m.waistHalfWidth) * rearHaunchBulge -
    0.042 * waistPinch;

  const shoulderZ = rawWidth * noseRound * tailTaper * tailClose;

  // Lotus Evija / Rimac Nevera recessed side Venturi air-curtain channel between axles
  const doorScoopEnv = smoothstep(-1.02, -0.52, x) * (1.0 - smoothstep(0.55, 1.02, x));
  const flankScoopDepth = 0.115 * doorScoopEnv;
  const flankScoopZ = Math.max(0.0, shoulderZ - flankScoopDepth - 0.012);
  const rockerZ = Math.max(0.0, shoulderZ * 0.92 - 0.032 * doorScoopEnv);

  // Longitudinal vertical silhouette: low razor nose (0.335m) -> high arched fenders -> rising rear haunch -> Kammback tail
  const frontRise = smoothstep(0.0, 0.24, u);
  const rearKick = smoothstep(0.52, 0.82, u);
  const tailDrop = smoothstep(0.84, 1.0, u);

  // Underbody floor sweeps gracefully at front nose splitter lip & rear Venturi diffuser exit
  const frontUndercut = 0.075 * (1.0 - smoothstep(0.0, 0.065, u));
  const rearDiffuserKick = 0.125 * smoothstep(0.86, 1.0, u);
  const yFloor = m.floorY + frontUndercut + rearDiffuserKick;

  const yShoulderBase =
    m.noseTipY +
    (m.shoulderMidY - m.noseTipY) * Math.pow(frontRise, 0.65) +
    (m.rearHaunchY - m.shoulderMidY) * rearKick -
    (m.rearHaunchY - m.tailDeckY) * tailDrop;

  // Twin sweeping raised front fender crowns framing a low sculpted hood valley
  const hoodZone = smoothstep(0.04, 0.14, u) * (1.0 - smoothstep(0.28, 0.43, u));
  const fenderCrownBoost =
    Math.max(0.045, m.fenderCrestY - m.shoulderMidY + 0.04) * frontFenderBulge;
  const yFenderCrest = yShoulderBase + fenderCrownBoost;

  const hoodDip = (m.fenderCrestY - m.hoodCenterY) * 0.62 * hoodZone;
  const deckCrown = 0.032 * smoothstep(0.62, 0.92, u) * (1.0 - smoothstep(0.96, 1.0, u));
  const yTopCenter = yShoulderBase - hoodDip + deckCrown + 0.018 * (1.0 - hoodZone);

  const noseEndBlend = 1.0 - smoothstep(0.0, 0.045, u);
  const tailEndBlend = smoothstep(0.96, 1.0, u);

  return {
    shoulderZ,
    flankScoopZ,
    rockerZ,
    yFloor,
    yShoulder: yShoulderBase,
    yTopCenter,
    yFenderCrest,
    noseEndBlend,
    tailEndBlend,
  };
}

/**
 * Generates a watertight, C2-smooth continuous parametric lofted 3D hypercar monocoque BufferGeometry.
 * Zero boxy extrusions: wide athletic nose bumper, plunging hood valley between raised front fenders,
 * coke-bottle side air-curtain scoops, muscular widebody rear haunches hooding cleanly over staggered wheels,
 * and a crisp Kammback fastback tail transom.
 */
export function createLoftedMonocoqueGeometry(modelId: ModelId): THREE.BufferGeometry {
  const m = getHypercarSculptMetrics(modelId);
  const L = m.halfLen;

  const uStations: number[] = [];
  const addRange = (u0: number, u1: number, steps: number, includeFirst: boolean) => {
    for (let i = includeFirst ? 0 : 1; i <= steps; i += 1) {
      uStations.push(u0 + ((u1 - u0) * i) / steps);
    }
  };
  addRange(0.0, 0.1, 18, true);
  addRange(0.1, 0.34, 26, false);
  addRange(0.34, 0.66, 20, false);
  addRange(0.66, 0.9, 26, false);
  addRange(0.9, 1.0, 18, false);

  const Nu = uStations.length - 1;
  const halfSteps = 26;
  const Nv = halfSteps * 2;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const archR = m.tireRadius + 0.056;
  const archCenterY = m.tireRadius + 0.004;
  const wellRecessZ = m.frontTrackHalf - m.tireWidth * 0.72;

  for (let i = 0; i <= Nu; i += 1) {
    const u = uStations[i];
    const x = -L + u * 2 * L;
    const prof = sampleBodyPlanProfile(x, m);

    const isFrontApex = i === 0;
    const isRearApex = i === Nu;

    const dxFront = Math.abs(x + m.wheelbaseHalf);
    const dxRear = Math.abs(x - m.wheelbaseHalf);
    const activeDx = Math.min(dxFront, dxRear);
    const archEnvelope =
      activeDx < archR + 0.045
        ? smoothstep(archR + 0.045, archR - 0.035, activeDx)
        : 0;
    const archCeilingY =
      activeDx < archR
        ? archCenterY + Math.sqrt(Math.max(0, archR * archR - activeDx * activeDx))
        : archCenterY;

    const lowerFlankY = prof.yFloor + (prof.yShoulder - prof.yFloor) * 0.16;
    const midY = prof.yFloor + (prof.yShoulder - prof.yFloor) * 0.45;
    const upperShoulderY = prof.yShoulder - 0.025 * (1 - prof.noseEndBlend);

    const ctrlPts: Array<[number, number]> = [
      [0.0, prof.yFloor],
      [prof.rockerZ * 0.64, prof.yFloor],
      [prof.rockerZ, lowerFlankY],
      [prof.flankScoopZ, midY],
      [prof.shoulderZ, upperShoulderY],
      [prof.shoulderZ * 0.8, prof.yFenderCrest],
      [prof.shoulderZ * 0.38, prof.yTopCenter + (prof.yFenderCrest - prof.yTopCenter) * 0.34],
      [0.0, prof.yTopCenter],
    ];

    const halfProfile: Array<[number, number]> = [];
    for (let j = 0; j <= halfSteps; j += 1) {
      const t = j / halfSteps;
      let [z, y] = evalCatmullRom2D(ctrlPts, t);

      if (isFrontApex) {
        z = 0;
        y = m.noseTipY - 0.015;
      } else if (isRearApex) {
        z = 0;
        y = m.rearLightY - 0.04;
      } else if (archEnvelope > 0 && y < archCeilingY + 0.01 && z > wellRecessZ) {
        // Carve smooth circular wheel well pocket strictly below archCeilingY while keeping painted fender crown intact
        const verticalBlend = smoothstep(archCeilingY + 0.01, archCeilingY - 0.065, y);
        const pull = archEnvelope * verticalBlend;
        z = z + (wellRecessZ - z) * pull;
      }

      // Sculpted widebody fender lip wrapping cleanly over top of wheel arch
      if (archEnvelope > 0 && y >= archCeilingY - 0.01 && y <= archCeilingY + 0.17 && z > 0.42) {
        const lipBell = Math.sin(clamp01((y - (archCeilingY - 0.01)) / 0.18) * Math.PI);
        z += 0.036 * archEnvelope * lipBell;
      }

      halfProfile.push([Math.max(0, z), y]);
    }

    for (let j = 0; j <= Nv; j += 1) {
      let z: number;
      let y: number;
      if (j <= halfSteps) {
        [z, y] = halfProfile[j];
      } else {
        const [mz, my] = halfProfile[Nv - j];
        z = -mz;
        y = my;
      }
      positions.push(x, y, z);
      uvs.push(u, j / Nv);
    }
  }

  const stride = Nv + 1;
  for (let i = 0; i < Nu; i += 1) {
    for (let j = 0; j < Nv; j += 1) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, c);
      indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Evaluates the continuous teardrop wraparound smoked-glass canopy centerline & tumblehome width at u in [0, 1].
 */
export function sampleCanopyProfile(
  u: number,
  m: HypercarSculptMetrics,
): {
  x: number;
  yBase: number;
  yCrown: number;
  zBase: number;
  zCrown: number;
} {
  const x = m.canopyStartX + u * (m.canopyEndX - m.canopyStartX);
  const body = sampleBodyPlanProfile(x, m);

  // Sleek 26-deg Porsche Taycan / Rimac Nevera continuous S-raked windshield -> low crown -> Kammback fastback
  const rise = smoothstep(0.0, 0.43, u);
  const fall = 1.0 - smoothstep(0.43, 1.0, u);
  const domeFactor = u <= 0.43 ? Math.pow(rise, 0.92) : Math.pow(fall, 0.85);

  const yBase = body.yTopCenter - 0.038;
  const yCrown = yBase + (m.canopyPeakY - yBase) * domeFactor;

  const frontPinch = Math.pow(smoothstep(0.0, 0.24, u), 0.56);
  const rearPinch = 1.0 - 0.4 * Math.pow(smoothstep(0.38, 1.0, u), 1.15);
  const zBase = m.canopyBaseHalfW * frontPinch * rearPinch;
  const zCrown = zBase * (0.72 - 0.14 * smoothstep(0.55, 1.0, u));

  return { x, yBase, yCrown, zBase, zCrown };
}

/**
 * Computes exact flush windshield-header optical LiDAR slit pose embedded seamlessly inside the glasshouse dome.
 */
export function sampleFlushHeaderOpticalPose(modelId: ModelId): {
  x: number;
  y: number;
  tiltZ: number;
} {
  const m = getHypercarSculptMetrics(modelId);
  const c0 = sampleCanopyProfile(0.28, m);
  const c1 = sampleCanopyProfile(0.34, m);
  return {
    x: (c0.x + c1.x) * 0.5,
    y: (c0.yCrown + c1.yCrown) * 0.5 - 0.005,
    tiltZ: Math.atan2(c1.yCrown - c0.yCrown, c1.x - c0.x),
  };
}

/**
 * Generates a continuous 3D teardrop wraparound smoked-glass canopy BufferGeometry with realistic tumblehome.
 */
export function createLoftedCanopyGeometry(modelId: ModelId): THREE.BufferGeometry {
  const m = getHypercarSculptMetrics(modelId);
  const Nu = 54;
  const halfSteps = 18;
  const Nv = halfSteps * 2;

  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= Nu; i += 1) {
    const u = i / Nu;
    const c = sampleCanopyProfile(u, m);

    const midY = c.yBase + (c.yCrown - c.yBase) * 0.58;
    const shoulderY = c.yBase + (c.yCrown - c.yBase) * 0.92;
    const ctrlPts: Array<[number, number]> = [
      [0.0, c.yBase],
      [c.zBase * 0.96, c.yBase],
      [c.zBase * 0.89, midY],
      [c.zCrown, shoulderY],
      [c.zCrown * 0.5, c.yCrown - 0.003],
      [0.0, c.yCrown + 0.01],
    ];

    const halfProfile: Array<[number, number]> = [];
    for (let j = 0; j <= halfSteps; j += 1) {
      const t = j / halfSteps;
      let [z, y] = evalCatmullRom2D(ctrlPts, t);
      if (i === 0 || i === Nu) {
        z *= 0.02;
        y = c.yBase;
      }
      halfProfile.push([Math.max(0, z), y]);
    }

    for (let j = 0; j <= Nv; j += 1) {
      let z: number;
      let y: number;
      if (j <= halfSteps) {
        [z, y] = halfProfile[j];
      } else {
        const [mz, my] = halfProfile[Nv - j];
        z = -mz;
        y = my;
      }
      positions.push(c.x, y, z);
      uvs.push(u, j / Nv);
    }
  }

  const stride = Nv + 1;
  for (let i = 0; i < Nu; i += 1) {
    for (let j = 0; j < Nv; j += 1) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, c);
      indices.push(a, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth painted A-to-C pillar cantrail roof arch hugging the teardrop glasshouse shoulder.
 */
export function createCantrailArchGeometry(
  modelId: ModelId,
  side: -1 | 1,
): THREE.TubeGeometry {
  const m = getHypercarSculptMetrics(modelId);
  const pts: THREE.Vector3[] = [];
  const samples = 24;
  for (let i = 0; i <= samples; i += 1) {
    const u = 0.05 + (0.88 * i) / samples;
    const c = sampleCanopyProfile(u, m);
    const y = c.yBase + (c.yCrown - c.yBase) * 0.9;
    const z = side * (c.zCrown + 0.01);
    pts.push(new THREE.Vector3(c.x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  return new THREE.TubeGeometry(curve, 36, 0.028, 10, false);
}

/**
 * Generates a conformal curved front aero splitter hugging the exact sculpted lower nose bumper profile.
 */
export function createCurvedSplitterGeometry(
  modelId: ModelId,
  isForgedCarbon: boolean,
): THREE.ExtrudeGeometry {
  const m = getHypercarSculptMetrics(modelId);
  const protrudeX = isForgedCarbon ? 0.16 : 0.03;
  const extraZ = isForgedCarbon ? 0.09 : 0.005;
  const rearX = -m.halfLen + (isForgedCarbon ? 0.66 : 0.52);
  const frontTipX = -m.halfLen - protrudeX;

  const shape = new THREE.Shape();
  const steps = 16;

  // Trace -Z side from rear forward to nose tip using exact body plan width
  const rightEdge: Array<[number, number]> = [];
  for (let i = 0; i <= steps; i += 1) {
    const frac = i / steps;
    const x = rearX + frac * (frontTipX - rearX);
    const sampleX = Math.max(-m.halfLen + 0.02, x + protrudeX * 0.65);
    const prof = sampleBodyPlanProfile(sampleX, m);
    const z = (prof.rockerZ + extraZ) * (1 - 0.08 * frac);
    rightEdge.push([x, z]);
  }

  shape.moveTo(rearX, -rightEdge[0][1]);
  for (let i = 1; i < rightEdge.length; i += 1) {
    shape.lineTo(rightEdge[i][0], -rightEdge[i][1]);
  }
  shape.lineTo(frontTipX, 0);
  for (let i = rightEdge.length - 1; i >= 0; i -= 1) {
    shape.lineTo(rightEdge[i][0], rightEdge[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: isForgedCarbon ? 0.034 : 0.026,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.007,
    bevelSegments: 3,
    curveSegments: 20,
  });
  geo.rotateX(Math.PI / 2);
  return geo;
}

/**
 * Creates a smooth curved 3D ribbon/blade following a CatmullRomCurve3 (for curved DRLs & OLED lightbars).
 */
export function createCurvedLightTube(
  points: THREE.Vector3[],
  radius: number,
  tubularSegments = 32,
): THREE.TubeGeometry {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, tubularSegments, radius, 10, false);
}

/**
 * Creates a sculpted aerodynamic teardrop wing mirror shell on a sleek carbon stalk.
 */
export function createAerodynamicMirrorGroup(
  side: -1 | 1,
  paintMat: THREE.Material,
  carbonMat: THREE.Material,
  drlMat: THREE.Material,
): THREE.Group {
  const mirror = new THREE.Group();

  const stalkPts = [
    new THREE.Vector3(0.0, -0.02, 0.0),
    new THREE.Vector3(0.02, 0.015, side * 0.065),
    new THREE.Vector3(0.04, 0.032, side * 0.13),
  ];
  const stalkGeo = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(stalkPts), 14, 0.013, 8, false);
  mirror.add(new THREE.Mesh(stalkGeo, carbonMat));

  const capGeo = new THREE.SphereGeometry(0.064, 18, 14);
  capGeo.scale(1.65, 0.5, 1.05);
  const cap = new THREE.Mesh(capGeo, paintMat);
  cap.position.set(0.044, 0.04, side * 0.17);
  cap.rotation.y = side * -0.18;
  mirror.add(cap);

  const lensGeo = new THREE.CircleGeometry(0.038, 16);
  lensGeo.scale(1.42, 0.6, 1);
  lensGeo.rotateY(Math.PI / 2);
  const lens = new THREE.Mesh(lensGeo, carbonMat);
  lens.position.set(0.14, 0.038, side * 0.17);
  mirror.add(lens);

  const ledPts = [
    new THREE.Vector3(-0.04, 0.038, side * 0.132),
    new THREE.Vector3(-0.02, 0.038, side * 0.185),
    new THREE.Vector3(0.02, 0.038, side * 0.23),
  ];
  mirror.add(new THREE.Mesh(createCurvedLightTube(ledPts, 0.004, 14), drlMat));

  return mirror;
}

/**
 * Generates a high-precision radial studio turntable floor texture with metric scale ticks & degree callouts.
 */
export function createRadialTurntableFloorTexture(isLight: boolean): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const cx = size / 2;
  const cy = size / 2;

  const bgGrad = ctx.createRadialGradient(cx, cy, 40, cx, cy, size * 0.5);
  if (isLight) {
    bgGrad.addColorStop(0, '#f3f0ea');
    bgGrad.addColorStop(0.48, '#e8e4dc');
    bgGrad.addColorStop(0.84, '#dbd6cc');
    bgGrad.addColorStop(1, '#d1cbc0');
  } else {
    bgGrad.addColorStop(0, '#141b28');
    bgGrad.addColorStop(0.42, '#0d131d');
    bgGrad.addColorStop(0.78, '#080c13');
    bgGrad.addColorStop(1, '#05070c');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = isLight ? 'rgba(30, 41, 59, 0.05)' : 'rgba(148, 163, 184, 0.05)';
  ctx.lineWidth = 1;
  const step = 64;
  for (let p = 0; p <= size; p += step) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const rings = [
    { r: 196, alpha: isLight ? 0.14 : 0.2, width: 1.5 },
    { r: 268, alpha: isLight ? 0.2 : 0.28, width: 2.0 },
    { r: 344, alpha: isLight ? 0.26 : 0.36, width: 2.2 },
    { r: 422, alpha: isLight ? 0.13 : 0.18, width: 1.2 },
  ];
  rings.forEach(({ r, alpha, width }) => {
    ctx.strokeStyle = isLight
      ? `rgba(15, 23, 42, ${alpha})`
      : `rgba(56, 189, 248, ${alpha})`;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  });

  for (let deg = 0; deg < 360; deg += 5) {
    const rad = (deg * Math.PI) / 180;
    const isMajor = deg % 45 === 0;
    const isMid = deg % 15 === 0;
    const rInner = isMajor ? 326 : isMid ? 334 : 339;
    const rOuter = isMajor ? 356 : 349;
    ctx.strokeStyle = isLight
      ? isMajor
        ? 'rgba(15, 23, 42, 0.42)'
        : 'rgba(15, 23, 42, 0.18)'
      : isMajor
        ? 'rgba(132, 204, 22, 0.55)'
        : 'rgba(148, 163, 184, 0.24)';
    ctx.lineWidth = isMajor ? 2.2 : 1.1;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(rad) * rInner, cy + Math.sin(rad) * rInner);
    ctx.lineTo(cx + Math.cos(rad) * rOuter, cy + Math.sin(rad) * rOuter);
    ctx.stroke();
  }

  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.12)' : 'rgba(148, 163, 184, 0.14)';
  ctx.lineWidth = 1.2;
  ctx.setLineDash([8, 8]);
  ctx.beginPath();
  ctx.moveTo(cx - 420, cy);
  ctx.lineTo(cx + 420, cy);
  ctx.moveTo(cx, cy - 420);
  ctx.lineTo(cx, cy + 420);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.46)' : 'rgba(148, 163, 184, 0.48)';
  ctx.font = '600 15px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  [
    { label: '000°', rad: Math.PI },
    { label: '090°', rad: -Math.PI / 2 },
    { label: '180°', rad: 0 },
    { label: '270°', rad: Math.PI / 2 },
  ].forEach(({ label, rad }) => {
    ctx.fillText(label, cx + Math.cos(rad) * 376, cy + Math.sin(rad) * 376);
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Generates a soft elliptical multi-layer radial contact shadow CanvasTexture (ZERO rectangular edges).
 */
export function createSoftContactShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, w, h);

  ctx.save();
  ctx.translate(w / 2, h / 2);
  ctx.scale(1.0, 0.48);
  const outer = ctx.createRadialGradient(0, 0, 20, 0, 0, w * 0.46);
  outer.addColorStop(0.0, 'rgba(0, 0, 0, 0.88)');
  outer.addColorStop(0.45, 'rgba(0, 0, 0, 0.68)');
  outer.addColorStop(0.72, 'rgba(0, 0, 0, 0.28)');
  outer.addColorStop(0.9, 'rgba(0, 0, 0, 0.06)');
  outer.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.46, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  const tireSpots: Array<[number, number]> = [
    [w * 0.25, h * 0.28],
    [w * 0.25, h * 0.72],
    [w * 0.75, h * 0.27],
    [w * 0.75, h * 0.73],
  ];
  tireSpots.forEach(([tx, ty]) => {
    const g = ctx.createRadialGradient(tx, ty, 2, tx, ty, 44);
    g.addColorStop(0, 'rgba(0, 0, 0, 0.78)');
    g.addColorStop(0.55, 'rgba(0, 0, 0, 0.28)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(tx, ty, 44, 0, Math.PI * 2);
    ctx.fill();
  });

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface CockpitInteriorLayout {
  dashBaseY: number;
  cabinDeckApron: { x: number; y: number; z: number; sizeX: number; sizeY: number; sizeZ: number };
  povCenterBridge: { x: number; y: number; z: number; sizeX: number; sizeY: number; sizeZ: number };
  dashWing: { x: number; y: number; z: number; sizeX: number; sizeY: number; sizeZ: number };
  dashAmbientPipe: { x: number; y: number; z: number; sizeX: number; sizeY: number; sizeZ: number };
  oledBezel: {
    x: number;
    y: number;
    z: number;
    depthX: number;
    heightY: number;
    widthZ: number;
    rotationZ: number;
    displayWidth: number;
    displayHeight: number;
    trimWidth: number;
  };
  yokePosition: { x: number; y: number; z: number };
}

/**
 * Computes recessed 3D cockpit & panoramic OLED dimensions guaranteed to sit strictly
 * underneath the sloped Catmull-Rom windshield glass dome across gt9, urbans, and crossx.
 */
export function getCockpitInteriorLayout(modelId: 'gt9' | 'urbans' | 'crossx'): CockpitInteriorLayout {
  const m = getHypercarSculptMetrics(modelId);
  const dashBaseY = m.shoulderMidY + 0.008;

  return {
    dashBaseY,
    cabinDeckApron: {
      x: -0.06,
      y: dashBaseY - 0.015,
      z: 0,
      sizeX: 0.78,
      sizeY: 0.04,
      sizeZ: m.canopyBaseHalfW * 1.24,
    },
    povCenterBridge: {
      x: 0.1,
      y: dashBaseY + 0.032,
      z: -0.04,
      sizeX: 0.78,
      sizeY: 0.085,
      sizeZ: 0.22,
    },
    dashWing: {
      x: -0.34,
      y: dashBaseY + 0.028,
      z: 0,
      sizeX: 0.22,
      sizeY: 0.068,
      sizeZ: m.canopyBaseHalfW * 1.18,
    },
    dashAmbientPipe: {
      x: -0.225,
      y: dashBaseY + 0.056,
      z: 0,
      sizeX: 0.014,
      sizeY: 0.008,
      sizeZ: m.canopyBaseHalfW * 1.12,
    },
    oledBezel: {
      x: -0.27,
      y: dashBaseY + 0.116,
      z: 0.09,
      depthX: 0.018,
      heightY: 0.115,
      widthZ: 0.42,
      rotationZ: -0.1,
      // Exact 3.66:1 aspect match to 1024x280 canvas texture (0.404 / 0.1104 = 3.659:1)
      displayWidth: 0.404,
      displayHeight: 0.1104,
      trimWidth: 0.408,
    },
    yokePosition: {
      x: -0.09,
      y: dashBaseY + 0.068,
      z: 0.165,
    },
  };
}
