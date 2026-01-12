"use client";

import { useState, useRef, useCallback } from "react";
import { useUser } from "@clerk/nextjs";
import { useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import { ClinicalAnalysis } from "@/lib/claude/types";
import { parseFile, ParseResult, ParsedPatient, ColumnMapping } from "@/lib/csv/parser";

type ServiceType = "Cath" | "EP" | "CCU" | "Team C/ADS" | "CARDIOLOGY M" | "CTH" | "MED" | "VAS" | "Gen Med" | "GEN MED TEAC";
type InputMode = "text" | "csv";

interface PatientFormProps {
  onClose: () => void;
}

interface ImportProgress {
  current: number;
  total: number;
  currentPatient: string;
  successes: number;
  failures: string[];
}

// Valid service types for validation
const VALID_SERVICES: ServiceType[] = [
  "Cath", "EP", "CCU", "Team C/ADS",
  "CARDIOLOGY M", "CTH", "MED", "VAS", "Gen Med", "GEN MED TEAC"
];

export function PatientForm({ onClose }: PatientFormProps) {
  const { user } = useUser();

  // Input mode state
  const [inputMode, setInputMode] = useState<InputMode>("text");

  // Single patient form state
  const [patientName, setPatientName] = useState("");
  const [mrn, setMrn] = useState("");
  const [service, setService] = useState<ServiceType>("CCU");
  const [clinicalNotes, setClinicalNotes] = useState("");

  // CSV import state
  const [parseResult, setParseResult] = useState<ParseResult | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);
  const [importComplete, setImportComplete] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);

  // Shared state
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [error, setError] = useState("");

  const createPatient = useMutation(api.patients.createPatient);
  const createAnalysis = useMutation(api.patients.createAnalysis);

  // Handle single patient submission
  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;

    setError("");
    setIsAnalyzing(true);

    try {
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

      const patientId = await createPatient({
        patientName,
        mrn: mrn || undefined,
        service,
        userId: user.id,
      });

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

  // Handle file selection
  const handleFileSelect = useCallback(async (file: File) => {
    setError("");
    setParseResult(null);

    try {
      const result = await parseFile(file);
      setParseResult(result);

      if (result.errors.length > 0) {
        setError(`Parsed with ${result.errors.length} warning(s). Check preview below.`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to parse file");
    }
  }, []);

  // Drag and drop handlers
  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);

    const file = e.dataTransfer.files[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  const handleFileInputChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      handleFileSelect(file);
    }
  }, [handleFileSelect]);

  // Validate service type
  const getValidService = (service: string): ServiceType => {
    if (VALID_SERVICES.includes(service as ServiceType)) {
      return service as ServiceType;
    }
    return "CCU";
  };

  // Batch import handler
  const handleBatchImport = async () => {
    if (!user || !parseResult) return;

    setError("");
    setIsAnalyzing(true);
    setImportComplete(false);
    abortControllerRef.current = new AbortController();

    const progress: ImportProgress = {
      current: 0,
      total: parseResult.patients.length,
      currentPatient: "",
      successes: 0,
      failures: [],
    };
    setImportProgress(progress);

    for (let i = 0; i < parseResult.patients.length; i++) {
      if (abortControllerRef.current?.signal.aborted) {
        break;
      }

      const patient = parseResult.patients[i];
      progress.current = i + 1;
      progress.currentPatient = patient.patientName;
      setImportProgress({ ...progress });

      try {
        // Analyze with Claude
        const response = await fetch("/api/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ notes: patient.clinicalNotes || "No clinical notes available" }),
          signal: abortControllerRef.current?.signal,
        });

        if (!response.ok) {
          const data = await response.json();
          throw new Error(data.error || "Analysis failed");
        }

        const { analysis }: { analysis: ClinicalAnalysis } = await response.json();

        // Create patient
        const patientId = await createPatient({
          patientName: patient.patientName,
          mrn: patient.mrn || undefined,
          service: getValidService(patient.service),
          userId: user.id,
        });

        // Save analysis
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

        progress.successes++;

        // Small delay to avoid rate limiting
        await new Promise((resolve) => setTimeout(resolve, 500));
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") {
          break;
        }
        progress.failures.push(`${patient.patientName}: ${err instanceof Error ? err.message : "Unknown error"}`);
      }

      setImportProgress({ ...progress });
    }

    setIsAnalyzing(false);
    setImportComplete(true);
  };

  // Cancel import
  const handleCancelImport = () => {
    abortControllerRef.current?.abort();
    setIsAnalyzing(false);
  };

  // Reset CSV state
  const resetCsvState = () => {
    setParseResult(null);
    setImportProgress(null);
    setImportComplete(false);
    setError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  // Render column mapping info
  const renderColumnMapping = (mapping: ColumnMapping) => {
    const mappings = [
      { label: "Patient Name", value: mapping.patientName },
      { label: "MRN", value: mapping.mrn },
      { label: "Service", value: mapping.service },
      { label: "Clinical Notes", value: mapping.clinicalNotes },
    ];

    const detected = mappings.filter((m) => m.value);
    const notDetected = mappings.filter((m) => !m.value);

    return (
      <div className="text-sm space-y-1">
        {detected.length > 0 && (
          <div className="text-green-700">
            <span className="font-medium">Detected columns:</span>
            <ul className="ml-4 mt-1">
              {detected.map((m) => (
                <li key={m.label}>
                  {m.label} &larr; &quot;{m.value}&quot;
                </li>
              ))}
            </ul>
          </div>
        )}
        {notDetected.length > 0 && (
          <div className="text-amber-600 mt-2">
            <span className="font-medium">Using defaults for:</span>
            <ul className="ml-4 mt-1">
              {notDetected.map((m) => (
                <li key={m.label}>{m.label}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-3xl w-full max-h-[90vh] overflow-y-auto">
        <div className="p-6">
          {/* Header */}
          <div className="flex justify-between items-center mb-4">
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

          {/* Tab Toggle */}
          <div className="flex border-b border-gray-200 mb-6">
            <button
              type="button"
              onClick={() => { setInputMode("text"); resetCsvState(); }}
              className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
                inputMode === "text"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              Paste Text
            </button>
            <button
              type="button"
              onClick={() => setInputMode("csv")}
              className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px ${
                inputMode === "csv"
                  ? "border-blue-600 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              Upload CSV/Excel
            </button>
          </div>

          {/* Import Complete Summary */}
          {importComplete && importProgress && (
            <div className="mb-6 p-4 bg-gray-50 rounded-lg">
              <h3 className="font-medium text-lg mb-2">Import Complete</h3>
              <p className="text-green-700">
                Successfully imported {importProgress.successes} of {importProgress.total} patients
              </p>
              {importProgress.failures.length > 0 && (
                <div className="mt-2">
                  <p className="text-red-700 font-medium">Failed ({importProgress.failures.length}):</p>
                  <ul className="text-red-600 text-sm mt-1 max-h-32 overflow-y-auto">
                    {importProgress.failures.map((f, i) => (
                      <li key={i}>{f}</li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-4 flex space-x-3">
                <button
                  onClick={onClose}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700"
                >
                  Done
                </button>
                <button
                  onClick={resetCsvState}
                  className="px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Import More
                </button>
              </div>
            </div>
          )}

          {/* Import Progress */}
          {isAnalyzing && importProgress && !importComplete && (
            <div className="mb-6 p-4 bg-blue-50 rounded-lg">
              <h3 className="font-medium mb-2">Importing Patients...</h3>
              <div className="w-full bg-gray-200 rounded-full h-3 mb-2">
                <div
                  className="bg-blue-600 h-3 rounded-full transition-all duration-300"
                  style={{ width: `${(importProgress.current / importProgress.total) * 100}%` }}
                />
              </div>
              <p className="text-sm text-gray-600">
                {importProgress.current} / {importProgress.total} - Analyzing: {importProgress.currentPatient}
              </p>
              {importProgress.failures.length > 0 && (
                <p className="text-sm text-red-600 mt-1">
                  {importProgress.failures.length} failed
                </p>
              )}
              <button
                onClick={handleCancelImport}
                className="mt-3 px-3 py-1 text-sm text-gray-700 border border-gray-300 rounded hover:bg-gray-100"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Text Input Mode */}
          {inputMode === "text" && !importComplete && (
            <form onSubmit={handleSingleSubmit} className="space-y-4">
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
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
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
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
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
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="CCU">CCU</option>
                    <option value="Cath">Cath</option>
                    <option value="EP">EP</option>
                    <option value="Team C/ADS">Team C/ADS</option>
                    <option value="CARDIOLOGY M">CARDIOLOGY M</option>
                    <option value="CTH">CTH</option>
                    <option value="MED">MED</option>
                    <option value="VAS">VAS</option>
                    <option value="Gen Med">Gen Med</option>
                    <option value="GEN MED TEAC">GEN MED TEAC</option>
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
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 font-mono text-sm"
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
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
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
          )}

          {/* CSV Upload Mode */}
          {inputMode === "csv" && !importComplete && !isAnalyzing && (
            <div className="space-y-4">
              {/* File Upload Area */}
              {!parseResult && (
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors ${
                    isDragging
                      ? "border-blue-500 bg-blue-50"
                      : "border-gray-300 hover:border-gray-400"
                  }`}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".csv,.xlsx,.xls"
                    onChange={handleFileInputChange}
                    className="hidden"
                  />
                  <svg
                    className="mx-auto h-12 w-12 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={1.5}
                      d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12"
                    />
                  </svg>
                  <p className="mt-2 text-sm text-gray-600">
                    <span className="font-medium text-blue-600">Click to upload</span> or drag and drop
                  </p>
                  <p className="mt-1 text-xs text-gray-500">CSV or Excel files (.csv, .xlsx, .xls)</p>
                </div>
              )}

              {/* Parse Result Preview */}
              {parseResult && (
                <div className="space-y-4">
                  {/* Column Mapping */}
                  <div className="p-3 bg-gray-50 rounded-lg">
                    {renderColumnMapping(parseResult.columnMapping)}
                  </div>

                  {/* Preview Table */}
                  <div>
                    <div className="flex justify-between items-center mb-2">
                      <h3 className="font-medium">
                        Preview: {parseResult.patients.length} patients found
                      </h3>
                      <button
                        onClick={resetCsvState}
                        className="text-sm text-gray-600 hover:text-gray-800"
                      >
                        Choose different file
                      </button>
                    </div>
                    <div className="border rounded-lg overflow-hidden">
                      <div className="max-h-60 overflow-y-auto">
                        <table className="w-full text-sm">
                          <thead className="bg-gray-50 sticky top-0">
                            <tr>
                              <th className="px-3 py-2 text-left font-medium text-gray-700">Patient</th>
                              <th className="px-3 py-2 text-left font-medium text-gray-700">MRN</th>
                              <th className="px-3 py-2 text-left font-medium text-gray-700">Service</th>
                              <th className="px-3 py-2 text-left font-medium text-gray-700">Notes</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200">
                            {parseResult.patients.slice(0, 50).map((patient, idx) => (
                              <tr key={idx} className="hover:bg-gray-50">
                                <td className="px-3 py-2 truncate max-w-[150px]">{patient.patientName}</td>
                                <td className="px-3 py-2">{patient.mrn || "-"}</td>
                                <td className="px-3 py-2">{patient.service}</td>
                                <td className="px-3 py-2 truncate max-w-[200px]">
                                  {patient.clinicalNotes ? (
                                    <span className="text-gray-600">{patient.clinicalNotes.substring(0, 50)}...</span>
                                  ) : (
                                    <span className="text-gray-400 italic">No notes</span>
                                  )}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      {parseResult.patients.length > 50 && (
                        <div className="px-3 py-2 bg-gray-50 text-sm text-gray-500 text-center">
                          Showing first 50 of {parseResult.patients.length} patients
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Parse Errors */}
                  {parseResult.errors.length > 0 && (
                    <div className="p-3 bg-amber-50 border border-amber-200 rounded-md">
                      <p className="text-amber-800 font-medium text-sm">Parse Warnings:</p>
                      <ul className="text-amber-700 text-sm mt-1">
                        {parseResult.errors.slice(0, 5).map((err, i) => (
                          <li key={i}>{err}</li>
                        ))}
                        {parseResult.errors.length > 5 && (
                          <li>...and {parseResult.errors.length - 5} more</li>
                        )}
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Error Message */}
              {error && !parseResult && (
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
                  type="button"
                  onClick={handleBatchImport}
                  disabled={!parseResult || parseResult.patients.length === 0}
                  className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Import {parseResult?.patients.length || 0} Patients
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
