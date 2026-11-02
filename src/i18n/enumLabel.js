/**
 * Backend enums (use_case, session status, ...) arrive as snake_case codes and
 * were being printed raw — "hiring support validated blueprint" showed up
 * verbatim on cards, dropdowns and tables in every language.
 *
 * Look the code up in the glossary namespace instead, falling back to the
 * humanised code so a missing key degrades to today's behaviour rather than
 * rendering an empty string.
 */

export function snakeToCamel(value) {
  return String(value).replace(/_([a-z0-9])/g, (_, c) => c.toUpperCase());
}

/**
 * Codes arrive in whatever case the producing engine used — role_fit returns
 * "High", the session API returns "not_started", governance returns
 * "MV_CLEAN". Glossary keys are camelCase off a lowercase code, so normalise
 * before looking up.
 */
export function toGlossaryKey(code) {
  // Codes arrive snake_cased ("not_started"), SHOUTED ("HIGH") or
  // space-separated ("Senior Manager"); normalise all three to camelCase.
  // Display values can also carry "&" or "-" ("Education & Training",
  // "Role-Fit"): "&" reads as "and" and other punctuation separates words, so
  // they reach their keys (educationAndTraining, roleFit) instead of falling
  // back to English.
  const words = String(code)
    .trim()
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9_]+/g, " ")
    .trim()
    .replace(/\s+/g, "_");
  return snakeToCamel(words);
}

/**
 * Some payloads carry a display string where a code is expected — the report
 * composer sends layer_a.purpose as "Developmental Feedback", not
 * "developmental". Map the known display forms back onto their codes so the
 * glossary lookup still succeeds.
 */
const DISPLAY_TO_CODE = {
  "developmental feedback": "developmental",
  "selection support": "selection_support",
  "talent advisory": "talent_advisory",
  "high-consequence assessment": "high_consequence",
  "research and validation": "research",
};

/**
 * @param {Function} t       i18next `t` (its instance must have `glossary` loaded)
 * @param {string}   group   glossary sub-object, e.g. "useCase" | "sessionStatus"
 * @param {string}   code    raw backend enum value, or a known display string
 */
export function glossaryLabel(t, group, code) {
  return nsLabel(t, "glossary", group, code);
}

/**
 * Same lookup against any namespace — job level and job family live under
 * `admin:contextForm.*`, not the glossary. An unknown value passes through
 * unchanged, which is what free-text fields (job family) need.
 *
 * @param {Function} t     i18next `t` with the namespace loaded
 * @param {string}   ns    namespace, e.g. "glossary" | "admin"
 * @param {string}   group key prefix, e.g. "useCase" | "contextForm.jobLevel"
 * @param {string}   code  raw backend value, or a known display string
 */
export function nsLabel(t, ns, group, code) {
  if (!code) return "";
  const normalised = DISPLAY_TO_CODE[String(code).trim().toLowerCase()] ?? code;
  const key = toGlossaryKey(normalised);
  // Nothing key-like left (e.g. a job family typed in Arabic): show it as typed
  if (!key) return String(code);
  return t(`${ns}:${group}.${key}`, {
    defaultValue: String(code).replace(/_/g, " "),
  });
}
