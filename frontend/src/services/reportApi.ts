import { UploadExtractionResponse } from "@/types/extraction";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

export function getPdfDownloadUrl(relativePathOrId: string): string {
  if (relativePathOrId.startsWith("http")) return relativePathOrId;
  if (relativePathOrId.startsWith("/")) return `${API_BASE_URL}${relativePathOrId}`;
  return `${API_BASE_URL}/api/v1/reports/${relativePathOrId}/download`;
}

export async function deleteReport(reportId: string): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/v1/reports/${reportId}`, {
    method: "DELETE",
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`Failed to delete report (${res.status})`);
  }
}

export function uploadMedicalReport(
  file: File,
  onProgress?: (percent: number) => void
): Promise<UploadExtractionResponse> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${API_BASE_URL}/api/v1/reports/upload`);

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };

    xhr.onload = () => {
      try {
        const data = JSON.parse(xhr.responseText);
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(data as UploadExtractionResponse);
        } else {
          reject(new Error(data.error || `Upload failed (${xhr.status})`));
        }
      } catch {
        reject(new Error(`Unexpected server response (${xhr.status})`));
      }
    };

    xhr.onerror = () => {
      reject(new Error("Network error while uploading report. Is the API running?"));
    };

    const formData = new FormData();
    formData.append("report", file);
    xhr.send(formData);
  });
}
