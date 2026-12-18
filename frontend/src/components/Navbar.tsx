"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ChevronDown, LogOut, Menu, Settings, User, X } from "lucide-react";
import { useAuth } from "@/context/AuthContext";

const PATIENT_NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/doctors", label: "Find Doctors" },
  { href: "/#specialties", label: "Specialties" },
  { href: "/analyzer", label: "Report Analyzer" },
  { href: "/instant-doctor", label: "AI Doctor" },
  { href: "/dashboard", label: "Dashboard" },
];

export function MedicoLogo({
  portalLabel = "PATIENT PORTAL",
  href = "/",
}: {
  portalLabel?: string;
  href?: string;
}) {
  return (
    <Link href={href} className="group flex items-center gap-2.5">
      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#0D9488] to-[#0284C7] text-white shadow-sm transition group-hover:scale-105">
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
      <div className="flex flex-col leading-none">
        <span className="text-lg font-bold tracking-tight text-[#0F172A]">
          Medico
        </span>
        <span className="mt-0.5 text-[10px] font-semibold tracking-wide text-[#0D9488]">
          {portalLabel}
        </span>
      </div>
    </Link>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [adminMenuOpen, setAdminMenuOpen] = useState(false);
  const { user, openAuthModal, logout } = useAuth();

  const isDoctorUser = user?.role === "DOCTOR";
  const isAdminUser = user?.role === "ADMIN";
  const navLinks = isDoctorUser || isAdminUser ? [] : PATIENT_NAV_LINKS;

  const isLinkActive = (href: string) => {
    if (href === "/") return pathname === "/";
    if (href === "/doctor") return pathname === "/doctor";
    if (href === "/doctors") {
      return pathname === "/doctors" || pathname.startsWith("/doctors/");
    }
    if (href.startsWith("/#")) return false;
    return pathname.startsWith(href);
  };

  const handleLogout = () => {
    const wasStaff = isDoctorUser || isAdminUser;
    logout();
    if (wasStaff) {
      router.push("/");
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
        <MedicoLogo
          portalLabel={
            isAdminUser
              ? "ADMIN PORTAL"
              : isDoctorUser
                ? "DOCTOR PORTAL"
                : "PATIENT PORTAL"
          }
          href={isAdminUser ? "/admin" : isDoctorUser ? "/doctor" : "/"}
        />

        {/* Desktop navigation (Patient/Guest only; Doctor uses left sidebar) */}
        {navLinks.length > 0 && (
          <nav
            className="hidden items-center gap-1 lg:flex"
            aria-label="Main navigation"
          >
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`rounded-lg px-3 py-2 text-sm font-medium transition ${
                    active
                      ? "bg-teal-50 text-[#0D9488]"
                      : "text-slate-600 hover:bg-slate-50 hover:text-[#0F172A]"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </nav>
        )}

        {/* Right Auth & CTA */}
        <div className="flex items-center gap-2.5">
          {user ? (
            isAdminUser ? (
              <div className="relative hidden sm:block">
                <button
                  type="button"
                  onClick={() => setAdminMenuOpen((prev) => !prev)}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:border-teal-300"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0D9488] text-[10px] font-bold text-white">
                    {user.full_name.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[140px] truncate">{user.full_name}</span>
                  <ChevronDown className="h-3.5 w-3.5 text-slate-500" />
                </button>

                {adminMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-40"
                      onClick={() => setAdminMenuOpen(false)}
                    />
                    <div className="absolute right-0 z-50 mt-2 w-48 overflow-hidden rounded-xl border border-slate-200 bg-white py-1.5 shadow-lg">
                      <Link
                        href="/admin/settings"
                        onClick={() => setAdminMenuOpen(false)}
                        className="flex items-center gap-2.5 px-3.5 py-2 text-xs font-semibold text-[#0F172A] hover:bg-slate-50"
                      >
                        <Settings className="h-3.5 w-3.5 text-[#0D9488]" />
                        Settings &amp; Admins
                      </Link>
                      <button
                        type="button"
                        onClick={() => {
                          setAdminMenuOpen(false);
                          handleLogout();
                        }}
                        className="flex w-full items-center gap-2.5 px-3.5 py-2 text-left text-xs font-semibold text-rose-600 hover:bg-rose-50"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        Sign Out
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="hidden items-center gap-2 sm:flex">
                <Link
                  href={isDoctorUser ? "/doctor/profile" : "/dashboard"}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-[#0F172A] transition hover:border-teal-300"
                >
                  <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#0D9488] text-[10px] font-bold text-white">
                    {user.full_name.charAt(0).toUpperCase()}
                  </span>
                  <span className="max-w-[140px] truncate">{user.full_name}</span>
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-rose-600"
                  title="Sign out"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Sign Out
                </button>
              </div>
            )
          ) : (
            <div className="hidden items-center gap-2 sm:flex">
              <button
                type="button"
                onClick={() => openAuthModal({ mode: "signin" })}
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50"
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => openAuthModal({ mode: "signup" })}
                className="rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#0F766E]"
              >
                Sign Up
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            className="inline-flex items-center justify-center rounded-lg p-2 text-slate-700 hover:bg-slate-100 lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? (
              <X className="h-5 w-5" />
            ) : (
              <Menu className="h-5 w-5" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="border-t border-slate-200 bg-white px-4 py-3 lg:hidden">
          <nav className="flex flex-col gap-1">
            {navLinks.map((link) => {
              const active = isLinkActive(link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3.5 py-2.5 text-sm font-medium ${
                    active
                      ? "bg-teal-50 text-[#0D9488]"
                      : "text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}

            <div className="mt-2 border-t border-slate-100 pt-3">
              {user ? (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-xs font-semibold text-[#0F172A]">
                    <User className="h-4 w-4 text-[#0D9488]" />
                    {user.full_name}
                  </span>
                  <div className="flex items-center gap-2">
                    {isAdminUser && (
                      <Link
                        href="/admin/settings"
                        onClick={() => setMobileOpen(false)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#0F172A]"
                      >
                        <Settings className="h-3.5 w-3.5 text-[#0D9488]" />
                        Settings
                      </Link>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        setMobileOpen(false);
                        handleLogout();
                      }}
                      className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-rose-600"
                    >
                      Sign Out
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openAuthModal({ mode: "signin" });
                    }}
                    className="rounded-lg border border-slate-200 py-2 text-xs font-semibold text-[#0F172A]"
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      openAuthModal({ mode: "signup" });
                    }}
                    className="rounded-lg bg-[#0D9488] py-2 text-xs font-semibold text-white"
                  >
                    Sign Up
                  </button>
                </div>
              )}
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
