import Link from "next/link";
import {
  Activity,
  ArrowRight,
  FileCheck2,
  FileSearch,
  ShieldCheck,
  Sparkles,
} from "lucide-react";

const SUPPORTED_PANELS = [
  {
    code: "CBC",
    title: "Complete Blood Count",
    desc: "Hemoglobin, RBC, WBC, Platelets, MCV, Hematocrit & differential counts.",
    accent: "border-blue-200 bg-blue-50/60 text-blue-800",
  },
  {
    code: "LFT",
    title: "Liver Function Test",
    desc: "Bilirubin, SGOT (AST), SGPT (ALT), Alkaline Phosphatase, Albumin & Protein.",
    accent: "border-emerald-200 bg-emerald-50/60 text-emerald-800",
  },
  {
    code: "KFT",
    title: "Kidney Function Test",
    desc: "Creatinine, Blood Urea, BUN, Uric Acid, eGFR & Electrolytes.",
    accent: "border-cyan-200 bg-cyan-50/60 text-cyan-800",
  },
  {
    code: "LIPID",
    title: "Lipid Profile",
    desc: "Total Cholesterol, HDL, LDL, VLDL, Triglycerides & Cholesterol ratios.",
    accent: "border-indigo-200 bg-indigo-50/60 text-indigo-800",
  },
];

export default function HomePage() {
  return (
    <main>
      {/* Hero Section */}
      <section className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3.5 py-1 text-xs font-semibold text-blue-700">
              <Sparkles className="h-3.5 w-3.5" />
              Medico · AI Medical Assistance
            </div>

            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-slate-900 sm:mt-5 sm:text-5xl">
              Understand your lab reports in{" "}
              <span className="text-blue-600">clear, simple language.</span>
            </h1>

            <p className="mt-4 text-sm leading-relaxed text-slate-600 sm:text-lg">
              Upload your blood test report in PDF or image format. Medico
              extracts every test parameter, preserves your laboratory&apos;s
              printed reference ranges, and highlights values that need attention
              before you speak with your doctor.
            </p>

            <div className="mt-6 flex flex-col gap-3 sm:mt-8 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
              <Link
                href="/analyzer"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 sm:w-auto"
              >
                <FileSearch className="h-4 w-4" />
                Open Report Analyzer
                <ArrowRight className="h-4 w-4" />
              </Link>

              <a
                href="#supported-tests"
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-3.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 sm:w-auto"
              >
                View Supported Tests
              </a>
            </div>
          </div>

          {/* Trust highlights */}
          <div className="mt-12 grid gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <FileCheck2 className="h-6 w-6 text-blue-600" />
              <h2 className="mt-3 text-sm font-bold text-slate-900">
                Multi-Format Upload
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Supports digital PDFs, scanned PDFs, JPG, JPEG, and PNG lab
                reports with LiteParse &amp; OCRia-nano.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <Activity className="h-6 w-6 text-emerald-600" />
              <h2 className="mt-3 text-sm font-bold text-slate-900">
                Lab-Specific Reference Ranges
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Compares values strictly against the intervals printed on your
                report—never guesses or invents ranges.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
              <ShieldCheck className="h-6 w-6 text-blue-600" />
              <h2 className="mt-3 text-sm font-bold text-slate-900">
                Privacy &amp; Safety First
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                Strict file validation, private storage, and clear guidance to
                support informed doctor consultations.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Supported Tests */}
      <section
        id="supported-tests"
        className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900">
              Supported Laboratory Reports
            </h2>
            <p className="mt-1 text-sm text-slate-600">
              Automatic report classification and structured parameter extraction
              for core blood panels.
            </p>
          </div>
          <Link
            href="/analyzer"
            className="text-sm font-semibold text-blue-600 hover:text-blue-700"
          >
            Upload a report →
          </Link>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {SUPPORTED_PANELS.map((panel) => (
            <div
              key={panel.code}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <span
                className={`inline-block rounded-lg border px-2.5 py-0.5 text-xs font-bold ${panel.accent}`}
              >
                {panel.code}
              </span>
              <h3 className="mt-3 text-base font-bold text-slate-900">
                {panel.title}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                {panel.desc}
              </p>
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
