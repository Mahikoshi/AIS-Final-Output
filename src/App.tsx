import { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Leaf,
  Loader2,
  ShoppingBag,
  Sparkles,
  Utensils,
} from "lucide-react";
import { BudgetFitBanner } from "./components/BudgetFitBanner.tsx";
import { FallbackWarningBanner } from "./components/FallbackWarningBanner.tsx";
import {
  InputPanel,
  MAX_IMAGE_SIZE_BYTES,
  type UploadedImageState,
} from "./components/InputPanel.tsx";
import { MealSuggestionCard } from "./components/MealSuggestionCard.tsx";
import { NutritionGauge } from "./components/NutritionGauge.tsx";
import {
  APPLIANCE_OPTIONS,
  type AnalyzeRequestPayload,
  type ApplianceId,
  type BudgetFitStatus,
  type PlateWiseAnalysis,
  type StorageId,
} from "./shared/schema.ts";

const SAMPLE_IMAGE_PATH =
  "/src/assets/images/sample_dorm_ingredients_1795966285327.jpg";

const VALID_BUDGET_STATUSES = new Set<BudgetFitStatus>([
  "Within Budget",
  "Slightly Over Budget",
  "Over Budget",
  "Not Applicable",
]);

function normalizeAnalysisPayload(raw: unknown): PlateWiseAnalysis {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<
    string,
    unknown
  >;

  const toStringArray = (val: unknown): string[] =>
    Array.isArray(val)
      ? val
          .map((item) =>
            typeof item === "string" ? item.trim() : String(item ?? "").trim()
          )
          .filter((item) => item.length > 0)
      : [];

  const domainValid = Boolean(obj.domain_valid);

  const rawScore = Number(obj.nutrition_balance_score);
  const score = domainValid && Number.isFinite(rawScore)
    ? Math.max(0, Math.min(100, Math.round(rawScore)))
    : 0;

  const rawStatus = String(obj.budget_fit_status ?? "Not Applicable");
  const budgetFitStatus: BudgetFitStatus =
    domainValid && VALID_BUDGET_STATUSES.has(rawStatus as BudgetFitStatus)
      ? (rawStatus as BudgetFitStatus)
      : "Not Applicable";

  return {
    domain_valid: domainValid,
    detected_items: domainValid ? toStringArray(obj.detected_items) : [],
    sdg_category:
      typeof obj.sdg_category === "string" && obj.sdg_category.trim()
        ? obj.sdg_category.trim()
        : "SDG 2: Zero Hunger",
    nutrition_balance_score: score,
    budget_fit_status: budgetFitStatus,
    missing_food_groups: domainValid ? toStringArray(obj.missing_food_groups) : [],
    zero_waste_meal_suggestions: domainValid
      ? toStringArray(obj.zero_waste_meal_suggestions)
      : [],
    budget_friendly_upgrades: domainValid
      ? toStringArray(obj.budget_friendly_upgrades)
      : [],
    system_message:
      typeof obj.system_message === "string" && obj.system_message.trim()
        ? obj.system_message.trim()
        : "Analysis completed.",
  };
}

export default function App() {
  const [budgetInput, setBudgetInput] = useState<string>("100");
  const [budgetScope, setBudgetScope] = useState<"PER_MEAL" | "DAILY">(
    "PER_MEAL"
  );
  const [appliances, setAppliances] = useState<ApplianceId[]>(["RICE_COOKER"]);
  const [storage, setStorage] = useState<StorageId>("NO_FRIDGE");
  const [notes, setNotes] = useState<string>("");
  const [image, setImage] = useState<UploadedImageState | null>(null);

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [streamChunksReceived, setStreamChunksReceived] = useState<number>(0);
  const [clientError, setClientError] = useState<string | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const [analysis, setAnalysis] = useState<PlateWiseAnalysis | null>(null);
  const [sampleImageLoadFailed, setSampleImageLoadFailed] =
    useState<boolean>(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const isSubmittingRef = useRef<boolean>(false);

  const parsedBudgetValue =
    budgetInput.trim() === "" ? 0 : Number(budgetInput);

  const handleToggleAppliance = (id: ApplianceId) => {
    setAppliances((prev) => {
      if (prev.includes(id)) {
        return prev.length > 1 ? prev.filter((item) => item !== id) : prev;
      }
      if (id === "NO_COOK") {
        return ["NO_COOK"];
      }
      return [...prev.filter((item) => item !== "NO_COOK"), id];
    });
  };

  const runAnalysis = async (payload: AnalyzeRequestPayload) => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;

    setIsLoading(true);
    setStreamChunksReceived(0);
    setClientError(null);
    setApiError(null);

    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const contentType = response.headers.get("content-type") || "";

      if (!response.ok) {
        const errData = await response.json().catch(() => ({}));
        const message =
          typeof errData?.error === "string"
            ? errData.error
            : `Request failed with status ${response.status}.`;
        setApiError(message);
        setAnalysis(null);
        return;
      }

      if (!contentType.includes("text/event-stream") || !response.body) {
        const data = await response.json();
        setAnalysis(normalizeAnalysisPayload(data));
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let sseBuffer = "";
      let accumulatedJson = "";
      let streamError: string | null = null;

      const processLine = (rawLine: string) => {
        const line = rawLine.trim();
        if (!line.startsWith("data:")) return;
        const jsonStr = line.slice(5).trim();
        if (!jsonStr) return;

        let evt: { type?: string; text?: string; error?: string };
        try {
          evt = JSON.parse(jsonStr);
        } catch {
          return;
        }

        if (evt.type === "chunk" && typeof evt.text === "string") {
          accumulatedJson += evt.text;
          setStreamChunksReceived((c) => c + 1);
        } else if (evt.type === "error" && typeof evt.error === "string") {
          streamError = evt.error;
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        sseBuffer += decoder.decode(value, { stream: true });
        const parts = sseBuffer.split("\n\n");
        sseBuffer = parts.pop() ?? "";

        for (const block of parts) {
          for (const line of block.split("\n")) {
            processLine(line);
          }
        }
      }

      if (sseBuffer.trim().length > 0) {
        for (const line of sseBuffer.split("\n")) {
          processLine(line);
        }
      }

      if (streamError) {
        setApiError(streamError);
        setAnalysis(null);
        return;
      }

      const trimmedJson = accumulatedJson.trim();
      if (!trimmedJson) {
        setApiError(
          "No response data was received from the nutrition engine. Please try again."
        );
        setAnalysis(null);
        return;
      }

      const parsed = JSON.parse(trimmedJson);
      setAnalysis(normalizeAnalysisPayload(parsed));
    } catch {
      setApiError(
        "Unable to complete meal analysis right now. Please check your connection and try again."
      );
      setAnalysis(null);
    } finally {
      isSubmittingRef.current = false;
      setIsLoading(false);
    }
  };

  const handleSubmit = () => {
    if (isSubmittingRef.current) return;
    const budgetPhp = Number(budgetInput);
    if (!Number.isFinite(budgetPhp) || budgetPhp <= 0 || budgetPhp > 5000) {
      setClientError(
        "Please enter a valid PHP food budget between ₱1 and ₱5,000 before analyzing."
      );
      return;
    }

    runAnalysis({
      budgetPhp,
      budgetScope,
      appliances,
      storage,
      notes: notes.trim() || undefined,
      imageBase64: image?.base64,
      mimeType: image?.mimeType,
    });
  };

  const handleTrySampleMeal = async () => {
    if (isSubmittingRef.current) return;

    const sampleBudget = 100;
    const sampleScope = "PER_MEAL" as const;
    const sampleAppliances: ApplianceId[] = ["RICE_COOKER"];
    const sampleStorage: StorageId = "NO_FRIDGE";
    const sampleNotes =
      "Leftover white rice, 2 eggs, fresh kangkong bundle, garlic cloves";

    setBudgetInput(String(sampleBudget));
    setBudgetScope(sampleScope);
    setAppliances(sampleAppliances);
    setStorage(sampleStorage);
    setNotes(sampleNotes);
    setClientError(null);
    setApiError(null);

    try {
      const imgResponse = await fetch(SAMPLE_IMAGE_PATH);
      if (!imgResponse.ok) {
        throw new Error("Sample photo could not be loaded.");
      }
      const blob = await imgResponse.blob();
      if (blob.size > MAX_IMAGE_SIZE_BYTES) {
        throw new Error("Sample photo exceeds 10 MB limit.");
      }

      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ""));
        reader.onerror = () => reject(new Error("Failed to read sample image."));
        reader.readAsDataURL(blob);
      });

      const base64 = dataUrl.includes(",") ? dataUrl.split(",")[1] : dataUrl;
      const sampleImgState: UploadedImageState = {
        previewUrl: dataUrl,
        base64,
        mimeType: "image/jpeg",
        fileName: "cebu_dorm_sample_meal.jpg",
        fileSizeBytes: blob.size,
      };
      setImage(sampleImgState);

      await runAnalysis({
        budgetPhp: sampleBudget,
        budgetScope: sampleScope,
        appliances: sampleAppliances,
        storage: sampleStorage,
        notes: sampleNotes,
        imageBase64: base64,
        mimeType: "image/jpeg",
      });
    } catch {
      await runAnalysis({
        budgetPhp: sampleBudget,
        budgetScope: sampleScope,
        appliances: sampleAppliances,
        storage: sampleStorage,
        notes: sampleNotes,
      });
    }
  };

  const applianceSummary = appliances
    .map(
      (id) => APPLIANCE_OPTIONS.find((item) => item.id === id)?.label ?? id
    )
    .join(" · ");

  const isProcessable =
    analysis !== null &&
    analysis.domain_valid &&
    !(
      analysis.nutrition_balance_score === 0 &&
      (analysis.budget_fit_status === "Not Applicable" ||
        (analysis.detected_items.length === 0 &&
          analysis.zero_waste_meal_suggestions.length === 0))
    );

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4 sm:gap-8">
          <a
            href="#optimizer"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            PlateWise
          </a>

          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-600"
          >
            <a
              href="#optimizer"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Optimizer
            </a>
            <a
              href="#results"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Meal Results
            </a>
            <a
              href="#sdg2"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              SDG 2 Mission
            </a>
            <a
              href="#dorm-guide"
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0"
            >
              Dorm Guide
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={handleTrySampleMeal}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Try Sample Meal</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Header Strip */}
        <section id="optimizer" className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-7 sm:py-8">
            <div className="max-w-3xl">
              <p className="text-xs font-medium text-emerald-800">
                UN SDG 2: Zero Hunger · Food Security, Improved Nutrition &amp; Zero Food Waste
              </p>
              <h1 className="mt-2 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 text-balance">
                PlateWise: AI-Powered Budget Nutrition &amp; Zero-Waste Meal Optimizer
              </h1>
              <p className="mt-2 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                Built for Cebu City dorm students and solo residents. Scan leftovers or sari-sari hauls, lock your PHP allowance and dorm appliances, and turn perishable items into balanced, single-vessel meals.
              </p>
            </div>
          </div>
        </section>

        {/* Main 2-Column Workspace */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left Column: Multimodal Input Panel */}
            <div className="lg:col-span-5 lg:sticky lg:top-22">
              <InputPanel
                budgetInput={budgetInput}
                onBudgetInputChange={setBudgetInput}
                budgetScope={budgetScope}
                onBudgetScopeChange={setBudgetScope}
                appliances={appliances}
                onToggleAppliance={handleToggleAppliance}
                storage={storage}
                onStorageChange={setStorage}
                notes={notes}
                onNotesChange={setNotes}
                image={image}
                onImageChange={setImage}
                onClientValidationError={setClientError}
                onSubmit={handleSubmit}
                onTrySampleMeal={handleTrySampleMeal}
                isLoading={isLoading}
                fileInputRef={fileInputRef}
              />
            </div>

            {/* Right Column: Analysis Results Viewport */}
            <div id="results" className="lg:col-span-7 flex flex-col gap-5">
              {/* Client-side 10MB / input validation error */}
              {clientError && (
                <FallbackWarningBanner
                  title="Upload or Input Check Needed"
                  message={clientError}
                  variant="error"
                  onReset={() => setClientError(null)}
                  onPickPhoto={() => fileInputRef.current?.click()}
                />
              )}

              {/* Server / Gemini API error */}
              {apiError && !isLoading && (
                <FallbackWarningBanner
                  title="Analysis Could Not Complete"
                  message={apiError}
                  variant="error"
                  onReset={() => setApiError(null)}
                />
              )}

              {/* Loading Indicator + Skeleton Placeholders */}
              {isLoading && (
                <div
                  className="flex flex-col gap-5"
                  aria-live="polite"
                  aria-busy="true"
                >
                  <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-center gap-3.5">
                    <Loader2
                      className="w-5 h-5 text-emerald-700 animate-spin shrink-0"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {streamChunksReceived > 0
                          ? "Streaming nutrition & zero-waste meal plan..."
                          : "Analyzing ingredients, PHP budget fit, and dorm cooking tools..."}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Checking local Filipino meal options and budget-friendly nutrient boosters.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <div className="bg-white border border-slate-200 rounded-xl p-5 h-56 animate-pulse flex flex-col justify-between">
                      <div className="h-4 w-36 bg-slate-200 rounded" />
                      <div className="h-24 w-40 bg-slate-100 rounded-t-full mx-auto" />
                      <div className="h-3 w-full bg-slate-100 rounded" />
                    </div>
                    <div className="bg-white border border-slate-200 rounded-xl p-5 h-56 animate-pulse flex flex-col justify-between">
                      <div className="h-6 w-32 bg-slate-200 rounded" />
                      <div className="h-4 w-full bg-slate-100 rounded" />
                      <div className="h-8 w-full bg-slate-100 rounded" />
                    </div>
                  </div>

                  <div className="bg-white border border-slate-200 rounded-xl p-5 h-48 animate-pulse space-y-3">
                    <div className="h-5 w-48 bg-slate-200 rounded" />
                    <div className="h-3.5 w-full bg-slate-100 rounded" />
                    <div className="h-3.5 w-5/6 bg-slate-100 rounded" />
                    <div className="h-3.5 w-2/3 bg-slate-100 rounded" />
                  </div>
                </div>
              )}

              {/* Non-processable fallback (off-topic or blurry/dark) */}
              {!isLoading && analysis && !isProcessable && (
                <FallbackWarningBanner
                  title={
                    !analysis.domain_valid
                      ? "Off-Topic or Non-Food Input Detected"
                      : "Photo Too Blurry or Dark to Identify Food"
                  }
                  message={analysis.system_message}
                  variant={!analysis.domain_valid ? "off_topic" : "blurry"}
                  onPickPhoto={() => fileInputRef.current?.click()}
                  onReset={() => setAnalysis(null)}
                />
              )}

              {/* Populated Valid Analysis State */}
              {!isLoading && analysis && isProcessable && (
                <div className="flex flex-col gap-5">
                  {/* Row 1: Nutrition Balance Gauge + Budget Fit Banner */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <NutritionGauge
                      score={analysis.nutrition_balance_score}
                      isProcessable={isProcessable}
                    />
                    <BudgetFitBanner
                      status={analysis.budget_fit_status}
                      budgetPhp={
                        Number.isFinite(parsedBudgetValue) && parsedBudgetValue > 0
                          ? parsedBudgetValue
                          : 0
                      }
                      budgetScope={budgetScope}
                      mealCount={analysis.zero_waste_meal_suggestions.length}
                      upgradeCount={analysis.budget_friendly_upgrades.length}
                    />
                  </div>

                  {/* Row 2: Detected Items & SDG 2 Summary */}
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mb-1">
                          <span className="font-medium text-emerald-800">
                            {analysis.sdg_category}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">
                            {analysis.detected_items.length} detected items
                          </span>
                        </div>
                        <h3 className="text-base font-semibold text-slate-900">
                          Detected Ingredients &amp; Assessment
                        </h3>
                        <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                          {analysis.system_message}
                        </p>
                      </div>
                    </div>

                    {analysis.detected_items.length > 0 ? (
                      <ul className="divide-y divide-slate-100">
                        {analysis.detected_items.map((item, idx) => (
                          <li
                            key={`${item}-${idx}`}
                            className="px-5 py-2.5 flex items-center gap-2.5 text-sm text-slate-800"
                          >
                            <CheckCircle2
                              className="w-4 h-4 text-emerald-700 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="p-5 text-sm text-slate-500">
                        No individual ingredients logged.
                      </p>
                    )}
                  </div>

                  {/* Row 3: Missing Food Groups & Budget-Friendly Upgrades */}
                  {(analysis.missing_food_groups.length > 0 ||
                    analysis.budget_friendly_upgrades.length > 0) && (
                    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col gap-4">
                      <div>
                        <h3 className="text-base font-semibold text-slate-900">
                          Nutrition Gaps &amp; Budget-Friendly Upgrades
                        </h3>
                        {analysis.missing_food_groups.length > 0 ? (
                          <p className="mt-1 text-xs text-slate-600">
                            <span className="font-medium text-amber-800">
                              Missing food groups:{" "}
                            </span>
                            {analysis.missing_food_groups.join(" · ")}
                          </p>
                        ) : (
                          <p className="mt-1 text-xs text-emerald-700">
                            All major food groups are represented in your current scan.
                          </p>
                        )}
                      </div>

                      {analysis.budget_friendly_upgrades.length > 0 && (
                        <ul className="divide-y divide-slate-100 border-t border-slate-100">
                          {analysis.budget_friendly_upgrades.map(
                            (upgrade, uIdx) => (
                              <li
                                key={`${upgrade}-${uIdx}`}
                                className="py-3 first:pt-3 last:pb-0 flex items-start gap-2.5 text-sm text-slate-700"
                              >
                                <ShoppingBag
                                  className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                                  aria-hidden="true"
                                />
                                <span className="leading-relaxed">{upgrade}</span>
                              </li>
                            )
                          )}
                        </ul>
                      )}
                    </div>
                  )}

                  {/* Row 4: Zero-Waste Meal Suggestions */}
                  <div className="flex flex-col gap-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-base font-semibold text-slate-900">
                        Zero-Waste Meal Suggestions
                      </h3>
                      <span className="text-xs text-slate-500 font-mono tabular-nums">
                        {analysis.zero_waste_meal_suggestions.length} recipes
                      </span>
                    </div>

                    {analysis.zero_waste_meal_suggestions.length > 0 ? (
                      <div className="flex flex-col gap-4">
                        {analysis.zero_waste_meal_suggestions.map(
                          (suggestion, mIdx) => (
                            <MealSuggestionCard
                              key={`${suggestion.slice(0, 24)}-${mIdx}`}
                              suggestion={suggestion}
                              index={mIdx}
                              applianceSummary={applianceSummary}
                            />
                          )
                        )}
                      </div>
                    ) : (
                      <div className="bg-white border border-slate-200 rounded-xl p-5 text-sm text-slate-600">
                        No meal combinations could be generated under the current constraints. Try relaxing your budget or adding more ingredients.
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Empty Initial State */}
              {!isLoading && !analysis && !apiError && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="grid grid-cols-1 md:grid-cols-12 items-stretch">
                    <div className="md:col-span-5 bg-slate-100 relative min-h-56">
                      {!sampleImageLoadFailed ? (
                        <img
                          src={SAMPLE_IMAGE_PATH}
                          alt="Sample Cebu dorm ingredients: leftover rice, eggs, fresh kangkong, garlic, and compact rice cooker"
                          referrerPolicy="no-referrer"
                          onError={() => setSampleImageLoadFailed(true)}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full min-h-56 flex flex-col items-center justify-center p-6 text-center bg-gradient-to-br from-slate-100 to-emerald-50">
                          <Utensils
                            className="w-8 h-8 text-emerald-700 mb-2"
                            aria-hidden="true"
                          />
                          <p className="text-xs font-medium text-slate-700">
                            Cebu Dorm Pantry Sample
                          </p>
                        </div>
                      )}
                    </div>

                    <div className="md:col-span-7 p-6 flex flex-col justify-between gap-4">
                      <div>
                        <p className="text-xs font-medium text-emerald-800">
                          Ready for Your First Scan
                        </p>
                        <h2 className="mt-1 text-xl font-semibold text-slate-900 tracking-tight">
                          Turn Dorm Leftovers Into Balanced ₱100 Meals
                        </h2>
                        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                          Upload a photo of your counter, shared mini-fridge shelf, or karinderya leftovers. PlateWise scores nutritional diversity, flags missing food groups, and builds single-appliance recipes tailored to Cebu prices.
                        </p>
                      </div>

                      <div className="grid grid-cols-3 gap-3 py-3 border-y border-slate-100 text-xs">
                        <div>
                          <span className="font-mono tabular-nums font-semibold text-slate-900 block">
                            0–100
                          </span>
                          <span className="text-slate-500">Nutrition Gauge</span>
                        </div>
                        <div>
                          <span className="font-mono tabular-nums font-semibold text-slate-900 block">
                            PHP Cap
                          </span>
                          <span className="text-slate-500">Tingi Budget Fit</span>
                        </div>
                        <div>
                          <span className="font-mono tabular-nums font-semibold text-slate-900 block">
                            1-Pot
                          </span>
                          <span className="text-slate-500">Zero-Waste Meals</span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={handleTrySampleMeal}
                          disabled={isLoading}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-emerald-700 text-white text-xs font-semibold hover:bg-emerald-800 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Try Sample Meal</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 bg-white text-slate-800 text-xs font-medium hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <span>Upload Your Own Photo</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* SDG 2 Mission & Dorm Guide Reference Section */}
        <section id="sdg2" className="bg-white border-t border-slate-200 mt-6">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 grid grid-cols-1 md:grid-cols-2 gap-8">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Aligned with UN SDG 2: Zero Hunger
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Food insecurity among university dormers and solo workers rarely stems from calories alone—it often appears as micronutrient gaps from ultra-processed convenience meals and preventable spoilage in warm, fridge-free rooms. PlateWise pairs practical nutrition scoring with ₱10–₱35 local market upgrades.
              </p>
            </div>
            <div id="dorm-guide">
              <h2 className="text-base font-semibold text-slate-900">
                Built for Real Cebu Dorm Constraints
              </h2>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                Every suggested meal respects no-open-flame dormitory policies (rice cookers, electric kettles, microwaves, or no-cook assembly), prioritizes items spoiling within 24 hours, and recognizes Cebuano ingredients from Carbon Market and neighborhood sari-sari stores.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-slate-50 border-t border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500">
          <div className="flex items-center gap-2">
            <Leaf className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>
              PlateWise · Budget Nutrition &amp; Zero-Waste Meal Optimizer
            </span>
          </div>
          <div className="flex items-center gap-2">
            <AlertCircle className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
            <span>
              Informational meal guidance only; not clinical medical advice. Prices are estimates.
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
