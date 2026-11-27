import type { ComputedBuildSpec, Language, StageViewMode, ThemeMode } from '../types/velox';

interface EvStudioBlueprintProps {
  spec: ComputedBuildSpec;
  mode: Exclude<StageViewMode, '3d'>;
  theme: ThemeMode;
  lang: Language;
  compactForPrint?: boolean;
}

const SILHOUETTE_PATHS = {
  gt9: {
    body: 'M 118 265 C 122 232, 162 208, 240 198 L 320 154 C 392 126, 518 124, 608 152 L 708 192 C 742 200, 766 218, 770 250 L 766 276 L 686 276 A 54 54 0 0 0 578 276 L 296 276 A 54 54 0 0 0 188 276 L 122 276 Z',
    glass: 'M 272 195 L 336 158 C 402 136, 510 135, 592 158 L 656 190 L 272 195 Z',
    beltline: 'M 142 228 C 260 206, 540 202, 744 218',
    frontWheelX: 242,
    rearWheelX: 632,
    wheelY: 276,
    lidarX: 342,
    lidarY: 147,
  },
  crossx: {
    body: 'M 118 266 C 120 222, 152 192, 232 184 L 304 128 C 384 114, 546 114, 646 130 L 732 178 C 756 194, 768 220, 768 258 L 764 276 L 688 276 A 56 56 0 0 0 576 276 L 300 276 A 56 56 0 0 0 188 276 L 124 276 Z',
    glass: 'M 262 182 L 320 136 C 392 124, 536 124, 634 139 L 694 176 L 262 182 Z',
    beltline: 'M 140 218 C 275 196, 540 192, 746 206',
    frontWheelX: 244,
    rearWheelX: 632,
    wheelY: 276,
    lidarX: 332,
    lidarY: 122,
  },
  urbans: {
    body: 'M 148 268 C 152 232, 184 206, 254 196 L 324 146 C 394 124, 520 124, 608 148 L 694 190 C 724 204, 740 226, 742 256 L 736 276 L 664 276 A 52 52 0 0 0 560 276 L 322 276 A 52 52 0 0 0 218 276 L 154 276 Z',
    glass: 'M 284 192 L 340 152 C 402 135, 514 135, 596 156 L 656 188 L 284 192 Z',
    beltline: 'M 170 228 C 280 208, 525 206, 718 218',
    frontWheelX: 270,
    rearWheelX: 612,
    wheelY: 276,
    lidarX: 348,
    lidarY: 138,
  },
} as const;

export function EvStudioBlueprint({
  spec,
  mode,
  theme,
  lang,
  compactForPrint = false,
}: EvStudioBlueprintProps) {
  const isLight = theme === 'light' || compactForPrint;
  const strokeMain = isLight ? '#0f172a' : '#e2e8f0';
  const strokeMuted = isLight ? '#94a3b8' : '#334155';
  const textMuted = isLight ? '#475569' : '#94a3b8';
  const bgFill = compactForPrint ? '#f8fafc' : 'transparent';

  if (mode === 'chassis') {
    const isAwd = spec.model.id !== 'urbans';
    const batteryCols = spec.model.id === 'gt9' ? 10 : spec.model.id === 'crossx' ? 9 : 7;

    return (
      <div className="relative h-full w-full flex items-center justify-center p-3 sm:p-6">
        <svg
          viewBox="0 0 900 410"
          className="w-full h-full max-h-[430px]"
          role="img"
          aria-label={`${spec.model.name} 800V Skateboard Chassis Blueprint`}
        >
          <defs>
            <linearGradient id="packGlow" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#2563eb" stopOpacity="0.32" />
              <stop offset="50%" stopColor="#84cc16" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#2563eb" stopOpacity="0.32" />
            </linearGradient>
            <linearGradient id="bodyOutlineTop" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor={spec.paint.accentHex} />
              <stop offset="50%" stopColor={spec.paint.hex} />
              <stop offset="100%" stopColor={spec.paint.accentHex} />
            </linearGradient>
          </defs>

          <rect x="0" y="0" width="900" height="410" fill={bgFill} />

          {/* Technical axis crosshairs */}
          <line x1="60" y1="205" x2="840" y2="205" stroke={strokeMuted} strokeDasharray="6 6" strokeWidth="1" />
          <line x1="255" y1="44" x2="255" y2="366" stroke={strokeMuted} strokeDasharray="4 5" strokeWidth="1" />
          <line x1="645" y1="44" x2="645" y2="366" stroke={strokeMuted} strokeDasharray="4 5" strokeWidth="1" />

          {/* FSD 360 LiDAR perception ring */}
          {spec.autonomousFsd && (
            <g opacity="0.72">
              <ellipse
                cx="450"
                cy="205"
                rx="360"
                ry="165"
                fill="none"
                stroke="#84cc16"
                strokeWidth="1.2"
                strokeDasharray="6 6"
              />
              <path
                d="M 355 205 L 85 110 A 290 120 0 0 0 85 300 Z"
                fill="#84cc16"
                fillOpacity="0.08"
              />
            </g>
          )}

          {/* Outer aerodynamic planform body shell */}
          <path
            d="M 122 205 C 122 142, 168 106, 250 102 L 642 102 C 724 106, 774 142, 778 205 C 774 268, 724 304, 642 308 L 250 308 C 168 304, 122 268, 122 205 Z"
            fill={spec.paint.hex}
            fillOpacity={isLight ? 0.14 : 0.18}
            stroke="url(#bodyOutlineTop)"
            strokeWidth="2.5"
          />

          {/* Wheels (4 corners) */}
          {[
            { x: 215, y: 84 },
            { x: 215, y: 294 },
            { x: 605, y: 84 },
            { x: 605, y: 294 },
          ].map((w, idx) => (
            <g key={idx}>
              <rect
                x={w.x}
                y={w.y}
                width="80"
                height="32"
                rx="7"
                fill={isLight ? '#1e293b' : '#0f172a'}
                stroke={spec.rim.caliperHex}
                strokeWidth="1.8"
              />
              <line
                x1={w.x + 16}
                y1={w.y + 16}
                x2={w.x + 64}
                y2={w.y + 16}
                stroke={spec.rim.caliperHex}
                strokeWidth="2"
                strokeDasharray="4 4"
              />
            </g>
          ))}

          {/* Front axle & motor */}
          <line x1="255" y1="116" x2="255" y2="294" stroke={strokeMain} strokeWidth="5" opacity="0.65" />
          <rect
            x="224"
            y="165"
            width="62"
            height="80"
            rx="8"
            fill={isAwd ? '#2563eb' : strokeMuted}
            fillOpacity={isAwd ? 0.85 : 0.25}
            stroke={isAwd ? '#60a5fa' : strokeMuted}
            strokeWidth="1.8"
          />
          <text
            x="255"
            y="209"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            {isAwd ? 'SiC-F' : 'STEER'}
          </text>

          {/* Rear axle & primary SiC high-torque motor */}
          <line x1="645" y1="116" x2="645" y2="294" stroke={strokeMain} strokeWidth="6" opacity="0.75" />
          <rect
            x="610"
            y="156"
            width="70"
            height="98"
            rx="10"
            fill="#2563eb"
            fillOpacity="0.92"
            stroke="#93c5fd"
            strokeWidth="2"
          />
          <text
            x="645"
            y="202"
            textAnchor="middle"
            fill="#ffffff"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
            fontWeight="700"
          >
            800V
          </text>
          <text
            x="645"
            y="216"
            textAnchor="middle"
            fill="#dbeafe"
            fontSize="9"
            fontFamily="JetBrains Mono, monospace"
          >
            SiC-R
          </text>

          {/* Structural 800V Solid-Core Battery Pack */}
          <rect
            x="312"
            y="128"
            width="276"
            height="154"
            rx="10"
            fill="url(#packGlow)"
            stroke="#84cc16"
            strokeWidth="2"
          />

          {/* Individual battery cell modules */}
          {Array.from({ length: batteryCols }).map((_, colIdx) => {
            const cellW = 248 / batteryCols - 4;
            const x = 326 + colIdx * (248 / batteryCols);
            return (
              <g key={colIdx}>
                <rect
                  x={x}
                  y="142"
                  width={cellW}
                  height="56"
                  rx="2.5"
                  fill="#84cc16"
                  fillOpacity="0.24"
                  stroke="#84cc16"
                  strokeOpacity="0.75"
                  strokeWidth="1"
                />
                <rect
                  x={x}
                  y="212"
                  width={cellW}
                  height="56"
                  rx="2.5"
                  fill="#84cc16"
                  fillOpacity="0.24"
                  stroke="#84cc16"
                  strokeOpacity="0.75"
                  strokeWidth="1"
                />
              </g>
            );
          })}

          {/* High-voltage 800V busbar conduits */}
          <line x1="286" y1="198" x2="312" y2="198" stroke="#f97316" strokeWidth="3" />
          <line x1="286" y1="212" x2="312" y2="212" stroke="#3b82f6" strokeWidth="3" />
          <line x1="588" y1="198" x2="610" y2="198" stroke="#f97316" strokeWidth="3.5" />
          <line x1="588" y1="212" x2="610" y2="212" stroke="#3b82f6" strokeWidth="3.5" />

          {/* Technical Callouts */}
          <g fontFamily="JetBrains Mono, monospace" fontSize="11">
            <text x="450" y="54" textAnchor="middle" fill={strokeMain} fontWeight="600">
              {spec.model.batteryGrossKwh} kWh • {spec.model.voltageArchitecture}V STRUCTURAL PACK • {spec.model.peakChargeKw} kW DC
            </text>
            <text x="450" y="72" textAnchor="middle" fill={textMuted} fontSize="10">
              {lang === 'vi'
                ? `CHIỀU DÀI CƠ SỞ ${spec.model.wheelbaseMm} MM • PHÂN BỔ TRỌNG LƯỢNG 49:51`
                : `WHEELBASE ${spec.model.wheelbaseMm} MM • 49:51 MASS DISTRIBUTION`}
            </text>

            {/* Dimension arrow wheelbase */}
            <line x1="255" y1="358" x2="645" y2="358" stroke={strokeMain} strokeWidth="1.2" />
            <line x1="255" y1="350" x2="255" y2="366" stroke={strokeMain} strokeWidth="1.2" />
            <line x1="645" y1="350" x2="645" y2="366" stroke={strokeMain} strokeWidth="1.2" />
            <text x="450" y="382" textAnchor="middle" fill={strokeMain} fontSize="11">
              WB {spec.model.wheelbaseMm} mm / {spec.effectiveWeightKg} kg
            </text>
          </g>
        </svg>
      </div>
    );
  }

  // Side Aero Profile Blueprint
  const shape = SILHOUETTE_PATHS[spec.model.id];
  const wheelOuterR = 46;
  const rimInnerR = spec.rim.size === 21 ? 34 : spec.rim.size === 20 ? 30 : 27;
  const spokeCount = spec.rim.size === 21 ? 10 : spec.rim.size === 20 ? 8 : 5;

  return (
    <div className="relative h-full w-full flex items-center justify-center p-3 sm:p-6">
      <svg
        viewBox="0 0 900 410"
        className="w-full h-full max-h-[430px]"
        role="img"
        aria-label={`${spec.model.name} Aerodynamic Side Profile Blueprint`}
      >
        <defs>
          <linearGradient id="paintSideGrad" x1="0" y1="0" x2="0.2" y2="1">
            <stop offset="0%" stopColor={spec.paint.accentHex} />
            <stop offset="48%" stopColor={spec.paint.hex} />
            <stop offset="100%" stopColor="#0f172a" />
          </linearGradient>
          <linearGradient id="glassSideGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#334155" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#0f172a" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#1e293b" stopOpacity="0.9" />
          </linearGradient>
          <linearGradient id="aeroFlow" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#2563eb" stopOpacity="0" />
            <stop offset="35%" stopColor="#3b82f6" stopOpacity="0.7" />
            <stop offset="75%" stopColor="#84cc16" stopOpacity="0.85" />
            <stop offset="100%" stopColor="#84cc16" stopOpacity="0" />
          </linearGradient>
        </defs>

        <rect x="0" y="0" width="900" height="410" fill={bgFill} />

        {/* Aerodynamic Wind Tunnel Streamlines */}
        <g fill="none" stroke="url(#aeroFlow)" strokeWidth="1.6">
          <path d="M 45 224 C 125 220, 175 170, 295 112 C 420 74, 575 84, 715 142 C 770 166, 825 170, 865 168" />
          <path d="M 45 190 C 145 186, 200 132, 315 88 C 435 58, 595 68, 738 118 C 790 136, 832 140, 865 138" opacity="0.58" />
          <path d="M 45 256 C 110 256, 150 250, 195 292 L 730 292 C 780 292, 820 278, 865 262" opacity="0.4" strokeDasharray="6 5" />
        </g>

        {/* Ground datum line */}
        <line x1="70" y1="322" x2="830" y2="322" stroke={strokeMuted} strokeWidth="1.5" />

        {/* Contact shadow under body */}
        <ellipse cx="448" cy="322" rx="315" ry="7" fill="#000000" opacity={isLight ? 0.16 : 0.48} />

        {/* Roof LiDAR module & scan beam */}
        {spec.autonomousFsd && (
          <g>
            <path
              d={`M ${shape.lidarX} ${shape.lidarY + 4} L 55 82 L 55 182 Z`}
              fill="#84cc16"
              fillOpacity="0.1"
            />
            <rect
              x={shape.lidarX - 10}
              y={shape.lidarY - 4}
              width="28"
              height="9"
              rx="4"
              fill="#0f172a"
              stroke="#84cc16"
              strokeWidth="1.5"
            />
            <circle cx={shape.lidarX - 4} cy={shape.lidarY + 0.5} r="2.2" fill="#84cc16" />
          </g>
        )}

        {/* Main Sculpted EV Body */}
        <path
          d={shape.body}
          fill="url(#paintSideGrad)"
          stroke={strokeMain}
          strokeOpacity="0.5"
          strokeWidth="1.8"
        />

        {/* Panoramic Glass Canopy */}
        <path d={shape.glass} fill="url(#glassSideGrad)" stroke="#94a3b8" strokeOpacity="0.5" strokeWidth="1.2" />

        {/* Character shoulder crease */}
        <path d={shape.beltline} fill="none" stroke={spec.paint.accentHex} strokeOpacity="0.7" strokeWidth="1.8" />

        {/* Front DRL LED signature & Rear LED tail blade */}
        <path d="M 126 238 L 166 232 L 154 244 Z" fill="#eff6ff" />
        <rect x="742" y="218" width="24" height="6" rx="3" fill="#ef4444" />

        {/* Flush door handles */}
        <rect x="378" y="214" width="22" height="3.5" rx="1.5" fill={strokeMain} opacity="0.6" />
        <rect x="526" y="213" width="22" height="3.5" rx="1.5" fill={strokeMain} opacity="0.6" />

        {/* Forged Aero Wheels (Front & Rear) */}
        {[shape.frontWheelX, shape.rearWheelX].map((cx) => (
          <g key={cx}>
            <circle cx={cx} cy={shape.wheelY} r={wheelOuterR} fill="#0b0e14" stroke="#1e293b" strokeWidth="2" />
            <circle cx={cx} cy={shape.wheelY} r={rimInnerR} fill="#18202c" stroke="#94a3b8" strokeWidth="2" />
            {/* Brake caliper */}
            <path
              d={`M ${cx + rimInnerR * 0.42} ${shape.wheelY - rimInnerR * 0.45} A ${rimInnerR * 0.65} ${rimInnerR * 0.65} 0 0 1 ${cx + rimInnerR * 0.48} ${shape.wheelY + rimInnerR * 0.35}`}
              fill="none"
              stroke={spec.rim.caliperHex}
              strokeWidth="5.5"
              strokeLinecap="round"
            />
            {/* Dynamic alloy spokes */}
            {Array.from({ length: spokeCount }).map((_, idx) => {
              const angle = (idx * Math.PI * 2) / spokeCount;
              const x2 = cx + Math.cos(angle) * (rimInnerR - 2);
              const y2 = shape.wheelY + Math.sin(angle) * (rimInnerR - 2);
              return (
                <line
                  key={idx}
                  x1={cx}
                  y1={shape.wheelY}
                  x2={x2}
                  y2={y2}
                  stroke={spec.rim.size === 21 ? '#cbd5e1' : '#94a3b8'}
                  strokeWidth={spec.rim.size === 21 ? 2 : 3}
                />
              );
            })}
            <circle cx={cx} cy={shape.wheelY} r="7" fill="#0f172a" stroke="#cbd5e1" strokeWidth="1.5" />
          </g>
        ))}

        {/* Precision Engineering Callout Dimensions */}
        <g fontFamily="JetBrains Mono, monospace" fontSize="11">
          <text x="82" y="54" fill="#84cc16" fontWeight="700">
            Cd {spec.effectiveCd.toFixed(3)} • {spec.model.frontalAreaM2} m² FRONTAL AREA
          </text>
          <text x="82" y="72" fill={textMuted} fontSize="10">
            {lang === 'vi'
              ? `MÂM ${spec.rim.size}" • CẢN LĂN Crr ${spec.rollingResistanceCoeff.toFixed(4)}`
              : `${spec.rim.size}" FORGED AERO • ROLLING Crr ${spec.rollingResistanceCoeff.toFixed(4)}`}
          </text>

          {/* Overall length dimension bar */}
          <line x1="118" y1="358" x2="770" y2="358" stroke={strokeMain} strokeWidth="1.2" />
          <line x1="118" y1="350" x2="118" y2="366" stroke={strokeMain} strokeWidth="1.2" />
          <line x1="770" y1="350" x2="770" y2="366" stroke={strokeMain} strokeWidth="1.2" />
          <text x="444" y="382" textAnchor="middle" fill={strokeMain}>
            L {spec.model.lengthMm} mm  /  H {spec.model.heightMm} mm  /  WLTP {spec.wltpRangeKm} km
          </text>
        </g>
      </svg>
    </div>
  );
}
