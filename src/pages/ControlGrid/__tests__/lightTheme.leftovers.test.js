/* BUG-57: light-mode leftovers after BUG-56. The control grid was hard-coded
   dark (black page in light mode); the audit-trail details <pre>, the profile
   avatar ring, the quick-edit dropdown options and the shared-report wrapper
   used dark literals. jsdom does not compute styles, so check the sources. */
import process from 'node:process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, test, expect } from 'vitest';

const read = (rel) => readFileSync(resolve(process.cwd(), 'src', rel), 'utf8');
const DARK_HEX = /#[01][0-9a-f]{5}\b/gi;
const WHITE_ALPHA = /rgba\(\s*255\s*,\s*255\s*,\s*255/gi;

describe('ControlGrid follows the theme', () => {
  const src = read('pages/ControlGrid/ControlGrid.jsx');
  const css = src.slice(src.indexOf('<style>{`'));
  const block = (sel) => {
    const i = css.indexOf(`${sel} {`);
    expect(i, sel).toBeGreaterThanOrEqual(0);
    return css.slice(i, css.indexOf('}', i));
  };
  const names = (b) => [...b.matchAll(/(--cg-[a-z0-9-]+)\s*:/g)].map((m) => m[1]).sort();

  test('colour literals live only in the --cg-* token definitions', () => {
    const rules = css.replace(/^\s*--cg-[a-z0-9-]+:[^;]*;$/gm, '');
    expect(rules.match(DARK_HEX) ?? []).toEqual([]);
    expect(rules.match(WHITE_ALPHA) ?? []).toEqual([]);
    expect(rules.match(/#(f2f3f8|c8cbd6|8389a0|4de5d2|6be89a|ffc857|ff9356)\b/gi) ?? []).toEqual([]);
  });

  test('every --cg-* token is a --sy-* token, so light and dark both follow the theme', () => {
    const root = block('.cg-root');
    const defs = [...root.matchAll(/(--cg-[a-z0-9-]+)\s*:\s*([^;]+);/g)];
    expect(defs.length).toBeGreaterThan(0);
    for (const [, name, value] of defs) {
      // var(--sy-…), a color-mix of --sy-* tokens, or transparent; never a literal
      expect(value, name).toMatch(/^(transparent|var\(--sy-[a-z0-9-]+\)|color-mix\(in srgb, var\(--sy-[a-z0-9-]+\)( \d+%)?, (var\(--sy-[a-z0-9-]+\)|transparent)\))$/);
    }
    expect(css).not.toMatch(/html:not\(\.dark\) \.cg-root/);
    expect(css.match(/#[0-9a-f]{3,8}\b/gi) ?? []).toEqual([]);
    expect(css.match(/\b(rgba?|hsla?)\(/gi) ?? []).toEqual([]);
    const used = new Set([...css.matchAll(/var\((--cg-[a-z0-9-]+)\)/g)].map((m) => m[1]));
    for (const v of used) expect(names(root), v).toContain(v);
  });

  test('band accents resolve through the tokens', () => {
    const accents = src.slice(src.indexOf('const bandAccent'), src.indexOf('};', src.indexOf('const bandAccent')));
    expect(accents).not.toMatch(/#[0-9a-f]{6}/i);
  });
});

describe('small light-mode leftovers', () => {
  test.each([
    ['pages/Admin/AuditTrail/AuditTrail.jsx', /<pre className="[^"]*(bg-black|border-white)/],
    ['pages/Profile/Profile.jsx', /ring-\[#09090b\]/],
    ['pages/Admin/BlueprintEditor/QuickBlueprintEdit.css', /option\s*\{\s*background:\s*#0c0c14/],
    ['pages/Share/ShareReport.jsx', /#06080d|color:\s*'#cfd4dc',\s*fontFamily/],
  ])('%s has no dark literal', (file, bad) => {
    expect(read(file)).not.toMatch(bad);
  });
});
