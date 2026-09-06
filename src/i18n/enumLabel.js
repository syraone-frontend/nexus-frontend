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
 * @param {Function} t       i18next `t` (its instance must have `glossary` loaded)
 * @param {string}   group   glossary sub-object, e.g. "useCase" | "sessionStatus"
 * @param {string}   code    raw backend enum value
 */
export function glossaryLabel(t, group, code) {
  if (!code) return "";
  return t(`glossary:${group}.${toGlossaryKey(code)}`, {
    defaultValue: String(code).replace(/_/g, " "),
  });
}
