/**
 * PreLogin — Spline 3D cinematic landing.
 *
 * Full-viewport dark page with a 3D interactive scene on the right
 * and the Nexus brand + CTA on the left. Mouse-following spotlight.
 * Replaces the static GSAP landing.html for authenticated-gate entry.
 */
import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { SplineScene } from '@/components/ui/spline-scene'
import { Spotlight } from '@/components/ui/spotlight'

const FADE_UP = {
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0 },
}

export default function PreLogin() {
  const navigate = useNavigate()

  return (
    <div className="prelogin-root">
      <Spotlight
        className="-top-40 left-0 md:left-60 md:-top-20"
        size={340}
        springOptions={{ bounce: 0, duration: 0.6 }}
      />

      {/* ── Top bar ── */}
      <header className="prelogin-topbar">
        <div className="prelogin-brand">
          <span className="prelogin-dot" />
          <span className="prelogin-brand-name">Nexus</span>
          <span className="prelogin-brand-ver">Pilot · v1.0 · 2026</span>
        </div>
        <nav className="prelogin-nav">
          <a href="/landing.html" className="prelogin-nav-link">Full Overview</a>
          <button className="prelogin-btn-signin" onClick={() => navigate('/login')}>
            Sign in →
          </button>
        </nav>
      </header>

      {/* Spline 3D — fills the ENTIRE viewport as an atmospheric background */}
      <div className="prelogin-spline-bg">
        <SplineScene
          scene="https://prod.spline.design/kZDDjO5HuC9GJUM2/scene.splinecode"
          className="w-full h-full"
        />
      </div>
      {/* Dark gradient overlay on the left so text is readable over the 3D */}
      <div className="prelogin-overlay" />

      <div className="prelogin-content">
        <div className="prelogin-left">
          <motion.div
            className="prelogin-eyebrow"
            {...FADE_UP}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            Instrument-grade psychometric assessment
          </motion.div>

          <motion.h1
            className="prelogin-headline"
            {...FADE_UP}
            transition={{ duration: 1.0, delay: 0.35 }}
          >
            There is a science<br />
            to who <em>you become.</em>
          </motion.h1>

          <motion.p
            className="prelogin-sub"
            {...FADE_UP}
            transition={{ duration: 0.9, delay: 0.55 }}
          >
            34 dimensions of human capability. Measured under 2PL IRT &amp; GGUM.
            214 calibrated items. 17 intelligence engines. One instrument.
          </motion.p>

          <motion.div
            className="prelogin-actions"
            {...FADE_UP}
            transition={{ duration: 0.8, delay: 0.75 }}
          >
            <button className="prelogin-btn-primary" onClick={() => navigate('/login')}>
              Enter platform →
            </button>
            <a href="/landing.html" className="prelogin-btn-secondary">
              Explore the method
            </a>
          </motion.div>

          <motion.div
            className="prelogin-stats"
            {...FADE_UP}
            transition={{ duration: 0.8, delay: 0.95 }}
          >
            <div className="prelogin-stat">
              <span className="prelogin-stat-num">214</span>
              <span className="prelogin-stat-label">Items calibrated</span>
            </div>
            <div className="prelogin-stat-sep" />
            <div className="prelogin-stat">
              <span className="prelogin-stat-num">34</span>
              <span className="prelogin-stat-label">Dimensions</span>
            </div>
            <div className="prelogin-stat-sep" />
            <div className="prelogin-stat">
              <span className="prelogin-stat-num">17</span>
              <span className="prelogin-stat-label">Intelligence engines</span>
            </div>
            <div className="prelogin-stat-sep" />
            <div className="prelogin-stat">
              <span className="prelogin-stat-num">5</span>
              <span className="prelogin-stat-label">Domains</span>
            </div>
          </motion.div>
        </div>

      </div>

      {/* ── Bottom bar ── */}
      <footer className="prelogin-footer">
        <span>2PL IRT (girth) · GGUM (scipy) · HTMT &amp; Fornell-Larcker</span>
        <span>© 2026 Nexus Assessment Platform</span>
      </footer>

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=IBM+Plex+Mono:wght@300;400;500&family=IBM+Plex+Sans:wght@300;400;500;600&display=swap');

        .prelogin-root {
          position: fixed;
          inset: 0;
          background: #0a0908;
          color: #f4efe6;
          font-family: 'IBM Plex Sans', system-ui, sans-serif;
          font-weight: 300;
          display: grid;
          grid-template-rows: auto 1fr auto;
          overflow: hidden;
        }

        /* grain */
        .prelogin-root::before {
          content: '';
          position: absolute; inset: 0;
          pointer-events: none; z-index: 10;
          opacity: 0.04;
          mix-blend-mode: overlay;
          background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.92' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
        }

        /* horizon glow */
        .prelogin-root::after {
          content: '';
          position: absolute;
          top: -200px; left: -200px; right: -200px;
          height: 600px;
          pointer-events: none; z-index: 0;
          background: radial-gradient(ellipse at 50% 0%, rgba(201,144,90,0.08), transparent 60%);
        }

        .prelogin-topbar {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 14px 36px;
          position: relative;
          z-index: 20;
          flex-shrink: 0;
        }
        .prelogin-brand {
          display: flex;
          align-items: baseline;
          gap: 8px;
        }
        .prelogin-dot {
          width: 6px; height: 6px;
          background: #c9905a;
          border-radius: 50%;
          display: inline-block;
          transform: translateY(-1px);
        }
        .prelogin-brand-name {
          font-family: 'Instrument Serif', serif;
          font-style: italic;
          font-size: 22px;
          letter-spacing: -0.01em;
        }
        .prelogin-brand-ver {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: #756d62;
          border-left: 1px solid rgba(196,189,177,0.16);
          padding-left: 10px;
          margin-left: 4px;
        }
        .prelogin-nav {
          display: flex;
          align-items: center;
          gap: 24px;
        }
        .prelogin-nav-link {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #c4bdb1;
          text-decoration: none;
          transition: color 0.3s;
        }
        .prelogin-nav-link:hover { color: #f4efe6; }
        .prelogin-btn-signin {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.16em;
          text-transform: uppercase;
          color: #c9905a;
          background: none;
          border: 1px solid rgba(201,144,90,0.3);
          padding: 8px 20px;
          cursor: pointer;
          transition: all 0.3s;
        }
        .prelogin-btn-signin:hover {
          background: rgba(201,144,90,0.1);
          border-color: #c9905a;
        }

        /* Full-viewport 3D background */
        .prelogin-spline-bg {
          position: fixed;
          inset: 0;
          z-index: 1;
        }
        .prelogin-spline-bg > div,
        .prelogin-spline-bg canvas {
          width: 100% !important;
          height: 100% !important;
        }

        /* Left-side gradient overlay for text readability */
        .prelogin-overlay {
          position: fixed;
          inset: 0;
          z-index: 3;
          pointer-events: none;
          background:
            linear-gradient(90deg,
              rgba(10,9,8,0.92) 0%,
              rgba(10,9,8,0.85) 30%,
              rgba(10,9,8,0.55) 50%,
              rgba(10,9,8,0.15) 70%,
              transparent 85%);
        }

        .prelogin-content {
          position: relative;
          z-index: 5;
          display: flex;
          flex-direction: column;
          justify-content: center;
          padding: 0 48px;
          pointer-events: none;
        }
        .prelogin-content > * { pointer-events: auto; }

        .prelogin-left {
          max-width: 640px;
        }

        .prelogin-eyebrow {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 10px;
          letter-spacing: 0.32em;
          text-transform: uppercase;
          color: #c9905a;
          margin-bottom: 20px;
          display: flex;
          align-items: center;
          gap: 14px;
        }
        .prelogin-eyebrow::before {
          content: '';
          width: 36px; height: 1px;
          background: #c9905a;
        }

        .prelogin-headline {
          font-family: 'Instrument Serif', serif;
          font-size: clamp(40px, 5vw, 72px);
          line-height: 1.0;
          letter-spacing: -0.025em;
          margin: 0;
          font-weight: 400;
        }
        .prelogin-headline em {
          font-style: italic;
          color: #c9905a;
        }

        .prelogin-sub {
          margin-top: 24px;
          font-size: 16px;
          line-height: 1.7;
          color: #c4bdb1;
          max-width: 480px;
        }

        .prelogin-actions {
          display: flex;
          gap: 16px;
          margin-top: 36px;
        }
        .prelogin-btn-primary {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          padding: 16px 32px;
          background: #f4efe6;
          color: #0a0908;
          border: none;
          cursor: pointer;
          transition: all 0.4s;
          position: relative;
          overflow: hidden;
        }
        .prelogin-btn-primary:hover {
          background: #c9905a;
          color: #0a0908;
          transform: translateY(-2px);
          box-shadow: 0 12px 40px rgba(201,144,90,0.3);
        }
        .prelogin-btn-secondary {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          padding: 16px 32px;
          background: transparent;
          color: #c4bdb1;
          border: 1px solid rgba(196,189,177,0.2);
          text-decoration: none;
          cursor: pointer;
          transition: all 0.3s;
        }
        .prelogin-btn-secondary:hover {
          border-color: #c4bdb1;
          color: #f4efe6;
        }

        .prelogin-stats {
          display: flex;
          align-items: center;
          gap: 0;
          margin-top: 56px;
          padding-top: 28px;
          border-top: 1px solid rgba(196,189,177,0.12);
        }
        .prelogin-stat {
          display: flex;
          flex-direction: column;
          padding: 0 24px;
        }
        .prelogin-stat:first-child { padding-left: 0; }
        .prelogin-stat-num {
          font-family: 'Instrument Serif', serif;
          font-style: italic;
          font-size: 36px;
          line-height: 1;
          color: #f4efe6;
          letter-spacing: -0.02em;
        }
        .prelogin-stat-label {
          font-family: 'IBM Plex Mono', monospace;
          font-size: 9px;
          letter-spacing: 0.22em;
          text-transform: uppercase;
          color: #756d62;
          margin-top: 6px;
        }
        .prelogin-stat-sep {
          width: 1px;
          height: 36px;
          background: rgba(196,189,177,0.12);
        }

        /* (right pane removed — 3D scene now fills the full viewport as background) */

        .prelogin-footer {
          display: flex;
          justify-content: space-between;
          padding: 10px 36px;
          font-family: 'IBM Plex Mono', monospace;
          font-size: 9px;
          letter-spacing: 0.18em;
          text-transform: uppercase;
          color: #756d62;
          position: relative;
          z-index: 20;
          border-top: 1px solid rgba(196,189,177,0.08);
          flex-shrink: 0;
        }

        /* loader for Spline fallback */
        .loader {
          width: 24px; height: 24px;
          border: 2px solid rgba(201,144,90,0.2);
          border-top-color: #c9905a;
          border-radius: 50%;
          animation: spin 1s linear infinite;
        }
        @keyframes spin { to { transform: rotate(360deg); } }

        @media (max-width: 900px) {
          .prelogin-split { flex-direction: column; }
          .prelogin-left { flex: none; padding-right: 0; padding-bottom: 40px; }
          .prelogin-right { flex: 1; min-height: 300px; }
          .prelogin-stats { flex-wrap: wrap; gap: 16px; }
          .prelogin-stat-sep { display: none; }
        }
      `}</style>
    </div>
  )
}
