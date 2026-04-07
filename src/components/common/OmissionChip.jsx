/**
 * OmissionChip.jsx
 * Displays an omission code + explanatory text in a muted info box.
 * Used in DimensionCard when output_state prevents score display.
 */

/**
 * Props:
 *   code {string}  — omission code, e.g. "OM-BLOCKED", "OM-HIDDEN"
 *   text {string}  — human-readable explanation
 */
export default function OmissionChip({ code, text }) {
  return (
    <div className="flex items-start gap-2.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2.5">
      {/* Icon: info circle */}
      <svg
        className="mt-0.5 size-3.5 shrink-0 text-slate-400"
        viewBox="0 0 16 16"
        fill="currentColor"
        aria-hidden="true"
      >
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M8 1.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13ZM0 8a8 8 0 1 1 16 0A8 8 0 0 1 0 8Zm8-2.75a.75.75 0 0 1 .75.75v4.5a.75.75 0 0 1-1.5 0V6a.75.75 0 0 1 .75-.75ZM8 4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z"
        />
      </svg>

      <div className="flex min-w-0 flex-col gap-0.5">
        {code && (
          <span className="font-mono text-[10px] font-semibold tracking-widest text-slate-400 uppercase">
            {code}
          </span>
        )}
        {text && (
          <span className="text-xs leading-snug text-slate-500">{text}</span>
        )}
        {!code && !text && (
          <span className="text-xs text-slate-400 italic">
            Score not available for this dimension.
          </span>
        )}
      </div>
    </div>
  );
}
