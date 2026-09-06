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
 * @param {Function} t       i18next `t` (its instance must have `glossary` loaded)
 * @param {string}   group   glossary sub-object, e.g. "useCase" | "sessionStatus"
 * @param {string}   code    raw backend enum value
 */
export function glossaryLabel(t, group, code) {
  if (!code) return "";
  return t(`glossary:${group}.${snakeToCamel(code)}`, {
    defaultValue: String(code).replace(/_/g, " "),
  });
}
