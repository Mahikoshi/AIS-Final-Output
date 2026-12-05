import { AlertTriangle, Camera, RotateCcw } from "lucide-react";

interface FallbackWarningBannerProps {
  title: string;
  message: string;
  variant?: "off_topic" | "blurry" | "error";
  onReset?: () => void;
  onPickPhoto?: () => void;
}

export function FallbackWarningBanner({
  title,
  message,
  variant = "error",
  onReset,
  onPickPhoto,
}: FallbackWarningBannerProps) {
  const guidanceTips: string[] =
    variant === "blurry"
      ? [
          "Move closer to a window or turn on your dorm lamp.",
          "Hold your phone steady for 1 second before snapping.",
          "Spread overlapping items so each ingredient is clearly visible.",
        ]
      : variant === "off_topic"
      ? [
          "Upload a photo of ingredients, leftovers, groceries, or a cooked meal.",
          "Or type the ingredients you have on hand in the notes field.",
        ]
      : [
          "Make sure edible food items are visible or described in the notes field.",
          "Keep uploaded image files under 10 MB (JPG, PNG, WebP, or HEIC).",
        ];

  return (
    <div
      role="alert"
      className="border rounded-xl p-5 bg-amber-50 border-amber-200 text-amber-950"
    >
      <div className="flex items-start gap-3.5">
        <AlertTriangle
          className="w-5 h-5 shrink-0 mt-0.5 text-amber-700"
          aria-hidden="true"
        />
        <div className="flex-1 min-w-0">
          <h3 className="text-base font-semibold tracking-tight">{title}</h3>
          <p className="mt-1.5 text-sm leading-relaxed opacity-90">{message}</p>

          <ul className="mt-3 space-y-1 text-xs opacity-85 list-disc list-inside">
            {guidanceTips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>

          {(onPickPhoto || onReset) && (
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              {onPickPhoto && (
                <button
                  type="button"
                  onClick={onPickPhoto}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-xs font-medium hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Upload Clear Photo</span>
                </button>
              )}
              {onReset && (
                <button
                  type="button"
                  onClick={onReset}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear Warning</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
