import { motion, useReducedMotion } from 'framer-motion';

// DESIGN §6 — the slow, blurred colour mesh behind every screen.
// Rendered once at the app root. Transform-only drift; static under
// reduced motion. Colours come from --sy-mesh-a/b/c (theme-aware).
const DRIFT = [
  { x: [0, 60, -30, 0], y: [0, 40, 70, 0], duration: 38 },
  { x: [0, -70, 30, 0], y: [0, -50, -20, 0], duration: 46 },
  { x: [0, -40, 50, 0], y: [0, 60, 20, 0], duration: 31 },
];

const MotionI = motion.i;

export default function Mesh() {
  const reduce = useReducedMotion();
  return (
    <div className="sy-mesh" aria-hidden="true">
      {['sy-mesh__a', 'sy-mesh__b', 'sy-mesh__c'].map((cls, i) => (
        <MotionI
          key={cls}
          className={cls}
          animate={reduce ? undefined : { x: DRIFT[i].x, y: DRIFT[i].y }}
          transition={reduce ? undefined : { duration: DRIFT[i].duration, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
}
