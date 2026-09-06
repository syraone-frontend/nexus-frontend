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

/** page file -> default namespace passed to useTranslation() */
const I18N_CLEAN_PAGES = {
  "pages/Admin/Sessions/SessionDetail.jsx": "admin",
  "pages/Compare/CompareCandidates.jsx": "reports",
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

/** Static t('...') / t("...") keys. Template literals are dynamic — skipped. */
function extractKeys(source) {
  const keys = [];
  const re = /\bt\(\s*(['"])([^'"]+)\1/g;
  let m;
  while ((m = re.exec(source)) !== null) keys.push(m[2]);
  return [...new Set(keys)];
}

describe("t() keys exist in the locale files", () => {
  for (const [file, defaultNs] of Object.entries(I18N_CLEAN_PAGES)) {
    for (const lang of ["en", "ar"]) {
      it(`${file} — every key resolves in ${lang}`, () => {
        const source = fs.readFileSync(path.join(SRC, file), "utf8");
        const missing = [];

        for (const key of extractKeys(source)) {
          const [ns, bare] = key.includes(":")
            ? [key.slice(0, key.indexOf(":")), key.slice(key.indexOf(":") + 1)]
            : [defaultNs, key];
          if (!hasKey(load(lang, ns), bare)) missing.push(`${ns}:${bare}`);
        }

        expect(missing, `missing in ${lang}: ${missing.join(", ")}`).toEqual([]);
      });
    }
  }
});
