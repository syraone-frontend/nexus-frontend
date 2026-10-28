import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const css = readFileSync(join(here, '..', 'report-theme.css'), 'utf8');
const jsx = readFileSync(join(here, '..', 'ReportViewer.jsx'), 'utf8');

/**
 * Measured on dev at 1024px: the report page scrolled sideways
 * (documentElement.scrollWidth 1141 in a 1024 viewport).
 *
 * .nr-topbar-actions is a 333px flex row ending at x=948, but the div wrapping
 * the Download PDF button sat at left 979 / right 1141 — outside its own
 * parent. That wrapper was the only element in the chain with min-width:auto,
 * so it refused to shrink and pushed out of the row instead.
 *
 * jsdom does not lay out, so these pin the rule and the markup.
 */
function rule(sel) {
  const i = css.indexOf(sel);
  return i === -1 ? '' : css.slice(i, css.indexOf('}', i) + 1);
}

describe('report topbar overflow', () => {
  it('lets the action row wrap instead of spilling past the viewport', () => {
    expect(rule('.nexus-report .nr-topbar-actions')).toMatch(/flex-wrap:\s*wrap/);
  });

  it('lets the pdf dropdown anchor shrink inside the flex row', () => {
    // the anchor is the relative-positioned wrapper around the download button
    // (other attributes, e.g. the menu's ref, may sit next to style)
    const anchor = jsx.match(/<div[^>]*style=\{\{\s*position: 'relative'[^}]*\}\}[^>]*>/);
    expect(anchor, 'pdf dropdown anchor not found').toBeTruthy();
    expect(anchor[0]).toMatch(/minWidth:\s*0/);
  });
});
