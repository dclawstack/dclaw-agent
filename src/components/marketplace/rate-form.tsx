"use client";

import { useState, useTransition } from "react";
import { Star, Loader2, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { rateAgent } from "@/app/builder-actions";

export function RateForm({ agentId }: { agentId: string }) {
  const [stars, setStars] = useState(0);
  const [hover, setHover] = useState(0);
  const [review, setReview] = useState("");
  const [pending, startTransition] = useTransition();
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const active = hover || stars;

  function onSubmit() {
    if (stars < 1) {
      setError("Pick a star rating first.");
      return;
    }
    setError(null);
    startTransition(async () => {
      try {
        await rateAgent(agentId, stars, review.trim() || undefined);
        setDone(true);
        setReview("");
        setStars(0);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not submit rating");
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center gap-1">
        {Array.from({ length: 5 }).map((_, i) => {
          const n = i + 1;
          return (
            <button
              key={n}
              type="button"
              aria-label={`Rate ${n} star${n > 1 ? "s" : ""}`}
              onMouseEnter={() => setHover(n)}
              onMouseLeave={() => setHover(0)}
              onClick={() => {
                setStars(n);
                setDone(false);
              }}
              className="rounded p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
            >
              <Star
                className={cn(
                  "h-6 w-6",
                  n <= active ? "fill-warning text-warning" : "text-border",
                )}
              />
            </button>
          );
        })}
      </div>

      <textarea
        value={review}
        onChange={(e) => setReview(e.target.value)}
        placeholder="Share what you think (optional)"
        rows={3}
        className="w-full resize-none rounded-[var(--radius)] border border-border bg-surface-2 px-3 py-2 text-sm text-fg placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/50"
      />

      <div className="flex items-center gap-3">
        <Button type="button" onClick={onSubmit} disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
          Submit review
        </Button>
        {done ? (
          <span className="inline-flex items-center gap-1 text-xs text-success">
            <Check className="h-4 w-4" /> Thanks for your review!
          </span>
        ) : null}
        {error ? <span className="text-xs text-danger">{error}</span> : null}
      </div>
    </div>
  );
}
