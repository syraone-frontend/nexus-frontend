// Syra motion vocabulary (rebrand/DESIGN.md §10) as framer-motion variants.
// Only transform + opacity animate. Reduced motion is handled globally by
// <MotionConfig reducedMotion="user"> in App.jsx — don't re-check it here.
// Usage: <motion.div variants={landCards} initial="hidden" animate="show">
//          {items.map(i => <motion.div key={i} variants={landCards.item} />)}

export const EASE = [0.2, 0.8, 0.2, 1];
const power3Out = [0.215, 0.61, 0.355, 1];
const power4Out = [0.165, 0.84, 0.44, 1];
const backOut = (s = 1.7) => (t) => { const c = s + 1; return 1 + c * (t - 1) ** 3 + s * (t - 1) ** 2; };

const stagger = (each, item) => ({
  hidden: {},
  show: { transition: { staggerChildren: each } },
  item,
});

/** Cards land in reading order. */
export const landCards = stagger(0.07, {
  hidden: { opacity: 0, y: 34, scale: 0.985 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.9, ease: power3Out } },
});

/** Rows / small items after their card. */
export const fileIn = stagger(0.045, {
  hidden: { opacity: 0, y: 12 },
  show: { opacity: 1, y: 0, transition: { duration: 0.55, ease: power3Out } },
});

/** Solid tiles dealt like cards (pass the index as `custom`). */
export const deal = stagger(0.06, {
  hidden: (i = 0) => ({ opacity: 0, y: 40, rotate: i % 2 ? 3 : -3, scale: 0.94 }),
  show: { opacity: 1, y: 0, rotate: 0, scale: 1, transition: { duration: 0.8, ease: backOut(1.4) } },
});

/** Page title rises. */
export const riseTitle = {
  hidden: { opacity: 0, y: '0.6em' },
  show: { opacity: 1, y: 0, transition: { duration: 0.85, ease: power4Out } },
};

/** Small thing arrives with overshoot. */
export const pop = {
  hidden: { opacity: 0, scale: 0.6 },
  show: { opacity: 1, scale: 1, transition: { duration: 0.6, ease: backOut(3) } },
};

/** Popover / menu open + close. */
export const popover = {
  hidden: { opacity: 0, scale: 0.94, y: -4 },
  show: { opacity: 1, scale: 1, y: 0, transition: { duration: 0.32, ease: backOut(1.8) } },
  exit: { opacity: 0, scale: 0.96, transition: { duration: 0.16, ease: 'easeIn' } },
};

/** Dialog open + close (use sheet on phones). */
export const dialog = {
  hidden: { opacity: 0, y: 18, scale: 0.97 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: backOut(1.5) } },
  exit: { opacity: 0, y: 12, scale: 0.98, transition: { duration: 0.22, ease: 'easeIn' } },
};
export const sheet = {
  hidden: { opacity: 0, y: 80 },
  show: { opacity: 1, y: 0, transition: { duration: 0.45, ease: backOut(1.5) } },
  exit: { opacity: 0, y: 60, transition: { duration: 0.22, ease: 'easeIn' } },
};

/** Toast. */
export const toast = {
  hidden: { opacity: 0, y: 18, scale: 0.96 },
  show: { opacity: 1, y: 0, scale: 1, transition: { duration: 0.45, ease: backOut(1.8) } },
  exit: { opacity: 0, y: 10, transition: { duration: 0.18 } },
};

/** Travelling pill for tabs / segmented controls: give the pill a shared layoutId. */
export const pillTransition = { type: 'spring', stiffness: 520, damping: 40, mass: 0.9 };
