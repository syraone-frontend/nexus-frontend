import { useEffect, useRef } from 'react';

/**
 * Starfield — the animated deep-space backdrop for the dark surfaces.
 *
 * A fixed, full-viewport <canvas> that paints behind the app content
 * (z-index 0) so glass cards float over it and catch its light. Three
 * parallax depth layers twinkle + drift; a few bright "lantern" stars
 * act as soft light sources; the occasional shooting star streaks past.
 *
 * Mounted as the FIRST child of the themed layout root so the root's
 * own background (#050509) paints below it and the sidebar/main content
 * (positioned, later in DOM) paint above it. Purely decorative:
 * pointer-events:none, aria-hidden, and fully disabled under
 * prefers-reduced-motion (renders one static frame).
 */
export default function Starfield() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let w, h, dpr, stars = [], lanterns = [];
    let raf = 0;

    const rand = (a, b) => a + Math.random() * (b - a);

    function build() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.width = window.innerWidth * dpr;
      h = canvas.height = window.innerHeight * dpr;
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';

      const count = Math.round((window.innerWidth * window.innerHeight) / 15000); // sparser, calmer
      stars = Array.from({ length: count }, () => {
        const depth = rand(0.2, 1);
        return {
          x: rand(0, w),
          y: rand(0, h),
          r: depth * rand(0.5, 1.3) * dpr,
          depth,
          drift: depth * rand(0.015, 0.06) * dpr,
          tw: rand(0, Math.PI * 2),
          twSpeed: rand(0.4, 1.1),
          // mostly white, an occasional faint green / cyan tint
          hue: Math.random() < 0.14 ? rand(150, 165) : (Math.random() < 0.12 ? rand(180, 195) : 0),
        };
      });

      // two soft lantern lights only — signal green + neon cyan, dimmed
      lanterns = [
        { x: w * 0.16, y: h * 0.20, hue: 152, base: 60 * dpr, t: 0, sp: 0.4 },
        { x: w * 0.84, y: h * 0.32, hue: 186, base: 72 * dpr, t: 2, sp: 0.3 },
      ];
    }

    function frame(time) {
      ctx.clearRect(0, 0, w, h);
      const t = time / 1000;

      // lantern glows
      for (const L of lanterns) {
        const pulse = 0.6 + 0.4 * Math.sin(t * L.sp + L.t);
        const R = L.base * (1 + 0.12 * Math.sin(t * L.sp + L.t));
        const g = ctx.createRadialGradient(L.x, L.y, 0, L.x, L.y, R);
        g.addColorStop(0, `hsla(${L.hue}, 80%, 68%, ${0.09 * pulse})`);
        g.addColorStop(0.5, `hsla(${L.hue}, 80%, 58%, ${0.035 * pulse})`);
        g.addColorStop(1, 'transparent');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(L.x, L.y, R, 0, Math.PI * 2);
        ctx.fill();
      }

      // stars
      for (const s of stars) {
        if (!reduced) {
          s.x -= s.drift;
          if (s.x < -2) s.x = w + 2;
        }
        const tw = reduced ? 0.7 : (0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * s.twSpeed + s.tw)));
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        if (s.hue) {
          ctx.fillStyle = `hsla(${s.hue}, 70%, 80%, ${tw})`;
          ctx.shadowColor = `hsla(${s.hue}, 70%, 72%, ${tw})`;
          ctx.shadowBlur = 4 * s.depth * dpr;
        } else {
          ctx.fillStyle = `rgba(255,255,255,${tw})`;
          ctx.shadowColor = `rgba(255,255,255,${tw * 0.7})`;
          ctx.shadowBlur = 3 * s.depth * dpr;
        }
        ctx.fill();
      }
      ctx.shadowBlur = 0;

      // (shooting stars removed for a calmer, cleaner backdrop)

      raf = window.requestAnimationFrame(frame);
    }

    build();
    window.addEventListener('resize', build);

    if (reduced) {
      frame(0); // one static frame
    } else {
      raf = window.requestAnimationFrame(frame);
    }

    return () => {
      window.cancelAnimationFrame(raf);
      window.removeEventListener('resize', build);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 0,
        pointerEvents: 'none',
      }}
    />
  );
}
