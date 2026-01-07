"use client";

import { useState } from "react";
import { useUser } from "@clerk/nextjs";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../../convex/_generated/api";
import * as XLSX from "xlsx";

export function ExportButton() {
  const { user } = useUser();
  const [isExporting, setIsExporting] = useState(false);
  const patients = useQuery(api.patients.getPatientsForExport);
  const logExport = useMutation(api.patients.logExport);

  const handleExport = async (format: "xlsx" | "csv") => {
    if (!patients || !user) return;

    setIsExporting(true);

    try {
      // Log the export for HIPAA compliance
      await logExport({
        userId: user.id,
        userEmail: user.emailAddresses[0]?.emailAddress,
        patientCount: patients.length,
        format,
      });

      // Prepare data for export
      const exportData = patients.map((patient) => ({
        Service: patient.service,
        Patient: patient.patientName,
        MRN: patient.mrn || "",
        "Primary Diagnosis": patient.analysis?.primaryDiagnosis || "",
        "Clinical Status": patient.analysis?.clinicalStatus || "",
        "Disposition Considerations": patient.analysis?.dispositionConsiderations || "",
        "Strike Action": patient.analysis?.strikeAction || "",
        "Acuity Score": patient.analysis?.acuityScore || "",
        "Est. ICU LOS": patient.analysis
          ? `${patient.analysis.estimatedIcuLos.minDays}-${patient.analysis.estimatedIcuLos.maxDays} days`
          : "",
        "MCS Devices": patient.analysis?.icuRequirements.mcsDevices.join(", ") || "",
        "Vasoactive Drips": patient.analysis?.icuRequirements.vasoactiveDrips.join(", ") || "",
        "Respiratory Support": patient.analysis?.icuRequirements.respiratorySupport || "",
        "Pending Procedures": patient.analysis?.pendingProcedures.join("; ") || "",
        "Barriers to Downgrade": patient.analysis?.barriersToDowngrade.join("; ") || "",
      }));

      // Create workbook
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(exportData);

      // Set column widths
      ws["!cols"] = [
        { wch: 12 }, // Service
        { wch: 20 }, // Patient
        { wch: 10 }, // MRN
        { wch: 30 }, // Primary Diagnosis
        { wch: 35 }, // Clinical Status
        { wch: 40 }, // Disposition
        { wch: 25 }, // Strike Action
        { wch: 8 },  // Acuity
        { wch: 12 }, // Est LOS
        { wch: 20 }, // MCS
        { wch: 25 }, // Drips
        { wch: 20 }, // Respiratory
        { wch: 30 }, // Pending
        { wch: 30 }, // Barriers
      ];

      XLSX.utils.book_append_sheet(wb, ws, "CCU Census");

      // Generate file
      const timestamp = new Date().toISOString().split("T")[0];
      const filename = `ccu-census-${timestamp}`;

      if (format === "xlsx") {
        XLSX.writeFile(wb, `${filename}.xlsx`);
      } else {
        XLSX.writeFile(wb, `${filename}.csv`, { bookType: "csv" });
      }
    } catch (error) {
      console.error("Export failed:", error);
    } finally {
      setIsExporting(false);
    }
  };

  const hasPatients = patients && patients.length > 0;

  return (
    <div className="relative inline-block">
      <div className="flex space-x-2">
        <button
          onClick={() => handleExport("xlsx")}
          disabled={isExporting || !hasPatients}
          className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span>{isExporting ? "Exporting..." : "Excel"}</span>
        </button>
        <button
          onClick={() => handleExport("csv")}
          disabled={isExporting || !hasPatients}
          className="px-4 py-2 border border-gray-300 rounded-md text-sm font-medium text-gray-700 bg-white hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center space-x-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
          </svg>
          <span>{isExporting ? "Exporting..." : "CSV"}</span>
        </button>
      </div>
    </div>
  );
}
