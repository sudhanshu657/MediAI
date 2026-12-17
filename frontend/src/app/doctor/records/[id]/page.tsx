"use client";

import React, { use, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  FileText,
  Loader2,
  Plus,
  Send,
  Trash2,
  User,
} from "lucide-react";
import { DoctorPortalShell } from "@/components/DoctorPortalShell";
import { useAuth } from "@/context/AuthContext";
import {
  type DoctorRecordContext,
  fetchDoctorRecordContext,
  saveDoctorRecord,
} from "@/services/doctorApi";

interface MedicationRow {
  drug: string;
  dosage: string;
  frequency: string;
  duration: string;
}

const EMPTY_MED: MedicationRow = {
  drug: "",
  dosage: "",
  frequency: "",
  duration: "",
};

function formatUtcDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function DoctorRecordEditorInner({ appointmentId }: { appointmentId: number }) {
  const { user } = useAuth();
  const [context, setContext] = useState<DoctorRecordContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const [diagnosis, setDiagnosis] = useState("");
  const [medications, setMedications] = useState<MedicationRow[]>([
    { ...EMPTY_MED },
  ]);
  const [notes, setNotes] = useState("");
  const [reportUrl, setReportUrl] = useState("/analyzer");

  const loadContext = useCallback(async () => {
    if (!user || user.role !== "DOCTOR") return;
    setLoading(true);
    setError(null);
    try {
      const data = await fetchDoctorRecordContext(appointmentId);
      setContext(data);
      if (data.existing_record) {
        setDiagnosis(data.existing_record.diagnosis ?? "");
        setNotes(data.existing_record.prescription_notes ?? "");
        setReportUrl(data.existing_record.report_pdf_url ?? "/analyzer");
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load patient record."
      );
    } finally {
      setLoading(false);
    }
  }, [appointmentId, user]);

  useEffect(() => {
    void loadContext();
  }, [loadContext]);

  const updateMed = (idx: number, field: keyof MedicationRow, val: string) => {
    setSavedBanner(null);
    setMedications((prev) =>
      prev.map((m, i) => (i === idx ? { ...m, [field]: val } : m))
    );
  };

  const addMedRow = () => {
    setMedications((prev) => [...prev, { ...EMPTY_MED }]);
  };

  const removeMedRow = (idx: number) => {
    setMedications((prev) =>
      prev.length <= 1 ? [{ ...EMPTY_MED }] : prev.filter((_, i) => i !== idx)
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedBanner(null);

    const medLines = medications
      .filter((m) => m.drug.trim())
      .map(
        (m) =>
          `• ${m.drug.trim()}${m.dosage ? ` — ${m.dosage.trim()}` : ""}${
            m.frequency ? ` (${m.frequency.trim()})` : ""
          }${m.duration ? ` for ${m.duration.trim()}` : ""}`
      );

    const combinedNotes = [
      medLines.length > 0 ? `Medications:\n${medLines.join("\n")}` : "",
      notes.trim(),
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      await saveDoctorRecord(appointmentId, {
        diagnosis: diagnosis.trim(),
        prescription_notes: combinedNotes || "Follow-up advised.",
        report_pdf_url: reportUrl.trim() || null,
      });
      setSavedBanner(
        "Diagnosis & prescription saved to Neon DB and sent to the patient's dashboard!"
      );
      await loadContext();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save prescription."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
        Loading patient record...
      </div>
    );
  }

  if (!context) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
        <p className="text-sm font-semibold text-rose-700">
          {error || "Appointment not found."}
        </p>
        <Link
          href="/doctor/records"
          className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0D9488] hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Patient Records
        </Link>
      </div>
    );
  }

  const apt = context.appointment;
  const initials = apt.patient_name
    .split(" ")
    .map((p) => p[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            <Link href="/doctor/records" className="hover:text-[#0D9488]">
              Patient Records
            </Link>{" "}
            /{" "}
            <span className="font-semibold text-[#0F172A]">
              {apt.appointment_code}
            </span>
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A]">
            {apt.patient_name} — ID: #{apt.appointment_code}
          </h1>
        </div>

        <Link
          href="/doctor"
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Queue
        </Link>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {savedBanner}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left Column: Patient Info, Brief, Previous Visits */}
        <div className="space-y-5 lg:col-span-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="flex items-center gap-3.5">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-teal-50 text-sm font-bold text-[#0D9488]">
                {initials}
              </div>
              <div className="min-w-0">
                <h2 className="truncate text-base font-bold text-[#0F172A]">
                  {apt.patient_name}
                </h2>
                <p className="truncate text-xs text-slate-500">
                  {apt.patient_email}
                </p>
              </div>
            </div>

            <div className="mt-4 space-y-2 border-t border-slate-100 pt-4 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-500">Gender</span>
                <span className="font-semibold text-[#0F172A]">
                  {context.patient_gender || "Not specified"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Date of Birth</span>
                <span className="font-semibold text-[#0F172A]">
                  {context.patient_dob || "Not specified"}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Phone</span>
                <span className="font-semibold text-[#0F172A]">
                  {apt.patient_phone || "Not specified"}
                </span>
              </div>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <User className="h-4 w-4 text-[#0D9488]" />
              Symptom Brief &amp; Notes
            </h3>
            <p className="mt-2.5 text-xs leading-relaxed text-slate-600">
              {apt.patient_brief || "No symptom brief provided by the patient."}
            </p>
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <ClipboardList className="h-4 w-4 text-[#0D9488]" />
              Previous Visits
            </h3>
            {context.previous_visits.length === 0 ? (
              <p className="mt-2.5 text-xs text-slate-500">
                First visit with you.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {context.previous_visits.map((prev) => (
                  <Link
                    key={prev.id}
                    href={`/doctor/records/${prev.id}`}
                    className="block rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs transition hover:border-teal-200"
                  >
                    <div className="flex justify-between font-semibold text-[#0F172A]">
                      <span>{formatUtcDate(prev.starts_at)}</span>
                      <span className="text-[#0D9488]">{prev.status}</span>
                    </div>
                    <p className="mt-0.5 truncate text-[11px] text-slate-500">
                      {prev.appointment_code}
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* Right Column: Diagnosis & Prescription Editor */}
        <form
          onSubmit={handleSubmit}
          className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6 lg:col-span-8"
        >
          <div className="border-b border-slate-100 pb-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
              <FileText className="h-4.5 w-4.5 text-[#0D9488]" />
              Diagnosis &amp; Prescription Editor
            </h2>
          </div>

          <div>
            <label
              htmlFor="rec-diagnosis"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Diagnosis
            </label>
            <input
              id="rec-diagnosis"
              type="text"
              required
              minLength={2}
              value={diagnosis}
              onChange={(e) => {
                setDiagnosis(e.target.value);
                setSavedBanner(null);
              }}
              placeholder="e.g. Mild hypertension — lifestyle & monitoring advised"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
            />
          </div>

          {/* Prescribed Medications Table */}
          <div>
            <div className="mb-2 flex items-center justify-between">
              <label className="text-xs font-semibold text-slate-700">
                Prescribed Medications
              </label>
              <button
                type="button"
                onClick={addMedRow}
                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-[#0D9488] hover:bg-teal-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Drug
              </button>
            </div>

            <div className="space-y-2">
              {medications.map((med, idx) => (
                <div
                  key={idx}
                  className="grid gap-2 rounded-xl border border-slate-200 bg-slate-50/50 p-2.5 sm:grid-cols-12"
                >
                  <input
                    type="text"
                    placeholder="Drug Name"
                    value={med.drug}
                    onChange={(e) => updateMed(idx, "drug", e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#0F172A] outline-none focus:border-[#0D9488] sm:col-span-4"
                  />
                  <input
                    type="text"
                    placeholder="Dosage (e.g. 50mg)"
                    value={med.dosage}
                    onChange={(e) => updateMed(idx, "dosage", e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#0F172A] outline-none focus:border-[#0D9488] sm:col-span-3"
                  />
                  <input
                    type="text"
                    placeholder="Frequency"
                    value={med.frequency}
                    onChange={(e) =>
                      updateMed(idx, "frequency", e.target.value)
                    }
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#0F172A] outline-none focus:border-[#0D9488] sm:col-span-2"
                  />
                  <input
                    type="text"
                    placeholder="Duration"
                    value={med.duration}
                    onChange={(e) => updateMed(idx, "duration", e.target.value)}
                    className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-[#0F172A] outline-none focus:border-[#0D9488] sm:col-span-2"
                  />
                  <button
                    type="button"
                    onClick={() => removeMedRow(idx)}
                    className="flex items-center justify-center rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 sm:col-span-1"
                    aria-label="Remove drug"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="rec-notes"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Clinical Notes &amp; Instructions
            </label>
            <textarea
              id="rec-notes"
              rows={4}
              value={notes}
              onChange={(e) => {
                setNotes(e.target.value);
                setSavedBanner(null);
              }}
              placeholder="Diet, lifestyle advice, follow-up instructions..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
            />
          </div>

          <div>
            <label
              htmlFor="rec-pdf"
              className="mb-1.5 block text-xs font-semibold text-slate-700"
            >
              Attached Report / PDF URL{" "}
              <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="rec-pdf"
              type="text"
              value={reportUrl}
              onChange={(e) => setReportUrl(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3.5 py-2 text-xs text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>

          <div className="flex justify-end border-t border-slate-100 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E] disabled:opacity-50"
            >
              {saving ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              {saving ? "Saving..." : "Save & Send Prescription"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default function DoctorRecordDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const appointmentId = Number(id);

  return (
    <DoctorPortalShell>
      {Number.isInteger(appointmentId) && appointmentId > 0 ? (
        <DoctorRecordEditorInner appointmentId={appointmentId} />
      ) : (
        <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center text-sm text-rose-700">
          Invalid appointment ID.
        </div>
      )}
    </DoctorPortalShell>
  );
}
