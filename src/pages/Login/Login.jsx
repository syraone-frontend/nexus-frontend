import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
// eslint-disable-next-line no-unused-vars -- used as JSX namespace (<motion.div>, <motion.h1>, etc.)
import { motion } from 'framer-motion'
import { useAuth } from '@/hooks/useAuth'
import { useTheme } from '@/hooks/useTheme'
import LanguageSwitcher from '@/components/common/LanguageSwitcher.jsx'

const FADE = (delay = 0) => ({
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.8, delay, ease: [0.16, 1, 0.3, 1] },
})

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [focused, setFocused] = useState(null)
  const [now, setNow] = useState(new Date())
  const { login, isLoading, error } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const { t, i18n } = useTranslation('auth')

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      await login(email, password)
      navigate('/dashboard')
    } catch {
      /* surfaced via store */
    }
  }

  const localeTag = i18n.language?.startsWith('ar') ? 'ar' : 'en'
  const timeLabel = now.toLocaleTimeString(localeTag, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false })
  const dateLabel = now.toLocaleDateString(localeTag, { year: 'numeric', month: 'short', day: '2-digit' })

  return (
    <div className="login-root" data-theme={theme}>
      {/* Topbar */}
      <header className="login-topbar">
        <button onClick={() => navigate('/')} className="login-brand-btn">
          <span className="login-dot" />
          <span className="login-wordmark">{t('login.topbar.brandName')}</span>
          <span className="login-brand-sub">{t('login.topbar.brandSub')}</span>
        </button>
        <div className="login-topbar-meta">
          <span className="login-meta-item">{dateLabel.toUpperCase()}</span>
          <span className="login-meta-sep">·</span>
          <span className="login-meta-item login-meta-time">{timeLabel} {t('login.topbar.utc')}</span>
          <span className="login-meta-sep">·</span>
          <span className="login-meta-item">{t('login.topbar.geo')}</span>
          <button
            className="login-theme-toggle"
            onClick={toggleTheme}
            aria-label={t('login.topbar.themeToggleSwitchTo', {
              mode: theme === 'dark' ? t('login.topbar.themeModeLight') : t('login.topbar.themeModeDark'),
            })}
            title={t('login.topbar.themeToggleSwitchTo', {
              mode: theme === 'dark' ? t('login.topbar.themeModeLight') : t('login.topbar.themeModeDark'),
            })}
          >
            {theme === 'dark' ? (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
              </svg>
            ) : (
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
              </svg>
            )}
          </button>
        </div>
      </header>

      {/* Split composition */}
      <main className="login-split">
        {/* Left — editorial statement */}
        <aside className="login-left">
          <motion.div {...FADE(0.1)} className="login-kicker">
            <span className="login-kicker-line" />
            {t('login.left.kicker')}
          </motion.div>

          <motion.h1 {...FADE(0.25)} className="login-headline">
            {t('login.left.headlineLine1')}<br />
            {t('login.left.headlineLine2Pre')}<em>{t('login.left.headlineLine2Em')}</em>
          </motion.h1>

          <motion.p {...FADE(0.4)} className="login-sub">
            {t('login.left.subLine1')}<br />
            {t('login.left.subLine2')}
          </motion.p>

          <motion.div {...FADE(0.55)} className="login-credits">
            <div className="login-credit-row">
              <span className="login-credit-label">{t('login.left.credits.methodLabel')}</span>
              <span className="login-credit-val">{t('login.left.credits.methodValue')}</span>
            </div>
            <div className="login-credit-row">
              <span className="login-credit-label">{t('login.left.credits.releaseLabel')}</span>
              <span className="login-credit-val">{t('login.left.credits.releaseValue')}</span>
            </div>
            <div className="login-credit-row">
              <span className="login-credit-label">{t('login.left.credits.governanceLabel')}</span>
              <span className="login-credit-val">{t('login.left.credits.governanceValue')}</span>
            </div>
          </motion.div>

          <motion.div {...FADE(0.7)} className="login-marquee">
            <div className="login-marquee-track">
              {t('login.left.marquee').repeat(3)}
            </div>
          </motion.div>
        </aside>

        {/* Right — the form */}
        <section className="login-right">
          <motion.div {...FADE(0.35)} className="login-card">
            <div className="login-card-corners" aria-hidden>
              <span className="login-corner tl" />
              <span className="login-corner tr" />
              <span className="login-corner bl" />
              <span className="login-corner br" />
            </div>

            <div className="login-card-lang">
              <LanguageSwitcher />
            </div>

            <div className="login-card-head">
              <span className="login-card-eyebrow">{t('login.card.eyebrow')}</span>
              <h2 className="login-card-title">{t('login.card.title')}</h2>
              <p className="login-card-desc">
                {t('login.card.desc')}
              </p>
            </div>

            <form onSubmit={handleSubmit} className="login-form">
              {error && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  transition={{ duration: 0.3 }}
                  className="login-error"
                >
                  <span className="login-error-dot" />
                  {error}
                </motion.div>
              )}

              <label className="login-field">
                <span className="login-field-label">
                  <span className="login-field-index">01</span>
                  {t('login.form.emailLabel')}
                </span>
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onFocus={() => setFocused('email')}
                  onBlur={() => setFocused(null)}
                  placeholder={t('login.form.emailPlaceholder')}
                  required
                  autoComplete="email"
                  className={`login-input ${focused === 'email' ? 'is-focused' : ''}`}
                />
              </label>

              <label className="login-field">
                <span className="login-field-label">
                  <span className="login-field-index">02</span>
                  {t('login.form.passwordLabel')}
                </span>
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onFocus={() => setFocused('password')}
                  onBlur={() => setFocused(null)}
                  placeholder={t('login.form.passwordPlaceholder')}
                  required
                  autoComplete="current-password"
                  className={`login-input ${focused === 'password' ? 'is-focused' : ''}`}
                />
              </label>

              <button
                type="submit"
                disabled={isLoading}
                className="login-submit"
              >
                <span className="login-submit-label">
                  {isLoading ? t('login.form.submitting') : t('login.form.submit')}
                </span>
                {!isLoading && (
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                )}
                {isLoading && <span className="login-submit-spinner" />}
              </button>
            </form>

            <div className="login-card-foot">
              <span>{t('login.cardFoot.encryption')}</span>
              <span>{t('login.cardFoot.session')}</span>
            </div>
          </motion.div>
        </section>
      </main>

      <footer className="login-footer">
        <span>{t('login.footer.copyright')}</span>
        <span>{t('login.footer.method')}</span>
      </footer>

      <style>{`
        /* Fonts self-hosted via @fontsource (src/fonts/latin.js) — no Google Fonts. */

        .login-root {
          /* Dark theme palette (default) */
          --bg: #07080c;
          --bg-card-1: #1c1a18;
          --bg-card-2: #141211;
          --bg-card-3: #0f0d0b;
          --input-bg: rgba(10,9,8,0.6);
          --input-bg-focus: rgba(26,25,24,0.8);
          --fg: #f4efe6;
          --fg-2: #d4cdc1;
          --fg-3: #b8b0a5;
          --fg-4: #a09786;
          --fg-5: #948c80;
          --fg-6: #7a7268;
          --accent: #c9905a;
          --accent-rgb: 201,144,90;
          --rule: rgba(201,144,90,0.08);
          --rule-2: rgba(201,144,90,0.12);
          --rule-3: rgba(201,144,90,0.18);
          --rule-strong: rgba(201,144,90,0.32);
          --grain-opacity: 0.035;
          --grain-blend: overlay;
          --card-border: rgba(201,144,90,0.35);
          --card-glow: rgba(201,144,90,0.22);
          --card-shadow-1: 0 1px 0 rgba(255,255,255,0.06) inset;
          --card-shadow-2: 0 50px 100px -20px rgba(0,0,0,0.8);
          --card-shadow-3: 0 20px 40px -10px rgba(0,0,0,0.5);
          --submit-bg: #f4efe6;
          --submit-fg: #07080c;

          position: fixed; inset: 0;
          background: var(--bg);
          color: var(--fg);
          font-family: 'IBM Plex Sans', system-ui, sans-serif;
          font-weight: 300;
          display: grid;
          grid-template-rows: auto 1fr auto;
          overflow: hidden;
        }

        /* Light theme override — warm cream page with deep tungsten ink */
        .login-root[data-theme="light"] {
          --bg: #f5f0e6;
          --bg-card-1: #ffffff;
          --bg-card-2: #fbf6ec;
          --bg-card-3: #f5f0e6;
          --input-bg: #fdfaf3;
          --input-bg-focus: #ffffff;
          --fg: #2a221a;
          --fg-2: #4a3f33;
          --fg-3: #5e5244;
          --fg-4: #756752;
          --fg-5: #8a7d68;
          --fg-6: #a09686;
          --accent: #a86a2c;
          --accent-rgb: 168,106,44;
          --rule: rgba(168,106,44,0.12);
          --rule-2: rgba(168,106,44,0.18);
          --rule-3: rgba(168,106,44,0.24);
          --rule-strong: rgba(168,106,44,0.4);
          --grain-opacity: 0.05;
          --grain-blend: multiply;
          --card-border: rgba(168,106,44,0.35);
          --card-glow: rgba(168,106,44,0.18);
          --card-shadow-1: 0 1px 0 rgba(255,255,255,1) inset;
          --card-shadow-2: 0 40px 80px -20px rgba(168,106,44,0.2);
          --card-shadow-3: 0 12px 24px -8px rgba(168,106,44,0.15);
          --submit-bg: #2a221a;
          --submit-fg: #f5f0e6;
        }

        /* film grain */
        .login-root::before {
          content: ''; position: absolute; inset: 0; z-index: 50;
          pointer-events: none; opacity: 0.035; mix-blend-mode: overlay;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
        }

        /* horizon glow */
        .login-root::after {
          content: ''; position: absolute; inset: -200px;
          pointer-events: none; z-index: 0;
          background:
            radial-gradient(ellipse 600px 400px at 30% 20%, var(--rule), transparent 70%),
            radial-gradient(ellipse 500px 350px at 80% 80%, rgba(201,144,90,0.05), transparent 70%);
        }

        /* Topbar */
        .login-topbar {
          position: relative; z-index: 10;
          display: flex; justify-content: space-between; align-items: center;
          padding: 16px 32px;
          border-bottom: 1px solid var(--rule);
        }
        .login-brand-btn {
          display: flex; align-items: baseline; gap: 8px;
          background: none; border: none; cursor: pointer; padding: 0;
        }
        .login-dot {
          width: 7px; height: 7px; border-radius: 50%;
          background: var(--accent);
          box-shadow: 0 0 12px rgba(201,144,90,0.6);
          display: inline-block; transform: translateY(-2px);
        }
        .login-wordmark {
          font-family: 'Instrument Serif', serif;
          font-style: italic; font-size: 22px; color: var(--fg);
          letter-spacing: -0.01em;
        }
        .login-brand-sub {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10.5px; letter-spacing: 0.2em; text-transform: uppercase;
          color: var(--fg-2);
          border-inline-start: 1px solid var(--rule-3);
          padding-inline-start: 10px; margin-inline-start: 4px;
        }
        [dir="rtl"] .login-brand-sub {
          font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif;
          font-size: 12.5px;
          letter-spacing: 0;
          text-transform: none;
        }
        .login-topbar-meta {
          display: flex; align-items: center; gap: 10px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase;
          color: var(--fg-3);
        }
        .login-meta-item { color: var(--fg-2); }
        .login-meta-time { color: var(--accent); font-variant-numeric: tabular-nums; }
        .login-meta-sep { opacity: 0.6; }

        /* Theme toggle — small accent-bordered circular button */
        .login-theme-toggle {
          margin-left: 8px;
          width: 32px; height: 32px;
          border-radius: 50%;
          background: transparent;
          border: 1px solid var(--rule-3);
          color: var(--accent);
          cursor: pointer;
          display: inline-grid; place-items: center;
          transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1);
          padding: 0;
        }
        .login-theme-toggle:hover {
          background: rgba(var(--accent-rgb), 0.1);
          border-color: var(--accent);
          transform: rotate(30deg);
          box-shadow: 0 0 20px rgba(var(--accent-rgb), 0.3);
        }
        .login-theme-toggle svg { display: block; }

        /* Split layout */
        .login-split {
          position: relative; z-index: 5;
          display: grid;
          grid-template-columns: 1fr 640px;
          align-items: center;
          padding: 24px 48px;
          gap: 80px;
          min-height: 0;
        }

        /* Left */
        .login-left {
          padding-right: 20px;
          max-width: 680px;
        }
        .login-kicker {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px; letter-spacing: 0.3em; text-transform: uppercase;
          color: var(--accent);
          display: flex; align-items: center; gap: 12px;
          margin-bottom: 24px;
        }
        .login-kicker-line {
          width: 32px; height: 1px; background: var(--accent); display: block;
        }
        .login-headline {
          font-family: 'Instrument Serif', serif;
          font-size: clamp(48px, 5.5vw, 88px);
          font-weight: 400; line-height: 0.92;
          letter-spacing: -0.022em;
          margin: 0;
          background: linear-gradient(180deg, var(--fg) 20%, var(--fg-3) 100%);
          -webkit-background-clip: text; -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        .login-headline em {
          font-style: italic;
          -webkit-text-fill-color: var(--accent);
          text-shadow: 0 0 40px rgba(201,144,90,0.22);
        }
        .login-sub {
          margin-top: 20px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11.5px; letter-spacing: 0.16em; text-transform: uppercase;
          color: var(--fg-3); line-height: 1.9;
        }
        [dir="rtl"] .login-sub {
          font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif;
          font-size: 14px;
          letter-spacing: 0;
          text-transform: none;
          line-height: 1.85;
          color: var(--fg-3);
        }

        .login-credits {
          margin-top: 36px;
          padding-top: 20px;
          border-top: 1px solid var(--rule-2);
          display: flex; flex-direction: column; gap: 10px;
          max-width: 380px;
        }
        .login-credit-row {
          display: flex; justify-content: space-between;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase;
        }
        .login-credit-label { color: var(--fg-3); }
        .login-credit-val { color: var(--fg); }
        [dir="rtl"] .login-credit-row {
          font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif;
          font-size: 13px;
          letter-spacing: 0;
          text-transform: none;
        }

        .login-marquee {
          margin-top: 36px;
          overflow: hidden;
          border-top: 1px solid var(--rule);
          border-bottom: 1px solid var(--rule);
          padding: 10px 0;
          max-width: 540px;
        }
        .login-marquee-track {
          display: inline-block; white-space: nowrap;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px; letter-spacing: 0.26em;
          color: var(--fg-4);
          animation: loginMarquee 60s linear infinite;
        }
        [dir="rtl"] .login-marquee-track {
          font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif;
          font-size: 12px;
          letter-spacing: 0.05em;
          color: var(--fg-3);
        }
        @keyframes loginMarquee {
          from { transform: translateX(0); }
          to   { transform: translateX(-33.33%); }
        }

        /* Right — card */
        .login-right {
          display: flex; justify-content: center;
        }
        .login-card {
          position: relative;
          width: 100%; max-width: 580px;
          background:
            linear-gradient(135deg, var(--bg-card-1) 0%, var(--bg-card-2) 55%, var(--bg-card-3) 100%);
          border: 1px solid var(--card-border);
          padding: 56px 52px 44px;
          box-shadow:
            var(--card-shadow-1),
            0 0 0 1px var(--rule-2),
            0 0 60px -10px var(--card-glow),
            var(--card-shadow-2),
            var(--card-shadow-3);
        }
        /* subtle inner top-light so the card reads like a lit panel */
        .login-card::before {
          content: '';
          position: absolute; inset: 0;
          pointer-events: none;
          background: radial-gradient(ellipse 400px 120px at 50% 0%, var(--rule-2), transparent 70%);
        }
        .login-card-corners { position: absolute; inset: 0; pointer-events: none; z-index: 2; }
        .login-corner {
          position: absolute; width: 22px; height: 22px;
        }
        .login-corner.tl {
          top: -1px; left: -1px;
          border-top: 2px solid var(--accent); border-left: 2px solid var(--accent);
          box-shadow: -3px -3px 10px rgba(201,144,90,0.4);
        }
        .login-corner.tr {
          top: -1px; right: -1px;
          border-top: 2px solid var(--accent); border-right: 2px solid var(--accent);
          box-shadow: 3px -3px 10px rgba(201,144,90,0.4);
        }
        .login-corner.bl {
          bottom: -1px; left: -1px;
          border-bottom: 2px solid var(--accent); border-left: 2px solid var(--accent);
          box-shadow: -3px 3px 10px rgba(201,144,90,0.4);
        }
        .login-corner.br {
          bottom: -1px; right: -1px;
          border-bottom: 2px solid var(--accent); border-right: 2px solid var(--accent);
          box-shadow: 3px 3px 10px rgba(201,144,90,0.4);
        }

        /* Language switcher inside the card — top-right (top-left in RTL) */
        .login-card-lang {
          position: absolute;
          top: 16px;
          right: 20px;
          z-index: 3;
          color: var(--fg-3);
        }
        [dir="rtl"] .login-card-lang {
          right: auto;
          left: 20px;
        }

        .login-card-head {
          padding-bottom: 24px;
          border-bottom: 1px solid var(--rule-2);
          margin-bottom: 24px;
        }
        .login-card-eyebrow {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 9px; letter-spacing: 0.24em; text-transform: uppercase;
          color: var(--accent);
          display: block; margin-bottom: 10px;
        }
        .login-card-title {
          font-family: 'Instrument Serif', serif;
          font-size: 38px; line-height: 1.1;
          font-weight: 400; font-style: italic;
          margin: 0;
          color: var(--fg);
          letter-spacing: -0.015em;
        }
        .login-card-desc {
          margin-top: 14px;
          font-size: 14px; line-height: 1.65;
          color: var(--fg-4);
          max-width: 420px;
        }

        .login-form {
          display: flex; flex-direction: column; gap: 20px;
        }

        .login-error {
          background: rgba(255,100,100,0.06);
          border: 1px solid rgba(255,100,100,0.2);
          padding: 10px 14px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px; letter-spacing: 0.08em;
          color: #ff8080;
          display: flex; align-items: center; gap: 10px;
        }
        .login-error-dot {
          width: 6px; height: 6px; border-radius: 50%;
          background: #ff8080;
          box-shadow: 0 0 8px #ff8080;
          flex-shrink: 0;
        }

        .login-field {
          display: flex; flex-direction: column; gap: 8px;
        }
        .login-field-label {
          display: flex; align-items: center; gap: 8px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px; letter-spacing: 0.22em; text-transform: uppercase;
          color: var(--fg-3);
        }
        .login-field-index {
          color: var(--accent);
          font-variant-numeric: tabular-nums;
          border: 1px solid rgba(201,144,90,0.25);
          padding: 1px 6px;
          letter-spacing: 0.12em;
        }
        .login-input {
          width: 100%; height: 56px;
          padding: 0 20px;
          background: var(--input-bg);
          border: 1px solid var(--rule-2);
          font-family: 'IBM Plex Sans', sans-serif;
          font-size: 14px;
          color: var(--fg);
          outline: none;
          transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .login-input::placeholder {
          color: var(--fg-6);
          font-family: 'IBM Plex Mono', monospace;
          font-size: 12px;
          letter-spacing: 0.1em;
        }
        .login-input:hover {
          border-color: rgba(201,144,90,0.25);
        }
        .login-input.is-focused,
        .login-input:focus {
          border-color: var(--accent);
          background: var(--input-bg-focus);
          box-shadow:
            0 0 0 1px rgba(201,144,90,0.4),
            0 0 30px rgba(201,144,90,0.15);
        }

        .login-submit {
          margin-top: 14px;
          height: 60px;
          background: var(--submit-bg);
          color: var(--submit-fg);
          border: none;
          cursor: pointer;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px; letter-spacing: 0.22em; text-transform: uppercase;
          font-weight: 500;
          display: flex; align-items: center; justify-content: center; gap: 12px;
          position: relative; overflow: hidden;
          transition: all 0.45s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .login-submit::before {
          content: ''; position: absolute; inset: 0;
          background: linear-gradient(135deg, var(--accent), #e3a766);
          transform: translateX(-101%);
          transition: transform 0.55s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .login-submit:hover:not(:disabled)::before { transform: translateX(0); }
        .login-submit:hover:not(:disabled) {
          box-shadow:
            0 16px 48px rgba(201,144,90,0.35),
            0 0 0 1px rgba(201,144,90,0.3);
          transform: translateY(-2px);
        }
        .login-submit:disabled {
          opacity: 0.7; cursor: wait;
        }
        .login-submit-label, .login-submit svg, .login-submit-spinner {
          position: relative; z-index: 2;
        }
        .login-submit-spinner {
          width: 14px; height: 14px;
          border: 2px solid rgba(7,8,12,0.2);
          border-top-color: var(--submit-fg);
          border-radius: 50%;
          animation: loginSpin 0.9s linear infinite;
        }
        @keyframes loginSpin { to { transform: rotate(360deg); } }

        .login-card-foot {
          margin-top: 24px;
          padding-top: 18px;
          border-top: 1px solid var(--rule);
          display: flex; justify-content: space-between;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase;
          color: var(--fg-3);
        }
        [dir="rtl"] .login-card-foot {
          font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif;
          font-size: 12px;
          letter-spacing: 0;
          text-transform: none;
        }

        /* Footer */
        .login-footer {
          position: relative; z-index: 10;
          display: flex; justify-content: space-between;
          padding: 14px 32px;
          border-top: 1px solid var(--rule);
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase;
          color: var(--fg-4);
        }
        [dir="rtl"] .login-footer {
          font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif;
          font-size: 12px;
          letter-spacing: 0;
          text-transform: none;
          color: var(--fg-3);
        }

        @media (max-width: 900px) {
          /* The desktop layout pins the page to the viewport and clips overflow.
             On a phone the stacked hero + form is taller than the screen, so the
             root becomes a flex-column scroll container; children keep their
             natural height (flex:0 0 auto) so nothing collapses or overlaps. */
          .login-root {
            display: flex;
            flex-direction: column;
            overflow-y: auto;
            overflow-x: hidden;
            -webkit-overflow-scrolling: touch;
          }
          .login-topbar, .login-split, .login-footer { flex: 0 0 auto; }
          .login-split {
            grid-template-columns: 1fr;
            gap: 28px;
            padding: 28px 20px 40px;
            align-items: start;
            min-height: auto;
          }
          .login-left { padding-right: 0; text-align: center; }
          .login-kicker, .login-credits, .login-marquee, .login-sub { display: none; }
          .login-headline { font-size: clamp(34px, 9vw, 52px); }
          .login-topbar { padding: 14px 20px; }
          .login-topbar-meta { display: none; }
          .login-footer { flex-direction: column; gap: 6px; text-align: center; }
        }

        @media (max-width: 560px) {
          .login-card { padding: 32px 22px 28px; }
          .login-card-title { font-size: 30px; }
          .login-card-desc { font-size: 13px; }
          .login-input { height: 52px; padding: 0 16px; }
          .login-submit { height: 54px; }
          .login-card-foot { gap: 8px; }
        }
      `}</style>
    </div>
  )
}
