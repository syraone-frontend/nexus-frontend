import { useState, useEffect } from 'react';
import api from '@/services/api';

const GOLD = '#2DB4A5';
const JOB_LEVELS = [
  { value: 'all_levels', label: 'All Levels' },
  { value: 'professional_plus', label: 'Professional+' },
  { value: 'manager_plus', label: 'Manager+' },
  { value: 'senior_plus', label: 'Senior+' },
];
const USE_CASES = [
  { value: 'developmental', label: 'Developmental' },
  { value: 'hiring_support_validated_blueprint', label: 'Hiring Support' },
];
const STATUS_COLORS = { STRONG: '#22c55e', SUFFICIENT: '#3b82f6', MIN_PARTIAL: '#f59e0b', UNDERCOVERED: '#ef4444' };

export default function AssessmentAgent() {
  const [issueTags, setIssueTags] = useState([]);
  const [form, setForm] = useState({
    candidate_name: '', candidate_email: '', gender: 'male', age: '',
    role_title: '', job_level: 'all_levels', use_case: 'developmental',
    issue_tags: [], issue_free_text: '',
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [assigning, setAssigning] = useState(false);
  const [error, setError] = useState(null);
  const [assigned, setAssigned] = useState(null);

  useEffect(() => {
    api.get('/assessment-agent/issue-tags').then(r => setIssueTags(r.data.tags)).catch(() => {});
  }, []);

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
      setError(err.response?.data?.detail || 'Failed to create assessment');
    }
    setLoading(false);
  };

  const handleAssign = async () => {
    if (!result) return;
    setAssigning(true); setError(null);
    try {
      const res = await api.post(`/assessment-agent/assign/${result.form_id}`, { candidate_email: form.candidate_email });
      setAssigned(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to assign');
    }
    setAssigning(false);
  };

  const inp = { width: '100%', padding: '8px 12px', borderRadius: 6, background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', color: '#e2e8f0', fontSize: 14, outline: 'none' };
  const lbl = { display: 'block', marginBottom: 4, color: '#94a3b8', fontSize: 13, fontWeight: 500 };

  return (
    <div style={{ padding: '32px 40px', maxWidth: 1200 }}>
      <h1 style={{ fontSize: 24, fontWeight: 700, color: '#f1f5f9', marginBottom: 4 }}>Assessment Agent</h1>
      <p style={{ color: '#64748b', fontSize: 14, marginBottom: 32 }}>Create a personalized assessment. The agent selects optimal questions from 543 items across 34 dimensions.</p>

      {!result ? (
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 24, maxWidth: 800 }}>
          <div><label style={lbl}>Candidate Name</label><input style={inp} value={form.candidate_name} onChange={e => handleChange('candidate_name', e.target.value)} placeholder="Mohamed Youssef" /></div>
          <div><label style={lbl}>Candidate Email</label><input style={inp} value={form.candidate_email} onChange={e => handleChange('candidate_email', e.target.value)} placeholder="candidate@company.com" /></div>
          <div><label style={lbl}>Gender</label><select style={inp} value={form.gender} onChange={e => handleChange('gender', e.target.value)}><option value="male">Male</option><option value="female">Female</option></select></div>
          <div><label style={lbl}>Age</label><input style={inp} type="number" value={form.age} onChange={e => handleChange('age', e.target.value)} placeholder="30" /></div>
          <div><label style={lbl}>Role Title</label><input style={inp} value={form.role_title} onChange={e => handleChange('role_title', e.target.value)} placeholder="Sales Manager" /></div>
          <div><label style={lbl}>Job Level</label><select style={inp} value={form.job_level} onChange={e => handleChange('job_level', e.target.value)}>{JOB_LEVELS.map(l => <option key={l.value} value={l.value}>{l.label}</option>)}</select></div>
          <div style={{ gridColumn: 'span 2' }}><label style={lbl}>Use Case</label><select style={inp} value={form.use_case} onChange={e => handleChange('use_case', e.target.value)}>{USE_CASES.map(u => <option key={u.value} value={u.value}>{u.label}</option>)}</select></div>
          <div style={{ gridColumn: 'span 2' }}>
            <label style={lbl}>Issues / Concerns</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 12 }}>
              {issueTags.map(tag => (
                <button key={tag.key} onClick={() => toggleTag(tag.key)} style={{
                  padding: '6px 14px', borderRadius: 20, fontSize: 13, cursor: 'pointer',
                  border: form.issue_tags.includes(tag.key) ? `1px solid ${GOLD}` : '1px solid rgba(255,255,255,0.1)',
                  background: form.issue_tags.includes(tag.key) ? 'rgba(45,180,165,0.15)' : 'rgba(255,255,255,0.03)',
                  color: form.issue_tags.includes(tag.key) ? GOLD : '#94a3b8',
                }}>{tag.label}</button>
              ))}
            </div>
            <input style={inp} value={form.issue_free_text} onChange={e => handleChange('issue_free_text', e.target.value)} placeholder="Additional context: e.g., struggles with team conflict under pressure" />
          </div>
          <div style={{ gridColumn: 'span 2', marginTop: 8 }}>
            <button onClick={handleCreate} disabled={loading || !form.candidate_name || !form.role_title} style={{
              padding: '10px 28px', borderRadius: 8, fontWeight: 600, fontSize: 14, cursor: 'pointer',
              background: GOLD, color: 'var(--surface-base)', border: 'none', opacity: loading || !form.candidate_name || !form.role_title ? 0.5 : 1,
            }}>{loading ? 'Creating Assessment...' : 'Generate Assessment'}</button>
          </div>
          {error && <div style={{ gridColumn: 'span 2', color: '#ef4444', fontSize: 13, padding: 12, background: 'rgba(239,68,68,0.1)', borderRadius: 8 }}>{error}</div>}
        </div>
      ) : (
        <div>
          <div style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 12, padding: 24, marginBottom: 24, border: '1px solid rgba(255,255,255,0.06)' }}>
            <h2 style={{ fontSize: 18, fontWeight: 600, color: '#f1f5f9', marginBottom: 16 }}>Coverage Report</h2>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16, marginBottom: 20 }}>
              {[{ label: 'Total Items', value: result.coverage_report.total_items }, { label: 'Behavioral', value: result.coverage_report.behavioral_count }, { label: 'Cognitive', value: result.coverage_report.cognitive_count }, { label: 'Stop Reason', value: result.coverage_report.stop_reason?.replace(/_/g, ' ') }].map(m => (
                <div key={m.label} style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 8, padding: 16, textAlign: 'center' }}>
                  <div style={{ color: '#64748b', fontSize: 12, marginBottom: 4 }}>{m.label}</div>
                  <div style={{ color: '#f1f5f9', fontSize: 20, fontWeight: 700 }}>{m.value}</div>
                </div>
              ))}
            </div>
            <h3 style={{ fontSize: 14, fontWeight: 600, color: '#94a3b8', marginBottom: 12 }}>Dimension Coverage (34 dimensions)</h3>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(200px, 1fr))', gap: 8 }}>
              {Object.entries(result.coverage_report.dimensions || {}).sort(([,a],[,b]) => b.effective_signals - a.effective_signals).map(([dimId, dim]) => (
                <div key={dimId} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 10px', borderRadius: 6, background: 'rgba(255,255,255,0.02)' }}>
                  <span style={{ color: '#94a3b8', fontSize: 12, fontFamily: 'monospace', minWidth: 52 }}>{dimId}</span>
                  <div style={{ flex: 1, height: 6, borderRadius: 3, background: 'rgba(255,255,255,0.05)' }}>
                    <div style={{ width: `${Math.min(100, (dim.effective_signals / 8) * 100)}%`, height: '100%', borderRadius: 3, background: STATUS_COLORS[dim.coverage_status] || '#64748b' }} />
                  </div>
                  <span style={{ fontSize: 11, color: STATUS_COLORS[dim.coverage_status], fontWeight: 600, minWidth: 24, textAlign: 'right' }}>{dim.effective_signals.toFixed(1)}</span>
                </div>
              ))}
            </div>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
            {[{ title: 'By Domain', data: result.items_summary?.by_domain }, { title: 'By Method', data: result.items_summary?.by_method }].map(({ title, data }) => (
              <div key={title} style={{ background: 'rgba(255,255,255,0.03)', borderRadius: 12, padding: 20, border: '1px solid rgba(255,255,255,0.06)' }}>
                <h3 style={{ fontSize: 14, fontWeight: 600, color: '#94a3b8', marginBottom: 12 }}>{title}</h3>
                {Object.entries(data || {}).map(([k, v]) => (
                  <div key={k} style={{ display: 'flex', justifyContent: 'space-between', padding: '4px 0', color: '#e2e8f0', fontSize: 13 }}>
                    <span>{k.replace(/_/g, ' ')}</span><span style={{ fontWeight: 600 }}>{v}</span>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 12 }}>
            <button onClick={handleAssign} disabled={assigning || assigned} style={{
              padding: '10px 28px', borderRadius: 8, fontWeight: 600, fontSize: 14, cursor: 'pointer',
              background: GOLD, color: 'var(--surface-base)', border: 'none', opacity: assigning || assigned ? 0.5 : 1,
            }}>{assigned ? `Assigned (Session: ${assigned.session_id.slice(0,8)}...)` : assigning ? 'Assigning...' : 'Approve & Assign to Candidate'}</button>
            <button onClick={() => { setResult(null); setAssigned(null); }} style={{ padding: '10px 28px', borderRadius: 8, fontWeight: 600, fontSize: 14, cursor: 'pointer', background: 'rgba(255,255,255,0.05)', color: '#94a3b8', border: '1px solid rgba(255,255,255,0.1)' }}>Regenerate</button>
            <button onClick={() => { setResult(null); setAssigned(null); setForm({ candidate_name: '', candidate_email: '', gender: 'male', age: '', role_title: '', job_level: 'all_levels', use_case: 'developmental', issue_tags: [], issue_free_text: '' }); }} style={{ padding: '10px 28px', borderRadius: 8, fontWeight: 600, fontSize: 14, cursor: 'pointer', background: 'rgba(255,255,255,0.05)', color: '#94a3b8', border: '1px solid rgba(255,255,255,0.1)' }}>New Assessment</button>
          </div>
          {error && <div style={{ color: '#ef4444', fontSize: 13, padding: 12, background: 'rgba(239,68,68,0.1)', borderRadius: 8, marginTop: 12 }}>{error}</div>}
        </div>
      )}
    </div>
  );
}
