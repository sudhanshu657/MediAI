"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  HeartPulse,
  Loader2,
  PhoneCall,
  Save,
  ShieldCheck,
  User,
} from "lucide-react";
import {
  type GenderType,
  fetchPatientProfile,
  updatePatientProfile,
} from "@/services/saasApi";

const MEDICAL_STORAGE_KEY = "medico_patient_medical_profile_v1";

interface MedicalDetails {
  bloodGroup: string;
  heightCm: string;
  weightKg: string;
  allergies: string;
  chronicConditions: string;
  currentMedications: string;
  emergencyName: string;
  emergencyPhone: string;
  insuranceProvider: string;
  insurancePolicyNo: string;
}

const EMPTY_MEDICAL: MedicalDetails = {
  bloodGroup: "",
  heightCm: "",
  weightKg: "",
  allergies: "",
  chronicConditions: "",
  currentMedications: "",
  emergencyName: "",
  emergencyPhone: "",
  insuranceProvider: "",
  insurancePolicyNo: "",
};

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

function calculateAge(dob: string): number | null {
  if (!dob) return null;
  const birth = new Date(`${dob}T00:00:00`);
  if (Number.isNaN(birth.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - birth.getFullYear();
  const m = today.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
    age -= 1;
  }
  return age >= 0 ? age : null;
}

export function PatientProfileTab({
  onNameUpdated,
}: {
  onNameUpdated?: (newName: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  // Saved in Neon `users` table
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [gender, setGender] = useState<GenderType | "">("");

  // Medical fields (stored locally until medical_profiles DB table is added)
  const [medical, setMedical] = useState<MedicalDetails>(EMPTY_MEDICAL);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetchPatientProfile()
      .then((profile) => {
        if (cancelled) return;
        setFullName(profile.full_name);
        setEmail(profile.email);
        setPhone(profile.phone ?? "");
        setDob(profile.date_of_birth ?? "");
        setGender(profile.gender ?? "");
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load profile."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    try {
      const raw = window.localStorage.getItem(MEDICAL_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MedicalDetails>;
        setMedical({ ...EMPTY_MEDICAL, ...parsed });
      }
    } catch {
      // Ignore storage errors
    }

    return () => {
      cancelled = true;
    };
  }, []);

  const age = useMemo(() => calculateAge(dob), [dob]);

  const bmi = useMemo(() => {
    const h = Number(medical.heightCm);
    const w = Number(medical.weightKg);
    if (!h || !w || h <= 0 || w <= 0) return null;
    const hm = h / 100;
    const val = w / (hm * hm);
    if (!Number.isFinite(val)) return null;
    let label = "Normal";
    if (val < 18.5) label = "Underweight";
    else if (val >= 25 && val < 30) label = "Overweight";
    else if (val >= 30) label = "Obese";
    return { value: val.toFixed(1), label };
  }, [medical.heightCm, medical.weightKg]);

  const updateMed = (field: keyof MedicalDetails, value: string) => {
    setMedical((prev) => ({ ...prev, [field]: value }));
    setSavedMsg(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    setSavedMsg(null);

    try {
      const updated = await updatePatientProfile({
        full_name: fullName.trim(),
        phone: phone.trim() || null,
        date_of_birth: dob || null,
        gender: gender ? (gender as GenderType) : null,
      });

      try {
        window.localStorage.setItem(
          MEDICAL_STORAGE_KEY,
          JSON.stringify(medical)
        );
      } catch {
        // Ignore storage errors
      }

      setFullName(updated.full_name);
      onNameUpdated?.(updated.full_name);
      setSavedMsg("Your profile and medical information have been saved.");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save profile."
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
        Loading profile...
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-[#0F172A]">
            My Health Profile
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Keep your personal and medical information up to date for better
            care.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {age !== null && (
            <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-[#0D9488]">
              Age: {age} yrs
            </span>
          )}
          {bmi && (
            <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-semibold text-[#0284C7]">
              BMI: {bmi.value} ({bmi.label})
            </span>
          )}
        </div>
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {savedMsg && (
        <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{savedMsg}</span>
        </div>
      )}

      {/* Personal Information (Saved to Neon `users` table) */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
            <User className="h-4 w-4 text-[#0D9488]" />
            Personal Information
          </h3>
          <span className="text-[10px] font-semibold uppercase tracking-wide text-[#0D9488]">
            Synced with Neon DB
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="prof-name"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Full Name
            </label>
            <input
              id="prof-name"
              type="text"
              required
              value={fullName}
              onChange={(e) => {
                setFullName(e.target.value);
                setSavedMsg(null);
              }}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
            />
          </div>

          <div>
            <label
              htmlFor="prof-email"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Email Address
            </label>
            <input
              id="prof-email"
              type="email"
              value={email}
              disabled
              className="w-full cursor-not-allowed rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm text-slate-500"
            />
          </div>

          <div>
            <label
              htmlFor="prof-phone"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Phone Number
            </label>
            <input
              id="prof-phone"
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                setSavedMsg(null);
              }}
              placeholder="+1-555-0101"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="prof-dob"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Date of Birth
              </label>
              <input
                id="prof-dob"
                type="date"
                value={dob}
                onChange={(e) => {
                  setDob(e.target.value);
                  setSavedMsg(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
              />
            </div>

            <div>
              <label
                htmlFor="prof-gender"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Gender
              </label>
              <select
                id="prof-gender"
                value={gender}
                onChange={(e) => {
                  setGender(e.target.value as GenderType | "");
                  setSavedMsg(null);
                }}
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
              >
                <option value="">Select</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
          </div>
        </div>
      </section>

      {/* Vitals & Medical Details */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
            <HeartPulse className="h-4 w-4 text-[#0D9488]" />
            Medical Vitals &amp; History
          </h3>
          <span className="text-[10px] font-medium text-slate-400">
            Stored in browser until medical table is added
          </span>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="med-blood"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Blood Group
            </label>
            <select
              id="med-blood"
              value={medical.bloodGroup}
              onChange={(e) => updateMed("bloodGroup", e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
            >
              <option value="">Select</option>
              {BLOOD_GROUPS.map((bg) => (
                <option key={bg} value={bg}>
                  {bg}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="med-height"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Height (cm)
            </label>
            <input
              id="med-height"
              type="number"
              min="50"
              max="260"
              value={medical.heightCm}
              onChange={(e) => updateMed("heightCm", e.target.value)}
              placeholder="e.g. 175"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="med-weight"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Weight (kg)
            </label>
            <input
              id="med-weight"
              type="number"
              min="10"
              max="400"
              step="0.1"
              value={medical.weightKg}
              onChange={(e) => updateMed("weightKg", e.target.value)}
              placeholder="e.g. 72"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="med-allergies"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Known Allergies
            </label>
            <textarea
              id="med-allergies"
              rows={2}
              value={medical.allergies}
              onChange={(e) => updateMed("allergies", e.target.value)}
              placeholder="e.g. Penicillin, peanuts, dust mites (or None)"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="med-conditions"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Chronic Conditions
            </label>
            <textarea
              id="med-conditions"
              rows={2}
              value={medical.chronicConditions}
              onChange={(e) => updateMed("chronicConditions", e.target.value)}
              placeholder="e.g. Hypertension, asthma, diabetes (or None)"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>
        </div>

        <div className="mt-4">
          <label
            htmlFor="med-rx"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Current Medications
          </label>
          <textarea
            id="med-rx"
            rows={2}
            value={medical.currentMedications}
            onChange={(e) => updateMed("currentMedications", e.target.value)}
            placeholder="List any ongoing medications or supplements..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
          />
        </div>
      </section>

      {/* Emergency Contact & Insurance */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
        <div className="mb-4 flex items-center gap-2 border-b border-slate-100 pb-3">
          <PhoneCall className="h-4 w-4 text-[#0D9488]" />
          <h3 className="text-sm font-bold text-[#0F172A]">
            Emergency Contact &amp; Insurance
          </h3>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="emg-name"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Emergency Contact Name
            </label>
            <input
              id="emg-name"
              type="text"
              value={medical.emergencyName}
              onChange={(e) => updateMed("emergencyName", e.target.value)}
              placeholder="e.g. Jordan Carter"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="emg-phone"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Emergency Contact Phone
            </label>
            <input
              id="emg-phone"
              type="tel"
              value={medical.emergencyPhone}
              onChange={(e) => updateMed("emergencyPhone", e.target.value)}
              placeholder="+1-555-0199"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="ins-provider"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Insurance Provider
            </label>
            <input
              id="ins-provider"
              type="text"
              value={medical.insuranceProvider}
              onChange={(e) => updateMed("insuranceProvider", e.target.value)}
              placeholder="e.g. BlueCross / Star Health"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>

          <div>
            <label
              htmlFor="ins-policy"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Policy Number
            </label>
            <input
              id="ins-policy"
              type="text"
              value={medical.insurancePolicyNo}
              onChange={(e) => updateMed("insurancePolicyNo", e.target.value)}
              placeholder="e.g. POL-984512"
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
            />
          </div>
        </div>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="flex items-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-[#0D9488]" />
          Personal details sync directly to your Medico account in Neon DB.
        </p>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E] disabled:opacity-50"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {saving ? "Saving..." : "Save Profile"}
        </button>
      </div>
    </form>
  );
}
