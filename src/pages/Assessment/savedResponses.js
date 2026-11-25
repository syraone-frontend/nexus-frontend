/** Answers already stored server-side (flagged `answered` by next-module). */
export function savedResponses(items) {
  const out = {};
  for (const it of items) {
    if (it.answered) out[it.item_id] = { saved: true };
  }
  return out;
}

/** The /responses payload: only answers given in this visit. Saved ones are
 * already stored, and re-posting them with a null value would overwrite them. */
export function formatResponses(items, responses) {
  return items
    .map((item, idx) => ({ item, idx, r: responses[item.item_id] }))
    .filter(({ r }) => r && !(r.saved && r.value === undefined))
    .map(({ item, idx, r }) => ({
      item_id: item.item_id,
      response_value: r.value || null,
      response_time_ms: r.response_time_ms || 0,
      sequence_position: idx + 1,
    }));
}
