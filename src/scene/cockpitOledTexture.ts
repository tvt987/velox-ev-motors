import * as THREE from 'three';
import type { DriveMode } from '../types/velox';

export interface CockpitOledData {
  speedKmh: number;
  batterySocPct: number;
  frontTorquePct: number;
  rearTorquePct: number;
  driveMode: DriveMode;
  downforceKg: number;
  powerKw: number;
  modelCode: string;
  ambientHex?: string;
}

export interface CockpitOledController {
  texture: THREE.CanvasTexture;
  update: (data: CockpitOledData) => void;
  dispose: () => void;
}

export function createCockpitOledController(): CockpitOledController {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 280;
  const ctx = canvas.getContext('2d');

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;

  let lastSig = '';

  const update = (data: CockpitOledData) => {
    const sig = `${Math.round(data.speedKmh)}|${Math.round(data.batterySocPct)}|${data.frontTorquePct}|${data.driveMode}|${Math.round(data.downforceKg)}|${data.modelCode}|${data.ambientHex ?? ''}`;
    if (sig === lastSig || !ctx) return;
    lastSig = sig;

    const w = canvas.width;
    const h = canvas.height;

    // Deep obsidian OLED background with subtle scanline grid
    const bgGrad = ctx.createLinearGradient(0, 0, w, 0);
    bgGrad.addColorStop(0, '#040812');
    bgGrad.addColorStop(0.5, '#071326');
    bgGrad.addColorStop(1, '#040812');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Accent color driven by Cabin Ambient LED or Drive Mode
    const accent =
      data.ambientHex ??
      (data.driveMode === 'track'
        ? '#ef4444'
        : data.driveMode === 'sport'
          ? '#38bdf8'
          : '#84cc16');

    // Top & bottom glowing border rails
    ctx.fillStyle = accent;
    ctx.fillRect(0, 0, w, 5);
    ctx.fillStyle = accent;
    ctx.globalAlpha = 0.5;
    ctx.fillRect(0, h - 4, w, 4);
    ctx.globalAlpha = 1.0;

    // Subtle telemetry grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    for (let x = 32; x < w; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 12);
      ctx.lineTo(x, h - 12);
      ctx.stroke();
    }

    // LEFT CLUSTER: Battery SOC & 800V Pack Telemetry
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText('800V SOLID-STATE SOC', 36, 48);

    ctx.fillStyle = '#a3e635';
    ctx.font = '700 66px "JetBrains Mono", monospace';
    ctx.fillText(`${Math.round(data.batterySocPct)}%`, 36, 126);

    // Battery bar
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.fillRect(36, 148, 250, 18);
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(36, 148, Math.round(250 * (data.batterySocPct / 100)), 18);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(`DRAW ${Math.round(data.powerKw)} kW  •  ${data.modelCode}`, 36, 212);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`DOWNFORCE ${Math.round(data.downforceKg)} kg`, 36, 244);

    // CENTER CLUSTER: Hero Digital Speedometer & Power Arc (generous padding -> zero clipping!)
    const cx = w / 2;
    const cy = 152;
    const radius = 92;

    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI * 0.78, Math.PI * 2.22, false);
    ctx.strokeStyle = 'rgba(51, 65, 85, 0.7)';
    ctx.lineWidth = 11;
    ctx.stroke();

    const speedRatio = Math.max(0.03, Math.min(1, data.speedKmh / 320));
    const endAngle = Math.PI * 0.78 + speedRatio * Math.PI * 1.44;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, Math.PI * 0.78, endAngle, false);
    ctx.strokeStyle = accent;
    ctx.lineWidth = 11;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 76px "JetBrains Mono", monospace';
    ctx.fillText(String(Math.round(data.speedKmh)).padStart(3, '0'), cx, cy + 16);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('KM/H', cx, cy + 48);

    // Active Drive Mode Pill above speedo
    const modeLabel =
      data.driveMode === 'track'
        ? 'LUDICROUS TRACK'
        : data.driveMode === 'sport'
          ? 'SPORT AWD'
          : 'ECO CRUISE';
    ctx.fillStyle = accent;
    ctx.font = '700 16px "JetBrains Mono", monospace';
    ctx.fillText(modeLabel, cx, 32);

    // RIGHT CLUSTER: Dual-Motor e-AWD Torque Vectoring Split
    const rx = w - 36;
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText('e-AWD TORQUE VECTOR', rx, 48);

    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 32px "JetBrains Mono", monospace';
    ctx.fillText(`F ${data.frontTorquePct}%  /  R ${data.rearTorquePct}%`, rx, 98);

    // Torque Split Dual Bar
    const barW = 260;
    const barX = rx - barW;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
    ctx.fillRect(barX, 120, barW, 20);
    const frontW = Math.round(barW * (data.frontTorquePct / 100));
    ctx.fillStyle = '#22d3ee';
    ctx.fillRect(barX, 120, frontW, 20);
    ctx.fillStyle = '#84cc16';
    ctx.fillRect(barX + frontW, 120, barW - frontW, 20);

    ctx.fillStyle = '#cbd5e1';
    ctx.font = '600 17px "JetBrains Mono", monospace';
    ctx.fillText('FRONT SiC-F', barX + 112, 166);
    ctx.fillText('REAR SiC-R', rx, 166);

    ctx.fillStyle = accent;
    ctx.font = '700 20px "JetBrains Mono", monospace';
    ctx.fillText('VELOX OS 4.0 TELEMETRY', rx, 236);

    texture.needsUpdate = true;
  };

  // Render initial frame
  update({
    speedKmh: 0,
    batterySocPct: 92,
    frontTorquePct: 42,
    rearTorquePct: 58,
    driveMode: 'sport',
    downforceKg: 0,
    powerKw: 1,
    modelCode: 'GT-9',
  });

  return {
    texture,
    update,
    dispose: () => {
      texture.dispose();
    },
  };
}
