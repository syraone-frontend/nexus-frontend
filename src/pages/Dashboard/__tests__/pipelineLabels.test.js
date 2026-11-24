import { describe, it, expect } from "vitest";
import { pipelineStageLabel, healthItemName, healthItemLabel, healthItemStatus } from "../pipelineLabels";

/**
 * /analytics/pipeline-status returns display-ready ENGLISH prose:
 *   stages[].name  -> "Sessions Created", "Scoring Pending", ...
 *   health[].name  -> "Database", "Backlog", "Activity (24h)"
 *   health[].label -> "Connected", "0.0% error rate", "3 scoring runs"
 * so the dashboard rendered English in Arabic mode. Map the names to keys and
 * rebuild the labels from `totals` rather than parsing the English.
 */

const DICT = {
  "pipeline.stage.sessionsCreated": "الجلسات المنشأة",
  "pipeline.stage.scoringPending": "بانتظار الاحتساب",
  "pipeline.stage.reportsGenerated": "التقارير المنشأة",
  "health.database": "قاعدة البيانات",
  "health.backlog": "قائمة الانتظار",
  "health.activity24h": "النشاط (٢٤ ساعة)",
  "health.connected": "متصلة",
  "health.errorRate": "معدل الأخطاء {{rate}}%",
  "health.pending": "{{count}} قيد الانتظار",
  "health.scoringRuns": "{{count}} عملية احتساب",
  "health.statusOk": "سليم",
  "health.statusWarning": "تحذير",
  "health.error": "خطأ",
};
const t = (key, opts) => {
  const raw = DICT[key];
  if (raw === undefined) return opts?.defaultValue ?? key;
  return raw.replace(/\{\{(\w+)\}\}/g, (_, k) => String(opts?.[k] ?? ""));
};

const TOTALS = { error_rate_pct: 0, pending: 0, runs_last_24h: 3 };

describe("pipelineStageLabel", () => {
  it("translates the API stage names", () => {
    expect(pipelineStageLabel(t, "Sessions Created")).toBe("الجلسات المنشأة");
    expect(pipelineStageLabel(t, "Scoring Pending")).toBe("بانتظار الاحتساب");
    expect(pipelineStageLabel(t, "Reports Generated")).toBe("التقارير المنشأة");
  });

  it("passes through an unmapped name rather than rendering a key", () => {
    expect(pipelineStageLabel(t, "Brand New Stage")).toBe("Brand New Stage");
  });
});

describe("health items", () => {
  it("translates the item names", () => {
    expect(healthItemName(t, "Database")).toBe("قاعدة البيانات");
    expect(healthItemName(t, "Backlog")).toBe("قائمة الانتظار");
    expect(healthItemName(t, "Activity (24h)")).toBe("النشاط (٢٤ ساعة)");
  });

  it("rebuilds the labels from totals instead of the English prose", () => {
    expect(healthItemLabel(t, { name: "Database", label: "Connected" }, TOTALS)).toBe("متصلة");
    expect(healthItemLabel(t, { name: "Scoring Pipeline", label: "0.0% error rate" }, TOTALS)).toBe("معدل الأخطاء 0%");
    expect(healthItemLabel(t, { name: "Backlog", label: "0 pending" }, TOTALS)).toBe("0 قيد الانتظار");
    expect(healthItemLabel(t, { name: "Activity (24h)", label: "3 scoring runs" }, TOTALS)).toBe("3 عملية احتساب");
  });

  it("falls back to the API label when the item is unknown", () => {
    expect(healthItemLabel(t, { name: "Kafka", label: "lagging" }, TOTALS)).toBe("lagging");
  });
});

describe("healthItemStatus", () => {
  it("translates the status badge instead of printing the raw code or a hardcoded 'OK'", () => {
    expect(healthItemStatus(t, "ok")).toBe("سليم");
    expect(healthItemStatus(t, "warning")).toBe("تحذير");
    expect(healthItemStatus(t, "error")).toBe("خطأ");
  });

  it("defaults a missing status to the translated OK label, not the raw string 'OK'", () => {
    expect(healthItemStatus(t, undefined)).toBe("سليم");
  });

  it("passes through already-translated status text unchanged (the local fallback health array reuses this field for display text, not the ok/warning/error enum)", () => {
    expect(healthItemStatus(t, "متصلة")).toBe("متصلة");
    expect(healthItemStatus(t, "0.1.0")).toBe("0.1.0");
  });
});

describe("labels the dev API added", () => {
  it("maps the new stage and health names, and MV flag codes, via real i18n", async () => {
    const { default: i18n } = await import("@/i18n");
    const { qualitySignalLabel } = await import("../pipelineLabels");
    await i18n.changeLanguage("ar");
    const t = i18n.getFixedT("ar", "dashboard");
    expect(pipelineStageLabel(t, "Scoring Stuck")).toBe("تقييم متعثّر");
    expect(pipelineStageLabel(t, "Sessions Reported")).toBe("جلسات بتقارير");
    expect(healthItemName(t, "Stuck Runs")).toBe("عمليات متعثّرة");
    expect(qualitySignalLabel(t, "MV_CLEAN")).toBe("لا قيم مفقودة");
    expect(qualitySignalLabel(t, "RQ-0")).toBe("RQ-0");
    await i18n.changeLanguage("en");
  });
});
