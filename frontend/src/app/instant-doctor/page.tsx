"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  History,
  Loader2,
  Mic,
  ShieldCheck,
} from "lucide-react";
import { DoctorAvatar } from "@/components/DoctorAvatar";
import {
  Doctor,
  fetchDoctors,
  getOrCreatePatientId,
  hasGivenConsent,
  saveConsent,
  startConsultation,
} from "@/services/consultApi";

export default function InstantDoctorPage() {
  const router = useRouter();
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [loading, setLoading] = useState(true);
  const [startingId, setStartingId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pendingDoctor, setPendingDoctor] = useState<Doctor | null>(null);

  useEffect(() => {
    fetchDoctors()
      .then(setDoctors)
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load doctors.")
      )
      .finally(() => setLoading(false));
  }, []);

  async function beginConsultation(doctor: Doctor) {
    setError(null);
    setStartingId(doctor.id);
    try {
      const patientId = getOrCreatePatientId();
      const { id } = await startConsultation(doctor.id, patientId);
      router.push(`/instant-doctor/consult/${id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not start consultation."
      );
      setStartingId(null);
    }
  }

  function handleTalkNow(doctor: Doctor) {
    if (!hasGivenConsent()) {
      setPendingDoctor(doctor);
      return;
    }
    void beginConsultation(doctor);
  }

  function handleAcceptConsent() {
    saveConsent();
    const doc = pendingDoctor;
    setPendingDoctor(null);
    if (doc) void beginConsultation(doc);
  }

  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <div className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
            <Mic className="h-3.5 w-3.5" />
            Instant Voice &amp; Text Health Help
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Talk to a Virtual Doctor
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
            Speak in English, Hindi, or Hinglish. Your virtual doctor listens,
            asks follow-up questions, replies by voice, and creates a
            downloadable summary report.
          </p>
        </div>

        <Link
          href="/instant-doctor/history"
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 shadow-xs transition hover:bg-slate-50"
        >
          <History className="h-4 w-4 text-blue-600" />
          Past Consultations
        </Link>
      </div>

      {error && (
        <div className="mb-6 flex items-center gap-2.5 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm font-medium text-rose-900">
          <AlertCircle className="h-5 w-5 shrink-0 text-rose-600" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20 text-sm font-medium text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-blue-600" />
          Loading virtual doctors...
        </div>
      ) : (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {doctors.map((doc) => (
            <div
              key={doc.id}
              className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm transition hover:border-blue-300 hover:shadow-md"
            >
              <DoctorAvatar
                src={doc.image_url}
                name={doc.name}
                sizeClass="h-24 w-24"
              />
              <h2 className="mt-4 text-lg font-bold text-slate-900">
                {doc.name}
              </h2>
              <span className="mt-1 rounded-full bg-blue-50 px-3 py-0.5 text-xs font-semibold text-blue-700">
                {doc.specialty}
              </span>

              <button
                type="button"
                onClick={() => handleTalkNow(doc)}
                disabled={startingId !== null}
                className="mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-3 text-sm font-semibold text-white shadow-xs transition hover:bg-blue-700 disabled:opacity-50"
              >
                {startingId === doc.id ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Starting...
                  </>
                ) : (
                  <>
                    <Mic className="h-4 w-4" />
                    Talk now
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* First-time Consent Modal */}
      {pendingDoctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center gap-2.5 text-blue-700">
              <ShieldCheck className="h-6 w-6 shrink-0" />
              <h2 className="text-lg font-bold text-slate-900">
                Before We Start
              </h2>
            </div>
            <div className="mt-3 space-y-2.5 text-sm leading-relaxed text-slate-600">
              <p>
                Your voice recordings and consultation messages will be
                encrypted and stored securely so you can view your transcript
                and report.
              </p>
              <p className="font-medium text-slate-800">
                This service provides AI-generated health guidance and is{" "}
                <strong>not a real doctor</strong> or a substitute for emergency
                medical care. In an emergency, call{" "}
                <strong>108 or 112</strong> immediately.
              </p>
            </div>
            <div className="mt-6 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-end">
              <button
                type="button"
                onClick={() => setPendingDoctor(null)}
                className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleAcceptConsent}
                className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700"
              >
                I Understand &amp; Agree
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
