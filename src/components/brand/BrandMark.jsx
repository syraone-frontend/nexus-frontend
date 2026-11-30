import syraMark from '@/assets/syra-mark.png';

// Syra brand block: the white-on-black Syra mark in an always-dark square
// (it never inverts in dark mode), plus the "syra · nexus" wordmark.
// `compact` renders the square only (folded sidebar, small headers).
export default function BrandMark({ compact = false, className = '' }) {
  return (
    <span className={`sy-brand ${className}`.trim()}>
      <span className="sy-brand__mark">
        <img src={syraMark} alt="Syra" width="30" height="30" />
      </span>
      {!compact && (
        <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 6 }} dir="ltr">
          <span className="sy-brand__word">syra</span>
          <span className="sy-brand__product" aria-hidden="true">·</span>
          <span className="sy-brand__product">nexus</span>
        </span>
      )}
    </span>
  );
}
