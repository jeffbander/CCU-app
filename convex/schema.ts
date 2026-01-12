import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

// Service types - includes both app defaults and Excel import values
export const serviceTypes = v.union(
  // Original app values
  v.literal("Cath"),
  v.literal("EP"),
  v.literal("CCU"),
  v.literal("Team C/ADS"),
  // Excel import values
  v.literal("CARDIOLOGY M"),
  v.literal("CTH"),
  v.literal("MED"),
  v.literal("VAS"),
  v.literal("Gen Med"),
  v.literal("GEN MED TEAC")
);

// Strike action categories with color coding
export const strikeActionTypes = v.union(
  v.literal("Monitor"),
  v.literal("Monitor - Not transferable"),
  v.literal("Monitor - Palliative pending"),
  v.literal("Monitor - Comfort care"),
  v.literal("Expedite D/C coordination"),
  v.literal("Pending procedure"),
  v.literal("Stable for transfer")
);

// Acuity score 1-5
export const acuityScore = v.union(
  v.literal(1),
  v.literal(2),
  v.literal(3),
  v.literal(4),
  v.literal(5)
);

export default defineSchema({
  // Patients table - stores patient basic info
  patients: defineTable({
    patientName: v.string(),
    mrn: v.optional(v.string()),
    roomBed: v.optional(v.string()),
    service: serviceTypes,
    admissionDate: v.optional(v.number()),
    isActive: v.boolean(),
    createdAt: v.number(),
    createdBy: v.string(), // Clerk user ID
  })
    .index("by_service", ["service", "isActive"])
    .index("by_active", ["isActive"])
    .index("by_created", ["createdAt"]),

  // Analyses table - AI-generated analysis results
  analyses: defineTable({
    patientId: v.id("patients"),

    // Core clinical data
    primaryDiagnosis: v.string(),
    clinicalStatus: v.string(),
    dispositionConsiderations: v.string(),
    strikeAction: strikeActionTypes,

    // Detailed ICU requirements
    icuRequirements: v.object({
      mcsDevices: v.array(v.string()),
      vasoactiveDrips: v.array(v.string()),
      respiratorySupport: v.string(),
      monitoring: v.array(v.string()),
      otherDevices: v.array(v.string()),
    }),

    // Additional analysis fields
    admissionReason: v.optional(v.string()),
    pendingProcedures: v.array(v.string()),
    barriersToDowngrade: v.array(v.string()),
    trajectoryAssessment: v.optional(v.string()),

    // Scores and estimates
    acuityScore: acuityScore,
    estimatedIcuLos: v.object({
      minDays: v.number(),
      maxDays: v.number(),
      confidence: v.union(
        v.literal("low"),
        v.literal("medium"),
        v.literal("high")
      ),
    }),

    // Metadata
    isLatest: v.boolean(),
    createdAt: v.number(),
    createdBy: v.string(),
  })
    .index("by_patient", ["patientId"])
    .index("by_patient_latest", ["patientId", "isLatest"])
    .index("by_created", ["createdAt"]),

  // Audit logs for HIPAA compliance
  auditLogs: defineTable({
    userId: v.string(),
    userEmail: v.optional(v.string()),
    action: v.union(
      v.literal("VIEW_PATIENT"),
      v.literal("CREATE_PATIENT"),
      v.literal("UPDATE_PATIENT"),
      v.literal("DELETE_PATIENT"),
      v.literal("CREATE_ANALYSIS"),
      v.literal("VIEW_ANALYSIS"),
      v.literal("EXPORT_DATA"),
      v.literal("LOGIN"),
      v.literal("LOGOUT")
    ),
    resourceType: v.string(),
    resourceId: v.optional(v.string()),
    details: v.optional(v.string()),
    timestamp: v.number(),
  })
    .index("by_user", ["userId", "timestamp"])
    .index("by_timestamp", ["timestamp"])
    .index("by_action", ["action", "timestamp"]),
});
