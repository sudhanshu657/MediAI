"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Building2,
  Calendar,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  FileSearch,
  FileText,
  LayoutDashboard,
  Lightbulb,
  Loader2,
  Lock,
  MapPin,
  MessageSquare,
  Pill,
  Sparkles,
  Trash2,
  User,
  Video,
} from "lucide-react";
import { PatientProfileTab } from "@/components/PatientProfileTab";
import { useAuth } from "@/context/AuthContext";
import {
  type ApiAppointment,
  type ApiDashboardResponse,
  type ApiDoctorListItem,
  cancelAppointment,
  fetchAppointments,
  fetchDashboard,
  fetchDoctors,
} from "@/services/saasApi";

type DashboardTab =
  | "overview"
  | "appointments"
  | "prescriptions"
  | "records"
  | "messages"
  | "billing"
  | "profile";

const SIDEBAR_ITEMS: {
  id: DashboardTab;
  label: string;
  icon: typeof LayoutDashboard;
}[] = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "appointments", label: "My Appointments", icon: CalendarCheck2 },
  { id: "prescriptions", label: "Prescriptions", icon: Pill },
  { id: "records", label: "Health Records", icon: FileText },
  { id: "messages", label: "Messages", icon: MessageSquare },
  { id: "billing", label: "Billing", icon: CreditCard },
  { id: "profile", label: "Profile", icon: User },
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function DashboardClient() {
  const { user, ready, openAuthModal, updateLocalUserName } = useAuth();
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [dashboard, setDashboard] = useState<ApiDashboardResponse | null>(null);
  const [allAppointments, setAllAppointments] = useState<ApiAppointment[]>([]);
  const [recentDoctors, setRecentDoctors] = useState<ApiDoctorListItem[]>([]);
  const [billingFilter, setBillingFilter] = useState<
    "ALL" | "UNPAID" | "PAID" | "REFUNDED"
  >("ALL");
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [cancellingId, setCancellingId] = useState<number | null>(null);
  const [calMonth, setCalMonth] = useState(() => new Date(2026, 11, 1));
  const [selectedCalDate, setSelectedCalDate] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const [dashData, allApptsData, docsData] = await Promise.all([
        fetchDashboard(),
        fetchAppointments(),
        fetchDoctors({ sort: "rating" }),
      ]);
      setDashboard(dashData);
      setAllAppointments(allApptsData);
      setRecentDoctors(docsData.slice(0, 3));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard data."
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      setLoading(false);
      openAuthModal({
        mode: "signin",
        reason: "Sign in to view your appointments, billing, and health profile.",
      });
      return;
    }
    if (user.role !== "PATIENT") {
      setLoading(false);
      return;
    }
    void loadData();
  }, [ready, user, loadData, openAuthModal]);

  const handleCancelAppointment = async (id: number) => {
    setCancellingId(id);
    try {
      await cancelAppointment(id);
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to cancel appointment."
      );
    } finally {
      setCancellingId(null);
    }
  };

  const todayFormatted = useMemo(
    () =>
      new Date().toLocaleDateString("en-US", {
        weekday: "long",
        month: "long",
        day: "numeric",
        year: "numeric",
      }),
    []
  );

  const appointments = dashboard?.upcoming_appointments ?? [];
  const records = dashboard?.recent_records ?? [];

  const toUtcDateKey = (iso: string) => {
    const d = new Date(iso);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const makeDateKey = (year: number, monthZeroIdx: number, day: number) =>
    `${year}-${String(monthZeroIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const filteredOverviewAppointments = useMemo(() => {
    if (!selectedCalDate) return appointments.slice(0, 3);
    return appointments.filter(
      (apt) => toUtcDateKey(apt.starts_at) === selectedCalDate
    );
  }, [appointments, selectedCalDate]);

  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [calMonth]);

  const highlightedDays = useMemo(() => {
    const set = new Set<number>();
    appointments.forEach((apt) => {
      const d = new Date(apt.starts_at);
      if (
        d.getUTCFullYear() === calMonth.getFullYear() &&
        d.getUTCMonth() === calMonth.getMonth()
      ) {
        set.add(d.getUTCDate());
      }
    });
    return set;
  }, [appointments, calMonth]);

  const formatApptDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      timeZone: "UTC",
    });

  const formatApptTime = (iso: string) =>
    new Date(iso).toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      timeZone: "UTC",
    });

  const renderAppointmentsList = (list: ApiAppointment[]) => {
    if (list.length === 0) {
      return (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 px-5 py-10 text-center">
          <Calendar className="mx-auto h-8 w-8 text-slate-300" />
          <p className="mt-2 text-sm font-semibold text-[#0F172A]">
            No upcoming appointments
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Find a verified specialist and schedule your next visit.
          </p>
          <Link
            href="/doctors"
            className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
          >
            Find a Doctor
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      );
    }

    return (
      <div className="space-y-3.5">
        {list.map((apt) => (
          <div
            key={apt.id}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-teal-200"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-slate-100 ring-1 ring-slate-200">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={apt.doctor_image_url || "/doctors/gp.png"}
                    alt={apt.doctor_name}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      {apt.doctor_name}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        apt.consultation_type === "VIDEO"
                          ? "bg-sky-50 text-[#0284C7]"
                          : "bg-teal-50 text-[#0D9488]"
                      }`}
                    >
                      {apt.consultation_type === "VIDEO" ? (
                        <Video className="h-3 w-3" />
                      ) : (
                        <Building2 className="h-3 w-3" />
                      )}
                      {apt.consultation_type === "VIDEO" ? "Video" : "In-Clinic"}
                    </span>
                    <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-500">
                      {apt.appointment_code}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{apt.specialty_name}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1 font-medium text-[#0F172A]">
                      <Clock className="h-3 w-3 text-[#0D9488]" />
                      {formatApptDate(apt.starts_at)} ·{" "}
                      {formatApptTime(apt.starts_at)}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-slate-400" />
                      {apt.clinic_name}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {apt.consultation_type === "VIDEO" ? (
                  <Link
                    href="/instant-doctor"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E] sm:flex-none"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Join Video Call
                  </Link>
                ) : (
                  <Link
                    href={`/doctors/${apt.doctor_id}`}
                    className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50 sm:flex-none"
                  >
                    View Details
                  </Link>
                )}
                <button
                  type="button"
                  disabled={cancellingId === apt.id}
                  onClick={() => handleCancelAppointment(apt.id)}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-50"
                  title="Cancel appointment"
                  aria-label={`Cancel appointment with ${apt.doctor_name}`}
                >
                  {cancellingId === apt.id ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const billingTotals = useMemo(() => {
    let totalBilled = 0;
    let totalPaid = 0;
    let totalUnpaid = 0;
    let unpaidCount = 0;

    allAppointments.forEach((apt) => {
      if (apt.status === "CANCELLED") return;
      const amt = Number(apt.fee_amount) || 0;
      totalBilled += amt;
      if (apt.payment_status === "PAID") {
        totalPaid += amt;
      } else if (apt.payment_status === "UNPAID") {
        totalUnpaid += amt;
        unpaidCount += 1;
      }
    });

    return { totalBilled, totalPaid, totalUnpaid, unpaidCount };
  }, [allAppointments]);

  const filteredBillingItems = useMemo(() => {
    if (billingFilter === "ALL") return allAppointments;
    return allAppointments.filter(
      (apt) => apt.payment_status === billingFilter
    );
  }, [allAppointments, billingFilter]);

  const renderBillingSection = () => (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0F172A]">
            Billing &amp; Invoices
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            All appointment fees and payment status from Neon DB.
          </p>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {(["ALL", "UNPAID", "PAID", "REFUNDED"] as const).map((statusKey) => {
            const active = billingFilter === statusKey;
            return (
              <button
                key={statusKey}
                type="button"
                onClick={() => setBillingFilter(statusKey)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  active
                    ? "bg-[#0D9488] text-white shadow-xs"
                    : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {statusKey === "ALL"
                  ? "All"
                  : statusKey.charAt(0) + statusKey.slice(1).toLowerCase()}
              </button>
            );
          })}
        </div>
      </div>

      {/* Notice Banner */}
      <div className="rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900">
        <strong className="font-semibold">Online payments coming soon:</strong>{" "}
        Payment gateway integration is not enabled yet, so new bookings are
        recorded as <strong>Unpaid</strong> and can be settled later.
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <p className="text-[11px] font-medium text-slate-500">
            Total Billed (Active)
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-[#0F172A]">
            ${billingTotals.totalBilled.toFixed(2)}
          </p>
          <p className="mt-1 text-[10px] text-slate-400">
            Excludes cancelled visits
          </p>
        </div>
        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-4 shadow-xs">
          <p className="text-[11px] font-medium text-emerald-700">Paid</p>
          <p className="mt-1.5 text-2xl font-extrabold text-emerald-800">
            ${billingTotals.totalPaid.toFixed(2)}
          </p>
          <p className="mt-1 text-[10px] text-emerald-600">Settled invoices</p>
        </div>
        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-4 shadow-xs">
          <p className="text-[11px] font-medium text-amber-700">
            Balance Due (Unpaid)
          </p>
          <p className="mt-1.5 text-2xl font-extrabold text-amber-800">
            ${billingTotals.totalUnpaid.toFixed(2)}
          </p>
          <p className="mt-1 text-[10px] text-amber-700">
            {billingTotals.unpaidCount} unpaid bill
            {billingTotals.unpaidCount === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      {/* Invoices Table */}
      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        {filteredBillingItems.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-slate-500">
            No billing items match this filter.
          </div>
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Invoice / Code</th>
                <th className="px-4 py-3">Date &amp; Time</th>
                <th className="px-4 py-3">Doctor &amp; Specialty</th>
                <th className="px-4 py-3">Visit</th>
                <th className="px-4 py-3">Appt Status</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-4 py-3 text-center">Payment</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBillingItems.map((apt) => {
                const isCancelled = apt.status === "CANCELLED";
                const payBadgeClass =
                  apt.payment_status === "PAID"
                    ? "bg-emerald-50 text-emerald-700"
                    : apt.payment_status === "REFUNDED"
                      ? "bg-slate-100 text-slate-600"
                      : "bg-amber-50 text-amber-700";

                return (
                  <tr
                    key={apt.id}
                    className={`transition hover:bg-slate-50/60 ${
                      isCancelled ? "opacity-60" : ""
                    }`}
                  >
                    <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-semibold text-[#0F172A]">
                      {apt.appointment_code}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {formatApptDate(apt.starts_at)} ·{" "}
                      {formatApptTime(apt.starts_at)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#0F172A]">
                        {apt.doctor_name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {apt.specialty_name}
                      </p>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-slate-600">
                      {apt.consultation_type === "VIDEO"
                        ? "Video"
                        : "In-Clinic"}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-600">
                        {apt.status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-[#0F172A]">
                      ${Number(apt.fee_amount).toFixed(2)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-[10px] font-bold ${payBadgeClass}`}
                      >
                        {apt.payment_status}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      {isCancelled ? (
                        <span className="text-[11px] text-slate-400">
                          Cancelled
                        </span>
                      ) : apt.payment_status === "PAID" ? (
                        <span className="text-[11px] font-semibold text-emerald-700">
                          Settled
                        </span>
                      ) : (
                        <button
                          type="button"
                          disabled
                          className="cursor-not-allowed rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-400"
                          title="Payment gateway coming soon"
                        >
                          Pay soon
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </section>
  );

  const renderRecordsTable = () => (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
      {records.length === 0 ? (
        <div className="px-5 py-8 text-center text-xs text-slate-500">
          No medical records yet. Completed appointments and prescriptions will
          appear here.
        </div>
      ) : (
        <table className="w-full min-w-[540px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Diagnosis</th>
              <th className="px-4 py-3">Doctor</th>
              <th className="px-4 py-3">Prescription Notes</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {records.map((rec) => (
              <tr key={rec.id} className="transition hover:bg-slate-50/60">
                <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                  {formatApptDate(rec.created_at)}
                </td>
                <td className="px-4 py-3 font-semibold text-[#0F172A]">
                  {rec.diagnosis || "Consultation Summary"}
                </td>
                <td className="px-4 py-3 text-slate-600">{rec.doctor_name}</td>
                <td className="max-w-xs truncate px-4 py-3 text-slate-500">
                  {rec.prescription_notes || "—"}
                </td>
                <td className="px-4 py-3 text-right">
                  <Link
                    href={rec.report_pdf_url || "/analyzer"}
                    className="inline-flex items-center gap-1 font-semibold text-[#0284C7] hover:underline"
                  >
                    Open
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  return (
    <main className="min-h-screen bg-slate-50/60">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Sidebar */}
          <aside className="min-w-0 lg:col-span-3 xl:col-span-2">
            <div className="sticky top-24 space-y-4">
              <nav
                className="flex gap-1 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-2 shadow-xs lg:flex-col lg:overflow-visible"
                aria-label="Dashboard navigation"
              >
                {SIDEBAR_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex shrink-0 items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-xs font-semibold transition ${
                        active
                          ? "bg-[#0D9488] text-white shadow-xs"
                          : "text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]"
                      }`}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </nav>

              <div className="hidden rounded-2xl border border-teal-100 bg-gradient-to-b from-[#F0FDFA] to-white p-3.5 lg:block">
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#0D9488]">
                  AI Health Tools
                </p>
                <div className="mt-2.5 space-y-2">
                  <Link
                    href="/analyzer"
                    className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-2 text-xs font-semibold text-[#0F172A] shadow-xs ring-1 ring-slate-200/70 transition hover:text-[#0D9488]"
                  >
                    <FileSearch className="h-3.5 w-3.5 text-[#0D9488]" />
                    Report Analyzer
                  </Link>
                  <Link
                    href="/instant-doctor"
                    className="flex items-center gap-2 rounded-lg bg-white px-2.5 py-2 text-xs font-semibold text-[#0F172A] shadow-xs ring-1 ring-slate-200/70 transition hover:text-[#0284C7]"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#0284C7]" />
                    Instant AI Doctor
                  </Link>
                </div>
              </div>
            </div>
          </aside>

          {/* Main Area */}
          <div className="min-w-0 lg:col-span-9 xl:col-span-10">
            <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
                  Welcome Back, {dashboard?.patient_name ?? "Patient"}!
                </h1>
                <p className="mt-1 text-xs text-slate-500">
                  {todayFormatted} · Live Neon DB
                </p>
              </div>
              <Link
                href="/doctors"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E]"
              >
                <CalendarCheck2 className="h-4 w-4" />
                Book Appointment
              </Link>
            </header>

            {error && (
              <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            )}

            {!ready ? (
              <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
                Checking session...
              </div>
            ) : !user ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-[#0D9488]">
                  <Lock className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-[#0F172A]">
                  Sign in to access your Patient Dashboard
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
                  Explore doctors freely anytime — sign in or create a patient
                  account to manage your appointments, bills, and health profile.
                </p>
                <div className="mt-6 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      openAuthModal({
                        mode: "signin",
                        reason:
                          "Sign in to view your appointments, billing, and profile.",
                      })
                    }
                    className="rounded-lg bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F766E]"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openAuthModal({
                        mode: "signup",
                        reason: "Create a free patient account to get started.",
                      })
                    }
                    className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-[#0F172A] transition hover:bg-slate-50"
                  >
                    Create Account
                  </button>
                </div>
              </section>
            ) : user.role !== "PATIENT" ? (
              <section className="rounded-2xl border border-amber-200 bg-white p-10 text-center shadow-xs">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-50 text-amber-600">
                  <Lock className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-[#0F172A]">
                  Patient Portal Only
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
                  You are signed in with a <strong>{user.role}</strong>{" "}
                  account. Doctors cannot access patient dashboards or book as
                  patients.
                </p>
                <div className="mt-6 flex justify-center gap-3">
                  <Link
                    href="/doctor"
                    className="rounded-lg bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F766E]"
                  >
                    Go to Doctor Portal
                  </Link>
                </div>
              </section>
            ) : loading ? (
              <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
                Loading dashboard from database...
              </div>
            ) : activeTab === "overview" ? (
              <div className="grid gap-6 xl:grid-cols-12">
                <div className="space-y-6 xl:col-span-8">
                  <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                      <p className="text-[11px] font-medium text-slate-500">
                        Upcoming Visits
                      </p>
                      <p className="mt-1.5 text-2xl font-extrabold text-[#0F172A]">
                        {dashboard?.kpis.upcoming_visits ?? 0}
                      </p>
                      <p className="mt-1 text-[10px] font-semibold text-[#0D9488]">
                        Confirmed
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                      <p className="text-[11px] font-medium text-slate-500">
                        Completed Visits
                      </p>
                      <p className="mt-1.5 text-2xl font-extrabold text-[#0F172A]">
                        {dashboard?.kpis.total_consultations ?? 0}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        All time
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                      <p className="text-[11px] font-medium text-slate-500">
                        Medical Records
                      </p>
                      <p className="mt-1.5 text-2xl font-extrabold text-[#0F172A]">
                        {dashboard?.kpis.total_reports ?? 0}
                      </p>
                      <Link
                        href="/analyzer"
                        className="mt-1 inline-block text-[10px] font-semibold text-[#0284C7] hover:underline"
                      >
                        Upload new →
                      </Link>
                    </div>
                    <div className="rounded-2xl border border-teal-100 bg-teal-50/70 p-4 shadow-xs">
                      <p className="text-[11px] font-medium text-[#0D9488]">
                        Next Appointment
                      </p>
                      <p className="mt-1.5 text-sm font-extrabold text-[#0F172A]">
                        {dashboard?.kpis.next_appointment_at
                          ? formatApptTime(dashboard.kpis.next_appointment_at)
                          : "None"}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-600">
                        {dashboard?.kpis.next_appointment_at
                          ? formatApptDate(dashboard.kpis.next_appointment_at)
                          : "Book anytime"}
                      </p>
                    </div>
                  </div>

                  <section>
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base font-bold text-[#0F172A]">
                          {selectedCalDate
                            ? `Appointments on ${formatApptDate(`${selectedCalDate}T00:00:00Z`)}`
                            : "Upcoming Appointments"}
                        </h2>
                        {selectedCalDate && (
                          <button
                            type="button"
                            onClick={() => setSelectedCalDate(null)}
                            className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#0F172A]"
                          >
                            Clear filter
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab("appointments")}
                        className="text-xs font-semibold text-[#0D9488] hover:underline"
                      >
                        View all
                      </button>
                    </div>
                    {renderAppointmentsList(filteredOverviewAppointments)}
                  </section>

                  <section>
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#0F172A]">
                        Recent Medical Records &amp; Prescriptions
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab("records")}
                        className="text-xs font-semibold text-[#0D9488] hover:underline"
                      >
                        See all
                      </button>
                    </div>
                    {renderRecordsTable()}
                  </section>
                </div>

                {/* Right Utility Column */}
                <div className="space-y-5 xl:col-span-4">
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <div className="mb-3 flex items-center justify-between">
                      <h3 className="text-sm font-bold text-[#0F172A]">
                        {calMonth.toLocaleDateString("en-US", {
                          month: "long",
                          year: "numeric",
                        })}
                      </h3>
                      <div className="flex gap-1">
                        <button
                          type="button"
                          onClick={() =>
                            setCalMonth(
                              new Date(
                                calMonth.getFullYear(),
                                calMonth.getMonth() - 1,
                                1
                              )
                            )
                          }
                          className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
                          aria-label="Previous month"
                        >
                          <ChevronLeft className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setCalMonth(
                              new Date(
                                calMonth.getFullYear(),
                                calMonth.getMonth() + 1,
                                1
                              )
                            )
                          }
                          className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
                          aria-label="Next month"
                        >
                          <ChevronRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400">
                      {WEEKDAYS.map((wd) => (
                        <span key={wd} className="py-1">
                          {wd}
                        </span>
                      ))}
                    </div>
                    <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
                      {calendarDays.map((day, idx) => {
                        if (!day) return <span key={`empty-${idx}`} />;
                        const dateKey = makeDateKey(
                          calMonth.getFullYear(),
                          calMonth.getMonth(),
                          day
                        );
                        const hasAppt = highlightedDays.has(day);
                        const isSelected = selectedCalDate === dateKey;
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() =>
                              setSelectedCalDate((prev) =>
                                prev === dateKey ? null : dateKey
                              )
                            }
                            aria-pressed={isSelected}
                            className={`mx-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[11px] font-medium transition ${
                              isSelected
                                ? "bg-[#0284C7] font-bold text-white ring-2 ring-[#0284C7]/30 ring-offset-1"
                                : hasAppt
                                  ? "bg-[#0D9488] font-bold text-white hover:bg-[#0F766E]"
                                  : "text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            {day}
                          </button>
                        );
                      })}
                    </div>
                    {selectedCalDate && (
                      <button
                        type="button"
                        onClick={() => setSelectedCalDate(null)}
                        className="mt-3 w-full rounded-lg border border-slate-200 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
                      >
                        Show all upcoming dates
                      </button>
                    )}
                  </div>

                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <h3 className="mb-3 text-sm font-bold text-[#0F172A]">
                      Top Specialists
                    </h3>
                    <div className="space-y-3">
                      {recentDoctors.map((doc) => (
                        <div
                          key={doc.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <div className="flex min-w-0 items-center gap-2.5">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img
                              src={doc.profile_pic_url || "/doctors/gp.png"}
                              alt={doc.full_name}
                              className="h-9 w-9 shrink-0 rounded-full object-cover object-top ring-1 ring-slate-200"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[#0F172A]">
                                {doc.full_name}
                              </p>
                              <p className="truncate text-[11px] text-slate-500">
                                {doc.specialty_name}
                              </p>
                            </div>
                          </div>
                          <Link
                            href={`/doctors/${doc.id}`}
                            className="shrink-0 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-[#0D9488] hover:bg-teal-100"
                          >
                            Book
                          </Link>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-teal-100 bg-gradient-to-br from-[#F0FDFA] to-[#F0F9FF] p-4">
                    <div className="flex items-center gap-2 text-[#0D9488]">
                      <Lightbulb className="h-4 w-4" />
                      <h3 className="text-xs font-bold uppercase tracking-wide">
                        Daily Health Tip
                      </h3>
                    </div>
                    <p className="mt-2 text-xs leading-relaxed text-slate-600">
                      Upload your recent blood panel to the{" "}
                      <Link
                        href="/analyzer"
                        className="font-semibold text-[#0D9488] underline"
                      >
                        Report Analyzer
                      </Link>{" "}
                      before your visit to prepare focused questions for your
                      doctor.
                    </p>
                  </div>
                </div>
              </div>
            ) : activeTab === "appointments" ? (
              <section className="space-y-4">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  My Appointments ({appointments.length})
                </h2>
                {renderAppointmentsList(appointments)}
              </section>
            ) : activeTab === "records" ? (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 className="text-lg font-bold text-[#0F172A]">
                    Health Records &amp; Lab Reports
                  </h2>
                  <Link
                    href="/analyzer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
                  >
                    <Activity className="h-3.5 w-3.5" />
                    Analyze New Lab Report
                  </Link>
                </div>
                {renderRecordsTable()}
              </section>
            ) : activeTab === "prescriptions" ? (
              <section className="space-y-4">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Prescriptions ({records.length})
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {records.map((rec) => (
                    <div
                      key={rec.id}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-[#0F172A]">
                            {rec.diagnosis || "Prescription"}
                          </h3>
                          <p className="mt-1 text-xs text-slate-600">
                            {rec.prescription_notes || "No notes recorded."}
                          </p>
                        </div>
                        <Pill className="h-5 w-5 shrink-0 text-[#0D9488]" />
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                        <span>{rec.doctor_name}</span>
                        <span>{formatApptDate(rec.created_at)}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : activeTab === "billing" ? (
              renderBillingSection()
            ) : activeTab === "profile" ? (
              <PatientProfileTab
                onNameUpdated={(newName) => {
                  updateLocalUserName(newName);
                  setDashboard((prev) =>
                    prev ? { ...prev, patient_name: newName } : prev
                  );
                }}
              />
            ) : (
              <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
                <h2 className="text-lg font-bold capitalize text-[#0F172A]">
                  {activeTab}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
                  Authentication and this module will be wired in the next phase.
                </p>
                <div className="mt-5 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab("overview")}
                    className="rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E]"
                  >
                    Back to Overview
                  </button>
                  <Link
                    href="/instant-doctor"
                    className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                  >
                    Chat with AI Doctor
                  </Link>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
