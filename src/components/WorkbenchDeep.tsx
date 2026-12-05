import { useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { TranslationDict } from '../data/i18n';
import { DEFAULT_BUILD_CONFIG } from '../data/veloxCatalog';
import {
  computeCorporateTaxShield,
  DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
} from '../engines/corporateTaxShieldEngine';
import {
  computeAutoLoan,
  computeBuildSpec,
  computeFiveYearTco,
} from '../engines/evPhysics';
import {
  computeFleetLeasingRoi,
  DEFAULT_FLEET_LEASING_INPUT,
  generateFleetQuoteCsv,
  generateSpecQuoteJson,
} from '../engines/fleetLeasingEngine';
import {
  generateBuildMarkdown,
  generateBuildSpecCsv,
} from '../engines/bookingEngine';
import { planVietnamEvRoute } from '../engines/routePlannerEngine';
import { DEFAULT_TRADE_IN_INPUT, evaluateTradeIn } from '../engines/tradeInEngine';
import type {
  AutoLoanInput,
  BookingRecord,
  BuildConfig,
  ComputedBuildSpec,
  CorporateTaxShieldInput,
  Currency,
  DriveMode,
  FleetLeasingInput,
  Language,
  ModelId,
  PhysicsEnvInput,
  RangePhysicsResult,
  RoutePlannerInput,
  SavedBuildRecord,
  TcoInput,
  TradeInInput,
} from '../types/velox';
import { triggerTextDownload } from '../utils/fileExport';
import { LiveShaderMaterialInspector } from '../utils/liveShaderMaterialInspector';
import { BuildCompareModal } from './BuildCompareModal';
import { FinanceTcoSection } from './FinanceTcoSection';
import { GhostTelemetryArena } from './GhostTelemetryArena';
import { LaunchControlLab } from './LaunchControlLab';
import { RangePhysicsLab } from './RangePhysicsLab';
import { RoutePlannerSection } from './RoutePlannerSection';
import { SavedBuildsDrawer } from './SavedBuildsDrawer';
import { ShowroomBookingSection } from './ShowroomBookingSection';
import { SpecArenaSection } from './SpecArenaSection';
import { SpecPrintSheet } from './SpecPrintSheet';
import { TrackTelemetryLab } from './TrackTelemetryLab';
import type { VeloxStageInspectorContext } from './VeloxStage3D';

export interface WorkbenchDeepActionCommand {
  seq: number;
  kind: 'csv' | 'md' | 'json' | 'print';
}

export interface WorkbenchDeepProps {
  config: BuildConfig;
  spec: ComputedBuildSpec;
  driveMode: DriveMode;
  env: PhysicsEnvInput;
  physics: RangePhysicsResult;
  lang: Language;
  currency: Currency;
  t: TranslationDict;
  savedBuilds: SavedBuildRecord[];
  bookings: BookingRecord[];
  drawerOpen: boolean;
  compareOpen: boolean;
  inspectorOpen: boolean;
  stageContext: VeloxStageInspectorContext | null;
  actionCommand: WorkbenchDeepActionCommand;
  onChangeDriveMode: (mode: DriveMode) => void;
  onSelectModelFromArena: (modelId: ModelId) => void;
  onUpdateEnv: (patch: Partial<PhysicsEnvInput>) => void;
  onBookingCreated: (booking: BookingRecord) => void;
  onDeleteBuild: (id: string) => void;
  onDeleteBooking: (reservationId: string) => void;
  onLoadBuild: (nextConfig: BuildConfig) => void;
  onCloseDrawer: () => void;
  onCloseCompare: () => void;
  onCloseInspector: () => void;
  onNotify: (message: string) => void;
}

export function WorkbenchDeep({
  config,
  spec,
  driveMode,
  env,
  physics,
  lang,
  currency,
  t,
  savedBuilds,
  bookings,
  drawerOpen,
  compareOpen,
  inspectorOpen,
  stageContext,
  actionCommand,
  onChangeDriveMode,
  onSelectModelFromArena,
  onUpdateEnv,
  onBookingCreated,
  onDeleteBuild,
  onDeleteBooking,
  onLoadBuild,
  onCloseDrawer,
  onCloseCompare,
  onCloseInspector,
  onNotify,
}: WorkbenchDeepProps) {
  const [routeInput, setRouteInput] = useState<RoutePlannerInput>({
    routeId: 'hcm-dalat',
    speedKmh: 100,
    hvacMode: 'standard',
    passengers: 3,
    departureSocPct: 90,
  });

  const [tradeInInput, setTradeInInput] = useState<TradeInInput>(DEFAULT_TRADE_IN_INPUT);

  const [tcoUserPrefs, setTcoUserPrefs] = useState({
    annualKm: 20_000,
    electricityVndPerKwh: 3_200,
    petrolVndPerLiter: 23_500,
    applyVnEvTaxExemption: true,
    registrationTaxRatePct: 10,
  });

  const [fleetUserPrefs, setFleetUserPrefs] = useState<{
    fleetSize: number;
    leaseTermMonths: FleetLeasingInput['leaseTermMonths'];
  }>({
    fleetSize: DEFAULT_FLEET_LEASING_INPUT.fleetSize,
    leaseTermMonths: DEFAULT_FLEET_LEASING_INPUT.leaseTermMonths,
  });

  const [taxShieldUserPrefs, setTaxShieldUserPrefs] = useState({
    corporateCitRatePct: DEFAULT_CORPORATE_TAX_SHIELD_INPUT.corporateCitRatePct,
    iceReferencePriceVnd: DEFAULT_CORPORATE_TAX_SHIELD_INPUT.iceReferencePriceVnd,
  });

  const [loanUserPrefs, setLoanUserPrefs] = useState({
    downPaymentPct: 20,
    termMonths: 60,
    annualInterestRatePct: 8.4,
  });

  const [specAConfig, setSpecAConfig] = useState<BuildConfig>(() => ({
    ...DEFAULT_BUILD_CONFIG,
  }));
  const [specBConfig, setSpecBConfig] = useState<BuildConfig>(() => ({
    modelId: 'gt9',
    paintId: 'magma',
    rimSize: 21,
    aeroPackageId: 'forged-carbon',
    wheelStyleId: 'track-mesh',
    caliperId: 'red',
    interiorId: 'nappa',
    autonomousFsd: false,
  }));

  const inspectorRef = useRef<LiveShaderMaterialInspector | null>(null);
  const lastHandledSeqRef = useRef(0);

  // Wave 13 LiveShaderMaterialInspector mounted inside deferred workbench-deep chunk
  useEffect(() => {
    if (!inspectorOpen || !stageContext) {
      inspectorRef.current?.dispose();
      inspectorRef.current = null;
      return;
    }

    const inspector = new LiveShaderMaterialInspector({
      scene: stageContext.scene,
      renderer: stageContext.renderer,
      sunLight: stageContext.keyLight,
      domUpdateStride: 4,
      createNormalsMaterial: () => new THREE.MeshNormalMaterial(),
    });
    inspector.mountHud(stageContext.container);
    inspectorRef.current = inspector;

    let rafId = 0;
    let active = true;
    const tick = () => {
      if (!active) return;
      if (inspector.apply()) {
        stageContext.invalidateShadows();
      }
      const snap = stageContext.getPerfSnapshot();
      if (snap.sampleCount >= 1) {
        inspector.recordFrame(snap.displayedMs, undefined, undefined, snap.displayedFps);
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      active = false;
      window.cancelAnimationFrame(rafId);
      inspector.reset();
      inspector.dispose();
      inspectorRef.current = null;
    };
  }, [inspectorOpen, stageContext]);

  useEffect(() => {
    if (!inspectorOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCloseInspector();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [inspectorOpen, onCloseInspector]);

  const routePlan = useMemo(() => planVietnamEvRoute(config, routeInput), [config, routeInput]);
  const tradeIn = useMemo(
    () => evaluateTradeIn(tradeInInput, spec.totalPriceVnd),
    [tradeInInput, spec.totalPriceVnd],
  );

  const tcoInput: TcoInput = useMemo(
    () => ({
      ...tcoUserPrefs,
      petrolLPer100Km: spec.model.comparablePetrolLPer100Km,
      comparablePetrolPriceVnd: spec.model.comparablePetrolPriceVnd,
      evEnergyKwhPer100Km: physics.consumptionKwhPer100Km,
    }),
    [tcoUserPrefs, spec.model, physics.consumptionKwhPer100Km],
  );

  const tco = useMemo(
    () => computeFiveYearTco(spec.totalPriceVnd, tcoInput),
    [spec.totalPriceVnd, tcoInput],
  );

  const loanInput: AutoLoanInput = useMemo(
    () => ({
      ...loanUserPrefs,
      vehiclePriceVnd: spec.totalPriceVnd,
      tradeInCreditVnd: tradeIn.appliedTradeInCreditVnd,
    }),
    [loanUserPrefs, spec.totalPriceVnd, tradeIn.appliedTradeInCreditVnd],
  );

  const loan = useMemo(() => computeAutoLoan(loanInput), [loanInput]);

  const fleetInput: FleetLeasingInput = useMemo(
    () => ({
      fleetSize: fleetUserPrefs.fleetSize,
      leaseTermMonths: fleetUserPrefs.leaseTermMonths,
      annualKmPerVehicle: tcoUserPrefs.annualKm,
      electricityVndPerKwh: tcoUserPrefs.electricityVndPerKwh,
      petrolVndPerLiter: tcoUserPrefs.petrolVndPerLiter,
      applyVnEvTaxExemption: tcoUserPrefs.applyVnEvTaxExemption,
      registrationTaxRatePct: tcoUserPrefs.registrationTaxRatePct,
    }),
    [fleetUserPrefs, tcoUserPrefs],
  );

  const fleet = useMemo(
    () => computeFleetLeasingRoi(spec, physics.consumptionKwhPer100Km, fleetInput),
    [spec, physics.consumptionKwhPer100Km, fleetInput],
  );

  const taxShieldInput: CorporateTaxShieldInput = useMemo(
    () => ({
      fleetSize: fleetUserPrefs.fleetSize,
      iceReferencePriceVnd: taxShieldUserPrefs.iceReferencePriceVnd,
      annualKm: tcoUserPrefs.annualKm,
      electricityVndPerKwh: tcoUserPrefs.electricityVndPerKwh,
      petrolVndPerLiter: tcoUserPrefs.petrolVndPerLiter,
      evEnergyKwhPer100Km: physics.consumptionKwhPer100Km,
      applyVnEvTaxExemption: tcoUserPrefs.applyVnEvTaxExemption,
      registrationTaxRatePct: tcoUserPrefs.registrationTaxRatePct,
      corporateCitRatePct: taxShieldUserPrefs.corporateCitRatePct,
    }),
    [fleetUserPrefs.fleetSize, taxShieldUserPrefs, tcoUserPrefs, physics.consumptionKwhPer100Km],
  );

  const taxShield = useMemo(
    () => computeCorporateTaxShield(spec, taxShieldInput),
    [spec, taxShieldInput],
  );

  const handleExportQuoteJson = () => {
    const json = generateSpecQuoteJson(spec, physics, tco, fleet);
    triggerTextDownload(json, `${spec.buildCode}-velox-quote.json`, 'application/json;charset=utf-8');
    onNotify(`Exported ${spec.buildCode}-velox-quote.json`);
  };

  const handleExportFleetCsv = () => {
    const csv = generateFleetQuoteCsv(spec, physics, fleet);
    triggerTextDownload(csv, `${spec.buildCode}-velox-fleet-${fleet.fleetSize}x.csv`, 'text/csv;charset=utf-8');
    onNotify(`Exported ${spec.buildCode}-velox-fleet-${fleet.fleetSize}x.csv`);
  };

  useEffect(() => {
    if (actionCommand.seq <= 0 || actionCommand.seq === lastHandledSeqRef.current) return;
    lastHandledSeqRef.current = actionCommand.seq;
    if (actionCommand.kind === 'csv') {
      const csv = generateBuildSpecCsv(spec, physics, tco);
      triggerTextDownload(csv, `${spec.buildCode}-velox-specs.csv`, 'text/csv;charset=utf-8');
      onNotify(`Exported ${spec.buildCode}-velox-specs.csv`);
    } else if (actionCommand.kind === 'md') {
      const md = generateBuildMarkdown(spec, physics, tco);
      triggerTextDownload(md, `${spec.buildCode}-velox-dossier.md`, 'text/markdown;charset=utf-8');
      onNotify(`Exported ${spec.buildCode}-velox-dossier.md`);
    } else if (actionCommand.kind === 'json') {
      const json = generateSpecQuoteJson(spec, physics, tco, fleet);
      triggerTextDownload(json, `${spec.buildCode}-velox-quote.json`, 'application/json;charset=utf-8');
      onNotify(`Exported ${spec.buildCode}-velox-quote.json`);
    } else if (actionCommand.kind === 'print') {
      window.print();
    }
  }, [actionCommand, fleet, onNotify, physics, spec, tco]);

  return (
    <>
      <div className="no-print cv-auto">
        <GhostTelemetryArena spec={spec} lang={lang} t={t} />

        <TrackTelemetryLab
          spec={spec}
          driveMode={driveMode}
          onChangeDriveMode={onChangeDriveMode}
          lang={lang}
          t={t}
        />

        <LaunchControlLab
          spec={spec}
          driveMode={driveMode}
          onChangeDriveMode={onChangeDriveMode}
          t={t}
        />

        <SpecArenaSection
          activeModelId={config.modelId}
          lang={lang}
          currency={currency}
          t={t}
          onSelectModel={onSelectModelFromArena}
        />

        <RangePhysicsLab
          config={config}
          spec={spec}
          env={env}
          physics={physics}
          lang={lang}
          t={t}
          onUpdateEnv={onUpdateEnv}
        />

        <RoutePlannerSection
          spec={spec}
          input={routeInput}
          plan={routePlan}
          lang={lang}
          currency={currency}
          t={t}
          onUpdateInput={(patch) => setRouteInput((prev) => ({ ...prev, ...patch }))}
        />

        <FinanceTcoSection
          spec={spec}
          tcoInput={tcoInput}
          tco={tco}
          tradeInInput={tradeInInput}
          tradeIn={tradeIn}
          loanInput={loanInput}
          loan={loan}
          fleetInput={fleetInput}
          fleet={fleet}
          taxShieldInput={taxShieldInput}
          taxShield={taxShield}
          lang={lang}
          currency={currency}
          t={t}
          onUpdateTcoInput={(patch) =>
            setTcoUserPrefs((prev) => ({
              annualKm: patch.annualKm ?? prev.annualKm,
              electricityVndPerKwh: patch.electricityVndPerKwh ?? prev.electricityVndPerKwh,
              petrolVndPerLiter: patch.petrolVndPerLiter ?? prev.petrolVndPerLiter,
              applyVnEvTaxExemption: patch.applyVnEvTaxExemption ?? prev.applyVnEvTaxExemption,
              registrationTaxRatePct: patch.registrationTaxRatePct ?? prev.registrationTaxRatePct,
            }))
          }
          onUpdateTradeInInput={(patch) => setTradeInInput((prev) => ({ ...prev, ...patch }))}
          onUpdateLoanInput={(patch) =>
            setLoanUserPrefs((prev) => ({
              downPaymentPct: patch.downPaymentPct ?? prev.downPaymentPct,
              termMonths: patch.termMonths ?? prev.termMonths,
              annualInterestRatePct: patch.annualInterestRatePct ?? prev.annualInterestRatePct,
            }))
          }
          onUpdateFleetInput={(patch) =>
            setFleetUserPrefs((prev) => ({
              fleetSize: patch.fleetSize ?? prev.fleetSize,
              leaseTermMonths: patch.leaseTermMonths ?? prev.leaseTermMonths,
            }))
          }
          onUpdateTaxShieldInput={(patch) =>
            setTaxShieldUserPrefs((prev) => ({
              corporateCitRatePct: patch.corporateCitRatePct ?? prev.corporateCitRatePct,
              iceReferencePriceVnd: patch.iceReferencePriceVnd ?? prev.iceReferencePriceVnd,
            }))
          }
          onExportQuoteJson={handleExportQuoteJson}
          onExportFleetCsv={handleExportFleetCsv}
        />

        <ShowroomBookingSection
          spec={spec}
          bookings={bookings}
          lang={lang}
          currency={currency}
          t={t}
          onBookingCreated={onBookingCreated}
          onPrintProForma={() => window.print()}
          onNotify={onNotify}
        />
      </div>

      {drawerOpen && (
        <SavedBuildsDrawer
          open={drawerOpen}
          builds={savedBuilds}
          bookings={bookings}
          lang={lang}
          currency={currency}
          t={t}
          onClose={onCloseDrawer}
          onLoadBuild={(nextConfig) => {
            onLoadBuild(nextConfig);
            onNotify(`${t.configurator.loadBuild}: ${computeBuildSpec(nextConfig).buildCode}`);
          }}
          onDeleteBuild={onDeleteBuild}
          onDeleteBooking={onDeleteBooking}
        />
      )}

      {compareOpen && (
        <BuildCompareModal
          open={compareOpen}
          liveConfig={config}
          specAConfig={specAConfig}
          specBConfig={specBConfig}
          lang={lang}
          currency={currency}
          t={t}
          onClose={onCloseCompare}
          onChangeSpecA={(nextCfg) => setSpecAConfig(nextCfg)}
          onChangeSpecB={(nextCfg) => setSpecBConfig(nextCfg)}
          onSwapSpecs={() => {
            setSpecAConfig(specBConfig);
            setSpecBConfig(specAConfig);
          }}
          onLoadInStudio={(nextConfig) => {
            onLoadBuild(nextConfig);
            onNotify(`${t.configurator.loadBuild}: ${computeBuildSpec(nextConfig).buildCode}`);
          }}
        />
      )}

      <SpecPrintSheet
        spec={spec}
        physics={physics}
        routePlan={routePlan}
        tradeIn={tradeIn}
        tco={tco}
        loan={loan}
        latestBooking={bookings[0]}
        lang={lang}
        currency={currency}
      />
    </>
  );
}

export default WorkbenchDeep;
