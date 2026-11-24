// src/pages/Admin/BlueprintEditor/blueprintForm.js
//
// Pure, UI-agnostic core of the blueprint editor.
//
//   parseBlueprint(bp)  : BlueprintResponse  -> editor form state
//   buildPayload(form)  : editor form state  -> BlueprintUpdate payload
//   EVIDENCE_SECTIONS   : declarative config the UI renders intake_evidence from
//
// These bind EXACTLY to the backend shapes in app/schemas/blueprint.py
// (BlueprintResponse / BlueprintUpdate / DimensionResponse / DimensionCreate) and
// to the intake_evidence sub-objects produced by the agent intake pipeline
// (see app/services/agent/mock_client.py CATEGORY_FIXTURES). Keep them defensive:
// the editor must bind without null checks, and a partially-populated or empty
// blueprint must never throw.

import { indexMap, remapDemands, pruneDemands } from './demandLinks';

// ---------------------------------------------------------------------------
// Small pure utilities
// ---------------------------------------------------------------------------

/** A plain object, or `{}` if `v` is null/undefined/not-an-object/array. */
function obj(v) {
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
}

/** A real array, or `[]`. Non-array inputs collapse to empty. */
function arr(v) {
  return Array.isArray(v) ? v : [];
}

/** Coerce to a string, never null/undefined. */
function str(v) {
  return v == null ? '' : String(v);
}

/** Array<string> -> textarea string (one entry per line). */
function joinLines(list) {
  return arr(list)
    .map((x) => str(x))
    .join('\n');
}

/** Textarea string -> trimmed, non-empty Array<string>. */
function splitLines(text) {
  return str(text)
    .split('\n')
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
}

/** Array<string> editable list -> trimmed, non-empty Array<string> for the payload. */
function cleanList(list) {
  return arr(list)
    .map((x) => str(x).trim())
    .filter((s) => s.length > 0);
}

/**
 * Normalize critical_tasks to editable {name, importance} objects.
 * critical_tasks may arrive as structured objects (from intake) or as legacy
 * plain strings. Default importance is 3 (the neutral midpoint of 1-5).
 */
function normalizeTasks(list) {
  return arr(list)
    .map((t) =>
      t && typeof t === 'object'
        ? { name: str(t.name).trim(), importance: Number(t.importance) || 3 }
        : { name: str(t).trim(), importance: 3 },
    )
    .filter((t) => t.name.length > 0);
}

/** Number or null — preserves an unset target_level rather than coercing to 0. */
function numOrNull(v) {
  if (v == null || v === '') return null;
  const n = Number(v);
  return Number.isNaN(n) ? null : n;
}

// ---------------------------------------------------------------------------
// context_flags: the four booleans the editor toggles.
// ---------------------------------------------------------------------------
export const CONTEXT_FLAG_KEYS = [
  'regulated',
  'innovation_heavy',
  'high_stakes',
  'customer_facing',
];

function defaultContextFlags() {
  return {
    regulated: false,
    innovation_heavy: false,
    high_stakes: false,
    customer_facing: false,
  };
}

function parseContextFlags(flags) {
  const src = obj(flags);
  // Preserve any keys the editor does not render (intake writes context_flags as
  // {flags: [...], work_mode: ...}); only normalize the four booleans the UI
  // toggles. Dropping the rest silently wiped intake data on every save.
  const out = { ...defaultContextFlags(), ...src };
  for (const key of CONTEXT_FLAG_KEYS) {
    out[key] = Boolean(src[key]);
  }
  return out;
}

// ---------------------------------------------------------------------------
// EVIDENCE_SECTIONS
//
// Declarative description of every editable intake_evidence category and its
// fields. The UI renders from this; parseBlueprint/buildPayload use it as the
// single source of truth for which keys/types/defaults exist, so adding a field
// here wires it through end-to-end.
//
// Field types:
//   text       single-line string
//   textarea   multi-line string
//   slider     integer 1-5 (has min/max/step)
//   number     free numeric value (nullable)
//   list       editable Array<string>; default []
//   listObj    editable Array<{name, importance}> (critical-task style)
//   boolean    checkbox
//   select     one-of-options string (has `options`)
//
// `i18nKey` points at the admin namespace label; the UI resolves it at render.
// ---------------------------------------------------------------------------
export const EVIDENCE_SECTIONS = [
  {
    key: 'role_identity',
    i18nKey: 'admin:blueprint.editor.evidence.roleIdentity.title',
    fields: [
      { key: 'role_title', type: 'text', i18nKey: 'admin:blueprint.editor.evidence.roleIdentity.roleTitle' },
      { key: 'job_family', type: 'text', i18nKey: 'admin:blueprint.editor.evidence.roleIdentity.jobFamily' },
      { key: 'department', type: 'text', i18nKey: 'admin:blueprint.editor.evidence.roleIdentity.department' },
      { key: 'geography', type: 'text', i18nKey: 'admin:blueprint.editor.evidence.roleIdentity.geography' },
      { key: 'business_unit', type: 'text', i18nKey: 'admin:blueprint.editor.evidence.roleIdentity.businessUnit' },
      { key: 'notes', type: 'textarea', i18nKey: 'admin:blueprint.editor.evidence.roleIdentity.notes' },
    ],
  },
  {
    key: 'job_purpose',
    i18nKey: 'admin:blueprint.editor.evidence.jobPurpose.title',
    fields: [
      { key: 'mission', type: 'textarea', i18nKey: 'admin:blueprint.editor.evidence.jobPurpose.mission' },
      { key: 'expected_outcomes', type: 'list', i18nKey: 'admin:blueprint.editor.evidence.jobPurpose.expectedOutcomes' },
    ],
  },
  {
    key: 'decision_scope',
    i18nKey: 'admin:blueprint.editor.evidence.decisionScope.title',
    fields: [
      { key: 'autonomy_level', type: 'slider', min: 1, max: 5, step: 1, i18nKey: 'admin:blueprint.editor.evidence.decisionScope.autonomyLevel' },
      { key: 'complexity', type: 'slider', min: 1, max: 5, step: 1, i18nKey: 'admin:blueprint.editor.evidence.decisionScope.complexity' },
      { key: 'ambiguity', type: 'slider', min: 1, max: 5, step: 1, i18nKey: 'admin:blueprint.editor.evidence.decisionScope.ambiguity' },
      { key: 'risk', type: 'slider', min: 1, max: 5, step: 1, i18nKey: 'admin:blueprint.editor.evidence.decisionScope.risk' },
      { key: 'notes', type: 'textarea', i18nKey: 'admin:blueprint.editor.evidence.decisionScope.notes' },
    ],
  },
  {
    key: 'stakeholder_environment',
    i18nKey: 'admin:blueprint.editor.evidence.stakeholderEnvironment.title',
    fields: [
      { key: 'internal_stakeholders', type: 'list', i18nKey: 'admin:blueprint.editor.evidence.stakeholderEnvironment.internal' },
      { key: 'external_stakeholders', type: 'list', i18nKey: 'admin:blueprint.editor.evidence.stakeholderEnvironment.external' },
      { key: 'influence_demand', type: 'slider', min: 1, max: 5, step: 1, i18nKey: 'admin:blueprint.editor.evidence.stakeholderEnvironment.influenceDemand' },
      { key: 'conflict_load', type: 'slider', min: 1, max: 5, step: 1, i18nKey: 'admin:blueprint.editor.evidence.stakeholderEnvironment.conflictLoad' },
    ],
  },
  {
    key: 'seniority',
    i18nKey: 'admin:blueprint.editor.evidence.seniority.title',
    fields: [
      { key: 'level', type: 'text', i18nKey: 'admin:blueprint.editor.evidence.seniority.level' },
      { key: 'years_experience_expected', type: 'number', min: 0, i18nKey: 'admin:blueprint.editor.evidence.seniority.yearsExperience' },
    ],
  },
  {
    key: 'context',
    i18nKey: 'admin:blueprint.editor.evidence.context.title',
    fields: [
      {
        key: 'work_mode',
        type: 'select',
        options: ['onsite', 'remote', 'hybrid'],
        i18nKey: 'admin:blueprint.editor.evidence.context.workMode',
      },
      { key: 'flags', type: 'list', i18nKey: 'admin:blueprint.editor.evidence.context.flags' },
    ],
  },
  {
    key: 'success_indicators',
    i18nKey: 'admin:blueprint.editor.evidence.successIndicators.title',
    fields: [
      { key: 'metrics', type: 'list', i18nKey: 'admin:blueprint.editor.evidence.successIndicators.metrics' },
    ],
  },
  {
    key: 'failure_risks',
    i18nKey: 'admin:blueprint.editor.evidence.failureRisks.title',
    fields: [
      { key: 'derailers', type: 'list', i18nKey: 'admin:blueprint.editor.evidence.failureRisks.derailers' },
    ],
  },
  {
    key: 'non_negotiables',
    i18nKey: 'admin:blueprint.editor.evidence.nonNegotiables.title',
    fields: [
      { key: 'requirements', type: 'list', i18nKey: 'admin:blueprint.editor.evidence.nonNegotiables.requirements' },
      { key: 'regulatory', type: 'boolean', i18nKey: 'admin:blueprint.editor.evidence.nonNegotiables.regulatory' },
      { key: 'safety_critical', type: 'boolean', i18nKey: 'admin:blueprint.editor.evidence.nonNegotiables.safetyCritical' },
    ],
  },
];

// ---------------------------------------------------------------------------
// intake_evidence parsing/serialization, driven by EVIDENCE_SECTIONS so the
// shape stays in lockstep with the rendered form.
// ---------------------------------------------------------------------------

/** Bind-safe default value for a single evidence field, by type. */
function defaultFieldValue(field) {
  switch (field.type) {
    case 'list':
      return [];
    case 'listObj':
      return [];
    case 'boolean':
      return false;
    case 'slider':
    case 'number':
      // Numeric fields default to null (unset) so the UI can show a placeholder
      // rather than a misleading concrete value.
      return null;
    case 'text':
    case 'textarea':
    case 'select':
    default:
      return '';
  }
}

/** Read a single field from a raw category object into bind-safe form state. */
function parseField(field, rawCategory) {
  const raw = rawCategory[field.key];
  switch (field.type) {
    case 'list':
      return arr(raw).map((x) => str(x));
    case 'listObj':
      return normalizeTasks(raw);
    case 'boolean':
      return Boolean(raw);
    case 'slider':
    case 'number':
      return numOrNull(raw);
    case 'text':
    case 'textarea':
    case 'select':
    default:
      return raw == null ? '' : str(raw);
  }
}

/** Serialize a single form field back to its payload value. */
function buildField(field, formCategory) {
  const val = formCategory[field.key];
  switch (field.type) {
    case 'list':
      return cleanList(val);
    case 'listObj':
      return normalizeTasks(val);
    case 'boolean':
      return Boolean(val);
    case 'slider':
    case 'number':
      return numOrNull(val);
    case 'text':
    case 'textarea':
    case 'select':
    default:
      return val == null ? '' : str(val);
  }
}

/** BlueprintResponse.intake_evidence -> bind-safe form.intake_evidence. */
function parseEvidence(intakeEvidence) {
  const src = obj(intakeEvidence);
  const out = {};
  for (const section of EVIDENCE_SECTIONS) {
    const rawCategory = obj(src[section.key]);
    const parsed = {};
    for (const field of section.fields) {
      parsed[field.key] =
        rawCategory[field.key] === undefined
          ? defaultFieldValue(field)
          : parseField(field, rawCategory);
    }
    out[section.key] = parsed;
  }
  return out;
}

/**
 * form.intake_evidence -> BlueprintUpdate.intake_evidence.
 *
 * Lossless: starts from `raw` (the original intake_evidence captured at parse
 * time) so categories the editor has NO controls for (e.g. key_duties,
 * _suggestions) survive the save, then overlays the freshly-edited values for
 * the rendered sections. Within each known category it likewise spreads the raw
 * sub-object first, so un-rendered sub-keys are preserved too. Without this,
 * buildEvidence rebuilt from scratch over EVIDENCE_SECTIONS only and silently
 * dropped everything else on every Save.
 */
function buildEvidence(intakeEvidence, raw) {
  const src = obj(intakeEvidence);
  const rawObj = obj(raw);
  const out = { ...rawObj }; // preserve un-rendered top-level categories
  for (const section of EVIDENCE_SECTIONS) {
    const formCategory = obj(src[section.key]);
    const built = { ...obj(rawObj[section.key]) }; // preserve un-rendered sub-keys
    for (const field of section.fields) {
      built[field.key] = buildField(field, formCategory);
    }
    out[section.key] = built;
  }
  return out;
}

// ---------------------------------------------------------------------------
// dimensions
// ---------------------------------------------------------------------------

/** DimensionResponse[] -> editable form dimension rows. */
function parseDimensions(dimensions) {
  return arr(dimensions).map((d) => {
    const row = obj(d);
    return {
      dimension_id: str(row.dimension_id),
      weight: Number(row.weight) || 0,
      required: row.required === undefined ? true : Boolean(row.required),
      excluded: Boolean(row.excluded),
      target_level: numOrNull(row.target_level),
      rationale: row.rationale == null ? '' : str(row.rationale),
      addressed_demands: Array.isArray(row.addressed_demands) ? row.addressed_demands : [],
    };
  });
}

/**
 * form dimension rows -> DimensionCreate-compatible payload rows.
 * `fixDemands` rewrites each row's addressed_demands so they point at the
 * outcomes/tasks actually being sent (see buildPayload).
 */
function buildDimensions(dimensions, fixDemands = (x) => x) {
  return arr(dimensions).map((d) => {
    const row = obj(d);
    return {
      dimension_id: str(row.dimension_id),
      weight: Number(row.weight) || 0,
      required: Boolean(row.required),
      excluded: Boolean(row.excluded),
      target_level: numOrNull(row.target_level),
      rationale: row.rationale == null ? '' : str(row.rationale),
      addressed_demands: fixDemands(Array.isArray(row.addressed_demands) ? row.addressed_demands : []),
    };
  });
}

/** The item texts the stored addressed_demands indexes refer to. */
function demandBase(bp) {
  return {
    outcomes: arr(bp.critical_outcomes).map((x) => str(x)),
    tasks: arr(bp.critical_tasks).map((t) => (t && typeof t === 'object' ? str(t.name) : str(t))),
  };
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Convert a BlueprintResponse into editor form state.
 *
 * Defensive by design: any field may be missing, null, or the wrong type and
 * the returned form is still fully bind-safe — every intake_evidence category
 * is an object, every list field is an array, every scalar is a string/bool.
 *
 * @param {object|null|undefined} bp BlueprintResponse-shaped object
 * @returns {object} editor form state
 */
export function parseBlueprint(bp) {
  const src = obj(bp);
  return {
    role_title: str(src.role_title),
    role_level: str(src.role_level),
    job_family: str(src.job_family), // free-text, preserved verbatim
    critical_outcomes: joinLines(src.critical_outcomes), // newline-joined for a textarea
    critical_tasks: normalizeTasks(src.critical_tasks),
    context_flags: parseContextFlags(src.context_flags),
    intake_evidence: parseEvidence(src.intake_evidence),
    // Stash the original intake_evidence verbatim so buildPayload can preserve
    // categories/sub-keys the editor renders no controls for (see buildEvidence).
    _rawIntakeEvidence: obj(src.intake_evidence),
    // The outcome/task lists the dimensions' addressed_demands indexes point
    // into, as loaded. buildPayload re-maps the links onto the edited lists.
    _demandBase: demandBase(src),
    dimensions: parseDimensions(src.dimensions),
  };
}

/**
 * Convert editor form state into a BlueprintUpdate payload.
 *
 * change_type defaults to 'minor' so edits to a non-draft (approved) blueprint
 * version cleanly rather than mutating in place.
 *
 * @param {object} form editor form state (from parseBlueprint or live edits)
 * @returns {object} BlueprintUpdate-shaped payload
 */
export function buildPayload(form) {
  const f = obj(form);
  const roleTitle = str(f.role_title).trim();
  const jobFamily = str(f.job_family).trim();

  // The role-identity section edits the TOP-LEVEL role_title/job_family, but
  // intake_evidence.role_identity carries shadow copies. Mirror the authoritative
  // top-level values into role_identity on save so the two never diverge.
  const intake_evidence = buildEvidence(f.intake_evidence, f._rawIntakeEvidence);
  intake_evidence.role_identity = {
    ...obj(intake_evidence.role_identity),
    role_title: roleTitle,
    job_family: jobFamily,
  };

  const critical_outcomes = splitLines(f.critical_outcomes);
  const critical_tasks = normalizeTasks(f.critical_tasks); // trims + drops empty names

  // addressed_demands are positional links into the critical lists, and the
  // backend 422s any that point past the end. Follow each link from the list
  // it was loaded against to the list being sent (so deleting an outcome or a
  // task drops its links and shifts the later ones down), then prune anything
  // still out of range or malformed.
  const base = obj(f._demandBase);
  const maps = {};
  if (Array.isArray(base.outcomes)) maps.outcome = indexMap(base.outcomes, critical_outcomes);
  if (Array.isArray(base.tasks)) maps.task = indexMap(base.tasks, critical_tasks.map((t) => t.name));
  const fixDemands = (demands) =>
    pruneDemands(remapDemands(demands, maps), critical_outcomes.length, critical_tasks.length);

  return {
    role_title: roleTitle,
    role_level: str(f.role_level),
    job_family: jobFamily, // free-text, trimmed to match role_title + validation
    critical_outcomes,
    critical_tasks,
    context_flags: parseContextFlags(f.context_flags),
    intake_evidence,
    dimensions: buildDimensions(f.dimensions, fixDemands),
    change_type: 'minor',
  };
}
