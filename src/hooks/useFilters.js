import { useCallback, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

/**
 * URL-synced filter + sort state for a collection page.
 *
 * @param {object}  opts
 * @param {object}  opts.defaults  - { key: defaultValue } for every control. MUST be a
 *                                    stable reference (define as a module-level const).
 * @param {object} [opts.paramMap] - { controlKey: serverQueryParamName } for server-side pages.
 * @param {string} [opts.prefix]   - namespace for the query params (lets two FilterBars
 *                                    coexist on one page, e.g. prefix "items" -> "items.q").
 *
 * URL is the single source of truth, so back/forward/refresh all restore state.
 */
export function useFilters({ defaults, paramMap = {}, prefix = '' } = {}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const pk = useCallback((k) => (prefix ? `${prefix}.${k}` : k), [prefix]);

  const values = useMemo(() => {
    const v = { ...defaults };
    for (const k of Object.keys(defaults)) {
      const p = searchParams.get(pk(k));
      if (p !== null) v[k] = p;
    }
    return v;
  }, [searchParams, defaults, pk]);

  const set = useCallback((key, value, { replace = false } = {}) => {
    setSearchParams((prev) => {
      const sp = new URLSearchParams(prev);
      if (value == null || value === '' || value === defaults[key]) sp.delete(pk(key));
      else sp.set(pk(key), String(value));
      return sp;
    }, { replace });
  }, [setSearchParams, defaults, pk]);

  const clearOne = useCallback((key) => set(key, defaults[key]), [set, defaults]);

  // Optional `keys` limits the reset to a subset (one URL update, so two scoped
  // FilterBars on a page don't clobber each other). Non-array args (e.g. a click
  // event when passed straight to onClick) reset everything.
  const reset = useCallback((keys) => {
    const targets = Array.isArray(keys) ? keys : Object.keys(defaults);
    setSearchParams((prev) => {
      const sp = new URLSearchParams(prev);
      for (const k of targets) sp.delete(pk(k));
      return sp;
    });
  }, [setSearchParams, defaults, pk]);

  const isActive = useMemo(
    () => Object.keys(defaults).some((k) => k !== 'sort' && values[k] !== defaults[k]),
    [values, defaults]
  );

  // Server query params: ONLY keys declared in paramMap. Keys absent from
  // paramMap are client-only (e.g. a free-text search the backend can't filter)
  // and are intentionally excluded so they don't trigger server refetches.
  const params = useMemo(() => {
    const out = {};
    for (const k of Object.keys(paramMap)) {
      const v = values[k];
      if (v == null || v === '' || v === defaults[k]) continue;
      out[paramMap[k]] = v;
    }
    return out;
  }, [values, defaults, paramMap]);

  // A stable serialization of the server params. Its VALUE only changes when the
  // server-param content changes, so a page can use it as a refetch dependency
  // (`useEffect(refetch, [filters.paramsKey])`) without refetching when an
  // unrelated client-only filter (search, sort) changes.
  const paramsKey = useMemo(() => JSON.stringify(params), [params]);

  return { values, set, clearOne, reset, isActive, params, paramsKey };
}
