export default function PageHeader({ title, subtitle, glowColor = "gold", eyebrow }) {
  // Syra page head: no glow, tight title (DESIGN §4/§7).
  // glowColor prop kept for API-compat but ignored.
  void glowColor;
  return (
    <div className="relative mb-8">
      <div className="relative">
        {eyebrow && (
          <p className="text-[11.5px] [html[lang=ar]_&]:text-[13.5px] font-bold text-sy-muted uppercase [html[lang=ar]_&]:normal-case tracking-[.06em] mb-2">{eyebrow}</p>
        )}
        <h1
          className="text-sy-text"
          style={{
            fontSize: 'clamp(28px, 2.6vw, 38px)',
            fontWeight: 600,
            letterSpacing: '-0.025em',
            lineHeight: 1.04,
          }}
        >
          {title}
        </h1>
        {subtitle && (
          <p className="text-[13.5px] text-sy-muted mt-2 max-w-3xl leading-relaxed">{subtitle}</p>
        )}
      </div>
    </div>
  );
}
