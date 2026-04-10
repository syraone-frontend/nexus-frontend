export default function EmptyState({ icon = "\u25C7", title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div aria-hidden="true" className="w-16 h-16 rounded-2xl bg-white/[0.03] border border-white/[0.06] flex items-center justify-center mb-4">
        <span className="text-2xl text-white/20">{icon}</span>
      </div>
      <h3 className="text-sm font-medium text-white/50 mb-1">{title}</h3>
      <p className="text-xs text-white/30 max-w-md mb-4">{description}</p>
      {action}
    </div>
  );
}
