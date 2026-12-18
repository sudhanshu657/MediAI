import React from "react";
import Link from "next/link";
import { Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { MedicoLogo } from "@/components/Navbar";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-slate-50/70">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-4">
          {/* Brand column */}
          <div>
            <MedicoLogo />
            <p className="mt-4 max-w-xs text-sm leading-relaxed text-slate-600">
              Trusted medical appointments, digital health records, and AI-assisted
              care — making quality healthcare simple and accessible.
            </p>
            <div className="mt-4 space-y-2 text-xs text-slate-500">
              <p className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-[#0D9488]" />
                +1 (800) 555-0199
              </p>
              <p className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#0D9488]" />
                support@medico.health
              </p>
              <p className="flex items-center gap-2">
                <MapPin className="h-3.5 w-3.5 text-[#0D9488]" />
                New York, NY
              </p>
            </div>
          </div>

          {/* Patient Links */}
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">For Patients</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href="/" className="transition hover:text-[#0D9488]">
                  Home
                </Link>
              </li>
              <li>
                <Link href="/doctors" className="transition hover:text-[#0D9488]">
                  Find Doctors
                </Link>
              </li>
              <li>
                <Link href="/#specialties" className="transition hover:text-[#0D9488]">
                  Specialties
                </Link>
              </li>
              <li>
                <Link href="/dashboard" className="transition hover:text-[#0D9488]">
                  Patient Dashboard
                </Link>
              </li>
            </ul>
          </div>

          {/* AI Tools */}
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">AI Health Tools</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href="/analyzer" className="transition hover:text-[#0D9488]">
                  Lab Report Analyzer
                </Link>
              </li>
              <li>
                <Link href="/instant-doctor" className="transition hover:text-[#0D9488]">
                  Instant AI Doctor
                </Link>
              </li>
              <li>
                <Link
                  href="/instant-doctor/history"
                  className="transition hover:text-[#0D9488]"
                >
                  Consultation History
                </Link>
              </li>
            </ul>
          </div>

          {/* Company & Trust */}
          <div>
            <h3 className="text-sm font-semibold text-[#0F172A]">Support</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link href="/#why-choose-us" className="transition hover:text-[#0D9488]">
                  About Medico
                </Link>
              </li>
              <li>
                <Link href="/#testimonials" className="transition hover:text-[#0D9488]">
                  Patient Reviews
                </Link>
              </li>
              <li>
                <Link href="/doctor" className="transition hover:text-[#0D9488]">
                  Doctor Portal
                </Link>
              </li>
              <li>
                <Link href="/admin" className="transition hover:text-[#0D9488]">
                  Admin Portal
                </Link>
              </li>
              <li className="flex items-center gap-1.5 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-[#0D9488]" />
                Encrypted &amp; Privacy-First
              </li>
            </ul>
          </div>
        </div>

        {/* Disclaimer */}
        <div className="mt-10 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs leading-relaxed text-slate-700">
          <strong className="font-semibold text-[#0F172A]">Medical Disclaimer:</strong>{" "}
          Medico&apos;s AI Report Analyzer and Instant AI Doctor provide educational
          health guidance and are <strong>not</strong> a replacement for a licensed
          physician or emergency medical services.
        </div>

        <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-6 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} Medico. All rights reserved.</span>
          <div className="flex items-center gap-5">
            <span>Privacy Policy</span>
            <span>Terms of Service</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
