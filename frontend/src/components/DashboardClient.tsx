"use client";

import React, { useEffect, useMemo, useState } from "react";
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
  Download,
  FileSearch,
  FileText,
  LayoutDashboard,
  Lightbulb,
  MapPin,
  MessageSquare,
  Pill,
  Settings,
  Sparkles,
  Trash2,
  Video,
} from "lucide-react";
import { DOCTORS } from "@/data/saasData";

type DashboardTab =
  | "overview"
  | "appointments"
  | "prescriptions"
  | "records"
  | "messages"
  | "billing"
  | "settings";

interface StoredAppointment {
  id: string;
  doctorId: string;
  doctorName: string;
  specialty: string;
  doctorImage: string;
  hospital: string;
  location: string;
  date: string;
  time: string;
  type: "In-Clinic" | "Video";
  fee: number;
  status: string;
  note?: string;
}

const DEFAULT_APPOINTMENTS: StoredAppointment[] = [
  {
    id: "apt-default-1",
    doctorId: "dr-sarah-jenkins",
    doctorName: "Dr. Sarah Jenkins",
    specialty: "Cardiology",
    doctorImage: "/doctors/dermatologist.png",
    hospital: "City Heart Institute",
    location: "Westside Medical Plaza, NY",
    date: "2026-12-18",
    time: "02:30 PM",
    type: "Video",
    fee: 75,
    status: "Upcoming",
  },
  {
    id: "apt-default-2",
    doctorId: "dr-marcus-vance",
    doctorName: "Dr. Marcus Vance",
    specialty: "General Medicine",
    doctorImage: "/doctors/gp.png",
    hospital: "Medico Primary Care",
    location: "Midtown Health Center, NY",
    date: "2026-12-22",
    time: "10:30 AM",
    type: "In-Clinic",
    fee: 55,
    status: "Upcoming",
  },
];

const MEDICAL_RECORDS = [
  {
    id: "rec-1",
    date: "Dec 12, 2026",
    title: "Complete Blood Count (CBC)",
    doctor: "Dr. Marcus Vance",
    category: "Lab Report",
    href: "/analyzer",
  },
  {
    id: "rec-2",
    date: "Dec 04, 2026",
    title: "Lipid Profile Summary",
    doctor: "Dr. Sarah Jenkins",
    category: "Lab Report",
    href: "/analyzer",
  },
  {
    id: "rec-3",
    date: "Nov 28, 2026",
    title: "Instant AI Consultation Note",
    doctor: "Medico AI Doctor",
    category: "Consultation",
    href: "/instant-doctor/history",
  },
  {
    id: "rec-4",
    date: "Nov 19, 2026",
    title: "Vitamin D3 & Iron Prescription",
    doctor: "Dr. Marcus Vance",
    category: "Prescription",
    href: "#",
  },
];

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
  { id: "settings", label: "Settings", icon: Settings },
];

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

export function DashboardClient() {
  const [activeTab, setActiveTab] = useState<DashboardTab>("overview");
  const [appointments, setAppointments] =
    useState<StoredAppointment[]>(DEFAULT_APPOINTMENTS);
  const [calMonth, setCalMonth] = useState(() => new Date(2026, 11, 1));

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem("medico_appointments");
      if (raw) {
        const saved: StoredAppointment[] = JSON.parse(raw);
        if (Array.isArray(saved) && saved.length > 0) {
          setAppointments([...saved, ...DEFAULT_APPOINTMENTS]);
        }
      }
    } catch {
      // Keep default appointments
    }
  }, []);

  const handleCancelAppointment = (id: string) => {
    setAppointments((prev) => {
      const next = prev.filter((item) => item.id !== id);
      try {
        const onlySaved = next.filter((item) => !item.id.startsWith("apt-default-"));
        window.localStorage.setItem(
          "medico_appointments",
          JSON.stringify(onlySaved)
        );
      } catch {
        // Ignore storage errors
      }
      return next;
    });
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

  // Mini calendar grid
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
      const d = new Date(`${apt.date}T00:00:00`);
      if (
        d.getFullYear() === calMonth.getFullYear() &&
        d.getMonth() === calMonth.getMonth()
      ) {
        set.add(d.getDate());
      }
    });
    return set;
  }, [appointments, calMonth]);

  const nextAppt = appointments[0];
  const recentDoctors = DOCTORS.slice(0, 3);

  const renderAppointmentsList = (list: StoredAppointment[]) => {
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
                    src={apt.doctorImage}
                    alt={apt.doctorName}
                    className="h-full w-full object-cover object-top"
                  />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-sm font-bold text-[#0F172A]">
                      {apt.doctorName}
                    </h3>
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        apt.type === "Video"
                          ? "bg-sky-50 text-[#0284C7]"
                          : "bg-teal-50 text-[#0D9488]"
                      }`}
                    >
                      {apt.type === "Video" ? (
                        <Video className="h-3 w-3" />
                      ) : (
                        <Building2 className="h-3 w-3" />
                      )}
                      {apt.type}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">{apt.specialty}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-600">
                    <span className="inline-flex items-center gap-1 font-medium text-[#0F172A]">
                      <Clock className="h-3 w-3 text-[#0D9488]" />
                      {apt.date} · {apt.time}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="h-3 w-3 text-slate-400" />
                      {apt.hospital}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {apt.type === "Video" ? (
                  <Link
                    href="/instant-doctor"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E] sm:flex-none"
                  >
                    <Video className="h-3.5 w-3.5" />
                    Join Video Call
                  </Link>
                ) : (
                  <Link
                    href={`/doctors/${apt.doctorId}`}
                    className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50 sm:flex-none"
                  >
                    View Details
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => handleCancelAppointment(apt.id)}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 p-2 text-slate-400 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600"
                  title="Cancel appointment"
                  aria-label={`Cancel appointment with ${apt.doctorName}`}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderRecordsTable = () => (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
      <table className="w-full min-w-[540px] text-left text-xs">
        <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
          <tr>
            <th className="px-4 py-3">Date</th>
            <th className="px-4 py-3">Record / Report</th>
            <th className="px-4 py-3">Doctor / Source</th>
            <th className="px-4 py-3">Type</th>
            <th className="px-4 py-3 text-right">Action</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {MEDICAL_RECORDS.map((rec) => (
            <tr key={rec.id} className="transition hover:bg-slate-50/60">
              <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                {rec.date}
              </td>
              <td className="px-4 py-3 font-semibold text-[#0F172A]">
                {rec.title}
              </td>
              <td className="px-4 py-3 text-slate-600">{rec.doctor}</td>
              <td className="px-4 py-3">
                <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[10px] font-semibold text-[#0D9488]">
                  {rec.category}
                </span>
              </td>
              <td className="px-4 py-3 text-right">
                {rec.href === "#" ? (
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Download className="h-3.5 w-3.5" />
                    PDF
                  </span>
                ) : (
                  <Link
                    href={rec.href}
                    className="inline-flex items-center gap-1 font-semibold text-[#0284C7] hover:underline"
                  >
                    Open
                    <ArrowRight className="h-3 w-3" />
                  </Link>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );

  return (
    <main className="min-h-screen bg-slate-50/60">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Sidebar */}
          <aside className="lg:col-span-3 xl:col-span-2">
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

              {/* Quick AI Tools Box */}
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

          {/* Main Dashboard Area */}
          <div className="lg:col-span-9 xl:col-span-10">
            {/* Greeting Header */}
            <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
                  Welcome Back, Alex Carter!
                </h1>
                <p className="mt-1 text-xs text-slate-500">{todayFormatted}</p>
              </div>
              <Link
                href="/doctors"
                className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E]"
              >
                <CalendarCheck2 className="h-4 w-4" />
                Book Appointment
              </Link>
            </header>

            {activeTab === "overview" && (
              <div className="grid gap-6 xl:grid-cols-12">
                {/* Center Column */}
                <div className="space-y-6 xl:col-span-8">
                  {/* 4 KPI Cards */}
                  <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                      <p className="text-[11px] font-medium text-slate-500">
                        Upcoming Visits
                      </p>
                      <p className="mt-1.5 text-2xl font-extrabold text-[#0F172A]">
                        {appointments.length}
                      </p>
                      <p className="mt-1 text-[10px] font-semibold text-[#0D9488]">
                        Confirmed
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                      <p className="text-[11px] font-medium text-slate-500">
                        Total Consultations
                      </p>
                      <p className="mt-1.5 text-2xl font-extrabold text-[#0F172A]">
                        14
                      </p>
                      <p className="mt-1 text-[10px] text-slate-400">
                        All time
                      </p>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                      <p className="text-[11px] font-medium text-slate-500">
                        Total Reports
                      </p>
                      <p className="mt-1.5 text-2xl font-extrabold text-[#0F172A]">
                        8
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
                        {nextAppt ? nextAppt.time : "None"}
                      </p>
                      <p className="mt-1 text-[10px] text-slate-600">
                        {nextAppt ? nextAppt.date : "Book anytime"}
                      </p>
                    </div>
                  </div>

                  {/* Upcoming Appointments */}
                  <section>
                    <div className="mb-3 flex items-center justify-between">
                      <h2 className="text-base font-bold text-[#0F172A]">
                        Upcoming Appointments
                      </h2>
                      <button
                        type="button"
                        onClick={() => setActiveTab("appointments")}
                        className="text-xs font-semibold text-[#0D9488] hover:underline"
                      >
                        View all
                      </button>
                    </div>
                    {renderAppointmentsList(appointments.slice(0, 3))}
                  </section>

                  {/* Recent Medical Records */}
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
                  {/* Mini Calendar */}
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
                        const hasAppt = highlightedDays.has(day);
                        return (
                          <span
                            key={day}
                            className={`flex h-7 w-7 mx-auto items-center justify-center rounded-lg text-[11px] font-medium ${
                              hasAppt
                                ? "bg-[#0D9488] font-bold text-white"
                                : "text-slate-700 hover:bg-slate-100"
                            }`}
                          >
                            {day}
                          </span>
                        );
                      })}
                    </div>
                  </div>

                  {/* Recent Doctors */}
                  <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
                    <h3 className="mb-3 text-sm font-bold text-[#0F172A]">
                      Recent Doctors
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
                              src={doc.image}
                              alt={doc.name}
                              className="h-9 w-9 shrink-0 rounded-full object-cover object-top ring-1 ring-slate-200"
                            />
                            <div className="min-w-0">
                              <p className="truncate text-xs font-bold text-[#0F172A]">
                                {doc.name}
                              </p>
                              <p className="truncate text-[11px] text-slate-500">
                                {doc.specialty}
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

                  {/* Health Tip */}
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
            )}

            {activeTab === "appointments" && (
              <section className="space-y-4">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  My Appointments ({appointments.length})
                </h2>
                {renderAppointmentsList(appointments)}
              </section>
            )}

            {activeTab === "records" && (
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
            )}

            {activeTab === "prescriptions" && (
              <section className="space-y-4">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Active Prescriptions
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {[
                    {
                      med: "Vitamin D3 (2000 IU)",
                      dosage: "1 capsule daily after breakfast",
                      doctor: "Dr. Marcus Vance",
                      refills: "2 refills remaining",
                    },
                    {
                      med: "Omega-3 Fish Oil (1000 mg)",
                      dosage: "1 softgel daily with dinner",
                      doctor: "Dr. Sarah Jenkins",
                      refills: "1 refill remaining",
                    },
                  ].map((rx) => (
                    <div
                      key={rx.med}
                      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <h3 className="text-sm font-bold text-[#0F172A]">
                            {rx.med}
                          </h3>
                          <p className="mt-1 text-xs text-slate-600">
                            {rx.dosage}
                          </p>
                        </div>
                        <Pill className="h-5 w-5 text-[#0D9488]" />
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-[11px] text-slate-500">
                        <span>{rx.doctor}</span>
                        <span className="font-semibold text-[#0D9488]">
                          {rx.refills}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {(activeTab === "messages" ||
              activeTab === "billing" ||
              activeTab === "settings") && (
              <section className="rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-xs">
                <h2 className="text-lg font-bold capitalize text-[#0F172A]">
                  {activeTab}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
                  This section will connect to your FastAPI backend in the next
                  integration phase.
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
