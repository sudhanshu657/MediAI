"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Loader2,
  Shield,
  Sparkles,
  UserPlus,
  X,
} from "lucide-react";
import { AdminPortalShell } from "@/components/AdminPortalShell";
import { useAuth } from "@/context/AuthContext";
import {
  type AdminUserAccount,
  createAdminUser,
  fetchAdminUsers,
  updateAdminUserStatus,
} from "@/services/adminApi";

function generateRandomPassword() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789@#$";
  let out = "Adm";
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function AdminSettingsInner() {
  const { user } = useAuth();
  const [admins, setAdmins] = useState<AdminUserAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [issuedAdmin, setIssuedAdmin] = useState<{
    name: string;
    email: string;
    password: string;
  } | null>(null);

  const loadAdmins = useCallback(async () => {
    if (!user || user.role !== "ADMIN") return;
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAdminUsers();
      setAdmins(list);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load admin accounts."
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAdmins();
  }, [loadAdmins]);

  const handleCreateAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIssuedAdmin(null);

    if (password !== confirmPassword) {
      setError("Password and confirm password do not match.");
      return;
    }

    setSubmitting(true);
    try {
      const created = await createAdminUser({
        full_name: fullName,
        email,
        phone: phone.trim() || undefined,
        password,
      });
      setIssuedAdmin({
        name: created.full_name,
        email: created.email,
        password,
      });
      setModalOpen(false);
      setFullName("");
      setEmail("");
      setPhone("");
      setPassword("");
      setConfirmPassword("");
      await loadAdmins();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not create admin account."
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleStatus = async (item: AdminUserAccount) => {
    setError(null);
    try {
      await updateAdminUserStatus(item.id, !item.is_active);
      await loadAdmins();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update admin status."
      );
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Admin Portal /{" "}
            <span className="font-semibold text-[#0F172A]">
              Settings &amp; Admin Access
            </span>
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A]">
            Admin Accounts &amp; Settings
          </h1>
          <p className="mt-0.5 text-xs text-slate-500">
            Create additional Admin accounts and manage portal access.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setError(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E]"
        >
          <UserPlus className="h-4 w-4" />
          Create New Admin
        </button>
      </header>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {issuedAdmin && (
        <div className="rounded-2xl border border-teal-200 bg-teal-50/70 p-4 text-xs text-[#0F172A]">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="flex items-center gap-1.5 font-bold text-[#0D9488]">
              <CheckCircle2 className="h-4 w-4" />
              Admin Account Created for {issuedAdmin.name}
            </p>
            <button
              type="button"
              onClick={() =>
                navigator.clipboard?.writeText(
                  `Email: ${issuedAdmin.email}\nPassword: ${issuedAdmin.password}`
                )
              }
              className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#0D9488]"
            >
              <Copy className="h-3 w-3" />
              Copy Credentials
            </button>
          </div>
          <p className="mt-1.5 font-mono text-[11px]">
            Email: <strong>{issuedAdmin.email}</strong> &nbsp;|&nbsp; Password:{" "}
            <strong>{issuedAdmin.password}</strong>
          </p>
        </div>
      )}

      <section className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex items-center gap-2 border-b border-slate-100 px-5 py-4">
          <Shield className="h-4 w-4 text-[#0284C7]" />
          <h2 className="text-sm font-bold text-[#0F172A]">
            Authorized Admin Accounts ({admins.length})
          </h2>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16 text-xs text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0D9488]" />
            Loading admins...
          </div>
        ) : (
          <table className="w-full min-w-[540px] text-left text-xs">
            <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-5 py-3">Name</th>
                <th className="px-4 py-3">Email</th>
                <th className="px-4 py-3">Phone</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-5 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {admins.map((a) => {
                const isSelf = a.id === user?.id;
                return (
                  <tr key={a.id} className="hover:bg-slate-50/60">
                    <td className="px-5 py-3.5 font-bold text-[#0F172A]">
                      {a.full_name}{" "}
                      {isSelf && (
                        <span className="ml-1 rounded-full bg-sky-50 px-2 py-0.5 text-[10px] font-semibold text-[#0284C7]">
                          You
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-600">{a.email}</td>
                    <td className="px-4 py-3.5 text-slate-500">
                      {a.phone || "—"}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                          a.is_active
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-rose-50 text-rose-700"
                        }`}
                      >
                        {a.is_active ? "Active" : "Inactive"}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {isSelf ? (
                        <span className="text-[11px] text-slate-400">
                          Current session
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(a)}
                          className="rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-50"
                        >
                          {a.is_active ? "Deactivate" : "Activate"}
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0"
            onClick={() => setModalOpen(false)}
            aria-hidden="true"
          />
          <form
            onSubmit={handleCreateAdmin}
            className="relative z-10 w-full max-w-md space-y-3.5 rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close"
            >
              <X className="h-5 w-5" />
            </button>

            <h3 className="text-base font-bold text-[#0F172A]">
              Create New Admin Account
            </h3>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Full Name
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Operations Admin"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Admin Email
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="ops@medico.health"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Phone <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <input
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+1-555-0199"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-semibold text-slate-700">
                  Password
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const p = generateRandomPassword();
                    setPassword(p);
                    setConfirmPassword(p);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#0284C7] hover:underline"
                >
                  <Sparkles className="h-3 w-3" />
                  Generate
                </button>
              </div>
              <input
                type="text"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Confirm Password
              </label>
              <input
                type="password"
                required
                minLength={6}
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-[#0D9488]"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-[#0D9488] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F766E] disabled:opacity-50"
              >
                {submitting ? "Creating..." : "Create Admin"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

export default function AdminSettingsPage() {
  return (
    <AdminPortalShell>
      <AdminSettingsInner />
    </AdminPortalShell>
  );
}
