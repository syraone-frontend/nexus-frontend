/** Preview items grouped by module, in the form's module order. */
export function groupByModule(items, moduleOrder = []) {
  const groups = new Map();
  for (const m of moduleOrder) groups.set(m, []);
  for (const item of items || []) {
    const key = item.module || '—';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  return [...groups.entries()]
    .filter(([, list]) => list.length > 0)
    .map(([module, list]) => [module, [...list].sort((a, b) => (a.sequence_order ?? 0) - (b.sequence_order ?? 0))]);
}
