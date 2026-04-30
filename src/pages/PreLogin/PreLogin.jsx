import { useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { motion } from 'framer-motion'
import { SplineScene } from '@/components/ui/spline-scene'
import { Spotlight } from '@/components/ui/spotlight'
import { GlassButton, GlassFilter } from '@/components/ui/liquid-glass'

const FADE = (delay = 0) => ({
  initial: { opacity: 0, y: 24 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.9, delay, ease: [0.16, 1, 0.3, 1] },
})

export default function PreLogin() {
  const { t } = useTranslation('common')
  const navigate = useNavigate()

  // Forward pointer moves to the Spline canvas ONLY when the cursor is
  // outside the Spline container. Inside, Spline handles events natively
  // (drag to rotate, scroll to zoom). A cursorInside flag tracked via
  // enter/leave listeners on the container gates the forwarder.
  useEffect(() => {
    let raf = null
    let pending = null
    let cursorInside = false
    const FLAG = '__nexusForwarded'

    const flush = () => {
      raf = null
      if (!pending) return
      const canvas = document.querySelector('.prelogin-spline canvas')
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
      if (e[FLAG] || cursorInside) return
      pending = { x: e.clientX, y: e.clientY }
      if (raf == null) raf = requestAnimationFrame(flush)
    }

    const splineEl = document.querySelector('.prelogin-spline')
    const onEnter = () => { cursorInside = true }
    const onLeave = () => { cursorInside = false }

    window.addEventListener('pointermove', onMove)
    splineEl?.addEventListener('pointerenter', onEnter)
    splineEl?.addEventListener('pointerleave', onLeave)

    return () => {
      window.removeEventListener('pointermove', onMove)
      splineEl?.removeEventListener('pointerenter', onEnter)
      splineEl?.removeEventListener('pointerleave', onLeave)
      if (raf != null) cancelAnimationFrame(raf)
    }
  }, [])

  return (
    <div className="prelogin">
      <GlassFilter />
      <Spotlight className="-top-40 left-0 md:left-60 md:-top-20" fill="white" />

      {/* Spline 3D — pointer-events enabled so you can drag/zoom the robot
          when your cursor is directly over it. When the cursor is elsewhere
          on the page, the synthetic forwarder (below) drives tracking. */}
      <div className="prelogin-spline">
        <SplineScene
          scene="https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode"
          className="w-full h-full"
        />
      </div>

      {/* Gradient veil */}
      <div className="prelogin-veil" />

      {/* Decorative left accent bar */}
      <div className="prelogin-accent-bar" />

      {/* Top bar */}
      <header className="prelogin-header">
        <div className="prelogin-brand-group">
          <span className="prelogin-dot" />
          <span className="prelogin-wordmark">Nexus</span>
          <span className="prelogin-tag">{t('preLogin.tag')}</span>
        </div>
        <nav className="prelogin-header-nav">
          <span className="prelogin-live-badge">
            <span className="prelogin-live-dot" />
            {t('preLogin.live')}
          </span>
          <a href="/landing.html" className="prelogin-link">{t('preLogin.fullOverview')}</a>
          <button onClick={() => navigate('/login')} className="prelogin-signin">
            {t('preLogin.signIn')} →
          </button>
        </nav>
      </header>

      {/* Main content */}
      <main className="prelogin-main">
        <div className="prelogin-content">
          <motion.div {...FADE(0.15)} className="prelogin-eyebrow">
            <span className="prelogin-eyebrow-line" />
            {t('preLogin.eyebrow')}
          </motion.div>

          <motion.h1 {...FADE(0.3)} className="prelogin-h1">
            {t('preLogin.h1Line1')}<br />
            {t('preLogin.h1Line2Pre')} <em>{t('preLogin.h1Line2Em')}</em>
          </motion.h1>

          <motion.p {...FADE(0.5)} className="prelogin-body">
            {t('preLogin.body')}
          </motion.p>

          {/* Tech pills */}
          <motion.div {...FADE(0.6)} className="prelogin-pills">
            {['2PL IRT', 'GGUM', 'CFA', 'EAP'].map(t => (
              <span key={t} className="prelogin-pill">{t}</span>
            ))}
          </motion.div>

          {/* CTA — liquid glass */}
          <motion.div {...FADE(0.7)} className="prelogin-cta-row">
            <div className="pointer-events-auto">
              <GlassButton onClick={() => navigate('/login')} className="prelogin-glass-primary">
                <div className="flex items-center gap-3 text-white">
                  <span style={{
                    fontFamily: "'IBM Plex Mono', monospace",
                    fontSize: 11,
                    letterSpacing: '0.18em',
                    textTransform: 'uppercase',
                    fontWeight: 500,
                  }}>
                    {t('preLogin.enterPlatform')}
                  </span>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                    <path d="M5 12h14M12 5l7 7-7 7"/>
                  </svg>
                </div>
              </GlassButton>
            </div>
            <a href="/landing.html" className="prelogin-cta-ghost">
              {t('preLogin.exploreMethod')}
            </a>
          </motion.div>

          {/* Stats */}
          <motion.div {...FADE(0.9)} className="prelogin-stats">
            {[
              ['214', t('preLogin.stats.items'), t('preLogin.stats.itemsSub')],
              ['34', t('preLogin.stats.dimensions'), t('preLogin.stats.dimensionsSub')],
              ['17', t('preLogin.stats.engines'), t('preLogin.stats.enginesSub')],
              ['5', t('preLogin.stats.domains'), t('preLogin.stats.domainsSub')],
            ].map(([num, label, sub]) => (
              <div key={label} className="prelogin-stat">
                <div className="prelogin-stat-num">{num}</div>
                <div className="prelogin-stat-label">{label}</div>
                <div className="prelogin-stat-sub">{sub}</div>
              </div>
            ))}
          </motion.div>
        </div>
      </main>

      {/* Footer */}
      <footer className="prelogin-footer">
        <span>{t('preLogin.footerLeft')}</span>
        <span>{t('preLogin.footerRight')}</span>
      </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=IBM+Plex+Mono:wght@300;400;500&family=IBM+Plex+Sans:wght@300;400;500;600&display=swap');

        .prelogin {
          position: fixed; inset: 0;
          background: #07080c;
          color: #f4efe6;
          overflow: hidden;
          font-family: 'IBM Plex Sans', system-ui, sans-serif;
          font-weight: 300;
        }

        /* grain */
        .prelogin::before {
          content: ''; position: absolute; inset: 0; z-index: 50;
          pointer-events: none; opacity: 0.035; mix-blend-mode: overlay;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
        }

        .prelogin-spline {
          position: fixed; top: 0; right: 0;
          width: 72vw; height: 100vh; z-index: 1;
        }

        .prelogin-veil {
          position: fixed; inset: 0; z-index: 2; pointer-events: none;
          background:
            linear-gradient(90deg,
              #07080c 0%,
              rgba(7,8,12,0.92) 28%,
              rgba(7,8,12,0.5) 48%,
              rgba(7,8,12,0.12) 65%,
              transparent 80%),
            linear-gradient(180deg,
              rgba(7,8,12,0.6) 0%,
              transparent 15%,
              transparent 85%,
              rgba(7,8,12,0.7) 100%);
        }

        .prelogin-accent-bar {
          position: fixed; left: 0; top: 0; bottom: 0;
          width: 3px; z-index: 30;
          background: linear-gradient(180deg, transparent 10%, #c9905a 40%, #c9905a 60%, transparent 90%);
          opacity: 0.5;
        }


        .prelogin-header {
          position: absolute; top: 0; left: 0; right: 0; z-index: 30;
          display: flex; justify-content: space-between; align-items: center;
          padding: 18px 32px 18px 20px;
          pointer-events: auto;
        }
        .prelogin-brand-group {
          display: flex; align-items: baseline; gap: 8px; padding-left: 14px;
        }
        .prelogin-dot {
          width: 7px; height: 7px; border-radius: 50%;
          background: #c9905a;
          box-shadow: 0 0 12px rgba(201,144,90,0.5);
          display: inline-block; transform: translateY(-1px);
        }
        .prelogin-wordmark {
          font-family: 'Instrument Serif', serif;
          font-style: italic; font-size: 24px; letter-spacing: -0.01em;
        }
        .prelogin-tag {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 9px; letter-spacing: 0.2em; text-transform: uppercase;
          color: #5a544a; border-left: 1px solid #1a1918;
          padding-left: 10px; margin-left: 4px;
        }
        .prelogin-header-nav {
          display: flex; align-items: center; gap: 20px;
        }
        .prelogin-live-badge {
          display: flex; align-items: center; gap: 6px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 9px; letter-spacing: 0.18em; text-transform: uppercase;
          color: #6be89a; opacity: 0.7;
        }
        .prelogin-live-dot {
          width: 6px; height: 6px; border-radius: 50%; background: #6be89a;
          animation: livePulse 2s ease-in-out infinite;
        }
        @keyframes livePulse {
          0%, 100% { opacity: 1; box-shadow: 0 0 0 0 rgba(107,232,154,0.6); }
          50% { opacity: 0.6; box-shadow: 0 0 0 6px rgba(107,232,154,0); }
        }
        .prelogin-link {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase;
          color: #756d62; text-decoration: none; transition: color 0.3s;
        }
        .prelogin-link:hover { color: #c4bdb1; }
        .prelogin-signin {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px; letter-spacing: 0.16em; text-transform: uppercase;
          color: #c9905a; background: none;
          border: 1px solid rgba(201,144,90,0.25);
          padding: 7px 18px; cursor: pointer; transition: all 0.3s;
        }
        .prelogin-signin:hover {
          background: rgba(201,144,90,0.08);
          border-color: rgba(201,144,90,0.5);
        }

        .prelogin-main {
          position: relative; z-index: 5;
          height: 100vh; display: flex; align-items: center;
          padding: 70px 0 50px;
          pointer-events: none;
        }
        .prelogin-content {
          padding-left: 48px; max-width: 580px;
        }

        .prelogin-eyebrow {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px; letter-spacing: 0.3em; text-transform: uppercase;
          color: #c9905a; margin-bottom: 24px;
          display: flex; align-items: center; gap: 12px;
        }
        .prelogin-eyebrow-line {
          width: 32px; height: 1px; background: #c9905a; display: block;
        }

        .prelogin-h1 {
          font-family: 'Instrument Serif', serif;
          font-size: clamp(38px, 4.2vw, 74px);
          font-weight: 400; line-height: 0.94; letter-spacing: -0.02em;
          margin: 0;
          background: linear-gradient(180deg, #f4efe6 20%, #9a9388 100%);
          -webkit-background-clip: text; -webkit-text-fill-color: transparent;
          background-clip: text;
        }
        .prelogin-h1 em {
          font-style: italic;
          background: none; -webkit-text-fill-color: #c9905a;
          text-shadow: 0 0 40px rgba(201,144,90,0.25);
        }

        .prelogin-body {
          margin-top: 20px;
          font-size: 14px; line-height: 1.75; color: #9a9388;
          max-width: 420px;
        }

        .prelogin-pills {
          display: flex; gap: 8px; margin-top: 20px; flex-wrap: wrap;
        }
        .prelogin-pill {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 9px; letter-spacing: 0.14em; text-transform: uppercase;
          color: #c9905a; padding: 4px 10px;
          border: 1px solid rgba(201,144,90,0.2);
          background: rgba(201,144,90,0.04);
        }

        .prelogin-cta-row {
          display: flex; align-items: center; gap: 16px; margin-top: 28px;
        }
        .prelogin-cta-primary {
          pointer-events: auto; cursor: pointer;
          display: flex; align-items: center; gap: 10px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase;
          padding: 14px 28px;
          background: #f4efe6; color: #07080c; border: none;
          position: relative; overflow: hidden;
          transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .prelogin-cta-primary::before {
          content: ''; position: absolute; inset: 0;
          background: linear-gradient(135deg, #c9905a, #e3a766);
          transform: translateX(-101%);
          transition: transform 0.5s cubic-bezier(0.16, 1, 0.3, 1);
        }
        .prelogin-cta-primary:hover::before { transform: translateX(0); }
        .prelogin-cta-primary:hover {
          transform: translateY(-2px);
          box-shadow: 0 16px 48px rgba(201,144,90,0.3), 0 0 0 1px rgba(201,144,90,0.3);
        }
        .prelogin-cta-primary span,
        .prelogin-cta-primary svg { position: relative; z-index: 2; }

        .prelogin-cta-ghost {
          pointer-events: auto; cursor: pointer;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px; letter-spacing: 0.16em; text-transform: uppercase;
          padding: 14px 24px;
          color: #756d62; text-decoration: none;
          border: 1px solid #1a1918;
          transition: all 0.3s;
        }
        .prelogin-cta-ghost:hover {
          border-color: #c9905a40; color: #c4bdb1;
        }

        .prelogin-stats {
          display: grid; grid-template-columns: repeat(4, 1fr);
          gap: 0; margin-top: 40px; padding-top: 24px;
          border-top: 1px solid rgba(201,144,90,0.12);
        }
        .prelogin-stat {
          padding-right: 16px;
          border-right: 1px solid rgba(201,144,90,0.08);
        }
        .prelogin-stat:last-child { border-right: none; }
        .prelogin-stat-num {
          font-family: 'Instrument Serif', serif;
          font-style: italic; font-size: 32px; line-height: 1;
          color: #f4efe6;
        }
        .prelogin-stat-label {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 9px; letter-spacing: 0.2em; text-transform: uppercase;
          color: #c9905a; margin-top: 6px;
        }
        .prelogin-stat-sub {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 8px; letter-spacing: 0.16em; text-transform: uppercase;
          color: #5a544a; margin-top: 2px;
        }

        .prelogin-footer {
          position: absolute; bottom: 0; left: 0; right: 0; z-index: 30;
          display: flex; justify-content: space-between;
          padding: 10px 32px 10px 20px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 8px; letter-spacing: 0.2em; text-transform: uppercase;
          color: #3a3530;
          border-top: 1px solid rgba(201,144,90,0.06);
          padding-left: 48px;
          pointer-events: auto;
        }

        @media (max-width: 768px) {
          .prelogin-content { padding-left: 24px; max-width: 100%; }
          .prelogin-spline { width: 100vw; opacity: 0.4; }
          .prelogin-header-nav .prelogin-live-badge,
          .prelogin-header-nav .prelogin-link { display: none; }
          .prelogin-stats { grid-template-columns: repeat(2, 1fr); gap: 16px; }
          .prelogin-stat { border-right: none; }
          .prelogin-accent-bar { display: none; }
        }
      `}</style>
    </div>
  )
}
