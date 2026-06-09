// Canonical 34-dimension catalog for the blueprint editor (5 domains, D1–D5).
// Labels resolve via glossary at render time: t(`glossary:dimension.name.${nameKey}`).
// `id` is the canonical backend dimension code; `domain` keys map to
// `admin:blueprint.editor.domains.*`.
export const DIMENSIONS = [
  { id: 'D1-CE', nameKey: 'd1Ce', domain: 'D1 Personality' },
  { id: 'D1-EO', nameKey: 'd1Eo', domain: 'D1 Personality' },
  { id: 'D1-ES', nameKey: 'd1Es', domain: 'D1 Personality' },
  { id: 'D1-IN', nameKey: 'd1In', domain: 'D1 Personality' },
  { id: 'D1-IO', nameKey: 'd1Io', domain: 'D1 Personality' },
  { id: 'D1-SA', nameKey: 'd1Sa', domain: 'D1 Personality' },
  { id: 'D2-AR', nameKey: 'd2Ar', domain: 'D2 Cognitive' },
  { id: 'D2-DC', nameKey: 'd2Dc', domain: 'D2 Cognitive' },
  { id: 'D2-LA', nameKey: 'd2La', domain: 'D2 Cognitive' },
  { id: 'D2-NR', nameKey: 'd2Nr', domain: 'D2 Cognitive' },
  { id: 'D2-SST', nameKey: 'd2Sst', domain: 'D2 Cognitive' },
  { id: 'D2-VR', nameKey: 'd2Vr', domain: 'D2 Cognitive' },
  { id: 'D3-AD', nameKey: 'd3Ad', domain: 'D3 Drivers' },
  { id: 'D3-AF', nameKey: 'd3Af', domain: 'D3 Drivers' },
  { id: 'D3-AUD', nameKey: 'd3Aud', domain: 'D3 Drivers' },
  { id: 'D3-ID', nameKey: 'd3Id', domain: 'D3 Drivers' },
  { id: 'D3-LD', nameKey: 'd3Ld', domain: 'D3 Drivers' },
  { id: 'D3-PU', nameKey: 'd3Pu', domain: 'D3 Drivers' },
  { id: 'D3-RO', nameKey: 'd3Ro', domain: 'D3 Drivers' },
  { id: 'D3-SD', nameKey: 'd3Sd', domain: 'D3 Drivers' },
  { id: 'D4-RC', nameKey: 'd4Rc', domain: 'D4 Leadership' },
  { id: 'D4-RM', nameKey: 'd4Rm', domain: 'D4 Leadership' },
  { id: 'D4-SA', nameKey: 'd4Sa', domain: 'D4 Leadership' },
  { id: 'D4-SO', nameKey: 'd4So', domain: 'D4 Leadership' },
  { id: 'D4-SR', nameKey: 'd4Sr', domain: 'D4 Leadership' },
  { id: 'D4-TC', nameKey: 'd4Tc', domain: 'D4 Leadership' },
  { id: 'D5-AD', nameKey: 'd5Ad', domain: 'D5 Workplace' },
  { id: 'D5-CC', nameKey: 'd5Cc', domain: 'D5 Workplace' },
  { id: 'D5-CI', nameKey: 'd5Ci', domain: 'D5 Workplace' },
  { id: 'D5-ED', nameKey: 'd5Ed', domain: 'D5 Workplace' },
  { id: 'D5-JDQ', nameKey: 'd5Jdq', domain: 'D5 Workplace' },
  { id: 'D5-LE', nameKey: 'd5Le', domain: 'D5 Workplace' },
  { id: 'D5-TC', nameKey: 'd5Tc', domain: 'D5 Workplace' },
  { id: 'D5-WS', nameKey: 'd5Ws', domain: 'D5 Workplace' },
];

export const ALL_DIMENSION_IDS = DIMENSIONS.map((d) => d.id);

// Domain groups in canonical order (for the dimension-selection render).
export const DOMAIN_GROUPS = [
  { domain: 'D1 Personality', i18nKey: 'd1Personality' },
  { domain: 'D2 Cognitive', i18nKey: 'd2Cognitive' },
  { domain: 'D3 Drivers', i18nKey: 'd3Drivers' },
  { domain: 'D4 Leadership', i18nKey: 'd4Leadership' },
  { domain: 'D5 Workplace', i18nKey: 'd5Workplace' },
];
