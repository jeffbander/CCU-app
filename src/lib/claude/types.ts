export type StrikeAction =
  | "Monitor"
  | "Monitor - Not transferable"
  | "Monitor - Palliative pending"
  | "Monitor - Comfort care"
  | "Expedite D/C coordination"
  | "Pending procedure"
  | "Stable for transfer";

export type AcuityScore = 1 | 2 | 3 | 4 | 5;

export type Confidence = "low" | "medium" | "high";

export interface ICURequirements {
  mcsDevices: string[];
  vasoactiveDrips: string[];
  respiratorySupport: string;
  monitoring: string[];
  otherDevices: string[];
}

export interface EstimatedIcuLos {
  minDays: number;
  maxDays: number;
  confidence: Confidence;
}

export interface ClinicalAnalysis {
  primaryDiagnosis: string;
  admissionReason: string;
  clinicalStatus: string;
  dispositionConsiderations: string;
  strikeAction: StrikeAction;
  icuRequirements: ICURequirements;
  pendingProcedures: string[];
  barriersToDowngrade: string[];
  trajectoryAssessment: string;
  acuityScore: AcuityScore;
  estimatedIcuLos: EstimatedIcuLos;
}

// Type guard to validate analysis response
export function isValidAnalysis(obj: unknown): obj is ClinicalAnalysis {
  if (!obj || typeof obj !== "object") return false;

  const analysis = obj as Record<string, unknown>;

  const validStrikeActions = [
    "Monitor",
    "Monitor - Not transferable",
    "Monitor - Palliative pending",
    "Monitor - Comfort care",
    "Expedite D/C coordination",
    "Pending procedure",
    "Stable for transfer",
  ];

  return (
    typeof analysis.primaryDiagnosis === "string" &&
    typeof analysis.clinicalStatus === "string" &&
    typeof analysis.dispositionConsiderations === "string" &&
    validStrikeActions.includes(analysis.strikeAction as string) &&
    typeof analysis.acuityScore === "number" &&
    analysis.acuityScore >= 1 &&
    analysis.acuityScore <= 5 &&
    typeof analysis.icuRequirements === "object" &&
    typeof analysis.estimatedIcuLos === "object"
  );
}
