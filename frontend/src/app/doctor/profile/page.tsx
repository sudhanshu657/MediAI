"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  BadgeCheck,
  Building2,
  CheckCircle2,
  DollarSign,
  Loader2,
  Mail,
  Save,
  Star,
  TrendingUp,
} from "lucide-react";
import { DoctorPortalShell } from "@/components/DoctorPortalShell";
import { useAuth } from "@/context/AuthContext";
import {
  type DoctorProfileEarnings,
  fetchDoctorProfileEarnings,
  updateDoctorProfile,
} from "@/services/doctorApi";
import type { DoctorConsultType } from "@/services/saasApi";

function formatUtcDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function DoctorProfileInner() {
  const { user } = useAuth();
  const [data, setData] = useState<DoctorProfileEarnings | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);

  const [qualifications, setQualifications] = useState("");
  const [experienceYears, setExperienceYears] = useState<number>(0);
  const [consultationFee, setConsultationFee] = useState<number>(0);
  const [consultationType, setConsultationType] =
    useState<DoctorConsultType>("BOTH");
  const [phone, setPhone] = useState("");
  const [bio, setBio] = useState("");

  const loadProfile = useCallback(async () => {
    if (!user || user.role !== "DOCTOR") return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchDoctorProfileEarnings();
      setData(res);
      setQualifications(res.qualifications);
      setExperienceYears(res.experience_years);
      setConsultationFee(Number(res.consultation_fee));
      setConsultationType(res.consultation_type);
      setPhone(res.phone ?? "");
      setBio(res.bio ?? "");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load doctor profile."
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedBanner(null);
    try {
      const updated = await updateDoctorProfile({
        qualifications,
        experience_years: experienceYears,
        consultation_fee: consultationFee,
        consultation_type: consultationType,
        phone: phone.trim() || null,
        bio: bio.trim() || null,
      });
      setData(updated);
      setSavedBanner("Doctor profile updated in Neon DB!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update profile."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
        Loading profile &amp; earnings...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs text-slate-500">
          Doctor Portal /{" "}
          <span className="font-semibold text-[#0F172A]">
            Profile &amp; Earnings
          </span>
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A]">
          Profile &amp; Earnings
        </h1>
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
        {/* Left Column: Doctor Profile Form */}
        <form
          onSubmit={handleSave}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-5"
        >
          <div className="flex items-center gap-4 border-b border-slate-100 pb-4">
            <div className="h-16 w-16 shrink-0 overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/doctors/gp.png"
                alt={data?.full_name ?? "Doctor"}
                className="h-full w-full object-cover object-top"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 className="truncate text-base font-bold text-[#0F172A]">
                  {data?.full_name}
                </h2>
                {data?.is_verified && (
                  <BadgeCheck className="h-4 w-4 shrink-0 text-[#0D9488]" />
                )}
              </div>
              <p className="text-xs font-semibold text-[#0284C7]">
                {data?.specialty_name}
              </p>
              <div className="mt-1 flex items-center gap-1 text-xs text-slate-500">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                <span className="font-bold text-[#0F172A]">
                  {Number(data?.rating_avg ?? 0).toFixed(1)}
                </span>
                <span>({data?.total_reviews ?? 0} reviews)</span>
              </div>
            </div>
          </div>

          <div className="space-y-1.5 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
            <p className="flex items-center gap-2">
              <Building2 className="h-3.5 w-3.5 text-[#0D9488]" />
              <span>
                <strong className="text-[#0F172A]">{data?.clinic_name}</strong>
              </span>
            </p>
            <p className="flex items-center gap-2">
              <Mail className="h-3.5 w-3.5 text-[#0D9488]" />
              <span>{data?.email}</span>
            </p>
          </div>

          <div>
            <label
              htmlFor="doc-qual"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Qualifications
            </label>
            <input
              id="doc-qual"
              type="text"
              required
              value={qualifications}
              onChange={(e) => {
                setQualifications(e.target.value);
                setSavedBanner(null);
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="doc-exp"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Experience (Years)
              </label>
              <input
                id="doc-exp"
                type="number"
                min={0}
                max={70}
                value={experienceYears}
                onChange={(e) => {
                  setExperienceYears(Number(e.target.value));
                  setSavedBanner(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
              />
            </div>
            <div>
              <label
                htmlFor="doc-fee"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Consult Fee ($)
              </label>
              <input
                id="doc-fee"
                type="number"
                min={0}
                step="1"
                value={consultationFee}
                onChange={(e) => {
                  setConsultationFee(Number(e.target.value));
                  setSavedBanner(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="doc-type"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Visit Mode
              </label>
              <select
                id="doc-type"
                value={consultationType}
                onChange={(e) => {
                  setConsultationType(e.target.value as DoctorConsultType);
                  setSavedBanner(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
              >
                <option value="BOTH">In-Clinic &amp; Video</option>
                <option value="IN_CLINIC">In-Clinic Only</option>
                <option value="VIDEO">Video Only</option>
              </select>
            </div>
            <div>
              <label
                htmlFor="doc-phone"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Phone
              </label>
              <input
                id="doc-phone"
                type="tel"
                value={phone}
                onChange={(e) => {
                  setPhone(e.target.value);
                  setSavedBanner(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="doc-bio"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Professional Bio
            </label>
            <textarea
              id="doc-bio"
              rows={3}
              value={bio}
              onChange={(e) => {
                setBio(e.target.value);
                setSavedBanner(null);
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E] disabled:opacity-50"
          >
            {saving ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            {saving ? "Saving..." : "Save Profile"}
          </button>
        </form>

        {/* Right Column: Earnings & Analytics + Recent Payouts */}
        <div className="space-y-6 lg:col-span-7">
          {/* KPI Row */}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-2xl border border-teal-100 bg-gradient-to-br from-[#F0FDFA] to-white p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-[#0D9488]">
                  Total Earnings YTD (Paid)
                </p>
                <DollarSign className="h-4 w-4 text-[#0D9488]" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-[#0F172A]">
                ${Number(data?.total_earnings_ytd ?? 0).toFixed(2)}
              </p>
              <p className="mt-1 text-[11px] text-slate-500">
                Completed &amp; settled visits
              </p>
            </div>

            <div className="rounded-2xl border border-amber-200 bg-amber-50/40 p-5 shadow-xs">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-amber-700">
                  Pending Payout (Unpaid)
                </p>
                <TrendingUp className="h-4 w-4 text-amber-600" />
              </div>
              <p className="mt-2 text-3xl font-extrabold text-amber-800">
                ${Number(data?.pending_payout ?? 0).toFixed(2)}
              </p>
              <p className="mt-1 text-[11px] text-amber-700">
                Confirmed / awaiting payment
              </p>
            </div>
          </div>

          {/* Earnings Chart Card */}
          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0F172A]">
                Earnings &amp; Analytics
              </h2>
              <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0D9488]">
                Last 6 Months
              </span>
            </div>
            <svg
              viewBox="0 0 500 130"
              className="h-32 w-full"
              aria-label="Earnings trend"
            >
              <defs>
                <linearGradient id="earnGrad" x1="0" x2="0" y1="0" y2="1">
                  <stop offset="0%" stopColor="#0D9488" stopOpacity="0.25" />
                  <stop offset="100%" stopColor="#0D9488" stopOpacity="0" />
                </linearGradient>
              </defs>
              <path
                d="M 10 105 L 95 85 L 180 92 L 270 58 L 365 42 L 490 18 L 490 120 L 10 120 Z"
                fill="url(#earnGrad)"
              />
              <path
                d="M 10 105 L 95 85 L 180 92 L 270 58 L 365 42 L 490 18"
                fill="none"
                stroke="#0D9488"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {[
                [10, 105],
                [95, 85],
                [180, 92],
                [270, 58],
                [365, 42],
                [490, 18],
              ].map(([cx, cy], i) => (
                <circle
                  key={i}
                  cx={cx}
                  cy={cy}
                  r="4"
                  fill="#ffffff"
                  stroke="#0D9488"
                  strokeWidth="2.5"
                />
              ))}
            </svg>
            <div className="mt-1 flex justify-between text-[10px] font-medium text-slate-400">
              <span>Jul</span>
              <span>Aug</span>
              <span>Sep</span>
              <span>Oct</span>
              <span>Nov</span>
              <span>Dec</span>
            </div>
          </section>

          {/* Recent Payouts Table */}
          <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-100 px-5 py-4">
              <h2 className="text-sm font-bold text-[#0F172A]">
                Recent Payouts &amp; Transactions
              </h2>
            </div>

            {!data || data.recent_payouts.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                No settled transactions yet.
              </div>
            ) : (
              <table className="w-full min-w-[520px] text-left text-xs">
                <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                  <tr>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Appointment</th>
                    <th className="px-4 py-3">Patient</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3 text-right">Amount</th>
                    <th className="px-4 py-3 text-center">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.recent_payouts.map((p) => (
                    <tr key={p.id} className="hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-4 py-3 text-slate-500">
                        {formatUtcDate(p.paid_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-[11px] font-semibold text-[#0F172A]">
                        {p.appointment_code}
                      </td>
                      <td className="px-4 py-3 font-medium text-[#0F172A]">
                        {p.patient_name}
                      </td>
                      <td className="px-4 py-3 text-slate-600">
                        {p.payment_method}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-[#0F172A]">
                        ${Number(p.amount).toFixed(2)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-center">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                          {p.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

export default function DoctorProfilePage() {
  return (
    <DoctorPortalShell>
      <DoctorProfileInner />
    </DoctorPortalShell>
  );
}
