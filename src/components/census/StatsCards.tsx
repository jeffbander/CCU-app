"use client";

import { useQuery } from "convex/react";
import { api } from "../../../convex/_generated/api";

export function StatsCards() {
  const patients = useQuery(api.patients.getAllPatients);

  if (patients === undefined) {
    return (
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-gray-800 rounded-lg p-4 animate-pulse">
            <div className="h-16"></div>
          </div>
        ))}
      </div>
    );
  }

  const totalPatients = patients.length;

  // Predicted discharges (projected days <= 2)
  const predictedDischarges = patients.filter((p) => {
    if (!p.analysis?.estimatedIcuLos) return false;
    const days = Math.round(
      (p.analysis.estimatedIcuLos.minDays + p.analysis.estimatedIcuLos.maxDays) / 2
    );
    return days <= 2;
  }).length;

  // Critical patients (acuity 4-5)
  const criticalPatients = patients.filter(
    (p) => p.analysis?.acuityScore && p.analysis.acuityScore >= 4
  ).length;

  // Average projected days
  const patientsWithLos = patients.filter((p) => p.analysis?.estimatedIcuLos);
  const avgProjectedDays =
    patientsWithLos.length > 0
      ? Math.round(
          patientsWithLos.reduce((sum, p) => {
            const days = Math.round(
              (p.analysis!.estimatedIcuLos.minDays + p.analysis!.estimatedIcuLos.maxDays) / 2
            );
            return sum + days;
          }, 0) / patientsWithLos.length
        )
      : 0;

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      {/* Total Patients */}
      <div className="bg-gray-800 rounded-lg p-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-blue-600/20 rounded-lg">
            <svg className="w-6 h-6 text-blue-400" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 4a4 4 0 014 4 4 4 0 01-4 4 4 4 0 01-4-4 4 4 0 014-4m0 10c4.42 0 8 1.79 8 4v2H4v-2c0-2.21 3.58-4 8-4z" />
            </svg>
          </div>
          <div>
            <p className="text-gray-400 text-sm">Total Patients</p>
            <p className="text-white text-2xl font-bold">{totalPatients}</p>
          </div>
        </div>
      </div>

      {/* Predicted Discharges */}
      <div className="bg-gray-800 rounded-lg p-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-green-600/20 rounded-lg">
            <svg className="w-6 h-6 text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
          </div>
          <div>
            <p className="text-gray-400 text-sm">Predicted Discharges</p>
            <p className="text-green-400 text-2xl font-bold">{predictedDischarges}</p>
            <p className="text-gray-500 text-xs">within 2 days</p>
          </div>
        </div>
      </div>

      {/* Critical Patients */}
      <div className="bg-gray-800 rounded-lg p-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-red-600/20 rounded-lg">
            <svg className="w-6 h-6 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
            </svg>
          </div>
          <div>
            <p className="text-gray-400 text-sm">Critical Patients</p>
            <p className="text-red-400 text-2xl font-bold">{criticalPatients}</p>
            <p className="text-gray-500 text-xs">acuity 4-5</p>
          </div>
        </div>
      </div>

      {/* Average LOS */}
      <div className="bg-gray-800 rounded-lg p-4">
        <div className="flex items-center space-x-3">
          <div className="p-2 bg-yellow-600/20 rounded-lg">
            <svg className="w-6 h-6 text-yellow-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </div>
          <div>
            <p className="text-gray-400 text-sm">Avg Projected Stay</p>
            <p className="text-yellow-400 text-2xl font-bold">{avgProjectedDays}</p>
            <p className="text-gray-500 text-xs">days</p>
          </div>
        </div>
      </div>
    </div>
  );
}
