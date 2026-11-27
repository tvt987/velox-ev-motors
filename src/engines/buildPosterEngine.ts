import { formatCurrency } from './evPhysics';
import { generateQrMatrix } from './vietQr';
import type {
  BuildPosterMetadata,
  BuildPosterRenderResult,
  ComputedBuildSpec,
  Language,
  LightingEnv,
} from '../types/velox';

export const POSTER_WIDTH = 1600;
export const POSTER_HEIGHT = 900;

const STUDIO_ENV_LABELS: Record<LightingEnv, { en: string; vi: string }> = {
  obsidian: { en: 'OBSIDIAN STUDIO', vi: 'OBSIDIAN STUDIO' },
  tunnel: { en: 'MIDNIGHT TUNNEL', vi: 'MIDNIGHT TUNNEL' },
  alpine: { en: 'ALPINE DAYLIGHT', vi: 'ALPINE DAYLIGHT' },
  pavilion: { en: 'ARCHITECTURAL DAYLIGHT PAVILION', vi: 'DAYLIGHT PAVILION KIẾN TRÚC' },
};

/**
 * Generates a deterministic QR build verification string encoding the build fingerprint & price.
 */
export function buildPosterVerificationPayload(spec: ComputedBuildSpec): string {
  return [
    'VELOX-SPEC',
    'v6.0',
    spec.buildCode,
    spec.model.code,
    spec.paint.id,
    spec.aeroPackage.id,
    spec.wheelStyle.id,
    `${spec.rim.size}IN`,
    spec.caliper.id,
    spec.autonomousFsd ? 'FSD' : 'STD',
    `${spec.totalPriceVnd}VND`,
  ].join('|');
}

/**
 * Builds deterministic structured metadata & QR matrix dimensions for the 1600x900 Studio Spec Poster.
 */
export function buildSpecPosterMetadata(
  spec: ComputedBuildSpec,
  options?: {
    lang?: Language;
    lightingEnv?: LightingEnv;
    dateIso?: string;
  },
): BuildPosterMetadata {
  const lang: Language = options?.lang ?? 'en';
  const lightingEnv: LightingEnv = options?.lightingEnv ?? 'obsidian';
  const generatedDateIso = (options?.dateIso ?? new Date().toISOString()).slice(0, 10);
  const qrPayload = buildPosterVerificationPayload(spec);
  const qrMatrix = generateQrMatrix(qrPayload);

  const paintName = lang === 'vi' ? spec.paint.nameVi : spec.paint.nameEn;
  const aeroPackageName = lang === 'vi' ? spec.aeroPackage.nameVi : spec.aeroPackage.nameEn;
  const wheelStyleName = lang === 'vi' ? spec.wheelStyle.nameVi : spec.wheelStyle.nameEn;
  const caliperName = lang === 'vi' ? spec.caliper.nameVi : spec.caliper.nameEn;
  const interiorName = lang === 'vi' ? spec.interior.nameVi : spec.interior.nameEn;

  return {
    width: POSTER_WIDTH,
    height: POSTER_HEIGHT,
    filename: `${spec.buildCode}-velox-studio-poster.png`,
    buildCode: spec.buildCode,
    modelName: spec.model.name,
    modelCode: spec.model.code,
    drivetrain: lang === 'vi' ? spec.model.drivetrainVi : spec.model.drivetrainEn,
    batteryChemistry:
      lang === 'vi' ? spec.model.batteryChemistryVi : spec.model.batteryChemistryEn,
    paintName,
    paintHex: spec.paint.hex,
    aeroPackageName,
    wheelSummary: `${spec.rim.size}" • ${wheelStyleName}`,
    caliperName,
    caliperHex: spec.caliper.hex,
    interiorName,
    fsdLabel: spec.autonomousFsd
      ? lang === 'vi'
        ? 'Velox Pilot L3+ FSD (Đã kích hoạt)'
        : 'Velox Pilot L3+ FSD Active'
      : lang === 'vi'
        ? 'Hỗ trợ lái tiêu chuẩn'
        : 'Standard Driver Assist',
    priceVndFormatted: formatCurrency(spec.totalPriceVnd, 'VND'),
    priceUsdFormatted: formatCurrency(spec.totalPriceVnd, 'USD'),
    studioEnvLabel: STUDIO_ENV_LABELS[lightingEnv][lang],
    generatedDateIso,
    qrPayload,
    qrMatrixSize: qrMatrix.size,
    telemetryCards: [
      {
        label: '0–100 KM/H',
        value: `${spec.zeroToHundredSec.toFixed(2)} s`,
        sub: spec.model.id === 'gt9' ? '2.10s Launch Overboost' : `${spec.model.topSpeedKmh} km/h Top`,
      },
      {
        label: 'WLTP RANGE',
        value: `${spec.wltpRangeKm} km`,
        sub: `${spec.model.batteryGrossKwh} kWh ${spec.model.voltageArchitecture}V`,
      },
      {
        label: 'AERO / MASS',
        value: `Cd ${spec.effectiveCd.toFixed(3)}`,
        sub: `${spec.effectiveWeightKg.toLocaleString('en-US')} kg Curb`,
      },
      {
        label: 'PEAK OUTPUT',
        value: `${spec.model.horsepower} hp`,
        sub: `${spec.model.torqueNm} Nm Torque`,
      },
      {
        label: '800V DC FAST',
        value: `${spec.model.charge10to80Min} min`,
        sub: `${spec.model.peakChargeKw} kW Peak`,
      },
    ],
  };
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.lineTo(x + w - rad, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rad);
  ctx.lineTo(x + w, y + h - rad);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  ctx.lineTo(x + rad, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rad);
  ctx.lineTo(x, y + rad);
  ctx.quadraticCurveTo(x, y, x + rad, y);
  ctx.closePath();
}

function drawFallbackSilhouette(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  paintHex: string,
  isLight: boolean,
): void {
  ctx.save();
  const cx = x + w / 2;
  const cy = y + h * 0.6;
  ctx.strokeStyle = isLight ? 'rgba(15,23,42,0.18)' : 'rgba(148,163,184,0.18)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x + 60, cy + 72);
  ctx.lineTo(x + w - 60, cy + 72);
  ctx.stroke();

  // Sleek vector hypercar side profile fallback
  ctx.fillStyle = paintHex;
  ctx.beginPath();
  ctx.moveTo(cx - 330, cy + 44);
  ctx.bezierCurveTo(cx - 320, cy - 10, cx - 220, cy - 46, cx - 120, cy - 52);
  ctx.bezierCurveTo(cx - 45, cy - 115, cx + 80, cy - 118, cx + 195, cy - 62);
  ctx.bezierCurveTo(cx + 275, cy - 42, cx + 335, cy - 8, cx + 340, cy + 44);
  ctx.closePath();
  ctx.fill();

  // Smoked teardrop canopy
  ctx.fillStyle = '#090d16';
  ctx.beginPath();
  ctx.moveTo(cx - 118, cy - 50);
  ctx.bezierCurveTo(cx - 42, cy - 106, cx + 78, cy - 108, cx + 188, cy - 56);
  ctx.closePath();
  ctx.fill();

  // Front & rear forged wheels
  [cx - 210, cx + 215].forEach((wx) => {
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(wx, cy + 44, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(wx, cy + 44, 34, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.restore();
}

/**
 * Renders the live 3D WebGL canvas + complete specification dossier + scannable QR verification code
 * onto an offscreen 1600x900 Canvas 2D and returns a high-resolution PNG data URL.
 */
export function renderBuildPosterToDataUrl(
  spec: ComputedBuildSpec,
  options?: {
    sourceCanvas?: HTMLCanvasElement | null;
    lang?: Language;
    lightingEnv?: LightingEnv;
    dateIso?: string;
  },
): BuildPosterRenderResult {
  const metadata = buildSpecPosterMetadata(spec, options);
  const lightingEnv: LightingEnv = options?.lightingEnv ?? 'obsidian';
  const isLight = lightingEnv === 'pavilion' || lightingEnv === 'alpine';

  const canvas = document.createElement('canvas');
  canvas.width = POSTER_WIDTH;
  canvas.height = POSTER_HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Unable to acquire 2D rendering context for build poster export.');
  }

  // Palette tuned cleanly to studio environment
  const bgTop = isLight ? '#f4f2ec' : '#090c12';
  const bgBottom = isLight ? '#e4e0d8' : '#0f141e';
  const cardFill = isLight ? 'rgba(255, 255, 255, 0.88)' : 'rgba(17, 22, 31, 0.92)';
  const cardBorder = isLight ? '#cbd5e1' : '#232c3d';
  const inkPrimary = isLight ? '#0b0f17' : '#f3f5f8';
  const inkSecondary = isLight ? '#334155' : '#b6c0cf';
  const inkMuted = isLight ? '#64748b' : '#7b8699';
  const accentCobalt = '#2563eb';
  const accentLime = isLight ? '#4d7c0f' : '#84cc16';

  // 1) Architectural Canvas Background
  const bgGrad = ctx.createLinearGradient(0, 0, POSTER_WIDTH, POSTER_HEIGHT);
  bgGrad.addColorStop(0, bgTop);
  bgGrad.addColorStop(1, bgBottom);
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, POSTER_WIDTH, POSTER_HEIGHT);

  // Subtle architectural drafting grid
  ctx.strokeStyle = isLight ? 'rgba(15, 23, 42, 0.045)' : 'rgba(148, 163, 184, 0.045)';
  ctx.lineWidth = 1;
  for (let gx = 0; gx <= POSTER_WIDTH; gx += 40) {
    ctx.beginPath();
    ctx.moveTo(gx, 0);
    ctx.lineTo(gx, POSTER_HEIGHT);
    ctx.stroke();
  }
  for (let gy = 0; gy <= POSTER_HEIGHT; gy += 40) {
    ctx.beginPath();
    ctx.moveTo(0, gy);
    ctx.lineTo(POSTER_WIDTH, gy);
    ctx.stroke();
  }

  // 2) Top Editorial Header Strip
  ctx.fillStyle = isLight ? 'rgba(255,255,255,0.75)' : 'rgba(13, 18, 27, 0.9)';
  ctx.fillRect(0, 0, POSTER_WIDTH, 82);
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(0, 82);
  ctx.lineTo(POSTER_WIDTH, 82);
  ctx.stroke();

  // Velox Geometric V Mark
  ctx.save();
  ctx.translate(48, 22);
  ctx.fillStyle = inkPrimary;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(9.5, 0);
  ctx.lineTo(18, 24);
  ctx.lineTo(26.5, 0);
  ctx.lineTo(36, 0);
  ctx.lineTo(22, 32);
  ctx.lineTo(14, 32);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#84cc16';
  ctx.fillRect(10.5, 34.5, 15, 3.2);
  ctx.restore();

  ctx.fillStyle = inkPrimary;
  ctx.font = '700 24px "Space Grotesk", "Inter", system-ui, sans-serif';
  ctx.fillText('VELOX EV MOTORS', 100, 44);
  ctx.fillStyle = inkMuted;
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillText(
    `BESPOKE STUDIO SPECIFICATION SHEET  •  ${metadata.studioEnvLabel}`,
    100,
    64,
  );

  // Right Header Build ID Pill
  drawRoundedRect(ctx, POSTER_WIDTH - 360, 18, 312, 46, 10);
  ctx.fillStyle = cardFill;
  ctx.fill();
  ctx.strokeStyle = cardBorder;
  ctx.stroke();

  ctx.fillStyle = inkMuted;
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillText('BUILD ID', POSTER_WIDTH - 342, 36);
  ctx.fillStyle = accentLime;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(metadata.buildCode, POSTER_WIDTH - 342, 55);

  ctx.fillStyle = inkMuted;
  ctx.font = '500 12px "JetBrains Mono", monospace';
  ctx.textAlign = 'right';
  ctx.fillText(metadata.generatedDateIso, POSTER_WIDTH - 64, 46);
  ctx.textAlign = 'left';

  // 3) Left Hero 3D Stage Frame (980 x 552)
  const heroX = 48;
  const heroY = 108;
  const heroW = 980;
  const heroH = 552;

  ctx.save();
  drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 16);
  ctx.clip();

  const stageGrad = ctx.createRadialGradient(
    heroX + heroW * 0.5,
    heroY + heroH * 0.45,
    40,
    heroX + heroW * 0.5,
    heroY + heroH * 0.5,
    heroW * 0.62,
  );
  if (lightingEnv === 'pavilion') {
    stageGrad.addColorStop(0, '#f7f5ef');
    stageGrad.addColorStop(1, '#ded9ce');
  } else if (lightingEnv === 'alpine') {
    stageGrad.addColorStop(0, '#eef3f9');
    stageGrad.addColorStop(1, '#cfd9e7');
  } else if (lightingEnv === 'tunnel') {
    stageGrad.addColorStop(0, '#071429');
    stageGrad.addColorStop(1, '#030711');
  } else {
    stageGrad.addColorStop(0, '#141b28');
    stageGrad.addColorStop(1, '#070a10');
  }
  ctx.fillStyle = stageGrad;
  ctx.fillRect(heroX, heroY, heroW, heroH);

  const src = options?.sourceCanvas;
  if (src && src.width > 0 && src.height > 0) {
    const srcAspect = src.width / src.height;
    const dstAspect = heroW / heroH;
    let drawW = heroW;
    let drawH = heroH;
    let offsetX = heroX;
    let offsetY = heroY;
    if (srcAspect > dstAspect) {
      drawH = heroH;
      drawW = heroH * srcAspect;
      offsetX = heroX - (drawW - heroW) / 2;
    } else {
      drawW = heroW;
      drawH = heroW / srcAspect;
      offsetY = heroY - (drawH - heroH) / 2;
    }
    ctx.drawImage(src, offsetX, offsetY, drawW, drawH);
  } else {
    drawFallbackSilhouette(ctx, heroX, heroY, heroW, heroH, metadata.paintHex, isLight);
  }

  // Crisp subtle bottom badge inside hero frame
  drawRoundedRect(ctx, heroX + 20, heroY + heroH - 54, 460, 34, 8);
  ctx.fillStyle = isLight ? 'rgba(255,255,255,0.84)' : 'rgba(9, 12, 18, 0.8)';
  ctx.fill();
  ctx.fillStyle = metadata.paintHex;
  ctx.beginPath();
  ctx.arc(heroX + 38, heroY + heroH - 37, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = inkPrimary;
  ctx.font = '600 12px "JetBrains Mono", monospace';
  ctx.fillText(
    `${metadata.modelName.toUpperCase()}  •  ${metadata.paintName.toUpperCase()}`,
    heroX + 54,
    heroY + heroH - 33,
  );
  ctx.restore();

  drawRoundedRect(ctx, heroX, heroY, heroW, heroH, 16);
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // 4) Right Specification Column (492 x 552)
  const panelX = 1056;
  const panelY = 108;
  const panelW = 496;
  const panelH = 552;

  drawRoundedRect(ctx, panelX, panelY, panelW, panelH, 16);
  ctx.fillStyle = cardFill;
  ctx.fill();
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Model Badge & Title
  drawRoundedRect(ctx, panelX + 28, panelY + 26, 72, 24, 6);
  ctx.fillStyle = 'rgba(37, 99, 235, 0.16)';
  ctx.fill();
  ctx.fillStyle = accentCobalt;
  ctx.font = '700 12px "JetBrains Mono", monospace';
  ctx.fillText(metadata.modelCode, panelX + 44, panelY + 42);

  ctx.fillStyle = accentLime;
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillText(metadata.batteryChemistry.toUpperCase(), panelX + 114, panelY + 42);

  ctx.fillStyle = inkPrimary;
  ctx.font = '700 34px "Space Grotesk", "Inter", system-ui, sans-serif';
  ctx.fillText(metadata.modelName, panelX + 28, panelY + 90);

  ctx.fillStyle = inkSecondary;
  ctx.font = '500 13px "Inter", system-ui, sans-serif';
  ctx.fillText(metadata.drivetrain, panelX + 28, panelY + 114);

  // Divider
  ctx.strokeStyle = cardBorder;
  ctx.beginPath();
  ctx.moveTo(panelX + 28, panelY + 132);
  ctx.lineTo(panelX + panelW - 28, panelY + 132);
  ctx.stroke();

  // 6 Bespoke Option Rows
  const specRows: Array<{ label: string; value: string; dotHex?: string }> = [
    { label: 'EXTERIOR FINISH', value: metadata.paintName, dotHex: metadata.paintHex },
    { label: 'AERO PACKAGE', value: metadata.aeroPackageName },
    { label: 'FORGED WHEELS', value: metadata.wheelSummary },
    { label: 'BRAKE CALIPERS', value: metadata.caliperName, dotHex: metadata.caliperHex },
    { label: 'CABIN INTERIOR', value: metadata.interiorName },
    { label: 'AUTONOMOUS SUITE', value: metadata.fsdLabel },
  ];

  specRows.forEach((row, idx) => {
    const ry = panelY + 162 + idx * 45;
    ctx.fillStyle = inkMuted;
    ctx.font = '600 10px "JetBrains Mono", monospace';
    ctx.fillText(row.label, panelX + 28, ry);

    let textX = panelX + 28;
    if (row.dotHex) {
      ctx.fillStyle = row.dotHex;
      ctx.beginPath();
      ctx.arc(panelX + 35, ry + 15, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isLight ? 'rgba(0,0,0,0.22)' : 'rgba(255,255,255,0.3)';
      ctx.lineWidth = 1;
      ctx.stroke();
      textX = panelX + 49;
    }

    ctx.fillStyle = inkPrimary;
    ctx.font = '600 14px "Inter", system-ui, sans-serif';
    ctx.fillText(row.value, textX, ry + 20);
  });

  // Configured Total Price Card (VND + USD)
  drawRoundedRect(ctx, panelX + 24, panelY + panelH - 116, panelW - 48, 92, 12);
  ctx.fillStyle = isLight ? 'rgba(15, 23, 42, 0.05)' : 'rgba(9, 12, 18, 0.82)';
  ctx.fill();
  ctx.strokeStyle = accentCobalt;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.fillStyle = inkMuted;
  ctx.font = '600 11px "JetBrains Mono", monospace';
  ctx.fillText('CONFIGURED TOTAL (VND / USD)', panelX + 42, panelY + panelH - 92);

  ctx.fillStyle = accentLime;
  ctx.font = '700 28px "JetBrains Mono", monospace';
  ctx.fillText(metadata.priceVndFormatted, panelX + 42, panelY + panelH - 58);

  ctx.fillStyle = inkSecondary;
  ctx.font = '600 14px "JetBrains Mono", monospace';
  ctx.fillText(
    `USD Equiv: ${metadata.priceUsdFormatted}  •  0% VN EV Registration Fee`,
    panelX + 42,
    panelY + panelH - 36,
  );

  // 5) Bottom Engineering Telemetry & QR Build Verification Strip
  const stripX = 48;
  const stripY = 684;
  const stripH = 168;
  const qrBoxW = 356;
  const cardsTotalW = POSTER_WIDTH - 96 - qrBoxW - 20;
  const cardGap = 14;
  const cardW = (cardsTotalW - cardGap * 4) / 5;

  metadata.telemetryCards.forEach((card, idx) => {
    const cx = stripX + idx * (cardW + cardGap);
    drawRoundedRect(ctx, cx, stripY, cardW, stripH, 14);
    ctx.fillStyle = cardFill;
    ctx.fill();
    ctx.strokeStyle = cardBorder;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = inkMuted;
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillText(card.label, cx + 20, stripY + 38);

    ctx.fillStyle = idx <= 1 ? accentLime : inkPrimary;
    ctx.font = '700 28px "JetBrains Mono", monospace';
    ctx.fillText(card.value, cx + 20, stripY + 92);

    ctx.fillStyle = inkSecondary;
    ctx.font = '500 12px "JetBrains Mono", monospace';
    ctx.fillText(card.sub, cx + 20, stripY + 132);
  });

  // Scannable QR Verification Card
  const qrCardX = POSTER_WIDTH - 48 - qrBoxW;
  drawRoundedRect(ctx, qrCardX, stripY, qrBoxW, stripH, 14);
  ctx.fillStyle = cardFill;
  ctx.fill();
  ctx.strokeStyle = cardBorder;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  const qrMatrix = generateQrMatrix(metadata.qrPayload);
  const qrFrameSize = 132;
  const qrX = qrCardX + 18;
  const qrY = stripY + 18;

  ctx.fillStyle = '#ffffff';
  drawRoundedRect(ctx, qrX, qrY, qrFrameSize, qrFrameSize, 8);
  ctx.fill();

  const quiet = 8;
  const cellSize = (qrFrameSize - quiet * 2) / qrMatrix.size;
  ctx.fillStyle = '#090b0f';
  for (let r = 0; r < qrMatrix.size; r += 1) {
    for (let c = 0; c < qrMatrix.size; c += 1) {
      if (qrMatrix.modules[r * qrMatrix.size + c]) {
        ctx.fillRect(
          qrX + quiet + c * cellSize,
          qrY + quiet + r * cellSize,
          Math.ceil(cellSize),
          Math.ceil(cellSize),
        );
      }
    }
  }

  const qrTextX = qrX + qrFrameSize + 18;
  ctx.fillStyle = accentCobalt;
  ctx.font = '700 11px "JetBrains Mono", monospace';
  ctx.fillText('QR BUILD VERIFICATION', qrTextX, stripY + 42);

  ctx.fillStyle = inkPrimary;
  ctx.font = '700 18px "JetBrains Mono", monospace';
  ctx.fillText(metadata.buildCode, qrTextX, stripY + 72);

  ctx.fillStyle = inkSecondary;
  ctx.font = '500 11px "Inter", system-ui, sans-serif';
  ctx.fillText('Deterministic FNV-1a Spec Hash', qrTextX, stripY + 98);
  ctx.fillText('MBBank VietQR Allocation Ready', qrTextX, stripY + 118);

  ctx.fillStyle = inkMuted;
  ctx.font = '600 10px "JetBrains Mono", monospace';
  ctx.fillText('VELOX ATELIER v6.0', qrTextX, stripY + 144);

  const dataUrl = canvas.toDataURL('image/png');
  return {
    dataUrl,
    width: POSTER_WIDTH,
    height: POSTER_HEIGHT,
    filename: metadata.filename,
    metadata,
  };
}

export function triggerPngDownload(dataUrl: string, filename: string): void {
  const anchor = document.createElement('a');
  anchor.href = dataUrl;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
}
