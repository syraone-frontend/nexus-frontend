/**
 * Tiny pub/sub for notification read-state changes.
 *
 * NotificationBell renders inside the persistent AppLayout, so navigating
 * between pages never remounts it. Marking the feed read on the Notifications
 * page therefore had no way to reach the badge, which refreshed only on its
 * 60-second poll — the badge kept showing the pre-read count until the timer
 * happened to fire, which is what made it look like the counter "came back".
 *
 * Publishers call notificationsChanged() after any read/dismiss write;
 * subscribers refetch. Deliberately a module-local Set rather than a window
 * CustomEvent so it stays testable and can't be observed outside the app.
 */
const subscribers = new Set();

export function onNotificationsChanged(cb) {
  subscribers.add(cb);
  return () => subscribers.delete(cb);
}

export function notificationsChanged() {
  for (const cb of [...subscribers]) {
    try {
      cb();
    } catch {
      // A broken subscriber must not stop the others from updating.
    }
  }
}
