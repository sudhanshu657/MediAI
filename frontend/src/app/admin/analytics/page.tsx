"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Building2,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Loader2,
  Plus,
  TrendingUp,
  X,
} from "lucide-react";
import { AdminPortalShell } from "@/components/AdminPortalShell";
import { useAuth } from "@/context/AuthContext";
import {
  type AdminAnalyticsResponse,
  createAdminClinic,
  fetchAdminAnalytics,
} from "@/services/adminApi";

function formatUtcDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function AdminAnalyticsInner() {
  const { user } = useAuth();
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Add Clinic modal state
  const [clinicModalOpen, setClinicModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [savingClinic, setSavingClinic] = useState(false);
  const [clinicBanner, setClinicBanner] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    if (!user || user.role !== "ADMIN") return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminAnalytics();
      setData(res);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load analytics."
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAddClinic = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingClinic(true);
    setError(null);
    setClinicBanner(null);
    try {
      const created = await createAdminClinic({
        name,
        address,
        city,
        phone: phone.trim() || undefined,
        email: email.trim() || undefined,
      });
      setClinicBanner(`Added clinic "${created.name}" (${created.city}).`);
      setClinicModalOpen(false);
      setName("");
      setAddress("");
      setCity("");
      setPhone("");
      setEmail("");
      await loadData();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create clinic."
      );
    } finally {
      setSavingClinic(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
        Loading clinics &amp; revenue analytics...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Admin Portal /{" "}
            <span className="font-semibold text-[#0F172A]">
              Clinics &amp; Revenue
            </span>
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A]">
            Clinics &amp; Financial Analytics
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setClinicModalOpen(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E]"
        >
          <Plus className="h-4 w-4" />
          Add Clinic
        </button>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {clinicBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {clinicBanner}
        </div>
      )}

      {/* 4 Financial KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-teal-100 bg-teal-50/60 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-[#0D9488]">
              Total Revenue
            </p>
            <DollarSign className="h-4 w-4 text-[#0D9488]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">
            ${Number(data?.total_revenue ?? 0).toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">All active bookings</p>
        </div>

        <div className="rounded-2xl border border-emerald-100 bg-emerald-50/50 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-emerald-700">
              Paid Revenue
            </p>
            <CreditCard className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-emerald-800">
            ${Number(data?.paid_revenue ?? 0).toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-emerald-700">Settled</p>
        </div>

        <div className="rounded-2xl border border-amber-200 bg-amber-50/50 p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-amber-700">
              Unpaid / Pending
            </p>
            <TrendingUp className="h-4 w-4 text-amber-600" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-amber-800">
            ${Number(data?.unpaid_revenue ?? 0).toFixed(2)}
          </p>
          <p className="mt-1 text-[11px] text-amber-700">Awaiting payment</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-500">
              Active Clinics
            </p>
            <Building2 className="h-4 w-4 text-[#0284C7]" />
          </div>
          <p className="mt-2 text-2xl font-extrabold text-[#0F172A]">
            {data?.active_clinics ?? 0}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">Branches live</p>
        </div>
      </div>

      {/* Revenue Breakdown by Clinic */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Revenue Breakdown by Clinic
          </h2>
        </div>
        <table className="w-full min-w-[600px] text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3">Clinic Name</th>
              <th className="px-4 py-3">City</th>
              <th className="px-4 py-3">Active Doctors</th>
              <th className="px-4 py-3">Total Consultations</th>
              <th className="px-4 py-3 text-right">Revenue Generated</th>
              <th className="px-5 py-3 text-center">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {data?.clinic_breakdown.map((c) => (
              <tr key={c.clinic_id} className="hover:bg-slate-50/60">
                <td className="px-5 py-3.5 font-bold text-[#0F172A]">
                  {c.clinic_name}
                </td>
                <td className="px-4 py-3.5 text-slate-600">{c.city}</td>
                <td className="px-4 py-3.5 text-slate-700">
                  {c.active_doctors}
                </td>
                <td className="px-4 py-3.5 text-slate-700">
                  {c.total_consultations}
                </td>
                <td className="px-4 py-3.5 text-right font-bold text-[#0D9488]">
                  ${Number(c.revenue_generated).toFixed(2)}
                </td>
                <td className="px-5 py-3.5 text-center">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                      c.is_active
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-slate-100 text-slate-500"
                    }`}
                  >
                    {c.is_active ? "Active" : "Inactive"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Monthly Revenue & Payout Trends */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Monthly Revenue &amp; Payout Trends
          </h2>
          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0284C7]">
            Last 6 Months
          </span>
        </div>
        <svg viewBox="0 0 600 130" className="h-32 w-full">
          <defs>
            <linearGradient id="revTrendGrad" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#0D9488" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#0D9488" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path
            d="M 10 105 L 125 88 L 240 94 L 355 58 L 470 44 L 590 20 L 590 120 L 10 120 Z"
            fill="url(#revTrendGrad)"
          />
          <path
            d="M 10 105 L 125 88 L 240 94 L 355 58 L 470 44 L 590 20"
            fill="none"
            stroke="#0D9488"
            strokeWidth="3"
            strokeLinecap="round"
          />
          <path
            d="M 10 112 L 125 98 L 240 102 L 355 76 L 470 64 L 590 42"
            fill="none"
            stroke="#0284C7"
            strokeWidth="2.5"
            strokeDasharray="5 4"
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

      {/* Financial Transactions Ledger */}
      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="border-b border-slate-100 px-5 py-4">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Financial Transactions Ledger
          </h2>
        </div>

        {!data || data.transactions.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            No settled transactions recorded yet.
          </div>
        ) : (
          <table className="w-full min-w-[600px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Date</th>
                <th className="px-4 py-3">Appointment</th>
                <th className="px-4 py-3">Patient</th>
                <th className="px-4 py-3">Doctor</th>
                <th className="px-4 py-3">Method</th>
                <th className="px-4 py-3 text-right">Amount</th>
                <th className="px-5 py-3 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.transactions.map((t) => (
                <tr key={t.id} className="hover:bg-slate-50/60">
                  <td className="whitespace-nowrap px-5 py-3 text-slate-500">
                    {formatUtcDate(t.paid_at)}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-semibold text-[#0F172A]">
                    {t.appointment_code}
                  </td>
                  <td className="px-4 py-3 font-medium text-[#0F172A]">
                    {t.patient_name}
                  </td>
                  <td className="px-4 py-3 text-slate-600">{t.doctor_name}</td>
                  <td className="px-4 py-3 text-slate-600">
                    {t.payment_method}
                  </td>
                  <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-[#0F172A]">
                    ${Number(t.amount).toFixed(2)}
                  </td>
                  <td className="whitespace-nowrap px-5 py-3 text-center">
                    <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                      {t.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>

      {/* Add Clinic Modal */}
      {clinicModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0"
            onClick={() => setClinicModalOpen(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleAddClinic}
            className="relative z-10 w-full max-w-md space-y-3.5 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setClinicModalOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-base font-bold text-[#0F172A]">
              Add New Clinic Branch
            </h3>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Clinic Name
              </label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Medico Downtown Care"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Address
              </label>
              <input
                type="text"
                required
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="500 Broadway, Suite 210"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  City
                </label>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="New York"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Phone
                </label>
                <input
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1-800-555-0199"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Email
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="branch@medico.health"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setClinicModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingClinic}
                className="rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-50"
              >
                {savingClinic ? "Saving..." : "Create Clinic"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function AdminAnalyticsPage() {
  return (
    <AdminPortalShell>
      <AdminAnalyticsInner />
    </AdminPortalShell>
  );
}
