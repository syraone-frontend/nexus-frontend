/**
 * useScrollReveal — wires an IntersectionObserver to every
 * `.reveal-on-scroll` element. When an element's top crosses the reveal
 * threshold, its `data-in-view` attribute flips to "true" which the CSS
 * transitions into the visible state (slide up + fade in).
 *
 * Call once near the root of any page that uses `.reveal-on-scroll`.
 * Re-observes on DOM mutations so async-loaded cards are also tracked.
 */
import { useEffect } from 'react'

export function useScrollReveal({
  threshold = 0.1,
  rootMargin = '0px 0px -80px 0px',
  once = true,
} = {}) {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return

    const observed = new WeakSet()

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute('data-in-view', 'true')
            if (once) io.unobserve(entry.target)
          } else if (!once) {
            entry.target.setAttribute('data-in-view', 'false')
          }
        }
      },
      { threshold, rootMargin }
    )

    const attach = () => {
      document.querySelectorAll('.reveal-on-scroll').forEach((el) => {
        if (observed.has(el)) return
        observed.add(el)

        // Promote inline animationDelay → transitionDelay so any existing
        // stagger order continues to feel right after the scroll reveal.
        const d = el.style.animationDelay
        if (d && !el.style.transitionDelay) el.style.transitionDelay = d

        // Make sure starting state is enforced inline too, in case some
        // higher-specificity CSS rule is leaking in from elsewhere.
        if (!el.hasAttribute('data-in-view')) {
          el.setAttribute('data-in-view', 'false')
        }

        io.observe(el)
      })
    }

    // Attach now for anything already in the DOM, then again on every
    // subsequent animation frame for the first ~1s to catch cards that
    // render after async data loads.
    attach()
    let frames = 60
    let rafId = 0
    const tick = () => {
      attach()
      if (--frames > 0) rafId = requestAnimationFrame(tick)
    }
    rafId = requestAnimationFrame(tick)

    // Plus a MutationObserver for long-tail dynamic content
    const mo = new MutationObserver(() => attach())
    mo.observe(document.body, { childList: true, subtree: true })

    return () => {
      io.disconnect()
      mo.disconnect()
      if (rafId) cancelAnimationFrame(rafId)
    }
  }, [threshold, rootMargin, once])
}
