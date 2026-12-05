import { useRef, useState, type ChangeEvent, type DragEvent, type FormEvent } from "react";
import { Camera, Sparkles, Trash2, Upload } from "lucide-react";
import {
  APPLIANCE_OPTIONS,
  STORAGE_OPTIONS,
  type ApplianceId,
  type StorageId,
} from "../shared/schema.ts";

export const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024;
export const MAX_NOTES_LENGTH = 500;

const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
]);

export interface UploadedImageState {
  previewUrl: string;
  base64: string;
  mimeType: string;
  fileName: string;
  fileSizeBytes: number;
}

interface InputPanelProps {
  budgetInput: string;
  onBudgetInputChange: (val: string) => void;
  budgetScope: "PER_MEAL" | "DAILY";
  onBudgetScopeChange: (val: "PER_MEAL" | "DAILY") => void;
  appliances: ApplianceId[];
  onToggleAppliance: (id: ApplianceId) => void;
  storage: StorageId;
  onStorageChange: (id: StorageId) => void;
  notes: string;
  onNotesChange: (val: string) => void;
  image: UploadedImageState | null;
  onImageChange: (img: UploadedImageState | null) => void;
  onClientValidationError: (msg: string | null) => void;
  onSubmit: () => void;
  onTrySampleMeal: () => void;
  isLoading: boolean;
  fileInputRef: React.RefObject<HTMLInputElement | null>;
}

const BUDGET_PRESETS = [50, 100, 150, 250];

function formatFileSize(bytes: number): string {
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(0)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function InputPanel({
  budgetInput,
  onBudgetInputChange,
  budgetScope,
  onBudgetScopeChange,
  appliances,
  onToggleAppliance,
  storage,
  onStorageChange,
  notes,
  onNotesChange,
  image,
  onImageChange,
  onClientValidationError,
  onSubmit,
  onTrySampleMeal,
  isLoading,
  fileInputRef,
}: InputPanelProps) {
  const [isDragging, setIsDragging] = useState(false);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);

  const parsedBudget = budgetInput.trim() === "" ? NaN : Number(budgetInput);

  const processFile = (file: File | undefined) => {
    if (!file) return;

    if (!ALLOWED_TYPES.has(file.type.toLowerCase())) {
      onClientValidationError(
        `Unsupported file type (${file.type || "unknown"}). Please choose a JPG, PNG, WebP, or HEIC food photo.`
      );
      return;
    }

    if (file.size === 0) {
      onClientValidationError("The selected file is empty. Please choose a valid food photo.");
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      onClientValidationError(
        `File "${file.name}" is ${formatFileSize(file.size)}, which exceeds the 10 MB upload limit. Please compress or retake the photo.`
      );
      return;
    }

    onClientValidationError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === "string" ? reader.result : "";
      const base64 = result.includes(",") ? result.split(",")[1] : result;
      onImageChange({
        previewUrl: result,
        base64,
        mimeType:
          file.type.toLowerCase() === "image/jpg"
            ? "image/jpeg"
            : file.type.toLowerCase(),
        fileName: file.name,
        fileSizeBytes: file.size,
      });
    };
    reader.onerror = () => {
      onClientValidationError(
        "Could not read the selected image file. Please try another photo."
      );
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    processFile(e.target.files?.[0]);
    e.target.value = "";
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    processFile(e.dataTransfer.files?.[0]);
  };

  const handleFormSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    if (!Number.isFinite(parsedBudget) || parsedBudget <= 0 || parsedBudget > 5000) {
      onClientValidationError(
        "Please enter a valid PHP food budget between ₱1 and ₱5,000 before analyzing."
      );
      return;
    }

    if (appliances.length === 0) {
      onClientValidationError(
        "Select at least one cooking appliance or No-Cook mode."
      );
      return;
    }

    if (notes.trim().length > MAX_NOTES_LENGTH) {
      onClientValidationError(
        `Pantry notes must be ${MAX_NOTES_LENGTH} characters or fewer.`
      );
      return;
    }

    if (!image && notes.trim().length === 0) {
      onClientValidationError(
        "Upload a food photo (max 10 MB) or describe your available ingredients in the notes box."
      );
      return;
    }

    onClientValidationError(null);
    onSubmit();
  };

  return (
    <form
      noValidate
      onSubmit={handleFormSubmit}
      className="bg-white border border-slate-200 rounded-xl p-5 sm:p-6 flex flex-col gap-5"
    >
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight">
            Multimodal Meal Scanner
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Snap leftovers or groceries, set your PHP budget, and lock your dorm tools.
          </p>
        </div>
        <button
          type="button"
          onClick={onTrySampleMeal}
          disabled={isLoading}
          className="self-start inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-emerald-700/20 bg-emerald-50 text-emerald-800 text-xs font-semibold hover:bg-emerald-100/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Try Sample Meal</span>
        </button>
      </div>

      {/* Image Upload Dropzone */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-medium text-slate-700">
            Ingredient or Meal Photo
          </label>
          <span className="font-mono tabular-nums text-[11px] text-slate-500">
            Max 10 MB · JPG/PNG/WebP
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
          onChange={handleFileChange}
          className="sr-only"
          aria-label="Upload ingredient or meal photo"
        />
        <input
          ref={cameraInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          capture="environment"
          onChange={handleFileChange}
          className="sr-only"
          aria-label="Capture photo with camera"
        />

        {image ? (
          <div className="border border-slate-200 rounded-lg overflow-hidden bg-slate-50">
            <div className="relative aspect-[4/3] w-full bg-slate-100">
              <img
                src={image.previewUrl}
                alt="Selected meal or ingredients preview"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
            </div>
            <div className="px-3.5 py-2.5 flex items-center justify-between gap-3 bg-white border-t border-slate-200">
              <div className="min-w-0">
                <p className="text-xs font-medium text-slate-800 truncate">
                  {image.fileName}
                </p>
                <p className="font-mono tabular-nums text-[11px] text-slate-500">
                  {formatFileSize(image.fileSizeBytes)}
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1.5 text-xs font-medium text-slate-700 border border-slate-200 rounded-md hover:bg-slate-50 transition-colors cursor-pointer"
                >
                  Replace
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onImageChange(null);
                    onClientValidationError(null);
                  }}
                  aria-label="Remove uploaded photo"
                  className="p-1.5 text-slate-500 hover:text-red-700 border border-slate-200 rounded-md hover:bg-red-50 transition-colors cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={handleDrop}
            className={`border border-dashed rounded-lg p-5 text-center transition-colors ${
              isDragging
                ? "border-emerald-600 bg-emerald-50/60"
                : "border-slate-300 bg-slate-50/60 hover:bg-slate-50"
            }`}
          >
            <Upload className="w-6 h-6 text-slate-400 mx-auto" aria-hidden="true" />
            <p className="mt-2 text-sm font-medium text-slate-800">
              Drop your pantry or leftover photo here
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Supports English, Taglish, and Cebuano items
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Choose File</span>
              </button>
              <button
                type="button"
                onClick={() => cameraInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs font-medium text-slate-800 hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Use Camera</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* PHP Budget Controls */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-2">
          <label
            htmlFor="php-budget-input"
            className="text-xs font-medium text-slate-700"
          >
            Food Budget Cap (PHP)
          </label>
          <div className="inline-flex items-center p-0.5 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => onBudgetScopeChange("PER_MEAL")}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                budgetScope === "PER_MEAL"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Per Meal
            </button>
            <button
              type="button"
              onClick={() => onBudgetScopeChange("DAILY")}
              className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                budgetScope === "DAILY"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Daily
            </button>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 font-mono text-sm font-medium text-slate-500">
              ₱
            </span>
            <input
              id="php-budget-input"
              type="number"
              min={1}
              max={5000}
              step={5}
              value={budgetInput}
              onChange={(e) => onBudgetInputChange(e.target.value)}
              className="w-full pl-7 pr-3 py-2 border border-slate-300 rounded-lg font-mono tabular-nums text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600"
              placeholder="100"
            />
          </div>

          <div className="grid grid-cols-4 sm:flex items-center gap-1 shrink-0">
            {BUDGET_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => onBudgetInputChange(String(preset))}
                className={`px-2.5 py-2 rounded-lg border font-mono tabular-nums text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  parsedBudget === preset
                    ? "bg-emerald-700 border-emerald-700 text-white"
                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                ₱{preset}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Cooking Appliances */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-medium text-slate-700">
            Available Cooking Tools
          </span>
          <span className="text-[11px] text-slate-500">
            Select all that apply
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {APPLIANCE_OPTIONS.map((tool) => {
            const active = appliances.includes(tool.id);
            return (
              <button
                key={tool.id}
                type="button"
                aria-pressed={active}
                onClick={() => onToggleAppliance(tool.id)}
                className={`px-3 py-2.5 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? "bg-emerald-50 border-emerald-600 text-emerald-950"
                    : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
                }`}
              >
                <span className="block text-xs font-semibold whitespace-nowrap truncate">
                  {tool.label}
                </span>
                <span className="block text-[11px] text-slate-500 truncate">
                  {tool.hint}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Storage Condition */}
      <div>
        <span className="block text-xs font-medium text-slate-700 mb-2">
          Dorm Storage Condition
        </span>
        <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-lg">
          {STORAGE_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => onStorageChange(opt.id)}
              className={`px-2 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                storage === opt.id
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Optional Ingredient Notes */}
      <div>
        <div className="flex items-center justify-between mb-1.5 gap-2">
          <label
            htmlFor="pantry-notes"
            className="block text-xs font-medium text-slate-700"
          >
            Optional Pantry Notes (English / Taglish / Cebuano)
          </label>
          <span className="font-mono tabular-nums text-[11px] text-slate-500 shrink-0">
            {notes.length}/{MAX_NOTES_LENGTH}
          </span>
        </div>
        <textarea
          id="pantry-notes"
          rows={2}
          maxLength={MAX_NOTES_LENGTH}
          value={notes}
          onChange={(e) => onNotesChange(e.target.value.slice(0, MAX_NOTES_LENGTH))}
          placeholder="e.g., leftover rice from lunch, 2 eggs, half bundle kangkong, soy sauce sachet..."
          className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:border-emerald-600 resize-none"
        />
      </div>

      {/* Primary Analyze Action */}
      <button
        type="submit"
        disabled={isLoading}
        className="w-full py-3 px-4 rounded-lg bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700 transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer"
      >
        {isLoading
          ? "Analyzing Meal & Zero-Waste Options..."
          : "Analyze & Optimize Meal"}
      </button>
    </form>
  );
}
