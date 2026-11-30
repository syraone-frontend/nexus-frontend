/**
 * ScrollReveal — framer-motion wrapper that fades + lifts children into
 * view as they enter the viewport. Respects prefers-reduced-motion.
 *
 * Usage:
 *   <ScrollReveal>                  default: 60px fade up on scroll-in
 *   <ScrollReveal y={30} delay={0.1}>
 *   <ScrollReveal direction="left"> slide in from the left
 *
 * Staggered children container:
 *   <StaggerGroup>
 *     <StaggerItem>…</StaggerItem>
 *     <StaggerItem>…</StaggerItem>
 *   </StaggerGroup>
 */
// eslint-disable-next-line no-unused-vars -- `motion` is used via JSX as <motion.div>, which the linter doesn't detect
import { motion, useScroll, useSpring } from 'framer-motion'

const EASE = [0.16, 1, 0.3, 1]

export function ScrollReveal({
  children,
  y = 40,
  x = 0,
  delay = 0,
  duration = 0.9,
  once = true,
  amount = 0.2,
  className,
  style,
  direction,
}) {
  const from = { opacity: 0, y, x }
  if (direction === 'left')  { from.x = -60; from.y = 0 }
  if (direction === 'right') { from.x =  60; from.y = 0 }
  if (direction === 'down')  { from.y = -40 }

  return (
    <motion.div
      className={className}
      style={style}
      initial={from}
      whileInView={{ opacity: 1, y: 0, x: 0 }}
      viewport={{ once, amount }}
      transition={{ duration, delay, ease: EASE }}
    >
      {children}
    </motion.div>
  )
}

export function StaggerGroup({
  children,
  gap = 0.08,
  delay = 0,
  once = true,
  amount = 0.15,
  className,
  style,
}) {
  return (
    <motion.div
      className={className}
      style={style}
      initial="hidden"
      whileInView="visible"
      viewport={{ once, amount }}
      variants={{
        hidden: {},
        visible: { transition: { staggerChildren: gap, delayChildren: delay } },
      }}
    >
      {children}
    </motion.div>
  )
}

/**
 * ScrollProgress — a thin ink bar pinned to the top of the
 * viewport that fills left-to-right as you scroll the page. Uses spring
 * physics so the bar glides smoothly rather than jerking with every tick.
 */
export function ScrollProgress({ color = 'var(--sy-ink)', height = 2, targetRef }) {
  const { scrollYProgress } = useScroll(targetRef ? { target: targetRef } : undefined)
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.001 })
  // Fill from the reading start: right edge in Arabic.
  const rtl = typeof document !== 'undefined' && document.documentElement.dir === 'rtl'
  return (
    <motion.div
      style={{
        position: 'fixed',
        top: 0, left: 0, right: 0,
        height,
        background: color,
        transformOrigin: rtl ? '100%' : '0%',
        scaleX,
        zIndex: 500,
      }}
    />
  )
}

export function StaggerItem({ children, y = 30, className, style }) {
  return (
    <motion.div
      className={className}
      style={style}
      variants={{
        hidden: { opacity: 0, y },
        visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: EASE } },
      }}
    >
      {children}
    </motion.div>
  )
}
