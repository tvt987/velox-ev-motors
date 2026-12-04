import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { ConfiguratorStudio } from './components/ConfiguratorStudio';
import {
  IconBookmark,
  IconClose,
  IconMenu,
  IconMoon,
  IconSun,
  IconVeloxMark,
} from './components/Icons';

const GhostTelemetryArena = lazy(() =>
  import('./components/GhostTelemetryArena').then((m) => ({ default: m.GhostTelemetryArena })),
);
const TrackTelemetryLab = lazy(() =>
  import('./components/TrackTelemetryLab').then((m) => ({ default: m.TrackTelemetryLab })),
);
const LaunchControlLab = lazy(() =>
  import('./components/LaunchControlLab').then((m) => ({ default: m.LaunchControlLab })),
);
const SpecArenaSection = lazy(() =>
  import('./components/SpecArenaSection').then((m) => ({ default: m.SpecArenaSection })),
);
const RangePhysicsLab = lazy(() =>
  import('./components/RangePhysicsLab').then((m) => ({ default: m.RangePhysicsLab })),
);
const RoutePlannerSection = lazy(() =>
  import('./components/RoutePlannerSection').then((m) => ({ default: m.RoutePlannerSection })),
);
const FinanceTcoSection = lazy(() =>
  import('./components/FinanceTcoSection').then((m) => ({ default: m.FinanceTcoSection })),
);
const ShowroomBookingSection = lazy(() =>
  import('./components/ShowroomBookingSection').then((m) => ({
    default: m.ShowroomBookingSection,
  })),
);
const SavedBuildsDrawer = lazy(() =>
  import('./components/SavedBuildsDrawer').then((m) => ({ default: m.SavedBuildsDrawer })),
);
const BuildCompareModal = lazy(() =>
  import('./components/BuildCompareModal').then((m) => ({ default: m.BuildCompareModal })),
);
const SpecPrintSheet = lazy(() =>
  import('./components/SpecPrintSheet').then((m) => ({ default: m.SpecPrintSheet })),
);
import { TRANSLATIONS } from './data/i18n';
import { DEFAULT_BUILD_CONFIG } from './data/veloxCatalog';
import {
  generateBuildMarkdown,
  generateBuildSpecCsv,
} from './engines/bookingEngine';
import {
  buildShareableBuildUrl,
  decodeBuildFromHash,
  encodeBuildToHash,
} from './engines/buildShareUrl';
import {
  computeCorporateTaxShield,
  DEFAULT_CORPORATE_TAX_SHIELD_INPUT,
} from './engines/corporateTaxShieldEngine';
import {
  computeAutoLoan,
  computeBuildSpec,
  computeFiveYearTco,
  simulateRealWorldRange,
} from './engines/evPhysics';
import {
  computeFleetLeasingRoi,
  DEFAULT_FLEET_LEASING_INPUT,
  generateFleetQuoteCsv,
  generateSpecQuoteJson,
} from './engines/fleetLeasingEngine';
import { planVietnamEvRoute } from './engines/routePlannerEngine';
import { DEFAULT_TRADE_IN_INPUT, evaluateTradeIn } from './engines/tradeInEngine';
import type {
  AutoLoanInput,
  BookingRecord,
  BuildConfig,
  CorporateTaxShieldInput,
  Currency,
  DriveMode,
  FleetLeasingInput,
  Language,
  ModelId,
  PhysicsEnvInput,
  RoutePlannerInput,
  SavedBuildRecord,
  TcoInput,
  ThemeMode,
  TradeInInput,
} from './types/velox';
import { triggerTextDownload } from './utils/fileExport';
import { resolveStudioShortcutAction } from './utils/studioMotion';

const STORAGE_KEYS = {
  lang: 'velox:lang',
  currency: 'velox:currency',
  theme: 'velox:theme',
  savedBuilds: 'velox:savedBuilds',
  bookings: 'velox:bookings',
} as const;

function readStorageJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.lang);
      return saved === 'vi' ? 'vi' : 'en';
    } catch {
      return 'en';
    }
  });

  const [currency, setCurrency] = useState<Currency>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.currency);
      return saved === 'USD' ? 'USD' : 'VND';
    } catch {
      return 'VND';
    }
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = window.localStorage.getItem(STORAGE_KEYS.theme);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [config, setConfig] = useState<BuildConfig>(() => {
    try {
      return decodeBuildFromHash(window.location.hash) ?? DEFAULT_BUILD_CONFIG;
    } catch {
      return DEFAULT_BUILD_CONFIG;
    }
  });
  const [driveMode, setDriveMode] = useState<DriveMode>('track');

  const [env, setEnv] = useState<PhysicsEnvInput>({
    speedKmh: 100,
    ambientTempC: 28,
    hvacMode: 'standard',
  });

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

  const [savedBuilds, setSavedBuilds] = useState<SavedBuildRecord[]>(() =>
    readStorageJson<SavedBuildRecord[]>(STORAGE_KEYS.savedBuilds, []),
  );

  const [bookings, setBookings] = useState<BookingRecord[]>(() =>
    readStorageJson<BookingRecord[]>(STORAGE_KEYS.bookings, []),
  );

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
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
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [driveModeActive, setDriveModeActive] = useState(false);
  const [stageViewCommand, setStageViewCommand] = useState<{ seq: number; index: number }>({
    seq: 0,
    index: 0,
  });
  const [toggleOrbitSeq, setToggleOrbitSeq] = useState(0);
  const [resetCameraSeq, setResetCameraSeq] = useState(0);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage quota / privacy restrictions
    }
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = lang;
    try {
      window.localStorage.setItem(STORAGE_KEYS.lang, lang);
    } catch {
      // Ignore
    }
  }, [lang]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.currency, currency);
    } catch {
      // Ignore
    }
  }, [currency]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.savedBuilds, JSON.stringify(savedBuilds));
    } catch {
      // Ignore
    }
  }, [savedBuilds]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.bookings, JSON.stringify(bookings));
    } catch {
      // Ignore
    }
  }, [bookings]);

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = decodeBuildFromHash(window.location.hash);
      if (parsed) {
        setConfig(parsed);
      }
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // VIP Pro Studio Keyboard Shortcuts (1-4 views, Space play/pause orbit, R reset camera, L EN/VI, ? legend)
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const action = resolveStudioShortcutAction(event, {
        viewCount: 4,
        allowSpace: !driveModeActive,
        shortcutsOpen,
      });
      if (!action) return;

      if (action.type === 'toggle-play') {
        event.preventDefault();
        setToggleOrbitSeq((prev) => prev + 1);
      } else if (action.type === 'select-view') {
        setStageViewCommand((prev) => ({ seq: prev.seq + 1, index: action.index }));
      } else if (action.type === 'reset-view') {
        setResetCameraSeq((prev) => prev + 1);
      } else if (action.type === 'toggle-lang') {
        setLang((prev) => (prev === 'en' ? 'vi' : 'en'));
      } else if (action.type === 'toggle-shortcuts') {
        event.preventDefault();
        setShortcutsOpen((prev) => !prev);
      } else if (action.type === 'close-shortcuts') {
        setShortcutsOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [driveModeActive, shortcutsOpen]);

  // Deterministic live engineering, route, trade-in & finance calculations
  const spec = useMemo(() => computeBuildSpec(config), [config]);
  const physics = useMemo(() => simulateRealWorldRange(config, env), [config, env]);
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

  const handleUpdateTaxShieldInput = useCallback((patch: Partial<CorporateTaxShieldInput>) => {
    setTaxShieldUserPrefs((prev) => ({
      corporateCitRatePct: patch.corporateCitRatePct ?? prev.corporateCitRatePct,
      iceReferencePriceVnd: patch.iceReferencePriceVnd ?? prev.iceReferencePriceVnd,
    }));
  }, []);

  const handleUpdateFleetInput = useCallback((patch: Partial<FleetLeasingInput>) => {
    setFleetUserPrefs((prev) => ({
      fleetSize: patch.fleetSize ?? prev.fleetSize,
      leaseTermMonths: patch.leaseTermMonths ?? prev.leaseTermMonths,
    }));
  }, []);

  const handleUpdateConfig = useCallback((patch: Partial<BuildConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateEnv = useCallback((patch: Partial<PhysicsEnvInput>) => {
    setEnv((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateRouteInput = useCallback((patch: Partial<RoutePlannerInput>) => {
    setRouteInput((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateTradeInInput = useCallback((patch: Partial<TradeInInput>) => {
    setTradeInInput((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateTcoInput = useCallback((patch: Partial<TcoInput>) => {
    setTcoUserPrefs((prev) => ({
      annualKm: patch.annualKm ?? prev.annualKm,
      electricityVndPerKwh: patch.electricityVndPerKwh ?? prev.electricityVndPerKwh,
      petrolVndPerLiter: patch.petrolVndPerLiter ?? prev.petrolVndPerLiter,
      applyVnEvTaxExemption: patch.applyVnEvTaxExemption ?? prev.applyVnEvTaxExemption,
      registrationTaxRatePct: patch.registrationTaxRatePct ?? prev.registrationTaxRatePct,
    }));
  }, []);

  const handleUpdateLoanInput = useCallback((patch: Partial<AutoLoanInput>) => {
    setLoanUserPrefs((prev) => ({
      downPaymentPct: patch.downPaymentPct ?? prev.downPaymentPct,
      termMonths: patch.termMonths ?? prev.termMonths,
      annualInterestRatePct: patch.annualInterestRatePct ?? prev.annualInterestRatePct,
    }));
  }, []);

  const handleCopyShareLink = useCallback(() => {
    try {
      const hash = encodeBuildToHash(config);
      if (window.history?.replaceState) {
        window.history.replaceState(null, '', hash);
      } else {
        window.location.hash = hash;
      }
      const shareUrl = buildShareableBuildUrl(config, window.location.href);
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(shareUrl).catch(() => {
          // Ignore clipboard permission restrictions in headless/non-secure contexts
        });
      }
      notify(`${t.hero.shareLinkCopiedToast} (${spec.buildCode})`);
    } catch {
      notify(`${t.hero.shareLinkCopiedToast} (${spec.buildCode})`);
    }
  }, [config, notify, spec.buildCode, t.hero.shareLinkCopiedToast]);

  const handleSaveBuild = useCallback(() => {
    const entry: SavedBuildRecord = {
      id: `${spec.buildCode}-${Date.now()}`,
      buildCode: spec.buildCode,
      savedAtIso: new Date().toISOString(),
      config: { ...config },
      totalPriceVnd: spec.totalPriceVnd,
      wltpRangeKm: spec.wltpRangeKm,
      zeroToHundredSec: spec.zeroToHundredSec,
    };
    setSavedBuilds((prev) => [
      entry,
      ...prev.filter((item) => item.buildCode !== spec.buildCode),
    ]);
    notify(`${t.configurator.buildSavedToast} (${spec.buildCode})`);
  }, [config, notify, spec, t.configurator.buildSavedToast]);

  const handleDeleteBuild = useCallback((id: string) => {
    setSavedBuilds((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const handleDeleteBooking = useCallback((reservationId: string) => {
    setBookings((prev) => prev.filter((b) => b.reservationId !== reservationId));
  }, []);

  const handleSelectModelFromArena = useCallback((modelId: ModelId) => {
    setConfig((prev) => ({ ...prev, modelId }));
    document.getElementById('studio')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const handleExportCsv = useCallback(() => {
    const csv = generateBuildSpecCsv(spec, physics, tco);
    triggerTextDownload(csv, `${spec.buildCode}-velox-specs.csv`, 'text/csv;charset=utf-8');
    notify(`Exported ${spec.buildCode}-velox-specs.csv`);
  }, [notify, physics, spec, tco]);

  const handleExportMd = useCallback(() => {
    const md = generateBuildMarkdown(spec, physics, tco);
    triggerTextDownload(md, `${spec.buildCode}-velox-dossier.md`, 'text/markdown;charset=utf-8');
    notify(`Exported ${spec.buildCode}-velox-dossier.md`);
  }, [notify, physics, spec, tco]);

  const handleExportQuoteJson = useCallback(() => {
    const json = generateSpecQuoteJson(spec, physics, tco, fleet);
    triggerTextDownload(
      json,
      `${spec.buildCode}-velox-quote.json`,
      'application/json;charset=utf-8',
    );
    notify(`Exported ${spec.buildCode}-velox-quote.json`);
  }, [fleet, notify, physics, spec, tco]);

  const handleExportFleetCsv = useCallback(() => {
    const csv = generateFleetQuoteCsv(spec, physics, fleet);
    triggerTextDownload(
      csv,
      `${spec.buildCode}-velox-fleet-${fleet.fleetSize}x.csv`,
      'text/csv;charset=utf-8',
    );
    notify(`Exported ${spec.buildCode}-velox-fleet-${fleet.fleetSize}x.csv`);
  }, [fleet, notify, physics, spec]);

  const handlePrintDossier = useCallback(() => {
    window.print();
  }, []);

  const scrollToShowroom = useCallback(() => {
    setMobileMenuOpen(false);
    document.getElementById('showroom')?.scrollIntoView({ behavior: 'smooth' });
  }, []);

  const vaultTotalCount = savedBuilds.length + bookings.length;

  const navItems = [
    { href: '#studio', label: t.nav.studio },
    { href: '#ghost-arena', label: t.nav.ghostArena },
    { href: '#circuit-telemetry', label: t.nav.circuit },
    { href: '#launch-control', label: t.nav.launch },
    { href: '#arena', label: t.nav.arena },
    { href: '#physics', label: t.nav.physics },
    { href: '#routes', label: t.nav.routes },
    { href: '#finance', label: t.nav.finance },
    { href: '#showroom', label: t.nav.showroom },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* Sticky Precision Header */}
      <header className="no-print sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2.5 px-4 sm:px-6 lg:px-8">
          {/* Brand Wordmark */}
          <a
            href="#studio"
            className="flex shrink-0 items-center gap-2 text-[var(--ink)] no-underline"
          >
            <IconVeloxMark className="h-7 w-7 text-[var(--ink)]" />
            <div className="flex items-baseline gap-1.5">
              <span className="font-display text-base font-bold tracking-[0.2em]">
                VELOX
              </span>
              <span className="hidden rounded border border-[var(--border-strong)] px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[var(--lime)] sm:inline-block">
                800V
              </span>
            </div>
          </a>

          {/* Primary Navigation (Desktop) */}
          <nav
            className="hidden items-center gap-4 lg:flex xl:gap-5"
            aria-label="Primary sections"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="whitespace-nowrap text-[11px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase transition-colors hover:text-[var(--ink)]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Persistent Vault Button */}
            <button
              type="button"
              data-testid="btn-open-saved"
              onClick={() => setDrawerOpen(true)}
              className="hidden items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--ink)] transition-colors hover:border-[var(--border-strong)] sm:inline-flex cursor-pointer"
            >
              <IconBookmark className="h-3.5 w-3.5 text-[var(--lime)]" />
              <span className="hidden xl:inline">{t.nav.vault}</span>
              <span
                data-testid="saved-count-badge"
                className="rounded bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono-tech text-[10px] font-bold text-[var(--ink)]"
              >
                {vaultTotalCount}
              </span>
            </button>

            {/* VI / EN Language Toggle */}
            <div
              className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5 font-mono-tech text-[11px]"
              role="group"
              aria-label="Language switch"
            >
              <button
                type="button"
                data-testid="lang-en"
                aria-pressed={lang === 'en'}
                onClick={() => setLang('en')}
                className={`rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer ${
                  lang === 'en'
                    ? 'bg-[var(--cobalt)] text-white'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                EN
              </button>
              <button
                type="button"
                data-testid="lang-vi"
                aria-pressed={lang === 'vi'}
                onClick={() => setLang('vi')}
                className={`rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer ${
                  lang === 'vi'
                    ? 'bg-[var(--cobalt)] text-white'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                VI
              </button>
            </div>

            {/* VND / USD Currency Toggle */}
            <div
              className="hidden items-center rounded-lg border border-[var(--border)] bg-[var(--surface)] p-0.5 font-mono-tech text-[11px] sm:flex"
              role="group"
              aria-label="Currency switch"
            >
              <button
                type="button"
                data-testid="currency-vnd"
                aria-pressed={currency === 'VND'}
                onClick={() => setCurrency('VND')}
                className={`rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer ${
                  currency === 'VND'
                    ? 'bg-[var(--surface-hover)] text-[var(--lime)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                VNĐ
              </button>
              <button
                type="button"
                data-testid="currency-usd"
                aria-pressed={currency === 'USD'}
                onClick={() => setCurrency('USD')}
                className={`rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer ${
                  currency === 'USD'
                    ? 'bg-[var(--surface-hover)] text-[var(--lime)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                USD
              </button>
            </div>

            {/* Keyboard Shortcuts Legend Pill Toggle */}
            <button
              type="button"
              data-testid="btn-shortcuts-toggle"
              aria-expanded={shortcutsOpen}
              aria-label={lang === 'vi' ? 'Phím tắt studio (?)' : 'Studio keyboard shortcuts (?)'}
              title={lang === 'vi' ? 'Phím tắt (?)' : 'Shortcuts (?)'}
              onClick={() => setShortcutsOpen((prev) => !prev)}
              className={`hidden h-8 w-8 items-center justify-center rounded-lg border font-mono-tech text-xs font-bold transition-colors sm:inline-flex cursor-pointer ${
                shortcutsOpen
                  ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
              }`}
            >
              ?
            </button>

            {/* Dark / Light Theme Switch */}
            <button
              type="button"
              data-testid="theme-toggle"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label={theme === 'dark' ? 'Switch to light theme' : 'Switch to dark theme'}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:border-[var(--border-strong)] cursor-pointer"
            >
              {theme === 'dark' ? (
                <IconSun className="h-4 w-4 text-[var(--lime)]" />
              ) : (
                <IconMoon className="h-4 w-4 text-[var(--cobalt)]" />
              )}
            </button>

            {/* Primary Header CTA (Desktop) */}
            <button
              type="button"
              onClick={scrollToShowroom}
              className="hidden whitespace-nowrap rounded-lg bg-[var(--cobalt)] px-3 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--cobalt-bright)] lg:inline-flex cursor-pointer"
            >
              {t.nav.bookDrive}
            </button>

            {/* Mobile Hamburger Button */}
            <button
              type="button"
              data-testid="mobile-menu-toggle"
              aria-label="Toggle navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] lg:hidden cursor-pointer"
            >
              {mobileMenuOpen ? (
                <IconClose className="h-4 w-4" />
              ) : (
                <IconMenu className="h-4 w-4" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Dropdown */}
        {mobileMenuOpen && (
          <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-4 lg:hidden">
            <nav className="flex flex-col gap-1.5" aria-label="Mobile sections">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-semibold text-[var(--ink)] hover:bg-[var(--surface-hover)]"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-3">
              <div className="flex items-center rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 font-mono-tech text-xs">
                <button
                  type="button"
                  onClick={() => setCurrency('VND')}
                  className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                    currency === 'VND'
                      ? 'bg-[var(--surface)] text-[var(--lime)]'
                      : 'text-[var(--muted)]'
                  }`}
                >
                  VNĐ
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                    currency === 'USD'
                      ? 'bg-[var(--surface)] text-[var(--lime)]'
                      : 'text-[var(--muted)]'
                  }`}
                >
                  USD
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  setDrawerOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1.5 text-xs font-semibold text-[var(--ink)] cursor-pointer"
              >
                <IconBookmark className="h-3.5 w-3.5 text-[var(--lime)]" />
                {t.nav.vault} ({vaultTotalCount})
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Content */}
      <main className="no-print">
        <ConfiguratorStudio
          config={config}
          spec={spec}
          driveMode={driveMode}
          lang={lang}
          currency={currency}
          theme={theme}
          t={t}
          onUpdateConfig={handleUpdateConfig}
          onChangeDriveMode={setDriveMode}
          onSaveBuild={handleSaveBuild}
          onCopyShareLink={handleCopyShareLink}
          onOpenCompare={() => setCompareOpen(true)}
          onNotify={notify}
          onPrintDossier={handlePrintDossier}
          onExportCsv={handleExportCsv}
          onExportMd={handleExportMd}
          onExportJson={handleExportQuoteJson}
          onBookBuild={scrollToShowroom}
          stageViewCommand={stageViewCommand}
          toggleOrbitSeq={toggleOrbitSeq}
          resetCameraSeq={resetCameraSeq}
          onDriveModeActiveChange={setDriveModeActive}
        />

        <div className="cv-auto">
        <Suspense
          fallback={
            <section className="border-b border-[var(--border)] bg-[var(--bg-subtle)] py-16 text-center font-mono-tech text-xs text-[var(--muted)]">
              LOADING GHOST TELEMETRY &amp; CIRCUIT ENGINE...
            </section>
          }
        >
          <GhostTelemetryArena spec={spec} lang={lang} t={t} />

          <TrackTelemetryLab
            spec={spec}
            driveMode={driveMode}
            onChangeDriveMode={setDriveMode}
            lang={lang}
            t={t}
          />

          <LaunchControlLab
            spec={spec}
            driveMode={driveMode}
            onChangeDriveMode={setDriveMode}
            t={t}
          />

          <SpecArenaSection
            activeModelId={config.modelId}
            lang={lang}
            currency={currency}
            t={t}
            onSelectModel={handleSelectModelFromArena}
          />

          <RangePhysicsLab
            config={config}
            spec={spec}
            env={env}
            physics={physics}
            lang={lang}
            t={t}
            onUpdateEnv={handleUpdateEnv}
          />
        </Suspense>

        <Suspense fallback={null}>
          <RoutePlannerSection
            spec={spec}
            input={routeInput}
            plan={routePlan}
            lang={lang}
            currency={currency}
            t={t}
            onUpdateInput={handleUpdateRouteInput}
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
            onUpdateTcoInput={handleUpdateTcoInput}
            onUpdateTradeInInput={handleUpdateTradeInInput}
            onUpdateLoanInput={handleUpdateLoanInput}
            onUpdateFleetInput={handleUpdateFleetInput}
            onUpdateTaxShieldInput={handleUpdateTaxShieldInput}
            onExportQuoteJson={handleExportQuoteJson}
            onExportFleetCsv={handleExportFleetCsv}
          />

          <ShowroomBookingSection
            spec={spec}
            bookings={bookings}
            lang={lang}
            currency={currency}
            t={t}
            onBookingCreated={(booking) =>
              setBookings((prev) => [booking, ...prev])
            }
            onPrintProForma={handlePrintDossier}
            onNotify={notify}
          />
        </Suspense>
        </div>
      </main>

      {/* Footer */}
      <footer className="no-print border-t border-[var(--border)] bg-[var(--bg)] py-10">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 sm:px-6 lg:flex-row lg:items-center lg:justify-between lg:px-8">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <IconVeloxMark className="h-5 w-5 text-[var(--ink)]" />
              <span className="font-display text-sm font-bold tracking-[0.18em] text-[var(--ink)]">
                VELOX EV MOTORS
              </span>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">{t.footer.tagline}</p>
            <p className="max-w-2xl text-[11px] text-[var(--muted)]">
              {t.footer.specsDisclaimer}
            </p>
          </div>
          <div className="font-mono-tech text-xs text-[var(--muted)]">
            {t.footer.credit}
          </div>
        </div>
      </footer>

      {/* Persistent Vault Drawer (Lazy-loaded on open) */}
      {drawerOpen && (
        <Suspense fallback={null}>
          <SavedBuildsDrawer
            open={drawerOpen}
            builds={savedBuilds}
            bookings={bookings}
            lang={lang}
            currency={currency}
            t={t}
            onClose={() => setDrawerOpen(false)}
            onLoadBuild={(nextConfig) => {
              setConfig(nextConfig);
              notify(`${t.configurator.loadBuild}: ${computeBuildSpec(nextConfig).buildCode}`);
            }}
            onDeleteBuild={handleDeleteBuild}
            onDeleteBooking={handleDeleteBooking}
          />
        </Suspense>
      )}

      {/* Interactive Dual-Spec Side-by-Side Build Comparator (Lazy-loaded on open) */}
      {compareOpen && (
        <Suspense fallback={null}>
          <BuildCompareModal
            open={compareOpen}
            liveConfig={config}
            specAConfig={specAConfig}
            specBConfig={specBConfig}
            lang={lang}
            currency={currency}
            t={t}
            onClose={() => setCompareOpen(false)}
            onChangeSpecA={(nextCfg) => setSpecAConfig(nextCfg)}
            onChangeSpecB={(nextCfg) => setSpecBConfig(nextCfg)}
            onSwapSpecs={() => {
              setSpecAConfig(specBConfig);
              setSpecBConfig(specAConfig);
            }}
            onLoadInStudio={(nextConfig) => {
              setConfig(nextConfig);
              notify(`${t.configurator.loadBuild}: ${computeBuildSpec(nextConfig).buildCode}`);
            }}
          />
        </Suspense>
      )}

      {/* VIP Pro Studio Keyboard Shortcut Legend Pill */}
      {shortcutsOpen && (
        <div
          role="dialog"
          aria-label={lang === 'vi' ? 'Phím tắt Studio' : 'Studio Keyboard Shortcuts'}
          data-testid="studio-shortcut-legend"
          className="no-print fixed right-4 bottom-16 z-50 w-[min(320px,calc(100vw-2rem))] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)]/95 p-3.5 shadow-2xl backdrop-blur-md"
        >
          <div className="mb-2 flex items-center justify-between border-b border-[var(--border)] pb-1.5">
            <span className="font-mono-tech text-[10px] font-bold tracking-[0.16em] text-[var(--lime)] uppercase">
              {lang === 'vi' ? 'PHÍM TẮT STUDIO' : 'STUDIO SHORTCUTS'}
            </span>
            <button
              type="button"
              onClick={() => setShortcutsOpen(false)}
              className="rounded px-1.5 py-0.5 font-mono-tech text-[10px] text-[var(--muted)] hover:text-[var(--ink)] cursor-pointer"
            >
              ESC
            </button>
          </div>
          <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 font-mono-tech text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--muted)]">{lang === 'vi' ? 'Góc nhìn' : 'Views'}</dt>
              <dd className="rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink)]">
                1-4
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--muted)]">{lang === 'vi' ? 'Xoay 3D' : 'Orbit'}</dt>
              <dd className="rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink)]">
                Space
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--muted)]">{lang === 'vi' ? 'Đặt lại cam' : 'Reset Cam'}</dt>
              <dd className="rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink)]">
                R
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[var(--muted)]">{lang === 'vi' ? 'Ngôn ngữ' : 'Language'}</dt>
              <dd className="rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink)]">
                L
              </dd>
            </div>
            <div className="col-span-2 flex items-center justify-between gap-2 border-t border-[var(--border)] pt-1.5">
              <dt className="text-[var(--muted)]">{lang === 'vi' ? 'Ẩn/Hiện bảng phím tắt' : 'Toggle shortcuts'}</dt>
              <dd className="rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-semibold text-[var(--ink)]">
                ?
              </dd>
            </div>
          </dl>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed right-4 bottom-4 z-50 rounded-lg border border-[var(--lime)]/70 bg-[var(--surface)] px-4 py-2.5 font-mono-tech text-xs font-semibold text-[var(--ink)] shadow-xl"
        >
          {toast}
        </div>
      )}

      {/* Printable A4 Showroom Pro-Forma Dossier (Lazy-loaded) */}
      <Suspense fallback={null}>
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
      </Suspense>
    </div>
  );
}
