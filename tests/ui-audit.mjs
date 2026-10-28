/**
 * Live UI audit — puppeteer-core + system Chrome.
 *
 * Walks every major surface of the Nexus app as a real browser user:
 *   1. Anonymous root pre-login shell
 *   2. Landing scroll + GSAP loads
 *   3. Login via the actual form
 *   4. Dashboard KPI tiles
 *   5. Every admin sidebar route (no crash, no error boundary)
 *   6. Control Grid (real dim cells, click drilldown)
 *   7. Theme toggle
 *   8. Reports list
 *   9. Logout
 *
 * Captures console errors, uncaught exceptions, network ≥400 (not favicon/HMR),
 * and a screenshot per surface.
 *
 * Run: NEXUS_AUDIT_EMAIL=… NEXUS_AUDIT_PASSWORD=… node tests/ui-audit.mjs
 *   Optional: NEXUS_AUDIT_BASE_URL, CHROME_PATH, NEXUS_AUDIT_SHOTS
 */

import puppeteer from 'puppeteer-core';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const BASE = process.env.NEXUS_AUDIT_BASE_URL ?? 'http://127.0.0.1:5173';
const CHROME = process.env.CHROME_PATH ?? '/usr/bin/google-chrome-stable';
const SHOTS_DIR = process.env.NEXUS_AUDIT_SHOTS ?? path.join(os.tmpdir(), 'nexus_ui_audit');
const ADMIN = { email: process.env.NEXUS_AUDIT_EMAIL, password: process.env.NEXUS_AUDIT_PASSWORD };

if (!ADMIN.email || !ADMIN.password) {
  console.error('Set NEXUS_AUDIT_EMAIL and NEXUS_AUDIT_PASSWORD');
  process.exit(2);
}

fs.mkdirSync(SHOTS_DIR, { recursive: true });

// ────────────────────────────────────────────────────────────────
// Tracker
// ────────────────────────────────────────────────────────────────
let passed = 0, failed = 0;
const failures = [];
const consoleErrors = [];
const networkFails = [];

function ok(label, detail = '') {
  passed++;
  console.log(`  ✓ ${label}${detail ? '  ' + detail : ''}`);
}
function fail(label, detail = '') {
  failed++;
  failures.push(`${label}${detail ? '  ' + detail : ''}`);
  console.log(`  ✗ ${label}${detail ? '  ' + detail : ''}`);
}
function check(cond, label, detail = '') {
  cond ? ok(label, detail) : fail(label, detail);
  return cond;
}

async function shot(page, name) {
  const p = path.join(SHOTS_DIR, `${name.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`);
  try { await page.screenshot({ path: p, fullPage: true }); }
  catch { /* non-critical */ }
}

// ────────────────────────────────────────────────────────────────
// main
// ────────────────────────────────────────────────────────────────
async function main() {
  console.log('════════════════════════════════════════════════════════');
  console.log('  NEXUS UI AUDIT — puppeteer-core + system Chrome');
  console.log('════════════════════════════════════════════════════════');
  console.log(`BASE  : ${BASE}`);
  console.log(`SHOTS : ${SHOTS_DIR}\n`);

  const browser = await puppeteer.launch({
    executablePath: CHROME,
    headless: 'new',
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1.5 });

  // Capture console errors + network failures
  page.on('console', msg => {
    if (msg.type() === 'error') {
      const t = msg.text();
      if (!/favicon|vite|hmr|websocket|sourcemap/i.test(t)) {
        consoleErrors.push(t);
      }
    }
  });
  page.on('pageerror', err => consoleErrors.push(`PAGEERROR: ${err.message}`));
  page.on('response', resp => {
    if (resp.status() >= 400 && !/favicon|__vite/i.test(resp.url())) {
      networkFails.push({ status: resp.status(), url: resp.url() });
    }
  });

  // ── 1. Anonymous root pre-login shell ──
  console.log('\n┌─ 1. Anonymous root shell ─────────────────────────────');
  await page.goto(BASE + '/', { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await new Promise(r => setTimeout(r, 2000));
  check(new URL(page.url()).pathname === '/', 'anonymous stays on /', page.url());
  const preloginText = await page.evaluate(() => document.body.innerText);
  check(
    /Enter platform|Explore the method|Full overview/i.test(preloginText),
    'pre-login shell renders',
  );
  await shot(page, '01_prelogin');

  // ── 2. Landing scroll ──
  console.log('\n┌─ 2. Landing scroll + GSAP ────────────────────────────');
  await page.goto(BASE + '/landing.html', { waitUntil: 'domcontentloaded', timeout: 30_000 });
  await new Promise(r => setTimeout(r, 2000));
  check(page.url().includes('/landing.html'), 'landing page reachable', page.url());
  const dimCells = await page.$$('.dimcell');
  check(dimCells.length === 34, 'landing has 34 dim cells', `got=${dimCells.length}`);

  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight * 0.6));
  await new Promise(r => setTimeout(r, 800));
  const progWidth = await page.evaluate(() => document.getElementById('progressFill')?.style.width || '0%');
  check(progWidth !== '0%', 'scroll progress bar advances', progWidth);
  await shot(page, '02_landing_scrolled');

  // ── 3. Login ──
  console.log('\n┌─ 3. Login via UI form ────────────────────────────────');
  await page.goto(BASE + '/login', { waitUntil: 'networkidle2', timeout: 30_000 });
  check(page.url().includes('/login'), 'navigated to /login', page.url());
  await shot(page, '03_login');

  // Fill email
  const emailInput = await page.$('input[type="email"], input[name="email"]');
  const pwdInput = await page.$('input[type="password"]');
  if (emailInput && pwdInput) {
    await emailInput.type(ADMIN.email, { delay: 30 });
    await pwdInput.type(ADMIN.password, { delay: 30 });
    ok('filled credentials');

    const submitBtn = await page.$('button[type="submit"]');
    if (submitBtn) {
      await submitBtn.click();
      try {
        await page.waitForFunction(
          () => window.location.pathname !== '/login' || !!localStorage.getItem('nexus_token'),
          { timeout: 15_000 },
        );
        const token = await page.evaluate(() => localStorage.getItem('nexus_token'));
        check(!!token, 'login stored token');
        if (page.url().includes('/login')) {
          await page.goto(BASE + '/dashboard', { waitUntil: 'networkidle2', timeout: 15_000 });
        }
        check(!page.url().includes('/login'), 'login succeeded', page.url());
      } catch (e) {
        fail('login redirect', e.message?.slice(0, 80));
      }
    } else {
      fail('submit button not found');
    }
  } else {
    fail('email/password inputs not found');
  }
  await shot(page, '04_post_login');

  // ── 4. Dashboard KPIs ──
  console.log('\n┌─ 4. Dashboard ────────────────────────────────────────');
  await page.goto(BASE + '/dashboard', { waitUntil: 'networkidle2', timeout: 30_000 });
  await new Promise(r => setTimeout(r, 2000));
  const bodyText = await page.evaluate(() => document.body.innerText);
  check(bodyText.length > 200, 'dashboard has content', `len=${bodyText.length}`);
  check(!bodyText.includes('101.9%'), 'no 101.9% completion rate');
  await shot(page, '05_dashboard');

  // ── 5. Sidebar nav — every admin route ──
  console.log('\n┌─ 5. Sidebar nav — admin routes ───────────────────────');
  const routes = [
    ['/admin/sessions',     'Sessions'],
    ['/admin/scoring',      'Scoring'],
    ['/admin/qc',           'QC'],
    ['/admin/control-grid', 'Control Grid'],
    ['/admin/blueprints',   'Blueprints'],
    ['/admin/governance',   'Governance'],
    ['/admin/item-banks',   'Item Banks'],
    ['/admin/forms',        'Forms'],
    ['/analytics',          'Analytics'],
  ];

  for (const [route, label] of routes) {
    try {
      await page.goto(BASE + route, { waitUntil: 'networkidle2', timeout: 20_000 });
      await new Promise(r => setTimeout(r, 600));
      const errBoundary = await page.$$eval('body', els =>
        els[0]?.innerText?.match(/error|crashed|something went wrong/i) ? 1 : 0
      );
      check(errBoundary === 0, `${label.padEnd(14)} ${route}`);
      await shot(page, `nav_${label.replace(/\s+/g, '_')}`);
    } catch (e) {
      fail(`${label} ${route}`, e.message?.slice(0, 80));
    }
  }

  // ── 6. Control Grid deep ──
  console.log('\n┌─ 6. Control Grid — real data + drilldown ─────────────');
  await page.goto(BASE + '/admin/control-grid', { waitUntil: 'networkidle2', timeout: 30_000 });
  await new Promise(r => setTimeout(r, 3000));

  const cgCells = await page.$$('.cg-cell:not(.cg-cell-skel)');
  check(cgCells.length > 0, 'control grid has real dim cells', `n=${cgCells.length}`);

  const compText = await page.$eval('.cg-composite-num', el => el.innerText).catch(() => '—');
  check(compText !== '—' && compText !== '0', 'composite shows real value', compText);

  if (cgCells.length > 0) {
    await cgCells[0].click();
    await new Promise(r => setTimeout(r, 500));
    const drillText = await page.$eval('.cg-drill', el => el.innerText).catch(() => '');
    check(!drillText.includes('No dimension selected'), 'drilldown panel opened');
  }
  await shot(page, '06_control_grid');

  // ── 7. Theme toggle ──
  console.log('\n┌─ 7. Theme toggle ─────────────────────────────────────');
  await page.goto(BASE + '/dashboard', { waitUntil: 'networkidle2', timeout: 20_000 });
  await new Promise(r => setTimeout(r, 1000));
  const before = await page.evaluate(() => document.documentElement.className);
  const toggleBtn = await page.$('button[aria-label*="theme" i], button[title*="theme" i], [data-theme-toggle]');
  if (toggleBtn) {
    await toggleBtn.click();
    await new Promise(r => setTimeout(r, 500));
    const after = await page.evaluate(() => document.documentElement.className);
    check(before !== after, 'theme toggled', `${before} → ${after}`);
    await shot(page, '07_theme_toggled');
    await toggleBtn.click(); // toggle back
  } else {
    // try finding by SVG icon class
    const sunMoon = await page.$('button:has(svg)');
    if (sunMoon) {
      await sunMoon.click();
      await new Promise(r => setTimeout(r, 500));
      const after = await page.evaluate(() => document.documentElement.className);
      check(before !== after, 'theme toggled via icon btn', `${before} → ${after}`);
      await shot(page, '07_theme_toggled');
    } else {
      fail('theme toggle button not found');
    }
  }

  // ── 8. Reports list ──
  console.log('\n┌─ 8. Reports ──────────────────────────────────────────');
  for (const tryPath of ['/reports', '/admin/reports', '/assessments']) {
    await page.goto(BASE + tryPath, { waitUntil: 'networkidle2', timeout: 20_000 });
    const txt = await page.evaluate(() => document.body.innerText);
    if (txt.length > 100) {
      ok(`reports page at ${tryPath}`, `len=${txt.length}`);
      await shot(page, '08_reports');
      break;
    }
  }

  // ── 9. Calibration API reachable from browser session ──
  console.log('\n┌─ 9. Calibration API from browser ─────────────────────');
  const calStatus = await page.evaluate(async () => {
    const tok = localStorage.getItem('nexus_token');
    if (!tok) return 'no_token';
    const r = await fetch('/api/v1/scoring/calibration', {
      headers: { Authorization: 'Bearer ' + tok },
    });
    return r.status + '';
  });
  check(calStatus === '200', 'calibration endpoint from browser', calStatus);

  // ── 10. Console errors summary ──
  console.log('\n┌─ 10. Console errors + network failures ────────────────');
  check(consoleErrors.length === 0, `no JS console errors`, `found=${consoleErrors.length}`);
  // Filter network failures — some 401/403 are expected during the anon→landing redirect
  const realNetFails = networkFails.filter(f =>
    f.status >= 500 || (f.status >= 400 && !f.url.includes('/api/v1/auth'))
  );
  check(realNetFails.length === 0, `no 4xx/5xx network failures`, `found=${realNetFails.length}`);

  // done
  await browser.close();

  console.log('\n════════════════════════════════════════════════════════');
  console.log(`  UI AUDIT — passed=${passed}  failed=${failed}`);
  console.log('════════════════════════════════════════════════════════');
  if (failures.length) {
    console.log('\nFailures:');
    failures.forEach(f => console.log(`  • ${f}`));
  }
  if (consoleErrors.length) {
    console.log(`\nConsole errors (${consoleErrors.length}):`);
    consoleErrors.slice(0, 15).forEach(e => console.log(`  ${e.slice(0, 140)}`));
  }
  if (realNetFails.length) {
    console.log(`\nNetwork failures (${realNetFails.length}):`);
    realNetFails.slice(0, 15).forEach(f => console.log(`  ${f.status} ${f.url}`));
  }
  console.log(`\nScreenshots: ${SHOTS_DIR}/`);

  process.exit(failed === 0 ? 0 : 1);
}

main().catch(err => {
  console.error('Fatal:', err);
  process.exit(1);
});
