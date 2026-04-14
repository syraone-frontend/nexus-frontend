import React from 'react';

/**
 * Renders a list of SessionFormItems for a given module/tab.
 * Reorder uses up/down arrow buttons (drag-and-drop deferred per E-8 V1 spec).
 *
 * Props:
 *   items: array of SessionFormItem (sorted by sequence_order)
 *   disabled: boolean — when true, all mutation actions are disabled
 *   onRemove(item): called when X clicked
 *   onMove(item, direction): direction is -1 (up) or +1 (down)
 *   onReplace(item): called when "Replace" clicked
 */
export default function ItemList({
  items = [],
  disabled = false,
  onRemove,
  onMove,
  onReplace,
}) {
  if (!items.length) {
    return (
      <div className="sfe-empty">
        <h3 className="sfe-empty-title">No items in this module yet.</h3>
        <p className="sfe-empty-desc">
          Add bank items or write a custom question from the actions below.
        </p>
      </div>
    );
  }

  return (
    <div className="sfe-item-list" role="list">
      {items.map((item, idx) => {
        const text = item.item_text || item.stem || item.preview || '(no text)';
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
              {isCustom ? `${dim} · custom` : dim}
            </span>
            <div className="sfe-item-actions">
              <button
                type="button"
                className="sfe-icon-btn"
                aria-label="Move up"
                title="Move up"
                disabled={disabled || isFirst}
                onClick={() => onMove && onMove(item, -1)}
              >
                ▲
              </button>
              <button
                type="button"
                className="sfe-icon-btn"
                aria-label="Move down"
                title="Move down"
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
                Replace
              </button>
              <button
                type="button"
                className="sfe-icon-btn sfe-icon-btn--danger"
                aria-label="Remove item"
                title="Remove"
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
