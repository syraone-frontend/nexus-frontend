// src/constants/filterOptions.js
// Shared option-value constants for FilterBar schemas across pages.

// The non-"any" completion-ratio bands; pages prepend their own "any" option.
export const COMPLETION_BUCKETS = ['zero', 'low', 'mid', 'done'];

// [backend use_case value, glossary camelCase key]. Single source of truth so
// use-case filter labels never drift from the glossary.
export const USE_CASES = [
  ['developmental', 'developmental'],
  ['hiring_support_validated_blueprint', 'hiringSupportValidatedBlueprint'],
  ['selection_support', 'selectionSupport'],
  ['coaching', 'coaching'],
  ['self_reflection', 'selfReflection'],
  ['succession_planning', 'successionPlanning'],
  ['team_development', 'teamDevelopment'],
  ['promotion_readiness', 'promotionReadiness'],
  ['onboarding', 'onboarding'],
];

/** FilterBar select options for use_case, with a leading "any" option.
 *  Named build* (not use*) so eslint's rules-of-hooks doesn't mistake it for a hook. */
export function buildUseCaseOptions(anyI18nKey) {
  return [
    { value: 'any', i18nKey: anyI18nKey },
    ...USE_CASES.map(([value, key]) => ({ value, i18nKey: `glossary:useCase.${key}` })),
  ];
}
