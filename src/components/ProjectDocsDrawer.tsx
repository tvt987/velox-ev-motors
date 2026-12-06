import {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import overviewDoc from '../../docs/01-project-overview.md?raw';
import userGuideDoc from '../../docs/02-user-guide.md?raw';
import techArchDoc from '../../docs/03-tech-architecture.md?raw';
import skillsDoc from '../../docs/04-engineering-skills.md?raw';
import type { Language } from '../types/velox';

export interface ProjectDocEntry {
  id: string;
  index: number;
  filename: string;
  tabLabelVi: string;
  tabLabelEn: string;
  subtitleVi: string;
  subtitleEn: string;
  markdown: string;
}

export const PROJECT_DOCS: readonly ProjectDocEntry[] = [
  {
    id: 'overview',
    index: 0,
    filename: 'docs/01-project-overview.md',
    tabLabelVi: '01 Tổng Quan',
    tabLabelEn: '01 Overview',
    subtitleVi: 'Bài toán thực tế, danh mục 800V, Living World & ROI',
    subtitleEn: 'Domain problem, 800V lineup, Living World actors & ROI',
    markdown: overviewDoc,
  },
  {
    id: 'user-guide',
    index: 1,
    filename: 'docs/02-user-guide.md',
    tabLabelVi: '02 Hướng Dẫn',
    tabLabelEn: '02 User Guide',
    subtitleVi: 'Sân khấu 3D, Pit-Stop 2.1s, Hầm Gió, Lái 3D & TCO',
    subtitleEn: '3D stage, 2.1s Pit-Stop, Aero Tunnel, Drive Sim & TCO',
    markdown: userGuideDoc,
  },
  {
    id: 'tech-architecture',
    index: 2,
    filename: 'docs/03-tech-architecture.md',
    tabLabelVi: '03 Công Nghệ',
    tabLabelEn: '03 Tech Stack',
    subtitleVi: 'React 19, Three.js, 6 GLSL Shaders, .NET 10 & Strict CSP',
    subtitleEn: 'React 19, Three.js, 6 GLSL shaders, .NET 10 & Strict CSP',
    markdown: techArchDoc,
  },
  {
    id: 'engineering-skills',
    index: 3,
    filename: 'docs/04-engineering-skills.md',
    tabLabelVi: '04 Kỹ Năng',
    tabLabelEn: '04 Skills',
    subtitleVi: 'Ma trận năng lực Solution Architect & Senior/Master',
    subtitleEn: 'Solution Architect & Senior/Master engineering skills matrix',
    markdown: skillsDoc,
  },
] as const;

type MarkdownBlock =
  | { type: 'heading'; level: number; text: string; slug: string }
  | { type: 'paragraph'; text: string }
  | { type: 'blockquote'; lines: string[] }
  | { type: 'code'; lang: string; code: string }
  | { type: 'list'; ordered: boolean; items: string[] }
  | { type: 'table'; headers: string[]; rows: string[][] }
  | { type: 'hr' };

export interface ParsedDocHeading {
  level: number;
  text: string;
  slug: string;
}

function slugifyHeading(text: string, idx: number): string {
  const clean = text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return `doc-sec-${idx}-${clean || 'section'}`;
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed.includes('|') || !trimmed.includes('-')) return false;
  const cells = splitTableRow(trimmed);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

export function parseMarkdownBlocks(rawMarkdown: string): {
  blocks: MarkdownBlock[];
  headings: ParsedDocHeading[];
} {
  const normalized = rawMarkdown.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const blocks: MarkdownBlock[] = [];
  const headings: ParsedDocHeading[] = [];
  let i = 0;
  let headingCounter = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (trimmed === '') {
      i += 1;
      continue;
    }

    // Fenced code block
    if (trimmed.startsWith('```')) {
      const lang = trimmed.slice(3).trim();
      const codeLines: string[] = [];
      i += 1;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i += 1;
      }
      if (i < lines.length) i += 1;
      blocks.push({ type: 'code', lang, code: codeLines.join('\n') });
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push({ type: 'hr' });
      i += 1;
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].trim();
      const slug = slugifyHeading(text, headingCounter);
      headingCounter += 1;
      blocks.push({ type: 'heading', level, text, slug });
      if (level === 2 || level === 3) {
        headings.push({
          level,
          text: text.replace(/[`*]/g, ''),
          slug,
        });
      }
      i += 1;
      continue;
    }

    // Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i].trim().replace(/^>\s?/, ''));
        i += 1;
      }
      blocks.push({ type: 'blockquote', lines: quoteLines });
      continue;
    }

    // Markdown table
    if (
      trimmed.includes('|') &&
      i + 1 < lines.length &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length) {
        const rowLine = lines[i].trim();
        if (!rowLine || !rowLine.includes('|')) break;
        rows.push(splitTableRow(rowLine));
        i += 1;
      }
      blocks.push({ type: 'table', headers, rows });
      continue;
    }

    // Unordered list
    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        if (/^[-*]\s+/.test(curTrim)) {
          items.push(curTrim.replace(/^[-*]\s+/, ''));
          i += 1;
        } else if (/^\s{2,}\d+\.\s+/.test(cur)) {
          // Nested numbered sub-item inside bullet
          items.push(curTrim);
          i += 1;
        } else if (/^\s{2,}[-*]\s+/.test(cur)) {
          items.push(curTrim.replace(/^[-*]\s+/, ''));
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'list', ordered: false, items });
      continue;
    }

    // Ordered list
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i];
        const curTrim = cur.trim();
        if (/^\d+\.\s+/.test(curTrim)) {
          items.push(curTrim.replace(/^\d+\.\s+/, ''));
          i += 1;
        } else if (/^\s{2,}[-*]\s+/.test(cur)) {
          items.push(curTrim.replace(/^[-*]\s+/, ''));
          i += 1;
        } else {
          break;
        }
      }
      blocks.push({ type: 'list', ordered: true, items });
      continue;
    }

    // Paragraph (join contiguous plain lines)
    const paraLines: string[] = [trimmed];
    i += 1;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (
        next === '' ||
        next.startsWith('#') ||
        next.startsWith('```') ||
        next.startsWith('>') ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(next) ||
        /^[-*]\s+/.test(next) ||
        /^\d+\.\s+/.test(next) ||
        (next.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(next);
      i += 1;
    }
    blocks.push({ type: 'paragraph', text: paraLines.join(' ') });
  }

  return { blocks, headings };
}

function isSafeHref(href: string): boolean {
  const lower = href.trim().toLowerCase();
  return (
    lower.startsWith('https://') ||
    lower.startsWith('http://') ||
    lower.startsWith('#') ||
    lower.startsWith('./') ||
    lower.startsWith('/')
  );
}

function renderInlineMarkdown(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRegex =
    /`([^`]+)`|\*\*([^*]+)\*\*|\*([^*]+)\*|\[([^\]]+)\]\(([^)]+)\)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null = tokenRegex.exec(text);
  let partIdx = 0;

  while (match !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const key = `${keyPrefix}-${partIdx}`;
    partIdx += 1;

    if (match[1] !== undefined) {
      nodes.push(
        <code
          key={key}
          className="rounded border border-[var(--border)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono-tech text-[11px] font-semibold text-[var(--cobalt-bright)]"
        >
          {match[1]}
        </code>,
      );
    } else if (match[2] !== undefined) {
      nodes.push(
        <strong key={key} className="font-semibold text-[var(--ink)]">
          {renderInlineMarkdown(match[2], `${key}-b`)}
        </strong>,
      );
    } else if (match[3] !== undefined) {
      nodes.push(
        <em key={key} className="italic text-[var(--ink-secondary)]">
          {match[3]}
        </em>,
      );
    } else if (match[4] !== undefined && match[5] !== undefined) {
      const label = match[4];
      const href = match[5].trim();
      if (isSafeHref(href)) {
        const isExternal = href.startsWith('http://') || href.startsWith('https://');
        nodes.push(
          <a
            key={key}
            href={href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="font-medium text-[var(--cobalt-bright)] underline decoration-[var(--cobalt-bright)]/50 underline-offset-2 hover:text-[var(--lime)]"
          >
            {label}
          </a>,
        );
      } else {
        nodes.push(label);
      }
    }

    lastIndex = tokenRegex.lastIndex;
    match = tokenRegex.exec(text);
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function IconBookDossier({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M4 3.5h5.2c1.2 0 2 .6 2.3 1.5.3-.9 1.1-1.5 2.3-1.5H16v12.5h-2.4c-1.1 0-1.9.4-2.1 1-.2-.6-1-1-2.1-1H4V3.5Z" />
      <path d="M11.5 5v12" />
    </svg>
  );
}

function IconCopyDoc({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect x="7" y="7" width="9" height="10" rx="1.5" />
      <path d="M5 13H4.5A1.5 1.5 0 0 1 3 11.5v-7A1.5 1.5 0 0 1 4.5 3h7A1.5 1.5 0 0 1 13 4.5V5" />
    </svg>
  );
}

function IconCloseX({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      aria-hidden="true"
      className={className}
    >
      <path d="M5 5l10 10M15 5L5 15" />
    </svg>
  );
}

export interface ProjectDocsDrawerProps {
  lang?: Language;
  defaultOpen?: boolean;
}

export const ProjectDocsDrawer = memo(function ProjectDocsDrawer({
  lang = 'en',
  defaultOpen = false,
}: ProjectDocsDrawerProps) {
  const [isOpen, setIsOpen] = useState(Boolean(defaultOpen));
  const [activeTab, setActiveTab] = useState(0);
  const [copied, setCopied] = useState(false);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  const currentDoc = PROJECT_DOCS[activeTab] ?? PROJECT_DOCS[0];

  const parsed = useMemo(
    () => parseMarkdownBlocks(currentDoc.markdown),
    [currentDoc.markdown],
  );

  // Pause background WebGL2 loop while reading documentation (0% GPU usage)
  useEffect(() => {
    window.dispatchEvent(
      new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: isOpen } }),
    );
    return () => {
      if (isOpen) {
        window.dispatchEvent(
          new CustomEvent('tvt:pause-bg-webgl', { detail: { paused: false } }),
        );
      }
    };
  }, [isOpen]);

  // Lock background page scroll & handle Escape key cleanly when modal is open
  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [isOpen]);

  // Reset scroll top when switching docs tab
  useEffect(() => {
    if (isOpen && scrollContainerRef.current) {
      scrollContainerRef.current.scrollTop = 0;
    }
    setCopied(false);
  }, [activeTab, isOpen]);

  const handleCopyMarkdown = useCallback(() => {
    try {
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(currentDoc.markdown).catch(() => {});
      }
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    }
  }, [currentDoc.markdown]);

  const handleJumpToSection = useCallback((slug: string) => {
    const container = scrollContainerRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-doc-slug="${slug}"]`);
    if (target) {
      const top = Math.max(0, target.offsetTop - 16);
      container.scrollTo({ top, behavior: 'smooth' });
    }
  }, []);

  const modalNode =
    isOpen && typeof document !== 'undefined'
      ? createPortal(
          <div
            className="no-print fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-2 sm:p-4 lg:p-6"
            onClick={() => setIsOpen(false)}
            role="presentation"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={
                lang === 'vi'
                  ? 'Hồ Sơ Kỹ Thuật & Tài Liệu Dự Án Velox EV Motors'
                  : 'Velox EV Motors Engineering Dossier & Project Docs'
              }
              data-testid="project-docs-drawer"
              onClick={(e) => e.stopPropagation()}
              className="flex h-[min(88vh,820px)] w-[min(1180px,100%)] flex-col overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg)] text-[var(--ink)] shadow-[0_24px_80px_rgba(0,0,0,0.65)]"
            >
              {/* Top Dossier Header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border)] bg-[var(--surface)] px-4 py-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[var(--lime)]/50 bg-[var(--lime-soft)] text-[var(--lime)]">
                    <IconBookDossier className="h-4 w-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-display text-sm font-bold tracking-wide text-[var(--ink)]">
                        {lang === 'vi'
                          ? 'HỒ SƠ KỸ THUẬT VELOX EV MOTORS'
                          : 'VELOX EV MOTORS ENGINEERING DOSSIER'}
                      </span>
                      <span className="rounded border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono-tech text-[10px] font-semibold text-[var(--lime)]">
                        {currentDoc.filename}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-[var(--ink-secondary)]">
                      {lang === 'vi' ? currentDoc.subtitleVi : currentDoc.subtitleEn}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    data-testid="project-docs-copy"
                    onClick={handleCopyMarkdown}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold transition-colors cursor-pointer ${
                      copied
                        ? 'border-[var(--lime)] bg-[var(--lime-soft)] text-[var(--lime)]'
                        : 'border-[var(--border-strong)] bg-[var(--surface-elevated)] text-[var(--ink)] hover:border-[var(--cobalt-bright)]'
                    }`}
                  >
                    <IconCopyDoc className="h-3.5 w-3.5" />
                    <span>
                      {copied
                        ? lang === 'vi'
                          ? 'Đã Sao Chép'
                          : 'Copied'
                        : lang === 'vi'
                          ? 'Copy Markdown'
                          : 'Copy Markdown'}
                    </span>
                  </button>

                  <button
                    type="button"
                    data-testid="project-docs-close"
                    onClick={() => setIsOpen(false)}
                    aria-label={lang === 'vi' ? 'Đóng tài liệu' : 'Close documentation'}
                    className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-2.5 py-1.5 font-mono-tech text-[11px] font-semibold text-[var(--ink-secondary)] transition-colors hover:border-[var(--danger)] hover:text-[var(--ink)] cursor-pointer"
                  >
                    <IconCloseX className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">ESC</span>
                  </button>
                </div>
              </div>

              {/* 4-File Document Tabs */}
              <div
                className="flex flex-wrap items-center gap-1.5 border-b border-[var(--border)] bg-[var(--bg-subtle)] px-4 py-2"
                role="tablist"
                aria-label="Project documentation chapters"
              >
                {PROJECT_DOCS.map((doc) => {
                  const isActive = doc.index === activeTab;
                  return (
                    <button
                      key={doc.id}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      data-testid={`project-docs-tab-${doc.index}`}
                      onClick={() => setActiveTab(doc.index)}
                      className={`rounded-lg border px-3 py-1.5 font-mono-tech text-[11px] font-semibold tracking-wide transition-colors cursor-pointer ${
                        isActive
                          ? 'border-[var(--cobalt-bright)] bg-[var(--cobalt)] text-white shadow-sm'
                          : 'border-[var(--border)] bg-[var(--surface)] text-[var(--ink-secondary)] hover:border-[var(--border-strong)] hover:text-[var(--ink)]'
                      }`}
                    >
                      {lang === 'vi' ? doc.tabLabelVi : doc.tabLabelEn}
                    </button>
                  );
                })}
                <span className="ml-auto hidden font-mono-tech text-[10px] text-[var(--muted)] md:inline">
                  {lang === 'vi'
                    ? 'WebGL 3D đã tạm dừng (0% GPU) khi đọc'
                    : 'Background WebGL paused (0% GPU) while reading'}
                </span>
              </div>

              {/* Body: Left Quick Section Jump + Main Scrollable Pure-JSX Markdown Reader */}
              <div className="flex min-h-0 flex-1 overflow-hidden">
                {/* Desktop Section Navigation Sidebar */}
                {parsed.headings.length > 0 && (
                  <aside
                    aria-label="Quick section jump"
                    className="hidden w-60 shrink-0 overflow-y-auto border-r border-[var(--border)] bg-[var(--surface)] p-3 lg:block"
                  >
                    <div className="mb-2 font-mono-tech text-[10px] font-bold tracking-[0.14em] text-[var(--muted)] uppercase">
                      {lang === 'vi' ? 'Mục Lục Nhanh' : 'Quick Jump'}
                    </div>
                    <nav className="flex flex-col gap-1">
                      {parsed.headings.map((h) => (
                        <button
                          key={h.slug}
                          type="button"
                          onClick={() => handleJumpToSection(h.slug)}
                          className={`rounded-md px-2 py-1.5 text-left text-[11px] leading-snug transition-colors hover:bg-[var(--surface-hover)] hover:text-[var(--ink)] cursor-pointer ${
                            h.level === 2
                              ? 'font-semibold text-[var(--ink)]'
                              : 'pl-4 text-[var(--ink-secondary)]'
                          }`}
                        >
                          {h.text}
                        </button>
                      ))}
                    </nav>
                  </aside>
                )}

                {/* Main Scrollable Document Area */}
                <div
                  ref={scrollContainerRef}
                  className="min-w-0 flex-1 overflow-y-auto bg-[var(--bg)] px-4 py-5 sm:px-7 sm:py-6"
                >
                  {/* Compact Quick-Jump Pills on Mobile / Tablet */}
                  {parsed.headings.filter((h) => h.level === 2).length > 0 && (
                    <div className="mb-4 flex flex-wrap gap-1.5 border-b border-[var(--border)] pb-3 lg:hidden">
                      {parsed.headings
                        .filter((h) => h.level === 2)
                        .map((h) => (
                          <button
                            key={h.slug}
                            type="button"
                            onClick={() => handleJumpToSection(h.slug)}
                            className="rounded-md border border-[var(--border)] bg-[var(--surface)] px-2 py-1 font-mono-tech text-[10px] font-medium text-[var(--ink-secondary)] hover:border-[var(--cobalt-bright)] hover:text-[var(--ink)] cursor-pointer"
                          >
                            {h.text}
                          </button>
                        ))}
                    </div>
                  )}

                  <article className="mx-auto max-w-4xl space-y-4 text-sm leading-relaxed text-[var(--ink-secondary)]">
                    {parsed.blocks.map((block, bIdx) => {
                      const bKey = `${currentDoc.id}-b-${bIdx}`;

                      if (block.type === 'heading') {
                        if (block.level === 1) {
                          return (
                            <h1
                              key={bKey}
                              data-doc-slug={block.slug}
                              className="border-b border-[var(--border)] pb-2.5 font-display text-xl font-bold tracking-tight text-[var(--ink)] sm:text-2xl"
                            >
                              {renderInlineMarkdown(block.text, bKey)}
                            </h1>
                          );
                        }
                        if (block.level === 2) {
                          return (
                            <h2
                              key={bKey}
                              data-doc-slug={block.slug}
                              className="pt-3 font-display text-base font-bold tracking-tight text-[var(--ink)] sm:text-lg"
                            >
                              <span className="mr-2 inline-block h-3.5 w-1 rounded-full bg-[var(--lime)] align-middle" />
                              {renderInlineMarkdown(block.text, bKey)}
                            </h2>
                          );
                        }
                        if (block.level === 3) {
                          return (
                            <h3
                              key={bKey}
                              data-doc-slug={block.slug}
                              className="pt-1.5 font-display text-sm font-bold text-[var(--ink)] sm:text-[15px]"
                            >
                              {renderInlineMarkdown(block.text, bKey)}
                            </h3>
                          );
                        }
                        return (
                          <h4
                            key={bKey}
                            data-doc-slug={block.slug}
                            className="font-mono-tech text-xs font-bold tracking-wider text-[var(--cobalt-bright)] uppercase"
                          >
                            {renderInlineMarkdown(block.text, bKey)}
                          </h4>
                        );
                      }

                      if (block.type === 'hr') {
                        return (
                          <hr
                            key={bKey}
                            className="my-4 border-t border-[var(--border)]"
                          />
                        );
                      }

                      if (block.type === 'blockquote') {
                        return (
                          <blockquote
                            key={bKey}
                            className="space-y-1 rounded-r-lg border-l-3 border-[var(--cobalt-bright)] bg-[var(--surface)] px-4 py-3 text-xs leading-relaxed text-[var(--ink-secondary)]"
                          >
                            {block.lines.map((line, lIdx) => (
                              <p key={`${bKey}-q-${lIdx}`}>
                                {renderInlineMarkdown(line, `${bKey}-q-${lIdx}`)}
                              </p>
                            ))}
                          </blockquote>
                        );
                      }

                      if (block.type === 'code') {
                        return (
                          <div
                            key={bKey}
                            className="overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--surface)]"
                          >
                            {block.lang && (
                              <div className="border-b border-[var(--border)] bg-[var(--bg-subtle)] px-3 py-1 font-mono-tech text-[10px] font-semibold tracking-wider text-[var(--muted)] uppercase">
                                {block.lang}
                              </div>
                            )}
                            <pre className="overflow-x-auto p-3.5 font-mono-tech text-[11px] leading-relaxed text-[var(--ink)]">
                              <code>{block.code}</code>
                            </pre>
                          </div>
                        );
                      }

                      if (block.type === 'table') {
                        return (
                          <div
                            key={bKey}
                            className="overflow-x-auto rounded-xl border border-[var(--border-strong)] bg-[var(--surface)]"
                          >
                            <table className="w-full border-collapse text-left text-xs">
                              <thead>
                                <tr className="border-b border-[var(--border-strong)] bg-[var(--bg-subtle)]">
                                  {block.headers.map((head, hIdx) => (
                                    <th
                                      key={`${bKey}-th-${hIdx}`}
                                      className="px-3 py-2.5 font-mono-tech text-[10px] font-bold tracking-wider text-[var(--ink)] uppercase"
                                    >
                                      {renderInlineMarkdown(head, `${bKey}-th-${hIdx}`)}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[var(--border)]">
                                {block.rows.map((row, rIdx) => (
                                  <tr
                                    key={`${bKey}-tr-${rIdx}`}
                                    className="transition-colors hover:bg-[var(--surface-hover)]"
                                  >
                                    {row.map((cell, cIdx) => (
                                      <td
                                        key={`${bKey}-td-${rIdx}-${cIdx}`}
                                        className="px-3 py-2.5 align-top leading-relaxed text-[var(--ink-secondary)]"
                                      >
                                        {renderInlineMarkdown(
                                          cell,
                                          `${bKey}-td-${rIdx}-${cIdx}`,
                                        )}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        );
                      }

                      if (block.type === 'list') {
                        const ListTag = block.ordered ? 'ol' : 'ul';
                        return (
                          <ListTag
                            key={bKey}
                            className={`space-y-1.5 pl-5 ${
                              block.ordered ? 'list-decimal' : 'list-disc'
                            } marker:text-[var(--lime)]`}
                          >
                            {block.items.map((item, itemIdx) => (
                              <li key={`${bKey}-li-${itemIdx}`} className="leading-relaxed">
                                {renderInlineMarkdown(item, `${bKey}-li-${itemIdx}`)}
                              </li>
                            ))}
                          </ListTag>
                        );
                      }

                      return (
                        <p key={bKey} className="leading-relaxed">
                          {renderInlineMarkdown(block.text, bKey)}
                        </p>
                      );
                    })}
                  </article>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        type="button"
        data-testid="project-docs-launcher"
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(true)}
        title={
          lang === 'vi'
            ? 'Mở Tài Liệu & Kiến Trúc Dự Án (4 tài liệu)'
            : 'Open Project Docs & Engineering Dossier (4 docs)'
        }
        className="inline-flex items-center gap-1 rounded-md border border-[var(--lime)]/65 bg-[var(--lime-soft)] px-2 py-1 font-mono-tech text-[10px] font-bold text-[var(--lime)] transition-colors hover:border-[var(--lime)] hover:bg-[var(--lime)] hover:text-[#090b0f] cursor-pointer"
      >
        <IconBookDossier className="h-3 w-3 shrink-0" />
        <span className="whitespace-nowrap">
          {lang === 'vi' ? 'Tài Liệu' : 'Docs'}
        </span>
      </button>
      {modalNode}
    </>
  );
});

export default ProjectDocsDrawer;
