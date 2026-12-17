"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Building2,
  CalendarCheck2,
  Check,
  Clock,
  DollarSign,
  FileText,
  Loader2,
  Video,
  X,
} from "lucide-react";
import { DoctorPortalShell } from "@/components/DoctorPortalShell";
import { useAuth } from "@/context/AuthContext";
import {
  type DoctorDashboardData,
  fetchDoctorDashboard,
  updateDoctorAppointmentStatus,
} from "@/services/doctorApi";
import type { AppointmentStatus } from "@/services/saasApi";

function formatUtcTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

function StatusBadge({ status }: { status: AppointmentStatus }) {
  const styles: Record<AppointmentStatus, string> = {
    CONFIRMED: "bg-teal-50 text-[#0D9488]",
    PENDING: "bg-amber-50 text-amber-700",
    COMPLETED: "bg-sky-50 text-[#0284C7]",
    CANCELLED: "bg-rose-50 text-rose-700",
    NO_SHOW: "bg-slate-100 text-slate-600",
  };
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${styles[status]}`}
    >
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

function DoctorDashboardInner() {
  const { user } = useAuth();
  const [data, setData] = useState<DoctorDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!user || user.role !== "DOCTOR") return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDoctorDashboard();
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load doctor dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleStatusChange = async (
    appointmentId: number,
    nextStatus: AppointmentStatus
  ) => {
    setUpdatingId(appointmentId);
    try {
      await updateDoctorAppointmentStatus(appointmentId, nextStatus);
      await loadDashboard();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update appointment."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
    []
  );

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
        Loading doctor dashboard...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
            Welcome back, {data?.doctor_name ?? user?.full_name}
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {todayFormatted} · {data?.specialty_name} · {data?.clinic_name}
          </p>
        </div>

        <Link
          href="/doctor/schedule"
          className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E]"
        >
          <CalendarCheck2 className="h-4 w-4" />
          Manage Schedule
        </Link>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">
              Today&apos;s Appointments
            </p>
            <CalendarCheck2 className="h-4 w-4 text-[#0D9488]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">
            {data?.kpis.todays_appointments ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Scheduled today</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">
              Pending Requests
            </p>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">
            {data?.kpis.pending_requests ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-amber-600">Awaiting approval</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">
              Completed Visits
            </p>
            <Activity className="h-4 w-4 text-[#0284C7]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">
            {data?.kpis.completed_visits ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">All time</p>
        </div>

        <div className="rounded-2xl border border-teal-100 bg-teal-50/60 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-[#0D9488]">
              Monthly Earnings
            </p>
            <DollarSign className="h-4 w-4 text-[#0D9488]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">
            ${Number(data?.kpis.monthly_earnings ?? 0).toLocaleString()}
          </p>
          <p className="mt-1 text-[11px] text-[#0D9488]">This month</p>
        </div>
      </div>

      {/* Today's Queue */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-[#0F172A]">
              Today&apos;s Queue
            </h2>
            <p className="text-xs text-slate-500">
              Review patient appointments, accept pending visits, or open records.
            </p>
          </div>
          <Link
            href="/doctor/schedule"
            className="text-xs font-semibold text-[#0D9488] hover:underline"
          >
            View All Appointments →
          </Link>
        </div>

        {!data || data.todays_queue.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            No appointments scheduled for today. Check{" "}
            <Link
              href="/doctor/schedule"
              className="font-semibold text-[#0D9488] underline"
            >
              Appointments &amp; Schedule
            </Link>{" "}
            for upcoming dates.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-4 py-3">Time Slot</th>
                  <th className="px-4 py-3">Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.todays_queue.map((apt) => {
                  const initials = apt.patient_name
                    .split(" ")
                    .map((p) => p[0])
                    .join("")
                    .slice(0, 2)
                    .toUpperCase();
                  const busy = updatingId === apt.id;

                  return (
                    <tr key={apt.id} className="transition hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-teal-50 text-xs font-bold text-[#0D9488]">
                            {initials}
                          </div>
                          <div>
                            <p className="font-bold text-[#0F172A]">
                              {apt.patient_name}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {apt.appointment_code}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5 font-medium text-[#0F172A]">
                        {formatUtcTime(apt.starts_at)} –{" "}
                        {formatUtcTime(apt.ends_at)}
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                            apt.consultation_type === "VIDEO"
                              ? "bg-sky-50 text-[#0284C7]"
                              : "bg-slate-100 text-slate-700"
                          }`}
                        >
                          {apt.consultation_type === "VIDEO" ? (
                            <Video className="h-3 w-3" />
                          ) : (
                            <Building2 className="h-3 w-3" />
                          )}
                          {apt.consultation_type === "VIDEO"
                            ? "Video"
                            : "In-Clinic"}
                        </span>
                      </td>

                      <td className="whitespace-nowrap px-4 py-3.5">
                        <StatusBadge status={apt.status} />
                      </td>

                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {apt.status === "PENDING" && (
                            <>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleStatusChange(apt.id, "CONFIRMED")
                                }
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0D9488] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0F766E] disabled:opacity-50"
                              >
                                <Check className="h-3.5 w-3.5" />
                                Accept
                              </button>
                              <button
                                type="button"
                                disabled={busy}
                                onClick={() =>
                                  handleStatusChange(apt.id, "CANCELLED")
                                }
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                              >
                                <X className="h-3.5 w-3.5" />
                                Decline
                              </button>
                            </>
                          )}

                          {apt.status === "CONFIRMED" && (
                            <>
                              {apt.consultation_type === "VIDEO" && (
                                <Link
                                  href="/instant-doctor"
                                  className="inline-flex items-center gap-1 rounded-lg bg-[#0284C7] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-sky-700"
                                >
                                  <Video className="h-3.5 w-3.5" />
                                  Start Video Call
                                </Link>
                              )}
                              <Link
                                href={`/doctor/records/${apt.id}`}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#0D9488] px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-[#0F766E]"
                              >
                                <FileText className="h-3.5 w-3.5" />
                                Write Record
                              </Link>
                            </>
                          )}

                          {apt.status === "COMPLETED" && (
                            <Link
                              href={`/doctor/records/${apt.id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50"
                            >
                              <FileText className="h-3.5 w-3.5 text-[#0D9488]" />
                              {apt.has_record ? "View Record" : "Add Record"}
                            </Link>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function DoctorDashboardPage() {
  return (
    <DoctorPortalShell>
      <DoctorDashboardInner />
    </DoctorPortalShell>
  );
}
