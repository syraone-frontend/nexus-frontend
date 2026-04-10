export default function EmptyState({ icon = "\u25C7", title, description, action }) {
  return (
    <div className="flex flex-col items-center justify-center py-20 text-center">
      <div aria-hidden="true" className="w-16 h-16 rounded-2xl bg-transparent border border-[var(--divider)] flex items-center justify-center mb-4">
        <span className="text-2xl text-[var(--text-mute2)]">{icon}</span>
      </div>
      <h3 className="text-sm font-medium text-[var(--text-muted)] mb-1">{title}</h3>
      <p className="text-xs text-[var(--text-faint)] max-w-md mb-4">{description}</p>
      {action}
    </div>
  );
}
