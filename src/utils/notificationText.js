/**
 * Notifications are written by backend producers as finished English sentences,
 * which left the feed English in Arabic mode. The producers now also record the
 * interpolation values under `meta.i18n`, so the client can render the message
 * from its own locale files.
 *
 * The stored `title`/`detail` remain the fallback: rows written before this
 * change carry no params, and an unrecognised kind must still say something.
 */

// Namespace-explicit: callers bind different default namespaces
// (NotificationsCenter -> common, the dashboards -> dashboard).
const BASE = "common:notifications.messages";

/** Translate, returning null when the key is genuinely absent. */
function tr(t, key, params) {
  const value = t(key, { ...params, defaultValue: "" });
  return value && value !== key ? value : null;
}

/** Detail line per kind — some need composing rather than a single lookup. */
function buildDetail(t, kind, params, fallback) {
  if (kind === "session_completed") {
    const key = params.scored === false ? `${BASE}.${kind}.detailFailed` : `${BASE}.${kind}.detail`;
    return tr(t, key, params) ?? fallback;
  }

  if (kind === "qc_flag") {
    const head = tr(t, `${BASE}.${kind}.detail`, params);
    if (!head) return fallback;
    const parts = [];
    if (params.severe) parts.push(tr(t, `${BASE}.${kind}.severe`, { count: params.severe }));
    if (params.moderate) parts.push(tr(t, `${BASE}.${kind}.moderate`, { count: params.moderate }));
    const breakdown = parts.filter(Boolean).join("، ");
    return breakdown ? `${head} — ${breakdown}` : head;
  }

  return tr(t, `${BASE}.${kind}.detail`, params) ?? fallback;
}

/**
 * @returns {{title: string, detail: string|null}} ready to render.
 */
export function notificationText(t, notification) {
  const fallbackTitle = notification?.title ?? "";
  const fallbackDetail = notification?.detail ?? null;
  const params = notification?.meta?.i18n;
  const kind = notification?.kind;

  // No params (pre-change row) → the stored English is all we have.
  if (!params || !kind) return { title: fallbackTitle, detail: fallbackDetail };

  const title = tr(t, `${BASE}.${kind}.title`, params);
  // An unknown kind has no entries at all — keep the stored sentence rather
  // than rendering half-translated output.
  if (!title) return { title: fallbackTitle, detail: fallbackDetail };

  return {
    title,
    detail: fallbackDetail === null && !params ? null : buildDetail(t, kind, params, fallbackDetail),
  };
}
