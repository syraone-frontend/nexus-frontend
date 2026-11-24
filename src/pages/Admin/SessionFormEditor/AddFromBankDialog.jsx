import React, { useEffect, useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import api from '@/lib/http';
import { listItemBanks } from '@/api/itemBanks';

const DOMAINS = ['', 'D1', 'D2', 'D3', 'D4', 'D5'];
const PAGE_SIZE = 25;

/**
 * Item-bank picker dialog. Wraps the item-bank list endpoint in multi-select
 * "picker" mode with an "Add selected" CTA.
 */
export default function AddFromBankDialog({
  open,
  defaultModule = 'D1',
  onClose,
  onAdd,
}) {
  const { t } = useTranslation('admin');
  const [banks, setBanks] = useState([]);
  const [selectedBank, setSelectedBank] = useState('');
  const [items, setItems] = useState([]);
  const [domain, setDomain] = useState(defaultModule || '');
  const [module, setModule] = useState(defaultModule || 'D1');
  const [loading, setLoading] = useState(false);
  const [picked, setPicked] = useState({}); // {item_id: true}
  const [submitting, setSubmitting] = useState(false);

  // Reset picks when dialog closes/reopens
  useEffect(() => {
    if (!open) {
      setPicked({});
    } else {
      setDomain(defaultModule || '');
      setModule(defaultModule || 'D1');
    }
  }, [open, defaultModule]);

  // Load bank list
  useEffect(() => {
    if (!open) return;
    listItemBanks()
      .then((list) => {
        setBanks(list);
        if (list.length && !selectedBank) {
          setSelectedBank(String(list[0].id));
        }
      })
      .catch(() => setBanks([]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const fetchItems = useCallback(async () => {
    if (!selectedBank) return;
    setLoading(true);
    const params = new URLSearchParams();
    if (domain) params.set('domain', domain);
    params.set('limit', String(PAGE_SIZE));
    params.set('offset', '0');
    try {
      const { data } = await api.get(
        `/item-banks/${selectedBank}/items?${params.toString()}`
      );
      setItems(data || []);
    } catch {
      setItems([]);
    } finally {
      setLoading(false);
    }
  }, [selectedBank, domain]);

  useEffect(() => {
    if (open && selectedBank) fetchItems();
  }, [open, selectedBank, domain, fetchItems]);

  if (!open) return null;

  const togglePick = (id) =>
    setPicked((p) => ({ ...p, [id]: !p[id] }));

  const pickedIds = Object.keys(picked).filter((k) => picked[k]);

  const handleAdd = async () => {
    if (!pickedIds.length) return;
    setSubmitting(true);
    try {
      const rows = pickedIds.map((item_id) => ({ item_id, module }));
      await onAdd(rows);
      setPicked({});
      onClose && onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="sfe-dialog-backdrop" role="dialog" aria-modal="true">
      <div className="sfe-dialog">
        <div className="sfe-dialog-header">
          <h3 className="sfe-dialog-title">{t('sessionFormEditor.addBank.title')}</h3>
          <button
            type="button"
            className="sfe-icon-btn"
            onClick={onClose}
            aria-label={t('sessionFormEditor.addBank.closeAriaLabel')}
          >
            ✕
          </button>
        </div>

        <div className="sfe-dialog-body">
          <div className="sfe-bank-filters">
            <div className="sfe-form-row" style={{ marginBottom: 0 }}>
              <span className="sfe-form-label">{t('sessionFormEditor.addBank.bankLabel')}</span>
              <select
                className="sfe-select"
                value={selectedBank}
                onChange={(e) => setSelectedBank(e.target.value)}
              >
                {banks.map((b) => (
                  <option key={b.id} value={String(b.id)}>
                    {b.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="sfe-form-row" style={{ marginBottom: 0 }}>
              <span className="sfe-form-label">{t('sessionFormEditor.addBank.domainFilterLabel')}</span>
              <select
                className="sfe-select"
                value={domain}
                onChange={(e) => setDomain(e.target.value)}
              >
                {DOMAINS.map((d) => (
                  <option key={d || 'all'} value={d}>
                    {d || t('sessionFormEditor.addBank.allDomains')}
                  </option>
                ))}
              </select>
            </div>
            <div className="sfe-form-row" style={{ marginBottom: 0 }}>
              <span className="sfe-form-label">{t('sessionFormEditor.addBank.addToModuleLabel')}</span>
              <select
                className="sfe-select"
                value={module}
                onChange={(e) => setModule(e.target.value)}
              >
                {['D1', 'D2', 'D3', 'D4', 'D5'].map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {loading ? (
            <div className="sfe-loading">{t('sessionFormEditor.addBank.loadingItems')}</div>
          ) : items.length === 0 ? (
            <div className="sfe-loading">{t('sessionFormEditor.addBank.noItems')}</div>
          ) : (
            <div className="sfe-bank-rows">
              {items.map((it) => {
                const id = String(it.id);
                const checked = !!picked[id];
                return (
                  <label key={id} className="sfe-bank-row">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => togglePick(id)}
                      aria-label={t('sessionFormEditor.addBank.pickAriaLabel', { code: it.item_code })}
                    />
                    <span className="sfe-bank-row-code">{it.item_code}</span>
                    <span className="sfe-item-chip">{it.dimension || it.domain}</span>
                    <span className="sfe-bank-row-text" title={it.item_text}>
                      {it.item_text}
                    </span>
                  </label>
                );
              })}
            </div>
          )}
        </div>

        <div className="sfe-dialog-footer">
          <span className="sfe-dialog-count">
            {t('sessionFormEditor.addBank.selectedCount', { count: pickedIds.length })}
          </span>
          <div className="sfe-footer-actions">
            <button type="button" className="sfe-btn" onClick={onClose}>
              {t('sessionFormEditor.addBank.cancel')}
            </button>
            <button
              type="button"
              className="sfe-btn sfe-btn--primary"
              disabled={!pickedIds.length || submitting}
              onClick={handleAdd}
            >
              {submitting ? t('sessionFormEditor.addBank.adding') : t('sessionFormEditor.addBank.addSelected')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
