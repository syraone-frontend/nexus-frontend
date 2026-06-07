import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Table, TableHeader, TableRow, SortableTableHead } from '../table';

function wrap(ui) { return render(<Table><TableHeader><TableRow>{ui}</TableRow></TableHeader></Table>); }

describe('SortableTableHead', () => {
  it('clicking toggles between the asc and desc sort keys', () => {
    const onSort = vi.fn();
    wrap(<SortableTableHead sortKey="name" currentSort="newest" ascValue="name" descValue="name_desc" onSort={onSort}>Name</SortableTableHead>);
    fireEvent.click(screen.getByRole('button', { name: /Name/ }));
    expect(onSort).toHaveBeenCalledWith('name');
  });
  it('when already ascending, the next click requests descending', () => {
    const onSort = vi.fn();
    wrap(<SortableTableHead sortKey="name" currentSort="name" ascValue="name" descValue="name_desc" onSort={onSort}>Name</SortableTableHead>);
    fireEvent.click(screen.getByRole('button', { name: /Name/ }));
    expect(onSort).toHaveBeenCalledWith('name_desc');
  });
});
