import React, { Suspense } from "react";
import type { Metadata } from "next";
import { DoctorDirectoryClient } from "@/components/DoctorDirectoryClient";

export const metadata: Metadata = {
  title: "Find Doctors & Specialists — Medico",
  description:
    "Search and filter verified doctors by specialty, availability, experience, rating, and consultation type.",
};

export default function DoctorsPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-7xl px-4 py-16 text-sm text-slate-500 sm:px-6 lg:px-8">
          Loading doctors directory...
        </div>
      }
    >
      <DoctorDirectoryClient />
    </Suspense>
  );
}
