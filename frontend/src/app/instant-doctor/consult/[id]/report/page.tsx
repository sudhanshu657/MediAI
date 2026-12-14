"use client";

import React, { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Download, Loader2 } from "lucide-react";
import {
  ConsultationReportData,
  fetchConsultReport,
  getConsultReportPdfUrl,
} from "@/services/consultApi";

export default function ConsultReportPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: consultId } = use(params);
  const [report, setReport] = useState<ConsultationReportData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchConsultReport(consultId)
      .then((res) => setReport(res.report))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Report not found.")
      )
      .finally(() => setLoading(false));
  }, [consultId]);

  const urgencyStyles = {
    low: "bg-emerald-50 text-emerald-700 border-emerald-200",
    medium: "bg-amber-50 text-amber-800 border-amber-200",
    high: "bg-rose-50 text-rose-700 border-rose-300",
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-4">
          <Link
            href={`/instant-doctor/consult/${consultId}`}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 hover:underline"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Transcript
          </Link>
          <Link
            href="/instant-doctor/history"
            className="text-xs font-semibold text-slate-600 hover:underline"
          >
            Past Consultations
          </Link>
        </div>

        {report && (
          <a
            href={getConsultReportPdfUrl(consultId)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
          >
            <Download className="h-4 w-4" />
            Download PDF
          </a>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" />
          Loading consultation report...
        </div>
      ) : error || !report ? (
        <div className="rounded-2xl border border-rose-300 bg-rose-50 p-6 text-sm text-rose-800">
          {error || "Report is not available yet."}
        </div>
      ) : (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div>
              <h1 className="text-2xl font-extrabold text-slate-900">
                Consultation Summary Report
              </h1>
              <p className="mt-1 text-xs text-slate-500">
                Consultation ID: {consultId}
              </p>
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-bold uppercase ${
                urgencyStyles[report.urgency] || urgencyStyles.low
              }`}
            >
              Urgency: {report.urgency}
            </span>
          </div>

          <section>
            <h2 className="text-sm font-bold text-slate-900">Chief Complaint</h2>
            <p className="mt-1 text-sm text-slate-700">
              {report.chiefComplaint || "—"}
            </p>
          </section>

          <div className="grid gap-4 sm:grid-cols-2">
            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h2 className="text-sm font-bold text-slate-900">Symptoms</h2>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-slate-700">
                {report.symptoms.length > 0 ? (
                  report.symptoms.map((s, i) => <li key={i}>{s}</li>)
                ) : (
                  <li>None recorded</li>
                )}
              </ul>
              <p className="mt-3 text-xs text-slate-600">
                <strong>Duration:</strong> {report.duration || "—"}
              </p>
            </section>

            <section className="rounded-xl border border-slate-200 bg-slate-50/70 p-4">
              <h2 className="text-sm font-bold text-slate-900">
                Relevant History
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-slate-700">
                {report.relevantHistory || "—"}
              </p>
            </section>
          </div>

          <section>
            <h2 className="text-sm font-bold text-slate-900">
              Possible Causes (Educational)
            </h2>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {report.possibleCauses.map((c, i) => (
                <li key={i}>{c}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-sm font-bold text-slate-900">Advice Given</h2>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {report.adviceGiven.map((a, i) => (
                <li key={i}>{a}</li>
              ))}
            </ul>
          </section>

          <section className="rounded-xl border border-rose-200 bg-rose-50/60 p-4">
            <h2 className="text-sm font-bold text-rose-900">
              Red Flags to Watch
            </h2>
            <ul className="mt-1.5 list-disc space-y-1 pl-5 text-xs text-rose-800">
              {report.redFlagsToWatch.map((r, i) => (
                <li key={i}>{r}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="text-sm font-bold text-slate-900">
              Recommended Follow-Up
            </h2>
            <p className="mt-1 text-sm text-slate-700">
              {report.recommendedFollowUp}
            </p>
          </section>

          <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
            <strong>Disclaimer:</strong> {report.disclaimer}
          </div>
        </div>
      )}
    </main>
  );
}
