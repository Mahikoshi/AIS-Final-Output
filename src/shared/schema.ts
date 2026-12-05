export type ApplianceId =
  | "RICE_COOKER"
  | "ELECTRIC_KETTLE"
  | "SINGLE_INDUCTION"
  | "MICROWAVE"
  | "NO_COOK";

export type StorageId = "NO_FRIDGE" | "SHARED_MINI_FRIDGE" | "PANTRY_ONLY";

export type BudgetFitStatus =
  | "Within Budget"
  | "Slightly Over Budget"
  | "Over Budget"
  | "Not Applicable";

export interface PlateWiseAnalysis {
  domain_valid: boolean;
  detected_items: string[];
  sdg_category: string;
  nutrition_balance_score: number;
  budget_fit_status: BudgetFitStatus;
  missing_food_groups: string[];
  zero_waste_meal_suggestions: string[];
  budget_friendly_upgrades: string[];
  system_message: string;
}

export interface AnalyzeRequestPayload {
  budgetPhp: number;
  budgetScope: "PER_MEAL" | "DAILY";
  appliances: ApplianceId[];
  storage: StorageId;
  notes?: string;
  imageBase64?: string;
  mimeType?: string;
}

export const APPLIANCE_OPTIONS: ReadonlyArray<{
  id: ApplianceId;
  label: string;
  hint: string;
}> = [
  { id: "RICE_COOKER", label: "Rice Cooker", hint: "Steam, boil, one-pot" },
  { id: "ELECTRIC_KETTLE", label: "Electric Kettle", hint: "Boil water, steep, soft-boil" },
  { id: "SINGLE_INDUCTION", label: "Single Induction", hint: "One-pan sauté or soup" },
  { id: "MICROWAVE", label: "Microwave", hint: "Reheat & quick steam" },
  { id: "NO_COOK", label: "No-Cook Only", hint: "Assembly & cold prep" },
];

export const STORAGE_OPTIONS: ReadonlyArray<{
  id: StorageId;
  label: string;
}> = [
  { id: "NO_FRIDGE", label: "No Fridge" },
  { id: "SHARED_MINI_FRIDGE", label: "Mini-Fridge" },
  { id: "PANTRY_ONLY", label: "Dry Pantry" },
];

export const PLATEWISE_DRAFT07_SCHEMA = {
  $schema: "http://json-schema.org/draft-07/schema#",
  $id: "https://platewise.app/schemas/platewise-analysis-v2.json",
  title: "PlateWiseSDG2Analysis",
  description:
    "Strict Draft-07 response schema for PlateWise multimodal food, nutrition, budget, and zero-waste analysis.",
  type: "object",
  additionalProperties: false,
  required: [
    "domain_valid",
    "detected_items",
    "sdg_category",
    "nutrition_balance_score",
    "budget_fit_status",
    "missing_food_groups",
    "zero_waste_meal_suggestions",
    "budget_friendly_upgrades",
    "system_message",
  ],
  properties: {
    domain_valid: {
      type: "boolean",
    },
    detected_items: {
      type: "array",
      items: { type: "string", minLength: 1 },
    },
    sdg_category: {
      type: "string",
      minLength: 1,
    },
    nutrition_balance_score: {
      type: "integer",
      minimum: 0,
      maximum: 100,
    },
    budget_fit_status: {
      type: "string",
      enum: [
        "Within Budget",
        "Slightly Over Budget",
        "Over Budget",
        "Not Applicable",
      ],
    },
    missing_food_groups: {
      type: "array",
      items: { type: "string", minLength: 1 },
    },
    zero_waste_meal_suggestions: {
      type: "array",
      items: { type: "string", minLength: 1 },
    },
    budget_friendly_upgrades: {
      type: "array",
      items: { type: "string", minLength: 1 },
    },
    system_message: {
      type: "string",
      minLength: 1,
    },
  },
} as const;
