import { CheckCircle2, AlertTriangle, XCircle } from "lucide-react";

interface NutritionGaugeProps {
  score: number;
  isProcessable: boolean;
}

export function NutritionGauge({ score, isProcessable }: NutritionGaugeProps) {
  const clampedScore = isProcessable
    ? Math.max(0, Math.min(100, Math.round(score)))
    : 0;

  const radius = 70;
  const strokeWidth = 12;
  const circumference = Math.PI * radius;
  const dashOffset = circumference - (clampedScore / 100) * circumference;

  let strokeColor = "#94A3B8";
  let statusLabel = "Not Analyzed";
  let statusDescription = "Upload a clear food photo or list your items to score balance.";
  let StatusIcon = AlertTriangle;
  let statusTextClass = "text-slate-600";

  if (isProcessable) {
    if (clampedScore >= 75) {
      strokeColor = "#16A34A";
      statusLabel = "Well-Balanced";
      statusDescription =
        "Strong mix of protein, greens, and steady energy for SDG 2 nutrition.";
      StatusIcon = CheckCircle2;
      statusTextClass = "text-emerald-700";
    } else if (clampedScore >= 45) {
      strokeColor = "#D97706";
      statusLabel = "Needs Boosters";
      statusDescription =
        "Edible foundation, but missing key protein or micronutrient-rich greens.";
      StatusIcon = AlertTriangle;
      statusTextClass = "text-amber-700";
    } else {
      strokeColor = "#DC2626";
      statusLabel = "Carb / Sodium Heavy";
      statusDescription =
        "Low dietary diversity. Add a low-cost egg, tokwa, or leafy greens.";
      StatusIcon = XCircle;
      statusTextClass = "text-red-700";
    }
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-slate-500">
            Nutrition Balance Score
          </p>
          <div className="mt-1 flex items-center gap-1.5">
            <StatusIcon className={`w-4 h-4 shrink-0 ${statusTextClass}`} aria-hidden="true" />
            <span className={`text-sm font-semibold ${statusTextClass}`}>
              {statusLabel}
            </span>
          </div>
        </div>
        <span className="font-mono tabular-nums text-xs text-slate-500">
          0–100 Scale
        </span>
      </div>

      <div className="my-3 flex flex-col items-center justify-center">
        <svg
          viewBox="0 0 180 105"
          className="w-48 h-28 overflow-visible"
          role="img"
          aria-label={`Nutrition Balance Score: ${clampedScore} out of 100 (${statusLabel})`}
        >
          <path
            d="M 20 90 A 70 70 0 0 1 160 90"
            fill="none"
            stroke="#E2E8F0"
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />
          <path
            d="M 20 90 A 70 70 0 0 1 160 90"
            fill="none"
            stroke={strokeColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            style={{
              transition: "stroke-dashoffset 500ms cubic-bezier(0.16, 1, 0.3, 1), stroke 300ms ease",
            }}
          />
          <text
            x="90"
            y="78"
            textAnchor="middle"
            className="fill-slate-900 font-mono tabular-nums text-3xl font-semibold"
          >
            {clampedScore}
          </text>
          <text
            x="90"
            y="97"
            textAnchor="middle"
            className="fill-slate-500 text-[11px] font-medium"
          >
            out of 100
          </text>
        </svg>
      </div>

      <p className="text-xs leading-relaxed text-slate-600">{statusDescription}</p>
    </div>
  );
}
