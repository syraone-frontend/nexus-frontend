export default function PageHeader({ title, subtitle, glowColor = "cyan" }) {
  const colorMap = {
    cyan: "bg-cyan-500/[0.07]",
    emerald: "bg-emerald-500/[0.07]",
    violet: "bg-violet-500/[0.07]",
    amber: "bg-amber-500/[0.07]",
    rose: "bg-rose-500/[0.07]",
  };
  return (
    <div className="relative mb-6">
      <div className={`absolute -top-20 -left-20 w-64 h-64 ${colorMap[glowColor] || colorMap.cyan} rounded-full blur-[100px] pointer-events-none`} />
      <div className="relative">
        <h1 className="text-2xl font-semibold text-white tracking-tight">{title}</h1>
        {subtitle && <p className="text-sm text-white/30 mt-1">{subtitle}</p>}
      </div>
    </div>
  );
}
