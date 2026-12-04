import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
  StageViewMode,
  ThemeMode,
} from '../types/velox';
import { formatFpsTelemetry, type FpsTelemetrySample } from '../utils/studioMotion';

const EvStudioBlueprint = lazy(() =>
  import('./EvStudioBlueprint').then((m) => ({ default: m.EvStudioBlueprint })),
);
const VeloxStage3D = lazy(() => import('./VeloxStage3D'));
import {
  IconAeroWind,
  IconBookmark,
  IconBrakeCaliper,
  IconCarbonAero,
  IconChassis,
  IconCheck,
  IconCompare,
  IconCube3D,
  IconDownload,
  IconGauge,
  IconGullwingDoor,
  IconHeadlight,
  IconHotspotPin,
  IconLidar,
  IconLighting,
  IconLinkShare,
  IconOrbit,
  IconPosterExport,
  IconPrinter,
  IconSpoiler,
  IconSteeringWheel,
  IconXray,
} from './Icons';

interface ConfiguratorStudioProps {
  config: BuildConfig;
  spec: ComputedBuildSpec;
  driveMode: DriveMode;
  lang: Language;
  currency: Currency;
  theme: ThemeMode;
  t: TranslationDict;
  onUpdateConfig: (patch: Partial<BuildConfig>) => void;
  onChangeDriveMode: (mode: DriveMode) => void;
  onSaveBuild: () => void;
  onCopyShareLink: () => void;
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

export function ConfiguratorStudio({
  config,
  spec,
  driveMode,
  lang,
  currency,
  theme,
  t,
  onUpdateConfig,
  onChangeDriveMode,
  onSaveBuild,
  onCopyShareLink,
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
  const [viewMode, setViewMode] = useState<StageViewMode>('3d');
  const [driveModeActive, setDriveModeActive] = useState(false);
  const [fpsTelemetry, setFpsTelemetry] = useState<FpsTelemetrySample>({
    fps: 60,
    frameMs: 16.7,
    paused: false,
  });
  const [hotspotsEnabled, setHotspotsEnabled] = useState(true);
  const [shareCopied, setShareCopied] = useState(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [autoRotate, setAutoRotate] = useState(true);
  const [xrayMode, setXrayMode] = useState(false);
  const [headlightsOn, setHeadlightsOn] = useState(true);
  const [spoilerDeployed, setSpoilerDeployed] = useState(false);
  const [openDoors, setOpenDoors] = useState(false);
  const [windTunnelOn, setWindTunnelOn] = useState(false);
  const [rollingSpeedKmh, setRollingSpeedKmh] = useState(0);
  const [lightingEnv, setLightingEnv] = useState<LightingEnv>('obsidian');
  const [exportingPoster, setExportingPoster] = useState(false);
  const [lastPosterMeta, setLastPosterMeta] = useState<{
    filename: string;
    width: number;
    height: number;
    bytes: number;
  } | null>(null);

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
      const sourceCanvas = viewMode === '3d' ? (captureCanvasRef.current?.() ?? null) : null;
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
  }, [exportingPoster, lang, lightingEnv, onNotify, spec, t.hero.exportPosterToast, viewMode]);

  const aeroTelemetry = useMemo(
    () => computeAeroTelemetry(spec, rollingSpeedKmh, spoilerDeployed, 26),
    [spec, rollingSpeedKmh, spoilerDeployed],
  );

  const viewModes: Array<{
    id: StageViewMode;
    label: string;
    Icon: typeof IconCube3D;
  }> = [
    { id: '3d', label: t.hero.view3d, Icon: IconCube3D },
    { id: 'side', label: t.hero.viewSide, Icon: IconAeroWind },
    { id: 'chassis', label: t.hero.viewChassis, Icon: IconChassis },
  ];

  // 7 Cinematic Showroom Camera Presets (Hero 3/4, Front Matrix DRL, Rear Diffuser, Gullwing Open, OLED Cockpit, X-Ray 800V Chassis, Forged Wheel)
  const cameraPresets: Array<{ id: CameraPreset; label: string }> = [
    { id: 'hero', label: t.hero.cameraHero },
    { id: 'front', label: t.hero.cameraFront },
    { id: 'rear', label: t.hero.cameraRear },
    { id: 'gullwing', label: t.hero.cameraGullwing },
    { id: 'cockpit', label: t.hero.cameraCockpit },
    { id: 'xray', label: t.hero.cameraXray },
    { id: 'wheel', label: t.hero.cameraWheel },
  ];

  const handleSelectCameraPreset = (presetId: CameraPreset) => {
    setCameraPreset(presetId);
    setAutoRotate(false);
    if (presetId === 'gullwing') {
      setOpenDoors(true);
      setXrayMode(false);
    } else if (presetId === 'xray') {
      setXrayMode(true);
      setOpenDoors(false);
    } else if (presetId === 'cockpit') {
      setXrayMode(false);
    }
  };

  const handleToggleDriveMode = useCallback(() => {
    setViewMode('3d');
    setDriveModeActive((prev) => {
      const next = !prev;
      if (next) {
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
      setViewMode('3d');
      setDriveModeActive(false);
    } else if (stageViewCommand.index === 1) {
      setViewMode('side');
      setDriveModeActive(false);
    } else if (stageViewCommand.index === 2) {
      setViewMode('chassis');
      setDriveModeActive(false);
    } else if (stageViewCommand.index === 3) {
      handleToggleDriveMode();
    }
  }, [stageViewCommand, handleToggleDriveMode]);

  useEffect(() => {
    if (toggleOrbitSeq <= 0) return;
    setAutoRotate((prev) => !prev);
  }, [toggleOrbitSeq]);

  useEffect(() => {
    if (resetCameraSeq <= 0) return;
    if (!driveModeActive) {
      setViewMode('3d');
      setCameraPreset('hero');
      setXrayMode(false);
      setOpenDoors(false);
    }
  }, [resetCameraSeq, driveModeActive]);

  const handleHotspotAction = useCallback((id: HotspotId) => {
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

  const handleCopyLinkClick = useCallback(() => {
    onCopyShareLink();
    setShareCopied(true);
    window.setTimeout(() => setShareCopied(false), 2400);
  }, [onCopyShareLink]);

  const lightingEnvs: Array<{ id: LightingEnv; label: string }> = [
    { id: 'obsidian', label: t.hero.lightingObsidian },
    { id: 'tunnel', label: t.hero.lightingTunnel },
    { id: 'alpine', label: t.hero.lightingAlpine },
    { id: 'pavilion', label: t.hero.lightingPavilion },
  ];

  const driveModes: Array<{ id: DriveMode; label: string }> = [
    { id: 'eco', label: t.hero.driveModeEco },
    { id: 'sport', label: t.hero.driveModeSport },
    { id: 'track', label: t.hero.driveModeTrack },
  ];

  const telemetryMetrics = [
    {
      label: t.hero.metricZeroHundred,
      value: `${spec.zeroToHundredSec.toFixed(2)} s`,
      sub: spec.model.id === 'gt9' ? '2.10s Launch' : undefined,
      accent: spec.rim.zeroToHundredDeltaSec < 0 || spec.model.id === 'gt9',
    },
    {
      label: t.hero.metricWltp,
      value: `${spec.wltpRangeKm} km`,
      accent: true,
    },
    {
      label: t.hero.metricCharge,
      value: `${spec.model.charge10to80Min} min`,
      sub: `${spec.model.peakChargeKw} kW`,
      accent: false,
    },
    {
      label: t.hero.metricAero,
      value: `Cd ${aeroTelemetry.effectiveCd.toFixed(3)}`,
      sub: aeroTelemetry.downforceKg > 0 ? `${aeroTelemetry.downforceKg} kg DF` : 'Active Aero',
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

  const isDaylightStage = viewMode === '3d' && (lightingEnv === 'alpine' || lightingEnv === 'pavilion');

  const stageBackdropClass =
    viewMode === '3d' && lightingEnv === 'pavilion'
      ? 'bg-gradient-to-b from-[#f5f2eb] via-[#eae5dc] to-[#dcd5c9]'
      : viewMode === '3d' && lightingEnv === 'alpine'
        ? 'bg-gradient-to-b from-[#e8edf5] via-[#dfe6f0] to-[#cfd8e6]'
        : viewMode === '3d' && lightingEnv === 'tunnel'
          ? 'bg-gradient-to-b from-[#040915] via-[#061124] to-[#030711]'
          : 'stage-radial';

  const activeWing = spoilerDeployed || aeroTelemetry.wingAutoDeployed;

  return (
    <section
      id="studio"
      className="relative border-b border-[var(--border)] bg-[var(--bg)]"
    >
      <div className="mx-auto max-w-[1440px] px-4 pt-3.5 pb-10 sm:px-6 lg:px-8 lg:pt-4 lg:pb-14">
        {/* Compact Flagship Hero Header */}
        <div className="mb-3.5 flex flex-col gap-2.5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="mb-1 inline-flex items-center gap-2 font-mono-tech text-[11px] font-semibold tracking-[0.18em] text-[var(--lime)] uppercase">
              <span className="inline-block h-1.5 w-1.5 rounded-full bg-[var(--lime)]" />
              {t.hero.eyebrow}
            </div>
            <h1 className="font-display text-2xl font-bold tracking-tight text-[var(--ink)] sm:text-3xl lg:text-[36px] lg:leading-[1.08]">
              {t.hero.headline}
            </h1>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-[var(--ink-secondary)] sm:text-sm">
              {t.hero.subline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 lg:justify-end">
            <button
              type="button"
              data-testid="btn-copy-share-link"
              onClick={handleCopyLinkClick}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 font-mono-tech text-[11px] font-semibold transition-all cursor-pointer ${
                shareCopied
                  ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                  : 'border-[var(--border-strong)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--cobalt-bright)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              {shareCopied ? (
                <IconCheck className="h-3.5 w-3.5 text-[var(--lime)]" />
              ) : (
                <IconLinkShare className="h-3.5 w-3.5 text-[var(--cobalt-bright)]" />
              )}
              <span>
                {shareCopied ? t.hero.shareLinkCopiedBtn : t.hero.copyShareLinkBtn}
              </span>
            </button>
            <div className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3.5 py-2">
              <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--muted)] uppercase">
                {t.configurator.buildCodeLabel}
              </div>
              <div
                data-testid="hero-build-code"
                className="font-mono-tech text-sm font-bold text-[var(--ink)]"
              >
                {spec.buildCode}
              </div>
            </div>
            <div className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2">
              <div className="font-mono-tech text-[10px] tracking-[0.14em] text-[var(--muted)] uppercase">
                {t.configurator.totalConfigured}
              </div>
              <div
                data-testid="hero-total-price"
                className="font-mono-tech text-base font-bold text-[var(--lime)] sm:text-lg"
              >
                {formatCurrency(spec.totalPriceVnd, currency)}
              </div>
            </div>
          </div>
        </div>

        {/* Main Studio Split Layout */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-start">
          {/* Left: Interactive 3D HDRI Studio Stage + Hardware/Aero Controls + Live Telemetry */}
          <div className="min-w-0 lg:col-span-7 xl:col-span-8 lg:sticky lg:top-20">
            <div
              className={`${stageBackdropClass} studio-grid relative overflow-hidden rounded-xl border border-[var(--border)] transition-colors duration-300`}
            >
              {/* Top Stage Bar */}
              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)]/70 bg-[var(--surface)]/80 px-3.5 py-2.5 backdrop-blur-md sm:px-4">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/40 shadow-sm"
                    style={{ backgroundColor: spec.paint.hex }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="font-display text-sm font-bold text-[var(--ink)] sm:text-base">
                        {spec.model.name}
                      </span>
                      <span className="rounded bg-[var(--cobalt-soft)] px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[var(--cobalt-bright)]">
                        {spec.model.code}
                      </span>
                      <span className="hidden rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[var(--ink-secondary)] xl:inline-block">
                        {lang === 'vi'
                          ? spec.model.batteryChemistryVi
                          : spec.model.batteryChemistryEn}
                      </span>
                      {spec.autonomousFsd && (
                        <span className="hidden rounded bg-[var(--lime-soft)] px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[var(--lime)] sm:inline-block">
                          PILOT L3+
                        </span>
                      )}
                    </div>
                    <p className="truncate text-[11px] text-[var(--muted)]">
                      {lang === 'vi' ? spec.model.drivetrainVi : spec.model.drivetrainEn}
                    </p>
                  </div>
                </div>

                {/* Prominent 1-Click TEST DRIVE 3D CTA Pill + Live FPS Telemetry + Stage View Mode Switcher */}
                <div className="flex flex-wrap items-center gap-2">
                  {viewMode === '3d' && (
                    <span
                      data-testid="stage-fps-pill"
                      className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[var(--bg-subtle)]/90 px-2.5 py-1 font-mono-tech text-[10px] font-semibold tracking-wider text-[var(--ink-secondary)]"
                      title={lang === 'vi' ? 'Nhịp khung hình 3D trực tiếp' : 'Live 3D frame telemetry'}
                    >
                      <span
                        className={`h-1.5 w-1.5 rounded-full ${
                          fpsTelemetry.paused ? 'bg-[var(--muted)]' : 'bg-[var(--lime)]'
                        }`}
                      />
                      <span>{formatFpsTelemetry(fpsTelemetry)}</span>
                    </span>
                  )}

                  <button
                    type="button"
                    data-testid="btn-toggle-drive-mode"
                    aria-pressed={driveModeActive}
                    onClick={handleToggleDriveMode}
                    className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 font-mono-tech text-[11px] font-bold tracking-wider uppercase transition-all cursor-pointer ${
                      driveModeActive
                        ? 'border border-cyan-400/80 bg-cyan-500/20 text-cyan-200 shadow-[0_0_16px_rgba(34,211,238,0.3)] hover:bg-cyan-500/30'
                        : 'bg-gradient-to-r from-[#84cc16] to-[#22d3ee] text-[#050811] shadow-[0_0_20px_rgba(132,204,22,0.38)] hover:brightness-110 active:scale-[0.98]'
                    }`}
                  >
                    <IconSteeringWheel className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {driveModeActive ? t.hero.exitDrive3dBtn : t.hero.testDrive3dBtn}
                    </span>
                  </button>

                  <div
                    className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5"
                    role="tablist"
                    aria-label="Vehicle stage view mode"
                  >
                    {viewModes.map(({ id, label, Icon }) => {
                      const active = viewMode === id && !driveModeActive;
                      return (
                        <button
                          key={id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            setViewMode(id);
                            setDriveModeActive(false);
                          }}
                          className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--cobalt)] text-white shadow-sm'
                              : 'text-[var(--ink-secondary)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <Icon className="h-3.5 w-3.5 shrink-0" />
                          <span className="hidden sm:inline">{label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 3D Canvas / Technical Blueprint Viewport */}
              <div
                className={`relative w-full transition-[height] duration-300 ${
                  driveModeActive && viewMode === '3d'
                    ? 'h-[410px] sm:h-[465px] lg:h-[505px] xl:h-[540px]'
                    : 'h-[330px] sm:h-[395px] lg:h-[425px] xl:h-[455px]'
                }`}
              >
                {viewMode === '3d' ? (
                  <Suspense
                    fallback={
                      <div className="flex h-full w-full flex-col items-center justify-center gap-2 bg-[var(--stage-bg-bottom)]/70 font-mono-tech text-xs text-[var(--muted)]">
                        <span className="h-6 w-6 animate-spin rounded-full border-2 border-[var(--border-strong)] border-t-[var(--lime)]" />
                        <span>INITIALIZING 800V PMREM 3D STUDIO...</span>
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
                      resetSignal={resetCameraSeq}
                      onHotspotAction={handleHotspotAction}
                      onChangeDriveMode={onChangeDriveMode}
                      onToggleHeadlights={() => setHeadlightsOn((prev) => !prev)}
                      onToggleDoors={() => setOpenDoors((prev) => !prev)}
                      onCaptureReady={handleCaptureReady}
                      onFpsTelemetry={setFpsTelemetry}
                    />
                  </Suspense>
                ) : (
                  <Suspense
                    fallback={
                      <div className="flex h-full w-full items-center justify-center font-mono-tech text-xs text-[var(--muted)]">
                        LOADING TECHNICAL BLUEPRINT...
                      </div>
                    }
                  >
                    <EvStudioBlueprint
                      spec={spec}
                      mode={viewMode}
                      theme={theme}
                      lang={lang}
                    />
                  </Suspense>
                )}

                {/* Top-left Coordinate & Spec Watermark (Showroom only) */}
                {!driveModeActive && (
                  <div
                    data-testid="stage-spec-watermark"
                    className={`pointer-events-none absolute top-3 left-3.5 hidden font-mono-tech text-[10px] tracking-[0.14em] uppercase sm:block ${
                      isDaylightStage ? 'text-slate-700' : 'text-[var(--muted)]'
                    }`}
                  >
                    {lang === 'vi' ? spec.paint.nameVi : spec.paint.nameEn} •{' '}
                    {lang === 'vi' ? spec.aeroPackage.nameVi : spec.aeroPackage.nameEn} •{' '}
                    {lang === 'vi' ? spec.wheelStyle.nameVi : spec.wheelStyle.nameEn}
                  </div>
                )}

                {/* Live X-Ray & Wind-Tunnel Aero Telemetry HUD Badges (Showroom only) */}
                {!driveModeActive && (
                  <div className="pointer-events-none absolute top-3 right-3.5 flex max-w-[85%] flex-col items-end gap-1.5">
                    {viewMode === '3d' && xrayMode && (
                      <div
                        data-testid="xray-active-hud"
                        className="rounded-md border border-cyan-400/70 bg-[#04111d]/90 px-2.5 py-1 font-mono-tech text-[10px] font-semibold tracking-wider text-cyan-300 shadow-lg backdrop-blur-sm"
                      >
                        {t.hero.xrayHudLabel}
                      </div>
                    )}
                    {viewMode === '3d' && windTunnelOn && (
                      <div
                        data-testid="wind-tunnel-hud"
                        className="rounded-md border border-emerald-400/70 bg-[#041612]/90 px-2.5 py-1 font-mono-tech text-[10px] font-semibold tracking-wider text-emerald-300 shadow-lg backdrop-blur-sm"
                      >
                        {t.hero.windTunnelHudLabel} • Cd {aeroTelemetry.effectiveCd.toFixed(3)} •{' '}
                        {aeroTelemetry.downforceKg} kg
                      </div>
                    )}
                    {viewMode === '3d' && openDoors && (
                      <div
                        data-testid="doors-open-hud"
                        className="rounded-md border border-[var(--lime)]/70 bg-[#0b1307]/90 px-2.5 py-1 font-mono-tech text-[10px] font-semibold tracking-wider text-[var(--lime)] shadow-lg backdrop-blur-sm"
                      >
                        GULLWING DOORS OPEN • COCKPIT OLED ACTIVE
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Bottom Stage Control Cockpit (Drive Mode Strip OR 7 Cameras + Hotspots + Hardware/Aero) */}
              <div className="relative z-10 border-t border-[var(--border)]/70 bg-[var(--surface)]/88 px-3 py-2.5 backdrop-blur-md sm:px-4">
                {viewMode === '3d' && driveModeActive ? (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[10px] text-[var(--ink-secondary)]">
                      <span className="inline-flex items-center gap-1.5 rounded bg-[var(--lime-soft)] px-2 py-0.5 font-bold text-[var(--lime)]">
                        LIVE 60FPS PHYSICS
                      </span>
                      <span className="hidden sm:inline">{t.hero.driveKeysHint}</span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="hidden font-mono-tech text-[10px] text-[var(--muted)] md:inline">
                        {spec.model.name} • {spec.model.horsepower} hp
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
                              className={`rounded px-2 py-0.5 font-mono-tech text-[10px] font-bold uppercase transition-colors cursor-pointer ${
                                active
                                  ? dm.id === 'track'
                                    ? 'bg-red-600 text-white'
                                    : 'bg-[var(--cobalt)] text-white'
                                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
                              }`}
                            >
                              {dm.id === 'track' ? 'TRACK' : dm.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                ) : viewMode === '3d' ? (
                  <div className="space-y-2">
                    {/* Row 1: 7 Smooth Camera Presets (incl. Cockpit POV) + Hotspots ON/OFF + Turntable */}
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
                              className={`rounded-md border px-1.5 py-1 font-mono-tech text-[10px] font-medium transition-colors cursor-pointer ${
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

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          data-testid="toggle-hotspots"
                          aria-pressed={hotspotsEnabled}
                          onClick={() => setHotspotsEnabled((prev) => !prev)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono-tech text-[10px] font-medium transition-colors cursor-pointer ${
                            hotspotsEnabled
                              ? 'border-cyan-400/80 bg-cyan-500/15 text-cyan-300'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <IconHotspotPin className="h-3.5 w-3.5" />
                          <span>{t.hero.hotspotsBtn}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="toggle-autorotate"
                          aria-pressed={autoRotate}
                          onClick={() => setAutoRotate((prev) => !prev)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-1 font-mono-tech text-[10px] font-medium transition-colors cursor-pointer ${
                            autoRotate
                              ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <IconOrbit className="h-3.5 w-3.5" />
                          {t.hero.autoRotate}
                        </button>
                      </div>
                    </div>

                    {/* Row 2: Gullwing Doors + Wind Tunnel + X-Ray 800V + Headlights + Active Spoiler + 3 Studio Lighting Envs */}
                    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)]/60 pt-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          data-testid="toggle-doors"
                          aria-pressed={openDoors}
                          onClick={() => setOpenDoors((prev) => !prev)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono-tech text-[11px] font-semibold transition-all cursor-pointer ${
                            openDoors
                              ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:border-[var(--lime)]/60 hover:text-[var(--ink)]'
                          }`}
                        >
                          <IconGullwingDoor className="h-3.5 w-3.5" />
                          {t.hero.doorsToggle}
                        </button>

                        <button
                          type="button"
                          data-testid="toggle-wind-tunnel"
                          aria-pressed={windTunnelOn}
                          onClick={() => setWindTunnelOn((prev) => !prev)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono-tech text-[11px] font-semibold transition-all cursor-pointer ${
                            windTunnelOn
                              ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300 shadow-[0_0_12px_rgba(52,211,153,0.25)]'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:border-emerald-400/50 hover:text-[var(--ink)]'
                          }`}
                        >
                          <IconAeroWind className="h-3.5 w-3.5" />
                          {t.hero.windTunnelToggle}
                        </button>

                        <button
                          type="button"
                          data-testid="toggle-xray-mode"
                          aria-pressed={xrayMode}
                          onClick={() => setXrayMode((prev) => !prev)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono-tech text-[11px] font-semibold transition-all cursor-pointer ${
                            xrayMode
                              ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300 shadow-[0_0_12px_rgba(34,211,238,0.28)]'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--ink-secondary)] hover:border-cyan-400/50 hover:text-[var(--ink)]'
                          }`}
                        >
                          <IconXray className="h-3.5 w-3.5" />
                          {t.hero.xrayMode}
                        </button>

                        <button
                          type="button"
                          data-testid="toggle-headlights"
                          aria-pressed={headlightsOn}
                          onClick={() => setHeadlightsOn((prev) => !prev)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono-tech text-[11px] font-medium transition-colors cursor-pointer ${
                            headlightsOn
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)] text-[var(--ink)]'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <IconHeadlight className="h-3.5 w-3.5" />
                          <span className="hidden sm:inline">{t.hero.headlights}</span>
                        </button>

                        <button
                          type="button"
                          data-testid="toggle-spoiler"
                          aria-pressed={activeWing}
                          onClick={() => setSpoilerDeployed((prev) => !prev)}
                          className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-1 font-mono-tech text-[11px] font-medium transition-colors cursor-pointer ${
                            activeWing
                              ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                              : 'border-[var(--border)] bg-[var(--bg-subtle)] text-[var(--muted)] hover:text-[var(--ink)]'
                          }`}
                        >
                          <IconSpoiler className="h-3.5 w-3.5" />
                          <span>{t.hero.activeSpoiler}</span>
                          {aeroTelemetry.wingAutoDeployed && (
                            <span className="rounded bg-[var(--lime)] px-1 py-0.2 text-[9px] font-bold text-[#090b0f]">
                              {t.hero.wingAutoLabel}
                            </span>
                          )}
                        </button>
                      </div>

                      {/* 3 Studio Lighting Environments */}
                      <div
                        className="flex flex-wrap items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5"
                        role="group"
                        aria-label={t.hero.lightingLabel}
                      >
                        <span className="hidden items-center px-1 text-[var(--muted)] sm:inline-flex">
                          <IconLighting className="h-3.5 w-3.5" />
                        </span>
                        {lightingEnvs.map((envItem) => {
                          const active = lightingEnv === envItem.id;
                          return (
                            <button
                              key={envItem.id}
                              type="button"
                              data-testid={`lighting-${envItem.id}`}
                              aria-pressed={active}
                              onClick={() => setLightingEnv(envItem.id)}
                              className={`rounded px-2 py-0.5 font-mono-tech text-[10px] font-semibold transition-colors cursor-pointer ${
                                active
                                  ? 'bg-[var(--cobalt)] text-white'
                                  : 'text-[var(--muted)] hover:text-[var(--ink)]'
                              }`}
                            >
                              {envItem.label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Row 3: Live Rolling Road Speed Slider (0 -> 260 km/h) + Drive Mode + Dynamic Aero Telemetry */}
                    <div className="flex flex-col gap-2 border-t border-[var(--border)]/60 pt-2 sm:flex-row sm:items-center sm:justify-between">
                      <div className="flex min-w-0 flex-1 items-center gap-2.5">
                        <IconGauge className="h-4 w-4 shrink-0 text-cyan-400" />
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
                          value={rollingSpeedKmh}
                          onChange={(e) => setRollingSpeedKmh(Number(e.target.value))}
                          className="velox-slider velox-slider-cobalt max-w-[180px]"
                        />
                        <span
                          data-testid="rolling-speed-readout"
                          className="w-16 shrink-0 font-mono-tech text-xs font-bold text-cyan-400"
                        >
                          {rollingSpeedKmh} km/h
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 font-mono-tech text-[10px]">
                        <span className="rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                          {t.hero.aeroDragLabel}:{' '}
                          <strong className="text-[var(--ink)]">
                            {aeroTelemetry.aeroDragPowerKw} kW
                          </strong>
                        </span>
                        <span className="rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                          {t.hero.downforceLabel}:{' '}
                          <strong
                            data-testid="rolling-downforce-readout"
                            className="text-emerald-400"
                          >
                            {aeroTelemetry.downforceKg} kg
                          </strong>
                        </span>
                        <span className="rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-2 py-0.5 text-[var(--ink-secondary)]">
                          {t.hero.rangeImpactLabel}:{' '}
                          <strong className="text-[var(--lime)]">
                            {aeroTelemetry.estimatedRangeKm} km
                          </strong>
                        </span>

                        {/* Cockpit OLED Drive Mode Switcher */}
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
                                {dm.id === 'track' ? 'TRACK' : dm.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="flex w-full flex-wrap items-center justify-between gap-2 font-mono-tech text-[11px] text-[var(--muted)]">
                    <span>
                      {spec.model.lengthMm} × {spec.model.heightMm} mm • WB {spec.model.wheelbaseMm} mm
                    </span>
                    <span className="text-[var(--ink-secondary)]">
                      {spec.effectiveWeightKg} kg • {spec.model.batteryGrossKwh} kWh 800V
                    </span>
                  </div>
                )}
              </div>
            </div>

            {/* 6-Metric Live Engineering Telemetry Strip */}
            <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-6">
              {telemetryMetrics.map((metric) => (
                <div
                  key={metric.label}
                  className="rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2.5 transition-colors hover:border-[var(--border-strong)]"
                >
                  <div className="font-mono-tech text-[10px] tracking-[0.1em] text-[var(--muted)] uppercase">
                    {metric.label}
                  </div>
                  <div
                    className={`mt-1 font-mono-tech text-sm font-bold sm:text-base ${
                      metric.accent ? 'text-[var(--lime)]' : 'text-[var(--ink)]'
                    }`}
                  >
                    {metric.value}
                  </div>
                  {metric.sub && (
                    <div className="mt-0.5 font-mono-tech text-[10px] text-[var(--muted)]">
                      {metric.sub}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Right: Bespoke Specification Studio Panel */}
          <div className="min-w-0 lg:col-span-5 xl:col-span-4">
            <div className="rounded-xl border border-[var(--border)] bg-[var(--surface)] p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between border-b border-[var(--border)] pb-3">
                <h2 className="font-display text-base font-bold tracking-tight text-[var(--ink)]">
                  {t.configurator.sectionTitle}
                </h2>
                <span className="font-mono-tech text-[11px] text-[var(--muted)]">
                  {spec.model.name}
                </span>
              </div>

              <div className="space-y-4">
                {/* 01 / Vehicle Platform */}
                <div>
                  <div className="mb-2 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                    {t.configurator.selectModel}
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {EV_MODEL_LIST.map((m) => {
                      const active = config.modelId === m.id;
                      return (
                        <button
                          key={m.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`model-option-${m.id}`}
                          onClick={() => onUpdateConfig({ modelId: m.id })}
                          className={`group flex w-full items-center justify-between gap-3 rounded-lg border px-3.5 py-2.5 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-display text-sm font-bold text-[var(--ink)]">
                                {m.name}
                              </span>
                              <span className="font-mono-tech text-[10px] text-[var(--muted)]">
                                {m.batteryGrossKwh} kWh • {m.wltpRangeKm} km
                              </span>
                            </div>
                            <p className="truncate text-xs text-[var(--ink-secondary)]">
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

                {/* 02 / Metallic Clearcoat Finish */}
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                      {t.configurator.exteriorPaint}
                    </span>
                    <span className="font-mono-tech text-[11px] text-[var(--ink-secondary)]">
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
                              <IconCheck className="h-4 w-4 text-white drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  <div className="mt-1.5 text-xs font-medium text-[var(--ink-secondary)]">
                    {lang === 'vi' ? spec.paint.nameVi : spec.paint.nameEn}
                  </div>
                </div>

                {/* 03 / Aerodynamics Package Selector (Grand Touring Standard vs Forged Satin Carbon Aero Kit) */}
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                      <IconCarbonAero className="h-3.5 w-3.5 text-[var(--lime)]" />
                      {t.configurator.aeroPackage}
                    </span>
                    <span className="font-mono-tech text-[11px] text-[var(--ink-secondary)]">
                      {spec.aeroPackage.priceDeltaVnd === 0
                        ? t.configurator.included
                        : `+${formatCurrency(spec.aeroPackage.priceDeltaVnd, currency, true)}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {AERO_PACKAGE_LIST.map((aero) => {
                      const active = spec.aeroPackage.id === aero.id;
                      return (
                        <button
                          key={aero.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`aero-option-${aero.id}`}
                          onClick={() => onUpdateConfig({ aeroPackageId: aero.id })}
                          className={`flex w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--lime)] bg-[var(--lime-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="min-w-0">
                            <div className="truncate text-xs font-bold text-[var(--ink)]">
                              {lang === 'vi' ? aero.nameVi : aero.nameEn}
                            </div>
                            <div className="truncate font-mono-tech text-[10px] text-[var(--muted)]">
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
                  <div className="mb-2 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                    {t.configurator.forgedWheels}
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {RIM_LIST.map((rim) => {
                      const active = config.rimSize === rim.size;
                      return (
                        <button
                          key={rim.size}
                          type="button"
                          aria-pressed={active}
                          data-testid={`rim-option-${rim.size}`}
                          onClick={() => onUpdateConfig({ rimSize: rim.size })}
                          className={`flex w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border-2 font-mono-tech text-[11px] font-bold text-[var(--ink)]"
                              style={{ borderColor: spec.caliper.hex }}
                            >
                              {rim.size}&quot;
                            </span>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-[var(--ink)]">
                                {lang === 'vi' ? rim.nameVi : rim.nameEn}
                              </div>
                              <div className="truncate font-mono-tech text-[10px] text-[var(--muted)]">
                                {rim.wltpRangeDeltaKm === 0
                                  ? lang === 'vi'
                                    ? 'WLTP tối đa'
                                    : 'Max WLTP'
                                  : `${rim.wltpRangeDeltaKm} km WLTP • ${rim.zeroToHundredDeltaSec}s 0–100`}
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

                {/* 05 / Forged Wheel Style Architecture (Aero-Blade 21" vs Track-Mesh 10-Spoke Forged Mag) */}
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                      {t.configurator.wheelStyle}
                    </span>
                    <span className="font-mono-tech text-[11px] text-[var(--ink-secondary)]">
                      {spec.wheelStyle.priceDeltaVnd === 0
                        ? t.configurator.included
                        : `+${formatCurrency(spec.wheelStyle.priceDeltaVnd, currency, true)}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {WHEEL_STYLE_LIST.map((style) => {
                      const active = spec.wheelStyle.id === style.id;
                      return (
                        <button
                          key={style.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`wheel-style-${style.id}`}
                          onClick={() => onUpdateConfig({ wheelStyleId: style.id })}
                          className={`rounded-lg border px-3 py-2 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="truncate text-xs font-bold text-[var(--ink)]">
                            {lang === 'vi' ? style.nameVi : style.nameEn}
                          </div>
                          <div className="mt-0.5 truncate font-mono-tech text-[9px] text-[var(--muted)]">
                            {style.weightDeltaKg < 0
                              ? `${style.weightDeltaKg} kg • +${formatCurrency(style.priceDeltaVnd, currency, true)}`
                              : t.configurator.included}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 04 / 4-Color Forged Brake Caliper Customizer */}
                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                      <IconBrakeCaliper className="h-3.5 w-3.5 text-[var(--ink-secondary)]" />
                      {t.configurator.brakeCalipers}
                    </span>
                    <span className="font-mono-tech text-[11px] text-[var(--ink-secondary)]">
                      {spec.caliper.priceDeltaVnd === 0
                        ? t.configurator.included
                        : `+${formatCurrency(spec.caliper.priceDeltaVnd, currency, true)}`}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    {CALIPER_LIST.map((caliper) => {
                      const active = spec.caliper.id === caliper.id;
                      return (
                        <button
                          key={caliper.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`caliper-option-${caliper.id}`}
                          onClick={() => onUpdateConfig({ caliperId: caliper.id })}
                          className={`flex items-center gap-2 rounded-lg border px-2.5 py-2 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--lime)] bg-[var(--lime-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <span
                            className="h-4 w-4 shrink-0 rounded-full border border-white/25 shadow-sm"
                            style={{ backgroundColor: caliper.hex }}
                            aria-hidden="true"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-[11px] font-bold text-[var(--ink)]">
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

                {/* 05 / Cabin Architecture */}
                <div>
                  <div className="mb-2 font-mono-tech text-[11px] font-semibold tracking-[0.12em] text-[var(--muted)] uppercase">
                    {t.configurator.interiorTrim}
                  </div>
                  <div className="grid grid-cols-1 gap-2">
                    {INTERIOR_OPTIONS.map((interior) => {
                      const active = config.interiorId === interior.id;
                      return (
                        <button
                          key={interior.id}
                          type="button"
                          aria-pressed={active}
                          data-testid={`interior-option-${interior.id}`}
                          onClick={() => onUpdateConfig({ interiorId: interior.id })}
                          className={`flex w-full items-center justify-between gap-2.5 rounded-lg border px-3 py-2 text-left transition-all cursor-pointer ${
                            active
                              ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt-soft)]'
                              : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            <span
                              className="h-6 w-6 shrink-0 rounded-md border border-[var(--border-strong)]"
                              style={{
                                background: `linear-gradient(135deg, ${interior.swatchPrimary} 55%, ${interior.swatchSecondary} 55%)`,
                              }}
                              aria-hidden="true"
                            />
                            <div className="min-w-0">
                              <div className="truncate text-xs font-semibold text-[var(--ink)]">
                                {lang === 'vi' ? interior.nameVi : interior.nameEn}
                              </div>
                              <div className="truncate text-[11px] text-[var(--muted)]">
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

                {/* Velox Pilot L3+ Autonomous FSD Toggle */}
                <button
                  type="button"
                  aria-pressed={config.autonomousFsd}
                  data-testid="toggle-fsd"
                  onClick={() =>
                    onUpdateConfig({ autonomousFsd: !config.autonomousFsd })
                  }
                  className={`w-full rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                    config.autonomousFsd
                      ? 'border-[var(--lime)] bg-[var(--lime-soft)]'
                      : 'border-[var(--border)] bg-[var(--surface-elevated)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="flex items-start gap-2.5">
                      <span
                        className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${
                          config.autonomousFsd
                            ? 'border-[var(--lime)] bg-[var(--bg)] text-[var(--lime)]'
                            : 'border-[var(--border)] bg-[var(--bg)] text-[var(--muted)]'
                        }`}
                      >
                        <IconLidar className="h-4 w-4" />
                      </span>
                      <div>
                        <div className="text-xs font-bold text-[var(--ink)] sm:text-sm">
                          {t.configurator.autonomousTitle}
                        </div>
                        <p className="mt-1 text-[11px] leading-relaxed text-[var(--ink-secondary)]">
                          {t.configurator.autonomousDesc}
                        </p>
                      </div>
                    </div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between border-t border-[var(--border)]/60 pt-2">
                    <span
                      className={`font-mono-tech text-[10px] font-bold tracking-[0.12em] uppercase ${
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
                <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-subtle)] p-4">
                  <div className="flex items-center justify-between text-xs text-[var(--muted)]">
                    <span>{t.configurator.optionsDelta}</span>
                    <span className="font-mono-tech font-semibold text-[var(--ink-secondary)]">
                      +{formatCurrency(spec.optionsPriceVnd, currency)}
                    </span>
                  </div>
                  <div className="mt-1.5 flex items-baseline justify-between gap-2">
                    <span className="text-xs font-semibold tracking-wide text-[var(--ink)] uppercase">
                      {t.configurator.totalConfigured}
                    </span>
                    <span
                      data-testid="panel-total-price"
                      className="font-mono-tech text-xl font-bold text-[var(--ink)]"
                    >
                      {formatCurrency(spec.totalPriceVnd, currency)}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={onBookBuild}
                    className="mt-3.5 flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--cobalt)] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[var(--cobalt-bright)] cursor-pointer"
                  >
                    {t.configurator.bookThisBuild}
                  </button>

                  <div className="mt-2.5 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="btn-export-poster"
                      disabled={exportingPoster}
                      onClick={handleExportStudioPoster}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--lime)]/70 bg-[var(--lime-soft)] px-2.5 py-2 text-xs font-semibold text-[var(--lime)] transition-colors hover:bg-[var(--lime)] hover:text-[#090b0f] disabled:opacity-60 cursor-pointer"
                    >
                      <IconPosterExport className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{t.hero.exportPosterBtn}</span>
                    </button>
                    <button
                      type="button"
                      data-testid="btn-open-compare"
                      onClick={onOpenCompare}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--cobalt-bright)]/70 bg-[var(--cobalt-soft)] px-2.5 py-2 text-xs font-semibold text-[var(--ink)] transition-colors hover:bg-[var(--cobalt)] hover:text-white cursor-pointer"
                    >
                      <IconCompare className="h-3.5 w-3.5 shrink-0 text-[var(--cobalt-bright)]" />
                      <span className="truncate">{t.hero.compareSpecsBtn}</span>
                    </button>
                  </div>

                  {lastPosterMeta && (
                    <div
                      data-testid="poster-export-badge"
                      data-poster-width={lastPosterMeta.width}
                      data-poster-height={lastPosterMeta.height}
                      data-poster-bytes={lastPosterMeta.bytes}
                      className="mt-2 flex items-center justify-between rounded-lg border border-[var(--lime)]/40 bg-[var(--surface)] px-2.5 py-1.5 font-mono-tech text-[10px] text-[var(--lime)]"
                    >
                      <span className="truncate">{lastPosterMeta.filename}</span>
                      <span className="shrink-0">
                        {lastPosterMeta.width}×{lastPosterMeta.height} PNG
                      </span>
                    </div>
                  )}

                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      data-testid="btn-save-build"
                      onClick={onSaveBuild}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <IconBookmark className="h-3.5 w-3.5 text-[var(--lime)]" />
                      {t.configurator.saveBuild}
                    </button>
                    <button
                      type="button"
                      data-testid="btn-print-dossier"
                      onClick={onPrintDossier}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-3 py-2 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--surface-hover)] cursor-pointer"
                    >
                      <IconPrinter className="h-3.5 w-3.5 text-[var(--cobalt-bright)]" />
                      {t.configurator.printDossier}
                    </button>
                  </div>

                  <div className="mt-2 grid grid-cols-3 gap-1.5">
                    <button
                      type="button"
                      data-testid="btn-export-csv"
                      onClick={onExportCsv}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 font-mono-tech text-[10px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <IconDownload className="h-3 w-3" />
                      {t.configurator.exportCsv}
                    </button>
                    <button
                      type="button"
                      data-testid="btn-export-json"
                      onClick={onExportJson}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 font-mono-tech text-[10px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <IconDownload className="h-3 w-3" />
                      {t.configurator.exportJson}
                    </button>
                    <button
                      type="button"
                      data-testid="btn-export-md"
                      onClick={onExportMd}
                      className="inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2 py-1.5 font-mono-tech text-[10px] font-medium text-[var(--ink-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--ink)] cursor-pointer"
                    >
                      <IconDownload className="h-3 w-3" />
                      {t.configurator.exportMd}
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
}
