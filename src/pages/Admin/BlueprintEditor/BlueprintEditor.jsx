/**
 * BlueprintEditor.jsx
 * Multi-step form for creating / editing role blueprints.
 * Steps: Role Identity -> Outcomes & Tasks -> Evidence Sources ->
 *        Dimensions -> Weights -> Context Flags -> Review & Submit
 */

import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '@/services/api';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';

const JOB_FAMILIES = [
  'Strategy', 'Operations', 'Sales', 'Product', 'Engineering',
  'People', 'Finance', 'Risk', 'General Management', 'Other',
];

const JOB_LEVELS = [
  'IC', 'Professional', 'Manager', 'Senior Manager', 'Director', 'Executive',
];

const DIMENSIONS = [
  { id: 'D1-CE', label: 'Conscientiousness & Execution', domain: 'D1 Personality' },
  { id: 'D1-EO', label: 'Emotional Openness', domain: 'D1 Personality' },
  { id: 'D1-ES', label: 'Emotional Stability', domain: 'D1 Personality' },
  { id: 'D1-IN', label: 'Intellectual Curiosity', domain: 'D1 Personality' },
  { id: 'D1-IO', label: 'Interpersonal Orientation', domain: 'D1 Personality' },
  { id: 'D1-SA', label: 'Self-Assurance', domain: 'D1 Personality' },
  { id: 'D2-AR', label: 'Abstract Reasoning', domain: 'D2 Cognitive' },
  { id: 'D2-DC', label: 'Decision Calibration', domain: 'D2 Cognitive' },
  { id: 'D2-LA', label: 'Learning Agility', domain: 'D2 Cognitive' },
  { id: 'D2-NR', label: 'Numerical Reasoning', domain: 'D2 Cognitive' },
  { id: 'D2-SST', label: 'Systems Thinking', domain: 'D2 Cognitive' },
  { id: 'D2-VR', label: 'Verbal Reasoning', domain: 'D2 Cognitive' },
  { id: 'D4-RC', label: 'Relational Capital', domain: 'D4 Leadership' },
  { id: 'D4-RM', label: 'Resource Management', domain: 'D4 Leadership' },
  { id: 'D4-SA', label: 'Strategic Alignment', domain: 'D4 Leadership' },
  { id: 'D4-SO', label: 'Stakeholder Orientation', domain: 'D4 Leadership' },
  { id: 'D4-SR', label: 'Self-Regulation', domain: 'D4 Leadership' },
  { id: 'D4-TC', label: 'Team Catalysis', domain: 'D4 Leadership' },
];

const STEPS = [
  'Role Identity',
  'Outcomes & Tasks',
  'Evidence Sources',
  'Dimensions',
  'Weights & Targets',
  'Context Flags',
  'Review & Submit',
];

const INITIAL_FORM = {
  blueprint_code: '',
  role_title: '',
  role_level: '',
  job_family: '',
  critical_outcomes: '',
  critical_tasks: '',
  evidence_sources: '',
  confidence_score: '',
  context_flags: {
    regulated: false,
    innovation_heavy: false,
    high_stakes: false,
    customer_facing: false,
  },
  dimensions: {},
};

export default function BlueprintEditor() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEditing = !!id;

  const [step, setStep] = useState(0);
  const [form, setForm] = useState(INITIAL_FORM);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [bqPreview, setBqPreview] = useState(null);

  // Load existing blueprint for editing
  useEffect(() => {
    if (!isEditing) return;
    (async () => {
      try {
        const res = await api.get(`/blueprints/${id}`);
        const bp = res.data;
        const dims = {};
        (bp.dimensions || []).forEach((d) => {
          dims[d.dimension_id] = {
            enabled: !d.excluded,
            weight: d.weight,
            target_level: d.target_level || '',
            rationale: d.rationale || '',
            excluded: d.excluded,
          };
        });
        setForm({
          blueprint_code: bp.blueprint_code,
          role_title: bp.role_title,
          role_level: bp.role_level,
          job_family: bp.job_family,
          critical_outcomes: (bp.critical_outcomes || []).join('\n'),
          critical_tasks: (bp.critical_tasks || []).join('\n'),
          evidence_sources: (bp.evidence_sources || []).join('\n'),
          confidence_score: bp.confidence_score != null ? String(bp.confidence_score) : '',
          context_flags: bp.context_flags || INITIAL_FORM.context_flags,
          dimensions: dims,
        });
      } catch (err) {
        setError('Failed to load blueprint');
      }
    })();
  }, [id]);

  const set = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  const setDim = (dimId, field, val) => {
    setForm((prev) => ({
      ...prev,
      dimensions: {
        ...prev.dimensions,
        [dimId]: {
          ...(prev.dimensions[dimId] || { enabled: false, weight: 1.0, target_level: '', rationale: '', excluded: false }),
          [field]: val,
        },
      },
    }));
  };

  const toggleDim = (dimId) => {
    const current = form.dimensions[dimId];
    if (current?.enabled) {
      setDim(dimId, 'enabled', false);
    } else {
      setDim(dimId, 'enabled', true);
    }
  };

  const buildPayload = () => {
    const lines = (text) => text.split('\n').map((s) => s.trim()).filter(Boolean);
    const dims = Object.entries(form.dimensions)
      .filter(([, v]) => v.enabled)
      .map(([dimId, v]) => ({
        dimension_id: dimId,
        weight: Number(v.weight) || 1.0,
        required: true,
        target_level: v.target_level ? Number(v.target_level) : null,
        rationale: v.rationale || null,
        excluded: false,
      }));

    return {
      blueprint_code: form.blueprint_code,
      role_title: form.role_title,
      role_level: form.role_level,
      job_family: form.job_family,
      critical_outcomes: lines(form.critical_outcomes),
      critical_tasks: lines(form.critical_tasks),
      evidence_sources: lines(form.evidence_sources),
      confidence_score: form.confidence_score ? Number(form.confidence_score) : null,
      context_flags: form.context_flags,
      dimensions: dims,
    };
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    try {
      const payload = buildPayload();
      if (isEditing) {
        await api.put(`/blueprints/${id}`, payload);
      } else {
        await api.post('/blueprints', payload);
      }
      navigate('/admin/blueprints');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to save blueprint');
    } finally {
      setLoading(false);
    }
  };

  const previewBQ = async () => {
    if (!isEditing) return;
    try {
      const res = await api.get(`/blueprints/${id}/quality-score`);
      setBqPreview(res.data);
    } catch {
      // ignore
    }
  };

  const enabledDimCount = Object.values(form.dimensions).filter((d) => d.enabled).length;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          {isEditing ? 'Edit Blueprint' : 'New Role Blueprint'}
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          Step {step + 1} of {STEPS.length}: {STEPS[step]}
        </p>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-1">
        {STEPS.map((label, i) => (
          <button
            key={label}
            onClick={() => setStep(i)}
            className={`flex-1 rounded-full py-1 text-center text-[10px] font-medium transition ${
              i === step
                ? 'bg-gray-900 text-white'
                : i < step
                  ? 'bg-gray-300 text-gray-700'
                  : 'bg-gray-100 text-gray-400'
            }`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      {error && (
        <div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {error}
        </div>
      )}

      <Card>
        <CardContent className="space-y-4 pt-6">
          {/* Step 0: Role Identity */}
          {step === 0 && (
            <>
              <div className="space-y-2">
                <Label>Blueprint Code</Label>
                <Input
                  value={form.blueprint_code}
                  onChange={(e) => set('blueprint_code', e.target.value)}
                  placeholder="e.g. ENG-SR-001"
                  disabled={isEditing}
                />
              </div>
              <div className="space-y-2">
                <Label>Role Title</Label>
                <Input
                  value={form.role_title}
                  onChange={(e) => set('role_title', e.target.value)}
                  placeholder="e.g. Senior Software Engineer"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label>Job Family</Label>
                  <select
                    value={form.job_family}
                    onChange={(e) => set('job_family', e.target.value)}
                    className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-gray-500 focus:outline-none"
                  >
                    <option value="">Select...</option>
                    {JOB_FAMILIES.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <Label>Role Level</Label>
                  <select
                    value={form.role_level}
                    onChange={(e) => set('role_level', e.target.value)}
                    className="w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm shadow-sm focus:border-gray-500 focus:outline-none"
                  >
                    <option value="">Select...</option>
                    {JOB_LEVELS.map((l) => (
                      <option key={l} value={l}>{l}</option>
                    ))}
                  </select>
                </div>
              </div>
            </>
          )}

          {/* Step 1: Outcomes & Tasks */}
          {step === 1 && (
            <>
              <div className="space-y-2">
                <Label>Critical Outcomes</Label>
                <p className="text-xs text-gray-500">One outcome per line. What must this role achieve?</p>
                <textarea
                  value={form.critical_outcomes}
                  onChange={(e) => set('critical_outcomes', e.target.value)}
                  rows={5}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-gray-500 focus:outline-none"
                  placeholder="Deliver high-quality code on schedule&#10;Mentor junior engineers&#10;Drive architectural decisions"
                />
              </div>
              <div className="space-y-2">
                <Label>Critical Tasks (ranked)</Label>
                <p className="text-xs text-gray-500">One task per line, in priority order.</p>
                <textarea
                  value={form.critical_tasks}
                  onChange={(e) => set('critical_tasks', e.target.value)}
                  rows={5}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-gray-500 focus:outline-none"
                  placeholder="Code review&#10;System design&#10;Sprint planning&#10;Technical documentation"
                />
              </div>
            </>
          )}

          {/* Step 2: Evidence Sources */}
          {step === 2 && (
            <>
              <div className="space-y-2">
                <Label>Evidence Sources</Label>
                <p className="text-xs text-gray-500">One source per line. What data informs this blueprint?</p>
                <textarea
                  value={form.evidence_sources}
                  onChange={(e) => set('evidence_sources', e.target.value)}
                  rows={5}
                  className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-gray-500 focus:outline-none"
                  placeholder="360-degree feedback&#10;Technical assessment scores&#10;Performance reviews&#10;SME interviews"
                />
              </div>
              <div className="space-y-2">
                <Label>SME Confidence Score (0-1)</Label>
                <p className="text-xs text-gray-500">How confident are SMEs in this blueprint definition?</p>
                <Input
                  type="number"
                  min="0"
                  max="1"
                  step="0.05"
                  value={form.confidence_score}
                  onChange={(e) => set('confidence_score', e.target.value)}
                  placeholder="0.80"
                />
              </div>
            </>
          )}

          {/* Step 3: Dimension Selection */}
          {step === 3 && (
            <>
              <p className="text-sm text-gray-600">
                Select dimensions relevant to this role. {enabledDimCount} selected.
              </p>
              <div className="space-y-4">
                {['D1 Personality', 'D2 Cognitive', 'D4 Leadership'].map((domain) => (
                  <div key={domain}>
                    <h3 className="mb-2 text-sm font-semibold text-gray-700">{domain}</h3>
                    <div className="grid grid-cols-2 gap-2">
                      {DIMENSIONS.filter((d) => d.domain === domain).map((dim) => {
                        const checked = form.dimensions[dim.id]?.enabled || false;
                        return (
                          <label
                            key={dim.id}
                            className={`flex cursor-pointer items-center gap-2 rounded-md border p-2.5 text-sm transition ${
                              checked
                                ? 'border-gray-900 bg-gray-50'
                                : 'border-gray-200 hover:border-gray-300'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleDim(dim.id)}
                              className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-500"
                            />
                            <span>
                              <span className="font-mono text-xs text-gray-400">{dim.id}</span>{' '}
                              {dim.label}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Step 4: Weights & Targets */}
          {step === 4 && (
            <>
              <p className="text-sm text-gray-600">
                Set weight, target level, and rationale for each selected dimension.
              </p>
              {Object.entries(form.dimensions)
                .filter(([, v]) => v.enabled)
                .map(([dimId, val]) => {
                  const dimDef = DIMENSIONS.find((d) => d.id === dimId);
                  return (
                    <div key={dimId} className="rounded-md border border-gray-200 p-3 space-y-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-xs text-gray-500">{dimId}</span>
                        <span className="text-sm font-medium">{dimDef?.label}</span>
                      </div>
                      <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1">
                          <Label className="text-xs">Weight</Label>
                          <Input
                            type="number"
                            min="0"
                            max="5"
                            step="0.1"
                            value={val.weight}
                            onChange={(e) => setDim(dimId, 'weight', e.target.value)}
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Target Level</Label>
                          <Input
                            type="number"
                            min="0"
                            max="5"
                            step="0.1"
                            value={val.target_level}
                            onChange={(e) => setDim(dimId, 'target_level', e.target.value)}
                            placeholder="e.g. 3.5"
                          />
                        </div>
                        <div className="space-y-1">
                          <Label className="text-xs">Rationale</Label>
                          <Input
                            value={val.rationale}
                            onChange={(e) => setDim(dimId, 'rationale', e.target.value)}
                            placeholder="Why this weight?"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              {enabledDimCount === 0 && (
                <p className="text-sm text-gray-400 italic">No dimensions selected. Go back to step 4.</p>
              )}
            </>
          )}

          {/* Step 5: Context Flags */}
          {step === 5 && (
            <>
              <p className="text-sm text-gray-600">Select context flags that apply to this role.</p>
              <div className="space-y-2">
                {[
                  { key: 'regulated', label: 'Regulated Environment' },
                  { key: 'innovation_heavy', label: 'Innovation Heavy' },
                  { key: 'high_stakes', label: 'High Stakes Decisions' },
                  { key: 'customer_facing', label: 'Customer Facing' },
                ].map((flag) => (
                  <label key={flag.key} className="flex items-center gap-2 rounded-md border border-gray-200 p-3 cursor-pointer hover:border-gray-300">
                    <input
                      type="checkbox"
                      checked={form.context_flags[flag.key] || false}
                      onChange={(e) =>
                        set('context_flags', { ...form.context_flags, [flag.key]: e.target.checked })
                      }
                      className="h-4 w-4 rounded border-gray-300 text-gray-900"
                    />
                    <span className="text-sm">{flag.label}</span>
                  </label>
                ))}
              </div>
            </>
          )}

          {/* Step 6: Review & Submit */}
          {step === 6 && (
            <>
              <div className="space-y-3 text-sm">
                <div className="grid grid-cols-2 gap-x-8 gap-y-1">
                  <span className="text-gray-500">Code</span>
                  <span className="font-medium">{form.blueprint_code || '--'}</span>
                  <span className="text-gray-500">Title</span>
                  <span className="font-medium">{form.role_title || '--'}</span>
                  <span className="text-gray-500">Family</span>
                  <span>{form.job_family || '--'}</span>
                  <span className="text-gray-500">Level</span>
                  <span>{form.role_level || '--'}</span>
                  <span className="text-gray-500">Confidence</span>
                  <span>{form.confidence_score || '--'}</span>
                </div>
                <Separator />
                <div>
                  <h4 className="font-medium">Critical Outcomes</h4>
                  <ul className="ml-4 list-disc text-gray-600">
                    {form.critical_outcomes.split('\n').filter(Boolean).map((o, i) => (
                      <li key={i}>{o}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h4 className="font-medium">Critical Tasks</h4>
                  <ol className="ml-4 list-decimal text-gray-600">
                    {form.critical_tasks.split('\n').filter(Boolean).map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ol>
                </div>
                <div>
                  <h4 className="font-medium">Evidence Sources</h4>
                  <ul className="ml-4 list-disc text-gray-600">
                    {form.evidence_sources.split('\n').filter(Boolean).map((s, i) => (
                      <li key={i}>{s}</li>
                    ))}
                  </ul>
                </div>
                <Separator />
                <div>
                  <h4 className="font-medium">Dimensions ({enabledDimCount})</h4>
                  <div className="mt-1 space-y-1">
                    {Object.entries(form.dimensions)
                      .filter(([, v]) => v.enabled)
                      .map(([dimId, v]) => (
                        <div key={dimId} className="flex items-center gap-3 rounded bg-gray-50 px-2 py-1 text-xs">
                          <span className="font-mono font-semibold">{dimId}</span>
                          <span>w={v.weight}</span>
                          {v.target_level && <span>target={v.target_level}</span>}
                          {v.rationale && <span className="text-gray-500 truncate max-w-[200px]">{v.rationale}</span>}
                        </div>
                      ))}
                  </div>
                </div>
                <Separator />
                <div>
                  <h4 className="font-medium">Context Flags</h4>
                  <div className="flex flex-wrap gap-2 mt-1">
                    {Object.entries(form.context_flags)
                      .filter(([, v]) => v)
                      .map(([k]) => (
                        <span key={k} className="rounded-full bg-gray-200 px-2 py-0.5 text-xs capitalize">
                          {k.replace('_', ' ')}
                        </span>
                      ))}
                    {Object.values(form.context_flags).every((v) => !v) && (
                      <span className="text-gray-400 text-xs">None selected</span>
                    )}
                  </div>
                </div>
              </div>

              {bqPreview && (
                <div className="mt-4 rounded-md border border-gray-200 bg-gray-50 p-3 space-y-1 text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-medium">BQ Score:</span>
                    <span className="font-bold">{bqPreview.bq_score.toFixed(4)}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                      bqPreview.gate_status === 'operational' ? 'bg-green-100 text-green-800' :
                      bqPreview.gate_status === 'exploratory' ? 'bg-yellow-100 text-yellow-800' :
                      'bg-red-100 text-red-700'
                    }`}>
                      {bqPreview.gate_status}
                    </span>
                  </div>
                  {Object.entries(bqPreview.components).map(([k, v]) => (
                    <div key={k} className="flex justify-between text-xs text-gray-600">
                      <span>{k}</span>
                      <span className="font-mono">{v.toFixed(4)}</span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Navigation */}
      <div className="flex items-center justify-between">
        <Button
          variant="outline"
          onClick={() => step > 0 ? setStep(step - 1) : navigate('/admin/blueprints')}
        >
          {step === 0 ? 'Cancel' : 'Back'}
        </Button>
        <div className="flex gap-2">
          {step === 6 && isEditing && (
            <Button variant="outline" onClick={previewBQ}>
              Preview BQ
            </Button>
          )}
          {step < STEPS.length - 1 ? (
            <Button onClick={() => setStep(step + 1)}>
              Next
            </Button>
          ) : (
            <Button onClick={handleSubmit} disabled={loading}>
              {loading ? 'Saving...' : isEditing ? 'Update Blueprint' : 'Create Blueprint'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
