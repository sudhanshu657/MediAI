"use client";

import React, { useState } from "react";
import {
  AlertCircle,
  Loader2,
  Lock,
  Mail,
  Phone,
  Shield,
  Stethoscope,
  User,
  X,
} from "lucide-react";
import { type AuthRoleOption, useAuth } from "@/context/AuthContext";

const ROLE_OPTIONS: {
  id: AuthRoleOption;
  label: string;
  icon: typeof User;
}[] = [
  { id: "PATIENT", label: "Patient", icon: User },
  { id: "DOCTOR", label: "Doctor", icon: Stethoscope },
  { id: "ADMIN", label: "Admin", icon: Shield },
];

export function AuthModal() {
  const {
    modalOpen,
    modalMode,
    modalRole,
    modalReason,
    setModalMode,
    setModalRole,
    closeAuthModal,
    loginWithEmail,
    signupPatient,
  } = useAuth();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!modalOpen) return null;

  const isPatient = modalRole === "PATIENT";
  const effectiveMode = isPatient ? modalMode : "signin";

  const handleRoleSelect = (nextRole: AuthRoleOption) => {
    setModalRole(nextRole);
    if (nextRole !== "PATIENT") {
      setModalMode("signin");
    }
    setError(null);
  };

  const switchMode = (next: "signin" | "signup") => {
    if (!isPatient) return;
    setModalMode(next);
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      if (effectiveMode === "signin") {
        await loginWithEmail(email, password, modalRole);
      } else {
        await signupPatient({
          full_name: fullName,
          email,
          phone: phone.trim() || undefined,
          password,
        });
      }
      setPassword("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Authentication failed."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div
        className="fixed inset-0"
        onClick={closeAuthModal}
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-slate-200/80 bg-white/95 p-6 shadow-2xl backdrop-blur-md">
        {/* Close button */}
        <button
          type="button"
          onClick={closeAuthModal}
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
          aria-label="Close sign in dialog"
        >
          <X className="h-5 w-5" />
        </button>

        {/* Brand header */}
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0D9488] to-[#0284C7] text-white shadow-sm">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-5 w-5"
              stroke="currentColor"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 5v14M5 12h14" />
            </svg>
          </div>
          <div>
            <h2
              id="auth-modal-title"
              className="text-lg font-bold text-[#0F172A]"
            >
              {effectiveMode === "signin"
                ? `Sign in as ${modalRole.charAt(0) + modalRole.slice(1).toLowerCase()}`
                : "Create Patient Account"}
            </h2>
            <p className="text-xs text-slate-500">
              {modalReason ||
                (isPatient
                  ? "Book appointments and manage your health records."
                  : `${modalRole.charAt(0) + modalRole.slice(1).toLowerCase()} accounts are issued by your Administrator.`)}
            </p>
          </div>
        </div>

        {/* 3-Role Selector */}
        <div className="mt-4">
          <p className="mb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Select Portal Role
          </p>
          <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
            {ROLE_OPTIONS.map((r) => {
              const Icon = r.icon;
              const active = modalRole === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => handleRoleSelect(r.id)}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold transition ${
                    active
                      ? "bg-[#0D9488] text-white shadow-xs"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {r.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Mode Tabs (Patient only) */}
        {isPatient && (
          <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => switchMode("signin")}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                effectiveMode === "signin"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-slate-600 hover:text-[#0F172A]"
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => switchMode("signup")}
              className={`rounded-lg py-2 text-xs font-semibold transition ${
                effectiveMode === "signup"
                  ? "bg-white text-[#0F172A] shadow-xs"
                  : "text-slate-600 hover:text-[#0F172A]"
              }`}
            >
              Sign Up
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {effectiveMode === "signup" && (
            <div>
              <label
                htmlFor="auth-fullname"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Full Name
              </label>
              <div className="relative">
                <User className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-fullname"
                  type="text"
                  required
                  minLength={2}
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Carter"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-3 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Email Address
            </label>
            <div className="relative">
              <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={
                  modalRole === "ADMIN"
                    ? "admin@medico.health"
                    : modalRole === "DOCTOR"
                      ? "doctor@medico.health"
                      : "you@example.com"
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-3 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
              />
            </div>
          </div>

          {effectiveMode === "signup" && (
            <div>
              <label
                htmlFor="auth-phone"
                className="mb-1 block text-xs font-semibold text-slate-700"
              >
                Phone Number{" "}
                <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <div className="relative">
                <Phone className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="auth-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1-555-0101"
                  className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-3 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-password"
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Password
            </label>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                id="auth-password"
                type="password"
                required
                minLength={effectiveMode === "signup" ? 6 : 1}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={
                  effectiveMode === "signup"
                    ? "At least 6 characters"
                    : "Enter your password"
                }
                className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2.5 pl-9 pr-3 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E] disabled:opacity-50"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            {effectiveMode === "signin"
              ? `Sign In as ${modalRole.charAt(0) + modalRole.slice(1).toLowerCase()}`
              : "Create Patient Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
