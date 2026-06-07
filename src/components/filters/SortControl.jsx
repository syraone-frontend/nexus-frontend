import SelectFilter from './SelectFilter';

/** Sort dropdown. `options` = [{ value, label }]. `allValue` = the default sort (stays neutral). */
export default function SortControl({ label, value, options, onChange, allValue }) {
  return <SelectFilter label={label} value={value} options={options} onChange={onChange} allValue={allValue} />;
}
