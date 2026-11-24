import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuth } from '@/hooks/useAuth';
import {
  getSessionForm,
  addBankItem,
  removeItem,
  reorderItem,
  authorCustomItem,
  updateDomainConfig,
  replaceItem,
} from '@/api/sessionForms';
import ItemList from './ItemList';
import AddFromBankDialog from './AddFromBankDialog';
import CustomItemAuthor from './CustomItemAuthor';
import DomainConfigCard from './DomainConfigCard';
import './SessionFormEditor.css';

const MODULES = ['D1', 'D2', 'D3', 'D4', 'D5'];

function StatusBadge({ status }) {
  const { t } = useTranslation('admin');
  const s = (status || 'draft').toLowerCase();
  // Best-effort lookup; falls back to raw status string for unknown values
  const label = t(`sessionFormEditor.status.${s}`, { defaultValue: s });
  return (
    <span className={`sfe-status-badge sfe-status-badge--${s}`}>{label}</span>
  );
}

export default function SessionFormEditor() {
  const { t } = useTranslation('admin');
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const canEditItems = user?.role !== 'assessor';

  const [bundle, setBundle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [expandedModule, setExpandedModule] = useState(null);
  const [showBank, setShowBank] = useState(false);
  const [showCustom, setShowCustom] = useState(false);
  const [replaceMsg, setReplaceMsg] = useState(null);

  const refetch = useCallback(async () => {
    if (!id) return;
    try {
      const data = await getSessionForm(id);
      setBundle(data);
      setError(null);
    } catch (e) {
      setError(e?.message || t('sessionFormEditor.loadFailed'));
    } finally {
      setLoading(false);
    }
  }, [id, t]);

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

  const cardModules = useMemo(() => {
    const seen = new Set();
    for (const m of MODULES) {
      if (grouped[m].length > 0 || targetCounts[m] !== undefined) {
        seen.add(m);
      }
    }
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
      setError(e?.message || t('sessionFormEditor.domainConfig.updateFailed'));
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

  const handleReplace = async (item) => {
    setReplaceMsg(null);
    try {
      await replaceItem(id, item.id);
      await refetch();
    } catch (err) {
      if (err?.response?.status === 409) {
        setReplaceMsg(
          t('sessionFormEditor.replaceNoAlternative', {
            defaultValue: 'No other question available for this dimension.',
          })
        );
      } else {
        setReplaceMsg(
          t('sessionFormEditor.replaceFailed', {
            defaultValue: 'Could not replace the question. Please try again.',
          })
        );
      }
    }
  };

  const handleAddBankRows = async (rows) => {
    for (const row of rows) {
      try {
        await addBankItem(id, row.item_id, row.module);
      } catch {
        /* swallow per-row to allow partial success */
      }
    }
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
        <div className="sfe-loading">{t('sessionFormEditor.loading')}</div>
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
        <div className="sfe-error">{t('sessionFormEditor.notFound')}</div>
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
          <h1 className="sfe-name">{bundle.name || t('sessionFormEditor.untitled')}</h1>
          <div className="sfe-subline">
            <span className="sfe-subline-blueprint">
              {t('sessionFormEditor.blueprintLabel', { title: blueprintTitle || t('sessionFormEditor.missingValueDash') })}
            </span>
            <span aria-hidden="true">·</span>
            <span>{t('sessionFormEditor.itemsCount', { count: totalCount })}</span>
            <span aria-hidden="true">·</span>
            <StatusBadge status={bundle.status} />
          </div>
        </div>
      </div>

      {/* Locked banner */}
      {isLocked && (
        <div className="sfe-locked-banner" role="status">
          {t('sessionFormEditor.lockedBanner')}
        </div>
      )}

      {/* Replace result message */}
      {replaceMsg && (
        <div className="sfe-locked-banner" role="status">
          {replaceMsg}
        </div>
      )}

      {/* Coverage gap warning */}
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
                {t('sessionFormEditor.coverageGap.message', { count: coverageGaps.length })}
              </strong>
              <span> {t('sessionFormEditor.coverageGap.advisory')}</span>
            </div>
          </div>
          <table
            className="sfe-coverage-gap-table"
            data-testid="sfe-coverage-gap-table"
          >
            <thead>
              <tr>
                <th>{t('sessionFormEditor.coverageGap.table.dimension')}</th>
                <th>{t('sessionFormEditor.coverageGap.table.requested')}</th>
                <th>{t('sessionFormEditor.coverageGap.table.actual')}</th>
                <th>{t('sessionFormEditor.coverageGap.table.reason')}</th>
              </tr>
            </thead>
            <tbody>
              {coverageGaps.map((g) => (
                <tr key={g.dimension_id}>
                  <td>{g.dimension_id}</td>
                  <td>{g.requested}</td>
                  <td>{g.actual}</td>
                  <td>{g.reason || t('sessionFormEditor.missingValueDash')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Domain configuration cards */}
      <div className="sfe-domain-config-header">
        <span className="sfe-domain-config-header-title">
          {t('sessionFormEditor.domainConfig.heading')}
        </span>
        <div
          className="sfe-domain-config-totals"
          data-testid="sfe-domain-totals"
        >
          <span className="sfe-domain-config-total">
            <strong>{totals.totalQuestions}</strong>{t('sessionFormEditor.domainConfig.totalQuestions')}
          </span>
          <span className="sfe-domain-config-total">
            <strong>{totals.totalMinutes}</strong>{t('sessionFormEditor.domainConfig.totalMinutes')}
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
                {t('sessionFormEditor.expandedEmpty.title', { module: expandedModule })}
              </h3>
              <p className="sfe-empty-desc">
                {t('sessionFormEditor.expandedEmpty.description')}
              </p>
              {canEditItems ? (
                <div className="sfe-empty-actions">
                  <button
                    type="button"
                    className="sfe-btn sfe-btn--primary"
                    disabled={isLocked}
                    onClick={() => setShowBank(true)}
                  >
                    {t('sessionFormEditor.actions.addFromBank')}
                  </button>
                  <button
                    type="button"
                    className="sfe-btn"
                    disabled={isLocked}
                    onClick={() => setShowCustom(true)}
                  >
                    {t('sessionFormEditor.actions.writeCustom')}
                  </button>
                </div>
              ) : (
                <p className="sfe-empty-desc">
                  {t('sessionFormEditor.assessorAutoNote', {
                    defaultValue: 'Items are generated automatically from the role blueprint.',
                  })}
                </p>
              )}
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
          <h3 className="sfe-empty-title">{t('sessionFormEditor.empty.title')}</h3>
          <p className="sfe-empty-desc">
            {t('sessionFormEditor.empty.description')}
          </p>
          {canEditItems ? (
            <div className="sfe-empty-actions">
              <button
                type="button"
                className="sfe-btn sfe-btn--primary"
                disabled={isLocked}
                onClick={() => setShowBank(true)}
              >
                {t('sessionFormEditor.actions.addFromBank')}
              </button>
              <button
                type="button"
                className="sfe-btn"
                disabled={isLocked}
                onClick={() => setShowCustom(true)}
              >
                {t('sessionFormEditor.actions.writeCustom')}
              </button>
            </div>
          ) : (
            <p className="sfe-empty-desc">
              {t('sessionFormEditor.assessorAutoNote', {
                defaultValue: 'Items are generated automatically from the role blueprint.',
              })}
            </p>
          )}
        </div>
      )}

      {/* Footer */}
      <div className="sfe-footer">
        {canEditItems && (
          <div className="sfe-footer-actions">
            <button
              type="button"
              className="sfe-btn"
              disabled={isLocked}
              onClick={() => setShowBank(true)}
            >
              {t('sessionFormEditor.actions.addFromBank')}
            </button>
            <button
              type="button"
              className="sfe-btn"
              disabled={isLocked}
              onClick={() => setShowCustom(true)}
            >
              {t('sessionFormEditor.actions.writeCustom')}
            </button>
          </div>
        )}
        <button
          type="button"
          className="sfe-btn sfe-btn--primary"
          disabled={totalCount === 0}
          onClick={handleProceed}
          data-testid="sfe-assign-btn"
        >
          {t('sessionFormEditor.actions.assignToCandidate')}
        </button>
      </div>

      {/* Dialogs */}
      <AddFromBankDialog
        open={showBank}
        defaultModule={expandedModule || cardModules[0] || 'D1'}
        onClose={() => setShowBank(false)}
        onAdd={handleAddBankRows}
      />
      <CustomItemAuthor
        open={showCustom}
        defaultModule={expandedModule || cardModules[0] || 'D1'}
        modules={cardModules}
        onClose={() => setShowCustom(false)}
        onSubmit={handleCustomSubmit}
      />
    </div>
  );
}
