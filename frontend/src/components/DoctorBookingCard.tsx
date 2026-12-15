"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Building2,
  Calendar,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Video,
} from "lucide-react";
import type { DoctorProfile } from "@/data/saasData";

const SLOT_GROUPS = [
  {
    label: "Morning",
    slots: ["09:00 AM", "09:30 AM", "10:30 AM", "11:00 AM"],
  },
  {
    label: "Afternoon",
    slots: ["01:00 PM", "02:30 PM", "04:00 PM"],
  },
  {
    label: "Evening",
    slots: ["05:15 PM", "06:00 PM", "06:45 PM"],
  },
];

function getUpcomingDays(count = 6) {
  const days: { value: string; weekday: string; dayNum: string; month: string }[] = [];
  const base = new Date();
  for (let i = 0; i < count; i++) {
    const d = new Date(base);
    d.setDate(base.getDate() + i);
    days.push({
      value: d.toISOString().split("T")[0],
      weekday: d.toLocaleDateString("en-US", { weekday: "short" }),
      dayNum: String(d.getDate()),
      month: d.toLocaleDateString("en-US", { month: "short" }),
    });
  }
  return days;
}

export function DoctorBookingCard({ doctor }: { doctor: DoctorProfile }) {
  const searchParams = useSearchParams();
  const upcomingDays = useMemo(() => getUpcomingDays(6), []);

  const initialDate = searchParams.get("date") || upcomingDays[1]?.value || upcomingDays[0].value;
  const initialTime = searchParams.get("time") || "02:30 PM";

  const [consultType, setConsultType] = useState<"In-Clinic" | "Video">(
    doctor.consultationTypes[0]
  );
  const [selectedDate, setSelectedDate] = useState<string>(initialDate);
  const [selectedTime, setSelectedTime] = useState<string>(initialTime);
  const [note, setNote] = useState<string>("");
  const [confirmed, setConfirmed] = useState<boolean>(false);

  const handleConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const storageKey = "medico_appointments";
      const existingRaw = window.localStorage.getItem(storageKey);
      const existing = existingRaw ? JSON.parse(existingRaw) : [];
      const newAppt = {
        id: `apt-${Date.now()}`,
        doctorId: doctor.id,
        doctorName: doctor.name,
        specialty: doctor.specialty,
        doctorImage: doctor.image,
        hospital: doctor.hospital,
        location: doctor.location,
        date: selectedDate,
        time: selectedTime,
        type: consultType,
        fee: doctor.fee,
        status: "Upcoming",
        note: note.trim(),
      };
      window.localStorage.setItem(
        storageKey,
        JSON.stringify([newAppt, ...existing])
      );
    } catch {
      // Ignore storage errors in restricted environments
    }
    setConfirmed(true);
  };

  if (confirmed) {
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
            Your booking request has been saved to your Patient Dashboard.
          </p>
        </div>

        <div className="mt-5 space-y-2.5 rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Doctor</span>
            <span className="font-semibold text-[#0F172A]">{doctor.name}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Visit Type</span>
            <span className="font-semibold text-[#0F172A]">{consultType}</span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Date &amp; Time</span>
            <span className="font-semibold text-[#0F172A]">
              {selectedDate} · {selectedTime}
            </span>
          </div>
          <div className="flex justify-between gap-2">
            <span className="text-slate-500">Consultation Fee</span>
            <span className="font-bold text-[#0D9488]">${doctor.fee}</span>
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
              setConfirmed(false);
              setNote("");
            }}
            className="w-full rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50"
          >
            Modify or Book Another Slot
          </button>
        </div>
      </div>
    );
  }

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
            Select type, date, and preferred time
          </p>
        </div>
        <div className="text-right">
          <p className="text-[11px] text-slate-500">Consult Fee</p>
          <p className="text-xl font-extrabold text-[#0D9488]">${doctor.fee}</p>
        </div>
      </div>

      {/* Consultation Type Toggle */}
      <div className="mt-4">
        <p className="mb-2 text-xs font-semibold text-slate-700">
          Consultation Type
        </p>
        <div className="grid grid-cols-2 gap-2">
          {(["In-Clinic", "Video"] as const).map((type) => {
            const available = doctor.consultationTypes.includes(type);
            const active = consultType === type;
            return (
              <button
                key={type}
                type="button"
                disabled={!available}
                onClick={() => setConsultType(type)}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? "border-[#0D9488] bg-teal-50 text-[#0D9488]"
                    : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                } disabled:cursor-not-allowed disabled:opacity-40`}
              >
                {type === "Video" ? (
                  <Video className="h-3.5 w-3.5" />
                ) : (
                  <Building2 className="h-3.5 w-3.5" />
                )}
                {type === "In-Clinic" ? "In-Person" : "Video Consult"}
              </button>
            );
          })}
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

      {/* Time Slots */}
      <div className="mt-4 space-y-3">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
          <Clock className="h-3.5 w-3.5 text-[#0D9488]" />
          Available Time Slots
        </p>
        {SLOT_GROUPS.map((group) => (
          <div key={group.label}>
            <p className="mb-1.5 text-[11px] font-medium text-slate-400">
              {group.label}
            </p>
            <div className="flex flex-wrap gap-1.5">
              {group.slots.map((slot) => {
                const active = selectedTime === slot;
                return (
                  <button
                    key={slot}
                    type="button"
                    onClick={() => setSelectedTime(slot)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                      active
                        ? "border-[#0D9488] bg-teal-50 text-[#0D9488] font-semibold"
                        : "border-slate-200 bg-white text-slate-600 hover:border-teal-300"
                    }`}
                  >
                    {slot}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Note for Appointment */}
      <div className="mt-4">
        <label
          htmlFor="appt-note"
          className="mb-1.5 block text-xs font-semibold text-slate-700"
        >
          Note for Appointment <span className="font-normal text-slate-400">(optional)</span>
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

      <button
        type="submit"
        className="mt-5 w-full rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E]"
      >
        Proceed to Booking (${doctor.fee})
      </button>

      <p className="mt-3 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
        <ShieldCheck className="h-3.5 w-3.5 text-[#0D9488]" />
        Free cancellation up to 2 hours before visit
      </p>
    </form>
  );
}
