#!/usr/bin/env node
// Rebrand gate: fail on hard-coded colours and retired Tailwind palette classes.
// Tokens live in src/index.css only. Usage:
//   node scripts/check-colors.mjs            -> whole src/, exits 1 on findings
//   node scripts/check-colors.mjs src/pages/Login   -> limit to paths
// Allow a line with a trailing comment:  /* sy-allow-color: <reason> */  or  // sy-allow-color
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const roots = process.argv.slice(2).length ? process.argv.slice(2) : ['src'];
const SKIP = [/\/__tests__\//, /\.test\.jsx?$/, /\/test\//, /^src\/index\.css$/, /\/fonts\//, /\.snap$/];
const HEX = /#[0-9a-fA-F]{3,8}\b/g;
const RGB = /\brgba?\(\s*\d/g;
const HSL = /\bhsla?\(\s*\d/g;
const PALETTE = /\b(?:bg|text|border|ring|from|via|to|fill|stroke|outline|divide|shadow|decoration|accent|caret|placeholder)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose)-\d{2,3}\b/g;

const files = [];
const walk = (p) => {
  const st = statSync(p);
  if (st.isDirectory()) { for (const f of readdirSync(p)) walk(join(p, f)); return; }
  if (/\.(jsx?|css)$/.test(p)) files.push(p);
};
roots.forEach(walk);

let total = 0;
const byFile = [];
for (const f of files) {
  const rel = relative(process.cwd(), f);
  if (SKIP.some((re) => re.test(rel))) continue;
  const lines = readFileSync(f, 'utf8').split('\n');
  const hits = [];
  lines.forEach((line, i) => {
    if (/sy-allow-color/.test(line)) return;
    if (/^\s*(\/\/|\*|\/\*)/.test(line)) return; // comment lines
    const m = [...(line.match(HEX) || []), ...(line.match(RGB) || []), ...(line.match(HSL) || []), ...(line.match(PALETTE) || [])];
    if (m.length) hits.push(`  ${rel}:${i + 1}  ${m.join(' ')}`);
  });
  if (hits.length) { byFile.push([rel, hits]); total += hits.length; }
}
byFile.sort((a, b) => b[1].length - a[1].length);
for (const [, hits] of byFile) console.log(hits.join('\n'));
console.log(`\n${total} hard-coded colour line(s) in ${byFile.length} file(s).`);
process.exit(total ? 1 : 0);
