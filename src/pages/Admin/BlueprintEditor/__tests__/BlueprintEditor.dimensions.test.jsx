/**
 * The advanced editor must offer ALL 34 canonical dimensions across 5 domains
 * (D1–D5) so an admin can add a domain (esp. D3 Drivers / D5 Workplace, which
 * were previously absent). Audit fix #5/#19 enabler (Phase 3b).
 */
import { describe, test, expect } from 'vitest';
import { ALL_DIMENSION_IDS } from '../dimensions';

const CANONICAL = [
  'D1-CE', 'D1-EO', 'D1-ES', 'D1-IN', 'D1-IO', 'D1-SA',
  'D2-AR', 'D2-DC', 'D2-LA', 'D2-NR', 'D2-SST', 'D2-VR',
  'D3-AD', 'D3-AF', 'D3-AUD', 'D3-ID', 'D3-LD', 'D3-PU', 'D3-RO', 'D3-SD',
  'D4-RC', 'D4-RM', 'D4-SA', 'D4-SO', 'D4-SR', 'D4-TC',
  'D5-AD', 'D5-CC', 'D5-CI', 'D5-ED', 'D5-JDQ', 'D5-LE', 'D5-TC', 'D5-WS',
];

describe('BlueprintEditor dimension coverage', () => {
  test('offers exactly the 34 canonical dimensions', () => {
    expect([...ALL_DIMENSION_IDS].sort()).toEqual([...CANONICAL].sort());
  });

  test('covers all 5 domains including D3 and D5', () => {
    const domains = new Set(ALL_DIMENSION_IDS.map((d) => d.split('-')[0]));
    expect([...domains].sort()).toEqual(['D1', 'D2', 'D3', 'D4', 'D5']);
  });
});
