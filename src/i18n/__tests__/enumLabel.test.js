import { describe, it, expect } from "vitest";
import enAdmin from "../locales/en/admin.json";
import arAdmin from "../locales/ar/admin.json";
import { snakeToCamel, glossaryLabel, nsLabel, toGlossaryKey } from "../enumLabel";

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

describe("multi-word codes and other namespaces", () => {
  const D2 = {
    "admin:contextForm.jobLevel.seniorManager": "مدير أول",
    "admin:contextForm.jobLevel.professional": "محترف",
    "admin:contextForm.jobFamily.engineering": "الهندسة",
  };
  const t2 = (key, opts) => D2[key] ?? opts?.defaultValue ?? key;

  it("camelises codes that arrive space-separated", () => {
    // role_level is stored as "Senior Manager", not "senior_manager".
    expect(nsLabel(t2, "admin", "contextForm.jobLevel", "Senior Manager")).toBe("مدير أول");
    expect(nsLabel(t2, "admin", "contextForm.jobLevel", "Professional")).toBe("محترف");
  });

  it("translates a known job family", () => {
    expect(nsLabel(t2, "admin", "contextForm.jobFamily", "Engineering")).toBe("الهندسة");
  });

  it("passes an unknown value through unchanged — job family is free text", () => {
    expect(nsLabel(t2, "admin", "contextForm.jobFamily", "Product Management")).toBe("Product Management");
  });

  it("returns empty for a missing value", () => {
    expect(nsLabel(t2, "admin", "contextForm.jobLevel", null)).toBe("");
  });
});

// Candidates / Blueprints in Arabic: job families with "&" or "-" never reached
// their keys, so they stayed English even when a translation existed.
describe("display values with punctuation", () => {
  const ar = {
    "admin:contextForm.jobFamily.educationAndTraining": "التعليم والتدريس",
    "admin:contextForm.jobFamily.productAndInnovation": "المنتج والابتكار",
    "admin:contextForm.jobLevel.midLevel": "متوسط الخبرة",
  };
  const t3 = (key, opts) => (typeof key === "string" && key in ar ? ar[key] : opts?.defaultValue ?? key);

  it('reads "&" as "and"', () => {
    expect(toGlossaryKey("Education & Training")).toBe("educationAndTraining");
    expect(nsLabel(t3, "admin", "contextForm.jobFamily", "Product & Innovation")).toBe("المنتج والابتكار");
  });

  it("treats hyphens as word breaks", () => {
    expect(toGlossaryKey("Mid-Level")).toBe("midLevel");
    expect(nsLabel(t3, "admin", "contextForm.jobLevel", "Mid-Level")).toBe("متوسط الخبرة");
  });

  it("keeps existing code shapes unchanged", () => {
    expect(toGlossaryKey("not_started")).toBe("notStarted");
    expect(toGlossaryKey("MV_CLEAN")).toBe("mvClean");
    expect(toGlossaryKey("Senior Manager")).toBe("seniorManager");
  });

  it("shows free text as typed when it has no key, including Arabic input", () => {
    expect(nsLabel(t3, "admin", "contextForm.jobFamily", "Space Mining")).toBe("Space Mining");
    expect(nsLabel(t3, "admin", "contextForm.jobFamily", "هندسة الجودة")).toBe("هندسة الجودة");
  });
});

describe("job family / level glossary coverage", () => {
  const en = enAdmin.contextForm;
  const arJson = arAdmin.contextForm;

  it("every English job family and level has an Arabic label", () => {
    for (const group of ["jobFamily", "jobLevel"]) {
      for (const key of Object.keys(en[group])) {
        expect(arJson[group][key], `${group}.${key}`).toBeTruthy();
        expect(arJson[group][key]).not.toBe(en[group][key]);
      }
    }
  });

  it("every English label maps back onto its own key", () => {
    for (const group of ["jobFamily", "jobLevel"]) {
      for (const [key, label] of Object.entries(en[group])) {
        if (key === "ic") continue; // "IC" is an abbreviation, stored as-is
        expect(toGlossaryKey(label), `${group}: "${label}"`).toBe(key);
      }
    }
  });
});
