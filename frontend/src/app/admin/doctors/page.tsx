"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  BadgeCheck,
  CheckCircle2,
  Copy,
  ImagePlus,
  KeyRound,
  Loader2,
  Search,
  Sparkles,
  Trash2,
  User,
  UserPlus,
  X,
} from "lucide-react";
import { AdminPortalShell } from "@/components/AdminPortalShell";
import { useAuth } from "@/context/AuthContext";
import {
  type AdminClinicItem,
  type AdminDoctorAccount,
  createAdminDoctor,
  fetchAdminDoctors,
  resetAdminDoctorPassword,
  updateAdminDoctorStatus,
} from "@/services/adminApi";
import type { DoctorConsultType } from "@/services/saasApi";

function generateRandomPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$";
  let out = "Doc";
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function AdminDoctorsInner() {
  const { user } = useAuth();
  const [doctors, setDoctors] = useState<AdminDoctorAccount[]>([]);
  const [specialties, setSpecialties] = useState<{ id: number; name: string }[]>(
    []
  );
  const [clinics, setClinics] = useState<AdminClinicItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Filters & Modal
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | "ACTIVE" | "INACTIVE">(
    "ALL"
  );
  const [createModalOpen, setCreateModalOpen] = useState(false);

  // Onboarding form
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [specialtyId, setSpecialtyId] = useState<number>(0);
  const [clinicId, setClinicId] = useState<number>(0);
  const [qualifications, setQualifications] = useState("");
  const [experienceYears, setExperienceYears] = useState<number>(5);
  const [consultationFee, setConsultationFee] = useState<number>(65);
  const [consultationType, setConsultationType] =
    useState<DoctorConsultType>("BOTH");
  const [profilePicUrl, setProfilePicUrl] = useState<string | null>(null);
  const [profilePicName, setProfilePicName] = useState<string | null>(null);
  const [imageError, setImageError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [issuedCreds, setIssuedCreds] = useState<{
    name: string;
    email: string;
    password: string;
  } | null>(null);

  // Password reset modal state
  const [resetTarget, setResetTarget] = useState<AdminDoctorAccount | null>(null);
  const [resetNewPass, setResetNewPass] = useState("");
  const [resetting, setResetting] = useState(false);
  const [resetBanner, setResetBanner] = useState<string | null>(null);

  const loadDoctors = useCallback(async () => {
    if (!user || user.role !== "ADMIN") return;
    setLoading(true);
    setError(null);
    try {
      const res = await fetchAdminDoctors();
      setDoctors(res.doctors);
      setSpecialties(res.specialties);
      setClinics(res.clinics);
      if (res.specialties.length > 0 && specialtyId === 0) {
        setSpecialtyId(res.specialties[0].id);
      }
      if (res.clinics.length > 0 && clinicId === 0) {
        setClinicId(res.clinics[0].id);
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load doctors."
      );
    } finally {
      setLoading(false);
    }
  }, [user, specialtyId, clinicId]);

  useEffect(() => {
    void loadDoctors();
  }, [loadDoctors]);

  const handleGeneratePassword = () => {
    const p = generateRandomPassword();
    setPassword(p);
    setConfirmPassword(p);
  };

  const handleDoctorImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageError(null);

    const isPng =
      file.type === "image/png" ||
      (!file.type && file.name.toLowerCase().endsWith(".png"));
    if (!isPng) {
      setImageError("Only PNG images (.png) are allowed.");
      e.target.value = "";
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setImageError("PNG image must be 2 MB or smaller.");
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      if (
        typeof reader.result === "string" &&
        reader.result.startsWith("data:image/png;base64,")
      ) {
        setProfilePicUrl(reader.result);
        setProfilePicName(file.name);
      } else {
        setImageError("Could not read file as a valid PNG image.");
      }
    };
    reader.onerror = () => {
      setImageError("Failed to read the selected PNG file.");
    };
    reader.readAsDataURL(file);
  };

  const handleCreateDoctor = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIssuedCreds(null);

    if (password !== confirmPassword) {
      setError("Temporary password and confirm password do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createAdminDoctor({
        full_name: fullName,
        email,
        phone: phone.trim() || undefined,
        password,
        specialty_id: specialtyId,
        clinic_id: clinicId,
        qualifications,
        experience_years: experienceYears,
        consultation_fee: consultationFee,
        consultation_type: consultationType,
        profile_pic_url: profilePicUrl || undefined,
      });

      setIssuedCreds({
        name: created.full_name,
        email: created.email,
        password,
      });
      setFullName("");
      setEmail("");
      setPhone("");
      setPassword("");
      setConfirmPassword("");
      setQualifications("");
      setProfilePicUrl(null);
      setProfilePicName(null);
      setImageError(null);
      setCreateModalOpen(false);
      await loadDoctors();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create doctor account."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleActive = async (doc: AdminDoctorAccount) => {
    try {
      await updateAdminDoctorStatus(doc.doctor_id, {
        is_active: !doc.is_active,
      });
      await loadDoctors();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update account status."
      );
    }
  };

  const handleToggleVerified = async (doc: AdminDoctorAccount) => {
    try {
      await updateAdminDoctorStatus(doc.doctor_id, {
        is_verified: !doc.is_verified,
      });
      await loadDoctors();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to update verification."
      );
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setResetting(true);
    setResetBanner(null);
    try {
      const res = await resetAdminDoctorPassword(
        resetTarget.doctor_id,
        resetNewPass
      );
      setResetBanner(res.message);
      setResetTarget(null);
      setResetNewPass("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not reset password."
      );
    } finally {
      setResetting(false);
    }
  };

  const filteredDoctors = useMemo(() => {
    const q = query.trim().toLowerCase();
    return doctors.filter((d) => {
      const matchesQ =
        !q ||
        d.full_name.toLowerCase().includes(q) ||
        d.email.toLowerCase().includes(q) ||
        d.specialty_name.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" && d.is_active) ||
        (statusFilter === "INACTIVE" && !d.is_active);
      return matchesQ && matchesStatus;
    });
  }, [doctors, query, statusFilter]);

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Admin Portal /{" "}
            <span className="font-semibold text-[#0F172A]">
              Manage Doctors &amp; Credentials
            </span>
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A]">
            Manage Doctors &amp; Credentials
          </h1>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setCreateModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E]"
        >
          <UserPlus className="h-4 w-4" />
          Onboard New Doctor
        </button>
      </header>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {resetBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {resetBanner}
        </div>
      )}

      {issuedCreds && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-xs text-[#0F172A]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-bold text-[#0D9488]">
              Doctor Account Created &amp; Credentials Issued for{" "}
              {issuedCreds.name}
            </p>
            <button
              type="button"
              onClick={() =>
                navigator.clipboard?.writeText(
                  `Email: ${issuedCreds.email}\nPassword: ${issuedCreds.password}`
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0D9488] hover:bg-teal-50"
            >
              <Copy className="h-3 w-3" />
              Copy Credentials
            </button>
          </div>
          <p className="mt-1.5 font-mono text-[11px]">
            Email: <strong>{issuedCreds.email}</strong> &nbsp;|&nbsp; Temp
            Password: <strong>{issuedCreds.password}</strong>
          </p>
        </div>
      )}

      {/* Full-Width Doctor Accounts Directory */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4">
          <h2 className="text-sm font-bold text-[#0F172A]">
            Doctor Accounts Directory ({filteredDoctors.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search doctor or email..."
                className="w-52 rounded-lg border border-slate-200 bg-slate-50 py-1.5 pl-8 pr-2.5 text-xs outline-none focus:border-[#0D9488] focus:bg-white"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as "ALL" | "ACTIVE" | "INACTIVE"
                )
              }
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#0F172A] outline-none"
            >
              <option value="ALL">All Status</option>
              <option value="ACTIVE">Active</option>
              <option value="INACTIVE">Inactive</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0D9488]" />
            Loading doctors...
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Doctor</th>
                  <th className="px-4 py-3">Specialty &amp; Clinic</th>
                  <th className="px-4 py-3">Fee &amp; Exp</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredDoctors.map((doc) => (
                  <tr key={doc.doctor_id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        {doc.profile_pic_url ? (
                          /* eslint-disable-next-line @next/next/no-img-element */
                          <img
                            src={doc.profile_pic_url}
                            alt={doc.full_name}
                            className="h-9 w-9 shrink-0 rounded-full border border-slate-200 bg-slate-50 object-cover object-top"
                          />
                        ) : (
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-100 text-slate-400">
                            <User className="h-4 w-4" />
                          </div>
                        )}
                        <div>
                          <div className="flex items-center gap-1.5">
                            <p className="font-bold text-[#0F172A]">
                              {doc.full_name}
                            </p>
                            {doc.is_verified && (
                              <BadgeCheck className="h-3.5 w-3.5 text-[#0D9488]" />
                            )}
                          </div>
                          <p className="text-[11px] text-slate-400">
                            {doc.email}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3.5">
                      <p className="font-semibold text-[#0284C7]">
                        {doc.specialty_name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {doc.clinic_name}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">
                      <p className="font-semibold text-[#0F172A]">
                        ${Number(doc.consultation_fee).toFixed(0)} / visit
                      </p>
                      <p className="text-[11px] text-slate-400">
                        {doc.experience_years} yrs · {doc.consultation_type}
                      </p>
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => handleToggleActive(doc)}
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold transition ${
                          doc.is_active
                            ? "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                            : "bg-rose-50 text-rose-700 hover:bg-rose-100"
                        }`}
                        title="Click to toggle active status"
                      >
                        {doc.is_active ? "Active" : "Inactive"}
                      </button>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleVerified(doc)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {doc.is_verified ? "Unverify" : "Verify"}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setResetTarget(doc);
                            setResetNewPass(generateRandomPassword());
                          }}
                          className="inline-flex items-center gap-1 rounded-lg border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-[#0284C7] hover:bg-sky-100"
                        >
                          <KeyRound className="h-3 w-3" />
                          Reset Pwd
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Onboard New Doctor Popup Modal */}
      {createModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0"
            onClick={() => setCreateModalOpen(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleCreateDoctor}
            className="relative z-10 max-h-[90vh] w-full max-w-lg space-y-3.5 overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setCreateModalOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close modal"
            >
              <X className="h-5 w-5" />
            </button>

            <div className="border-b border-slate-100 pb-3 pr-8">
              <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
                <UserPlus className="h-4.5 w-4.5 text-[#0D9488]" />
                Add New Doctor &amp; Provision Credentials
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Creates login credentials, profile, and Mon–Fri schedule.
              </p>
            </div>

            <div>
              <span className="mb-1.5 block text-xs font-semibold text-slate-700">
                Doctor Photo (PNG)
              </span>
              <div className="flex flex-wrap items-center gap-3.5 rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-3">
                {profilePicUrl ? (
                  /* eslint-disable-next-line @next/next/no-img-element */
                  <img
                    src={profilePicUrl}
                    alt="Doctor PNG preview"
                    className="h-14 w-14 shrink-0 rounded-full border border-slate-200 bg-white object-cover object-top"
                  />
                ) : (
                  <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-400">
                    <User className="h-6 w-6" />
                  </div>
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <label
                      htmlFor="adm-doc-png"
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-teal-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0D9488] shadow-2xs transition hover:bg-teal-50"
                    >
                      <ImagePlus className="h-3.5 w-3.5" />
                      {profilePicUrl ? "Change PNG" : "Upload PNG"}
                    </label>
                    <input
                      id="adm-doc-png"
                      type="file"
                      accept=".png,image/png"
                      onChange={handleDoctorImageChange}
                      className="sr-only"
                    />
                    {profilePicUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          setProfilePicUrl(null);
                          setProfilePicName(null);
                          setImageError(null);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Remove
                      </button>
                    )}
                  </div>
                  <p className="mt-1 truncate text-[11px] text-slate-500">
                    {profilePicName
                      ? `Selected: ${profilePicName}`
                      : "Optional · PNG format only (.png), max 2 MB"}
                  </p>
                </div>
              </div>
              {imageError && (
                <p className="mt-1 text-[11px] font-medium text-rose-600">
                  {imageError}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="adm-doc-name"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Full Name
              </label>
              <input
                id="adm-doc-name"
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Dr. Priya Verma"
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="adm-doc-email"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Email Address
                </label>
                <input
                  id="adm-doc-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="priya@medico.health"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
                />
              </div>
              <div>
                <label
                  htmlFor="adm-doc-phone"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Phone
                </label>
                <input
                  id="adm-doc-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91-9876500000"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="adm-doc-pass"
                    className="text-xs font-semibold text-slate-700"
                  >
                    Temporary Password
                  </label>
                  <button
                    type="button"
                    onClick={handleGeneratePassword}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7] hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    Generate
                  </button>
                </div>
                <input
                  id="adm-doc-pass"
                  type="text"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Min 6 chars"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="adm-doc-pass2"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Confirm Password
                </label>
                <input
                  id="adm-doc-pass2"
                  type="password"
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="adm-doc-spec"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Primary Specialty
                </label>
                <select
                  id="adm-doc-spec"
                  value={specialtyId}
                  onChange={(e) => setSpecialtyId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
                >
                  {specialties.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="adm-doc-clinic"
                  className="mb-1 block text-xs font-semibold text-slate-700"
                >
                  Assigned Clinic
                </label>
                <select
                  id="adm-doc-clinic"
                  value={clinicId}
                  onChange={(e) => setClinicId(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
                >
                  {clinics.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="adm-doc-qual"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Qualifications
              </label>
              <input
                id="adm-doc-qual"
                type="text"
                required
                value={qualifications}
                onChange={(e) => setQualifications(e.target.value)}
                placeholder="MBBS, MD — Cardiology"
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label
                  htmlFor="adm-doc-exp"
                  className="mb-1 block text-[11px] font-semibold text-slate-700"
                >
                  Exp (yrs)
                </label>
                <input
                  id="adm-doc-exp"
                  type="number"
                  min={0}
                  value={experienceYears}
                  onChange={(e) => setExperienceYears(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488]"
                />
              </div>
              <div>
                <label
                  htmlFor="adm-doc-fee"
                  className="mb-1 block text-[11px] font-semibold text-slate-700"
                >
                  Fee ($)
                </label>
                <input
                  id="adm-doc-fee"
                  type="number"
                  min={0}
                  value={consultationFee}
                  onChange={(e) => setConsultationFee(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488]"
                />
              </div>
              <div>
                <label
                  htmlFor="adm-doc-mode"
                  className="mb-1 block text-[11px] font-semibold text-slate-700"
                >
                  Visit Mode
                </label>
                <select
                  id="adm-doc-mode"
                  value={consultationType}
                  onChange={(e) =>
                    setConsultationType(e.target.value as DoctorConsultType)
                  }
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2 py-2 text-xs text-[#0F172A] outline-none focus:border-[#0D9488]"
                >
                  <option value="BOTH">Both</option>
                  <option value="IN_CLINIC">Clinic</option>
                  <option value="VIDEO">Video</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setCreateModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0F766E] disabled:opacity-50"
              >
                {submitting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                Create Account &amp; Issue Credentials
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Password Reset Modal */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleResetPassword}
            className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-bold text-[#0F172A]">
              Reset Password
            </h3>
            <p className="mt-1 text-xs text-slate-500">
              Set a new temporary password for{" "}
              <strong>{resetTarget.full_name}</strong> ({resetTarget.email}).
            </p>
            <input
              type="text"
              required
              minLength={6}
              value={resetNewPass}
              onChange={(e) => setResetNewPass(e.target.value)}
              className="mt-4 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488]"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetting}
                className="rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-50"
              >
                {resetting ? "Updating..." : "Update Password"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function AdminDoctorsPage() {
  return (
    <AdminPortalShell>
      <AdminDoctorsInner />
    </AdminPortalShell>
  );
}
