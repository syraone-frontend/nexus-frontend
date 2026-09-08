export default function PageHeader({ title, subtitle, glowColor = "gold", eyebrow }) {
  // All glows unified to a single teal — the platform accent.
  // glowColor prop kept for API-compat but ignored (any value maps to teal).
  void glowColor;
  return (
    <div className="relative mb-8">
      <div className="absolute -top-20 -start-20 w-64 h-64 bg-[var(--primary)]/[0.08] rounded-full blur-[100px] pointer-events-none" />
      <div className="relative">
        {eyebrow && (
          <p className="text-[10px] text-[var(--primary)] uppercase tracking-[0.28em] mb-2 font-mono">{eyebrow}</p>
        )}
        <h1
          className="text-[var(--text-primary)] tracking-tight"
          style={{
            fontFamily: "'Instrument Serif', Georgia, serif",
            fontSize: '2.25rem',
            fontWeight: 400,
            letterSpacing: '-0.02em',
            lineHeight: 1.1,
          }}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-sm text-[var(--text-faint)] mt-2 max-w-3xl leading-relaxed">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
