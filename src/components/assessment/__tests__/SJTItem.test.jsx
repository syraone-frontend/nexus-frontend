import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k) => k }),
}));

import SJTItem from '../SJTItem';

describe('SJTItem', () => {
  it('renders shuffled keyless options and submits the display index', () => {
    const onChange = vi.fn();
    const item = {
      item_text: 'Scenario text.',
      options: [{ text: 'option one' }, { text: 'option two' }, { text: 'option three' }],
    };
    render(<SJTItem item={item} value={null} onChange={onChange} />);
    fireEvent.click(screen.getByText('option two'));
    expect(onChange).toHaveBeenCalledWith({ selected: 'B', selected_index: 1 });
  });

  it('marks the selected option via selected_index in shuffled mode', () => {
    const onChange = vi.fn();
    const item = {
      item_text: 'Scenario.',
      options: [{ text: 'p' }, { text: 'q' }, { text: 'r' }],
    };
    render(
      <SJTItem
        item={item}
        value={{ selected: 'C', selected_index: 2 }}
        onChange={onChange}
      />
    );
    fireEvent.click(screen.getByText('r'));
    expect(onChange).toHaveBeenCalledWith({ selected: 'C', selected_index: 2 });
  });

  it('falls back to option_a..e when no options list is present', () => {
    const onChange = vi.fn();
    const item = { item_text: 'Scenario.', option_a: 'Walk away', option_b: 'Speak up' };
    render(<SJTItem item={item} value={null} onChange={onChange} />);
    fireEvent.click(screen.getByText('Speak up'));
    expect(onChange).toHaveBeenCalledWith({ selected: 'B' });
  });

  it('falls back when options is an empty array', () => {
    const onChange = vi.fn();
    const item = { item_text: 'S.', options: [], option_a: 'Engage', option_b: 'Defer' };
    render(<SJTItem item={item} value={null} onChange={onChange} />);
    fireEvent.click(screen.getByText('Engage'));
    expect(onChange).toHaveBeenCalledWith({ selected: 'A' });
  });

  // ItemRenderer sets dir="rtl" on the wrapper for Arabic item content, but
  // `text-left` is a physical CSS property that ignores `dir` — it force-aligns
  // option text to the visual left even inside an RTL container. `text-start`
  // is the logical equivalent that flips with direction (see the existing
  // precedent in SelectFilter.jsx).
  it('uses logical text-start alignment, not the direction-blind text-left', () => {
    const item = { item_text: 'S.', option_a: 'Engage', option_b: 'Defer' };
    render(<SJTItem item={item} value={null} onChange={vi.fn()} />);
    const button = screen.getByText('Engage').closest('button');
    expect(button.className).toContain('text-start');
    expect(button.className).not.toMatch(/\btext-left\b/);
  });
});
