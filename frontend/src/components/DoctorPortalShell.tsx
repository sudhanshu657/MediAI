"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CalendarClock,
  FileText,
  LayoutDashboard,
  Loader2,
  Lock,
  Stethoscope,
  UserCog,
} from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const DOCTOR_NAV = [
  { href: "/doctor", label: "Dashboard", icon: LayoutDashboard, exact: true },
  {
    href: "/doctor/schedule",
    label: "Appointments & Schedule",
    icon: CalendarClock,
    exact: false,
  },
  {
    href: "/doctor/records",
    label: "Patient Records",
    icon: FileText,
    exact: false,
  },
  {
    href: "/doctor/profile",
    label: "Profile & Earnings",
    icon: UserCog,
    exact: false,
  },
];

export function DoctorPortalShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const { user, ready, openAuthModal, logout } = useAuth();

  useEffect(() => {
    if (!ready) return;
    if (!user) {
      openAuthModal({
        mode: "signin",
        role: "DOCTOR",
        reason:
          "Sign in with your Doctor account (e.g. oberoisudhanshu215@gmail.com).",
      });
    }
  }, [ready, user, openAuthModal]);

  return (
    <main className="min-h-screen bg-[#F8FAFC]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left Sidebar */}
          <aside className="min-w-0 lg:col-span-3">
            <div className="sticky top-24 space-y-4">
              <div className="rounded-2xl border border-teal-100 bg-gradient-to-br from-[#F0FDFA] to-white p-4">
                <div className="flex items-center gap-2 text-[#0D9488]">
                  <Stethoscope className="h-4.5 w-4.5" />
                  <span className="text-xs font-bold uppercase tracking-wider">
                    Doctor Portal
                  </span>
                </div>
                {user?.role === "DOCTOR" && (
                  <p className="mt-2 truncate text-sm font-bold text-[#0F172A]">
                    {user.full_name}
                  </p>
                )}
              </div>

              <nav
                className="flex gap-1.5 overflow-x-auto rounded-2xl border border-slate-200 bg-white p-3 shadow-xs lg:min-h-[420px] lg:flex-col lg:gap-2 lg:overflow-visible"
                aria-label="Doctor portal navigation"
              >
                {DOCTOR_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = item.exact
                    ? pathname === item.href
                    : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={`flex shrink-0 items-center gap-3 rounded-xl px-3.5 py-3.5 text-sm font-semibold transition ${
                        active
                          ? "bg-[#0D9488] text-white shadow-xs"
                          : "text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]"
                      }`}
                    >
                      <Icon className="h-4.5 w-4.5 shrink-0" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </div>
          </aside>

          {/* Main Content */}
          <div className="min-w-0 lg:col-span-9">
            {!ready ? (
              <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
                Checking doctor session...
              </div>
            ) : !user ? (
              <section className="rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-xs">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-[#0D9488]">
                  <Lock className="h-6 w-6" />
                </div>
                <h2 className="mt-4 text-lg font-bold text-[#0F172A]">
                  Doctor Sign-In Required
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
                  Sign in with your doctor credentials to view today&apos;s
                  patient queue, manage your schedule, and write prescriptions.
                </p>
                <button
                  type="button"
                  onClick={() =>
                    openAuthModal({
                      mode: "signin",
                      role: "DOCTOR",
                      reason:
                        "Sign in with your Doctor account (oberoisudhanshu215@gmail.com).",
                    })
                  }
                  className="mt-6 rounded-lg bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F766E]"
                >
                  Doctor Sign In
                </button>
              </section>
            ) : user.role !== "DOCTOR" ? (
              <section className="rounded-2xl border border-amber-200 bg-white p-10 text-center shadow-xs">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Signed in as {user.role} ({user.email})
                </h2>
                <p className="mx-auto mt-1.5 max-w-md text-sm text-slate-500">
                  This area is restricted to Doctor accounts. Sign out and sign
                  in with your Doctor credentials to continue.
                </p>
                <div className="mt-6 flex justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      logout();
                      openAuthModal({
                        mode: "signin",
                        reason:
                          "Sign in with your Doctor account (oberoisudhanshu215@gmail.com).",
                      });
                    }}
                    className="rounded-lg bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F766E]"
                  >
                    Switch to Doctor Account
                  </button>
                  <Link
                    href="/dashboard"
                    className="rounded-lg border border-slate-200 px-5 py-2.5 text-sm font-semibold text-[#0F172A] hover:bg-slate-50"
                  >
                    Go to Patient Dashboard
                  </Link>
                </div>
              </section>
            ) : (
              children
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
