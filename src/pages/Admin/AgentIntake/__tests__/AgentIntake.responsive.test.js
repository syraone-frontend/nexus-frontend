import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const css = readFileSync(
  join(dirname(fileURLToPath(import.meta.url)), '..', 'AgentIntake.css'),
  'utf8'
);

/**
 * jsdom does not evaluate media queries, so these are static assertions on the
 * stylesheet. They pin the structural facts that made the page unusable below
 * 1280px; they are not a substitute for looking at it.
 */
describe('Agent Intake responsiveness', () => {
  it('does not force a 1280px minimum width', () => {
    expect(css).not.toMatch(/min-width:\s*1280px/);
  });

  it('defines width breakpoints, not just prefers-reduced-motion', () => {
    const widthQueries = css.match(/@media[^{]*max-width[^{]*\{/g) || [];
    expect(widthQueries.length).toBeGreaterThanOrEqual(2);
  });

  it('collapses to a single column at phone widths', () => {
    const narrow = css.split(/@media[^{]*max-width:\s*7\d\dpx[^{]*\{/)[1] || '';
    expect(narrow).toMatch(/grid-template-columns:\s*1fr/);
  });
});
