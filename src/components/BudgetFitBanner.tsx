import { CheckCircle2, AlertTriangle, XCircle, MinusCircle } from "lucide-react";
import type { BudgetFitStatus } from "../shared/schema.ts";

interface BudgetFitBannerProps {
  status: BudgetFitStatus;
  budgetPhp: number;
  budgetScope: "PER_MEAL" | "DAILY";
  mealCount: number;
  upgradeCount: number;
}

export function BudgetFitBanner({
  status,
  budgetPhp,
  budgetScope,
  mealCount,
  upgradeCount,
}: BudgetFitBannerProps) {
  const config: Record<
    BudgetFitStatus,
    {
      label: string;
      summary: string;
      surfaceClass: string;
      textClass: string;
      Icon: typeof CheckCircle2;
    }
  > = {
    "Within Budget": {
      label: "Within Budget",
      summary:
        "Your detected items and suggested meal options comfortably fit your PHP allowance.",
      surfaceClass: "bg-emerald-50/70 border-emerald-200",
      textClass: "text-emerald-800",
      Icon: CheckCircle2,
    },
    "Slightly Over Budget": {
      label: "Slightly Over Budget",
      summary:
        "Close to your target cap—stick to sari-sari tingi portions or use what you already have first.",
      surfaceClass: "bg-amber-50/70 border-amber-200",
      textClass: "text-amber-800",
      Icon: AlertTriangle,
    },
    "Over Budget": {
      label: "Over Budget",
      summary:
        "Suggested upgrades exceed your target cap; prioritize zero-cost leftover recipes below.",
      surfaceClass: "bg-red-50/70 border-red-200",
      textClass: "text-red-800",
      Icon: XCircle,
    },
    "Not Applicable": {
      label: "Not Applicable",
      summary:
        "Budget fit will be calculated once a valid food photo or ingredient list is analyzed.",
      surfaceClass: "bg-slate-50 border-slate-200",
      textClass: "text-slate-700",
      Icon: MinusCircle,
    },
  };

  const current = config[status] ?? config["Not Applicable"];
  const Icon = current.Icon;

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-xs font-medium text-slate-500">Budget Fit Status</p>
          <p className="mt-1 font-mono tabular-nums text-2xl font-semibold text-slate-900">
            ₱{budgetPhp.toFixed(0)}{" "}
            <span className="text-xs font-sans font-normal text-slate-500">
              / {budgetScope === "DAILY" ? "day" : "meal"}
            </span>
          </p>
        </div>

        <div
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold whitespace-nowrap shrink-0 ${current.surfaceClass} ${current.textClass}`}
          role="status"
        >
          <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{current.label}</span>
        </div>
      </div>

      <p className="text-xs leading-relaxed text-slate-600">{current.summary}</p>

      <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500 gap-4">
        <span>
          Meal options:{" "}
          <strong className="font-mono tabular-nums text-slate-900 font-medium">
            {mealCount}
          </strong>
        </span>
        <span aria-hidden="true">·</span>
        <span>
          Boosters found:{" "}
          <strong className="font-mono tabular-nums text-slate-900 font-medium">
            {upgradeCount}
          </strong>
        </span>
      </div>
    </div>
  );
}
