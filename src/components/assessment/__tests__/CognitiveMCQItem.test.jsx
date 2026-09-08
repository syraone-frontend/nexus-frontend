import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import CognitiveMCQItem from '../CognitiveMCQItem';

describe('CognitiveMCQItem', () => {
  it('renders shuffled keyless options and submits the display index', () => {
    const onChange = vi.fn();
    const item = {
      item_text: 'Q?',
      options: [{ text: 'first shown' }, { text: 'second shown' }, { text: 'third shown' }],
    };
    render(<CognitiveMCQItem item={item} value={null} onChange={onChange} />);
    fireEvent.click(screen.getByText('second shown'));
    expect(onChange).toHaveBeenCalledWith({ selected: 'B', selected_index: 1 });
  });

  it('marks the selected option via selected_index', () => {
    const onChange = vi.fn();
    const item = {
      item_text: 'Q?',
      options: [{ text: 'alpha' }, { text: 'beta' }, { text: 'gamma' }],
    };
    render(
      <CognitiveMCQItem
        item={item}
        value={{ selected: 'A', selected_index: 0 }}
        onChange={onChange}
      />
    );
    // Clicking already-selected option should still call onChange
    fireEvent.click(screen.getByText('alpha'));
    expect(onChange).toHaveBeenCalledWith({ selected: 'A', selected_index: 0 });
  });

  it('falls back to option_a..e when no options list is present', () => {
    const onChange = vi.fn();
    const item = { item_text: 'Q?', option_a: 'Apple', option_b: 'Banana' };
    render(<CognitiveMCQItem item={item} value={null} onChange={onChange} />);
    fireEvent.click(screen.getByText('Banana'));
    expect(onChange).toHaveBeenCalledWith({ selected: 'B' });
  });

  it('falls back when options is an empty array', () => {
    const onChange = vi.fn();
    const item = { item_text: 'Q?', options: [], option_a: 'Cherry', option_b: 'Durian' };
    render(<CognitiveMCQItem item={item} value={null} onChange={onChange} />);
    fireEvent.click(screen.getByText('Cherry'));
    expect(onChange).toHaveBeenCalledWith({ selected: 'A' });
  });

  it('marks selected option via value.selected in fallback mode', () => {
    const onChange = vi.fn();
    const item = { item_text: 'Q?', option_a: 'First', option_b: 'Second' };
    render(
      <CognitiveMCQItem
        item={item}
        value={{ selected: 'B' }}
        onChange={onChange}
      />
    );
    fireEvent.click(screen.getByText('First'));
    expect(onChange).toHaveBeenCalledWith({ selected: 'A' });
  });

  // ItemRenderer sets dir="rtl" on the wrapper for Arabic item content, but
  // `text-left` is a physical CSS property that ignores `dir` — it force-aligns
  // option text to the visual left even inside an RTL container. `text-start`
  // is the logical equivalent that flips with direction (see the existing
  // precedent in SelectFilter.jsx).
  it('uses logical text-start alignment, not the direction-blind text-left', () => {
    const item = { item_text: 'Q?', option_a: 'First', option_b: 'Second' };
    render(<CognitiveMCQItem item={item} value={null} onChange={vi.fn()} />);
    const button = screen.getByText('First').closest('button');
    expect(button.className).toContain('text-start');
    expect(button.className).not.toMatch(/\btext-left\b/);
  });
});
