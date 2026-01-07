import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { serviceTypes, strikeActionTypes, acuityScore } from "./schema";

// Get all active patients with their latest analysis
export const getAllPatients = query({
  args: {},
  handler: async (ctx) => {
    const patients = await ctx.db
      .query("patients")
      .withIndex("by_active", (q) => q.eq("isActive", true))
      .order("desc")
      .collect();

    // Get latest analysis for each patient
    const patientsWithAnalysis = await Promise.all(
      patients.map(async (patient) => {
        const analysis = await ctx.db
          .query("analyses")
          .withIndex("by_patient_latest", (q) =>
            q.eq("patientId", patient._id).eq("isLatest", true)
          )
          .first();
        return { ...patient, analysis };
      })
    );

    return patientsWithAnalysis;
  },
});

// Get patients for export (with full analysis data)
export const getPatientsForExport = query({
  args: {},
  handler: async (ctx) => {
    const patients = await ctx.db
      .query("patients")
      .withIndex("by_active", (q) => q.eq("isActive", true))
      .collect();

    const patientsWithAnalysis = await Promise.all(
      patients.map(async (patient) => {
        const analysis = await ctx.db
          .query("analyses")
          .withIndex("by_patient_latest", (q) =>
            q.eq("patientId", patient._id).eq("isLatest", true)
          )
          .first();
        return { ...patient, analysis };
      })
    );

    return patientsWithAnalysis;
  },
});

// Create a new patient
export const createPatient = mutation({
  args: {
    patientName: v.string(),
    mrn: v.optional(v.string()),
    roomBed: v.optional(v.string()),
    service: serviceTypes,
    userId: v.string(),
  },
  handler: async (ctx, args) => {
    const patientId = await ctx.db.insert("patients", {
      patientName: args.patientName,
      mrn: args.mrn,
      roomBed: args.roomBed,
      service: args.service,
      isActive: true,
      createdAt: Date.now(),
      createdBy: args.userId,
    });

    // Log the action
    await ctx.db.insert("auditLogs", {
      userId: args.userId,
      action: "CREATE_PATIENT",
      resourceType: "patient",
      resourceId: patientId,
      timestamp: Date.now(),
    });

    return patientId;
  },
});

// Create analysis for a patient
export const createAnalysis = mutation({
  args: {
    patientId: v.id("patients"),
    primaryDiagnosis: v.string(),
    clinicalStatus: v.string(),
    dispositionConsiderations: v.string(),
    strikeAction: strikeActionTypes,
    icuRequirements: v.object({
      mcsDevices: v.array(v.string()),
      vasoactiveDrips: v.array(v.string()),
      respiratorySupport: v.string(),
      monitoring: v.array(v.string()),
      otherDevices: v.array(v.string()),
    }),
    admissionReason: v.optional(v.string()),
    pendingProcedures: v.array(v.string()),
    barriersToDowngrade: v.array(v.string()),
    trajectoryAssessment: v.optional(v.string()),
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
    userId: v.string(),
  },
  handler: async (ctx, args) => {
    // Mark previous analyses as not latest
    const existingAnalyses = await ctx.db
      .query("analyses")
      .withIndex("by_patient", (q) => q.eq("patientId", args.patientId))
      .collect();

    for (const analysis of existingAnalyses) {
      if (analysis.isLatest) {
        await ctx.db.patch(analysis._id, { isLatest: false });
      }
    }

    // Create new analysis
    const analysisId = await ctx.db.insert("analyses", {
      patientId: args.patientId,
      primaryDiagnosis: args.primaryDiagnosis,
      clinicalStatus: args.clinicalStatus,
      dispositionConsiderations: args.dispositionConsiderations,
      strikeAction: args.strikeAction,
      icuRequirements: args.icuRequirements,
      admissionReason: args.admissionReason,
      pendingProcedures: args.pendingProcedures,
      barriersToDowngrade: args.barriersToDowngrade,
      trajectoryAssessment: args.trajectoryAssessment,
      acuityScore: args.acuityScore,
      estimatedIcuLos: args.estimatedIcuLos,
      isLatest: true,
      createdAt: Date.now(),
      createdBy: args.userId,
    });

    // Log the action
    await ctx.db.insert("auditLogs", {
      userId: args.userId,
      action: "CREATE_ANALYSIS",
      resourceType: "analysis",
      resourceId: analysisId,
      timestamp: Date.now(),
    });

    return analysisId;
  },
});

// Delete (deactivate) a patient
export const deletePatient = mutation({
  args: {
    patientId: v.id("patients"),
    userId: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.patientId, { isActive: false });

    await ctx.db.insert("auditLogs", {
      userId: args.userId,
      action: "DELETE_PATIENT",
      resourceType: "patient",
      resourceId: args.patientId,
      timestamp: Date.now(),
    });
  },
});

// Log export action
export const logExport = mutation({
  args: {
    userId: v.string(),
    userEmail: v.optional(v.string()),
    patientCount: v.number(),
    format: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("auditLogs", {
      userId: args.userId,
      userEmail: args.userEmail,
      action: "EXPORT_DATA",
      resourceType: "census",
      details: `Exported ${args.patientCount} patients as ${args.format}`,
      timestamp: Date.now(),
    });
  },
});
