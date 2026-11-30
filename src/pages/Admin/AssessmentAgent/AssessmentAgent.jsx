import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import api, { translateError } from '@/lib/http';
import { listUsers, isCandidateUser } from '@/api/users';
import { confirmDialog } from '@/store/confirmStore';
import { glossaryLabel } from '@/i18n/enumLabel';

const JOB_LEVELS = [
  { value: 'all_levels', labelKey: 'allLevels' },
  { value: 'professional_plus', labelKey: 'professionalPlus' },
  { value: 'manager_plus', labelKey: 'managerPlus' },
  { value: 'senior_plus', labelKey: 'seniorPlus' },
];
// PRD §0.4 V1: only these two use cases may be assigned. Older sessions with
// other values still load; they just can't be picked for new work.
const USE_CASES = [
  { value: 'developmental', labelKey: 'developmental' },
  { value: 'hiring_support_validated_blueprint', labelKey: 'hiringSupport' },
];
// Item-bank coverage per dimension: neutral confidence scale for the healthy
// tiers, butter for "needs a look", tomato only for a coverage failure.
const STATUS_COLORS = { STRONG: 'var(--sy-conf-high)', SUFFICIENT: 'var(--sy-conf-mid)', MIN_PARTIAL: 'var(--sy-butter-stroke)', UNDERCOVERED: 'var(--sy-tomato)' };
// Syra controls: ink primary pill, ghost secondary pill.
const INK = { background: 'var(--sy-ink)', color: 'var(--sy-on-ink)', border: '1px solid var(--sy-ink)' };
const GHOST = { background: 'var(--sy-glass)', color: 'var(--sy-text)', border: '1px solid var(--sy-line-2)' };
const PANE = { background: 'var(--sy-glass)', border: '1px solid var(--sy-rim)', boxShadow: 'var(--sy-shadow)' };
const ERROR_BOX = { color: 'var(--sy-bad)', background: 'color-mix(in srgb, var(--sy-tomato) 10%, transparent)', border: '1px solid color-mix(in srgb, var(--sy-tomato) 30%, transparent)', borderRadius: 14 };

export default function AssessmentAgent() {
  const { t } = useTranslation('admin');
  const [issueTags, setIssueTags] = useState([]);
  const [form, setForm] = useState({
    assessment_name: '', candidate_name: '', candidate_email: '', gender: 'male', age: '',
    role_title: '', job_level: 'all_levels', use_case: 'developmental',
    issue_tags: [], issue_free_text: '', force_all_domains: false,
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState(null);
  const [, setAssigned] = useState(null);
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [users, setUsers] = useState([]);
  const [usersLoading, setUsersLoading] = useState(false);
  const [selectedEmails, setSelectedEmails] = useState([]);
  const [assignResults, setAssignResults] = useState([]);
  const [userSearch, setUserSearch] = useState('');
  const [savedList, setSavedList] = useState([]);
  const [saveName, setSaveName] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedMsg, setSavedMsg] = useState(null);
  const [draftList, setDraftList] = useState([]);
  const [draftMsg, setDraftMsg] = useState(null);
  const [savingDraft, setSavingDraft] = useState(false);

  useEffect(() => {
    api.get('/assessment-agent/issue-tags').then(r => setIssueTags(r.data.tags)).catch(() => {});
    api.get('/assessment-agent/saved').then(r => setSavedList(r.data.saved || [])).catch(() => {});
    api.get('/assessment-agent/drafts').then(r => setDraftList(r.data.drafts || [])).catch(() => {});
  }, []);

  useEffect(() => {
    if (result) { setSaveName(prev => prev || form.assessment_name || ''); setSavedMsg(null); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [result]);

  const openAssignModal = async () => {
    setAssignModalOpen(true);
    setAssignResults([]);
    setSelectedEmails([]);
    setUserSearch('');
    setUsersLoading(true);
    try {
      const candidates = (await listUsers()).filter(isCandidateUser);
      setUsers(candidates);
      // Pre-tick the form's candidate only when an account exists — assigning
      // to an unknown address can only fail (CANDIDATE_NOT_FOUND).
      const typed = (form.candidate_email || '').trim().toLowerCase();
      if (typed && candidates.some(u => (u.email || '').toLowerCase() === typed)) setSelectedEmails([typed]);
    } catch {
      setUsers([]);
    }
    setUsersLoading(false);
  };

  const toggleEmail = (email) => {
    const e = email.toLowerCase();
    setSelectedEmails(prev => prev.includes(e) ? prev.filter(x => x !== e) : [...prev, e]);
  };

  const handleAssignMany = async () => {
    if (!result) return;
    const targets = Array.from(new Set(selectedEmails));
    if (targets.length === 0) {
      setError(t('assessmentAgent.errors.selectAtLeastOne'));
      return;
    }
    setAssigning(true); setError(null);
    const results = [];
    for (const email of targets) {
      try {
        const res = await api.post(`/assessment-agent/assign/${result.form_id}`, {
          candidate_email: email,
          role_blueprint_id: result.blueprint_id || null,
          agent_context: result.agent_context || null,
        });
        results.push({ email, ok: true, session_id: res.data.session_id });
      } catch (err) {
        results.push({ email, ok: false, error: translateError(err) });
      }
    }
    setAssignResults(results);
    setAssigned({ session_id: results.find(r => r.ok)?.session_id || '' });
    setAssigning(false);
  };

  const handleChange = (field, value) => setForm(prev => ({ ...prev, [field]: value }));
  const toggleTag = (key) => setForm(prev => ({
    ...prev, issue_tags: prev.issue_tags.includes(key) ? prev.issue_tags.filter(t => t !== key) : [...prev.issue_tags, key],
  }));

  const handleCreate = async () => {
    setLoading(true); setError(null); setResult(null); setAssigned(null);
    try {
      const res = await api.post('/assessment-agent/create', { ...form, age: parseInt(form.age) || 0 });
      setResult(res.data);
    } catch (err) {
      setError(translateError(err));
    }
    setLoading(false);
  };

  const buildRecipe = () => ({
    inputs: {
      role_title: form.role_title, job_level: form.job_level, use_case: form.use_case,
      issue_tags: form.issue_tags, issue_free_text: form.issue_free_text,
      force_all_domains: form.force_all_domains,
    },
    blueprint_id: result?.blueprint_id || null,
    agent_context: result?.agent_context || {},
  });

  const handleSaveForReuse = async () => {
    if (!result) return;
    const name = (saveName || form.assessment_name || '').trim();
    if (!name) { setError(t('assessmentAgent.saved.saveNameRequired')); return; }
    setSaving(true); setError(null);
    try {
      await api.post(`/assessment-agent/save/${result.form_id}`, { name, recipe: buildRecipe() });
      setSavedMsg(t('assessmentAgent.saved.savedConfirm', { name }));
      const r = await api.get('/assessment-agent/saved');
      setSavedList(r.data.saved || []);
    } catch (err) {
      setError(translateError(err));
    }
    setSaving(false);
  };

  const loadSettings = (saved) => {
    const i = saved.recipe?.inputs || {};
    setForm(prev => ({
      ...prev,
      role_title: i.role_title ?? prev.role_title,
      job_level: i.job_level ?? prev.job_level,
      use_case: i.use_case ?? prev.use_case,
      issue_tags: i.issue_tags ?? [],
      issue_free_text: i.issue_free_text ?? '',
      force_all_domains: i.force_all_domains ?? false,
      assessment_name: saved.name,
    }));
  };

  const loadExactQuestions = (saved) => {
    setResult({
      form_id: saved.form_id,
      blueprint_id: saved.recipe?.blueprint_id || '',
      blueprint_auto_generated: false,
      coverage_report: { total_items: saved.item_count, behavioral_count: 0, cognitive_count: 0, stop_reason: '', dimensions: {} },
      items_summary: {},
      agent_context: saved.recipe?.agent_context || {},
    });
    setSavedMsg(null);
    setSaveName(saved.name || '');
    openAssignModal();
  };

  const deleteSaved = async (formId) => {
    if (!(await confirmDialog(t('assessmentAgent.saved.deleteConfirm'), { destructive: true }))) return;
    try {
      await api.delete(`/assessment-agent/saved/${formId}`);
      setSavedList(prev => prev.filter(s => s.form_id !== formId));
    } catch (err) {
      setError(translateError(err));
    }
  };

  const fmtDate = (iso) => {
    if (!iso) return '';
    try { return new Date(iso).toLocaleString(); } catch { return ''; }
  };

  const handleSaveDraft = async () => {
    const name = (form.assessment_name || '').trim() || t('assessmentAgent.draft.untitled');
    setError(null); setSavingDraft(true);
    try {
      await api.post('/assessment-agent/drafts', { name, payload: form });
      setDraftMsg(t('assessmentAgent.draft.savedConfirm', { name }));
      const r = await api.get('/assessment-agent/drafts');
      setDraftList(r.data.drafts || []);
    } catch (err) {
      setError(translateError(err));
    }
    setSavingDraft(false);
  };

  const resumeDraft = (draft) => {
    const p = draft.payload || {};
    setForm(prev => ({ ...prev, ...p }));
    setDraftMsg(null);
  };

  const deleteDraft = async (draftId) => {
    if (!(await confirmDialog(t('assessmentAgent.draft.deleteConfirm'), { destructive: true }))) return;
    try {
      await api.delete(`/assessment-agent/drafts/${draftId}`);
      setDraftList(prev => prev.filter(d => d.draft_id !== draftId));
    } catch (err) {
      setError(translateError(err));
    }
  };

  const inp = { width: '100%', minHeight: 44, padding: '10px 14px', borderRadius: 14, background: 'var(--sy-glass-2)', border: '1px solid var(--sy-line-2)', color: 'var(--sy-text)', fontSize: 14, outline: 'none' };
  const lbl = { display: 'block', marginBottom: 6, color: 'var(--sy-muted)', fontSize: 12.5, fontWeight: 600 };

  const okCount = assignResults.filter(r => r.ok).length;

  return (
    <div style={{ padding: '32px 40px', maxWidth: 1200 }}>
      <h1 style={{ fontSize: 'clamp(28px, 2.6vw, 38px)', fontWeight: 600, letterSpacing: '-0.025em', lineHeight: 1.04, color: 'var(--sy-text)', marginBottom: 6 }}>
        {t('assessmentAgent.title')}
      </h1>
      <p style={{ color: 'var(--sy-muted)', fontSize: 14, marginBottom: 24 }}>
        {t('assessmentAgent.subtitle')}
      </p>

      {!result ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, maxWidth: 800 }}>
          {(draftList.length > 0 || savedList.length > 0) && (
            <div style={{ gridColumn: 'span 2', padding: 18, borderRadius: 22, ...PANE, display: 'flex', flexDirection: 'column', gap: 16 }}>
              {draftList.length > 0 && (
                <div>
                  <label style={lbl}>{t('assessmentAgent.draft.heading')}</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {draftList.map(d => (
                      <div key={d.draft_id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: 1, fontSize: 14, color: 'var(--sy-text)' }}>
                          {d.name} <span style={{ color: 'var(--sy-muted)', fontSize: 12 }}>· {t('assessmentAgent.saved.savedAt', { when: fmtDate(d.created_at) })}</span>
                        </span>
                        <button onClick={() => resumeDraft(d)} style={{ padding: '0 14px', minHeight: 34, borderRadius: 999, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', ...INK }}>
                          {t('assessmentAgent.draft.resume')}
                        </button>
                        <button onClick={() => deleteDraft(d.draft_id)} aria-label={t('assessmentAgent.draft.delete')} style={{ padding: '0 12px', minHeight: 34, borderRadius: 999, fontSize: 12.5, cursor: 'pointer', background: 'transparent', color: 'var(--sy-muted)', border: '1px solid var(--sy-line-2)' }}>
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {savedList.length > 0 && (
                <div>
                  <label style={lbl}>{t('assessmentAgent.saved.groupHeading')}</label>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {savedList.map(s => (
                      <div key={s.form_id} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <span style={{ flex: 1, fontSize: 14, color: 'var(--sy-text)' }}>
                          {s.name} <span style={{ color: 'var(--sy-muted)', fontSize: 12 }}>· {t('assessmentAgent.saved.itemsLabel', { count: s.item_count })} · {t('assessmentAgent.saved.savedAt', { when: fmtDate(s.created_at) })}</span>
                        </span>
                        <button onClick={() => loadExactQuestions(s)} style={{ padding: '0 14px', minHeight: 34, borderRadius: 999, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', ...INK }}>
                          {t('assessmentAgent.saved.useExact')}
                        </button>
                        <Link to={`/admin/forms/${s.form_id}`} style={{ display: 'inline-flex', alignItems: 'center', padding: '0 14px', minHeight: 34, borderRadius: 999, fontSize: 12.5, fontWeight: 600, ...GHOST }}>
                          {t('w3Feed.formPreview.previewLink')}
                        </Link>
                        <button onClick={() => loadSettings(s)} style={{ padding: '0 14px', minHeight: 34, borderRadius: 999, fontSize: 12.5, fontWeight: 600, cursor: 'pointer', ...GHOST }}>
                          {t('assessmentAgent.saved.loadSettings')}
                        </button>
                        <button onClick={() => deleteSaved(s.form_id)} aria-label={t('assessmentAgent.saved.delete')} style={{ padding: '0 12px', minHeight: 34, borderRadius: 999, fontSize: 12.5, cursor: 'pointer', background: 'transparent', color: 'var(--sy-muted)', border: '1px solid var(--sy-line-2)' }}>
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
          <div style={{ gridColumn: 'span 2' }}>
            <label style={lbl}>{t('assessmentAgent.fields.assessmentName')}</label>
            <input style={inp} value={form.assessment_name} onChange={e => handleChange('assessment_name', e.target.value)} placeholder={t('assessmentAgent.fields.assessmentNamePlaceholder')} />
          </div>
          <div>
            <label style={lbl}>{t('assessmentAgent.fields.candidateName')}</label>
            <input style={inp} value={form.candidate_name} onChange={e => handleChange('candidate_name', e.target.value)} placeholder={t('assessmentAgent.fields.candidateNamePlaceholder')} />
          </div>
          <div>
            <label style={lbl}>{t('assessmentAgent.fields.candidateEmail')}</label>
            <input style={inp} value={form.candidate_email} onChange={e => handleChange('candidate_email', e.target.value)} placeholder={t('assessmentAgent.fields.candidateEmailPlaceholder')} />
          </div>
          <div>
            <label style={lbl}>{t('assessmentAgent.fields.gender')}</label>
            <select style={inp} value={form.gender} onChange={e => handleChange('gender', e.target.value)}>
              <option value="male">{t('assessmentAgent.fields.genderMale')}</option>
              <option value="female">{t('assessmentAgent.fields.genderFemale')}</option>
            </select>
          </div>
          <div>
            <label style={lbl}>{t('assessmentAgent.fields.age')}</label>
            <input style={inp} type="number" value={form.age} onChange={e => handleChange('age', e.target.value)} placeholder={t('assessmentAgent.fields.agePlaceholder')} />
          </div>
          <div>
            <label style={lbl}>{t('assessmentAgent.fields.roleTitle')}</label>
            <input style={inp} value={form.role_title} onChange={e => handleChange('role_title', e.target.value)} placeholder={t('assessmentAgent.fields.roleTitlePlaceholder')} />
          </div>
          <div>
            <label style={lbl}>{t('assessmentAgent.fields.jobLevel')}</label>
            <select style={inp} value={form.job_level} onChange={e => handleChange('job_level', e.target.value)}>
              {JOB_LEVELS.map(l => (
                <option key={l.value} value={l.value}>{t(`assessmentAgent.jobLevels.${l.labelKey}`)}</option>
              ))}
            </select>
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label style={lbl}>{t('assessmentAgent.fields.useCase')}</label>
            <select style={inp} value={form.use_case} onChange={e => handleChange('use_case', e.target.value)}>
              {USE_CASES.map(u => (
                <option key={u.value} value={u.value}>{t(`assessmentAgent.useCases.${u.labelKey}`)}</option>
              ))}
            </select>
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label style={lbl}>{t('assessmentAgent.fields.issuesConcerns')}</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {/* TODO(i18n): backend-supplied issue tag labels — leave for a backend i18n pass. */}
              {issueTags.map(tag => (
                <button key={tag.key} onClick={() => toggleTag(tag.key)} style={{
                  padding: '0 14px', minHeight: 30, borderRadius: 999, fontSize: 12.5, fontWeight: 600, cursor: 'pointer',
                  border: form.issue_tags.includes(tag.key) ? '1px solid var(--sy-ink)' : '1px solid var(--sy-line-2)',
                  background: form.issue_tags.includes(tag.key) ? 'var(--sy-ink)' : 'var(--sy-glass-2)',
                  color: form.issue_tags.includes(tag.key) ? 'var(--sy-on-ink)' : 'var(--sy-text)',
                }}>{glossaryLabel(t, 'issueTag', tag.key)}</button>
              ))}
            </div>
            <input style={inp} value={form.issue_free_text} onChange={e => handleChange('issue_free_text', e.target.value)} placeholder={t('assessmentAgent.fields.issueFreeTextPlaceholder')} />
          </div>
          <div style={{ gridColumn: 'span 2' }}>
            <label style={{ display: 'flex', alignItems: 'center', gap: 10, padding: 14, borderRadius: 16, border: '1px solid var(--sy-line)', background: 'var(--sy-well)', cursor: 'pointer' }}>
              <input
                type="checkbox"
                style={{ accentColor: 'var(--sy-ink)', width: 18, height: 18 }}
                checked={form.force_all_domains}
                onChange={(e) => handleChange('force_all_domains', e.target.checked)}
              />
              <div>
                <div style={{ color: 'var(--sy-text)', fontSize: 13, fontWeight: 500 }}>
                  {t('assessmentAgent.fields.forceAllDomainsLabel')}
                </div>
                <div style={{ color: 'var(--sy-muted)', fontSize: 12 }}>
                  {t('assessmentAgent.fields.forceAllDomainsHelp')}
                </div>
              </div>
            </label>
          </div>
          <div style={{ gridColumn: 'span 2', marginTop: 8 }}>
            <button onClick={handleCreate} disabled={loading || !form.candidate_name || !form.role_title} style={{
              padding: '0 24px', minHeight: 42, borderRadius: 999, fontWeight: 600, fontSize: 13.5, cursor: 'pointer',
              ...INK, opacity: loading || !form.candidate_name || !form.role_title ? 0.5 : 1,
            }}>{loading ? t('assessmentAgent.actions.generating') : t('assessmentAgent.actions.generate')}</button>
            <button onClick={handleSaveDraft} disabled={savingDraft} style={{ padding: '0 24px', minHeight: 42, borderRadius: 999, fontWeight: 600, fontSize: 13.5, cursor: 'pointer', ...GHOST, marginInlineStart: 12, opacity: savingDraft ? 0.6 : 1 }}>
              {t('assessmentAgent.draft.saveButton')}
            </button>
            {draftMsg && <div style={{ color: 'var(--sy-good)', fontSize: 13, marginTop: 8, gridColumn: 'span 2' }}>{draftMsg}</div>}
          </div>
          {error && <div style={{ gridColumn: 'span 2', fontSize: 13, padding: 12, ...ERROR_BOX }}>{error}</div>}
        </div>
      ) : (
        <div>
          <div style={{ ...PANE, borderRadius: 26, padding: 22, marginBottom: 16 }}>
            <h2 style={{ fontSize: 19, fontWeight: 600, letterSpacing: '-0.015em', color: 'var(--sy-text)', marginBottom: 14 }}>
              {t('assessmentAgent.coverage.heading')}
            </h2>
            {result.form_id && (
              <Link to={`/admin/forms/${result.form_id}`} style={{ display: 'inline-block', marginBottom: 16, fontSize: 13, fontWeight: 600, color: 'var(--sy-text)', textDecoration: 'underline', textUnderlineOffset: 3 }}>
                {t('w3Feed.formPreview.previewLink')}
              </Link>
            )}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
              {[
                { label: t('assessmentAgent.coverage.totalItems'), value: result.coverage_report.total_items },
                { label: t('assessmentAgent.coverage.behavioral'), value: result.coverage_report.behavioral_count },
                { label: t('assessmentAgent.coverage.cognitive'), value: result.coverage_report.cognitive_count },
                { label: t('assessmentAgent.coverage.stopReason'), value: result.coverage_report.stop_reason?.replace(/_/g, ' ') },
              ].map(m => (
                <div key={m.label} style={{ background: 'var(--sy-well)', borderRadius: 16, padding: 16, textAlign: 'center' }}>
                  <div style={{ color: 'var(--sy-muted)', fontSize: 12.5, fontWeight: 500, marginBottom: 4 }}>{m.label}</div>
                  <div style={{ color: 'var(--sy-text)', fontSize: 21, fontWeight: 600, letterSpacing: '-0.01em', fontVariantNumeric: 'tabular-nums' }}>{m.value}</div>
                </div>
              ))}
            </div>
            <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--sy-muted)', marginBottom: 12 }}>
              {t('assessmentAgent.coverage.dimensionCoverage', { count: Object.keys(result.coverage_report.dimensions || {}).length })}
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
              {/* TODO(i18n): per-dimension coverage rows use backend dim IDs — wire to glossary:dimension.name in a later pass. */}
              {Object.entries(result.coverage_report.dimensions || {}).sort(([,a],[,b]) => b.effective_signals - a.effective_signals).map(([dimId, dim]) => (
                <div key={dimId} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 12px', borderRadius: 12, background: 'var(--sy-well)' }}>
                  <span style={{ color: 'var(--sy-muted)', fontSize: 12, fontWeight: 600, minWidth: 52 }}>{dimId}</span>
                  <div style={{ flex: 1, height: 8, borderRadius: 999, background: 'var(--sy-well)', overflow: 'hidden' }}>
                    <div style={{ width: `${Math.min(100, (dim.effective_signals / 8) * 100)}%`, height: '100%', borderRadius: 999, background: STATUS_COLORS[dim.coverage_status] || 'var(--sy-faint)' }} />
                  </div>
                  <span style={{ fontSize: 12, color: 'var(--sy-text)', fontWeight: 600, minWidth: 24, textAlign: 'end', fontVariantNumeric: 'tabular-nums' }}>{dim.effective_signals.toFixed(1)}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
            {[
              { title: t('assessmentAgent.coverage.byDomain'), data: result.items_summary?.by_domain },
              { title: t('assessmentAgent.coverage.byMethod'), data: result.items_summary?.by_method },
            ].map(({ title, data }) => (
              <div key={title} style={{ ...PANE, borderRadius: 26, padding: 18 }}>
                <h3 style={{ fontSize: 14, fontWeight: 600, color: 'var(--sy-muted)', marginBottom: 12 }}>{title}</h3>
                {/* TODO(i18n): summary keys are backend tokens (snake_case) — humanize via glossary in a later pass. */}
                {Object.entries(data || {}).map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', color: 'var(--sy-text)', fontSize: 13 }}>
                    <span>{k.replace(/_/g, ' ')}</span><span style={{ fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{v}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
            <div style={{ marginTop: 16, padding: 18, borderRadius: 22, ...PANE }}>
              <div style={{ ...lbl, marginBottom: 8 }}>{t('assessmentAgent.saved.saveHeading')}</div>
              {savedMsg ? (
                <div style={{ color: 'var(--sy-good)', fontSize: 13 }}>{savedMsg}</div>
              ) : (
                <div style={{ display: 'flex', gap: 8 }}>
                  <input style={{ ...inp, flex: 1 }} value={saveName}
                    onChange={e => setSaveName(e.target.value)}
                    placeholder={t('assessmentAgent.saved.saveNamePlaceholder')} />
                  <button onClick={handleSaveForReuse} disabled={saving}
                    style={{ padding: '0 20px', minHeight: 42, borderRadius: 999, fontWeight: 600, fontSize: 13.5, cursor: 'pointer', ...INK, opacity: saving ? 0.45 : 1 }}>
                    {saving ? t('assessmentAgent.saved.saving') : t('assessmentAgent.saved.saveButton')}
                  </button>
                </div>
              )}
            </div>
          <div style={{ display: 'flex', gap: 12, marginTop: 16 }}>
            <button onClick={openAssignModal} disabled={assigning} style={{
              padding: '0 24px', minHeight: 42, borderRadius: 999, fontWeight: 600, fontSize: 13.5, cursor: 'pointer',
              ...INK, opacity: assigning ? 0.5 : 1,
            }}>{assignResults.length > 0 ? t('assessmentAgent.actions.assignedToMore', { count: okCount }) : t('assessmentAgent.actions.approveAndAssign')}</button>
            <button onClick={() => { setResult(null); setAssigned(null); }} style={{ padding: '0 24px', minHeight: 42, borderRadius: 999, fontWeight: 600, fontSize: 13.5, cursor: 'pointer', ...GHOST }}>{t('assessmentAgent.actions.regenerate')}</button>
            <button onClick={() => { setResult(null); setAssigned(null); setForm({ assessment_name: '', candidate_name: '', candidate_email: '', gender: 'male', age: '', role_title: '', job_level: 'all_levels', use_case: 'developmental', issue_tags: [], issue_free_text: '', force_all_domains: false }); }} style={{ padding: '0 24px', minHeight: 42, borderRadius: 999, fontWeight: 600, fontSize: 13.5, cursor: 'pointer', ...GHOST }}>{t('assessmentAgent.actions.newAssessment')}</button>
          </div>
          {error && <div style={{ fontSize: 13, padding: 12, ...ERROR_BOX, marginTop: 12 }}>{error}</div>}
        </div>
      )}

      {assignModalOpen && (
        <div onClick={() => !assigning && setAssignModalOpen(false)} style={{
          position: 'fixed', inset: 0, background: 'var(--sy-backdrop)', backdropFilter: 'blur(6px)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', zIndex: 1000,
        }}>
          <div onClick={(e) => e.stopPropagation()} style={{
            background: 'var(--sy-glass-3)', boxShadow: 'var(--sy-shadow-pop)', border: '1px solid var(--sy-rim)',
            borderRadius: 26, padding: 22, width: 560, maxHeight: '85vh', display: 'flex', flexDirection: 'column',
          }}>
            <h2 style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.015em', color: 'var(--sy-text)', marginBottom: 4 }}>
              {t('assessmentAgent.assignModal.heading')}
            </h2>
            <p style={{ color: 'var(--sy-muted)', fontSize: 13, marginBottom: 16 }}>
              {t('assessmentAgent.assignModal.description')}
            </p>

            <div style={{ flex: 1, overflowY: 'auto', marginBottom: 16 }}>
              <label style={{ ...lbl, marginTop: 4 }}>{t('assessmentAgent.assignModal.existingUsers')}</label>
              <input
                style={{ ...inp, marginBottom: 8 }}
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder={t('assessmentAgent.assignModal.searchPlaceholder')}
              />
              {usersLoading ? (
                <div style={{ color: 'var(--sy-muted)', fontSize: 13, padding: 12 }}>
                  {t('assessmentAgent.assignModal.loadingUsers')}
                </div>
              ) : users.length === 0 ? (
                <div style={{ color: 'var(--sy-muted)', fontSize: 13, padding: 12 }}>
                  {t('assessmentAgent.assignModal.noCandidates')}
                </div>
              ) : (
                <div style={{ border: '1px solid var(--sy-line)', borderRadius: 16, maxHeight: 240, overflowY: 'auto' }}>
                  {users
                    .filter(u => {
                      const q = userSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (u.email || '').toLowerCase().includes(q) || (u.full_name || '').toLowerCase().includes(q);
                    })
                    .map(u => {
                    const checked = selectedEmails.includes(u.email.toLowerCase());
                    return (
                      <label key={u.id} style={{
                        display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
                        borderBottom: '1px solid var(--sy-line)', cursor: 'pointer',
                        background: checked ? 'var(--sy-well)' : 'transparent',
                      }}>
                        <input type="checkbox" style={{ accentColor: 'var(--sy-ink)', width: 18, height: 18 }} checked={checked} onChange={() => toggleEmail(u.email)} />
                        <div style={{ flex: 1 }}>
                          <div style={{ color: 'var(--sy-text)', fontSize: 13, fontWeight: 500 }}>{u.full_name || u.email}</div>
                          <div style={{ color: 'var(--sy-muted)', fontSize: 12 }}>{u.email}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              )}

              {assignResults.length > 0 && (
                <div style={{ marginTop: 16 }}>
                  <div style={{ ...lbl }}>{t('assessmentAgent.assignModal.results')}</div>
                  {assignResults.map((r, i) => (
                    <div key={i} style={{
                      fontSize: 12, padding: '6px 12px', borderRadius: 12, marginBottom: 4,
                      background: r.ok ? 'color-mix(in srgb, var(--sy-good) 10%, transparent)' : 'color-mix(in srgb, var(--sy-tomato) 10%, transparent)',
                      color: r.ok ? 'var(--sy-good)' : 'var(--sy-bad)',
                    }}>
                      {r.ok
                        ? t('assessmentAgent.assignModal.resultOk', { email: r.email, sessionId: r.session_id.slice(0, 8) })
                        : t('assessmentAgent.assignModal.resultFail', { email: r.email, error: r.error })}
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
              <button onClick={() => setAssignModalOpen(false)} disabled={assigning} style={{
                padding: '0 18px', minHeight: 42, borderRadius: 999, fontWeight: 600, fontSize: 13.5, cursor: 'pointer',
                ...GHOST,
              }}>{t('assessmentAgent.actions.close')}</button>
              <button onClick={handleAssignMany} disabled={assigning} style={{
                padding: '0 18px', minHeight: 42, borderRadius: 999, fontWeight: 600, fontSize: 13.5, cursor: 'pointer',
                ...INK, opacity: assigning ? 0.5 : 1,
              }}>
                {assigning
                  ? t('assessmentAgent.actions.assigning')
                  : t('assessmentAgent.actions.assignTo', { count: selectedEmails.length })}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
