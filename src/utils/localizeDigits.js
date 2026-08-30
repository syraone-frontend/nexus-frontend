// Arabic-Indic digits (U+0660–U+0669). The sidebar section numbers are literal
// strings ('01'…'07'), so they stayed in Latin digits under an Arabic UI while
// every other number on the page was localized.
const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/**
 * Render a numeric string in the digits of the active language.
 *
 * @param {string|number} value - text whose ASCII digits should be localized
 * @param {string} language - i18n language tag (e.g. 'ar', 'ar-EG', 'en')
 * @returns {string}
 */
export function localizeDigits(value, language) {
  const text = String(value ?? '');
  if (!language || !language.startsWith('ar')) return text;
  return text.replace(/[0-9]/g, (d) => ARABIC_INDIC[Number(d)]);
}

export default localizeDigits;
