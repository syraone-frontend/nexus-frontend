// src/pages/Admin/BlueprintEditor/demandLinks.js
//
// A dimension's `addressed_demands` are POSITIONAL links into the blueprint's
// critical lists: `{ source: 'outcome' | 'task', index }` (the backend also
// accepts the spellings 'outcomes'/'critical_outcomes', 'tasks'/'critical_tasks').
// Every PUT/remix that carries dimensions runs `check_demand_indexes` on the
// backend, and an index past the end of its list is a 422. An entry that is not
// such a dict (legacy plain strings) also fails the `AddressedDemand` schema.
//
// So when an outcome or task is removed (or the lists otherwise change), the
// links have to follow their items: `indexMap` matches old items to new ones,
// `remapDemands` rewrites indexes through those maps, and `pruneDemands` is the
// last safety net before a payload goes out.

const SOURCE_KIND = {
  outcome: 'outcome',
  outcomes: 'outcome',
  critical_outcomes: 'outcome',
  task: 'task',
  tasks: 'task',
  critical_tasks: 'task',
};

/** 'outcome' | 'task' for a well-formed positional link, else null. */
export function demandKind(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d)) return null;
  const kind = SOURCE_KIND[d.source];
  if (!kind || !Number.isInteger(d.index) || d.index < 0) return null;
  return kind;
}

const norm = (x) => String(x ?? '').trim();

/**
 * For each position in `oldList`, its position in `newList`, or -1 if the item
 * is gone. Items are matched by (trimmed) text, same position first. When the
 * lists have the same length, an unmatched item maps to its own position, so
 * editing an item's text in place keeps its links.
 */
export function indexMap(oldList, newList) {
  const o = (Array.isArray(oldList) ? oldList : []).map(norm);
  const n = (Array.isArray(newList) ? newList : []).map(norm);
  const used = new Set();
  const map = o.map(() => -1);
  o.forEach((text, i) => {
    if (i < n.length && n[i] === text) { map[i] = i; used.add(i); }
  });
  o.forEach((text, i) => {
    if (map[i] !== -1) return;
    const j = n.findIndex((t, k) => !used.has(k) && t === text);
    if (j !== -1) { map[i] = j; used.add(j); }
  });
  if (o.length === n.length) {
    o.forEach((_, i) => {
      if (map[i] === -1 && !used.has(i)) { map[i] = i; used.add(i); }
    });
  }
  return map;
}

/**
 * Rewrite link indexes through `maps` ({ outcome?: number[], task?: number[] }
 * from `indexMap`). Links whose item is gone are dropped, malformed entries
 * are dropped, duplicates collapse. A kind with no map keeps its indexes.
 */
export function remapDemands(demands, maps = {}) {
  const out = [];
  const seen = new Set();
  for (const d of Array.isArray(demands) ? demands : []) {
    const kind = demandKind(d);
    if (!kind) continue;
    const map = maps[kind];
    const index = map ? (d.index < map.length ? map[d.index] : -1) : d.index;
    if (index < 0) continue;
    const key = `${kind}:${index}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ ...d, index });
  }
  return out;
}

/** Keep only well-formed links whose index is inside its list. */
export function pruneDemands(demands, outcomeCount, taskCount) {
  const size = { outcome: outcomeCount, task: taskCount };
  return remapDemands(demands).filter((d) => d.index < size[demandKind(d)]);
}
