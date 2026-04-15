import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getSessionForm,
  addBankItem,
  removeItem,
  reorderItem,
  authorCustomItem,
  updateDomainConfig,
} from '@/api/sessionForms';
import ItemList from './ItemList';
import AddFromBankDialog from './AddFromBankDialog';
import CustomItemAuthor from './CustomItemAuthor';
import DomainConfigCard from './DomainConfigCard';
import './SessionFormEditor.css';

const MODULES = ['D1', 'D2', 'D3', 'D4', 'D5'];

function StatusBadge({ status }) {
  const s = (status || 'draft').toLowerCase();
  return (
    <span className={`sfe-status-badge sfe-status-badge--${s}`}>{s}</span>
  );
}

export default function SessionFormEditor() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedModule, setExpandedModule] = useState(null);
  const [showBank, setShowBank] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [replaceTarget, setReplaceTarget] = useState(null);

  const refetch = useCallback(async () => {
    if (!id) return;
    try {
      const data = await getSessionForm(id);
      setBundle(data);
      setError(null);
    } catch (e) {
      setError(e?.message || 'Failed to load session form.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    setLoading(true);
    refetch();
  }, [refetch]);

  const items = bundle?.items || [];
  const isLocked = (bundle?.status || '').toLowerCase() === 'locked';
  const targetCounts = bundle?.target_counts || {};
  const domainTimers = bundle?.domain_timers || {};
  const coverageGaps = Array.isArray(bundle?.coverage_gaps)
    ? bundle.coverage_gaps
    : [];

  // Group items by module
  const grouped = useMemo(() => {
    const g = {};
    for (const m of MODULES) g[m] = [];
    for (const it of items) {
      const m = it.module || 'D1';
      if (!g[m]) g[m] = [];
      g[m].push(it);
    }
    for (const m of Object.keys(g)) {
      g[m].sort(
        (a, b) => (a.sequence_order ?? 0) - (b.sequence_order ?? 0)
      );
    }
    return g;
  }, [items]);

  // The domains we want to show as cards: union of MODULES that either have
  // items or have a target_count entry (so newly-seeded forms surface empty
  // domains too when the admin grew them via the config).
  const cardModules = useMemo(() => {
    const seen = new Set();
    for (const m of MODULES) {
      if (grouped[m].length > 0 || targetCounts[m] !== undefined) {
        seen.add(m);
      }
    }
    // Fall back to showing all five when no config data is available so the
    // admin can grow any domain from zero.
    if (seen.size === 0) return MODULES;
    return MODULES.filter((m) => seen.has(m));
  }, [grouped, targetCounts]);

  const totals = useMemo(() => {
    const totalQuestions = items.length;
    const totalSeconds = MODULES.reduce(
      (acc, m) => acc + (Number(domainTimers[m]) || 0),
      0
    );
    return {
      totalQuestions,
      totalMinutes: Math.round(totalSeconds / 60),
    };
  }, [items.length, domainTimers]);

  const handleDomainConfigChange = async (module, patch) => {
    if (isLocked) return;
    try {
      await updateDomainConfig(id, { module, ...patch });
      await refetch();
    } catch (e) {
      setError(e?.message || 'Failed to update domain configuration.');
    }
  };

  const handleRemove = async (item) => {
    if (isLocked) return;
    await removeItem(id, item.id);
    await refetch();
  };

  const handleMove = async (item, direction) => {
    if (isLocked) return;
    const list = grouped[item.module] || [];
    const idx = list.findIndex((x) => x.id === item.id);
    const swapIdx = idx + direction;
    if (swapIdx < 0 || swapIdx >= list.length) return;
    const target = list[swapIdx];
    const newOrder = target.sequence_order ?? swapIdx;
    await reorderItem(id, item.id, {
      sequence_order: newOrder,
      module: item.module,
    });
    await refetch();
  };

  const handleReplace = (item) => {
    setReplaceTarget(item);
    setShowBank(true);
  };

  const handleAddBankRows = async (rows) => {
    if (replaceTarget) {
      try {
        await removeItem(id, replaceTarget.id);
      } catch {
        /* ignore */
      }
    }
    for (const row of rows) {
      try {
        await addBankItem(id, row.item_id, row.module);
      } catch {
        /* swallow per-row to allow partial success */
      }
    }
    setReplaceTarget(null);
    await refetch();
  };

  const handleCustomSubmit = async (payload) => {
    await authorCustomItem(id, payload);
    await refetch();
  };

  const handleProceed = () => {
    navigate(`/admin/sessions?session_form_id=${encodeURIComponent(id)}`);
  };

  if (loading) {
    return (
      <div className="sfe-shell">
        <div className="sfe-loading">Loading session form…</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="sfe-shell">
        <div className="sfe-error">{error}</div>
      </div>
    );
  }

  if (!bundle) {
    return (
      <div className="sfe-shell">
        <div className="sfe-error">Session form not found.</div>
      </div>
    );
  }

  const totalCount = items.length;
  const blueprintTitle =
    bundle.blueprint_title || bundle.blueprint_name || bundle.blueprint_id || '';

  return (
    <div className="sfe-shell">
      {/* Header */}
      <div className="sfe-header">
        <div className="sfe-header-meta">
          <h1 className="sfe-name">{bundle.name || 'Untitled session form'}</h1>
          <div className="sfe-subline">
            <span className="sfe-subline-blueprint">
              Blueprint: {blueprintTitle || '—'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{totalCount} items</span>
            <span aria-hidden="true">·</span>
            <StatusBadge status={bundle.status} />
          </div>
        </div>
      </div>

      {/* Locked banner */}
      {isLocked && (
        <div className="sfe-locked-banner" role="status">
          This form is locked and assigned. No further edits.
        </div>
      )}

      {/* Coverage gap warning — surfaced when the clone-from-blueprint
          seeder could not satisfy one or more required blueprint dimensions
          from the bank. Role-Fit scoring silently drops under-covered
          dimensions, so we surface this prominently. */}
      {coverageGaps.length > 0 && (
        <div
          className="sfe-coverage-gap-banner"
          role="alert"
          data-testid="sfe-coverage-gap-banner"
        >
          <div className="sfe-coverage-gap-banner-head">
            <span className="sfe-coverage-gap-banner-icon" aria-hidden="true">
              !
            </span>
            <div className="sfe-coverage-gap-banner-msg">
              <strong>
                This assessment is missing items for {coverageGaps.length}{' '}
                required dimension{coverageGaps.length === 1 ? '' : 's'}.
              </strong>
              <span>
                {' '}
                Role-Fit accuracy will be reduced. Review the gaps below.
              </span>
            </div>
          </div>
          <table
            className="sfe-coverage-gap-table"
            data-testid="sfe-coverage-gap-table"
          >
            <thead>
              <tr>
                <th>Dimension</th>
                <th>Requested</th>
                <th>Actual</th>
                <th>Reason</th>
              </tr>
            </thead>
            <tbody>
              {coverageGaps.map((g) => (
                <tr key={g.dimension_id}>
                  <td>{g.dimension_id}</td>
                  <td>{g.requested}</td>
                  <td>{g.actual}</td>
                  <td>{g.reason || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Domain configuration cards */}
      <div className="sfe-domain-config-header">
        <span className="sfe-domain-config-header-title">
          Per-domain configuration
        </span>
        <div
          className="sfe-domain-config-totals"
          data-testid="sfe-domain-totals"
        >
          <span className="sfe-domain-config-total">
            <strong>{totals.totalQuestions}</strong>questions
          </span>
          <span className="sfe-domain-config-total">
            <strong>{totals.totalMinutes}</strong>min total
          </span>
        </div>
      </div>

      <div className="sfe-domain-config-grid">
        {cardModules.map((m) => {
          const moduleItems = grouped[m] || [];
          const expanded = expandedModule === m;
          return (
            <React.Fragment key={m}>
              <DomainConfigCard
                module={m}
                count={
                  targetCounts[m] !== undefined
                    ? Number(targetCounts[m])
                    : moduleItems.length
                }
                timeSeconds={Number(domainTimers[m]) || 0}
                disabled={isLocked}
                onChange={(patch) => handleDomainConfigChange(m, patch)}
                expanded={expanded}
                onToggle={() =>
                  setExpandedModule((prev) => (prev === m ? null : m))
                }
              />
            </React.Fragment>
          );
        })}
      </div>

      {/* Expanded item list for the active card */}
      {expandedModule && (
        <div
          className="sfe-expanded-items"
          data-testid={`sfe-expanded-${expandedModule}`}
        >
          {(grouped[expandedModule] || []).length === 0 ? (
            <div className="sfe-empty">
              <h3 className="sfe-empty-title">
                No items in {expandedModule} yet
              </h3>
              <p className="sfe-empty-desc">
                Add questions from the bank or write a custom question.
              </p>
              <div className="sfe-empty-actions">
                <button
                  type="button"
                  className="sfe-btn sfe-btn--primary"
                  disabled={isLocked}
                  onClick={() => setShowBank(true)}
                >
                  Add from bank
                </button>
                <button
                  type="button"
                  className="sfe-btn"
                  disabled={isLocked}
                  onClick={() => setShowCustom(true)}
                >
                  Write custom question
                </button>
              </div>
            </div>
          ) : (
            <ItemList
              items={grouped[expandedModule] || []}
              disabled={isLocked}
              onRemove={handleRemove}
              onMove={handleMove}
              onReplace={handleReplace}
            />
          )}
        </div>
      )}

      {/* Empty-state when the form has zero items and no targets set yet */}
      {totalCount === 0 && cardModules.length === 0 && (
        <div className="sfe-empty">
          <h3 className="sfe-empty-title">No items yet</h3>
          <p className="sfe-empty-desc">
            Start by adding items from the bank or write a custom question.
          </p>
          <div className="sfe-empty-actions">
            <button
              type="button"
              className="sfe-btn sfe-btn--primary"
              disabled={isLocked}
              onClick={() => setShowBank(true)}
            >
              Add from bank
            </button>
            <button
              type="button"
              className="sfe-btn"
              disabled={isLocked}
              onClick={() => setShowCustom(true)}
            >
              Write custom question
            </button>
          </div>
        </div>
      )}

      {/* Footer */}
      <div className="sfe-footer">
        <div className="sfe-footer-actions">
          <button
            type="button"
            className="sfe-btn"
            disabled={isLocked}
            onClick={() => {
              setReplaceTarget(null);
              setShowBank(true);
            }}
          >
            Add from bank
          </button>
          <button
            type="button"
            className="sfe-btn"
            disabled={isLocked}
            onClick={() => setShowCustom(true)}
          >
            Write custom question
          </button>
        </div>
        <button
          type="button"
          className="sfe-btn sfe-btn--primary"
          disabled={totalCount === 0}
          onClick={handleProceed}
          data-testid="sfe-assign-btn"
        >
          Assign to candidate
        </button>
      </div>

      {/* Dialogs */}
      <AddFromBankDialog
        open={showBank}
        defaultModule={expandedModule || cardModules[0] || 'D1'}
        onClose={() => {
          setShowBank(false);
          setReplaceTarget(null);
        }}
        onAdd={handleAddBankRows}
      />
      <CustomItemAuthor
        open={showCustom}
        defaultModule={expandedModule || cardModules[0] || 'D1'}
        onClose={() => setShowCustom(false)}
        onSubmit={handleCustomSubmit}
      />
    </div>
  );
}
