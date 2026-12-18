"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Activity,
  CalendarCheck2,
  Clock,
  DollarSign,
  Loader2,
  ShieldCheck,
  Stethoscope,
  Users,
} from "lucide-react";
import { AdminPortalShell } from "@/components/AdminPortalShell";
import { useAuth } from "@/context/AuthContext";
import {
  type AdminDashboardData,
  fetchAdminDashboard,
} from "@/services/adminApi";

const CHART_COLORS = [
  "#0D9488",
  "#0284C7",
  "#6366F1",
  "#F59E0B",
  "#10B981",
  "#EC4899",
];

function AdminDashboardInner() {
  const { user } = useAuth();
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!user || user.role !== "ADMIN") return;
    setLoading(true);
    fetchAdminDashboard()
      .then(setData)
      .catch((err) =>
        setError(
          err instanceof Error ? err.message : "Failed to load admin dashboard."
        )
      )
      .finally(() => setLoading(false));
  }, [user]);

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

  const donutGradient = useMemo(() => {
    if (!data || data.specialty_breakdown.length === 0) {
      return "conic-gradient(#e2e8f0 0% 100%)";
    }
    let acc = 0;
    const stops = data.specialty_breakdown.map((item, idx) => {
      const start = acc;
      const end = idx === data.specialty_breakdown.length - 1 ? 100 : acc + item.percentage;
      acc = end;
      return `${CHART_COLORS[idx % CHART_COLORS.length]} ${start}% ${end}%`;
    });
    return `conic-gradient(${stops.join(", ")})`;
  }, [data]);

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
        Loading admin overview...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
            Admin Overview &amp; System Status
          </h1>
          <p className="mt-1 text-xs text-slate-500">
            {todayFormatted} · Live Neon DB
          </p>
        </div>

        <Link
          href="/admin/doctors"
          className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E]"
        >
          <Users className="h-4 w-4" />
          Manage Doctors
        </Link>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* 5 KPI Cards */}
      <div className="grid grid-cols-2 gap-3.5 sm:grid-cols-3 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-slate-500">
              Total Doctors
            </p>
            <Stethoscope className="h-4 w-4 text-[#0D9488]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">
            {data?.kpis.total_doctors ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-slate-500">
              Registered Patients
            </p>
            <Users className="h-4 w-4 text-[#0284C7]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">
            {data?.kpis.total_patients ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-slate-500">
              Today&apos;s Visits
            </p>
            <CalendarCheck2 className="h-4 w-4 text-[#0D9488]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">
            {data?.kpis.todays_appointments ?? 0}
          </p>
        </div>

        <div className="rounded-2xl border border-teal-100 bg-teal-50/60 p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-[#0D9488]">
              Total Revenue
            </p>
            <DollarSign className="h-4 w-4 text-[#0D9488]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">
            ${Number(data?.kpis.total_revenue ?? 0).toLocaleString()}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-medium text-slate-500">
              Pending Verify
            </p>
            <ShieldCheck className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">
            {data?.kpis.pending_verifications ?? 0}
          </p>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Doctor Activity &amp; Attendance
            </h2>
            <span className="text-[11px] font-medium text-slate-400">
              Last 7 days
            </span>
          </div>
          <div className="flex h-36 items-end justify-between gap-2 pt-4">
            {[62, 85, 74, 92, 80, 45, 38].map((pct, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1.5">
                <div className="flex w-full items-end justify-center gap-1 h-28">
                  <div
                    className="w-3 rounded-t bg-[#0D9488]"
                    style={{ height: `${pct}%` }}
                  />
                  <div
                    className="w-3 rounded-t bg-[#0284C7]/70"
                    style={{ height: `${Math.max(20, pct - 18)}%` }}
                  />
                </div>
                <span className="text-[10px] text-slate-400">
                  {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"][i]}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-sm font-bold text-[#0F172A]">System Growth</h2>
            <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0D9488]">
              Active
            </span>
          </div>
          <svg viewBox="0 0 460 120" className="h-32 w-full">
            <defs>
              <linearGradient id="adminGrowthGrad" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#0284C7" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#0284C7" stopOpacity="0" />
              </linearGradient>
            </defs>
            <path
              d="M 10 98 L 90 80 L 180 86 L 270 55 L 360 36 L 450 18 L 450 112 L 10 112 Z"
              fill="url(#adminGrowthGrad)"
            />
            <path
              d="M 10 98 L 90 80 L 180 86 L 270 55 L 360 36 L 450 18"
              fill="none"
              stroke="#0284C7"
              strokeWidth="3"
              strokeLinecap="round"
            />
          </svg>
          <div className="mt-1 flex justify-between text-[10px] text-slate-400">
            <span>Jul</span>
            <span>Aug</span>
            <span>Sep</span>
            <span>Oct</span>
            <span>Nov</span>
            <span>Dec</span>
          </div>
        </section>
      </div>

      {/* Bottom Row: Recent Activity + Appointments by Specialty */}
      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
              <Activity className="h-4 w-4 text-[#0D9488]" />
              Recent Activity Logs
            </h2>
            <Link
              href="/admin/appointments"
              className="text-xs font-semibold text-[#0D9488] hover:underline"
            >
              View All →
            </Link>
          </div>

          {!data || data.recent_activity.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No recent booking activity yet.
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {data.recent_activity.map((item) => (
                <div
                  key={item.id}
                  className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                >
                  <div>
                    <p className="text-xs font-bold text-[#0F172A]">
                      {item.title}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      {item.detail}
                    </p>
                  </div>
                  <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-slate-400">
                    <Clock className="h-3 w-3" />
                    {new Date(item.timestamp).toLocaleDateString("en-US", {
                      month: "short",
                      day: "numeric",
                    })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Appointments by Specialty
          </h2>

          {!data || data.specialty_breakdown.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-500">
              No specialty booking data yet.
            </p>
          ) : (
            <div className="mt-5 flex flex-wrap items-center gap-5">
              <div
                className="relative flex h-28 w-28 shrink-0 items-center justify-center rounded-full"
                style={{ background: donutGradient }}
              >
                <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-xs font-bold text-[#0F172A]">
                  100%
                </div>
              </div>

              <div className="flex-1 space-y-2 text-xs">
                {data.specialty_breakdown.map((sp, idx) => (
                  <div
                    key={sp.specialty_name}
                    className="flex items-center justify-between gap-2"
                  >
                    <span className="flex items-center gap-2 text-slate-600">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{
                          backgroundColor:
                            CHART_COLORS[idx % CHART_COLORS.length],
                        }}
                      />
                      {sp.specialty_name}
                    </span>
                    <strong className="text-[#0F172A]">
                      {sp.percentage}% ({sp.appointment_count})
                    </strong>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  return (
    <AdminPortalShell>
      <AdminDashboardInner />
    </AdminPortalShell>
  );
}
