import { FileImage, FileText, ScanLine } from "lucide-react";
import { ReportUploadPanel } from "@/components/ReportUploadPanel";

const FORMATS = [
  {
    label: "Digital PDF",
    ext: ".pdf",
    detail: "Lab-generated PDF reports",
    icon: FileText,
    color: "text-blue-600 bg-blue-50 border-blue-200",
  },
  {
    label: "Scanned PDF",
    ext: ".pdf",
    detail: "OCRia-nano text & table extraction",
    icon: ScanLine,
    color: "text-emerald-600 bg-emerald-50 border-emerald-200",
  },
  {
    label: "Photo / Image",
    ext: ".jpg · .jpeg · .png",
    detail: "Clear smartphone photos or scans",
    icon: FileImage,
    color: "text-indigo-600 bg-indigo-50 border-indigo-200",
  },
];

export default function AnalyzerPage() {
  return (
    <main className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
      <header className="mb-6 sm:mb-8">
        <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
          Medico Report Analyzer
        </span>
        <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          Upload Your Medical Report
        </h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600">
          Upload your laboratory report in any supported format below. Medico
          will automatically detect the report type, extract test values with
          units, and compare them against the reference ranges printed on your
          document.
        </p>
      </header>

      {/* Supported Formats Strip */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        {FORMATS.map((fmt) => {
          const Icon = fmt.icon;
          return (
            <div
              key={fmt.label}
              className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs"
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${fmt.color}`}
              >
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-bold text-slate-900">
                    {fmt.label}
                  </span>
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                    {fmt.ext}
                  </span>
                </div>
                <p className="text-xs text-slate-500">{fmt.detail}</p>
              </div>
            </div>
          );
        })}
      </div>

      <ReportUploadPanel />
    </main>
  );
}
