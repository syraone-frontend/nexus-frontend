import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k) => k }),
}));

import ForcedChoiceItem from '../ForcedChoiceItem';

describe('ForcedChoiceItem', () => {
  it('renders both options and submits the chosen letter', () => {
    const onChange = vi.fn();
    const item = { item_text: 'Q?', option_a: 'Option A text', option_b: 'Option B text' };
    render(<ForcedChoiceItem item={item} value={null} onChange={onChange} />);
    fireEvent.click(screen.getByText('Option B text'));
    expect(onChange).toHaveBeenCalledWith({ selected: 'B' });
  });

  it('omits an option whose text is missing', () => {
    const item = { item_text: 'Q?', option_a: 'Only A' };
    render(<ForcedChoiceItem item={item} value={null} onChange={vi.fn()} />);
    expect(screen.getByText('Only A')).toBeInTheDocument();
  });

  // ItemRenderer sets dir="rtl" on the wrapper for Arabic item content, but
  // `text-left` is a physical CSS property that ignores `dir` — it force-aligns
  // option text to the visual left even inside an RTL container. `text-start`
  // is the logical equivalent that flips with direction (see the existing
  // precedent in SelectFilter.jsx).
  it('uses logical text-start alignment, not the direction-blind text-left', () => {
    const item = { item_text: 'Q?', option_a: 'Option A text', option_b: 'Option B text' };
    render(<ForcedChoiceItem item={item} value={null} onChange={vi.fn()} />);
    const button = screen.getByText('Option A text').closest('button');
    expect(button.className).toContain('text-start');
    expect(button.className).not.toMatch(/\btext-left\b/);
  });
});
