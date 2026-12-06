import { lazy, startTransition, Suspense, useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { ConfiguratorStudio } from './components/ConfiguratorStudio';
import type { VeloxStageInspectorContext } from './components/VeloxStage3D';
import type { WorkbenchDeepActionCommand, WorkbenchLabTab } from './components/WorkbenchDeep';
import {
  IconBookmark,
  IconCheck,
  IconClose,
  IconLinkShare,
  IconMenu,
  IconMoon,
  IconSun,
  IconVeloxMark,
} from './components/Icons';
import { TRANSLATIONS } from './data/i18n';
import { DEFAULT_BUILD_CONFIG } from './data/veloxCatalog';
import {
  buildShareableBuildUrl,
  decodeBuildFromHash,
  encodeBuildToHash,
} from './engines/buildShareUrl';
import {
  computeBuildSpec,
  formatCurrency,
  simulateRealWorldRange,
} from './engines/evPhysics';
import type {
  BookingRecord,
  BuildConfig,
  Currency,
  DriveMode,
  Language,
  ModelId,
  PhysicsEnvInput,
  SavedBuildRecord,
  ThemeMode,
} from './types/velox';
import { resolveStudioShortcutAction } from './utils/studioMotion';

const WorkbenchDeep = lazy(() => import('./components/WorkbenchDeep'));
const ProjectDocsDrawer = lazy(() => import('./components/ProjectDocsDrawer'));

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

const IS_TEST_ENV = Boolean(
  (import.meta as unknown as { env?: { VITEST?: boolean; MODE?: string } }).env?.VITEST ||
    (import.meta as unknown as { env?: { MODE?: string } }).env?.MODE === 'test',
);

export function App() {
  const [lang, setLang] = useState<Language>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.lang) === 'vi' ? 'vi' : 'en';
    } catch {
      return 'en';
    }
  });

  const [currency, setCurrency] = useState<Currency>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.currency) === 'USD' ? 'USD' : 'VND';
    } catch {
      return 'VND';
    }
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEYS.theme) === 'light' ? 'light' : 'dark';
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

  const [savedBuilds, setSavedBuilds] = useState<SavedBuildRecord[]>(() =>
    readStorageJson<SavedBuildRecord[]>(STORAGE_KEYS.savedBuilds, []),
  );

  const [bookings, setBookings] = useState<BookingRecord[]>(() =>
    readStorageJson<BookingRecord[]>(STORAGE_KEYS.bookings, []),
  );

  const [workbenchActivated, setWorkbenchActivated] = useState<boolean>(IS_TEST_ENV);
  const [workbenchSectionsMounted, setWorkbenchSectionsMounted] = useState<boolean>(IS_TEST_ENV);
  const [activeLabTab, setActiveLabTab] = useState<WorkbenchLabTab>('telemetry');
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [compareOpen, setCompareOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [docsRequested, setDocsRequested] = useState(false);
  const [stageContext, setStageContext] = useState<VeloxStageInspectorContext | null>(null);
  const [actionCommand, setActionCommand] = useState<WorkbenchDeepActionCommand>({
    seq: 0,
    kind: 'csv',
  });

  const [shareCopied, setShareCopied] = useState(false);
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

  const workbenchSentinelRef = useRef<HTMLDivElement | null>(null);
  const t = TRANSLATIONS[lang];

  const activateWorkbench = useCallback(() => {
    startTransition(() => {
      setWorkbenchActivated(true);
      setWorkbenchSectionsMounted(true);
    });
  }, []);

  const activateWorkbenchOverlayOnly = useCallback(() => {
    startTransition(() => setWorkbenchActivated(true));
  }, []);

  const selectWorkbenchNavHref = useCallback((href: string) => {
    if (href === '#studio') return;
    const hrefMap: Record<string, WorkbenchLabTab> = {
      '#ghost-arena': 'telemetry',
      '#launch-control': 'launch',
      '#arena': 'arena',
      '#physics': 'physics',
      '#routes': 'routes',
      '#finance': 'finance',
      '#showroom': 'showroom',
    };
    const nextTab = hrefMap[href] ?? 'telemetry';
    startTransition(() => {
      setWorkbenchActivated(true);
      setWorkbenchSectionsMounted(true);
      setActiveLabTab(nextTab);
    });
    window.requestAnimationFrame(() => {
      document.getElementById('workbench-suite')?.scrollIntoView({ behavior: 'auto' });
    });
  }, []);

  // Wave 19A Anti-Lag: strictly defer WorkbenchDeep until user scrolls or activates a lab/drawer
  useEffect(() => {
    if (workbenchSectionsMounted || IS_TEST_ENV) return;
    let settleTimer = 0;
    const mountSmooth = () => {
      startTransition(() => {
        setWorkbenchActivated(true);
        setWorkbenchSectionsMounted(true);
      });
    };

    const onScroll = () => {
      if (window.scrollY > 24) {
        if (settleTimer) window.clearTimeout(settleTimer);
        settleTimer = window.setTimeout(mountSmooth, 240);
      }
    };
    window.addEventListener('scroll', onScroll, { passive: true });

    return () => {
      if (settleTimer) window.clearTimeout(settleTimer);
      window.removeEventListener('scroll', onScroll);
    };
  }, [workbenchSectionsMounted]);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      window.localStorage.setItem(STORAGE_KEYS.theme, theme);
    } catch {
      // Ignore storage restrictions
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
      if (parsed) setConfig(parsed);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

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

  const deferredEnv = useDeferredValue(env);
  const spec = useMemo(() => computeBuildSpec(config), [config]);
  const physics = useMemo(() => simulateRealWorldRange(config, deferredEnv), [config, deferredEnv]);

  const handleUpdateConfig = useCallback((patch: Partial<BuildConfig>) => {
    startTransition(() => {
      setConfig((prev) => ({ ...prev, ...patch }));
    });
  }, []);

  const handleUpdateEnv = useCallback((patch: Partial<PhysicsEnvInput>) => {
    setEnv((prev) => ({ ...prev, ...patch }));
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
        void navigator.clipboard.writeText(shareUrl).catch(() => {});
      }
      setShareCopied(true);
      window.setTimeout(() => setShareCopied(false), 2200);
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

  const triggerWorkbenchAction = useCallback(
    (kind: WorkbenchDeepActionCommand['kind']) => {
      startTransition(() => {
        setWorkbenchActivated(true);
        setActionCommand((prev) => ({ seq: prev.seq + 1, kind }));
      });
    },
    [],
  );

  const handleSelectModelFromArena = useCallback((modelId: ModelId) => {
    setConfig((prev) => ({ ...prev, modelId }));
    document.getElementById('studio')?.scrollIntoView({ behavior: 'auto' });
  }, []);

  const scrollToShowroom = useCallback(() => {
    setMobileMenuOpen(false);
    startTransition(() => {
      setWorkbenchActivated(true);
      setWorkbenchSectionsMounted(true);
      setActiveLabTab('showroom');
    });
    window.requestAnimationFrame(() => {
      document.getElementById('workbench-suite')?.scrollIntoView({ behavior: 'auto' });
    });
  }, []);

  const vaultTotalCount = savedBuilds.length + bookings.length;

  const navItems = [
    { href: '#studio', label: t.nav.studio },
    { href: '#ghost-arena', label: t.nav.ghostArena },
    { href: '#launch-control', label: t.nav.launch },
    { href: '#arena', label: t.nav.arena },
    { href: '#physics', label: t.nav.physics },
    { href: '#routes', label: t.nav.routes },
    { href: '#finance', label: t.nav.finance },
    { href: '#showroom', label: t.nav.showroom },
  ];

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--ink)]">
      {/* Single <= 50px (48px h-12) Showroom Masthead — Zero */}
      <header className="no-print sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--bg)]">
        <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between gap-2 px-3 sm:px-4">
          {/* Brand Wordmark + Live Build Code & Total Price */}
          <div className="flex min-w-0 items-center gap-2.5">
            <a
              href="#studio"
              className="flex shrink-0 items-center gap-1.5 text-[var(--ink)] no-underline"
            >
              <IconVeloxMark className="h-6 w-6 text-[var(--ink)]" />
              <span className="font-display text-sm font-bold tracking-[0.18em]">VELOX</span>
              <span className="hidden rounded border border-[var(--border-strong)] px-1 py-0.5 font-mono-tech text-[9px] font-semibold text-[var(--lime)] sm:inline-block">
                800V
              </span>
            </a>

            <div className="hidden items-center gap-2 border-l border-[var(--border)] pl-2.5 md:flex">
              <span
                data-testid="hero-build-code"
                className="font-mono-tech text-[11px] font-bold text-[var(--ink-secondary)]"
              >
                {spec.buildCode}
              </span>
              <span
                data-testid="hero-total-price"
                className="font-mono-tech text-xs font-bold text-[var(--lime)]"
              >
                {formatCurrency(spec.totalPriceVnd, currency)}
              </span>
            </div>
          </div>

          {/* Primary Navigation (Desktop) */}
          <nav
            className="hidden items-center gap-3.5 xl:flex"
            aria-label="Primary sections"
          >
            {navItems.map((item) => (
              <a
                key={item.href}
                href={item.href}
                onClick={(e) => {
                  if (item.href !== '#studio') {
                    e.preventDefault();
                    selectWorkbenchNavHref(item.href);
                  }
                }}
                className="whitespace-nowrap text-[10px] font-semibold tracking-wider text-[var(--ink-secondary)] uppercase transition-colors hover:text-[var(--ink)]"
              >
                {item.label}
              </a>
            ))}
          </nav>

          {/* Right Controls */}
          <div className="flex shrink-0 items-center gap-1.5">
            {docsRequested ? (
              <Suspense
                fallback={
                  <button
                    type="button"
                    data-testid="project-docs-launcher"
                    aria-haspopup="dialog"
                    aria-expanded="true"
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--lime)]/65 bg-[var(--lime-soft)] px-2 py-1 font-mono-tech text-[10px] font-bold text-[var(--lime)] cursor-pointer"
                  >
                    <span className="whitespace-nowrap">{lang === 'vi' ? 'Tài Liệu' : 'Docs'}</span>
                  </button>
                }
              >
                <ProjectDocsDrawer lang={lang} defaultOpen />
              </Suspense>
            ) : (
              <button
                type="button"
                data-testid="project-docs-launcher"
                aria-haspopup="dialog"
                aria-expanded={false}
                onMouseEnter={() => {
                  void import('./components/ProjectDocsDrawer').catch(() => {});
                }}
                onFocus={() => {
                  void import('./components/ProjectDocsDrawer').catch(() => {});
                }}
                onClick={() => {
                  window.dispatchEvent(
                    new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: true } }),
                  );
                  setDocsRequested(true);
                }}
                title={
                  lang === 'vi'
                    ? 'Mở Tài Liệu & Kiến Trúc Dự Án (4 tài liệu)'
                    : 'Open Project Docs & Engineering Dossier (4 docs)'
                }
                className="inline-flex items-center gap-1 rounded-md border border-[var(--lime)]/65 bg-[var(--lime-soft)] px-2 py-1 font-mono-tech text-[10px] font-bold text-[var(--lime)] transition-colors hover:border-[var(--lime)] hover:bg-[var(--lime)] hover:text-[#090b0f] cursor-pointer"
              >
                <svg
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                  className="h-3 w-3 shrink-0"
                >
                  <path d="M4 3.5h5.2c1.2 0 2 .6 2.3 1.5.3-.9 1.1-1.5 2.3-1.5H16v12.5h-2.4c-1.1 0-1.9.4-2.1 1-.2-.6-1-1-2.1-1H4V3.5Z" />
                  <path d="M11.5 5v12" />
                </svg>
                <span className="whitespace-nowrap">{lang === 'vi' ? 'Tài Liệu' : 'Docs'}</span>
              </button>
            )}

            <button
              type="button"
              data-testid="btn-copy-share-link"
              aria-label="Copy build share URL"
              onClick={handleCopyShareLink}
              className={`hidden items-center gap-1 rounded-md border px-2 py-1 font-mono-tech text-[10px] font-semibold transition-colors sm:inline-flex cursor-pointer ${
                shareCopied
                  ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] hover:border-[var(--cobalt-bright)]'
              }`}
            >
              {shareCopied ? (
                <IconCheck className="h-3 w-3 text-[var(--lime)]" />
              ) : (
                <IconLinkShare className="h-3 w-3 text-[var(--cobalt-bright)]" />
              )}
              <span>{lang === 'vi' ? 'Chia sẻ' : 'Share'}</span>
            </button>

            <button
              type="button"
              data-testid="btn-open-saved"
              onClick={() => {
                activateWorkbenchOverlayOnly();
                setDrawerOpen(true);
              }}
              className="hidden items-center gap-1 rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 text-[11px] font-medium text-[var(--ink)] transition-colors hover:border-[var(--border-strong)] sm:inline-flex cursor-pointer"
            >
              <IconBookmark className="h-3 w-3 text-[var(--lime)]" />
              <span className="hidden lg:inline">{t.nav.vault}</span>
              <span
                data-testid="saved-count-badge"
                className="rounded bg-[var(--bg-subtle)] px-1 py-0.2 font-mono-tech text-[10px] font-bold text-[var(--ink)]"
              >
                {vaultTotalCount}
              </span>
            </button>

            {/* EN / VI Language Switch */}
            <div
              className="flex items-center rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5 font-mono-tech text-[10px]"
              role="group"
              aria-label="Language switch"
            >
              <button
                type="button"
                data-testid="lang-en"
                aria-pressed={lang === 'en'}
                onClick={() => setLang('en')}
                className={`rounded px-1.5 py-0.5 font-semibold transition-colors cursor-pointer ${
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
                className={`rounded px-1.5 py-0.5 font-semibold transition-colors cursor-pointer ${
                  lang === 'vi'
                    ? 'bg-[var(--cobalt)] text-white'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                VI
              </button>
            </div>

            {/* VND / USD Currency Switch */}
            <div
              className="hidden items-center rounded-md border border-[var(--border)] bg-[var(--surface)] p-0.5 font-mono-tech text-[10px] sm:flex"
              role="group"
              aria-label="Currency switch"
            >
              <button
                type="button"
                data-testid="currency-vnd"
                aria-pressed={currency === 'VND'}
                onClick={() => setCurrency('VND')}
                className={`rounded px-1.5 py-0.5 font-semibold transition-colors cursor-pointer ${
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
                className={`rounded px-1.5 py-0.5 font-semibold transition-colors cursor-pointer ${
                  currency === 'USD'
                    ? 'bg-[var(--surface-hover)] text-[var(--lime)]'
                    : 'text-[var(--muted)] hover:text-[var(--ink)]'
                }`}
              >
                USD
              </button>
            </div>

            <button
              type="button"
              data-testid="btn-shortcuts-toggle"
              aria-expanded={shortcutsOpen}
              aria-label="Keyboard shortcuts"
              title="Shortcuts"
              onClick={() => setShortcutsOpen((prev) => !prev)}
              className={`hidden h-7 w-7 items-center justify-center rounded-md border font-mono-tech text-[11px] font-bold transition-colors sm:inline-flex cursor-pointer ${
                shortcutsOpen
                  ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                  : 'border-[var(--border)] bg-[var(--surface)] text-[var(--muted)] hover:text-[var(--ink)]'
              }`}
            >
              ?
            </button>

            <button
              type="button"
              data-testid="theme-toggle"
              onClick={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
              aria-label="UI Contrast"
              title="UI Contrast"
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] transition-colors hover:border-[var(--border-strong)] cursor-pointer"
            >
              {theme === 'dark' ? (
                <IconSun className="h-3.5 w-3.5 text-[var(--lime)]" />
              ) : (
                <IconMoon className="h-3.5 w-3.5 text-[var(--cobalt)]" />
              )}
            </button>

            <button
              type="button"
              onClick={scrollToShowroom}
              className="hidden whitespace-nowrap rounded-md bg-[var(--cobalt)] px-2.5 py-1 text-[11px] font-semibold text-white transition-colors hover:bg-[var(--cobalt-bright)] lg:inline-flex cursor-pointer"
            >
              {t.nav.bookDrive}
            </button>

            <button
              type="button"
              data-testid="mobile-menu-toggle"
              aria-label="Navigation menu"
              aria-expanded={mobileMenuOpen}
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border)] bg-[var(--surface)] text-[var(--ink)] xl:hidden cursor-pointer"
            >
              {mobileMenuOpen ? <IconClose className="h-3.5 w-3.5" /> : <IconMenu className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 xl:hidden">
            <nav className="flex flex-col gap-1" aria-label="Mobile sections">
              {navItems.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={(e) => {
                    setMobileMenuOpen(false);
                    if (item.href !== '#studio') {
                      e.preventDefault();
                      selectWorkbenchNavHref(item.href);
                    }
                  }}
                  className="rounded-lg px-3 py-1.5 text-xs font-semibold text-[var(--ink)] hover:bg-[var(--surface-hover)]"
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border)] pt-2.5">
              <div className="flex items-center rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] p-0.5 font-mono-tech text-xs">
                <button
                  type="button"
                  onClick={() => setCurrency('VND')}
                  className={`rounded px-2 py-0.5 font-semibold cursor-pointer ${
                    currency === 'VND' ? 'bg-[var(--surface)] text-[var(--lime)]' : 'text-[var(--muted)]'
                  }`}
                >
                  VNĐ
                </button>
                <button
                  type="button"
                  onClick={() => setCurrency('USD')}
                  className={`rounded px-2 py-0.5 font-semibold cursor-pointer ${
                    currency === 'USD' ? 'bg-[var(--surface)] text-[var(--lime)]' : 'text-[var(--muted)]'
                  }`}
                >
                  USD
                </button>
              </div>

              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  activateWorkbenchOverlayOnly();
                  setDrawerOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-md border border-[var(--border)] bg-[var(--bg-subtle)] px-2.5 py-1 text-xs font-semibold text-[var(--ink)] cursor-pointer"
              >
                <IconBookmark className="h-3.5 w-3.5 text-[var(--lime)]" />
                <span>
                  {t.nav.vault} ({vaultTotalCount})
                </span>
              </button>
            </div>
          </div>
        )}
      </header>

      <main>
        <div className="no-print">
          <ConfiguratorStudio
            config={config}
            spec={spec}
            driveMode={driveMode}
            lang={lang}
            currency={currency}
            theme={theme}
            t={t}
            inspectorOpen={inspectorOpen}
            onToggleInspector={() => {
              activateWorkbenchOverlayOnly();
              setInspectorOpen((prev) => !prev);
            }}
            onStageContextReady={setStageContext}
            onUpdateConfig={handleUpdateConfig}
            onChangeDriveMode={setDriveMode}
            onSaveBuild={handleSaveBuild}
            onOpenCompare={() => {
              activateWorkbenchOverlayOnly();
              setCompareOpen(true);
            }}
            onNotify={notify}
            onPrintDossier={() => triggerWorkbenchAction('print')}
            onExportCsv={() => triggerWorkbenchAction('csv')}
            onExportMd={() => triggerWorkbenchAction('md')}
            onExportJson={() => triggerWorkbenchAction('json')}
            onBookBuild={scrollToShowroom}
            stageViewCommand={stageViewCommand}
            toggleOrbitSeq={toggleOrbitSeq}
            resetCameraSeq={resetCameraSeq}
            onDriveModeActiveChange={setDriveModeActive}
          />
        </div>

        {/* Consolidated Deferred Below-the-Fold Workbench (1 chunk, strictly deferred after T=0) */}
        <div ref={workbenchSentinelRef}>
          {workbenchActivated ? (
            <Suspense
              fallback={
                <section className="no-print min-h-[1200px] border-b border-[var(--border)] bg-[var(--bg-subtle)] py-16 text-center font-mono-tech text-xs text-[var(--muted)]">
                  LOADING 800V TELEMETRY, PHYSICS &amp; DEALERSHIP WORKBENCH...
                </section>
              }
            >
              <WorkbenchDeep
                config={config}
                spec={spec}
                driveMode={driveMode}
                env={env}
                physics={physics}
                lang={lang}
                currency={currency}
                t={t}
                savedBuilds={savedBuilds}
                bookings={bookings}
                drawerOpen={drawerOpen}
                compareOpen={compareOpen}
                inspectorOpen={inspectorOpen}
                sectionsMounted={workbenchSectionsMounted}
                activeLabTab={activeLabTab}
                stageContext={stageContext}
                actionCommand={actionCommand}
                onSelectLabTab={setActiveLabTab}
                onActivateSections={activateWorkbench}
                onChangeDriveMode={setDriveMode}
                onSelectModelFromArena={handleSelectModelFromArena}
                onUpdateEnv={handleUpdateEnv}
                onBookingCreated={(booking) => setBookings((prev) => [booking, ...prev])}
                onDeleteBuild={(id) => setSavedBuilds((prev) => prev.filter((b) => b.id !== id))}
                onDeleteBooking={(resId) =>
                  setBookings((prev) => prev.filter((b) => b.reservationId !== resId))
                }
                onLoadBuild={(nextConfig) => setConfig(nextConfig)}
                onCloseDrawer={() => setDrawerOpen(false)}
                onCloseCompare={() => setCompareOpen(false)}
                onCloseInspector={() => setInspectorOpen(false)}
                onNotify={notify}
              />
            </Suspense>
          ) : (
            <section className="no-print flex min-h-[1200px] flex-col items-center justify-center gap-3 border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-16 text-center">
              <div className="font-mono-tech text-xs tracking-[0.16em] text-[var(--muted)] uppercase">
                {lang === 'vi'
                  ? 'PHÒNG THÍ NGHIỆM KHÍ ĐỘNG HỌC, LỘ TRÌNH SẠC & TÀI CHÍNH TCO'
                  : '800V TELEMETRY ARENA, ROUTE PLANNER & TCO WORKBENCH'}
              </div>
              <button
                type="button"
                onClick={activateWorkbench}
                className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-4 py-2 font-mono-tech text-xs font-semibold text-[var(--ink)] hover:border-[var(--cobalt-bright)] cursor-pointer"
              >
                {lang === 'vi' ? 'Mở Trọn Bộ Công Cụ Phân Tích' : 'Load Engineering Workbench'}
              </button>
            </section>
          )}
        </div>
      </main>

      <footer className="no-print border-t border-[var(--border)] bg-[var(--bg)] py-8">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <IconVeloxMark className="h-5 w-5 text-[var(--ink)]" />
              <span className="font-display text-sm font-bold tracking-[0.18em] text-[var(--ink)]">
                VELOX EV MOTORS
              </span>
            </div>
            <p className="text-xs text-[var(--ink-secondary)]">{t.footer.tagline}</p>
            <p className="max-w-2xl text-[11px] text-[var(--muted)]">{t.footer.specsDisclaimer}</p>
          </div>
          <div className="font-mono-tech text-xs text-[var(--muted)]">{t.footer.credit}</div>
        </div>
      </footer>

      {shortcutsOpen && (
        <div
          role="dialog"
          aria-label={lang === 'vi' ? 'Phím tắt Studio' : 'Studio Keyboard Shortcuts'}
          data-testid="studio-shortcut-legend"
          className="no-print fixed right-4 bottom-16 z-50 w-[min(320px,calc(100vw-2rem))] rounded-xl border border-[var(--border-strong)] bg-[var(--surface)] p-3.5 shadow-2xl"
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
          </dl>
        </div>
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="no-print fixed right-4 bottom-4 z-50 rounded-lg border border-[var(--lime)]/70 bg-[var(--surface)] px-4 py-2.5 font-mono-tech text-xs font-semibold text-[var(--ink)] shadow-xl"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
