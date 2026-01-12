"use client";

import { useUser, SignInButton, SignOutButton } from "@clerk/nextjs";
import { useState } from "react";
import { PatientForm } from "@/components/patient/PatientForm";
import { CensusTable } from "@/components/census/CensusTable";
import { StatsCards } from "@/components/census/StatsCards";
import { ExportButton } from "@/components/export/ExportButton";

export default function Home() {
  const { isLoaded, isSignedIn, user } = useUser();
  const [showAddPatient, setShowAddPatient] = useState(false);

  if (!isLoaded) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!isSignedIn) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-blue-50 to-white">
        <div className="text-center space-y-6">
          <h1 className="text-4xl font-bold text-gray-900">CCU Census Analysis</h1>
          <p className="text-lg text-gray-600 max-w-md">
            AI-powered patient census management for Cardiac Care Units
          </p>
          <SignInButton mode="modal">
            <button className="px-6 py-3 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors">
              Sign In to Continue
            </button>
          </SignInButton>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center h-16">
            <div className="flex items-center space-x-4">
              <h1 className="text-xl font-semibold text-gray-900">CCU Census</h1>
              <span className="text-sm text-gray-500">
                {new Date().toLocaleDateString("en-US", {
                  weekday: "long",
                  year: "numeric",
                  month: "long",
                  day: "numeric",
                })}
              </span>
            </div>
            <div className="flex items-center space-x-4">
              <span className="text-sm text-gray-600">
                {user?.emailAddresses[0]?.emailAddress}
              </span>
              <SignOutButton>
                <button className="text-sm text-gray-500 hover:text-gray-700">
                  Sign Out
                </button>
              </SignOutButton>
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <StatsCards />

        {/* Action Bar */}
        <div className="flex justify-between items-center mb-6">
          <div className="flex items-center space-x-4">
            <button
              onClick={() => setShowAddPatient(true)}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg font-medium hover:bg-blue-700 transition-colors flex items-center space-x-2"
            >
              <svg
                className="w-5 h-5"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 4v16m8-8H4"
                />
              </svg>
              <span>Add Patient Analysis</span>
            </button>
          </div>
          <ExportButton />
        </div>

        {/* Census Table - Full width with scroll */}
        <div className="w-full">
          <CensusTable />
        </div>

        {/* Add Patient Modal */}
        {showAddPatient && (
          <PatientForm onClose={() => setShowAddPatient(false)} />
        )}
      </main>
    </div>
  );
}
