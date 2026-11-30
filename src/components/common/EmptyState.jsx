export default function EmptyState({ icon = "\u25C7", title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div aria-hidden="true" className="w-14 h-14 rounded-full bg-sy-well flex items-center justify-center mb-4">
        <span className="text-[28px] leading-none text-sy-muted opacity-70">{icon}</span>
      </div>
      <h3 className="text-[15px] font-semibold tracking-[-.005em] text-sy-text mb-1">{title}</h3>
      <p className="text-[13px] text-sy-muted max-w-[300px] mb-4">{description}</p>
      {action}
    </div>
  );
}
