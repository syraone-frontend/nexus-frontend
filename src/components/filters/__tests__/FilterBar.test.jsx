import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
import FilterBar from '../FilterBar';

const SCHEMA = [
  { type: 'search', key: 'search', placeholderKey: 'ph' },
  { type: 'segmented', key: 'status', labelKey: 'st.label', allValue: 'all', options: [
      { value: 'all', i18nKey: 'st.all' }, { value: 'completed', i18nKey: 'st.completed' } ] },
  { type: 'sort', key: 'sort', labelKey: 'sort', options: [
      { value: 'newest', i18nKey: 'srt.newest' }, { value: 'name', i18nKey: 'srt.name' } ] },
];

// FilterBar references its own chrome via the explicit `common:` namespace.
const DICT = { ph: 'Search…', 'st.label': 'Status', 'st.all': 'All', 'st.completed': 'Completed',
  sort: 'Sort', 'srt.newest': 'Newest', 'srt.name': 'Name', 'common:filters.active': 'Active',
  'common:filters.clearAll': 'Clear all', 'common:filters.removeFilter': 'Remove filter',
  'common:filters.searchLabel': 'Search', 'common:filters.showing': 'Showing 1 of 3' };
const BUNDLES = { 'common:filters.date': { label: 'Created', any: 'Any time', d1: 'Last 24 hours', d7: 'Last 7 days', d30: 'Last 30 days' } };
const t = (k, opts) => (opts?.returnObjects ? BUNDLES[k] : (DICT[k] ?? k));

function makeFilters(values) {
  return { values, set: vi.fn(), clearOne: vi.fn(), reset: vi.fn(),
    isActive: values.status !== 'all' || values.search !== '' };
}

describe('FilterBar', () => {
  it('renders controls and the count', () => {
    render(<FilterBar schema={SCHEMA} filters={makeFilters({ search: '', status: 'all', sort: 'newest' })} t={t} shown={1} total={3} />);
    expect(screen.getByPlaceholderText('Search…')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Completed' })).toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 3')).toBeInTheDocument();
  });
  it('still shows the count when there is a search but NO sort control (regression)', () => {
    // The two-tier layout once nested the count inside the sort block, so pages
    // with search but no sort (Notifications, Analytics items, Blueprints) lost it.
    const noSort = [
      { type: 'search', key: 'search', placeholderKey: 'ph' },
      { type: 'select', key: 'kind', labelKey: 'k.label', allValue: 'all', options: [{ value: 'all', i18nKey: 'k.all' }] },
    ];
    render(<FilterBar schema={noSort} filters={makeFilters({ search: '', kind: 'all' })} t={t} shown={1} total={3} />);
    expect(screen.getByPlaceholderText('Search…')).toBeInTheDocument();
    expect(screen.getByText('Showing 1 of 3')).toBeInTheDocument();
  });
  it('omits the count when total is not provided', () => {
    const searchOnly = [{ type: 'search', key: 'search', placeholderKey: 'ph' }];
    render(<FilterBar schema={searchOnly} filters={makeFilters({ search: '' })} t={t} shown={undefined} total={undefined} />);
    expect(screen.queryByText(/Showing/)).not.toBeInTheDocument();
  });
  it('shows a chip for an active filter and removing it calls clearOne', () => {
    const f = makeFilters({ search: '', status: 'completed', sort: 'newest' });
    render(<FilterBar schema={SCHEMA} filters={f} t={t} shown={1} total={3} />);
    // "Completed" appears both as a segment button and as the active chip's value;
    // scope the assertion to the chips region to target the chip specifically.
    const chipsRegion = document.querySelector('[data-slot="active-chips"]');
    expect(within(chipsRegion).getByText('Completed')).toBeInTheDocument();
    expect(within(chipsRegion).getByText('Status')).toBeInTheDocument(); // mono eyebrow label preserved
    fireEvent.click(screen.getByRole('button', { name: 'Remove filter' }));
    expect(f.clearOne).toHaveBeenCalledWith('status');
  });
  it('renders a dateRange chip with the resolved preset label (not the raw key)', () => {
    const dateSchema = [{ type: 'dateRange', key: 'date', labelsKey: 'common:filters.date', allValue: 'any' }];
    const f = makeFilters({ date: 'd7' });
    render(<FilterBar schema={dateSchema} filters={f} t={t} shown={1} total={3} />);
    const chipsRegion = document.querySelector('[data-slot="active-chips"]');
    expect(within(chipsRegion).getByText('Last 7 days')).toBeInTheDocument();
    expect(within(chipsRegion).getByText('Created')).toBeInTheDocument();
    expect(within(chipsRegion).queryByText('d7')).not.toBeInTheDocument();
  });
  it('renders a toggle control and a chip when it is on', () => {
    const toggleSchema = [{ type: 'toggle', key: 'unread', labelKey: 'unread.label', allValue: '' }];
    const dict = { 'unread.label': 'Unread only', 'common:filters.active': 'Active', 'common:filters.clearAll': 'Clear all', 'common:filters.removeFilter': 'Remove filter' };
    const tt = (k) => dict[k] ?? k;
    const f = { values: { unread: 'true' }, set: vi.fn(), clearOne: vi.fn(), reset: vi.fn(), isActive: true };
    render(<FilterBar schema={toggleSchema} filters={f} t={tt} shown={1} total={3} />);
    expect(screen.getByRole('switch', { name: /unread only/i })).toBeInTheDocument();
    const chips = document.querySelector('[data-slot="active-chips"]');
    expect(within(chips).getByText('Unread only')).toBeInTheDocument();
  });
});
