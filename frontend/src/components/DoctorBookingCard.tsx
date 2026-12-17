"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  ShieldCheck,
  Video,
} from "lucide-react";
import {
  type ApiAppointment,
  type ApiDoctorDetail,
  type ApiDoctorSlotsResponse,
  type ApiSlotItem,
  type AppointmentConsultType,
  createAppointment,
  fetchDoctorSlots,
} from "@/services/saasApi";
import { useAuth } from "@/context/AuthContext";

function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function getUpcomingDays(count = 6) {
  const days: { value: string; weekday: string; dayNum: string; month: string }[] = [];
  const base = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(base.getFullYear(), base.getMonth(), base.getDate() + i);
    days.push({
      value: formatLocalDate(d),
      weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
      dayNum: String(d.getDate()),
      month: d.toLocaleDateString("en-US", { month: "short" }),
    });
  }
  return days;
}

export function DoctorBookingCard({ doctor }: { doctor: ApiDoctorDetail }) {
  const searchParams = useSearchParams();
  const { user, openAuthModal } = useAuth();
  const upcomingDays = useMemo(() => getUpcomingDays(6), []);

  const supportsInClinic =
    doctor.consultation_type === "IN_CLINIC" ||
    doctor.consultation_type === "BOTH";
  const supportsVideo =
    doctor.consultation_type === "VIDEO" ||
    doctor.consultation_type === "BOTH";

  const initialDate =
    searchParams.get("date") || upcomingDays[1]?.value || upcomingDays[0].value;

  const [consultType, setConsultType] = useState<AppointmentConsultType>(
    supportsVideo && !supportsInClinic ? "VIDEO" : "IN_CLINIC"
  );
  const [selectedDate, setSelectedDate] = useState<string>(initialDate);
  const [slotsData, setSlotsData] = useState<ApiDoctorSlotsResponse | null>(null);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(true);
  const [selectedSlot, setSelectedSlot] = useState<ApiSlotItem | null>(null);
  const [note, setNote] = useState<string>("");
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedAppt, setConfirmedAppt] = useState<ApiAppointment | null>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadingSlots(true);
    setError(null);
    setSelectedSlot(null);

    fetchDoctorSlots(doctor.id, selectedDate)
      .then((data) => {
        if (cancelled) return;
        setSlotsData(data);
        const allAvailable = [
          ...data.morning,
          ...data.afternoon,
          ...data.evening,
        ].filter((s) => s.available);
        const preferred = searchParams.get("time");
        const matched = preferred
          ? allAvailable.find((s) => s.label === preferred)
          : undefined;
        setSelectedSlot(matched ?? allAvailable[0] ?? null);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Failed to load time slots."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });

    return () => {
      cancelled = true;
    };
  }, [doctor.id, selectedDate, searchParams]);

  const submitBooking = async () => {
    if (!selectedSlot) {
      setError("Please select an available time slot.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const created = await createAppointment({
        doctor_id: doctor.id,
        starts_at: selectedSlot.starts_at,
        ends_at: selectedSlot.ends_at,
        consultation_type: consultType,
        patient_brief: note.trim() || undefined,
      });
      setConfirmedAppt(created);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not complete booking."
      );
      // Refresh slots after a conflict so the newly booked slot is disabled
      fetchDoctorSlots(doctor.id, selectedDate)
        .then(setSlotsData)
        .catch(() => {});
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSlot) {
      setError("Please select an available time slot.");
      return;
    }

    if (!user) {
      openAuthModal({
        mode: "signin",
        reason: "Sign in or create an account to confirm your appointment.",
        onSuccess: () => {
          void submitBooking();
        },
      });
      return;
    }

    if (user.role !== "PATIENT") {
      setError("Doctor accounts cannot book patient appointments. Please sign in with a Patient account.");
      return;
    }

    await submitBooking();
  };

  if (confirmedAppt) {
    return (
      <div className="rounded-2xl border border-teal-200 bg-white p-6 shadow-md shadow-teal-900/5">
        <div className="flex flex-col items-center text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-teal-50 text-[#0D9488]">
            <CheckCircle2 className="h-7 w-7" />
          </div>
          <h3 className="mt-3 text-lg font-bold text-[#0F172A]">
            Appointment Confirmed!
          </h3>
          <p className="mt-1 text-xs text-slate-500">
            Saved to Neon DB · Code:{" "}
            <strong className="font-bold text-[#0D9488]">
              {confirmedAppt.appointment_code}
            </strong>
          </p>
        </div>

        <div className="mt-5 space-y-2.5 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Doctor</span>
            <span className="font-semibold text-[#0F172A]">
              {confirmedAppt.doctor_name}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Visit Type</span>
            <span className="font-semibold text-[#0F172A]">
              {confirmedAppt.consultation_type === "VIDEO"
                ? "Video Consult"
                : "In-Clinic"}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Date &amp; Time</span>
            <span className="font-semibold text-[#0F172A]">
              {selectedDate} · {selectedSlot?.label}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Consultation Fee</span>
            <span className="font-bold text-[#0D9488]">
              ${Number(confirmedAppt.fee_amount).toFixed(0)}
            </span>
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-2">
          <Link
            href="/dashboard"
            className="inline-flex w-full items-center justify-center rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F766E]"
          >
            View in Dashboard
          </Link>
          <button
            type="button"
            onClick={() => {
              setConfirmedAppt(null);
              setNote("");
              fetchDoctorSlots(doctor.id, selectedDate)
                .then(setSlotsData)
                .catch(() => {});
            }}
            className="w-full rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Book Another Slot
          </button>
        </div>
      </div>
    );
  }

  const slotGroups = slotsData
    ? [
        { label: "Morning", slots: slotsData.morning },
        { label: "Afternoon", slots: slotsData.afternoon },
        { label: "Evening", slots: slotsData.evening },
      ].filter((g) => g.slots.length > 0)
    : [];

  return (
    <form
      onSubmit={handleConfirm}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-md shadow-slate-900/5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-4">
        <div>
          <h2 className="text-base font-bold text-[#0F172A]">
            Schedule an Appointment
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Live availability from database
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-slate-500">Consult Fee</p>
          <p className="text-xl font-extrabold text-[#0D9488]">
            ${Number(doctor.consultation_fee).toFixed(0)}
          </p>
        </div>
      </div>

      {/* Consultation Type Toggle */}
      <div className="mt-4">
        <p className="mb-2 text-xs font-semibold text-slate-700">
          Consultation Type
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            disabled={!supportsInClinic}
            onClick={() => setConsultType("IN_CLINIC")}
            className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
              consultType === "IN_CLINIC"
                ? "border-[#0D9488] bg-teal-50 text-[#0D9488]"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            } disabled:cursor-not-allowed disabled:opacity-40`}
          >
            <Building2 className="h-3.5 w-3.5" />
            In-Person
          </button>
          <button
            type="button"
            disabled={!supportsVideo}
            onClick={() => setConsultType("VIDEO")}
            className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
              consultType === "VIDEO"
                ? "border-[#0D9488] bg-teal-50 text-[#0D9488]"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            } disabled:cursor-not-allowed disabled:opacity-40`}
          >
            <Video className="h-3.5 w-3.5" />
            Video Consult
          </button>
        </div>
      </div>

      {/* Date Picker */}
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between">
          <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
            <Calendar className="h-3.5 w-3.5 text-[#0D9488]" />
            Select Date
          </p>
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="rounded border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600 outline-none focus:border-[#0D9488]"
          />
        </div>
        <div className="grid grid-cols-6 gap-1.5">
          {upcomingDays.map((day) => {
            const active = selectedDate === day.value;
            return (
              <button
                key={day.value}
                type="button"
                onClick={() => setSelectedDate(day.value)}
                className={`flex flex-col items-center rounded-lg border px-1 py-2 text-center transition ${
                  active
                    ? "border-[#0D9488] bg-[#0D9488] text-white"
                    : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-teal-300"
                }`}
              >
                <span className="text-[10px] opacity-80">{day.weekday}</span>
                <span className="text-sm font-bold leading-tight">
                  {day.dayNum}
                </span>
                <span className="text-[9px] opacity-80">{day.month}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Dynamic Time Slots */}
      <div className="mt-4 space-y-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Clock className="h-3.5 w-3.5 text-[#0D9488]" />
          Available Time Slots
        </p>

        {loadingSlots ? (
          <div className="flex items-center justify-center rounded-xl border border-dashed border-slate-200 py-6 text-xs text-slate-500">
            <Loader2 className="mr-2 h-4 w-4 animate-spin text-[#0D9488]" />
            Checking live slots...
          </div>
        ) : slotGroups.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 px-3 py-5 text-center text-xs text-slate-500">
            No schedule available on this day (try Mon–Fri).
          </div>
        ) : (
          slotGroups.map((group) => (
            <div key={group.label}>
              <p className="mb-1.5 text-[11px] font-medium text-slate-400">
                {group.label}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {group.slots.map((slot) => {
                  const active = selectedSlot?.starts_at === slot.starts_at;
                  return (
                    <button
                      key={slot.starts_at}
                      type="button"
                      disabled={!slot.available}
                      onClick={() => setSelectedSlot(slot)}
                      className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                        !slot.available
                          ? "cursor-not-allowed border-slate-100 bg-slate-100 text-slate-400 line-through"
                          : active
                            ? "border-[#0D9488] bg-teal-50 font-semibold text-[#0D9488]"
                            : "border-slate-200 bg-white text-slate-600 hover:border-teal-300"
                      }`}
                    >
                      {slot.label}
                    </button>
                  );
                })}
              </div>
            </div>
          ))
        )}
      </div>

      {/* Note */}
      <div className="mt-4">
        <label
          htmlFor="appt-note"
          className="mb-1.5 block text-xs font-semibold text-slate-700"
        >
          Note for Appointment{" "}
          <span className="font-normal text-slate-400">(optional)</span>
        </label>
        <textarea
          id="appt-note"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Briefly describe symptoms or reason for visit..."
          className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-[#0F172A] placeholder:text-slate-400 outline-none focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
        />
      </div>

      {error && (
        <div className="mt-3 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting || !selectedSlot}
        className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E] disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
        {submitting
          ? "Booking..."
          : `Proceed to Booking ($${Number(doctor.consultation_fee).toFixed(0)})`}
      </button>

      <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />
        Double-booking prevented at database level
      </p>
    </form>
  );
}
