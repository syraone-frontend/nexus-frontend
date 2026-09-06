import { describe, it, expect } from "vitest";
import { snakeToCamel, glossaryLabel } from "../enumLabel";

// A fake `t` that mimics i18next: returns the value at the key, else defaultValue.
const DICT = {
  "glossary:confidence.high": "عالٍ",
  "glossary:useCase.developmental": "تطوير",
  "glossary:useCase.hiringSupportValidatedBlueprint": "التوظيف",
  "glossary:pipelineSkipReason.blueprintNotApproved": "المخطط غير معتمد",
};
const t = (key, opts) => DICT[key] ?? opts?.defaultValue ?? key;

describe("glossaryLabel", () => {
  it("maps a snake_case code to its glossary entry", () => {
    expect(glossaryLabel(t, "useCase", "hiring_support_validated_blueprint")).toBe("التوظيف");
  });

  it("maps codes the API returns capitalised", () => {
    // role_fit.confidence comes back as "High"/"Moderate", not "high".
    expect(glossaryLabel(t, "confidence", "High")).toBe("عالٍ");
    expect(glossaryLabel(t, "confidence", "HIGH")).toBe("عالٍ");
  });

  it("falls back to the humanised code when no entry exists", () => {
    expect(glossaryLabel(t, "useCase", "brand_new_case")).toBe("brand new case");
  });

  it("returns an empty string for a missing value", () => {
    expect(glossaryLabel(t, "useCase", null)).toBe("");
    expect(glossaryLabel(t, "useCase", undefined)).toBe("");
  });

  it("camelises snake_case", () => {
    expect(snakeToCamel("blueprint_not_approved")).toBe("blueprintNotApproved");
  });
});

describe("display-string payloads", () => {
  it("maps a composer purpose string back onto its use-case code", () => {
    // layer_a.purpose arrives as prose, not a code.
    expect(glossaryLabel(t, "useCase", "Developmental Feedback")).toBe(
      DICT["glossary:useCase.developmental"] ?? "تطوير",
    );
  });
});
