import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

/** Average rating from sum/count, guarding divide-by-zero. */
export function avgRating(sum: number, count: number): number {
  return count > 0 ? sum / count : 0;
}

/** Read-only star display: renders 5 stars, filling up to `value` (rounded). */
export function Stars({
  value,
  count,
  size = 14,
  className,
}: {
  value: number;
  count?: number;
  size?: number;
  className?: string;
}) {
  const filled = Math.round(value);
  return (
    <div className={cn("inline-flex items-center gap-1", className)}>
      <div className="inline-flex items-center">
        {Array.from({ length: 5 }).map((_, i) => (
          <Star
            key={i}
            width={size}
            height={size}
            className={cn(
              i < filled ? "fill-warning text-warning" : "text-border",
            )}
          />
        ))}
      </div>
      {count !== undefined ? (
        <span className="text-xs text-muted">
          {value.toFixed(1)} ({count})
        </span>
      ) : null}
    </div>
  );
}
