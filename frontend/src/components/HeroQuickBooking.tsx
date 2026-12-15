"use client";

import React, { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Clock, Stethoscope } from "lucide-react";
import { DOCTORS, SPECIALTIES } from "@/data/saasData";

const TIME_SLOTS = [
  "09:30 AM",
  "11:00 AM",
  "02:30 PM",
  "04:00 PM",
  "05:30 PM",
];

export function HeroQuickBooking() {
  const router = useRouter();
  const [specialtyId, setSpecialtyId] = useState<string>("cardiology");
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>(
    DOCTORS[0].id
  );
  const [date, setDate] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split("T")[0];
  });
  const [timeSlot, setTimeSlot] = useState<string>(TIME_SLOTS[2]);

  const filteredDoctors = useMemo(() => {
    const matches = DOCTORS.filter((d) => d.specialtyId === specialtyId);
    return matches.length > 0 ? matches : DOCTORS;
  }, [specialtyId]);

  const handleSpecialtyChange = (nextSpecialtyId: string) => {
    setSpecialtyId(nextSpecialtyId);
    const firstMatch = DOCTORS.find((d) => d.specialtyId === nextSpecialtyId);
    setSelectedDoctorId(firstMatch ? firstMatch.id : DOCTORS[0].id);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams({
      date,
      time: timeSlot,
    });
    router.push(`/doctors/${selectedDoctorId}?${params.toString()}`);
  };

  return (
    <div className="w-full rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xl shadow-slate-900/5 sm:p-6">
      <div className="mb-4 flex items-center gap-2.5">
        <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-50 text-[#0D9488]">
          <Stethoscope className="h-4.5 w-4.5" />
        </div>
        <div>
          <h2 className="text-base font-bold text-[#0F172A]">
            Book an Appointment
          </h2>
          <p className="text-xs text-slate-500">Quick form · Instant confirmation</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div>
          <label
            htmlFor="hero-specialty"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Specialty
          </label>
          <select
            id="hero-specialty"
            value={specialtyId}
            onChange={(e) => handleSpecialtyChange(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-[#0F172A] outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
          >
            {SPECIALTIES.map((sp) => (
              <option key={sp.id} value={sp.id}>
                {sp.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="hero-doctor"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Doctor
          </label>
          <select
            id="hero-doctor"
            value={selectedDoctorId}
            onChange={(e) => setSelectedDoctorId(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-[#0F172A] outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
          >
            {filteredDoctors.map((doc) => (
              <option key={doc.id} value={doc.id}>
                {doc.name} (${doc.fee})
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label
              htmlFor="hero-date"
              className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700"
            >
              <Calendar className="h-3.5 w-3.5 text-[#0D9488]" />
              Date
            </label>
            <input
              id="hero-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs text-[#0F172A] outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15 sm:text-sm"
            />
          </div>

          <div>
            <label
              htmlFor="hero-time"
              className="mb-1 flex items-center gap-1 text-xs font-semibold text-slate-700"
            >
              <Clock className="h-3.5 w-3.5 text-[#0D9488]" />
              Time
            </label>
            <select
              id="hero-time"
              value={timeSlot}
              onChange={(e) => setTimeSlot(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs text-[#0F172A] outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15 sm:text-sm"
            >
              {TIME_SLOTS.map((slot) => (
                <option key={slot} value={slot}>
                  {slot}
                </option>
              ))}
            </select>
          </div>
        </div>

        <button
          type="submit"
          className="mt-1 w-full rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#0F766E]"
        >
          Book Now
        </button>
      </form>
    </div>
  );
}
