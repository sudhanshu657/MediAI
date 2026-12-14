"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  FileText,
  Loader2,
  MessageSquare,
} from "lucide-react";
import { DoctorAvatar } from "@/components/DoctorAvatar";
import {
  ConsultationSummary,
  fetchPatientConsultations,
  getOrCreatePatientId,
} from "@/services/consultApi";

function StatusPill({ status }: { status: ConsultationSummary["status"] }) {
  const styles = {
    active: "bg-blue-50 text-blue-700 border-blue-200",
    completed: "bg-emerald-50 text-emerald-700 border-emerald-200",
    escalated: "bg-rose-50 text-rose-700 border-rose-300",
  };
  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold capitalize ${styles[status]}`}
    >
      {status}
    </span>
  );
}

export default function InstantDoctorHistoryPage() {
  const [items, setItems] = useState<ConsultationSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const patientId = getOrCreatePatientId();
    fetchPatientConsultations(patientId)
      .then(setItems)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load history.")
      )
      .finally(() => setLoading(false));
  }, []);

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/instant-doctor"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Doctors
          </Link>
          <h1 className="mt-2 text-2xl font-extrabold text-slate-900">
            Past Consultations
          </h1>
        </div>
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-rose-300 bg-rose-50 p-4 text-sm text-rose-800">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-16 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" />
          Loading consultations...
        </div>
      ) : items.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-600">
            You haven&apos;t started any consultations yet.
          </p>
          <Link
            href="/instant-doctor"
            className="mt-4 inline-block rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
          >
            Talk to a Doctor
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center"
            >
              <div className="flex items-center gap-3.5">
                <DoctorAvatar
                  src={c.doctor_image_url}
                  name={c.doctor_name}
                  sizeClass="h-12 w-12"
                />
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900">
                      {c.doctor_name}
                    </span>
                    <StatusPill status={c.status} />
                  </div>
                  <p className="text-xs text-slate-500">
                    {c.doctor_specialty} ·{" "}
                    {new Date(c.started_at).toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <Link
                  href={`/instant-doctor/consult/${c.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <MessageSquare className="h-3.5 w-3.5" />
                  Transcript
                </Link>
                <Link
                  href={`/instant-doctor/consult/${c.id}/report`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                >
                  <FileText className="h-3.5 w-3.5" />
                  Report
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </main>
  );
}
