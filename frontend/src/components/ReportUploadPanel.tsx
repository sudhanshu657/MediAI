"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  Apple,
  CheckCircle2,
  Download,
  HeartPulse,
  History,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Trash2,
  UploadCloud,
} from "lucide-react";
import {
  deleteReport,
  getPdfDownloadUrl,
  uploadMedicalReport,
} from "@/services/reportApi";
import { ParameterStatus, UploadExtractionResponse } from "@/types/extraction";

const ALLOWED_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/jpg",
  "image/png",
];
const MAX_SIZE_BYTES = 10 * 1024 * 1024;
const HISTORY_STORAGE_KEY = "medico_report_history_v1";

function StatusBadge({ status }: { status: ParameterStatus }) {
  const styles: Record<ParameterStatus, string> = {
    normal: "bg-emerald-50 text-emerald-700 border-emerald-300",
    low: "bg-amber-50 text-amber-800 border-amber-300",
    high: "bg-rose-50 text-rose-700 border-rose-300",
    review_required: "bg-slate-100 text-slate-700 border-slate-300",
  };

  const labels: Record<ParameterStatus, string> = {
    normal: "Normal",
    low: "Low",
    high: "High",
    review_required: "Review Required",
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      {labels[status]}
    </span>
  );
}

export function ReportUploadPanel() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [progress, setProgress] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<UploadExtractionResponse | null>(null);
  const [history, setHistory] = useState<UploadExtractionResponse[]>([]);
  const [activeTab, setActiveTab] = useState<"table" | "explanations">(
    "table"
  );

  useEffect(() => {
    try {
      const saved = localStorage.getItem(HISTORY_STORAGE_KEY);
      if (saved) setHistory(JSON.parse(saved) as UploadExtractionResponse[]);
    } catch {
      // Ignore storage errors
    }
  }, []);

  async function handleFile(file: File) {
    setError(null);
    setResult(null);
    setSelectedFile(file);

    if (!ALLOWED_TYPES.includes(file.type.toLowerCase())) {
      setError(
        "Unsupported file format. Please upload a PDF, JPG, JPEG, or PNG file."
      );
      return;
    }

    if (file.size > MAX_SIZE_BYTES) {
      setError("File exceeds the 10 MB size limit.");
      return;
    }

    setLoading(true);
    setProgress(0);
    try {
      const response = await uploadMedicalReport(file, setProgress);
      setResult(response);
      setActiveTab(
        response.extraction.parameters.length > 0 ? "table" : "explanations"
      );

      setHistory((prev) => {
        const updated = [
          response,
          ...prev.filter((item) => item.upload.fileId !== response.upload.fileId),
        ].slice(0, 5);
        try {
          localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
        } catch {
          // Ignore quota errors
        }
        return updated;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to process report.");
    } finally {
      setLoading(false);
    }
  }

  function resetUpload() {
    setSelectedFile(null);
    setResult(null);
    setError(null);
    setProgress(0);
    if (inputRef.current) inputRef.current.value = "";
  }

  async function handleDeleteReport(fileId: string) {
    try {
      await deleteReport(fileId);
    } catch {
      // Remove from local history even if backend was restarted
    }
    setHistory((prev) => {
      const updated = prev.filter((item) => item.upload.fileId !== fileId);
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage errors
      }
      return updated;
    });
    if (result?.upload.fileId === fileId) {
      resetUpload();
    }
  }

  const counts = result
    ? result.extraction.parameters.reduce(
        (acc, p) => {
          acc[p.status] += 1;
          return acc;
        },
        { normal: 0, low: 0, high: 0, review_required: 0 }
      )
    : null;

  return (
    <div className="space-y-6">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragActive(true);
        }}
        onDragLeave={() => setDragActive(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragActive(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void handleFile(file);
        }}
        onClick={() => inputRef.current?.click()}
        className={`cursor-pointer rounded-2xl border-2 border-dashed p-6 text-center shadow-xs transition sm:p-10 ${
          dragActive
            ? "border-blue-600 bg-blue-50"
            : "border-slate-300 bg-white hover:border-blue-500 hover:bg-slate-50/80"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept=".pdf,.jpg,.jpeg,.png"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) void handleFile(file);
          }}
        />
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 sm:h-14 sm:w-14">
          <UploadCloud className="h-6 w-6 sm:h-7 sm:w-7" />
        </div>
        <h2 className="mt-3 text-base font-bold text-slate-900 sm:mt-4 sm:text-lg">
          Drop your medical report here, or tap to browse
        </h2>
        <p className="mt-1 text-xs text-slate-600 sm:text-sm">
          Accepted formats:{" "}
          <strong className="text-slate-800">PDF, JPG, JPEG, PNG</strong> · Max
          size 10 MB
        </p>

        {selectedFile && !loading && (
          <p className="mt-3 inline-flex max-w-full items-center gap-2 break-all rounded-lg bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
            Selected: {selectedFile.name} (
            {(selectedFile.size / 1024).toFixed(1)} KB)
          </p>
        )}
      </div>

      {loading && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50 p-5">
          <div className="flex items-center gap-3 text-sm font-semibold text-blue-900">
            <Loader2 className="h-4 w-4 animate-spin text-blue-600" />
            <span>
              {progress < 100
                ? `Uploading report (${progress}%)...`
                : "Parsing, validating & generating plain-language explanations..."}
            </span>
          </div>
          <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-blue-100">
            <div
              className="h-full rounded-full bg-blue-600 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {error && (
        <div className="flex items-start justify-between gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-4 text-sm font-medium text-rose-900">
          <div className="flex items-start gap-3">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
          <button
            type="button"
            onClick={resetUpload}
            className="shrink-0 rounded-lg border border-rose-300 bg-white px-2.5 py-1 text-xs font-semibold text-rose-800 hover:bg-rose-100"
          >
            Try Again
          </button>
        </div>
      )}

      {result && counts && (
        <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:space-y-6 sm:p-6">
          <div className="flex flex-col justify-between gap-4 border-b border-slate-200 pb-4 sm:flex-row sm:items-center">
            <div className="flex min-w-0 items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-600" />
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-bold text-slate-900 sm:text-lg">
                    Detected Report: {result.extraction.report_type}
                  </span>
                  <span className="rounded-md border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
                    Confidence{" "}
                    {Math.round(result.extraction.overall_confidence * 100)}%
                  </span>
                </div>
                <p className="mt-1 break-all text-xs text-slate-600">
                  File: {result.upload.originalFilename} · Parser:{" "}
                  {result.extraction.metadata.parser_used} (
                  {result.extraction.metadata.ocr_backend}) · Pages:{" "}
                  {result.extraction.metadata.page_count}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={getPdfDownloadUrl(
                  result.upload.pdfDownloadUrl || result.upload.fileId
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700 sm:flex-initial sm:py-1.5"
              >
                <Download className="h-3.5 w-3.5" />
                Download PDF
              </a>
              <button
                type="button"
                onClick={resetUpload}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 sm:py-1.5"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                New
              </button>
              <button
                type="button"
                onClick={() => void handleDeleteReport(result.upload.fileId)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100 sm:py-1.5"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </div>
          </div>

          {result.extraction.metadata.warnings.length > 0 && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-900">
              {result.extraction.metadata.warnings.map((w, i) => (
                <p key={i}>{w}</p>
              ))}
            </div>
          )}

          {/* Summary Count Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
              <div className="text-xs font-semibold text-emerald-800">Normal</div>
              <div className="mt-1 text-2xl font-bold text-emerald-900">
                {counts.normal}
              </div>
            </div>
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3">
              <div className="text-xs font-semibold text-amber-800">Low</div>
              <div className="mt-1 text-2xl font-bold text-amber-900">
                {counts.low}
              </div>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3">
              <div className="text-xs font-semibold text-rose-800">High</div>
              <div className="mt-1 text-2xl font-bold text-rose-900">
                {counts.high}
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-100 p-3">
              <div className="text-xs font-semibold text-slate-700">
                Review Required
              </div>
              <div className="mt-1 text-2xl font-bold text-slate-900">
                {counts.review_required}
              </div>
            </div>
          </div>

          {/* View Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
            <button
              type="button"
              onClick={() => setActiveTab("table")}
              className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "table"
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              Parameters ({result.extraction.parameters.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("explanations")}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === "explanations"
                  ? "border-blue-600 bg-blue-50 text-blue-700"
                  : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              Health Summary
            </button>
          </div>

          {activeTab === "explanations" ? (
            <div className="space-y-4">
              {result.extraction.explanation ? (
                <>
                  {result.extraction.explanation.human_summary ? (
                    <div className="grid gap-4 md:grid-cols-3">
                      <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-slate-800">
                        <div className="flex items-center gap-2 font-bold text-blue-900">
                          <HeartPulse className="h-4 w-4 text-blue-600" />
                          What Your Report Shows
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-700">
                          {result.extraction.explanation.human_summary.summary_paragraph}
                        </p>
                      </div>

                      <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm text-slate-800">
                        <div className="flex items-center gap-2 font-bold text-amber-900">
                          <ShieldAlert className="h-4 w-4 text-amber-600" />
                          Precautions
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-700">
                          {result.extraction.explanation.human_summary.precautions_paragraph}
                        </p>
                      </div>

                      <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-sm text-slate-800">
                        <div className="flex items-center gap-2 font-bold text-emerald-900">
                          <Apple className="h-4 w-4 text-emerald-600" />
                          What You Can Eat
                        </div>
                        <p className="mt-2 text-xs leading-relaxed text-slate-700">
                          {result.extraction.explanation.human_summary.diet_paragraph}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 text-sm text-slate-800">
                      <p className="font-semibold text-blue-900">Summary Overview</p>
                      <p className="mt-1">{result.extraction.explanation.overview}</p>
                    </div>
                  )}

                  {result.extraction.explanation.parameter_explanations.map(
                    (exp, idx) => (
                      <div
                        key={`${exp.parameter_name}-${idx}`}
                        className="rounded-xl border border-slate-200 bg-white p-4"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold text-slate-900">
                            {exp.parameter_name}
                          </h3>
                          <StatusBadge status={exp.status} />
                        </div>
                        <p className="mt-2 text-xs text-slate-700">
                          <strong>What it measures:</strong> {exp.what_it_measures}
                        </p>
                        <p className="mt-1 text-xs text-slate-700">
                          <strong>Result meaning:</strong> {exp.result_meaning}
                        </p>
                        {exp.questions_for_doctor.length > 0 && (
                          <div className="mt-2 rounded-lg bg-slate-50 p-2.5 text-xs text-slate-700">
                            <strong className="text-slate-900">
                              Questions to ask your doctor:
                            </strong>
                            <ul className="mt-1 list-disc pl-4">
                              {exp.questions_for_doctor.map((q, qi) => (
                                <li key={qi}>{q}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )
                  )}
                </>
              ) : (
                <p className="text-sm text-slate-500">
                  No explanations generated for this report.
                </p>
              )}
            </div>
          ) : (
            <div>
              {result.extraction.parameters.length === 0 ? (
                <p className="py-8 text-center text-sm text-slate-500">
                  No structured lab parameters matched in this document.
                </p>
              ) : (
                <>
                  {/* Mobile Card View */}
                  <div className="space-y-3 md:hidden">
                    {result.extraction.parameters.map((param, idx) => (
                      <div
                        key={`mob-${param.name}-${idx}`}
                        className="rounded-xl border border-slate-200 bg-slate-50/60 p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-bold text-slate-900">
                            {param.name}
                          </span>
                          <StatusBadge status={param.status} />
                        </div>
                        <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
                          <div>
                            <span className="text-slate-500">Value: </span>
                            <span className="font-semibold text-slate-900">
                              {param.raw_value} {param.unit || ""}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-500">Confidence: </span>
                            <span className="font-medium text-slate-700">
                              {Math.round(param.confidence * 100)}%
                            </span>
                          </div>
                          <div className="col-span-2">
                            <span className="text-slate-500">Lab Range: </span>
                            <span className="text-slate-800">
                              {param.reference_range?.raw_text || "Not printed"}
                            </span>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop Table View */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase text-slate-600">
                        <tr>
                          <th className="px-3 py-3">Parameter</th>
                          <th className="px-3 py-3">Value</th>
                          <th className="px-3 py-3">Unit</th>
                          <th className="px-3 py-3">Lab Reference Range</th>
                          <th className="px-3 py-3">Status</th>
                          <th className="px-3 py-3">Confidence</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {result.extraction.parameters.map((param, idx) => (
                          <tr
                            key={`${param.name}-${idx}`}
                            className="hover:bg-slate-50/70"
                          >
                            <td className="px-3 py-3 font-semibold text-slate-900">
                              {param.name}
                            </td>
                            <td className="px-3 py-3 font-medium text-slate-900">
                              {param.raw_value}
                            </td>
                            <td className="px-3 py-3 text-slate-700">
                              {param.unit || "—"}
                            </td>
                            <td className="px-3 py-3 text-slate-700">
                              {param.reference_range?.raw_text || "Not printed"}
                            </td>
                            <td className="px-3 py-3">
                              <StatusBadge status={param.status} />
                            </td>
                            <td className="px-3 py-3 font-medium text-slate-600">
                              {Math.round(param.confidence * 100)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Recent Report History */}
      {history.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
          <div className="mb-3 flex items-center gap-2 text-sm font-bold text-slate-900">
            <History className="h-4 w-4 text-blue-600" />
            Recent Analyzed Reports
          </div>
          <div className="divide-y divide-slate-100">
            {history.map((item) => (
              <div
                key={item.upload.fileId}
                className="flex flex-col justify-between gap-2.5 py-3 text-xs sm:flex-row sm:items-center"
              >
                <div className="min-w-0 flex-1 break-all">
                  <span className="font-semibold text-slate-900">
                    {item.upload.originalFilename}
                  </span>{" "}
                  <span className="text-slate-500">
                    · {item.extraction.report_type} ·{" "}
                    {item.extraction.parameters.length} parameters
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setResult(item);
                      setActiveTab("table");
                    }}
                    className="rounded-md border border-slate-300 px-3 py-1.5 font-semibold text-slate-700 hover:bg-slate-50 sm:py-1"
                  >
                    View
                  </button>
                  <a
                    href={getPdfDownloadUrl(
                      item.upload.pdfDownloadUrl || item.upload.fileId
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-md border border-emerald-300 bg-emerald-50 px-3 py-1.5 font-semibold text-emerald-700 hover:bg-emerald-100 sm:py-1"
                  >
                    PDF
                  </a>
                  <button
                    type="button"
                    onClick={() => void handleDeleteReport(item.upload.fileId)}
                    className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-3 py-1.5 font-semibold text-rose-700 hover:bg-rose-100 sm:py-1"
                    aria-label={`Delete ${item.upload.originalFilename}`}
                  >
                    <Trash2 className="h-3 w-3" />
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
