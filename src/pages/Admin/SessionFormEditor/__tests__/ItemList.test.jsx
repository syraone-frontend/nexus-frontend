import React from 'react';
import { describe, it, expect, vi, beforeAll } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import i18n from '@/i18n';
import ItemList from '../ItemList';

beforeAll(() => {
  i18n.changeLanguage('en');
});

const items = [
  {
    id: 'a',
    item_text: 'Item one stem',
    dimension: 'D2-AR',
    module: 'D2',
    sequence_order: 1,
  },
  {
    id: 'b',
    item_text: 'Item two stem',
    dimension: 'D2-AR',
    module: 'D2',
    sequence_order: 2,
    is_custom: true,
  },
];

describe('ItemList', () => {
  it('renders all items in the list', () => {
    render(<ItemList items={items} />);
    expect(screen.getByText('Item one stem')).toBeInTheDocument();
    expect(screen.getByText('Item two stem')).toBeInTheDocument();
  });

  it('shows an empty state when no items', () => {
    render(<ItemList items={[]} />);
    expect(screen.getByText(/No items in this module/i)).toBeInTheDocument();
  });

  it('calls onRemove when X is clicked', () => {
    const onRemove = vi.fn();
    render(<ItemList items={items} onRemove={onRemove} />);
    const removeBtns = screen.getAllByLabelText(/Remove item/i);
    fireEvent.click(removeBtns[0]);
    expect(onRemove).toHaveBeenCalledWith(items[0]);
  });

  it('calls onMove with +1 when down arrow on first item is clicked', () => {
    const onMove = vi.fn();
    render(<ItemList items={items} onMove={onMove} />);
    const downBtns = screen.getAllByLabelText(/Move down/i);
    fireEvent.click(downBtns[0]);
    expect(onMove).toHaveBeenCalledWith(items[0], 1);
  });

  it('disables move-up on the first item', () => {
    render(<ItemList items={items} />);
    const upBtns = screen.getAllByLabelText(/Move up/i);
    expect(upBtns[0]).toBeDisabled();
    expect(upBtns[1]).not.toBeDisabled();
  });

  it('disables all actions when disabled=true', () => {
    render(<ItemList items={items} disabled />);
    expect(screen.getAllByLabelText(/Remove item/i)[0]).toBeDisabled();
    expect(screen.getAllByText(/Replace/i)[0]).toBeDisabled();
  });

  it('marks custom items with a custom chip', () => {
    render(<ItemList items={items} />);
    expect(screen.getByText(/custom/i)).toBeInTheDocument();
  });
});
