export default function PageHeader({ title, subtitle, glowColor = "gold" }) {
  const colorMap = {
    gold: "bg-[#d4a853]/[0.07]",
    cyan: "bg-[#d4a853]/[0.07]",
    emerald: "bg-[#d4a853]/[0.07]",
    violet: "bg-[#d4a853]/[0.07]",
    amber: "bg-[#d4a853]/[0.07]",
    rose: "bg-rose-500/[0.07]",
  };
  return (
    <div className="relative mb-6">
      <div className={`absolute -top-20 -left-20 w-64 h-64 ${colorMap[glowColor] || colorMap.gold} rounded-full blur-[100px] pointer-events-none`} />
      <div className="relative">
        <h1 className="text-2xl font-bold text-white tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-slate-400 mt-1">{subtitle}</p>}
      </div>
    </div>
  );
}
