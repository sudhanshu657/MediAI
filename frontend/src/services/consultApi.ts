const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

const PATIENT_ID_KEY = "medico_patient_id_v1";
const CONSENT_KEY = "medico_instant_doctor_consent_v1";

export interface Doctor {
  id: number;
  name: string;
  specialty: string;
  image_url: string;
  voice: string;
}

export interface ConsultMessage {
  id: number;
  role: "patient" | "doctor";
  text: string;
  created_at: string;
}

export interface ConsultationSummary {
  id: string;
  patient_id: string;
  doctor_id: number;
  doctor_name: string;
  doctor_specialty: string;
  doctor_image_url: string;
  status: "active" | "completed" | "escalated";
  started_at: string;
  ended_at: string | null;
}

export interface ConsultTurnResult {
  emergency: boolean;
  message: string | null;
  patientText: string;
  reply: string;
  audio: string | null;
}

export interface ConsultationReportData {
  chiefComplaint: string;
  symptoms: string[];
  duration: string;
  relevantHistory: string;
  possibleCauses: string[];
  adviceGiven: string[];
  redFlagsToWatch: string[];
  recommendedFollowUp: string;
  urgency: "low" | "medium" | "high";
  disclaimer: string;
}

export function getOrCreatePatientId(): string {
  if (typeof window === "undefined") return "guest-patient";
  let id = localStorage.getItem(PATIENT_ID_KEY);
  if (!id) {
    id =
      typeof crypto !== "undefined" && crypto.randomUUID
        ? crypto.randomUUID()
        : `patient-${Date.now()}`;
    localStorage.setItem(PATIENT_ID_KEY, id);
  }
  return id;
}

export function hasGivenConsent(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(CONSENT_KEY) === "accepted";
}

export function saveConsent(): void {
  if (typeof window !== "undefined") {
    localStorage.setItem(CONSENT_KEY, "accepted");
  }
}

export async function fetchDoctors(): Promise<Doctor[]> {
  const res = await fetch(`${API_BASE_URL}/doctors`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Failed to load doctors (${res.status})`);
  return (await res.json()) as Doctor[];
}

export async function startConsultation(
  doctorId: number,
  patientId: string
): Promise<{ id: string }> {
  const res = await fetch(`${API_BASE_URL}/consult/start`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ doctor_id: doctorId, patient_id: patientId }),
  });
  if (!res.ok) throw new Error(`Could not start consultation (${res.status})`);
  return (await res.json()) as { id: string };
}

export async function sendConsultTurn(
  consultId: string,
  payload: { audio?: Blob; text?: string }
): Promise<ConsultTurnResult> {
  const formData = new FormData();
  if (payload.audio) {
    formData.append("audio", payload.audio, "recording.webm");
  }
  if (payload.text) {
    formData.append("text", payload.text);
  }

  const res = await fetch(`${API_BASE_URL}/consult/${consultId}/turn`, {
    method: "POST",
    body: formData,
  });
  if (!res.ok) {
    let detail = `Consultation turn failed (${res.status})`;
    try {
      const err = await res.json();
      if (err?.detail) detail = err.detail;
    } catch {
      // ignore
    }
    throw new Error(detail);
  }
  return (await res.json()) as ConsultTurnResult;
}

export async function endConsultation(
  consultId: string
): Promise<{ consultation_id: string; status: string; report: ConsultationReportData }> {
  const res = await fetch(`${API_BASE_URL}/consult/${consultId}/end`, {
    method: "POST",
  });
  if (!res.ok) throw new Error(`Could not end consultation (${res.status})`);
  return (await res.json()) as {
    consultation_id: string;
    status: string;
    report: ConsultationReportData;
  };
}

export async function fetchConsultHistory(consultId: string): Promise<{
  consultation: ConsultationSummary;
  messages: ConsultMessage[];
}> {
  const res = await fetch(`${API_BASE_URL}/consult/${consultId}/history`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Could not load consultation (${res.status})`);
  return (await res.json()) as {
    consultation: ConsultationSummary;
    messages: ConsultMessage[];
  };
}

export async function fetchConsultReport(consultId: string): Promise<{
  consultation_id: string;
  report: ConsultationReportData;
  created_at: string;
}> {
  const res = await fetch(`${API_BASE_URL}/consult/${consultId}/report`, {
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Report not found (${res.status})`);
  return (await res.json()) as {
    consultation_id: string;
    report: ConsultationReportData;
    created_at: string;
  };
}

export async function fetchPatientConsultations(
  patientId: string
): Promise<ConsultationSummary[]> {
  const res = await fetch(
    `${API_BASE_URL}/patients/${encodeURIComponent(patientId)}/consultations`,
    { cache: "no-store" }
  );
  if (!res.ok) throw new Error(`Failed to load history (${res.status})`);
  return (await res.json()) as ConsultationSummary[];
}

export function getConsultReportPdfUrl(consultId: string): string {
  return `${API_BASE_URL}/consult/${consultId}/report/pdf`;
}
