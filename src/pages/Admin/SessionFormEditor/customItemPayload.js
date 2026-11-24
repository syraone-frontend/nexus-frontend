export const OPTION_KEYS = ['option_a', 'option_b', 'option_c', 'option_d', 'option_e'];
// The backend scores `keyed_answer` as a letter, not an option key
const KEY_LETTER = { option_a: 'A', option_b: 'B', option_c: 'C', option_d: 'D', option_e: 'E' };

/** Domain code of a canonical dimension id ('D2-AR' -> 'D2'). */
export const domainOfDimension = (id) => String(id || '').split('-')[0];

/**
 * Request body for POST /session-forms/{id}/custom-items.
 * Blank options are dropped (the backend rejects empty strings), the keyed
 * answer is sent as a letter, and `module` is the dimension's own domain,
 * which the backend requires.
 */
export function buildCustomItemPayload({ stem, options, keyedAnswer, reverseScored, dimensionId }) {
  const responseOptions = Object.fromEntries(
    OPTION_KEYS.map((k) => [k, String(options?.[k] ?? '').trim()]).filter(([, v]) => v),
  );
  return {
    stem: stem.trim(),
    response_options: responseOptions,
    scoring: {
      keyed_answer: responseOptions[keyedAnswer] ? KEY_LETTER[keyedAnswer] : null,
      reverse_scored: reverseScored,
    },
    dimension_id: dimensionId,
    module: domainOfDimension(dimensionId),
  };
}
