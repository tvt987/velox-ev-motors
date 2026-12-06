import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  parseMarkdownBlocks,
  PROJECT_DOCS,
} from '../ProjectDocsDrawer';

const FORBIDDEN_EMOJI_OR_DINGBAT = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u;
const FORBIDDEN_HTML_INJECTION =
  /<script\b|<iframe\b|<object\b|<embed\b|on\w+\s*=|javascript:/i;

const REPO_ROOT = path.resolve(import.meta.dirname, '..', '..', '..');

describe('Velox EV Motors Wave 18 Engineering Dossier & Docs Reader', () => {
  it('loads all 4 standalone markdown docs non-empty and matches disk files', () => {
    expect(PROJECT_DOCS).toHaveLength(4);

    const expectedFilenames = [
      'docs/01-project-overview.md',
      'docs/02-user-guide.md',
      'docs/03-tech-architecture.md',
      'docs/04-engineering-skills.md',
    ];

    PROJECT_DOCS.forEach((doc, idx) => {
      expect(doc.index).toBe(idx);
      expect(doc.filename).toBe(expectedFilenames[idx]);
      expect(doc.markdown.trim().length).toBeGreaterThan(1500);

      const diskPath = path.join(REPO_ROOT, doc.filename);
      expect(fs.existsSync(diskPath)).toBe(true);
      const diskContent = fs.readFileSync(diskPath, 'utf8');
      expect(doc.markdown).toBe(diskContent);
    });
  });

  it('contains structured headings, tables, lists and factual codebase ground truth across all 4 docs', () => {
    const [overview, guide, arch, skills] = PROJECT_DOCS;

    // 01 Overview
    expect(overview.markdown).toContain('Velox GT-9');
    expect(overview.markdown).toContain('Velox Cross-X');
    expect(overview.markdown).toContain('Velox Urban-S');
    expect(overview.markdown).toContain('VeloxChiefRaceEngineer');
    expect(overview.markdown).toContain('golden_vectors.json');

    // 02 User Guide
    expect(guide.markdown).toContain('Chief Race Engineer');
    expect(guide.markdown).toContain('2.1s Pit-Stop');
    expect(guide.markdown).toContain('AeroSmokeRibbonGLSL');
    expect(guide.markdown).toContain('Launch Mode');
    expect(guide.markdown).toContain('Drive Simulator');
    expect(guide.markdown).toContain('Ghost');
    expect(guide.markdown).toContain('CIT 20%');

    // 03 Tech Architecture
    expect(arch.markdown).toContain('react');
    expect(arch.markdown).toContain('three');
    expect(arch.markdown).toContain('.NET 10');
    expect(arch.markdown).toContain('CarPaintFlakeIridescentGLSL');
    expect(arch.markdown).toContain('0 PointLight');
    expect(arch.markdown).toContain('tvt:pause-bg-webgl');
    expect(arch.markdown).toContain('OWASP Strict');
    expect(arch.markdown).toContain('IdempotentSlotLocker');

    // 04 Engineering Skills
    expect(skills.markdown).toContain('Clean Architecture');
    expect(skills.markdown).toContain('Optimistic Concurrency');
    expect(skills.markdown).toContain('Custom GLSL Shader');
    expect(skills.markdown).toContain('SwiftShader');

    PROJECT_DOCS.forEach((doc) => {
      const parsed = parseMarkdownBlocks(doc.markdown);
      expect(parsed.blocks.length).toBeGreaterThan(10);
      expect(parsed.headings.length).toBeGreaterThanOrEqual(3);
      expect(parsed.blocks.some((b) => b.type === 'table')).toBe(true);
      expect(parsed.blocks.some((b) => b.type === 'list')).toBe(true);
    });
  });

  it('contains zero forbidden UI emojis/dingbats and zero raw HTML injection vectors in docs and component source', () => {
    PROJECT_DOCS.forEach((doc) => {
      expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(doc.markdown)).toBe(false);
      expect(FORBIDDEN_HTML_INJECTION.test(doc.markdown)).toBe(false);
    });

    const drawerSource = fs.readFileSync(
      path.join(REPO_ROOT, 'src', 'components', 'ProjectDocsDrawer.tsx'),
      'utf8',
    );
    expect(FORBIDDEN_EMOJI_OR_DINGBAT.test(drawerSource)).toBe(false);
    expect(drawerSource).not.toContain('dangerouslySetInnerHTML');
    expect(drawerSource).not.toContain('innerHTML');
    expect(drawerSource).not.toMatch(/\beval\s*\(/);
    expect(drawerSource).toContain('tvt:pause-bg-webgl');
    expect(drawerSource).toContain('project-docs-launcher');
    expect(drawerSource).toContain('project-docs-drawer');
  });
});
