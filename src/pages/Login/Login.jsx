import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '@/hooks/useAuth'
import { useTheme } from '@/hooks/useTheme'
import LanguageSwitcher from '@/components/common/LanguageSwitcher.jsx'
import { SplineScene } from '@/components/ui/spline-scene'

// The robot — same Spline scene the retired pre-login page used.
const ROBOT_SCENE = 'https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode'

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
      <span className="login-meta-item">{dateLabel.toUpperCase()}</span>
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
  // The http client signs a deactivated account out to /login?reason=deactivated
  const signedOutNotice = new URLSearchParams(location.search).get('reason') === 'deactivated'
    ? t('errors:ACCOUNT_DEACTIVATED')
    : null

  // Map the global cursor onto the Spline canvas every frame so the robot tracks
  // the mouse EVERYWHERE on the page — all the time, including when the pointer is
  // over the robot itself (no dead zone). The whole viewport maps onto the canvas,
  // so the robot scans toward wherever the cursor is. (Ported from PreLogin; the
  // "pause while hovering the robot for native drag" gate was removed on request.)
  useEffect(() => {
    let raf = null
    let pending = null
    const FLAG = '__nexusForwarded'

    const flush = () => {
      raf = null
      if (!pending) return
      const canvas = document.querySelector('.login-robot canvas')
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      if (rect.width === 0 || rect.height === 0) return
      const { x, y } = pending
      const vw = window.innerWidth
      const vh = window.innerHeight
      const mappedX = rect.left + (x / vw) * rect.width
      const mappedY = rect.top + (y / vh) * rect.height
      const init = {
        clientX: mappedX, clientY: mappedY,
        bubbles: false, cancelable: false, composed: false,
        pointerType: 'mouse', isPrimary: true, pointerId: 1,
      }
      try {
        const pe = new PointerEvent('pointermove', init)
        pe[FLAG] = true
        canvas.dispatchEvent(pe)
      } catch { /* noop */ }
    }

    const onMove = (e) => {
      if (e[FLAG]) return // ignore our own synthetic events (avoid a feedback loop)
      pending = { x: e.clientX, y: e.clientY }
      if (raf == null) raf = requestAnimationFrame(flush)
    }

    window.addEventListener('pointermove', onMove)
    return () => {
      window.removeEventListener('pointermove', onMove)
      if (raf != null) cancelAnimationFrame(raf)
    }
  }, [])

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
          <span className="login-dot" />
          <span className="login-wordmark">{t('login.topbar.brandName')}</span>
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

      {/* Split — card LEFT · robot RIGHT */}
      <main className="login-split">
        {/* Left — the form card */}
        <section className="login-formcol">
          <div className="login-card">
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
              <p className="login-card-desc">{t('login.card.desc')}</p>
            </div>

            <form onSubmit={handleSubmit} className="login-form">
              {(error || signedOutNotice) && (
                <div className="login-error" role="alert">
                  <span className="login-error-dot" />
                  {error || signedOutNotice}
                </div>
              )}

              <div className="login-field">
                <label htmlFor="login-email" className="login-field-label">
                  <span className="login-field-index">01</span>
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
                  <span className="login-field-index">02</span>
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

        {/* Right — the robot */}
        <aside className="login-robotcol" aria-hidden="true">
          <div className="login-robot-spot" />
          <div className="login-robot-grid" />
          <div className="login-robot">
            <SplineScene scene={ROBOT_SCENE} className="login-robot-canvas" />
          </div>
          <div className="login-robot-veil" />
          <div className="login-robot-seam" />
          <div className="login-robot-caption">
            <div className="login-robot-cap-line">{t('login.robot.line1')}</div>
            <div className="login-robot-cap-line accent">{t('login.robot.line2')}</div>
          </div>
        </aside>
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
          /* Scroll when the card is taller than the window (short laptop
             screens, browser zoom), so the submit button is always reachable. */
          overflow-x: hidden;
          overflow-y: auto;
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
          /* fixed (not absolute): background layers stay on the window and
             don't add scroll space now that the page can scroll */
          content: ''; position: fixed; inset: 0; z-index: 50;
          pointer-events: none; opacity: 0.035; mix-blend-mode: overlay;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
        }

        /* horizon glow */
        .login-root::after {
          content: ''; position: fixed; inset: -200px;
          pointer-events: none; z-index: 0;
          background:
            radial-gradient(ellipse 600px 400px at 22% 26%, var(--rule), transparent 70%),
            radial-gradient(ellipse 520px 360px at 78% 78%, rgba(var(--accent-rgb),0.05), transparent 70%);
        }

        /* Topbar */
        .login-topbar {
          position: relative; z-index: 30;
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
          font-family: 'IBM Plex Mono', 'IBM Plex Sans Arabic', monospace;
          font-size: 10.5px; letter-spacing: 0.2em; text-transform: uppercase;
          color: var(--fg-2);
          border-inline-start: 1px solid var(--rule-3);
          padding-inline-start: 10px; margin-inline-start: 4px;
        }
        [dir="rtl"] .login-brand-sub {
          font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif;
          font-size: 12.5px; letter-spacing: 0; text-transform: none;
        }
        .login-topbar-meta {
          display: flex; align-items: center; gap: 10px;
          font-family: 'IBM Plex Mono', 'IBM Plex Sans Arabic', monospace;
          font-size: 10px; letter-spacing: 0.18em; text-transform: uppercase;
          color: var(--fg-3);
        }
        .login-meta-item { color: var(--fg-2); }
        .login-meta-time { color: var(--accent); font-variant-numeric: tabular-nums; }
        .login-meta-sep { opacity: 0.6; }

        /* Theme toggle — small accent-bordered circular button */
        .login-theme-toggle {
          margin-inline-start: 8px;
          width: 32px; height: 32px; border-radius: 50%;
          background: transparent; border: 1px solid var(--rule-3);
          color: var(--accent); cursor: pointer;
          display: inline-grid; place-items: center; padding: 0;
          transition: all 0.35s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .login-theme-toggle:hover {
          background: rgba(var(--accent-rgb), 0.1);
          border-color: var(--accent);
          transform: rotate(30deg);
          box-shadow: 0 0 20px rgba(var(--accent-rgb), 0.3);
        }
        .login-theme-toggle svg { display: block; }

        /* Split — card LEFT · robot RIGHT */
        .login-split {
          position: relative; z-index: 5;
          display: grid;
          grid-template-columns: minmax(440px, 0.92fr) 1.08fr;
          /* No min-height: 0 here: the row must grow to fit the card rather
             than shrink and slide the form under the footer. */
        }

        /* Left column — form card, vertically centered */
        .login-formcol {
          position: relative; z-index: 6;
          display: flex; align-items: center; justify-content: center;
          padding: 24px 56px;
        }
        .login-card {
          position: relative;
          width: 100%; max-width: 520px;
          animation: loginFadeUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) both;
          background:
            linear-gradient(135deg, var(--bg-card-1) 0%, var(--bg-card-2) 55%, var(--bg-card-3) 100%);
          border: 1px solid var(--card-border);
          padding: 52px 48px 40px;
          box-shadow:
            var(--card-shadow-1),
            0 0 0 1px var(--rule-2),
            0 0 60px -10px var(--card-glow),
            var(--card-shadow-2),
            var(--card-shadow-3);
        }
        .login-card::before {
          content: '';
          position: absolute; inset: 0;
          pointer-events: none;
          background: radial-gradient(ellipse 400px 120px at 50% 0%, var(--rule-2), transparent 70%);
        }
        .login-card-corners { position: absolute; inset: 0; pointer-events: none; z-index: 2; }
        .login-corner { position: absolute; width: 22px; height: 22px; }
        .login-corner.tl { top: -1px; left: -1px; border-top: 2px solid var(--accent); border-left: 2px solid var(--accent); box-shadow: -3px -3px 10px rgba(201,144,90,0.4); }
        .login-corner.tr { top: -1px; right: -1px; border-top: 2px solid var(--accent); border-right: 2px solid var(--accent); box-shadow: 3px -3px 10px rgba(201,144,90,0.4); }
        .login-corner.bl { bottom: -1px; left: -1px; border-bottom: 2px solid var(--accent); border-left: 2px solid var(--accent); box-shadow: -3px 3px 10px rgba(201,144,90,0.4); }
        .login-corner.br { bottom: -1px; right: -1px; border-bottom: 2px solid var(--accent); border-right: 2px solid var(--accent); box-shadow: 3px 3px 10px rgba(201,144,90,0.4); }

        .login-card-lang {
          position: absolute; top: 16px; right: 20px; z-index: 3; color: var(--fg-3);
        }
        [dir="rtl"] .login-card-lang { right: auto; left: 20px; }

        .login-card-head {
          padding-bottom: 24px; border-bottom: 1px solid var(--rule-2); margin-bottom: 24px;
        }
        .login-card-eyebrow {
          font-family: 'IBM Plex Mono', 'IBM Plex Sans Arabic', monospace;
          font-size: 9px; letter-spacing: 0.24em; text-transform: uppercase;
          color: var(--accent); display: block; margin-bottom: 10px;
        }
        .login-card-title {
          font-family: 'Instrument Serif', serif;
          font-size: 38px; line-height: 1.1; font-weight: 400; font-style: italic;
          margin: 0; color: var(--fg); letter-spacing: -0.015em;
        }
        .login-card-desc {
          margin-top: 14px; font-size: 14px; line-height: 1.65; color: var(--fg-4); max-width: 420px;
        }

        .login-form { display: flex; flex-direction: column; gap: 20px; }

        .login-error {
          background: rgba(255,100,100,0.06);
          border: 1px solid rgba(255,100,100,0.2);
          padding: 10px 14px;
          font-family: 'IBM Plex Mono', 'IBM Plex Sans Arabic', monospace;
          font-size: 11px; letter-spacing: 0.08em; color: #ff8080;
          display: flex; align-items: center; gap: 10px;
        }
        .login-error-dot {
          width: 6px; height: 6px; border-radius: 50%;
          background: #ff8080; box-shadow: 0 0 8px #ff8080; flex-shrink: 0;
        }

        .login-field { display: flex; flex-direction: column; gap: 8px; }
        .login-field-label {
          display: flex; align-items: center; gap: 8px;
          font-family: 'IBM Plex Mono', 'IBM Plex Sans Arabic', monospace;
          font-size: 10px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--fg-3);
        }
        .login-field-index {
          color: var(--accent); font-variant-numeric: tabular-nums;
          border: 1px solid rgba(201,144,90,0.25); padding: 1px 6px; letter-spacing: 0.12em;
        }
        .login-input-wrap { position: relative; display: flex; }
        .login-input {
          width: 100%; height: 56px; padding: 0 20px;
          background: var(--input-bg); border: 1px solid var(--rule-2);
          font-family: 'IBM Plex Sans', sans-serif; font-size: 14px; color: var(--fg);
          outline: none; transition: all 0.3s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .login-input.has-toggle { padding-inline-end: 56px; }
        .login-input::placeholder {
          color: var(--fg-6); font-family: 'IBM Plex Mono', 'IBM Plex Sans Arabic', monospace; font-size: 12px; letter-spacing: 0.1em;
        }
        .login-input:hover { border-color: rgba(201,144,90,0.25); }
        .login-input.is-focused, .login-input:focus {
          border-color: var(--accent); background: var(--input-bg-focus);
          box-shadow: 0 0 0 1px rgba(201,144,90,0.4), 0 0 30px rgba(201,144,90,0.15);
        }
        .login-pw-toggle {
          position: absolute; inset-inline-end: 8px; top: 50%; transform: translateY(-50%);
          width: 40px; height: 40px; display: grid; place-items: center;
          background: none; border: none; cursor: pointer; color: var(--fg-5); padding: 0;
          transition: color 0.2s;
        }
        .login-pw-toggle:hover { color: var(--accent); }
        .login-pw-toggle:focus-visible { outline: 1px solid var(--accent); outline-offset: 2px; }

        .login-submit {
          margin-top: 14px; height: 60px;
          background: var(--submit-bg); color: var(--submit-fg);
          border: none; cursor: pointer;
          font-family: 'IBM Plex Mono', 'IBM Plex Sans Arabic', monospace;
          font-size: 11px; letter-spacing: 0.22em; text-transform: uppercase; font-weight: 500;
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
        [dir="rtl"] .login-submit::before { transform: translateX(101%); }
        .login-submit:hover:not(:disabled)::before { transform: translateX(0); }
        .login-submit:hover:not(:disabled) {
          box-shadow: 0 16px 48px rgba(201,144,90,0.35), 0 0 0 1px rgba(201,144,90,0.3);
          transform: translateY(-2px);
        }
        .login-submit:disabled { opacity: 0.7; cursor: wait; }
        .login-submit-label, .login-submit svg, .login-submit-spinner { position: relative; z-index: 2; }
        .login-submit-spinner {
          width: 14px; height: 14px;
          border: 2px solid rgba(7,8,12,0.2); border-top-color: var(--submit-fg);
          border-radius: 50%; animation: loginSpin 0.9s linear infinite;
        }
        @keyframes loginSpin { to { transform: rotate(360deg); } }
        @keyframes loginFadeUp { from { opacity: 0; transform: translateY(20px); } to { opacity: 1; transform: none; } }

        .login-card-foot {
          margin-top: 24px; padding-top: 18px; border-top: 1px solid var(--rule);
          display: flex; justify-content: space-between;
          font-family: 'IBM Plex Mono', 'IBM Plex Sans Arabic', monospace;
          font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--fg-3);
        }
        [dir="rtl"] .login-card-foot {
          font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif;
          font-size: 12px; letter-spacing: 0; text-transform: none;
        }

        /* Right column — robot */
        .login-robotcol {
          position: relative; z-index: 4; overflow: hidden;
          border-inline-start: 1px solid var(--rule-2);
        }
        .login-robot {
          position: absolute; inset: 0; z-index: 3;
        }
        .login-robot-canvas { width: 100% !important; height: 100% !important; display: block; }
        /* Spline's default loading fallback */
        .login-robot .loader {
          position: absolute; top: 50%; left: 50%;
          width: 48px; height: 48px; margin: -24px 0 0 -24px;
          border: 1.5px solid var(--rule-3); border-top-color: var(--accent);
          border-radius: 50%; animation: loginSpin 1.1s linear infinite;
        }
        .login-robot-spot {
          position: absolute; inset: 0; z-index: 1; pointer-events: none;
          background: radial-gradient(ellipse 70% 60% at 60% 42%, rgba(var(--accent-rgb),0.10), transparent 72%);
        }
        .login-robot-grid {
          position: absolute; inset: 0; z-index: 2; pointer-events: none; opacity: 0.5;
          background-image:
            linear-gradient(var(--rule) 1px, transparent 1px),
            linear-gradient(90deg, var(--rule) 1px, transparent 1px);
          background-size: 64px 64px;
          -webkit-mask-image: radial-gradient(ellipse 80% 80% at 60% 50%, #000 30%, transparent 80%);
          mask-image: radial-gradient(ellipse 80% 80% at 60% 50%, #000 30%, transparent 80%);
        }
        .login-robot-veil {
          position: absolute; inset: 0; z-index: 4; pointer-events: none;
          background:
            linear-gradient(90deg, var(--bg) 0%, rgba(7,8,12,0.55) 14%, rgba(7,8,12,0.10) 34%, transparent 52%),
            linear-gradient(180deg, rgba(7,8,12,0.65) 0%, transparent 16%, transparent 78%, var(--bg) 100%);
        }
        [dir="rtl"] .login-robot-veil {
          background:
            linear-gradient(270deg, var(--bg) 0%, rgba(7,8,12,0.55) 14%, rgba(7,8,12,0.10) 34%, transparent 52%),
            linear-gradient(180deg, rgba(7,8,12,0.65) 0%, transparent 16%, transparent 78%, var(--bg) 100%);
        }
        .login-root[data-theme="light"] .login-robot-veil {
          background:
            linear-gradient(90deg, var(--bg) 0%, rgba(245,240,230,0.55) 14%, rgba(245,240,230,0.10) 34%, transparent 52%),
            linear-gradient(180deg, rgba(245,240,230,0.6) 0%, transparent 16%, transparent 80%, var(--bg) 100%);
        }
        .login-robot-seam {
          position: absolute; inset-inline-start: 0; top: 0; bottom: 0; width: 2px; z-index: 5;
          background: linear-gradient(180deg, transparent 8%, var(--accent) 42%, var(--accent) 58%, transparent 92%);
          opacity: 0.45;
        }
        .login-robot-caption {
          position: absolute; inset-inline-end: 28px; bottom: 22px; z-index: 6; text-align: end;
        }
        .login-robot-cap-line {
          font-family: 'IBM Plex Mono', 'IBM Plex Sans Arabic', monospace;
          font-size: 9px; letter-spacing: 0.22em; text-transform: uppercase; color: var(--fg-5);
        }
        .login-robot-cap-line.accent { color: var(--accent); margin-top: 4px; }
        [dir="rtl"] .login-robot-cap-line {
          font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif; letter-spacing: 0; text-transform: none;
        }

        /* Footer */
        .login-footer {
          position: relative; z-index: 30;
          display: flex; justify-content: space-between;
          padding: 14px 32px; border-top: 1px solid var(--rule);
          font-family: 'IBM Plex Mono', 'IBM Plex Sans Arabic', monospace;
          font-size: 10px; letter-spacing: 0.2em; text-transform: uppercase; color: var(--fg-4);
        }
        [dir="rtl"] .login-footer {
          font-family: 'IBM Plex Sans Arabic', system-ui, sans-serif;
          font-size: 12px; letter-spacing: 0; text-transform: none; color: var(--fg-3);
        }

        @media (max-width: 980px) {
          /* Stack: robot becomes a top band, card below; the root scrolls. */
          .login-root {
            display: flex; flex-direction: column;
            overflow-y: auto; overflow-x: hidden; -webkit-overflow-scrolling: touch;
          }
          .login-topbar, .login-split, .login-footer { flex: 0 0 auto; }
          .login-split { grid-template-columns: 1fr; }
          .login-robotcol {
            order: -1; height: 38vh; min-height: 280px;
            border-inline-start: none; border-bottom: 1px solid var(--rule-2);
          }
          .login-robot-veil {
            background: linear-gradient(180deg, rgba(7,8,12,0.5) 0%, transparent 22%, transparent 70%, var(--bg) 100%);
          }
          .login-robot-seam { display: none; }
          .login-formcol { padding: 32px 22px 44px; }
          .login-topbar { padding: 14px 20px; }
          .login-topbar-meta { display: none; }
          .login-footer { flex-direction: column; gap: 6px; text-align: center; }
        }
        /* Short desktop windows: tighten the card so it usually fits without scrolling */
        @media (min-width: 981px) and (max-height: 860px) {
          .login-card { padding: 36px 40px 28px; }
          .login-card-title { font-size: 32px; }
          .login-card-desc { margin-top: 10px; line-height: 1.55; }
          .login-card-head { padding-bottom: 18px; margin-bottom: 18px; }
          .login-form { gap: 14px; }
          .login-input { height: 50px; }
          .login-submit { height: 54px; }
          .login-card-foot { margin-top: 16px; padding-top: 14px; }
        }

        @media (max-width: 560px) {
          .login-card { padding: 32px 22px 28px; }
          .login-card-title { font-size: 30px; }
          .login-card-desc { font-size: 13px; }
          .login-input { height: 52px; padding: 0 16px; }
          .login-input.has-toggle { padding-inline-end: 52px; }
          .login-submit { height: 54px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .login-submit::before { transition: none; }
          .login-card { animation: none; }
        }
      `}</style>
    </div>
  )
}
