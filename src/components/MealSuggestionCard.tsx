import { Flame, Leaf } from "lucide-react";

interface MealSuggestionCardProps {
  suggestion: string;
  index: number;
  applianceSummary: string;
}

export function MealSuggestionCard({
  suggestion,
  index,
  applianceSummary,
}: MealSuggestionCardProps) {
  return (
    <article className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs text-slate-500">
          <span className="font-mono tabular-nums font-medium text-emerald-700">
            Option 0{index + 1}
          </span>
          <span aria-hidden="true">·</span>
          <span className="inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            {applianceSummary}
          </span>
        </div>

        <span className="inline-flex items-center gap-1 text-xs text-emerald-800 font-medium">
          <Leaf className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
          Zero-Waste Fit
        </span>
      </div>

      <p className="text-sm sm:text-base text-slate-800 leading-relaxed">
        {suggestion}
      </p>
    </article>
  );
}
