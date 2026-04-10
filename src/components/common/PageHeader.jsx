export default function PageHeader({ title, subtitle, glowColor = "gold" }) {
  const colorMap = {
    gold: "bg-[#2DB4A5]/[0.07]",
    cyan: "bg-[#2DB4A5]/[0.07]",
    emerald: "bg-[#2DB4A5]/[0.07]",
    violet: "bg-[#2DB4A5]/[0.07]",
    amber: "bg-[#2DB4A5]/[0.07]",
    rose: "bg-rose-500/[0.07]",
  };
  return (
    <div className="relative mb-6">
      <div className={`absolute -top-20 -left-20 w-64 h-64 ${colorMap[glowColor] || colorMap.gold} rounded-full blur-[100px] pointer-events-none`} />
      <div className="relative">
        <h1 className="text-2xl font-bold text-[var(--text-primary)] tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-[var(--text-faint)] mt-1">{subtitle}</p>}
      </div>
    </div>
  );
}
