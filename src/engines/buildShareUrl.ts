import {
  AERO_PACKAGE_OPTIONS,
  CALIPER_OPTIONS,
  DEFAULT_BUILD_CONFIG,
  EV_MODELS,
  INTERIOR_OPTIONS,
  PAINT_OPTIONS,
  RIM_OPTIONS,
  WHEEL_STYLE_OPTIONS,
} from '../data/veloxCatalog';
import type {
  AeroPackageId,
  BuildConfig,
  CaliperId,
  InteriorId,
  ModelId,
  PaintId,
  RimSize,
  WheelStyleId,
} from '../types/velox';

const HASH_PREFIX = '#build=';
const VALID_INTERIORS = new Set<InteriorId>(INTERIOR_OPTIONS.map((i) => i.id));

/**
 * Encodes a complete customized Velox build into a deterministic, URL-safe hash string
 * (`#build=gt9.cobalt.20.gt-standard.aero-blade.gold.nappa.1`) for instant buyer sharing.
 */
export function encodeBuildToHash(config: BuildConfig): string {
  const modelId: ModelId = config.modelId in EV_MODELS ? config.modelId : DEFAULT_BUILD_CONFIG.modelId;
  const paintId: PaintId = config.paintId in PAINT_OPTIONS ? config.paintId : DEFAULT_BUILD_CONFIG.paintId;
  const rimSize: RimSize = config.rimSize in RIM_OPTIONS ? config.rimSize : DEFAULT_BUILD_CONFIG.rimSize;
  const aeroId: AeroPackageId =
    config.aeroPackageId && config.aeroPackageId in AERO_PACKAGE_OPTIONS
      ? config.aeroPackageId
      : (DEFAULT_BUILD_CONFIG.aeroPackageId ?? 'gt-standard');
  const wheelStyleId: WheelStyleId =
    config.wheelStyleId && config.wheelStyleId in WHEEL_STYLE_OPTIONS
      ? config.wheelStyleId
      : (DEFAULT_BUILD_CONFIG.wheelStyleId ?? 'aero-blade');
  const caliperId: CaliperId =
    config.caliperId && config.caliperId in CALIPER_OPTIONS
      ? config.caliperId
      : (DEFAULT_BUILD_CONFIG.caliperId ?? 'gold');
  const interiorId: InteriorId = VALID_INTERIORS.has(config.interiorId)
    ? config.interiorId
    : DEFAULT_BUILD_CONFIG.interiorId;
  const fsdFlag = config.autonomousFsd ? '1' : '0';

  const parts = [
    modelId,
    paintId,
    String(rimSize),
    aeroId,
    wheelStyleId,
    caliperId,
    interiorId,
    fsdFlag,
  ];
  return `${HASH_PREFIX}${parts.join('.')}`;
}

/**
 * Strictly parses and validates a `#build=...` URL hash (or raw `build=...` string)
 * back into a complete BuildConfig. Returns null if the hash is missing or malformed.
 */
export function decodeBuildFromHash(rawHash: string): BuildConfig | null {
  if (!rawHash || typeof rawHash !== 'string') return null;
  const trimmed = rawHash.trim();
  const normalized = trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
  if (!normalized.startsWith(HASH_PREFIX)) return null;

  const payload = decodeURIComponent(normalized.slice(HASH_PREFIX.length)).trim();
  if (!payload) return null;

  const segments = payload.split('.');
  if (segments.length !== 8) return null;

  const [
    rawModel,
    rawPaint,
    rawRim,
    rawAero,
    rawWheelStyle,
    rawCaliper,
    rawInterior,
    rawFsd,
  ] = segments;

  if (!(rawModel in EV_MODELS)) return null;
  if (!(rawPaint in PAINT_OPTIONS)) return null;

  const rimNum = Number(rawRim);
  if (!Number.isInteger(rimNum) || !(rimNum in RIM_OPTIONS)) return null;

  if (!(rawAero in AERO_PACKAGE_OPTIONS)) return null;
  if (!(rawWheelStyle in WHEEL_STYLE_OPTIONS)) return null;
  if (!(rawCaliper in CALIPER_OPTIONS)) return null;
  if (!VALID_INTERIORS.has(rawInterior as InteriorId)) return null;
  if (rawFsd !== '0' && rawFsd !== '1') return null;

  return {
    modelId: rawModel as ModelId,
    paintId: rawPaint as PaintId,
    rimSize: rimNum as RimSize,
    aeroPackageId: rawAero as AeroPackageId,
    wheelStyleId: rawWheelStyle as WheelStyleId,
    caliperId: rawCaliper as CaliperId,
    interiorId: rawInterior as InteriorId,
    autonomousFsd: rawFsd === '1',
  };
}

/**
 * Builds a complete shareable URL by replacing any existing hash fragment with `#build=...`.
 */
export function buildShareableBuildUrl(config: BuildConfig, baseHref: string): string {
  const hash = encodeBuildToHash(config);
  const hashIdx = baseHref.indexOf('#');
  const cleanBase = hashIdx >= 0 ? baseHref.slice(0, hashIdx) : baseHref;
  return `${cleanBase}${hash}`;
}
