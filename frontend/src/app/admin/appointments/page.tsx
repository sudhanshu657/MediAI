"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  Check,
  Loader2,
  Search,
  Video,
  X,
} from "lucide-react";
import { AdminPortalShell } from "@/components/AdminPortalShell";
import { useAuth } from "@/context/AuthContext";
import {
  type AdminGlobalAppointmentsResponse,
  fetchAdminAppointments,
  updateAdminAppointmentStatus,
} from "@/services/adminApi";
import type { AppointmentStatus } from "@/services/saasApi";

function formatUtcDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatUtcTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

function AdminAppointmentsInner() {
  const { user } = useAuth();
  const [data, setData] = useState<AdminGlobalAppointmentsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | "">("");
  const [clinicId, setClinicId] = useState<number | undefined>(undefined);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    if (!user || user.role !== "ADMIN") return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAppointments({
        q: query,
        status: statusFilter || undefined,
        clinic_id: clinicId,
      });
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load appointments."
      );
    } finally {
      setLoading(false);
    }
  }, [user, query, statusFilter, clinicId]);

  useEffect(() => {
    const t = setTimeout(() => {
      void loadData();
    }, 150);
    return () => clearTimeout(t);
  }, [loadData]);

  const handleStatusChange = async (
    appointmentId: number,
    nextStatus: AppointmentStatus
  ) => {
    setUpdatingId(appointmentId);
    try {
      await updateAdminAppointmentStatus(appointmentId, nextStatus);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const maxLoad = Math.max(
    1,
    ...(data?.clinic_loads.map((c) => c.todays_count) ?? [1])
  );

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs text-slate-500">
          Admin Portal /{" "}
          <span className="font-semibold text-[#0F172A]">
            Global Appointments
          </span>
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A]">
          Global Appointment Management
        </h1>
        <p className="mt-0.5 text-xs text-slate-500">
          {data?.appointments.length ?? 0} bookings across all clinics
        </p>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by appointment code, patient, or doctor..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm outline-none focus:border-[#0D9488] focus:bg-white"
          />
        </div>

        <select
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as AppointmentStatus | "")
          }
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] outline-none"
        >
          <option value="">All Statuses</option>
          <option value="CONFIRMED">Confirmed</option>
          <option value="PENDING">Pending</option>
          <option value="COMPLETED">Completed</option>
          <option value="CANCELLED">Cancelled</option>
        </select>

        <select
          value={clinicId ?? ""}
          onChange={(e) =>
            setClinicId(e.target.value ? Number(e.target.value) : undefined)
          }
          className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0F172A] outline-none"
        >
          <option value="">All Clinics</option>
          {data?.clinics.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      {/* Full-Width Appointments Table */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0D9488]" />
            Loading global appointments...
          </div>
        ) : !data || data.appointments.length === 0 ? (
          <div className="px-6 py-12 text-center text-xs text-slate-500">
            No appointments match your current filters.
          </div>
        ) : (
          <table className="w-full min-w-[700px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Doctor</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-3 py-3">Type</th>
                <th className="px-3 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.appointments.map((apt) => {
                const busy = updatingId === apt.id;
                return (
                  <tr key={apt.id} className="hover:bg-slate-50/60">
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-semibold text-[#0F172A]">
                      {apt.appointment_code}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-bold text-[#0F172A]">
                        {apt.patient_name}
                      </p>
                      <p className="text-[10px] text-slate-400">
                        {apt.patient_email}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0F172A]">
                        {apt.doctor_name}
                      </p>
                      <p className="text-[10px] text-[#0284C7]">
                        {apt.specialty_name} · {apt.clinic_name}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatUtcDate(apt.starts_at)} ·{" "}
                      {formatUtcTime(apt.starts_at)}
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-600">
                        {apt.consultation_type === "VIDEO" ? (
                          <Video className="h-3 w-3 text-[#0284C7]" />
                        ) : (
                          <Building2 className="h-3 w-3 text-[#0D9488]" />
                        )}
                        {apt.consultation_type === "VIDEO"
                          ? "Video"
                          : "Clinic"}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-3">
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[10px] font-bold text-slate-700">
                        {apt.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {apt.status === "PENDING" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleStatusChange(apt.id, "CONFIRMED")
                            }
                            className="inline-flex items-center gap-1 rounded-lg bg-[#0D9488] px-2 py-1 text-[10px] font-semibold text-white hover:bg-[#0F766E] disabled:opacity-50"
                          >
                            <Check className="h-3 w-3" />
                            Confirm
                          </button>
                        )}
                        {apt.status === "CONFIRMED" && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleStatusChange(apt.id, "COMPLETED")
                            }
                            className="rounded-lg border border-sky-200 bg-sky-50 px-2 py-1 text-[10px] font-semibold text-[#0284C7] hover:bg-sky-100 disabled:opacity-50"
                          >
                            Complete
                          </button>
                        )}
                        {(apt.status === "PENDING" ||
                          apt.status === "CONFIRMED") && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleStatusChange(apt.id, "CANCELLED")
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-[10px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                          >
                            <X className="h-3 w-3" />
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {/* Today's Clinic Load Report (below table) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-[#0F172A]">
              Today&apos;s Clinic Load Report
            </h2>
            <p className="mt-0.5 text-[11px] text-slate-500">
              Active visits scheduled today per clinic
            </p>
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {data?.clinic_loads.map((c) => {
            const pct = Math.round((c.todays_count / maxLoad) * 100);
            return (
              <div
                key={c.clinic_id}
                className="rounded-xl border border-slate-100 bg-slate-50/70 p-3.5"
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#0F172A]">
                    {c.clinic_name}
                  </span>
                  <span className="font-bold text-[#0D9488]">
                    {c.todays_count} visit{c.todays_count === 1 ? "" : "s"}
                  </span>
                </div>
                <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
                  <div
                    className="h-full rounded-full bg-[#0D9488]"
                    style={{
                      width: `${c.todays_count > 0 ? Math.max(12, pct) : 0}%`,
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}

export default function AdminAppointmentsPage() {
  return (
    <AdminPortalShell>
      <AdminAppointmentsInner />
    </AdminPortalShell>
  );
}
