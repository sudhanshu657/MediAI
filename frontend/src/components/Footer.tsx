import React from "react";

export function Footer() {
  return (
    <footer className="mt-16 border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
        <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-xs leading-relaxed text-slate-700">
          <strong className="font-semibold text-slate-900">Medical Disclaimer:</strong>{" "}
          Medico (AI Medical Assistance) is a medical report understanding assistant,{" "}
          <strong>not</strong> a diagnostic device or a replacement for a qualified doctor.
          Always consult a licensed healthcare professional to interpret laboratory results.
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>© {new Date().getFullYear()} Medico · AI Medical Assistance</span>
          <span>Supports CBC, LFT, KFT &amp; Lipid Profile</span>
        </div>
      </div>
    </footer>
  );
}
