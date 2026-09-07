import { describe, it, expect } from "vitest";
import { notificationText } from "../notificationText";

/**
 * Notifications were stored as finished English sentences, so the feed stayed
 * English in Arabic mode. The backend now also records the interpolation values
 * under meta.i18n; this helper renders them from the locale files and falls
 * back to the stored English for rows written before that change.
 */

const DICT = {
  "common:notifications.messages.scoring_finished.title": "{{subject}} — تم احتساب درجات تقييمه",
  "common:notifications.messages.scoring_finished.detail": "اكتمل الاحتساب للجلسة {{session_short}}",
  "common:notifications.messages.session_completed.title": "{{subject}} أرسل تقييمه",
  "common:notifications.messages.session_completed.detail": "اكتملت الجلسة {{session_short}}",
  "common:notifications.messages.session_completed.detailFailed": "اكتملت الجلسة {{session_short}} لكن فشل الاحتساب",
  "common:notifications.messages.qc_flag.title": "إشارات جودة على الجلسة {{session_short}}",
  "common:notifications.messages.qc_flag.detail": "{{count}} إشارة جودة",
  "common:notifications.messages.qc_flag.severe": "{{count}} خطيرة",
  "common:notifications.messages.qc_flag.moderate": "{{count}} متوسطة",
  "common:notifications.messages.audit_recovered.title": "تعافى قاطع دائرة التدقيق",
};

const t = (key, opts) => {
  const raw = DICT[key];
  if (raw === undefined) return opts?.defaultValue ?? key;
  return raw.replace(/\{\{(\w+)\}\}/g, (_, k) => String(opts?.[k] ?? ""));
};

describe("notificationText", () => {
  it("renders from params when the backend supplied them", () => {
    const out = notificationText(t, {
      kind: "scoring_finished",
      title: "Alice's assessment is scored",
      detail: "Scoring run abc completed for session 1234abcd…",
      meta: { i18n: { subject: "Alice", session_short: "1234abcd" } },
    });
    expect(out.title).toBe("Alice — تم احتساب درجات تقييمه");
    expect(out.detail).toBe("اكتمل الاحتساب للجلسة 1234abcd");
  });

  it("falls back to the stored English for rows written before params existed", () => {
    const out = notificationText(t, {
      kind: "scoring_finished",
      title: "Alice's assessment is scored",
      detail: "Scoring run abc completed",
      meta: null,
    });
    expect(out.title).toBe("Alice's assessment is scored");
    expect(out.detail).toBe("Scoring run abc completed");
  });

  it("picks the failure variant when scoring did not succeed", () => {
    const ok = notificationText(t, {
      kind: "session_completed", title: "x",
      meta: { i18n: { subject: "Alice", session_short: "abcd1234", scored: true } },
    });
    const failed = notificationText(t, {
      kind: "session_completed", title: "x",
      meta: { i18n: { subject: "Alice", session_short: "abcd1234", scored: false } },
    });
    expect(ok.detail).toBe("اكتملت الجلسة abcd1234");
    expect(failed.detail).toBe("اكتملت الجلسة abcd1234 لكن فشل الاحتساب");
  });

  it("composes the QC severity breakdown", () => {
    const out = notificationText(t, {
      kind: "qc_flag", title: "x",
      meta: { i18n: { session_short: "abcd1234", count: 3, severe: 2, moderate: 1 } },
    });
    expect(out.title).toBe("إشارات جودة على الجلسة abcd1234");
    expect(out.detail).toBe("3 إشارة جودة — 2 خطيرة، 1 متوسطة");
  });

  it("omits the breakdown when there is none", () => {
    const out = notificationText(t, {
      kind: "qc_flag", title: "x",
      meta: { i18n: { session_short: "abcd1234", count: 2, severe: 0, moderate: 0 } },
    });
    expect(out.detail).toBe("2 إشارة جودة");
  });

  it("handles a kind with no detail", () => {
    const out = notificationText(t, {
      kind: "audit_recovered", title: "Audit circuit breaker recovered",
      detail: null, meta: { i18n: {} },
    });
    expect(out.title).toBe("تعافى قاطع دائرة التدقيق");
    expect(out.detail).toBeNull();
  });

  it("falls back when the kind has no locale entry at all", () => {
    const out = notificationText(t, {
      kind: "brand_new_kind", title: "Something happened", detail: "details",
      meta: { i18n: { foo: 1 } },
    });
    expect(out.title).toBe("Something happened");
    expect(out.detail).toBe("details");
  });
});
