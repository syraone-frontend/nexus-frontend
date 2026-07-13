// Swap an assessment item's English fields for their Arabic (MSA) equivalents
// wherever the API provided them, leaving the rest untouched. Returns a shallow
// copy so the type renderers (LikertItem, CognitiveMCQItem, …) display Arabic
// with no changes. Options ride the same shuffled order; each carries text_ar
// alongside text. When an Arabic field is absent, the English value is kept.
export function localizeItemToArabic(item) {
  const out = { ...item };
  if (item.item_text_ar) out.item_text = item.item_text_ar;
  for (const L of ['a', 'b', 'c', 'd', 'e']) {
    const ar = item[`option_${L}_ar`];
    if (ar) out[`option_${L}`] = ar;
  }
  if (Array.isArray(item.options)) {
    out.options = item.options.map((o) => ({ ...o, text: o.text_ar || o.text }));
  }
  return out;
}
