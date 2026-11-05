import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const css = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'report-theme.css'),
  'utf8'
);

/**
 * Reported: "Score cards are clipped and their content is not fully visible on
 * the Report page."
 *
 * Measured on dev at 1024px: .nr-grid-6 held three columns of 109px while each
 * .nr-cell carries 44px of horizontal padding, leaving 62px of content area.
 * Cards whose content needed 128-148px were cut off by overflow:hidden, and the
 * page itself scrolled sideways (1141px inside a 1024px viewport).
 *
 * The cause is the 0 minimum: minmax(0, 1fr) lets a column shrink without
 * limit, and between 621px and 1179px the count is pinned at three. jsdom does
 * not lay out, so this asserts the rule rather than the pixels.
 */
function gridRule() {
  // The base rule only: read from the selector to its closing brace, and strip
  // comments so prose about the fix cannot satisfy the assertions.
  const i = css.indexOf('.nexus-report .nr-grid-6');
  const body = css.slice(i, css.indexOf('}', i) + 1);
  return body.replace(/\/\*[\s\S]*?\*\//g, '');
}

describe('report score-card grid', () => {
  it('does not let columns shrink to zero at mid widths', () => {
    expect(gridRule()).not.toMatch(/repeat\(\s*3\s*,\s*minmax\(\s*0/);
  });

  it('declares a real minimum column width', () => {
    const m = gridRule().match(/minmax\(\s*(\d+)px/);
    expect(m, 'grid has no px minimum, so cards can be crushed').toBeTruthy();
    expect(Number(m[1])).toBeGreaterThanOrEqual(140);
  });

  it('reflows to fewer columns instead of crushing them', () => {
    expect(gridRule()).toMatch(/auto-fit|auto-fill/);
  });

  // The cards sat in a fixed 6-column grid from 1180px, ignoring the side rail
  // and app sidebar, so each card was ~150px wide and its status chip was cut
  // off ("NOT RELIABL…", "REPORTA…") with empty space beside the grid.
  it('does not pin a fixed column count at wide screens', () => {
    expect(css).not.toMatch(/\.nr-grid-6\s*\{[^}]*repeat\(\s*6\s*,/);
  });

  it('keeps cards wide enough for the status chip', () => {
    const m = gridRule().match(/minmax\(\s*(\d+)px/);
    expect(Number(m[1])).toBeGreaterThanOrEqual(200);
  });

  it('wraps the card header, footer and meta line instead of clipping them', () => {
    const rule = (sel) => { const i = css.indexOf(`${sel} {`); return css.slice(i, css.indexOf('}', i)); };
    expect(rule('.nexus-report .nr-cell-head')).toMatch(/flex-wrap:\s*wrap/);
    expect(rule('.nexus-report .nr-cell-foot')).toMatch(/flex-wrap:\s*wrap/);
    expect(rule('.nexus-report .nr-audit-meta')).toMatch(/flex-wrap:\s*wrap/);
  });

  it('puts the status border on the reading-start side (right in Arabic)', () => {
    expect(css).toMatch(/\.nr-cell-audit\.is-withheld\s*\{\s*border-inline-start/);
    expect(css).toMatch(/\.nr-cell-audit\.is-reportable\s*\{\s*border-inline-start/);
  });
});
