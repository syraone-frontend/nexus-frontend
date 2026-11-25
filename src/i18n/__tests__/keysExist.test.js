import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The existing coverage test proves en/ar parity — but a key that is missing
 * from BOTH files passes it while the UI silently renders the English
 * `defaultValue`. That is how Session detail and Compare ended up showing
 * "Candidate", "Use case" and "Compare selected" in Arabic mode.
 *
 * This test walks the t() calls of pages we have made i18n-clean and asserts
 * every referenced key really exists in en AND ar. Add a page here once its
 * keys are complete, so it can never regress.
 */

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const LOCALES = path.join(SRC, "i18n/locales");

/**
 * page file -> namespace per translate function. Most pages bind one `t`;
 * Dashboard binds `t` to glossary and `td` to dashboard.
 */
const I18N_CLEAN_PAGES = {
  "pages/Admin/Sessions/SessionDetail.jsx": { t: "admin" },
  "pages/Compare/CompareCandidates.jsx": { t: "reports" },
  "pages/Profile/Profile.jsx": { t: "common" },
  "pages/Admin/UserManagement/UserManagement.jsx": { t: "admin" },
  "pages/Admin/BlueprintEditor/BlueprintEditor.jsx": { t: "admin" },
  "pages/Admin/BlueprintEditor/QuickBlueprintEdit.jsx": { t: "admin" },
  "pages/Dashboard/Dashboard.jsx": { t: "glossary", td: "dashboard" },
  "pages/Admin/BlueprintHistory/BlueprintLifecyclePanel.jsx": { t: "admin" },
  "pages/Admin/BlueprintHistory/BlueprintQualityPanel.jsx": { t: "admin" },
  "pages/Admin/BlueprintHistory/BlueprintDiffPanel.jsx": { t: "admin" },
  "pages/Admin/BlueprintHistory/OutcomeWeightsPanel.jsx": { t: "admin" },
  "pages/Admin/Outcomes/OutcomesPage.jsx": { t: "admin" },
  "pages/Teams/TeamAggregate.jsx": { t: "admin" },
  "pages/DevPlan/SessionDevPlans.jsx": { t: "admin" },
  "pages/Admin/Sessions/SessionContexts.jsx": { t: "admin" },
  "pages/Admin/FormPreview/FormPreview.jsx": { t: "admin" },
  "pages/Admin/Sessions/SessionInsightFeed.jsx": { t: "admin" },
  "pages/Admin/ItemExplorer/BankStatsPanel.jsx": { t: "admin" },
  "pages/Admin/ItemBankUpload/TemplateDownloadButton.jsx": { t: "admin" },
  "pages/Admin/AgentIntake/RoleTemplateDetail.jsx": { t: "admin" },
  "pages/Analytics/PlatformSummary.jsx": { t: "admin" },
  "pages/Admin/UserManagement/UserRowActions.jsx": { t: "admin" },
  "pages/Admin/AuditTrail/RetentionPurgeCard.jsx": { t: "admin" },
};

const load = (lang, ns) =>
  JSON.parse(fs.readFileSync(path.join(LOCALES, lang, `${ns}.json`), "utf8"));

function hasKey(obj, dottedKey) {
  const parts = dottedKey.split(".");
  const leaf = parts.pop();
  let node = obj;
  for (const p of parts) {
    if (!node || typeof node !== "object") return false;
    node = node[p];
  }
  if (!node || typeof node !== "object") return false;
  if (leaf in node) return true;
  // i18next plural forms: `count` keys live as key_one / key_other / ...
  return ["zero", "one", "two", "few", "many", "other"].some(
    (s) => `${leaf}_${s}` in node,
  );
}

/**
 * Static `<fn>('...')` keys for one translate function. Template literals are
 * dynamic and skipped; comments are stripped so prose like `t('foo.*')` in a
 * `//` note is not mistaken for a call.
 */
function extractKeys(source, fn) {
  const code = source
    .replace(/\/\*[\s\S]*?\*\//g, "")
    .replace(/(^|[^:])\/\/.*$/gm, "$1");
  const keys = [];
  const re = new RegExp(`(?<![\\w$.])${fn}\\(\\s*(['"])([^'"]+)\\1`, "g");
  let m;
  while ((m = re.exec(code)) !== null) keys.push(m[2]);
  return [...new Set(keys)];
}

describe("t() keys exist in the locale files", () => {
  for (const [file, fnNamespaces] of Object.entries(I18N_CLEAN_PAGES)) {
    for (const lang of ["en", "ar"]) {
      it(`${file} — every key resolves in ${lang}`, () => {
        const source = fs.readFileSync(path.join(SRC, file), "utf8");
        const missing = [];

        for (const [fn, defaultNs] of Object.entries(fnNamespaces)) {
          for (const key of extractKeys(source, fn)) {
            const [ns, bare] = key.includes(":")
              ? [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)]
              : [defaultNs, key];
            if (!hasKey(load(lang, ns), bare)) missing.push(`${ns}:${bare}`);
          }
        }

        expect(missing, `missing in ${lang}: ${missing.join(", ")}`).toEqual([]);
      });
    }
  }
});
