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

export interface AdminDashboardData {
  admin_name: string;
  kpis: {
    total_doctors: number;
    total_patients: number;
    todays_appointments: number;
    total_revenue: string | number;
    pending_verifications: number;
  };
  specialty_breakdown: {
    specialty_name: string;
    appointment_count: number;
    percentage: number;
  }[];
  recent_activity: {
    id: string;
    title: string;
    detail: string;
    timestamp: string;
  }[];
}

export interface AdminClinicItem {
  id: number;
  name: string;
  address: string;
  city: string;
  phone: string | null;
  email: string | null;
  is_active: boolean;
}

export interface AdminDoctorAccount {
  doctor_id: number;
  user_id: number;
  full_name: string;
  email: string;
  phone: string | null;
  profile_pic_url: string | null;
  specialty_id: number;
  specialty_name: string;
  clinic_id: number;
  clinic_name: string;
  qualifications: string;
  experience_years: number;
  consultation_fee: string | number;
  consultation_type: DoctorConsultType;
  is_active: boolean;
  is_verified: boolean;
  rating_avg: string | number;
  total_reviews: number;
  created_at: string;
}

export interface AdminDoctorsDirectoryResponse {
  doctors: AdminDoctorAccount[];
  specialties: { id: number; name: string }[];
  clinics: AdminClinicItem[];
}

export interface AdminAppointmentItem {
  id: number;
  appointment_code: string;
  patient_name: string;
  patient_email: string;
  doctor_name: string;
  specialty_name: string;
  clinic_id: number;
  clinic_name: string;
  starts_at: string;
  ends_at: string;
  consultation_type: AppointmentConsultType;
  status: AppointmentStatus;
  payment_status: "UNPAID" | "PAID" | "REFUNDED";
  fee_amount: string | number;
}

export interface AdminGlobalAppointmentsResponse {
  appointments: AdminAppointmentItem[];
  clinic_loads: {
    clinic_id: number;
    clinic_name: string;
    todays_count: number;
  }[];
  clinics: AdminClinicItem[];
}

export interface AdminAnalyticsResponse {
  total_revenue: string | number;
  paid_revenue: string | number;
  unpaid_revenue: string | number;
  active_clinics: number;
  clinic_breakdown: {
    clinic_id: number;
    clinic_name: string;
    city: string;
    active_doctors: number;
    total_consultations: number;
    revenue_generated: string | number;
    is_active: boolean;
  }[];
  transactions: {
    id: number;
    appointment_code: string;
    patient_name: string;
    doctor_name: string;
    amount: string | number;
    payment_method: "CARD" | "UPI" | "NETBANKING" | "CASH";
    status: "SUCCESS" | "FAILED" | "REFUNDED";
    paid_at: string;
  }[];
}

export async function fetchAdminDashboard(): Promise<AdminDashboardData> {
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/dashboard`, {
    cache: "no-store",
    headers: authHeaders(),
  });
  return handleResponse<AdminDashboardData>(res);
}

export async function fetchAdminDoctors(
  q?: string
): Promise<AdminDoctorsDirectoryResponse> {
  const qs = q?.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/doctors${qs}`, {
    cache: "no-store",
    headers: authHeaders(),
  });
  return handleResponse<AdminDoctorsDirectoryResponse>(res);
}

export async function createAdminDoctor(payload: {
  full_name: string;
  email: string;
  phone?: string;
  password: string;
  specialty_id: number;
  clinic_id: number;
  qualifications: string;
  experience_years: number;
  consultation_fee: number;
  consultation_type: DoctorConsultType;
  bio?: string;
  profile_pic_url?: string;
}): Promise<AdminDoctorAccount> {
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/doctors`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return handleResponse<AdminDoctorAccount>(res);
}

export async function updateAdminDoctorStatus(
  doctorId: number,
  payload: { is_active?: boolean; is_verified?: boolean }
): Promise<AdminDoctorAccount> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/admin/doctors/${doctorId}/status`,
    {
      method: "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify(payload),
    }
  );
  return handleResponse<AdminDoctorAccount>(res);
}

export async function resetAdminDoctorPassword(
  doctorId: number,
  newPassword: string
): Promise<{ message: string }> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/admin/doctors/${doctorId}/reset-password`,
    {
      method: "POST",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ new_password: newPassword }),
    }
  );
  return handleResponse<{ message: string }>(res);
}

export async function fetchAdminAppointments(params?: {
  q?: string;
  status?: AppointmentStatus;
  clinic_id?: number;
}): Promise<AdminGlobalAppointmentsResponse> {
  const search = new URLSearchParams();
  if (params?.q?.trim()) search.set("q", params.q.trim());
  if (params?.status) search.set("status", params.status);
  if (params?.clinic_id) search.set("clinic_id", String(params.clinic_id));
  const qs = search.toString();
  const res = await fetch(
    `${API_BASE_URL}/api/v1/admin/appointments${qs ? `?${qs}` : ""}`,
    { cache: "no-store", headers: authHeaders() }
  );
  return handleResponse<AdminGlobalAppointmentsResponse>(res);
}

export async function updateAdminAppointmentStatus(
  appointmentId: number,
  status: AppointmentStatus
): Promise<AdminAppointmentItem> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/admin/appointments/${appointmentId}/status`,
    {
      method: "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ status }),
    }
  );
  return handleResponse<AdminAppointmentItem>(res);
}

export async function fetchAdminAnalytics(): Promise<AdminAnalyticsResponse> {
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/analytics`, {
    cache: "no-store",
    headers: authHeaders(),
  });
  return handleResponse<AdminAnalyticsResponse>(res);
}

export async function createAdminClinic(payload: {
  name: string;
  address: string;
  city: string;
  phone?: string;
  email?: string;
}): Promise<AdminClinicItem> {
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/clinics`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return handleResponse<AdminClinicItem>(res);
}

export interface AdminUserAccount {
  id: number;
  full_name: string;
  email: string;
  phone: string | null;
  is_active: boolean;
  created_at: string;
}

export async function fetchAdminUsers(): Promise<AdminUserAccount[]> {
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/admins`, {
    cache: "no-store",
    headers: authHeaders(),
  });
  return handleResponse<AdminUserAccount[]>(res);
}

export async function createAdminUser(payload: {
  full_name: string;
  email: string;
  phone?: string;
  password: string;
}): Promise<AdminUserAccount> {
  const res = await fetch(`${API_BASE_URL}/api/v1/admin/admins`, {
    method: "POST",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  return handleResponse<AdminUserAccount>(res);
}

export async function updateAdminUserStatus(
  userId: number,
  is_active: boolean
): Promise<AdminUserAccount> {
  const res = await fetch(
    `${API_BASE_URL}/api/v1/admin/admins/${userId}/status`,
    {
      method: "PATCH",
      headers: authHeaders({ "Content-Type": "application/json" }),
      body: JSON.stringify({ is_active }),
    }
  );
  return handleResponse<AdminUserAccount>(res);
}
