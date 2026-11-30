// Syra class recipes shared by the admin operations + review pages
// (Sessions, Users, Audit, Items, QC, Scoring, Outcomes, compute pages,
// Reviewer). Presentational only: every value reads a --sy-* token, so light
// and dark both come from src/index.css. See rebrand/DESIGN.md §5, §9.

/** Tone colours by meaning (DESIGN §3.1 + REBRAND_PLAN state mapping). */
export const TONE = {
  ink: 'var(--sy-ink)',
  pine: 'var(--sy-pine)',
  butter: 'var(--sy-butter)',
  tomato: 'var(--sy-tomato)',
  good: 'var(--sy-good)',
  bad: 'var(--sy-bad)',
  faint: 'var(--sy-faint)',
  // Neutral confidence / result scale — never red/green on a candidate.
  confHigh: 'var(--sy-conf-high)',
  confMid: 'var(--sy-conf-mid)',
  confLow: 'var(--sy-conf-low)',
};

// ── Surfaces ────────────────────────────────────────────────────────
/** Glass pane with a lit rim (cards, 26px). */
export const PANE =
  'rounded-[26px] border border-[color:var(--sy-rim)] bg-[var(--sy-glass)] shadow-[var(--sy-shadow)]';
/** shadcn <Card> override → glass pane (drops its ring). */
export const CARD = `${PANE} ring-0`;
/** Tile / inner panel (22px). */
export const TILE =
  'rounded-[22px] border border-[color:var(--sy-rim)] bg-[var(--sy-glass)] shadow-[var(--sy-shadow)]';
/** Recessed well (flat, no shadow). */
export const WELL = 'rounded-[16px] bg-[var(--sy-well)]';
/** Page title (DESIGN §4 / §7 page head). */
export const PAGE_TITLE =
  'text-[clamp(28px,2.6vw,38px)] font-semibold leading-[1.04] tracking-[-0.025em] text-[var(--sy-text)]';
/** Page subtitle under the title. */
export const PAGE_SUB = 'mt-2 max-w-3xl text-[13.5px] rtl:text-[15px] leading-relaxed text-[var(--sy-muted)]';
/** KPI stat value (21px/600, tabular). */
export const STAT_VALUE = 'text-[21px] font-semibold leading-[1.1] tracking-[-0.01em] tabular-nums text-[var(--sy-text)]';
/** Card title (15px/600, slight negative tracking). */
export const CARD_TITLE = 'text-[15px] rtl:text-[16.5px] font-semibold tracking-[-0.005em] text-[var(--sy-text)]';
/** Section heading inside a page (tight). */
export const SECTION_TITLE = 'text-[17px] font-semibold tracking-[-0.015em] text-[var(--sy-text)]';
/** Small label above a value (12.5px/600 muted). */
export const LABEL = 'block text-[12.5px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)]';
/** Hint line under a field. */
export const HINT = 'text-[12px] rtl:text-[13.5px] text-[var(--sy-muted)]';
/** Body / secondary text. */
export const TEXT = 'text-[var(--sy-text)]';
export const MUTED = 'text-[var(--sy-muted)]';

// ── Tables (DESIGN §9.7) ───────────────────────────────────────────
export const TABLE_WRAP = `${PANE} overflow-hidden`;
export const TR_HEAD = 'border-[color:var(--sy-line)] hover:bg-transparent hover:scale-100';
export const TR = 'border-[color:var(--sy-line)] hover:bg-[var(--sy-well)] hover:scale-100';
export const TH = 'h-auto px-3 py-2.5 text-start text-[12px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)]';
export const TD = 'px-3 py-3';

// ── Buttons (DESIGN §9.1) ──────────────────────────────────────────
const BTN_BASE =
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold whitespace-nowrap transition-[background-color,filter,border-color] disabled:opacity-45 disabled:cursor-not-allowed';
const BTN_MD = 'h-[42px] px-[18px] text-[13.5px] pointer-coarse:h-11';
const BTN_SM = 'h-[34px] px-3.5 text-[12.5px] rtl:text-[13.5px] pointer-coarse:h-11';
const INK = 'border border-transparent bg-[var(--sy-ink)] text-[var(--sy-on-ink)] hover:bg-[var(--sy-ink)] hover:brightness-110';
const GHOST = 'border border-[color:var(--sy-line-2)] bg-[var(--sy-glass)] text-[var(--sy-text)] hover:bg-[var(--sy-glass-2)] hover:text-[var(--sy-text)]';
const DANGER = 'border border-transparent bg-[var(--sy-tomato)] text-[var(--sy-on-tomato)] hover:bg-[var(--sy-tomato)] hover:brightness-110';

/** Primary action — one per area. */
export const BTN_INK = `${BTN_BASE} ${BTN_MD} ${INK}`;
export const BTN_INK_SM = `${BTN_BASE} ${BTN_SM} ${INK}`;
/** Secondary / cancel. */
export const BTN_GHOST = `${BTN_BASE} ${BTN_MD} ${GHOST}`;
export const BTN_GHOST_SM = `${BTN_BASE} ${BTN_SM} ${GHOST}`;
/** Destructive confirm. */
export const BTN_DANGER = `${BTN_BASE} ${BTN_MD} ${DANGER}`;
export const BTN_DANGER_SM = `${BTN_BASE} ${BTN_SM} ${DANGER}`;
/** Dense in-row text action (table rows, toolbars). */
export const ROW_ACTION =
  'inline-flex h-[30px] pointer-coarse:h-11 items-center rounded-full px-3 text-[12.5px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)] bg-transparent hover:bg-[var(--sy-well)] hover:text-[var(--sy-text)] transition-colors disabled:opacity-45';
export const ROW_ACTION_DANGER =
  'inline-flex h-[30px] pointer-coarse:h-11 items-center rounded-full px-3 text-[12.5px] rtl:text-[13.5px] font-semibold text-[var(--sy-bad)] bg-transparent hover:bg-[color-mix(in_srgb,var(--sy-tomato)_10%,transparent)] hover:text-[var(--sy-bad)] transition-colors disabled:opacity-45';
/** Inline text link. */
export const LINK =
  'font-semibold text-[var(--sy-text)] pointer-coarse:inline-block pointer-coarse:py-3 pointer-coarse:-my-3 underline decoration-[color:var(--sy-line-2)] underline-offset-4 hover:decoration-[color:var(--sy-text)]';

// ── Inputs (DESIGN §9.2) ───────────────────────────────────────────
/** Form field: 14px radius, 44px min height, focus = text-coloured border. */
export const INPUT =
  'min-h-[44px] w-full rounded-[14px] border border-[color:var(--sy-line-2)] bg-[var(--sy-glass-2)] px-4 py-2.5 text-[14px] text-[var(--sy-text)] outline-none placeholder:text-[var(--sy-faint)] focus:border-[color:var(--sy-text)] disabled:opacity-45';
/** shadcn <Input> override (same field look). */
export const INPUT_UI = `${INPUT} h-auto`;
/** Pill search input. */
export const INPUT_PILL =
  'h-[42px] pointer-coarse:h-11 w-full rounded-full border border-[color:var(--sy-line-2)] bg-[var(--sy-glass-2)] px-4 text-[14px] text-[var(--sy-text)] outline-none placeholder:text-[var(--sy-faint)] focus:border-[color:var(--sy-text)]';
/** Checkbox tinted to ink. */
export const CHECKBOX = 'size-4 pointer-coarse:size-5 accent-[var(--sy-ink)]';

// ── Chips (filter) ─────────────────────────────────────────────────
export const CHIP =
  'inline-flex h-[30px] pointer-coarse:h-11 items-center gap-1.5 rounded-full border border-[color:var(--sy-line)] bg-[var(--sy-glass-2)] px-3 text-[12.5px] rtl:text-[13.5px] font-semibold text-[var(--sy-muted)] hover:text-[var(--sy-text)] transition-colors';
export const CHIP_ON =
  'inline-flex h-[30px] pointer-coarse:h-11 items-center gap-1.5 rounded-full border border-transparent bg-[var(--sy-ink)] px-3 text-[12.5px] rtl:text-[13.5px] font-semibold text-[var(--sy-on-ink)]';

// ── Feedback banners ───────────────────────────────────────────────
const BANNER = 'rounded-[14px] border px-4 py-3 text-[13.5px]';
export const BANNER_OK = `${BANNER} text-[var(--sy-good)] border-[color:color-mix(in_srgb,var(--sy-good)_28%,transparent)] bg-[color-mix(in_srgb,var(--sy-good)_9%,transparent)]`;
export const BANNER_ERR = `${BANNER} text-[color-mix(in_srgb,var(--sy-bad)_72%,var(--sy-text))] border-[color:color-mix(in_srgb,var(--sy-bad)_28%,transparent)] bg-[color-mix(in_srgb,var(--sy-bad)_9%,transparent)]`;
export const BANNER_WARN = `${BANNER} text-[var(--sy-text)] border-[color:color-mix(in_srgb,var(--sy-butter)_55%,transparent)] bg-[color-mix(in_srgb,var(--sy-butter)_16%,transparent)]`;
export const BANNER_INFO = `${BANNER} text-[var(--sy-text)] border-[color:color-mix(in_srgb,var(--sy-pine)_28%,transparent)] bg-[color-mix(in_srgb,var(--sy-pine)_9%,transparent)]`;
export const TEXT_OK = 'text-[var(--sy-good)]';
export const TEXT_ERR = 'text-[color-mix(in_srgb,var(--sy-bad)_72%,var(--sy-text))]';
export const TEXT_WARN = 'text-[var(--sy-butter-ink)]';

// ── Pills, badges, status (DESIGN §9.5) ────────────────────────────
/** Status pill: well background, 7px tone dot, 12px/600 text. Pair with <span style={dot(tone)} />. */
export const STATUS =
  'inline-flex items-center gap-1.5 rounded-full bg-[var(--sy-well)] px-2.5 py-1 text-[12px] rtl:text-[13.5px] font-semibold leading-none text-[var(--sy-text)] whitespace-nowrap';
export const DOT = 'inline-block size-[7px] shrink-0 rounded-full';
export const dot = (tone) => ({ background: TONE[tone] || tone });

const BADGE_BASE = 'inline-flex items-center rounded-full px-[9px] py-[3px] text-[11px] rtl:text-[12.5px] font-bold leading-none whitespace-nowrap';
/** Solid tone badges — text always uses the matching --sy-on-* colour. */
export const BADGE = {
  butter: `${BADGE_BASE} bg-[var(--sy-butter)] text-[var(--sy-on-butter)]`,
  pine: `${BADGE_BASE} bg-[var(--sy-pine)] text-[var(--sy-on-pine)]`,
  tomato: `${BADGE_BASE} bg-[var(--sy-tomato)] text-[var(--sy-on-tomato)]`,
  ink: `${BADGE_BASE} bg-[var(--sy-ink)] text-[var(--sy-on-ink)]`,
  plain: `${BADGE_BASE} bg-[var(--sy-plain)] text-[var(--sy-on-plain)] border border-[color:var(--sy-line)]`,
  well: `${BADGE_BASE} bg-[var(--sy-well)] text-[var(--sy-muted)]`,
};

// ── Meters (DESIGN §9.8) ───────────────────────────────────────────
export const METER_TRACK = 'h-2 overflow-hidden rounded-full bg-[var(--sy-well)]';
export const METER_FILL = 'h-full rounded-full';

// ── Overlays (DESIGN §9.9) ─────────────────────────────────────────
/** Popover / menu panel + its items. */
export const POPOVER =
  'rounded-[18px] bg-[var(--sy-glass-3)] p-1.5 shadow-[var(--sy-shadow-pop)] text-[var(--sy-text)]';
export const MENU_ITEM =
  'flex w-full items-center gap-2 rounded-[12px] px-3 py-2 text-start text-[13px] rtl:text-[14px] font-semibold text-[var(--sy-text)] hover:bg-[var(--sy-well)]';
export const BACKDROP = 'bg-[var(--sy-backdrop)] backdrop-blur-[6px]';
export const MODAL =
  'rounded-[26px] bg-[var(--sy-glass-3)] shadow-[var(--sy-shadow-pop)] p-[22px] text-[var(--sy-text)]';
