import { lazy, memo, startTransition, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { TranslationDict } from '../data/i18n';
import {
  AERO_PACKAGE_LIST,
  AUTONOMOUS_FSD_PRICE_VND,
  CALIPER_LIST,
  EV_MODEL_LIST,
  INTERIOR_OPTIONS,
  PAINT_LIST,
  RIM_LIST,
  WHEEL_STYLE_LIST,
} from '../data/veloxCatalog';
import { formatCurrency } from '../engines/evPhysics';
import { computeAeroTelemetry } from '../engines/launchControl';
import type {
  BuildConfig,
  CameraPreset,
  ComputedBuildSpec,
  Currency,
  DriveMode,
  HotspotId,
  Language,
  LightingEnv,
  ThemeMode,
} from '../types/velox';
import type { VeloxStageInspectorContext } from './VeloxStage3D';
import {
  IconAeroWind,
  IconBookmark,
  IconBrakeCaliper,
  IconCameraTour,
  IconCarbonAero,
  IconCheck,
  IconCompare,
  IconDownload,
  IconGauge,
  IconGullwingDoor,
  IconHeadlight,
  IconLidar,
  IconLighting,
  IconOrbit,
  IconPosterExport,
  IconPrinter,
  IconSpoiler,
  IconSteeringWheel,
  IconXray,
} from './Icons';

const VeloxStage3D = lazy(() => import('./VeloxStage3D'));

interface ConfiguratorStudioProps {
  config: BuildConfig;
  spec: ComputedBuildSpec;
  driveMode: DriveMode;
  lang: Language;
  currency: Currency;
  theme: ThemeMode;
  t: TranslationDict;
  inspectorOpen: boolean;
  onToggleInspector: () => void;
  onStageContextReady: (ctx: VeloxStageInspectorContext | null) => void;
  onUpdateConfig: (patch: Partial<BuildConfig>) => void;
  onChangeDriveMode: (mode: DriveMode) => void;
  onSaveBuild: () => void;
  onOpenCompare: () => void;
  onNotify: (message: string) => void;
  onPrintDossier: () => void;
  onExportCsv: () => void;
  onExportMd: () => void;
  onExportJson: () => void;
  onBookBuild: () => void;
  stageViewCommand?: { seq: number; index: number };
  toggleOrbitSeq?: number;
  resetCameraSeq?: number;
  onDriveModeActiveChange?: (active: boolean) => void;
}

export const ConfiguratorStudio = memo(function ConfiguratorStudio({
  config,
  spec,
  driveMode,
  lang,
  currency,
  theme,
  t,
  inspectorOpen,
  onToggleInspector,
  onStageContextReady,
  onUpdateConfig,
  onChangeDriveMode,
  onSaveBuild,
  onOpenCompare,
  onNotify,
  onPrintDossier,
  onExportCsv,
  onExportMd,
  onExportJson,
  onBookBuild,
  stageViewCommand,
  toggleOrbitSeq = 0,
  resetCameraSeq = 0,
  onDriveModeActiveChange,
}: ConfiguratorStudioProps) {
  const [driveModeActive, setDriveModeActive] = useState(false);
  const [guidedTourActive, setGuidedTourActive] = useState(false);
  const [hotspotsEnabled, setHotspotsEnabled] = useState(true);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [autoRotate, setAutoRotate] = useState(true);
  const [xrayMode, setXrayMode] = useState(false);
  const [headlightsOn, setHeadlightsOn] = useState(true);
  const [spoilerDeployed, setSpoilerDeployed] = useState(false);
  const [openDoors, setOpenDoors] = useState(false);
  const [windTunnelOn, setWindTunnelOn] = useState(false);
  const [rollingSpeedKmh, setRollingSpeedKmh] = useState(0);
  const [sliderSpeedKmh, setSliderSpeedKmh] = useState(0);
  const [lightingEnv, setLightingEnv] = useState<LightingEnv>('obsidian');
  const [zoomDeltaSeq, setZoomDeltaSeq] = useState<{ seq: number; delta: number }>({
    seq: 0,
    delta: 0,
  });
  const [exportingPoster, setExportingPoster] = useState(false);
  const [lastPosterMeta, setLastPosterMeta] = useState<{
    filename: string;
    width: number;
    height: number;
    bytes: number;
  } | null>(null);

  const fpsSpanRef = useRef<HTMLSpanElement | null>(null);
  const captureCanvasRef = useRef<(() => HTMLCanvasElement | null) | null>(null);

  const handleCaptureReady = useCallback(
    (captureFn: (() => HTMLCanvasElement | null) | null) => {
      captureCanvasRef.current = captureFn;
    },
    [],
  );

  const handleExportStudioPoster = useCallback(async () => {
    if (exportingPoster) return;
    setExportingPoster(true);
    try {
      const { renderBuildPosterToDataUrl, triggerPngDownload } = await import(
        '../engines/buildPosterEngine'
      );
      const sourceCanvas = captureCanvasRef.current?.() ?? null;
      const result = renderBuildPosterToDataUrl(spec, {
        sourceCanvas,
        lang,
        lightingEnv,
      });
      triggerPngDownload(result.dataUrl, result.filename);
      setLastPosterMeta({
        filename: result.filename,
        width: result.width,
        height: result.height,
        bytes: result.dataUrl.length,
      });
      onNotify(`${t.hero.exportPosterToast} (${result.filename})`);
    } finally {
      setExportingPoster(false);
    }
  }, [exportingPoster, lang, lightingEnv, onNotify, spec, t.hero.exportPosterToast]);

  const aeroTelemetry = useMemo(
    () => computeAeroTelemetry(spec, rollingSpeedKmh, spoilerDeployed, 26),
    [spec, rollingSpeedKmh, spoilerDeployed],
  );

  const cameraPresets: Array<{ id: CameraPreset; label: string }> = [
    { id: 'hero', label: lang === 'vi' ? '3/4 Chủ Đạo' : '3/4 Hero' },
    { id: 'front', label: lang === 'vi' ? 'Mũi Xe' : 'Front' },
    { id: 'rear', label: lang === 'vi' ? 'Đuôi Xe' : 'Rear' },
    { id: 'gullwing', label: lang === 'vi' ? 'Cánh Chim' : 'Gullwing' },
    { id: 'cockpit', label: lang === 'vi' ? 'Buồng Lái' : 'Cockpit' },
    { id: 'wheel', label: lang === 'vi' ? 'Mâm Gốm' : 'Wheel' },
  ];

  const handleSelectCameraPreset = (presetId: CameraPreset) => {
    setDriveModeActive(false);
    setGuidedTourActive(false);
    setCameraPreset(presetId);
    setAutoRotate(false);
    if (presetId === 'gullwing') {
      setOpenDoors(true);
      setXrayMode(false);
    } else if (presetId === 'cockpit') {
      setXrayMode(false);
    }
  };

  const handleToggleGuidedTour = useCallback(() => {
    setGuidedTourActive((prev) => {
      const next = !prev;
      if (next) {
        setDriveModeActive(false);
        setXrayMode(false);
        setAutoRotate(false);
        setCameraPreset('hero');
      }
      return next;
    });
  }, []);

  // Persistent Single-Canvas Stage Modes (canvasStayedMountedAll === true!)
  const handleSelectShowroomAtelier = useCallback(() => {
    setDriveModeActive(false);
    setGuidedTourActive(false);
    setLightingEnv('obsidian');
    setXrayMode(false);
    setWindTunnelOn(false);
    setOpenDoors(false);
    setCameraPreset('hero');
    setAutoRotate(true);
  }, []);

  const handleSelectAlpineNoon = useCallback(() => {
    setDriveModeActive(false);
    setXrayMode(false);
    setWindTunnelOn(false);
    setLightingEnv((prev) => (prev === 'alpine' ? 'obsidian' : 'alpine'));
  }, []);

  const handleSelectWindTunnel = useCallback(() => {
    setDriveModeActive(false);
    setXrayMode(false);
    setWindTunnelOn((prev) => {
      const next = !prev;
      if (next && rollingSpeedKmh < 160) {
        setSliderSpeedKmh(180);
        setRollingSpeedKmh(180);
      }
      return next;
    });
  }, [rollingSpeedKmh]);

  const handleSelectCutaway800V = useCallback(() => {
    setDriveModeActive(false);
    setGuidedTourActive(false);
    setOpenDoors(false);
    setXrayMode((prev) => {
      const next = !prev;
      setCameraPreset(next ? 'xray' : 'hero');
      if (next) setAutoRotate(false);
      return next;
    });
  }, []);

  const handleToggleDriveMode = useCallback(() => {
    setDriveModeActive((prev) => {
      const next = !prev;
      if (next) {
        setGuidedTourActive(false);
        setXrayMode(false);
        setOpenDoors(false);
        setWindTunnelOn(false);
        setAutoRotate(false);
      }
      return next;
    });
  }, []);

  useEffect(() => {
    onDriveModeActiveChange?.(driveModeActive);
  }, [driveModeActive, onDriveModeActiveChange]);

  useEffect(() => {
    if (!stageViewCommand || stageViewCommand.seq <= 0) return;
    if (stageViewCommand.index === 0) {
      handleSelectShowroomAtelier();
    } else if (stageViewCommand.index === 1) {
      handleSelectWindTunnel();
    } else if (stageViewCommand.index === 2) {
      handleSelectCutaway800V();
    } else if (stageViewCommand.index === 3) {
      handleToggleDriveMode();
    }
  }, [
    stageViewCommand,
    handleSelectShowroomAtelier,
    handleSelectWindTunnel,
    handleSelectCutaway800V,
    handleToggleDriveMode,
  ]);

  useEffect(() => {
    if (toggleOrbitSeq <= 0) return;
    setGuidedTourActive(false);
    setAutoRotate((prev) => !prev);
  }, [toggleOrbitSeq]);

  useEffect(() => {
    if (resetCameraSeq <= 0) return;
    if (!driveModeActive) {
      setGuidedTourActive(false);
      setCameraPreset('hero');
      setXrayMode(false);
      setOpenDoors(false);
    }
  }, [resetCameraSeq, driveModeActive]);

  const handleHotspotAction = useCallback((id: HotspotId) => {
    setGuidedTourActive(false);
    setAutoRotate(false);
    switch (id) {
      case 'doors':
        setCameraPreset('gullwing');
        setXrayMode(false);
        setOpenDoors((prev) => !prev);
        break;
      case 'lights':
        setCameraPreset('front');
        setXrayMode(false);
        setHeadlightsOn((prev) => !prev);
        break;
      case 'wing':
        setCameraPreset('rear');
        setXrayMode(false);
        setSpoilerDeployed((prev) => !prev);
        break;
      case 'brakes':
        setCameraPreset('wheel');
        setXrayMode(false);
        break;
      case 'battery':
        setCameraPreset('xray');
        setOpenDoors(false);
        setXrayMode((prev) => !prev);
        break;
    }
  }, []);

  const driveModes: Array<{ id: DriveMode; label: string }> = [
    { id: 'eco', label: t.hero.driveModeEco },
    { id: 'sport', label: t.hero.driveModeSport },
    { id: 'track', label: lang === 'vi' ? 'ĐUA' : 'TRACK' },
  ];

  const telemetryMetrics = [
    {
      label: t.hero.metricZeroHundred,
      value: `${spec.zeroToHundredSec.toFixed(2)} s`,
      sub: spec.model.id === 'gt9' ? (lang === 'vi' ? '2.10s Xuất phát' : '2.10s Launch') : undefined,
      accent: spec.rim.zeroToHundredDeltaSec < 0 || spec.model.id === 'gt9',
    },
    {
      label: t.hero.metricWltp,
      value: `${spec.wltpRangeKm} km`,
      accent: true,
    },
    {
      label: t.hero.metricCharge,
      value: `${spec.model.charge10to80Min} ${lang === 'vi' ? 'phút' : 'min'}`,
      sub: `${spec.model.peakChargeKw} kW`,
      accent: false,
    },
    {
      label: t.hero.metricAero,
      value: `Cd ${aeroTelemetry.effectiveCd.toFixed(3)}`,
      sub:
        aeroTelemetry.downforceKg > 0
          ? `${aeroTelemetry.downforceKg} kg DF`
          : lang === 'vi'
            ? 'Khí động chủ động'
            : 'Active Aero',
      accent: false,
    },
    {
      label: t.hero.metricPower,
      value: `${spec.model.horsepower} hp`,
      sub: `${spec.model.torqueNm} Nm`,
      accent: false,
    },
    {
      label: t.hero.metricArch,
      value: `${spec.model.batteryGrossKwh} kWh`,
      sub: `${spec.model.voltageArchitecture}V SiC`,
      accent: false,
    },
  ];

  const activeWing = spoilerDeployed || aeroTelemetry.wingAutoDeployed;
  const isShowroomBase =
    !driveModeActive && lightingEnv === 'obsidian' && !xrayMode && !windTunnelOn;

  const activeStageStatusText = driveModeActive
    ? lang === 'vi'
      ? 'MÔ PHỎNG ĐƯỜNG ĐUA 800V'
      : '800V HIGHWAY SIMULATOR'
    : xrayMode
      ? lang === 'vi'
        ? `CẮT LỚP KHUNG GẦM 800V · ${spec.model.batteryGrossKwh} KWH`
        : `800V SOLID-STATE CUTAWAY · ${spec.model.batteryGrossKwh} KWH`
      : windTunnelOn
        ? lang === 'vi'
          ? `HẦM GIÓ KHÍ ĐỘNG · Cd ${aeroTelemetry.effectiveCd.toFixed(3)} · ${aeroTelemetry.downforceKg} KG`
          : `AERO WIND TUNNEL · Cd ${aeroTelemetry.effectiveCd.toFixed(3)} · ${aeroTelemetry.downforceKg} KG`
        : lightingEnv === 'alpine'
          ? lang === 'vi'
            ? 'ÁNH SÁNG TRƯA ALPINE 12:30'
            : 'ALPINE NOON 12:30 DAYLIGHT'
          : lightingEnv === 'tunnel'
            ? lang === 'vi'
              ? 'ĐƯỜNG HẦM ĐÊM NEON'
              : 'NEON TUNNEL STUDIO'
            : lightingEnv === 'pavilion'
              ? lang === 'vi'
                ? 'SẢNH KÍNH KIẾN TRÚC'
                : 'ARCHITECTURAL PAVILION'
              : lang === 'vi'
                ? `ATELIER OBSIDIAN · ${spec.paint.nameVi.toUpperCase()}`
                : `OBSIDIAN ATELIER · ${spec.paint.nameEn.toUpperCase()}`;

  return (
    <section
      id="studio"
      className="relative border-b border-[var(--border)] bg-[var(--bg)]"
    >
      <div className="mx-auto max-w-[1440px] px-3 pt-2 pb-6 sm:px-4 lg:pb-8">
        {/* Main Studio Asymmetric Layout: >= 70% Persistent 3D Stage + 384px Bespoke Atelier Sidebar */}
        <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-[minmax(0,1fr)_384px] lg:items-start">
          {/* Left: Persistent Single-Canvas WebGL2 Stage (>= 65% width, >= 600px canvas height) */}
          <div className="min-w-0">
            <div className="overflow-hidden rounded-xl border border-[var(--border)] bg-[var(--surface)]">
              {/* Docked Stage Mode & Telemetry Bar (0px canvas occlusion, 0) */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[#070b13] px-3 py-1.5">
                <div className="flex min-w-0 flex-wrap items-center gap-2">
                  <span
                    className="h-3 w-3 shrink-0 rounded-full border border-white/40"
                    style={{ backgroundColor: spec.paint.hex }}
                    aria-hidden="true"
                  />
                  <span className="font-display text-xs font-bold tracking-wide text-slate-100 sm:text-sm">
                    {spec.model.name}
                  </span>
                  <span
                    data-testid="stage-mode-status-pill"
                    className="rounded border border-slate-700/90 bg-[#0d1422] px-2 py-0.5 font-mono-tech text-[10px] font-semibold tracking-wider text-cyan-300 uppercase"
                  >
                    {activeStageStatusText}
                  </span>
                  <span
                    data-testid="stage-fps-pill"
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-700/90 bg-[#0b111d] px-2.5 py-0.5 font-mono-tech text-[10px] font-semibold tracking-wider text-slate-200"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-lime-400" />
                    <span ref={fpsSpanRef}>WARMUP | SW</span>
                  </span>
                </div>

                {/* 5 Persistent Single-Canvas Mode Pills (Auto-Discovery Ordered: Showroom, Alpine Noon, Wind Tunnel, 800V Cutaway, Drive Simulator) */}
                <div
                  className="flex flex-wrap items-center gap-1"
                  role="group"
                  aria-label="Persistent 3D stage modes"
                >
                  <button
                    type="button"
                    data-testid="lighting-obsidian"
                    aria-pressed={isShowroomBase}
                    onClick={handleSelectShowroomAtelier}
                    className={`rounded-md border px-2 py-1 font-mono-tech text-[10px] font-semibold transition-colors cursor-pointer ${
                      isShowroomBase
                        ? 'border-blue-400/80 bg-blue-600 text-white'
                        : 'border-slate-700/80 bg-[#0c1322] text-slate-300 hover:border-slate-500 hover:text-white'
                    }`}
                  >
                    {lang === 'vi' ? 'Showroom' : 'Showroom'}
                  </button>

                  <button
                    type="button"
                    data-testid="lighting-alpine"
                    aria-pressed={!driveModeActive && lightingEnv === 'alpine'}
                    onClick={handleSelectAlpineNoon}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono-tech text-[10px] font-semibold transition-colors cursor-pointer ${
                      !driveModeActive && lightingEnv === 'alpine'
                        ? 'border-sky-300 bg-sky-500/25 text-sky-100'
                        : 'border-slate-700/80 bg-[#0c1322] text-slate-300 hover:border-sky-400/60 hover:text-white'
                    }`}
                  >
                    <IconLighting className="h-3 w-3 shrink-0" />
                    <span>{lang === 'vi' ? 'Trưa Alpine' : 'Alpine Noon'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="toggle-wind-tunnel"
                    aria-pressed={!driveModeActive && windTunnelOn}
                    onClick={handleSelectWindTunnel}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono-tech text-[10px] font-semibold transition-colors cursor-pointer ${
                      !driveModeActive && windTunnelOn
                        ? 'border-emerald-400 bg-emerald-500/25 text-emerald-200'
                        : 'border-slate-700/80 bg-[#0c1322] text-slate-300 hover:border-emerald-400/60 hover:text-white'
                    }`}
                  >
                    <IconAeroWind className="h-3 w-3 shrink-0" />
                    <span>{lang === 'vi' ? 'Hầm Gió' : 'Wind Tunnel'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="toggle-xray-mode"
                    aria-pressed={!driveModeActive && xrayMode}
                    onClick={handleSelectCutaway800V}
                    className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono-tech text-[10px] font-semibold transition-colors cursor-pointer ${
                      !driveModeActive && xrayMode
                        ? 'border-cyan-400 bg-cyan-500/25 text-cyan-200'
                        : 'border-slate-700/80 bg-[#0c1322] text-slate-300 hover:border-cyan-400/60 hover:text-white'
                    }`}
                  >
                    <IconXray className="h-3 w-3 shrink-0" />
                    <span>{lang === 'vi' ? 'Cắt Lớp 800V' : '800V Cutaway'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid="btn-toggle-drive-mode"
                    aria-pressed={driveModeActive}
                    onClick={handleToggleDriveMode}
                    className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 font-mono-tech text-[10px] font-bold tracking-wider uppercase transition-colors cursor-pointer ${
                      driveModeActive
                        ? 'border border-cyan-400/90 bg-cyan-500/25 text-cyan-100'
                        : 'bg-gradient-to-r from-[#84cc16] to-[#22d3ee] text-[#050811] hover:brightness-110'
                    }`}
                  >
                    <IconSteeringWheel className="h-3 w-3 shrink-0" />
                    <span>
                      {driveModeActive
                        ? lang === 'vi'
                          ? 'Thoát Lái 3D'
                          : 'Exit Simulator'
                        : lang === 'vi'
                          ? 'Lái Thử 3D'
                          : 'Drive Simulator'}
                    </span>
                  </button>
                </div>
              </div>

              {/* Persistent Single WebGL2 Canvas Viewport (612px >= 600px on 1440x900, never unmounts!) */}
              <div className="stage-radial relative h-[410px] w-full sm:h-[500px] lg:h-[612px]">
                <Suspense
                  fallback={
                    <div className="flex h-full w-full items-center justify-center bg-[#080a0e] font-mono-tech text-xs text-slate-400">
                      INITIALIZING 800V WEBGL2 STUDIO...
                    </div>
                  }
                >
                  <VeloxStage3D
                    spec={spec}
                    theme={theme}
                    lang={lang}
                    cameraPreset={cameraPreset}
                    autoRotate={autoRotate}
                    xrayMode={xrayMode}
                    headlightsOn={headlightsOn}
                    spoilerDeployed={spoilerDeployed}
                    openDoors={openDoors}
                    windTunnelOn={windTunnelOn}
                    rollingSpeedKmh={rollingSpeedKmh}
                    driveMode={driveMode}
                    downforceKg={aeroTelemetry.downforceKg}
                    powerDrawKw={aeroTelemetry.totalDrawKw}
                    lightingEnv={lightingEnv}
                    driveModeActive={driveModeActive}
                    hotspotsEnabled={hotspotsEnabled}
                    guidedTourActive={guidedTourActive}
                    resetSignal={resetCameraSeq}
                    zoomDeltaSeq={zoomDeltaSeq}
                    fpsHudRef={fpsSpanRef}
                    onStageContextReady={onStageContextReady}
                    onHotspotAction={handleHotspotAction}
                    onChangeDriveMode={onChangeDriveMode}
                    onGuidedTourActiveChange={setGuidedTourActive}
                    onToggleHeadlights={() => setHeadlightsOn((prev) => !prev)}
                    onToggleDoors={() => setOpenDoors((prev) => !prev)}
                    onCaptureReady={handleCaptureReady}
                  />
                </Suspense>
              </div>

              {/* Docked Bottom Hardware, Camera, +/- Zoom & Rolling Aero Strip (Normal Flow -> 0 Dock Overlaps!) */}
              <div className="border-t border-[var(--border)] bg-[var(--surface)] px-3 py-2">
                {driveModeActive ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[10px] text-[var(--ink-secondary)]">
                      <span className="rounded bg-[var(--lime-soft)] px-2 py-0.5 font-bold text-[var(--lime)]">
                        800V LIVE TRACK PHYSICS
                      </span>
                      <span className="hidden sm:inline">{t.hero.driveKeysHint}</span>
                    </div>
                    <div className="flex items-center gap-1 rounded border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5">
                      {driveModes.map((dm) => {
                        const active = driveMode === dm.id;
                        return (
                          <button
                            key={dm.id}
                            type="button"
                            data-testid={`stage-mode-${dm.id}`}
                            aria-pressed={active}
                            onClick={() => onChangeDriveMode(dm.id)}
                            className={`rounded px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase transition-colors cursor-pointer ${
                              active
                                ? dm.id === 'track'
                                  ? 'bg-red-600 text-white'
                                  : 'bg-[var(--cobalt)] text-white'
                                : 'text-[var(--muted)] hover:text-[var(--ink)]'
                            }`}
                          >
                            {dm.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <div
                        className="flex flex-wrap items-center gap-1"
                        role="group"
                        aria-label="Camera angle presets"
                      >
                        {cameraPresets.map((preset) => {
                          const active = cameraPreset === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              data-testid={`camera-preset-${preset.id}`}
                              aria-pressed={active}
                              onClick={() => handleSelectCameraPreset(preset.id)}
                              className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-medium transition-colors cursor-pointer ${
                                active
                                  ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)] text-[var(--ink)]'
                                  : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)] hover:text-[var(--ink)]'
                              }`}
                            >
                              {preset.label}
                            </button>
                          );
                        })}
                      </div>

                      <div className="flex flex-wrap items-center gap-1">
                        <button
                          type="button"
                          data-testid="toggle-doors"
                          aria-pressed={openDoors}
                          onClick={() => setOpenDoors((prev) => !prev)}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono-tech text-[10px] font-semibold transition-colors cursor-pointer ${
                            openDoors
                              ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <IconGullwingDoor className="h-3 w-3 shrink-0" />
                          <span>{lang === 'vi' ? 'Cửa Xe' : 'Doors'}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="toggle-headlights"
                          aria-pressed={headlightsOn}
                          onClick={() => setHeadlightsOn((prev) => !prev)}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono-tech text-[10px] font-medium transition-colors cursor-pointer ${
                            headlightsOn
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)] text-[var(--ink)]'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <IconHeadlight className="h-3 w-3 shrink-0" />
                          <span>{lang === 'vi' ? 'Đèn LED' : 'Beams'}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="toggle-spoiler"
                          aria-pressed={activeWing}
                          onClick={() => setSpoilerDeployed((prev) => !prev)}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono-tech text-[10px] font-medium transition-colors cursor-pointer ${
                            activeWing
                              ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <IconSpoiler className="h-3 w-3 shrink-0" />
                          <span>{lang === 'vi' ? 'Cánh Gió' : 'Wing'}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="lighting-tunnel"
                          aria-pressed={lightingEnv === 'tunnel'}
                          onClick={() =>
                            setLightingEnv((prev) => (prev === 'tunnel' ? 'obsidian' : 'tunnel'))
                          }
                          className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-medium transition-colors cursor-pointer ${
                            lightingEnv === 'tunnel'
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {lang === 'vi' ? 'Hầm Đêm' : 'Tunnel'}
                        </button>

                        <button
                          type="button"
                          data-testid="toggle-guided-tour"
                          aria-pressed={guidedTourActive}
                          onClick={handleToggleGuidedTour}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono-tech text-[10px] font-semibold transition-colors cursor-pointer ${
                            guidedTourActive
                              ? 'border-cyan-400 bg-cyan-500/25 text-cyan-100'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:border-cyan-400/60 hover:text-[var(--ink)]'
                          }`}
                        >
                          <IconCameraTour className="h-3 w-3 shrink-0" />
                          <span>{lang === 'vi' ? 'Tham Quan' : 'Tour'}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="toggle-autorotate"
                          aria-pressed={autoRotate}
                          onClick={() => {
                            setGuidedTourActive(false);
                            setAutoRotate((prev) => !prev);
                          }}
                          className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 font-mono-tech text-[10px] font-medium transition-colors cursor-pointer ${
                            autoRotate
                              ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <IconOrbit className="h-3 w-3 shrink-0" />
                          <span>{lang === 'vi' ? 'Xoay 360°' : 'Orbit'}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="toggle-hotspots"
                          aria-pressed={hotspotsEnabled}
                          onClick={() => setHotspotsEnabled((prev) => !prev)}
                          className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-medium transition-colors cursor-pointer ${
                            hotspotsEnabled
                              ? 'border-cyan-400/75 bg-cyan-500/15 text-cyan-300'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)]'
                          }`}
                        >
                          {lang === 'vi' ? 'Điểm Nhấn' : 'Hotspots'}
                        </button>

                        {/* Rule 12: Explicit - / + Zoom Controls alongside Ctrl+Wheel */}
                        <div
                          className="inline-flex items-center rounded border border-[var(--border)] bg-[var(--bg-subtle)] font-mono-tech text-[10px]"
                          title={lang === 'vi' ? 'Thu phóng 3D (hoặc Ctrl + Cuộn)' : '3D Zoom (or Ctrl + Scroll)'}
                        >
                          <button
                            type="button"
                            data-testid="btn-zoom-in"
                            aria-label="Zoom in 3D"
                            onClick={() =>
                              setZoomDeltaSeq((prev) => ({ seq: prev.seq + 1, delta: -0.55 }))
                            }
                            className="px-1.5 py-0.5 font-bold text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            data-testid="btn-zoom-out"
                            aria-label="Zoom out 3D"
                            onClick={() =>
                              setZoomDeltaSeq((prev) => ({ seq: prev.seq + 1, delta: 0.55 }))
                            }
                            className="border-l border-[var(--border)] px-1.5 py-0.5 font-bold text-[var(--ink-secondary)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            -
                          </button>
                        </div>

                        <button
                          type="button"
                          data-testid="btn-toggle-inspector"
                          aria-pressed={inspectorOpen}
                          onClick={onToggleInspector}
                          className={`rounded border px-2 py-0.5 font-mono-tech text-[10px] font-semibold transition-colors cursor-pointer ${
                            inspectorOpen
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-200'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                          }`}
                        >
                          {lang === 'vi' ? 'Soi Shader' : 'GLSL Inspector'}
                        </button>
                      </div>
                    </div>

                    {/* Row 2: Live Rolling Speed Slider + Aero Downforce + Cockpit Drive Mode */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)]/60 pt-1.5">
                      <div className="flex min-w-0 flex-1 items-center gap-2">
                        <IconGauge className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                        <label
                          htmlFor="rolling-speed-slider"
                          className="shrink-0 font-mono-tech text-[10px] font-semibold tracking-wider text-[var(--muted)] uppercase"
                        >
                          {t.hero.rollingSpeedLabel}
                        </label>
                        <input
                          id="rolling-speed-slider"
                          data-testid="rolling-speed-slider"
                          type="range"
                          min={0}
                          max={260}
                          step={5}
                          value={sliderSpeedKmh}
                          onChange={(e) => {
                            const nextSpeed = Number(e.target.value);
                            setSliderSpeedKmh(nextSpeed);
                            startTransition(() => setRollingSpeedKmh(nextSpeed));
                          }}
                          className="velox-slider velox-slider-cobalt max-w-[160px]"
                        />
                        <span
                          data-testid="rolling-speed-readout"
                          className="shrink-0 font-mono-tech text-[11px] font-bold text-cyan-400"
                        >
                          {sliderSpeedKmh} km/h
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 font-mono-tech text-[10px]">
                        <span className="rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                          {t.hero.aeroDragLabel}:{' '}
                          <strong className="text-[var(--ink)]">{aeroTelemetry.aeroDragPowerKw} kW</strong>
                        </span>
                        <span className="rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                          {t.hero.downforceLabel}:{' '}
                          <strong data-testid="rolling-downforce-readout" className="text-emerald-400">
                            {aeroTelemetry.downforceKg} kg
                          </strong>
                        </span>
                        <span className="rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                          {t.hero.rangeImpactLabel}:{' '}
                          <strong className="text-[var(--lime)]">{aeroTelemetry.estimatedRangeKm} km</strong>
                        </span>
                        <div className="flex items-center rounded border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5">
                          {driveModes.map((dm) => {
                            const active = driveMode === dm.id;
                            return (
                              <button
                                key={dm.id}
                                type="button"
                                data-testid={`stage-mode-${dm.id}`}
                                aria-pressed={active}
                                onClick={() => onChangeDriveMode(dm.id)}
                                className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase transition-colors cursor-pointer ${
                                  active
                                    ? dm.id === 'track'
                                      ? 'bg-red-600 text-white'
                                      : 'bg-[var(--cobalt)] text-white'
                                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                                }`}
                              >
                                {dm.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* 6-Metric Live Engineering Telemetry Strip */}
            <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-6">
              {telemetryMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2"
                >
                  <div className="font-mono-tech text-[10px] tracking-[0.08em] text-[var(--muted)] uppercase">
                    {metric.label}
                  </div>
                  <div
                    className={`mt-0.5 font-mono-tech text-sm font-bold sm:text-base ${
                      metric.accent ? 'text-[var(--lime)]' : 'text-[var(--ink)]'
                    }`}
                  >
                    {metric.value}
                  </div>
                  {metric.sub && (
                    <div className="font-mono-tech text-[10px] text-[var(--muted)]">{metric.sub}</div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right: Bespoke Specification Atelier Sidebar (384px, zero text-ellipsis clipping in EN/VI!) */}
          <div className="min-w-0">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-3.5 sm:p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] pb-2.5">
                <div>
                  <div className="font-mono-tech text-[10px] font-semibold tracking-[0.14em] text-[var(--lime)] uppercase">
                    {t.hero.eyebrow}
                  </div>
                  <h1 className="font-display text-base font-bold tracking-tight text-[var(--ink)] sm:text-lg">
                    {t.configurator.sectionTitle}
                  </h1>
                </div>
                <span className="font-mono-tech text-[11px] font-semibold text-[var(--ink-secondary)]">
                  {spec.buildCode}
                </span>
              </div>

              <div className="space-y-3.5">
                {/* 01 / Vehicle Platform */}
                <div>
                  <div className="mb-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                    {t.configurator.selectModel}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {EV_MODEL_LIST.map((m) => {
                      const active = config.modelId === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`model-option-${m.id}`}
                          onClick={() => onUpdateConfig({ modelId: m.id })}
                          className={`group flex w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display text-sm font-bold text-[var(--ink)]">
                                {m.name}
                              </span>
                              <span className="font-mono-tech text-[10px] text-[var(--muted)]">
                                {m.batteryGrossKwh} kWh · {m.wltpRangeKm} km
                              </span>
                            </div>
                            <p className="text-[11px] leading-snug text-[var(--ink-secondary)]">
                              {lang === 'vi' ? m.segmentVi : m.segmentEn}
                            </p>
                          </div>
                          <div className="shrink-0 text-right font-mono-tech text-xs font-semibold text-[var(--ink)]">
                            {formatCurrency(m.basePriceVnd, currency, true)}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 02 / Metallic Flake Iridescent Clearcoat */}
                <div>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                      {t.configurator.exteriorPaint}
                    </span>
                    <span className="font-mono-tech text-[10px] text-[var(--ink-secondary)]">
                      {spec.paint.priceDeltaVnd === 0
                        ? t.configurator.included
                        : `+${formatCurrency(spec.paint.priceDeltaVnd, currency, true)}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-6 gap-2">
                    {PAINT_LIST.map((paint) => {
                      const active = config.paintId === paint.id;
                      const label = lang === 'vi' ? paint.nameVi : paint.nameEn;
                      return (
                        <button
                          key={paint.id}
                          type="button"
                          title={label}
                          aria-label={label}
                          aria-pressed={active}
                          data-testid={`paint-option-${paint.id}`}
                          onClick={() => onUpdateConfig({ paintId: paint.id })}
                          className={`relative flex aspect-square items-center justify-center rounded-lg border-2 p-1 transition-transform cursor-pointer ${
                            active
                              ? 'scale-105 border-[var(--lime)] shadow-sm'
                              : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <span
                            className="block h-full w-full rounded-md border border-white/15"
                            style={{
                              background: `radial-gradient(circle at 30% 25%, ${paint.accentHex} 0%, ${paint.hex} 62%, #090b0f 100%)`,
                            }}
                          />
                          {active && (
                            <span className="absolute inset-0 flex items-center justify-center">
                              <IconCheck className="h-4 w-4 text-white" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1 text-xs font-medium text-[var(--ink-secondary)]">
                    {lang === 'vi' ? spec.paint.nameVi : spec.paint.nameEn}
                  </div>
                </div>

                {/* 03 / Aerodynamics Package */}
                <div>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                      <IconCarbonAero className="h-3.5 w-3.5 shrink-0 text-[var(--lime)]" />
                      <span>{t.configurator.aeroPackage}</span>
                    </span>
                    <span className="font-mono-tech text-[10px] text-[var(--ink-secondary)]">
                      {spec.aeroPackage.priceDeltaVnd === 0
                        ? t.configurator.included
                        : `+${formatCurrency(spec.aeroPackage.priceDeltaVnd, currency, true)}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {AERO_PACKAGE_LIST.map((aero) => {
                      const active = spec.aeroPackage.id === aero.id;
                      return (
                        <button
                          key={aero.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`aero-option-${aero.id}`}
                          onClick={() => onUpdateConfig({ aeroPackageId: aero.id })}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--lime)] bg-[var(--lime-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="min-w-0 flex-1">
                            <div className="text-xs leading-snug font-bold text-[var(--ink)]">
                              {lang === 'vi' ? aero.nameVi : aero.nameEn}
                            </div>
                            <div className="font-mono-tech text-[10px] leading-snug text-[var(--muted)]">
                              {lang === 'vi' ? aero.specVi : aero.specEn}
                            </div>
                          </div>
                          <span className="shrink-0 font-mono-tech text-[11px] font-semibold text-[var(--ink-secondary)]">
                            {aero.priceDeltaVnd === 0
                              ? t.configurator.included
                              : `+${formatCurrency(aero.priceDeltaVnd, currency, true)}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 04 / Forged Wheel Diameter */}
                <div>
                  <div className="mb-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                    {t.configurator.forgedWheels}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {RIM_LIST.map((rim) => {
                      const active = config.rimSize === rim.size;
                      return (
                        <button
                          key={rim.size}
                          type="button"
                          aria-pressed={active}
                          data-testid={`rim-option-${rim.size}`}
                          onClick={() => onUpdateConfig({ rimSize: rim.size })}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            <span
                              className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 font-mono-tech text-[10px] font-bold text-[var(--ink)]"
                              style={{ borderColor: spec.caliper.hex }}
                            >
                              {rim.size}&quot;
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="text-xs leading-snug font-semibold text-[var(--ink)]">
                                {lang === 'vi' ? rim.nameVi : rim.nameEn}
                              </div>
                              <div className="font-mono-tech text-[10px] leading-snug text-[var(--muted)]">
                                {rim.wltpRangeDeltaKm === 0
                                  ? lang === 'vi'
                                    ? 'WLTP tối đa'
                                    : 'Max WLTP'
                                  : `${rim.wltpRangeDeltaKm} km WLTP · ${rim.zeroToHundredDeltaSec}s 0–100`}
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono-tech text-[11px] font-semibold text-[var(--ink-secondary)]">
                            {rim.priceDeltaVnd === 0
                              ? t.configurator.included
                              : `+${formatCurrency(rim.priceDeltaVnd, currency, true)}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 05 / Forged Wheel Style */}
                <div>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                    <span className="font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                      {t.configurator.wheelStyle}
                    </span>
                    <span className="font-mono-tech text-[10px] text-[var(--ink-secondary)]">
                      {spec.wheelStyle.priceDeltaVnd === 0
                        ? t.configurator.included
                        : `+${formatCurrency(spec.wheelStyle.priceDeltaVnd, currency, true)}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                    {WHEEL_STYLE_LIST.map((style) => {
                      const active = spec.wheelStyle.id === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`wheel-style-${style.id}`}
                          onClick={() => onUpdateConfig({ wheelStyleId: style.id })}
                          className={`rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="text-xs leading-snug font-bold text-[var(--ink)]">
                            {lang === 'vi' ? style.nameVi : style.nameEn}
                          </div>
                          <div className="mt-0.5 font-mono-tech text-[10px] leading-snug text-[var(--muted)]">
                            {style.weightDeltaKg < 0
                              ? `${style.weightDeltaKg} kg · +${formatCurrency(style.priceDeltaVnd, currency, true)}`
                              : t.configurator.included}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 06 / 6-Piston Ceramic Brake Calipers */}
                <div>
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5">
                    <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                      <IconBrakeCaliper className="h-3.5 w-3.5 shrink-0 text-[var(--ink-secondary)]" />
                      <span>{t.configurator.brakeCalipers}</span>
                    </span>
                    <span className="font-mono-tech text-[10px] text-[var(--ink-secondary)]">
                      {spec.caliper.priceDeltaVnd === 0
                        ? t.configurator.included
                        : `+${formatCurrency(spec.caliper.priceDeltaVnd, currency, true)}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {CALIPER_LIST.map((caliper) => {
                      const active = spec.caliper.id === caliper.id;
                      return (
                        <button
                          key={caliper.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`caliper-option-${caliper.id}`}
                          onClick={() => onUpdateConfig({ caliperId: caliper.id })}
                          className={`flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--lime)] bg-[var(--lime-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <span
                            className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/25"
                            style={{ backgroundColor: caliper.hex }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-[11px] leading-snug font-bold text-[var(--ink)]">
                              {lang === 'vi' ? caliper.nameVi : caliper.nameEn}
                            </div>
                            <div className="font-mono-tech text-[9px] text-[var(--muted)]">
                              {caliper.priceDeltaVnd === 0
                                ? t.configurator.included
                                : `+${formatCurrency(caliper.priceDeltaVnd, currency, true)}`}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 07 / Cabin Architecture */}
                <div>
                  <div className="mb-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                    {t.configurator.interiorTrim}
                  </div>
                  <div className="grid grid-cols-1 gap-1.5">
                    {INTERIOR_OPTIONS.map((interior) => {
                      const active = config.interiorId === interior.id;
                      return (
                        <button
                          key={interior.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`interior-option-${interior.id}`}
                          onClick={() => onUpdateConfig({ interiorId: interior.id })}
                          className={`flex w-full items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                            active
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2">
                            <span
                              className="h-5 w-5 shrink-0 rounded border border-[var(--border-strong)]"
                              style={{
                                background: `linear-gradient(135deg, ${interior.swatchPrimary} 55%, ${interior.swatchSecondary} 55%)`,
                              }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="text-xs leading-snug font-semibold text-[var(--ink)]">
                                {lang === 'vi' ? interior.nameVi : interior.nameEn}
                              </div>
                              <div className="text-[11px] leading-snug text-[var(--muted)]">
                                {lang === 'vi' ? interior.materialVi : interior.materialEn}
                              </div>
                            </div>
                          </div>
                          <span className="shrink-0 font-mono-tech text-[11px] font-semibold text-[var(--ink-secondary)]">
                            {interior.priceDeltaVnd === 0
                              ? t.configurator.included
                              : `+${formatCurrency(interior.priceDeltaVnd, currency, true)}`}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 08 / Velox Pilot L3+ Autonomous FSD */}
                <button
                  type="button"
                  aria-pressed={config.autonomousFsd}
                  data-testid="toggle-fsd"
                  onClick={() => onUpdateConfig({ autonomousFsd: !config.autonomousFsd })}
                  className={`w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    config.autonomousFsd
                      ? 'border-[var(--lime)] bg-[var(--lime-soft)]'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    <span
                      className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border ${
                        config.autonomousFsd
                          ? 'border-[var(--lime)] bg-[var(--bg)] text-[var(--lime)]'
                          : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]'
                      }`}
                    >
                      <IconLidar className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs leading-snug font-bold text-[var(--ink)]">
                        {t.configurator.autonomousTitle}
                      </div>
                      <p className="mt-0.5 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                        {t.configurator.autonomousDesc}
                      </p>
                    </div>
                  </div>
                  <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)]/60 pt-1.5">
                    <span
                      className={`font-mono-tech text-[10px] font-bold tracking-[0.1em] uppercase ${
                        config.autonomousFsd ? 'text-[var(--lime)]' : 'text-[var(--muted)]'
                      }`}
                    >
                      {config.autonomousFsd
                        ? t.configurator.autonomousIncluded
                        : t.configurator.autonomousAdd}
                    </span>
                    <span className="font-mono-tech text-xs font-bold text-[var(--ink)]">
                      +{formatCurrency(AUTONOMOUS_FSD_PRICE_VND, currency, true)}
                    </span>
                  </div>
                </button>

                {/* Pricing Summary & Actions */}
                <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-3.5">
                  <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                    <span>{t.configurator.optionsDelta}</span>
                    <span className="font-mono-tech font-semibold text-[var(--ink-secondary)]">
                      +{formatCurrency(spec.optionsPriceVnd, currency)}
                    </span>
                  </div>
                  <div className="mt-1 flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--ink)] uppercase">
                      {t.configurator.totalConfigured}
                    </span>
                    <span
                      data-testid="panel-total-price"
                      className="font-mono-tech text-lg font-bold text-[var(--ink)] sm:text-xl"
                    >
                      {formatCurrency(spec.totalPriceVnd, currency)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={onBookBuild}
                    className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--cobalt)] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--cobalt-bright)] sm:text-sm cursor-pointer"
                  >
                    {t.configurator.bookThisBuild}
                  </button>

                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="btn-export-poster"
                      disabled={exportingPoster}
                      onClick={handleExportStudioPoster}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--lime)]/70 bg-[var(--lime-soft)] px-2 py-2 text-[11px] leading-snug font-semibold text-[var(--lime)] transition-colors hover:bg-[var(--lime)] hover:text-[#090b0f] disabled:opacity-60 cursor-pointer"
                    >
                      <IconPosterExport className="h-3.5 w-3.5 shrink-0" />
                      <span>{t.hero.exportPosterBtn}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-open-compare"
                      onClick={onOpenCompare}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--cobalt-bright)]/70 bg-[var(--cobalt-soft)] px-2 py-2 text-[11px] leading-snug font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--cobalt)] hover:text-white cursor-pointer"
                    >
                      <IconCompare className="h-3.5 w-3.5 shrink-0 text-[var(--cobalt-bright)]" />
                      <span>{t.hero.compareSpecsBtn}</span>
                    </button>
                  </div>

                  {lastPosterMeta && (
                    <div
                      data-testid="poster-export-badge"
                      data-poster-width={lastPosterMeta.width}
                      data-poster-height={lastPosterMeta.height}
                      data-poster-bytes={lastPosterMeta.bytes}
                      className="mt-2 flex flex-wrap items-center justify-between gap-1 rounded-lg border border-[var(--lime)]/40 bg-[var(--surface)] px-2.5 py-1.5 font-mono-tech text-[10px] text-[var(--lime)]"
                    >
                      <span>{lastPosterMeta.filename}</span>
                      <span className="shrink-0">
                        {lastPosterMeta.width}×{lastPosterMeta.height} PNG
                      </span>
                    </div>
                  )}

                  <div className="mt-2 grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      data-testid="btn-save-build"
                      onClick={onSaveBuild}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] leading-snug font-medium text-[var(--ink)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <IconBookmark className="h-3.5 w-3.5 shrink-0 text-[var(--lime)]" />
                      <span>{t.configurator.saveBuild}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-print-dossier"
                      onClick={onPrintDossier}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-[11px] leading-snug font-medium text-[var(--ink)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <IconPrinter className="h-3.5 w-3.5 shrink-0 text-[var(--cobalt-bright)]" />
                      <span>{t.configurator.printDossier}</span>
                    </button>
                  </div>

                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      data-testid="btn-export-csv"
                      onClick={onExportCsv}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1.5 font-mono-tech text-[10px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <IconDownload className="h-3 w-3 shrink-0" />
                      <span>{t.configurator.exportCsv}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-export-json"
                      onClick={onExportJson}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1.5 font-mono-tech text-[10px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <IconDownload className="h-3 w-3 shrink-0" />
                      <span>{t.configurator.exportJson}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-export-md"
                      onClick={onExportMd}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-1.5 py-1.5 font-mono-tech text-[10px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <IconDownload className="h-3 w-3 shrink-0" />
                      <span>{t.configurator.exportMd}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
});
