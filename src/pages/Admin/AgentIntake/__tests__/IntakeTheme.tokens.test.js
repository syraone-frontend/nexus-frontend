/* BUG-56: in light mode the intake summary, evidence recap and dimensions
   tables rendered as black panels. The --ai-* palette was hard-coded dark
   inside .ai-shell (and used as dark fallbacks elsewhere). It now lives in
   index.css with a light :root set and the original values under html.dark.
   jsdom does not compute styles, so guard the stylesheets statically. */
import { describe, test, expect } from 'vitest';
import process from 'node:process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// vitest runs with css: false (imports, even ?raw, resolve to ''), so read the files.
const read = (rel) => readFileSync(resolve(process.cwd(), 'src', rel), 'utf8');
const indexCss = read('index.css');
const agentIntakeCss = read('pages/Admin/AgentIntake/AgentIntake.css');
const summaryCss = read('pages/Admin/AgentIntake/BlueprintSummary.css');
const gateCss = read('pages/Admin/Blueprints/GateReportPanel.css');
const formEditorCss = read('pages/Admin/SessionFormEditor/SessionFormEditor.css');

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const FILES = {
  'AgentIntake.css': agentIntakeCss,
  'BlueprintSummary.css': summaryCss,
  'GateReportPanel.css': gateCss,
  'SessionFormEditor.css': formEditorCss,
};

// Dark surfaces (#0x/#1x hex), white-alpha tints/borders and the old dark
// overlay are invisible or black on a light surface.
const DARK_LITERAL = /#[01][0-9a-f]{5}\b|rgba\(\s*255\s*,\s*255\s*,\s*255|rgba\(\s*9\s*,\s*9\s*,\s*14/gi;
// Pastel text colours that read on dark only (<2.5:1 on the light surface).
const PASTEL_TEXT = /(^|[^-])color:\s*(#5dd8d0|#f87171|#fb7185|#fbbf24|#4ade80|#8e8ea8|#c4b5fd|#6ee8e0)/gim;

function blockOf(css, selector) {
  const start = css.indexOf(`${selector} {`);
  expect(start, `${selector} block`).toBeGreaterThanOrEqual(0);
  return css.slice(start, css.indexOf('\n}', start));
}

describe('intake palette follows the theme', () => {
  test.each(Object.keys(FILES))('%s has no hard-coded dark colours', (name) => {
    const css = stripComments(FILES[name]);
    expect(css.match(DARK_LITERAL) ?? []).toEqual([]);
    expect(css.match(PASTEL_TEXT) ?? []).toEqual([]);
  });

  test('--ai-* colour tokens are not pinned inside .ai-shell', () => {
    expect(stripComments(agentIntakeCss)).not.toMatch(/--ai-(bg|accent|border|status)[a-z-]*\s*:|--ai-text-(primary|secondary|tertiary)\s*:/);
  });

  test('the summary palette aliases the theme-aware tokens', () => {
    const shell = blockOf(stripComments(summaryCss), '.bps-shell');
    for (const m of shell.matchAll(/--bps-[a-z0-9-]+:\s*([^;]+);/g)) {
      expect(m[1].trim()).toMatch(/^var\(--ai-/);
    }
  });

  test('index.css bridges --ai-* onto the theme-aware Syra tokens', () => {
    // Syra rebrand: --ai-* are aliases of --sy-* tokens declared on :root;
    // html.dark redefines the --sy-* palette (plus a few lifted accents), so
    // the intake follows the theme without a second hard-coded dark set.
    const css = stripComments(indexCss);
    const root = blockOf(css, ':root');
    const dark = blockOf(css, 'html.dark');
    expect(root).toMatch(/--ai-bg-surface:\s*var\(--sy-glass\)/);
    expect(root).toMatch(/--ai-text-primary:\s*var\(--sy-text\)/);
    expect(dark).toMatch(/--sy-text:\s*#f1eee8/);
    expect(dark).toMatch(/--sy-glass:/);
    const names = (block) => [...block.matchAll(/(--ai-[a-z0-9-]+)\s*:/g)].map((m) => m[1]).sort();
    // every --ai-* colour token used by the intake stylesheets is defined
    // (spacing/type tokens such as --ai-sp-4 stay on .ai-shell)
    const used = new Set(Object.values(FILES).flatMap((c) => [...c.matchAll(/var\((--ai-[a-z0-9-]+)/g)].map((m) => m[1])));
    const layout = new Set([...agentIntakeCss.matchAll(/(--ai-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
    for (const v of used) if (!layout.has(v)) expect(names(root), v).toContain(v);
  });
});
