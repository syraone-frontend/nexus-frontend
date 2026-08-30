import { describe, it, expect } from 'vitest';
import { localizeDigits } from '../localizeDigits';

describe('localizeDigits', () => {
  it('converts ASCII digits to Arabic-Indic for Arabic', () => {
    expect(localizeDigits('01', 'ar')).toBe('٠١');
    expect(localizeDigits('07', 'ar')).toBe('٠٧');
  });

  it('handles regional Arabic tags', () => {
    expect(localizeDigits('05', 'ar-EG')).toBe('٠٥');
  });

  it('leaves non-Arabic languages untouched', () => {
    expect(localizeDigits('01', 'en')).toBe('01');
    expect(localizeDigits('01', 'fr')).toBe('01');
  });

  it('leaves non-digit characters in place', () => {
    expect(localizeDigits('v1.0', 'ar')).toBe('v١.٠');
  });

  it('tolerates null, undefined and numbers', () => {
    expect(localizeDigits(null, 'ar')).toBe('');
    expect(localizeDigits(undefined, 'ar')).toBe('');
    expect(localizeDigits(7, 'ar')).toBe('٧');
  });

  it('tolerates a missing language', () => {
    expect(localizeDigits('01', undefined)).toBe('01');
  });
});
