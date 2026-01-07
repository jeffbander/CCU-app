"use client";

import { useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { ClinicalAnalysis } from "@/lib/claude/types";

type ServiceType = "Cath" | "EP" | "CCU" | "Team C/ADS";

interface PatientFormProps {
  onClose: () => void;
}

export function PatientForm({ onClose }: PatientFormProps) {
  const { user } = useUser();
  const [patientName, setPatientName] = useState("");
  const [mrn, setMrn] = useState("");
  const [service, setService] = useState<ServiceType>("CCU");
  const [clinicalNotes, setClinicalNotes] = useState("");
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");

  const createPatient = useMutation(api.patients.createPatient);
  const createAnalysis = useMutation(api.patients.createAnalysis);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setError("");
    setIsAnalyzing(true);

    try {
      // Step 1: Analyze clinical notes with Claude
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ notes: clinicalNotes }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "Analysis failed");
      }

      const { analysis }: { analysis: ClinicalAnalysis } = await response.json();

      // Step 2: Create patient in Convex
      const patientId = await createPatient({
        patientName,
        mrn: mrn || undefined,
        service,
        userId: user.id,
      });

      // Step 3: Save analysis to Convex
      await createAnalysis({
        patientId,
        primaryDiagnosis: analysis.primaryDiagnosis,
        clinicalStatus: analysis.clinicalStatus,
        dispositionConsiderations: analysis.dispositionConsiderations,
        strikeAction: analysis.strikeAction,
        icuRequirements: analysis.icuRequirements,
        admissionReason: analysis.admissionReason,
        pendingProcedures: analysis.pendingProcedures,
        barriersToDowngrade: analysis.barriersToDowngrade,
        trajectoryAssessment: analysis.trajectoryAssessment,
        acuityScore: analysis.acuityScore,
        estimatedIcuLos: analysis.estimatedIcuLos,
        userId: user.id,
      });

      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setIsAnalyzing(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-2xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <h2 className="text-xl font-semibold">Add Patient Analysis</h2>
            <button
              onClick={onClose}
              className="text-gray-400 hover:text-gray-600"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Patient Info Row */}
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Patient Name *
                </label>
                <input
                  type="text"
                  value={patientName}
                  onChange={(e) => setPatientName(e.target.value)}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                  placeholder="Last, First"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  MRN
                </label>
                <input
                  type="text"
                  value={mrn}
                  onChange={(e) => setMrn(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                  placeholder="E123456"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Service *
                </label>
                <select
                  value={service}
                  onChange={(e) => setService(e.target.value as ServiceType)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                >
                  <option value="CCU">CCU</option>
                  <option value="Cath">Cath</option>
                  <option value="EP">EP</option>
                  <option value="Team C/ADS">Team C/ADS</option>
                </select>
              </div>
            </div>

            {/* Clinical Notes */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Clinical Notes *
              </label>
              <textarea
                value={clinicalNotes}
                onChange={(e) => setClinicalNotes(e.target.value)}
                required
                rows={12}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent font-mono text-sm"
                placeholder="Paste progress notes, H&P, labs, vitals, medication list, procedure notes..."
              />
              <p className="mt-1 text-sm text-gray-500">
                Paste any relevant clinical documentation. The AI will extract structured data.
              </p>
            </div>

            {/* Error Message */}
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-md text-red-700 text-sm">
                {error}
              </div>
            )}

            {/* Actions */}
            <div className="flex justify-end space-x-3 pt-4">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isAnalyzing || !patientName || !clinicalNotes}
                className="px-4 py-2 bg-primary text-white rounded-md hover:bg-primary/90 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
              >
                {isAnalyzing ? (
                  <>
                    <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                    </svg>
                    <span>Analyzing...</span>
                  </>
                ) : (
                  <span>Analyze & Save</span>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
