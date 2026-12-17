import { AUTH_TOKEN_KEY } from "@/context/AuthContext";

const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function authHeaders(extra?: Record<string, string>): HeadersInit {
  const headers: Record<string, string> = { ...(extra ?? {}) };
  if (typeof window !== "undefined") {
    const token = window.localStorage.getItem(AUTH_TOKEN_KEY);
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }
  }
  return headers;
}

export type DoctorConsultType = "IN_CLINIC" | "VIDEO" | "BOTH";
export type AppointmentConsultType = "IN_CLINIC" | "VIDEO";
export type AppointmentStatus =
  | "PENDING"
  | "CONFIRMED"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

export interface ApiSpecialty {
  id: number;
  name: string;
  description: string | null;
  icon_url: string | null;
  doctor_count: number;
}

export interface ApiClinicSummary {
  id: number;
  name: string;
  address: string;
  city: string;
  phone: string | null;
}

export interface ApiReview {
  id: number;
  appointment_id: number;
  patient_name: string;
  doctor_id: number;
  rating: number;
  comment: string | null;
  is_featured: boolean;
  created_at: string;
}

export interface ApiDoctorListItem {
  id: number;
  user_id: number;
  full_name: string;
  specialty_id: number;
  specialty_name: string;
  qualifications: string;
  experience_years: number;
  consultation_fee: string | number;
  consultation_type: DoctorConsultType;
  is_verified: boolean;
  rating_avg: string | number;
  total_reviews: number;
  profile_pic_url: string | null;
  clinic: ApiClinicSummary;
}

export interface ApiDoctorDetail extends ApiDoctorListItem {
  bio: string | null;
  reviews: ApiReview[];
}

export interface ApiSlotItem {
  label: string;
  starts_at: string;
  ends_at: string;
  available: boolean;
}

export interface ApiDoctorSlotsResponse {
  doctor_id: number;
  date: string;
  slot_duration_mins: number;
  morning: ApiSlotItem[];
  afternoon: ApiSlotItem[];
  evening: ApiSlotItem[];
}

export interface ApiAppointment {
  id: number;
  appointment_code: string;
  patient_id: number;
  doctor_id: number;
  doctor_name: string;
  specialty_name: string;
  doctor_image_url: string | null;
  clinic_name: string;
  clinic_city: string;
  starts_at: string;
  ends_at: string;
  consultation_type: AppointmentConsultType;
  meeting_link: string | null;
  patient_brief: string | null;
  status: AppointmentStatus;
  payment_status: "UNPAID" | "PAID" | "REFUNDED";
  fee_amount: string | number;
  created_at: string;
}

export interface ApiMedicalRecord {
  id: number;
  appointment_id: number;
  doctor_name: string;
  diagnosis: string | null;
  prescription_notes: string | null;
  report_pdf_url: string | null;
  created_at: string;
}

export interface ApiDashboardResponse {
  patient_id: number;
  patient_name: string;
  kpis: {
    upcoming_visits: number;
    total_consultations: number;
    total_reports: number;
    next_appointment_at: string | null;
  };
  upcoming_appointments: ApiAppointment[];
  recent_records: ApiMedicalRecord[];
}

export interface ApiTestimonial {
  id: number;
  patient_name: string;
  doctor_name: string;
  specialty_name: string;
  rating: number;
  comment: string | null;
  created_at: string;
}

export interface DoctorFilterParams {
  q?: string;
  specialty_id?: number;
  consultation_type?: DoctorConsultType;
  min_rating?: number;
  min_experience?: number;
  sort?: "rating" | "fee_asc" | "experience";
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") detail = data.detail;
    } catch {
      // keep default message
    }
    throw new Error(detail);
  }
  return res.json() as Promise<T>;
}

export async function fetchSpecialties(): Promise<ApiSpecialty[]> {
  const res = await fetch(`${API_BASE_URL}/api/v1/saas/specialties`, {
    cache: "no-store",
  });
  return handleResponse<ApiSpecialty[]>(res);
}

export async function fetchDoctors(
  params: DoctorFilterParams = {}
): Promise<ApiDoctorListItem[]> {
  const search = new URLSearchParams();
  if (params.q?.trim()) search.set("q", params.q.trim());
  if (params.specialty_id) search.set("specialty_id", String(params.specialty_id));
  if (params.consultation_type)
    search.set("consultation_type", params.consultation_type);
  if (params.min_rating && params.min_rating > 0)
    search.set("min_rating", String(params.min_rating));
  if (params.min_experience && params.min_experience > 0)
    search.set("min_experience", String(params.min_experience));
  if (params.sort) search.set("sort", params.sort);

  const qs = search.toString();
  const res = await fetch(
    `${API_BASE_URL}/api/v1/saas/doctors${qs ? `?${qs}` : ""}`,
    { cache: "no-store" }
  );
  return handleResponse<ApiDoctorListItem[]>(res);
}

export async function fetchDoctorDetail(id: number): Promise<ApiDoctorDetail> {
  const res = await fetch(`${API_BASE_URL}/api/v1/saas/doctors/${id}`, {
    cache: "no-store",
  });
  return handleResponse<ApiDoctorDetail>(res);
}

export async function fetchDoctorSlots(
  doctorId: number,
  date: string
): Promise<ApiDoctorSlotsResponse> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/saas/doctors/${doctorId}/slots?date=${encodeURIComponent(date)}`,
    { cache: "no-store" }
  );
  return handleResponse<ApiDoctorSlotsResponse>(res);
}

export async function createAppointment(payload: {
  doctor_id: number;
  starts_at: string;
  ends_at: string;
  consultation_type: AppointmentConsultType;
  patient_brief?: string;
}): Promise<ApiAppointment> {
  const res = await fetch(`${API_BASE_URL}/api/v1/saas/appointments`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return handleResponse<ApiAppointment>(res);
}

export async function cancelAppointment(
  appointmentId: number
): Promise<ApiAppointment> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/saas/appointments/${appointmentId}/cancel`,
    { method: "PATCH", headers: authHeaders() }
  );
  return handleResponse<ApiAppointment>(res);
}

export async function fetchAppointments(
  status?: AppointmentStatus
): Promise<ApiAppointment[]> {
  const qs = status ? `?status=${encodeURIComponent(status)}` : "";
  const res = await fetch(`${API_BASE_URL}/api/v1/saas/appointments${qs}`, {
    cache: "no-store",
    headers: authHeaders(),
  });
  return handleResponse<ApiAppointment[]>(res);
}

export async function fetchDashboard(): Promise<ApiDashboardResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/saas/dashboard`, {
    cache: "no-store",
    headers: authHeaders(),
  });
  return handleResponse<ApiDashboardResponse>(res);
}

export type GenderType = "MALE" | "FEMALE" | "OTHER";

export interface ApiPatientProfile {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  date_of_birth: string | null;
  gender: GenderType | null;
}

export async function fetchPatientProfile(): Promise<ApiPatientProfile> {
  const res = await fetch(`${API_BASE_URL}/api/v1/saas/profile`, {
    cache: "no-store",
    headers: authHeaders(),
  });
  return handleResponse<ApiPatientProfile>(res);
}

export async function updatePatientProfile(payload: {
  full_name: string;
  phone?: string | null;
  date_of_birth?: string | null;
  gender?: GenderType | null;
}): Promise<ApiPatientProfile> {
  const res = await fetch(`${API_BASE_URL}/api/v1/saas/profile`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return handleResponse<ApiPatientProfile>(res);
}

export async function fetchFeaturedTestimonials(
  limit = 3
): Promise<ApiTestimonial[]> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/saas/testimonials?limit=${limit}`,
    { cache: "no-store" }
  );
  return handleResponse<ApiTestimonial[]>(res);
}
