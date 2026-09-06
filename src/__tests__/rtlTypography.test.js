import { describe, it, expect, beforeEach, afterEach } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * Arabic is a connected script: any positive letter-spacing pulls the letters
 * apart and breaks the joins, so Arabic UI text reads as broken glyph soup.
 * The app ships plenty of tracked microcopy (.section-label, Tailwind
 * tracking-*, small-caps pills), which is correct for Latin eyebrows and
 * wrong for Arabic.
 *
 * These tests pin the Arabic typography layer: when the document is Arabic
 * (html[lang="ar"], set by i18n alongside dir="rtl") the tracked classes must
 * resolve to zero letter-spacing, while English keeps its tracking.
 */

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CSS_PATH = path.join(SRC, "index.css");
const css = fs.readFileSync(CSS_PATH, "utf8");

/**
 * Pull top-level (non at-rule) blocks out of the stylesheet so jsdom only ever
 * parses plain rules — index.css as a whole contains Tailwind at-rules that
 * jsdom's CSS parser cannot handle.
 */
function extractRules(source, selectorMatches) {
  const rules = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === "{") {
      depth++;
    } else if (ch === "}") {
      depth--;
      if (depth === 0) {
        const block = source.slice(start, i + 1);
        const selector = block.slice(0, block.indexOf("{")).trim();
        if (!selector.startsWith("@") && selectorMatches(selector)) {
          rules.push(block.trim());
        }
        start = i + 1;
      }
    }
  }
  return rules.join("\n");
}

const arabicRules = extractRules(
  css,
  (sel) =>
    sel.includes("section-label") ||
    sel.includes(".zedny-theme h1") ||
    sel.includes('lang="ar"'),
);

function mount(styleText, markup) {
  const style = document.createElement("style");
  style.textContent = styleText;
  document.head.appendChild(style);
  const host = document.createElement("div");
  host.innerHTML = markup;
  document.body.appendChild(host);
  return host;
}

/** Matches production: i18n sets both lang and dir on <html>. */
function setLanguage(lang) {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
}

describe("Arabic typography", () => {
  beforeEach(() => {
    document.head.querySelectorAll("style").forEach((s) => s.remove());
    document.body.innerHTML = "";
    setLanguage("en");
  });

  afterEach(() => {
    document.head.querySelectorAll("style").forEach((s) => s.remove());
    document.body.innerHTML = "";
    setLanguage("en");
  });

  it("zeroes letter-spacing on .section-label in Arabic", () => {
    setLanguage("ar");
    const host = mount(arabicRules, '<span class="section-label" id="target">الأبعاد</span>');
    expect(getComputedStyle(host.querySelector("#target")).letterSpacing).toBe("0px");
  });

  it("keeps .section-label tracking in English", () => {
    setLanguage("en");
    const host = mount(arabicRules, '<span class="section-label" id="target">DIMENSIONS</span>');
    expect(getComputedStyle(host.querySelector("#target")).letterSpacing).toBe("0.14em");
  });

  it("neutralises the root negative tracking in Arabic", () => {
    // <html> carries letter-spacing:-0.003em for Latin body copy, which every
    // Arabic paragraph would otherwise inherit.
    setLanguage("ar");
    mount(arabicRules, "");
    expect(getComputedStyle(document.documentElement).letterSpacing).toBe("0px");
  });

  it("zeroes letter-spacing on Tailwind tracking utilities in Arabic", () => {
    setLanguage("ar");
    const host = mount(arabicRules, '<span class="tracking-widest" id="target">الجلسات</span>');
    expect(getComputedStyle(host.querySelector("#target")).letterSpacing).toBe("0px");
  });

  it("neutralises negative display-heading tracking in Arabic", () => {
    setLanguage("ar");
    const host = mount(
      arabicRules,
      '<div class="zedny-theme"><h1 id="target">تقرير التقييم</h1></div>',
    );
    expect(getComputedStyle(host.querySelector("#target")).letterSpacing).toBe("0px");
  });

  it.each([
    ["validity tier pill", "vt-pill", "components/ValidityTierPill.css"],
    ["pipeline tier pill", "ps-pill", "components/PipelineStatus.css"],
    ["pipeline stage title", "ps-stage__title", "components/PipelineStatus.css"],
    ["pipeline stage reason", "ps-stage__reason", "components/PipelineStatus.css"],
  ])("zeroes letter-spacing on the %s in Arabic", (_label, className, cssFile) => {
    setLanguage("ar");
    const componentCss = fs.readFileSync(path.join(SRC, cssFile), "utf8");
    const host = mount(
      `${componentCss}\n${arabicRules}`,
      `<span class="${className}" id="target">مكتمل</span>`,
    );
    expect(getComputedStyle(host.querySelector("#target")).letterSpacing).toBe("0px");
  });

  it("overrides inline letter-spacing in Arabic", () => {
    // The sidebar/topbar set tracking via inline style props (AppLayout sets
    // letterSpacing on nav links, the wordmark, section codes...). Inline
    // styles beat any normal rule, so the Arabic reset has to outrank them.
    setLanguage("ar");
    const host = mount(
      arabicRules,
      '<a id="target" style="letter-spacing: 0.06em">إنشاء تقييم</a>',
    );
    expect(getComputedStyle(host.querySelector("#target")).letterSpacing).toBe("0px");
  });

  it("leaves inline letter-spacing alone in English", () => {
    setLanguage("en");
    const host = mount(
      arabicRules,
      '<a id="target" style="letter-spacing: 0.06em">Create Assessment</a>',
    );
    expect(getComputedStyle(host.querySelector("#target")).letterSpacing).toBe("0.06em");
  });

  it("lists an Arabic face in every mono font stack so Arabic never falls back to an arbitrary system font", () => {
    const cssFiles = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(css|jsx)$/.test(entry.name) && !entry.name.includes(".test."))
          cssFiles.push(full);
      }
    };
    walk(SRC);

    const offenders = [];
    for (const file of cssFiles) {
      for (const line of fs.readFileSync(file, "utf8").split("\n")) {
        const isMonoStack =
          /--(?:nr-)?font-mono:/.test(line) ||
          (/font-?[Ff]amily:/.test(line) && /Mono/.test(line) && !/var\(--/.test(line));
        if (isMonoStack && !/Arabic/.test(line)) {
          offenders.push(`${path.relative(SRC, file)}: ${line.trim()}`);
        }
      }
    }

    expect(offenders).toEqual([]);
  });
});
