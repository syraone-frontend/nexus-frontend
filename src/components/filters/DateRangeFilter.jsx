import SelectFilter from './SelectFilter';

/** Preset date-range dropdown. `labels` = { label, any, d1, d7, d30 }. */
export default function DateRangeFilter({ value, labels, onChange }) {
  const options = [
    { value: 'any', label: labels.any },
    { value: 'd1', label: labels.d1 },
    { value: 'd7', label: labels.d7 },
    { value: 'd30', label: labels.d30 },
  ];
  return <SelectFilter label={labels.label} value={value} options={options} onChange={onChange} allValue="any" />;
}
