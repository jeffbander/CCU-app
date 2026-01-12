"use client";

import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";

export function CensusTable() {
  const patients = useQuery(api.patients.getAllPatients);

  if (patients === undefined) {
    return (
      <div className="bg-white rounded-lg shadow p-8 text-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mx-auto"></div>
        <p className="mt-4 text-gray-500">Loading census data...</p>
      </div>
    );
  }

  if (patients.length === 0) {
    return (
      <div className="bg-white rounded-lg shadow p-8 text-center">
        <svg
          className="mx-auto h-12 w-12 text-gray-400"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth={1}
            d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
          />
        </svg>
        <h3 className="mt-4 text-lg font-medium text-gray-900">No patients</h3>
        <p className="mt-2 text-gray-500">
          Get started by adding a patient analysis.
        </p>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      <div className="overflow-x-scroll">
        <table className="divide-y divide-gray-200" style={{ minWidth: '2400px' }}>
          <thead className="bg-gray-50">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-24">
                Service
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-40">
                Patient
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-24">
                MRN
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-56">
                Primary Diagnosis
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-64">
                Clinical Status
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-72">
                Disposition Considerations
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-48">
                Strike Action
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-20">
                Acuity
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-64">
                Barriers to Downgrade
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-56">
                Pending Procedures
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-32">
                Projected Days
              </th>
              <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider w-72">
                Trajectory
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {patients.map((patient) => (
              <tr key={patient._id} className="hover:bg-gray-50">
                <td className="px-4 py-3 text-sm font-medium text-gray-900">
                  {patient.service}
                </td>
                <td className="px-4 py-3 text-sm text-gray-900">
                  {patient.patientName}
                </td>
                <td className="px-4 py-3 text-sm text-gray-500">
                  {patient.mrn || "-"}
                </td>
                <td className="px-4 py-3 text-sm text-gray-900">
                  {patient.analysis?.primaryDiagnosis || "-"}
                </td>
                <td className="px-4 py-3 text-sm text-gray-900">
                  {patient.analysis?.clinicalStatus || "-"}
                </td>
                <td className="px-4 py-3 text-sm text-gray-900">
                  {patient.analysis?.dispositionConsiderations || "-"}
                </td>
                <td className="px-4 py-3 text-sm text-gray-900">
                  {patient.analysis?.strikeAction || "-"}
                </td>
                <td className="px-4 py-3 text-sm text-gray-900 text-center">
                  {patient.analysis?.acuityScore || "-"}
                </td>
                <td className="px-4 py-3 text-sm text-gray-900">
                  {patient.analysis?.barriersToDowngrade?.join(", ") || "-"}
                </td>
                <td className="px-4 py-3 text-sm text-gray-900">
                  {patient.analysis?.pendingProcedures?.join(", ") || "-"}
                </td>
                <td className="px-4 py-3 text-sm text-center">
                  {patient.analysis?.estimatedIcuLos ? (() => {
                    const days = Math.round((patient.analysis.estimatedIcuLos.minDays + patient.analysis.estimatedIcuLos.maxDays) / 2);
                    let colorClass = "";
                    if (days <= 2) {
                      colorClass = "bg-green-100 text-green-800";
                    } else if (days <= 9) {
                      colorClass = "bg-yellow-100 text-yellow-800";
                    } else {
                      colorClass = "bg-red-100 text-red-800";
                    }
                    return (
                      <span className={`px-2 py-1 rounded-full font-medium ${colorClass}`}>
                        {days}
                      </span>
                    );
                  })() : "-"}
                </td>
                <td className="px-4 py-3 text-sm text-gray-900">
                  {patient.analysis?.trajectoryAssessment || "-"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
