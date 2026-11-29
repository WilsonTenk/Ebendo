/**
 * The "small small" bar: one segment per payment (the deposit, then each
 * weekly or two-weekly payment), filled as money comes in.
 * (Kept the file name; it used to be one segment per month.)
 */
export function MonthBar({
  price,
  paid,
  segments,
  labels,
  size = "md",
  tone = "brand",
}: {
  price: number;
  paid: number;
  segments: number;
  labels?: string[];
  size?: "sm" | "md";
  tone?: "brand" | "green" | "stone";
}) {
  const count = Math.max(1, segments);
  const per = price / count;
  const fill = { brand: "bg-brand", green: "bg-green-600", stone: "bg-stone-400" }[tone];
  return (
    <div
      className={`flex ${size === "sm" ? "gap-0.5" : "gap-1"}`}
      role="img"
      aria-label={`${Math.round(Math.min(paid / price, 1) * 100)}% paid`}
    >
      {Array.from({ length: count }, (_, i) => {
        const pct = Math.min(Math.max((paid - i * per) / per, 0), 1) * 100;
        return (
          <div key={i} className="flex flex-1 flex-col items-center gap-1">
            <div className={`w-full overflow-hidden rounded-[3px] bg-stone-200 ${size === "sm" ? "h-2" : "h-3"}`}>
              <div className={`h-full ${fill}`} style={{ width: `${pct}%` }} />
            </div>
            {labels?.[i] && size === "md" && (
              <span className={`text-[11px] font-medium ${pct > 0 ? "text-stone-700" : "text-stone-400"}`}>{labels[i]}</span>
            )}
          </div>
        );
      })}
    </div>
  );
}
