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
function toGlossaryKey(code) {
  return snakeToCamel(String(code).trim().toLowerCase());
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
  if (!code) return "";
  const normalised = DISPLAY_TO_CODE[String(code).trim().toLowerCase()] ?? code;
  return t(`glossary:${group}.${toGlossaryKey(normalised)}`, {
    defaultValue: String(code).replace(/_/g, " "),
  });
}
