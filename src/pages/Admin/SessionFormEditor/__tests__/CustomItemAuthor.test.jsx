import React from 'react';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import i18n from '@/i18n';
import CustomItemAuthor from '../CustomItemAuthor';
import { buildCustomItemPayload, domainOfDimension } from '../customItemPayload';

beforeAll(() => {
  i18n.changeLanguage('en');
});

describe('buildCustomItemPayload', () => {
  const base = {
    stem: '  I plan ahead.  ',
    options: { option_a: 'SD', option_b: 'D', option_c: 'N', option_d: 'A', option_e: 'SA' },
    keyedAnswer: 'option_e',
    reverseScored: false,
    dimensionId: 'D2-AR',
  };

  it('sends the keyed answer as a letter and module from the dimension', () => {
    const p = buildCustomItemPayload(base);
    expect(p.stem).toBe('I plan ahead.');
    expect(p.scoring).toEqual({ keyed_answer: 'E', reverse_scored: false });
    expect(p.dimension_id).toBe('D2-AR');
    expect(p.module).toBe('D2');
    expect(Object.keys(p.response_options)).toHaveLength(5);
  });

  it('drops blank options and clears a keyed answer that points at one', () => {
    const p = buildCustomItemPayload({
      ...base,
      options: { ...base.options, option_e: '   ' },
    });
    expect(p.response_options).toEqual({ option_a: 'SD', option_b: 'D', option_c: 'N', option_d: 'A' });
    expect(p.scoring.keyed_answer).toBeNull();
  });

  it('reads the domain off a canonical id', () => {
    expect(domainOfDimension('D5-JDQ')).toBe('D5');
  });
});

describe('<CustomItemAuthor />', () => {
  it('offers only the chosen domain\'s canonical dimensions and submits a valid payload', async () => {
    const onSubmit = vi.fn().mockResolvedValue(undefined);
    render(
      <CustomItemAuthor open defaultModule="D3" modules={['D3', 'D4']} onClose={() => {}} onSubmit={onSubmit} />,
    );
    const dim = document.getElementById('cia-dim');
    const values = [...dim.querySelectorAll('option')].map((o) => o.value).filter(Boolean);
    expect(values.length).toBeGreaterThan(0);
    expect(values.every((v) => v.startsWith('D3-'))).toBe(true);
    const moduleValues = [...document.getElementById('cia-module').querySelectorAll('option')].map((o) => o.value);
    expect(moduleValues).toEqual(['D3', 'D4']);

    fireEvent.change(document.getElementById('cia-stem'), { target: { value: 'Stem' } });
    fireEvent.change(dim, { target: { value: 'D3-AD' } });
    fireEvent.submit(dim.closest('form'));

    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    const payload = onSubmit.mock.calls[0][0];
    expect(payload).toMatchObject({ dimension_id: 'D3-AD', module: 'D3', scoring: { keyed_answer: 'E' } });
  });

  it('shows the backend error message on failure', async () => {
    const err = { response: { status: 422, data: { detail: 'A D3-AD question belongs in the D3 domain.' } } };
    const onSubmit = vi.fn().mockRejectedValue(err);
    render(<CustomItemAuthor open defaultModule="D3" onClose={() => {}} onSubmit={onSubmit} />);
    fireEvent.change(document.getElementById('cia-stem'), { target: { value: 'Stem' } });
    fireEvent.change(document.getElementById('cia-dim'), { target: { value: 'D3-AD' } });
    fireEvent.submit(document.getElementById('cia-dim').closest('form'));
    expect(await screen.findByText(/belongs in the D3 domain/)).toBeTruthy();
  });
});
