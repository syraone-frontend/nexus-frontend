import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { useTheme } from '@/hooks/useTheme'
import LanguageSwitcher from '@/components/common/LanguageSwitcher.jsx'
import BrandMark from '@/components/brand/BrandMark'
import syraMark from '@/assets/syra-mark.png'

// Where to go after sign-in. `?next=` is honoured only for an in-app path
// ("/x", not "//host" or a full URL) so it can't redirect off-site.
function nextPath(search) {
  const next = new URLSearchParams(search).get('next')
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\') ? next : '/dashboard'
}

// Ticks every second on its own, so the login form doesn't re-render with it
function LiveClock() {
  const { t, i18n } = useTranslation('auth')
  const [now, setNow] = useState(new Date())

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(id)
  }, [])

  const localeTag = i18n.language?.startsWith('ar') ? 'ar' : 'en'
  // The topbar labels this clock "UTC", so format in UTC rather than the visitor's zone
  const timeLabel = now.toLocaleTimeString(localeTag, { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'UTC' })
  const dateLabel = now.toLocaleDateString(localeTag, { year: 'numeric', month: 'short', day: '2-digit', timeZone: 'UTC' })

  return (
    <>
      <span className="login-meta-item">{dateLabel}</span>
      <span className="login-meta-sep">·</span>
      <span className="login-meta-item login-meta-time">{timeLabel} {t('login.topbar.utc')}</span>
    </>
  )
}

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [focused, setFocused] = useState(null)
  const { login, isLoading, error } = useAuth()
  const { theme, toggleTheme } = useTheme()
  const navigate = useNavigate()
  const location = useLocation()
  const { t } = useTranslation('auth')
  // Set by the http interceptor when an admin deactivated this account
  const deactivated = new URLSearchParams(location.search).get('reason') === 'deactivated'
  const shownError = error || (deactivated ? t('errors:ACCOUNT_DEACTIVATED') : null)

  const handleSubmit = async (e) => {
    e.preventDefault()
    try {
      await login(email, password)
      navigate(nextPath(location.search))
    } catch {
      /* surfaced via store */
    }
  }

  return (
    <div className="login-root" data-theme={theme}>
      {/* Topbar */}
      <header className="login-topbar">
        <button onClick={() => navigate('/')} className="login-brand-btn">
          <BrandMark />
          <span className="login-brand-sub">{t('login.topbar.brandSub')}</span>
        </button>
        <div className="login-topbar-meta">
          <LiveClock />
          <span className="login-meta-sep">·</span>
          <span className="login-meta-item">{t('login.topbar.geo')}</span>
          <button
            type="button"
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

      {/* Split — card at the reading start · brand panel at the end */}
      <main className="login-split">
        {/* Left — the form card */}
        <section className="login-formcol">
          <div className="login-card">
            <div className="login-card-lang">
              <LanguageSwitcher />
            </div>

            <div className="login-card-head">
              <span className="login-card-mark"><BrandMark compact /></span>
              <span className="login-card-eyebrow">{t('login.card.eyebrow')}</span>
              <h2 className="login-card-title">{t('login.card.title')}</h2>
              <p className="login-card-desc">{t('login.card.desc')}</p>
            </div>

            <form onSubmit={handleSubmit} className="login-form">
              {shownError && (
                <div className="login-error">
                  <span className="login-error-dot" />
                  {shownError}
                </div>
              )}

              <div className="login-field">
                <label htmlFor="login-email" className="login-field-label">
                  {t('login.form.emailLabel')}
                </label>
                <div className="login-input-wrap">
                  <input
                    id="login-email"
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
                </div>
              </div>

              <div className="login-field">
                <label htmlFor="login-password" className="login-field-label">
                  {t('login.form.passwordLabel')}
                </label>
                <div className="login-input-wrap">
                  <input
                    id="login-password"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    onFocus={() => setFocused('password')}
                    onBlur={() => setFocused(null)}
                    placeholder={t('login.form.passwordPlaceholder')}
                    required
                    autoComplete="current-password"
                    className={`login-input has-toggle ${focused === 'password' ? 'is-focused' : ''}`}
                  />
                  <button
                    type="button"
                    className="login-pw-toggle"
                    onClick={() => setShowPassword((s) => !s)}
                    aria-label={showPassword ? t('login.form.hidePassword') : t('login.form.showPassword')}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-7-11-7a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 7 11 7a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                        <line x1="1" y1="1" x2="23" y2="23" />
                      </svg>
                    ) : (
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7-11-7-11-7z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              <button type="submit" disabled={isLoading} className="login-submit">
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
          </div>
        </section>

        {/* Right — calm brand panel: the Syra mark on a solid pine block */}
        <aside className="login-brandcol" aria-hidden="true">
          <div className="login-brandpanel">
            <span className="login-brandpanel-mark">
              <img src={syraMark} alt="" width="96" height="96" />
            </span>
            <div className="login-brandpanel-caption">
              <div className="login-brandpanel-line">{t('login.robot.line1')}</div>
              <div className="login-brandpanel-line is-sub">{t('login.robot.line2')}</div>
            </div>
          </div>
        </aside>
      </main>

      <footer className="login-footer">
        <span>{t('login.footer.copyright')}</span>
        <span>{t('login.footer.method')}</span>
      </footer>

      <style>{`
        /* Syra sign-in: the app-wide mesh shows through; glass card + pine brand panel.
           Every colour comes from the --sy-* tokens, so light/dark follow html.dark. */
        .login-root {
          position: fixed; inset: 0;
          background: transparent;
          color: var(--sy-text);
          font-family: var(--sy-font);
          font-weight: 500;
          display: grid;
          grid-template-rows: auto 1fr auto;
          /* Scroll when the card is taller than the window (short laptop
             screens, browser zoom), so the submit button is always reachable. */
          overflow-x: hidden;
          overflow-y: auto;
        }

        /* Topbar */
        .login-topbar {
          position: relative; z-index: 30;
          display: flex; justify-content: space-between; align-items: center;
          padding: 16px 28px;
        }
        .login-brand-btn {
          display: flex; align-items: center; gap: 12px;
          background: none; border: none; cursor: pointer; padding: 0;
          color: var(--sy-text);
        }
        .login-brand-sub {
          font-size: 12.5px; font-weight: 600; color: var(--sy-muted);
          border-inline-start: 1px solid var(--sy-line-2);
          padding-inline-start: 12px;
        }
        .login-topbar-meta {
          display: flex; align-items: center; gap: 10px;
          font-size: 12.5px; font-weight: 600;
          color: var(--sy-muted);
        }
        .login-meta-item { color: var(--sy-muted); }
        .login-meta-time { color: var(--sy-text); font-variant-numeric: tabular-nums; }
        .login-meta-sep { color: var(--sy-muted); }

        /* Theme toggle — glass icon button (moon in light, sun in dark) */
        .login-theme-toggle {
          margin-inline-start: 6px;
          width: 40px; height: 40px; border-radius: 50%;
          background: var(--sy-glass-2); border: 1px solid var(--sy-rim);
          color: var(--sy-text); cursor: pointer;
          display: inline-grid; place-items: center; padding: 0;
          transition: background-color .15s ease, border-color .15s ease;
        }
        .login-theme-toggle:hover { background: var(--sy-glass-3); border-color: var(--sy-line-2); }
        .login-theme-toggle svg { display: block; width: 18px; height: 18px; }

        /* Split — card · brand panel */
        .login-split {
          position: relative; z-index: 5;
          display: grid;
          grid-template-columns: minmax(440px, 1fr) minmax(0, 1fr);
          gap: 16px;
          padding: 8px 28px 8px;
          /* No min-height: 0 here: the row must grow to fit the card rather
             than shrink and slide the form under the footer. */
        }

        /* Form column — card, vertically centred */
        .login-formcol {
          position: relative; z-index: 6;
          display: flex; align-items: center; justify-content: center;
          padding: 24px 32px;
        }
        .login-card {
          position: relative;
          width: 100%; max-width: 460px;
          animation: loginFadeUp 0.7s cubic-bezier(.2, .8, .2, 1) both;
          background: var(--sy-glass);
          border: 1px solid var(--sy-rim);
          border-radius: var(--sy-r-card);
          box-shadow: var(--sy-shadow);
          padding: 36px 36px 28px;
        }

        .login-card-lang {
          position: absolute; top: 18px; inset-inline-end: 18px; z-index: 3; color: var(--sy-muted);
        }

        .login-card-head { margin-bottom: 26px; }
        .login-card-mark { display: inline-flex; margin-bottom: 22px; }
        .login-card-eyebrow {
          display: block; margin-bottom: 8px;
          font-size: 12.5px; font-weight: 600; color: var(--sy-muted);
        }
        .login-card-title {
          font-size: clamp(28px, 2.6vw, 34px); line-height: 1.06; font-weight: 600;
          letter-spacing: -.025em;
          margin: 0; color: var(--sy-text);
        }
        .login-card-desc {
          margin-top: 12px; font-size: 14px; line-height: 1.5; color: var(--sy-muted); max-width: 380px;
        }

        .login-form { display: flex; flex-direction: column; gap: 16px; }

        .login-error {
          background: color-mix(in srgb, var(--sy-bad) 9%, transparent);
          border: 1px solid color-mix(in srgb, var(--sy-bad) 28%, transparent);
          border-radius: 14px;
          padding: 10px 14px;
          font-size: 13px; font-weight: 600; color: var(--sy-bad);
          display: flex; align-items: center; gap: 10px;
        }
        .login-error-dot {
          width: 7px; height: 7px; border-radius: 50%;
          background: var(--sy-bad); flex-shrink: 0;
        }

        .login-field { display: flex; flex-direction: column; gap: 6px; }
        .login-field-label {
          display: flex; align-items: center; gap: 8px;
          font-size: 12.5px; font-weight: 600; color: var(--sy-muted);
        }
        .login-input-wrap { position: relative; display: flex; }
        .login-input {
          width: 100%; height: 48px; padding: 0 16px;
          background: var(--sy-glass-2); border: 1px solid var(--sy-line-2);
          border-radius: 14px;
          font: 500 14px/1.4 var(--sy-font); color: var(--sy-text);
          outline: none; transition: border-color .15s ease, background-color .15s ease;
        }
        .login-input.has-toggle { padding-inline-end: 52px; }
        .login-input::placeholder { color: var(--sy-muted); }
        .login-input:hover { border-color: color-mix(in srgb, var(--sy-text) 28%, transparent); }
        .login-input.is-focused, .login-input:focus { border-color: var(--sy-text); }
        .login-pw-toggle {
          position: absolute; inset-inline-end: 4px; top: 50%; transform: translateY(-50%);
          width: 40px; height: 40px; border-radius: 50%; display: grid; place-items: center;
          background: none; border: none; cursor: pointer; color: var(--sy-muted); padding: 0;
          transition: color .15s ease, background-color .15s ease;
        }
        .login-pw-toggle:hover { color: var(--sy-text); background: var(--sy-well); }

        .login-submit {
          margin-top: 8px; height: 48px;
          background: var(--sy-ink); color: var(--sy-on-ink);
          border: none; border-radius: 999px; cursor: pointer;
          font: 600 14px/1 var(--sy-font);
          display: flex; align-items: center; justify-content: center; gap: 10px;
          transition: filter .15s ease, opacity .15s ease;
        }
        .login-submit:hover:not(:disabled) { filter: brightness(1.15); }
        html.dark .login-submit:hover:not(:disabled) { filter: brightness(.92); }
        [dir="rtl"] .login-submit svg { transform: scaleX(-1); }
        .login-submit:disabled { opacity: .6; cursor: wait; }
        .login-submit-spinner {
          width: 14px; height: 14px;
          border: 2px solid color-mix(in srgb, var(--sy-on-ink) 30%, transparent); border-top-color: var(--sy-on-ink);
          border-radius: 50%; animation: loginSpin 0.9s linear infinite;
        }
        @keyframes loginSpin { to { transform: rotate(360deg); } }
        @keyframes loginFadeUp { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }

        .login-card-foot {
          margin-top: 22px; padding-top: 16px; border-top: 1px solid var(--sy-line);
          display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap;
          font-size: 12px; font-weight: 500; color: var(--sy-muted);
        }

        /* Brand column — one solid pine feature block with the Syra mark */
        .login-brandcol {
          position: relative; z-index: 4;
          display: flex; padding: 24px 0;
        }
        .login-brandpanel {
          position: relative; flex: 1;
          display: flex; flex-direction: column; align-items: center; justify-content: center;
          min-height: 420px;
          background: var(--sy-pine);
          color: var(--sy-on-pine);
          border: 1px solid color-mix(in srgb, var(--sy-on-pine) 16%, transparent);
          border-radius: var(--sy-r-card);
          box-shadow: var(--sy-shadow-tile);
          overflow: hidden;
        }
        /* Quiet concentric rings (borders only) give the mark a stage instead of a flat slab */
        .login-brandpanel::before, .login-brandpanel::after {
          content: ''; position: absolute; top: 50%; inset-inline-start: 50%;
          border-radius: 50%; pointer-events: none;
          border: 1px solid color-mix(in srgb, var(--sy-on-pine) 12%, transparent);
          transform: translate(-50%, -50%);
        }
        .login-brandpanel::before { width: 300px; height: 300px; }
        .login-brandpanel::after { width: 520px; height: 520px; border-color: color-mix(in srgb, var(--sy-on-pine) 7%, transparent); }
        html[dir="rtl"] .login-brandpanel::before, html[dir="rtl"] .login-brandpanel::after { transform: translate(50%, -50%); }
        .login-brandpanel-mark {
          width: 132px; height: 132px; border-radius: 34px;
          display: grid; place-items: center;
          position: relative; z-index: 1; overflow: hidden;
          background: var(--sy-brand-square);
          box-shadow: 0 0 0 6px color-mix(in srgb, var(--sy-on-pine) 10%, transparent), var(--sy-shadow-tile);
        }
        .login-brandpanel-mark img { width: 100%; height: 100%; object-fit: cover; }
        .login-brandpanel-caption {
          position: absolute; inset-inline: 28px; bottom: 24px;
          display: flex; flex-direction: column; gap: 4px; text-align: start;
        }
        .login-brandpanel-line { font-size: 15px; font-weight: 600; letter-spacing: -.005em; }
        .login-brandpanel-line.is-sub { font-size: 12.5px; font-weight: 500; opacity: .78; }

        /* Footer */
        .login-footer {
          position: relative; z-index: 30;
          display: flex; justify-content: space-between; gap: 12px;
          padding: 14px 28px 18px;
          font-size: 12px; font-weight: 500; color: var(--sy-muted);
        }

        @media (max-width: 980px) {
          /* Stack: brand panel becomes a short band above the card; the root scrolls. */
          .login-root {
            display: flex; flex-direction: column;
            overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch;
          }
          .login-topbar, .login-split, .login-footer { flex: 0 0 auto; }
          .login-split { grid-template-columns: minmax(0, 1fr); padding: 0 16px; }
          .login-brandcol { order: -1; padding: 8px 0 0; }
          .login-brandpanel { min-height: 150px; flex-direction: row; justify-content: flex-start; gap: 18px; padding: 20px 22px; }
          .login-brandpanel-mark { width: 72px; height: 72px; border-radius: 20px; }
          .login-brandpanel-mark img { width: 100%; height: 100%; }
          .login-brandpanel-caption { position: static; }
          .login-brandpanel::before, .login-brandpanel::after { display: none; }
          .login-formcol { padding: 16px 0 32px; }
          .login-topbar { padding: 14px 16px; }
          .login-topbar-meta > :not(.login-theme-toggle) { display: none; }
          .login-footer { flex-direction: column; gap: 6px; text-align: center; padding: 14px 16px 20px; }
        }
        /* Short desktop windows: tighten the card so it usually fits without scrolling */
        @media (min-width: 981px) and (max-height: 860px) {
          .login-card { padding: 28px 32px 22px; }
          .login-card-mark { margin-bottom: 16px; }
          .login-card-head { margin-bottom: 18px; }
          .login-form { gap: 12px; }
          .login-input { height: 46px; }
          .login-submit { height: 46px; }
          .login-card-foot { margin-top: 16px; padding-top: 12px; }
          .login-brandpanel { min-height: 360px; }
        }

        @media (max-width: 560px) {
          .login-card { padding: 26px 20px 22px; }
          .login-input { font-size: 16px; }
          .login-brand-sub { display: none; }
        }

        /* Arabic glyphs read smaller than Latin at the same size */
        html[lang="ar"] .login-field-label,
        html[lang="ar"] .login-card-eyebrow,
        html[lang="ar"] .login-brand-sub,
        html[lang="ar"] .login-topbar-meta { font-size: 14px; }
        html[lang="ar"] .login-card-desc,
        html[lang="ar"] .login-submit { font-size: 15px; }
        html[lang="ar"] .login-card-foot,
        html[lang="ar"] .login-footer { font-size: 13px; }

        @media (prefers-reduced-motion: reduce) {
          .login-card { animation: none; }
        }
      
        /* Arabic glyphs read smaller than Latin at the same size */
        html[lang="ar"] .login-brand-sub { font-size: 14px; }
        html[lang="ar"] .login-topbar-meta { font-size: 14px; }
        html[lang="ar"] .login-card-eyebrow { font-size: 14px; }
        html[lang="ar"] .login-error { font-size: 14px; }
        html[lang="ar"] .login-field-label { font-size: 14px; }
        html[lang="ar"] .login-card-foot { font-size: 13.5px; }
        html[lang="ar"] .login-brandpanel-line.is-sub { font-size: 14px; }
        html[lang="ar"] .login-footer { font-size: 13.5px; }
      `}</style>
    </div>
  )
}
