import { describe, it, expect } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useFilters } from '../useFilters';

const DEFAULTS = { search: '', status: 'all', sort: 'newest' };

function setup(initialEntry = '/x') {
  const wrapper = ({ children }) => (
    <MemoryRouter initialEntries={[initialEntry]}>{children}</MemoryRouter>
  );
  return renderHook(
    () => ({ f: useFilters({ defaults: DEFAULTS }), loc: useLocation() }),
    { wrapper }
  );
}

describe('useFilters', () => {
  it('starts at defaults with a clean URL', () => {
    const { result } = setup('/x');
    expect(result.current.f.values).toEqual(DEFAULTS);
    expect(result.current.f.isActive).toBe(false);
    expect(result.current.loc.search).toBe('');
  });

  it('hydrates values from the URL on mount', () => {
    const { result } = setup('/x?status=completed&search=omar');
    expect(result.current.f.values.status).toBe('completed');
    expect(result.current.f.values.search).toBe('omar');
    expect(result.current.f.isActive).toBe(true);
  });

  it('set() writes a non-default value to the URL', () => {
    const { result } = setup('/x');
    act(() => result.current.f.set('status', 'paused'));
    expect(result.current.f.values.status).toBe('paused');
    expect(result.current.loc.search).toContain('status=paused');
  });

  it('setting a value back to its default removes it from the URL', () => {
    const { result } = setup('/x?status=paused');
    act(() => result.current.f.set('status', 'all'));
    expect(result.current.loc.search).not.toContain('status');
  });

  it('clearOne resets a single filter; reset clears all', () => {
    const { result } = setup('/x?status=paused&search=hi');
    act(() => result.current.f.clearOne('status'));
    expect(result.current.f.values.status).toBe('all');
    expect(result.current.f.values.search).toBe('hi');
    act(() => result.current.f.reset());
    expect(result.current.f.values).toEqual(DEFAULTS);
    expect(result.current.loc.search).toBe('');
  });

  it('reset(keys) clears only the given keys in one update', () => {
    const { result } = setup('/x?status=paused&search=hi&sort=oldest');
    act(() => result.current.f.reset(['search', 'sort']));
    expect(result.current.f.values.status).toBe('paused');
    expect(result.current.f.values.search).toBe(DEFAULTS.search);
    expect(result.current.f.values.sort).toBe(DEFAULTS.sort);
  });

  it('isActive ignores the sort key', () => {
    const { result } = setup('/x?sort=oldest');
    expect(result.current.f.values.sort).toBe('oldest');
    expect(result.current.f.isActive).toBe(false);
  });

  it('params maps keys via paramMap and omits defaults', () => {
    const wrapper = ({ children }) => (
      <MemoryRouter initialEntries={['/x?status=completed']}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () => useFilters({ defaults: DEFAULTS, paramMap: { status: 'state' } }),
      { wrapper }
    );
    expect(result.current.params).toEqual({ state: 'completed' });
  });

  it('params includes ONLY paramMap keys (client-only keys excluded)', () => {
    const wrapper = ({ children }) => (
      <MemoryRouter initialEntries={['/x?status=completed&search=omar']}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () => useFilters({ defaults: DEFAULTS, paramMap: { status: 'status' } }),
      { wrapper }
    );
    // `search` is set in the URL but absent from paramMap → not a server param.
    expect(result.current.params).toEqual({ status: 'completed' });
  });

  it('keeps a STABLE paramsKey when only client-only filters change', () => {
    const wrapper = ({ children }) => (
      <MemoryRouter initialEntries={['/x?status=completed']}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () => ({ f: useFilters({ defaults: DEFAULTS, paramMap: { status: 'status' } }), loc: useLocation() }),
      { wrapper }
    );
    const before = result.current.f.paramsKey;
    act(() => result.current.f.set('search', 'omar')); // client-only key
    expect(result.current.f.paramsKey).toBe(before); // unchanged → no server refetch
    act(() => result.current.f.set('status', 'paused')); // server key changes
    expect(result.current.f.paramsKey).not.toBe(before);
    expect(result.current.f.params).toEqual({ status: 'paused' });
  });

  it('namespaces query params with prefix (read + write)', () => {
    const wrapper = ({ children }) => (
      <MemoryRouter initialEntries={['/x?items.status=paused']}>{children}</MemoryRouter>
    );
    const { result } = renderHook(
      () => ({ f: useFilters({ defaults: DEFAULTS, prefix: 'items' }), loc: useLocation() }),
      { wrapper }
    );
    expect(result.current.f.values.status).toBe('paused');
    act(() => result.current.f.set('search', 'omar'));
    expect(result.current.loc.search).toContain('items.search=omar');
    expect(result.current.loc.search).not.toContain('search=omar&'); // not the un-prefixed key
  });
});
