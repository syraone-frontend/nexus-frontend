import React from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Renders a list of SessionFormItems for a given module/tab.
 * Reorder uses up/down arrow buttons (drag-and-drop deferred per E-8 V1 spec).
 */
export default function ItemList({
  items = [],
  disabled = false,
  onRemove,
  onMove,
  onReplace,
}) {
  const { t } = useTranslation('admin');

  if (!items.length) {
    return (
      <div className="sfe-empty">
        <h3 className="sfe-empty-title">{t('sessionFormEditor.itemList.emptyTitle')}</h3>
        <p className="sfe-empty-desc">
          {t('sessionFormEditor.itemList.emptyDesc')}
        </p>
      </div>
    );
  }

  return (
    <div className="sfe-item-list" role="list">
      {items.map((item, idx) => {
        const text = item.item_text || item.stem || item.preview || t('sessionFormEditor.itemList.noText');
        const dim = item.dimension || item.dimension_id || '—';
        const isCustom = !!item.is_custom;
        const isFirst = idx === 0;
        const isLast = idx === items.length - 1;
        return (
          <div
            key={item.id}
            className="sfe-item-row"
            role="listitem"
            data-testid={`sfe-item-${item.id}`}
          >
            <span className="sfe-item-handle" aria-hidden="true">⋮⋮</span>
            <span className="sfe-item-text" title={text}>
              {text}
            </span>
            <span
              className={
                'sfe-item-chip' + (isCustom ? ' sfe-item-chip--custom' : '')
              }
            >
              {isCustom ? `${dim} · ${t('sessionFormEditor.itemList.customSuffix')}` : dim}
            </span>
            <div className="sfe-item-actions">
              <button
                type="button"
                className="sfe-icon-btn"
                aria-label={t('sessionFormEditor.itemList.moveUpAria')}
                title={t('sessionFormEditor.itemList.moveUpAria')}
                disabled={disabled || isFirst}
                onClick={() => onMove && onMove(item, -1)}
              >
                ▲
              </button>
              <button
                type="button"
                className="sfe-icon-btn"
                aria-label={t('sessionFormEditor.itemList.moveDownAria')}
                title={t('sessionFormEditor.itemList.moveDownAria')}
                disabled={disabled || isLast}
                onClick={() => onMove && onMove(item, +1)}
              >
                ▼
              </button>
            </div>
            <div className="sfe-item-actions">
              <button
                type="button"
                className="sfe-link-btn"
                disabled={disabled}
                onClick={() => onReplace && onReplace(item)}
              >
                {t('sessionFormEditor.itemList.replace')}
              </button>
              <button
                type="button"
                className="sfe-icon-btn sfe-icon-btn--danger"
                aria-label={t('sessionFormEditor.itemList.removeAria')}
                title={t('sessionFormEditor.itemList.removeTitle')}
                disabled={disabled}
                onClick={() => onRemove && onRemove(item)}
              >
                ✕
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}
