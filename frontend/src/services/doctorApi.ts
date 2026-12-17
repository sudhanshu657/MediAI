import { AUTH_TOKEN_KEY } from "@/context/AuthContext";
import type {
  AppointmentConsultType,
  AppointmentStatus,
  DoctorConsultType,
} from "@/services/saasApi";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function authHeaders(extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (typeof window !== "undefined") {
    const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") detail = data.detail;
    } catch {
      // keep default
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export interface DoctorAppointmentItem {
  id: number;
  appointment_code: string;
  patient_id: number;
  patient_name: string;
  patient_email: string;
  patient_phone: string | null;
  starts_at: string;
  ends_at: string;
  consultation_type: AppointmentConsultType;
  meeting_link: string | null;
  patient_brief: string | null;
  status: AppointmentStatus;
  payment_status: "UNPAID" | "PAID" | "REFUNDED";
  fee_amount: string | number;
  has_record: boolean;
}

export interface DoctorDashboardData {
  doctor_id: number;
  doctor_name: string;
  specialty_name: string;
  clinic_name: string;
  kpis: {
    todays_appointments: number;
    pending_requests: number;
    completed_visits: number;
    monthly_earnings: string | number;
  };
  todays_queue: DoctorAppointmentItem[];
}

export interface DoctorScheduleSlot {
  id?: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  slot_duration_mins: number;
  is_available: boolean;
}

export interface DoctorScheduleData {
  doctor_id: number;
  consultation_type: DoctorConsultType;
  schedules: DoctorScheduleSlot[];
}

export interface DoctorAppointmentsResponse {
  appointments: DoctorAppointmentItem[];
  video_count: number;
  in_clinic_count: number;
}

export interface DoctorMedicalRecord {
  id: number;
  appointment_id: number;
  diagnosis: string | null;
  prescription_notes: string | null;
  report_pdf_url: string | null;
  created_at: string;
}

export interface DoctorRecordContext {
  appointment: DoctorAppointmentItem;
  patient_gender: string | null;
  patient_dob: string | null;
  existing_record: DoctorMedicalRecord | null;
  previous_visits: DoctorAppointmentItem[];
}

export interface DoctorPayoutItem {
  id: number;
  appointment_code: string;
  patient_name: string;
  amount: string | number;
  payment_method: "CARD" | "UPI" | "NETBANKING" | "CASH";
  status: "SUCCESS" | "FAILED" | "REFUNDED";
  paid_at: string;
}

export interface DoctorProfileEarnings {
  doctor_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  specialty_name: string;
  clinic_name: string;
  clinic_address: string;
  qualifications: string;
  experience_years: number;
  consultation_fee: string | number;
  consultation_type: DoctorConsultType;
  bio: string | null;
  is_verified: boolean;
  rating_avg: string | number;
  total_reviews: number;
  total_earnings_ytd: string | number;
  pending_payout: string | number;
  recent_payouts: DoctorPayoutItem[];
}

export async function fetchDoctorDashboard(): Promise<DoctorDashboardData> {
  const res = await fetch(`${API_BASE_URL}/api/v1/doctor/dashboard`, {
    cache: "no-store",
    headers: authHeaders(),
  });
  return handleResponse<DoctorDashboardData>(res);
}

export async function fetchDoctorAppointments(
  status?: AppointmentStatus
): Promise<DoctorAppointmentsResponse> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const res = await fetch(`${API_BASE_URL}/api/v1/doctor/appointments${qs}`, {
    cache: "no-store",
    headers: authHeaders(),
  });
  return handleResponse<DoctorAppointmentsResponse>(res);
}

export async function updateDoctorAppointmentStatus(
  appointmentId: number,
  status: AppointmentStatus
): Promise<DoctorAppointmentItem> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/doctor/appointments/${appointmentId}/status`,
    {
      method: "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ status }),
    }
  );
  return handleResponse<DoctorAppointmentItem>(res);
}

export async function fetchDoctorSchedule(): Promise<DoctorScheduleData> {
  const res = await fetch(`${API_BASE_URL}/api/v1/doctor/schedule`, {
    cache: "no-store",
    headers: authHeaders(),
  });
  return handleResponse<DoctorScheduleData>(res);
}

export async function updateDoctorSchedule(payload: {
  consultation_type: DoctorConsultType;
  schedules: DoctorScheduleSlot[];
}): Promise<DoctorScheduleData> {
  const res = await fetch(`${API_BASE_URL}/api/v1/doctor/schedule`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return handleResponse<DoctorScheduleData>(res);
}

export async function fetchDoctorRecordContext(
  appointmentId: number
): Promise<DoctorRecordContext> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/doctor/appointments/${appointmentId}/record`,
    { cache: "no-store", headers: authHeaders() }
  );
  return handleResponse<DoctorRecordContext>(res);
}

export async function saveDoctorRecord(
  appointmentId: number,
  payload: {
    diagnosis: string;
    prescription_notes: string;
    report_pdf_url?: string | null;
  }
): Promise<DoctorMedicalRecord> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/doctor/appointments/${appointmentId}/record`,
    {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    }
  );
  return handleResponse<DoctorMedicalRecord>(res);
}

export async function fetchDoctorProfileEarnings(): Promise<DoctorProfileEarnings> {
  const res = await fetch(`${API_BASE_URL}/api/v1/doctor/profile-earnings`, {
    cache: "no-store",
    headers: authHeaders(),
  });
  return handleResponse<DoctorProfileEarnings>(res);
}

export async function updateDoctorProfile(payload: {
  qualifications: string;
  experience_years: number;
  consultation_fee: number;
  consultation_type: DoctorConsultType;
  bio?: string | null;
  phone?: string | null;
}): Promise<DoctorProfileEarnings> {
  const res = await fetch(`${API_BASE_URL}/api/v1/doctor/profile`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return handleResponse<DoctorProfileEarnings>(res);
}
