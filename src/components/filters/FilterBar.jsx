import SearchFilter from './SearchFilter';
import SegmentedFilter from './SegmentedFilter';
import SelectFilter from './SelectFilter';
import DateRangeFilter from './DateRangeFilter';
import SortControl from './SortControl';
import ToggleFilter from './ToggleFilter';
import ActiveChips from './ActiveChips';

/** Resolve a schema option list into [{ value, label, color }] via t(). */
function resolveOptions(t, options) {
  return options.map((o) => ({ value: o.value, label: t(o.i18nKey), color: o.color }));
}

/**
 * Declarative filter toolbar.
 * @param {Array}  schema  - control descriptors.
 * @param {object} filters - a useFilters() instance.
 * @param {func}   t       - i18n translate.
 * @param {number} shown   - rows after filtering.
 * @param {number} total   - rows before filtering.
 */
export default function FilterBar({ schema, filters, t, shown, total }) {
  const { values, set, clearOne, reset } = filters;

  const chips = schema
    .filter((s) => s.type !== 'search' && s.type !== 'sort' && s.allValue !== undefined && values[s.key] !== s.allValue)
    .map((s) => {
      // toggle: single-token chip showing the label when on.
      if (s.type === 'toggle') {
        return { key: s.key, label: '', valueLabel: t(s.labelKey) };
      }
      // dateRange carries its labels as an object bundle (labelsKey), not labelKey/options.
      if (s.type === 'dateRange') {
        const labels = t(s.labelsKey, { returnObjects: true });
        return { key: s.key, label: labels.label, valueLabel: labels[values[s.key]] ?? values[s.key] };
      }
      const opts = resolveOptions(t, s.options || []);
      const opt = opts.find((o) => o.value === values[s.key]);
      return { key: s.key, label: t(s.labelKey), valueLabel: opt?.label ?? values[s.key] };
    });
  const searchEntry = schema.find((s) => s.type === 'search');
  if (searchEntry && values[searchEntry.key]) {
    chips.unshift({ key: searchEntry.key, label: t('common:filters.searchLabel'), valueLabel: `"${values[searchEntry.key]}"` });
  }

  return (
    <div className="mb-[18px]">
      <div className="flex gap-3 items-center flex-wrap">
        {schema.map((s) => {
          const val = values[s.key];
          const onChange = (v) => set(s.key, v);
          switch (s.type) {
            case 'search':
              return <SearchFilter key={s.key} value={val} onChange={onChange} placeholder={t(s.placeholderKey)} />;
            case 'segmented':
              return <SegmentedFilter key={s.key} value={val} options={resolveOptions(t, s.options)} onChange={onChange} />;
            case 'select':
            case 'bucket':
              return <SelectFilter key={s.key} label={t(s.labelKey)} value={val} options={resolveOptions(t, s.options)} onChange={onChange} allValue={s.allValue} />;
            case 'dateRange':
              return <DateRangeFilter key={s.key} value={val} labels={t(s.labelsKey, { returnObjects: true })} onChange={onChange} />;
            case 'sort':
              return (
                <div key={s.key} className="ms-auto flex items-center gap-3">
                  <SortControl label={t(s.labelKey)} value={val} options={resolveOptions(t, s.options)} onChange={onChange} allValue={s.allValue} />
                  <span className="font-mono text-[11.5px] text-[var(--text-faint)] whitespace-nowrap">
                    {t('common:filters.showing', { shown, total })}
                  </span>
                </div>
              );
            case 'toggle':
              return <ToggleFilter key={s.key} label={t(s.labelKey)} checked={val === 'true'} onChange={(on) => set(s.key, on ? 'true' : '')} />;
            default:
              return null;
          }
        })}
      </div>
      <ActiveChips
        chips={chips}
        labels={{ active: t('common:filters.active'), clearAll: t('common:filters.clearAll'), remove: t('common:filters.removeFilter') }}
        onRemove={clearOne}
        onClear={reset}
      />
    </div>
  );
}
