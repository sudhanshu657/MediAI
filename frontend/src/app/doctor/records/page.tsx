"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { FileText, Loader2, Search } from "lucide-react";
import { DoctorPortalShell } from "@/components/DoctorPortalShell";
import { useAuth } from "@/context/AuthContext";
import {
  type DoctorAppointmentItem,
  fetchDoctorAppointments,
} from "@/services/doctorApi";

function formatUtcDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function DoctorRecordsIndexInner() {
  const { user } = useAuth();
  const [appointments, setAppointments] = useState<DoctorAppointmentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!user || user.role !== "DOCTOR") return;
    setLoading(true);
    fetchDoctorAppointments()
      .then((res) => setAppointments(res.appointments))
      .catch((err) =>
        setError(err instanceof Error ? err.message : "Failed to load records.")
      )
      .finally(() => setLoading(false));
  }, [user]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return appointments;
    return appointments.filter(
      (a) =>
        a.patient_name.toLowerCase().includes(q) ||
        a.appointment_code.toLowerCase().includes(q)
    );
  }, [appointments, query]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Doctor Portal /{" "}
            <span className="font-semibold text-[#0F172A]">
              Patient Records
            </span>
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A]">
            Patient Records &amp; Prescriptions
          </h1>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search patient or code..."
            className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-[#0F172A] outline-none focus:border-[#0D9488]"
          />
        </div>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
          <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
          Loading patient records...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-6 py-12 text-center text-sm text-slate-500">
          No matching patient appointments found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Patient</th>
                <th className="px-4 py-3">Visit Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Record Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((apt) => (
                <tr key={apt.id} className="transition hover:bg-slate-50/60">
                  <td className="px-5 py-3.5">
                    <p className="font-bold text-[#0F172A]">
                      {apt.patient_name}
                    </p>
                    <p className="text-[11px] text-slate-400">
                      {apt.appointment_code}
                    </p>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                    {formatUtcDate(apt.starts_at)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                      {apt.status}
                    </span>
                  </td>
                  <td className="whitespace-nowrap px-4 py-3.5">
                    {apt.has_record ? (
                      <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0D9488]">
                        Saved
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-700">
                        Pending Notes
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3.5 text-right">
                    <Link
                      href={`/doctor/records/${apt.id}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0F766E]"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      {apt.has_record ? "View / Edit" : "Write Prescription"}
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

export default function DoctorRecordsPage() {
  return (
    <DoctorPortalShell>
      <DoctorRecordsIndexInner />
    </DoctorPortalShell>
  );
}
