import { describe, it, expect } from 'vitest';
import { summariseEvidence } from '../evidenceSummary';

/**
 * Reported: the Duties section printed part of its content as raw JSON, e.g.
 * {"name":"...", "importance":5}. Every non-string array item was passed
 * straight to JSON.stringify.
 */
describe('summariseEvidence', () => {
  it('renders duty names, not serialised objects', () => {
    const out = summariseEvidence({
      duties: [
        { name: 'Plan and deliver lessons', importance: 5 },
        { name: 'Assess student progress', importance: 4 },
      ],
    });
    expect(out).not.toMatch(/\{"/);
    expect(out).not.toMatch(/importance/);
    expect(out).toMatch(/Plan and deliver lessons/);
  });

  it('renders a nested object by its label rather than its JSON', () => {
    const out = summariseEvidence({ role: { title: 'Teacher', code: 'T1' } });
    expect(out).not.toMatch(/\{"/);
    expect(out).toMatch(/Teacher/);
  });

  it('keeps plain strings and numbers intact', () => {
    const out = summariseEvidence({ mode: 'onsite', years: 3 });
    expect(out).toMatch(/onsite/);
    expect(out).toMatch(/3/);
  });
});
