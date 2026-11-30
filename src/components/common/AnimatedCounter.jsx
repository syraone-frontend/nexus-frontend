import { useState, useEffect } from 'react';

// Counts up from 0 to `target` over `duration` ms (one decimal for fractional targets).
export default function AnimatedCounter({ target, duration = 1000, prefix = '', suffix = '' }) {
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (target === 0) {
      const id = requestAnimationFrame(() => setCount(0));
      return () => cancelAnimationFrame(id);
    }
    const increment = target / (duration / 16);
    let current = 0;
    const timer = setInterval(() => {
      current += increment;
      if (current >= target) {
        setCount(target);
        clearInterval(timer);
      } else {
        setCount(Math.floor(current));
      }
    }, 16);
    return () => clearInterval(timer);
  }, [target, duration]);
  return <span style={{ fontVariantNumeric: 'tabular-nums' }}>{prefix}{typeof target === 'number' && target % 1 !== 0 ? count.toFixed(1) : count}{suffix}</span>;
}
