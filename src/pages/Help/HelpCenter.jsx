// Help Center — searchable glossary of dimensions + scoring concepts
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import PageHeader from '@/components/common/PageHeader';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';

// Domain group → ordered list of dimensions in that group.
// Each dimension is identified by:
//   - glossaryKey: camelCase key into glossary.json (helpCenterName + definition)
//   - code:        display code shown on the badge (e.g. "D1-CE")
const DIMENSION_GROUPS = [
  {
    domainKey: 'd1',
    items: [
      { glossaryKey: 'd1Ce', code: 'D1-CE' },
      { glossaryKey: 'd1Eo', code: 'D1-EO' },
      { glossaryKey: 'd1Es', code: 'D1-ES' },
      { glossaryKey: 'd1In', code: 'D1-IN' },
      { glossaryKey: 'd1Io', code: 'D1-IO' },
      { glossaryKey: 'd1Sa', code: 'D1-SA' },
    ],
  },
  {
    domainKey: 'd2',
    items: [
      { glossaryKey: 'd2Ar', code: 'D2-AR' },
      { glossaryKey: 'd2Dc', code: 'D2-DC' },
      { glossaryKey: 'd2La', code: 'D2-LA' },
      { glossaryKey: 'd2Nr', code: 'D2-NR' },
      { glossaryKey: 'd2Sst', code: 'D2-SST' },
      { glossaryKey: 'd2Vr', code: 'D2-VR' },
    ],
  },
  {
    domainKey: 'd3',
    items: [
      { glossaryKey: 'd3Ad', code: 'D3-AD' },
      { glossaryKey: 'd3Af', code: 'D3-AF' },
      { glossaryKey: 'd3Aud', code: 'D3-AUD' },
      { glossaryKey: 'd3Id', code: 'D3-ID' },
      { glossaryKey: 'd3Ld', code: 'D3-LD' },
      { glossaryKey: 'd3Pu', code: 'D3-PU' },
      { glossaryKey: 'd3Ro', code: 'D3-RO' },
      { glossaryKey: 'd3Sd', code: 'D3-SD' },
    ],
  },
  {
    domainKey: 'd4',
    items: [
      { glossaryKey: 'd4Rc', code: 'D4-RC' },
      { glossaryKey: 'd4Rm', code: 'D4-RM' },
      { glossaryKey: 'd4Sa', code: 'D4-SA' },
      { glossaryKey: 'd4So', code: 'D4-SO' },
      { glossaryKey: 'd4Sr', code: 'D4-SR' },
      { glossaryKey: 'd4Tc', code: 'D4-TC' },
    ],
  },
  {
    domainKey: 'd5',
    items: [
      { glossaryKey: 'd5Ad', code: 'D5-AD' },
      { glossaryKey: 'd5Cc', code: 'D5-CC' },
      { glossaryKey: 'd5Ci', code: 'D5-CI' },
      { glossaryKey: 'd5Ed', code: 'D5-ED' },
      { glossaryKey: 'd5Jdq', code: 'D5-JDQ' },
      { glossaryKey: 'd5Le', code: 'D5-LE' },
      { glossaryKey: 'd5Tc', code: 'D5-TC' },
      { glossaryKey: 'd5Ws', code: 'D5-WS' },
    ],
  },
  {
    domainKey: 'd6',
    items: [
      { glossaryKey: 'd6Cai', code: 'D6-CAI' },
      { glossaryKey: 'd6Dii', code: 'D6-DII' },
      { glossaryKey: 'd6Afi', code: 'D6-AFI' },
      { glossaryKey: 'd6Ecfi', code: 'D6-ECFI' },
      { glossaryKey: 'd6Sii', code: 'D6-SII' },
      { glossaryKey: 'd6Ddi', code: 'D6-DDI' },
      { glossaryKey: 'd6Pdri', code: 'D6-PDRI' },
      { glossaryKey: 'd6Ecsi', code: 'D6-ECSI' },
    ],
  },
];

const SCORING_CONCEPT_KEYS = [
  'standardizedScore',
  'confidenceBand',
  'strongModerateDeveloping',
  'compositeScore',
  'phiThetaStandardization',
  'ggum',
  'twoPlIrt',
  'blueprintQuality',
  'roleFitScore',
  'visibilityGate',
  'auditCircuitBreaker',
];

function highlight(text, query) {
  if (!query) return text;
  const q = query.toLowerCase();
  const i = text.toLowerCase().indexOf(q);
  if (i === -1) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark style={{ background: 'rgba(245, 158, 11, 0.25)', color: 'var(--text-primary)' }}>{text.slice(i, i + query.length)}</mark>
      {text.slice(i + query.length)}
    </>
  );
}

export default function HelpCenter() {
  const { t } = useTranslation(['admin', 'glossary']);
  const [q, setQ] = useState('');

  // Hydrate dimension groups from the glossary so the rendered list always
  // reflects the localized name + definition.
  const dimensionGroups = useMemo(() => DIMENSION_GROUPS.map((group) => ({
    domainKey: group.domainKey,
    domainLabel: t(`glossary:domainGroup.${group.domainKey}`),
    items: group.items.map(({ glossaryKey, code }) => ({
      glossaryKey,
      code,
      name: t(`glossary:dimension.helpCenterName.${glossaryKey}`),
      definition: t(`glossary:dimension.definition.${glossaryKey}`),
    })),
  })), [t]);

  const scoringConcepts = useMemo(() => SCORING_CONCEPT_KEYS.map((key) => ({
    key,
    title: t(`glossary:scoringConcept.${key}.title`),
    body: t(`glossary:scoringConcept.${key}.body`),
  })), [t]);

  const filteredGroups = useMemo(() => {
    if (!q) return dimensionGroups;
    const ql = q.toLowerCase();
    return dimensionGroups
      .map((group) => ({
        ...group,
        items: group.items.filter(({ name, code, definition }) =>
          name.toLowerCase().includes(ql) ||
          code.toLowerCase().includes(ql) ||
          definition.toLowerCase().includes(ql)
        ),
      }))
      .filter((group) => group.items.length > 0);
  }, [q, dimensionGroups]);

  const filteredConcepts = useMemo(() => {
    if (!q) return scoringConcepts;
    const ql = q.toLowerCase();
    return scoringConcepts.filter(({ title, body }) =>
      title.toLowerCase().includes(ql) || body.toLowerCase().includes(ql)
    );
  }, [q, scoringConcepts]);

  const totalDimMatches = filteredGroups.reduce((a, g) => a + g.items.length, 0);
  const totalConceptMatches = filteredConcepts.length;
  const totalDims = dimensionGroups.reduce((a, g) => a + g.items.length, 0);
  const totalConcepts = scoringConcepts.length;

  return (
    <div className="space-y-8 max-w-5xl">
      <PageHeader
        title={t('admin:helpCenter.heading')}
        subtitle={t('admin:helpCenter.subtitle')}
        glowColor="amber"
      />

      <div className="glass-card p-5">
        <Input
          type="search"
          placeholder={t('admin:helpCenter.search.placeholder', { dims: totalDims, concepts: totalConcepts })}
          value={q}
          onChange={(e) => setQ(e.target.value)}
          className="bg-transparent border-white/[0.08] text-base"
        />
        {q && (
          <p className="text-xs text-[var(--text-faint)] mt-3">
            {t('admin:helpCenter.search.matchSummary', {
              dimMatches: t('admin:helpCenter.search.dimMatches', { count: totalDimMatches }),
              conceptMatches: t('admin:helpCenter.search.conceptMatches', { count: totalConceptMatches }),
              query: q,
            })}
          </p>
        )}
      </div>

      <section>
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">{t('admin:helpCenter.sections.scoringConcepts')}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {filteredConcepts.map(({ key, title, body }) => (
            <Card key={key} className="bg-transparent border-white/[0.08]">
              <CardContent className="p-5 space-y-2">
                <div className="text-sm font-medium text-[var(--text-primary)]">{highlight(title, q)}</div>
                <div className="text-xs text-[var(--text-secondary)] leading-relaxed">{highlight(body, q)}</div>
              </CardContent>
            </Card>
          ))}
          {filteredConcepts.length === 0 && (
            <p className="col-span-full text-xs text-[var(--text-faint)]">{t('admin:helpCenter.empty.noConcepts')}</p>
          )}
        </div>
      </section>

      <section>
        <h2 className="text-sm text-[var(--text-faint)] uppercase tracking-widest mb-4">{t('admin:helpCenter.sections.dimensions')}</h2>
        <div className="space-y-6">
          {filteredGroups.map((group) => (
            <div key={group.domainKey}>
              <h3 className="text-xs text-amber-400 uppercase tracking-[0.18em] mb-3 font-mono">{group.domainLabel}</h3>
              <div className="space-y-2">
                {group.items.map(({ glossaryKey, code, name, definition }) => (
                  <div key={glossaryKey} className="glass-card p-4 flex items-start gap-4">
                    <Badge variant="outline" className="border-white/10 font-mono text-[10px] tracking-wider mt-0.5 shrink-0">{code}</Badge>
                    <div className="flex-1 min-w-0">
                      <div className="text-sm font-medium text-[var(--text-primary)]">{highlight(name, q)}</div>
                      <div className="text-xs text-[var(--text-secondary)] leading-relaxed mt-1">{highlight(definition, q)}</div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {filteredGroups.length === 0 && (
            <p className="text-xs text-[var(--text-faint)]">{t('admin:helpCenter.empty.noDimensions')}</p>
          )}
        </div>
      </section>
    </div>
  );
}
