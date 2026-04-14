import React, { useEffect, useMemo, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getSessionForm,
  addBankItem,
  removeItem,
  reorderItem,
  authorCustomItem,
} from '@/api/sessionForms';
import ItemList from './ItemList';
import AddFromBankDialog from './AddFromBankDialog';
import CustomItemAuthor from './CustomItemAuthor';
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
  const [activeTab, setActiveTab] = useState(null);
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

  // Group items by module → keep only modules with ≥1 item for tabs.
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

  const visibleTabs = useMemo(
    () => MODULES.filter((m) => grouped[m].length > 0),
    [grouped]
  );

  // Initialize active tab once items load
  useEffect(() => {
    if (!activeTab && visibleTabs.length) setActiveTab(visibleTabs[0]);
    if (activeTab && !visibleTabs.includes(activeTab) && visibleTabs.length) {
      setActiveTab(visibleTabs[0]);
    }
  }, [visibleTabs, activeTab]);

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
    // If replacing, remove the target first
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

      {/* Tabs */}
      {visibleTabs.length > 0 && (
        <div className="sfe-tabs" role="tablist">
          {visibleTabs.map((m) => (
            <button
              key={m}
              type="button"
              role="tab"
              aria-selected={activeTab === m}
              className={
                'sfe-tab' + (activeTab === m ? ' sfe-tab--active' : '')
              }
              onClick={() => setActiveTab(m)}
            >
              {m} ({grouped[m].length})
            </button>
          ))}
        </div>
      )}

      {/* Body */}
      {totalCount === 0 ? (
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
      ) : (
        activeTab && (
          <ItemList
            items={grouped[activeTab] || []}
            disabled={isLocked}
            onRemove={handleRemove}
            onMove={handleMove}
            onReplace={handleReplace}
          />
        )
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
        >
          Looks good — proceed to assign
        </button>
      </div>

      {/* Dialogs */}
      <AddFromBankDialog
        open={showBank}
        defaultModule={activeTab || 'D1'}
        onClose={() => {
          setShowBank(false);
          setReplaceTarget(null);
        }}
        onAdd={handleAddBankRows}
      />
      <CustomItemAuthor
        open={showCustom}
        defaultModule={activeTab || 'D1'}
        onClose={() => setShowCustom(false)}
        onSubmit={handleCustomSubmit}
      />
    </div>
  );
}
