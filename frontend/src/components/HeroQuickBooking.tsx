"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Calendar, Clock, Stethoscope } from "lucide-react";
import {
  type ApiDoctorListItem,
  type ApiSlotItem,
  type ApiSpecialty,
  fetchDoctors,
  fetchDoctorSlots,
  fetchSpecialties,
} from "@/services/saasApi";

export function HeroQuickBooking() {
  const router = useRouter();
  const [specialties, setSpecialties] = useState<ApiSpecialty[]>([]);
  const [doctors, setDoctors] = useState<ApiDoctorListItem[]>([]);
  const [specialtyId, setSpecialtyId] = useState<string>("");
  const [selectedDoctorId, setSelectedDoctorId] = useState<string>("");
  const [date, setDate] = useState<string>(() => {
    const d = new Date();
    const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1);
    const y = next.getFullYear();
    const m = String(next.getMonth() + 1).padStart(2, "0");
    const day = String(next.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  });
  const [availableSlots, setAvailableSlots] = useState<ApiSlotItem[]>([]);
  const [loadingSlots, setLoadingSlots] = useState<boolean>(false);
  const [timeSlot, setTimeSlot] = useState<string>("");

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchSpecialties(), fetchDoctors({ sort: "rating" })])
      .then(([spList, docList]) => {
        if (cancelled) return;
        setSpecialties(spList);
        setDoctors(docList);
        if (spList.length > 0) {
          const defaultSp =
            spList.find((s) => docList.some((d) => d.specialty_id === s.id)) ??
            spList.find((s) => s.name.toLowerCase() === "cardiology") ??
            spList[0];
          setSpecialtyId(String(defaultSp.id));
          const matchingDoc = docList.find(
            (d) => d.specialty_id === defaultSp.id
          );
          setSelectedDoctorId(matchingDoc ? String(matchingDoc.id) : "");
        } else if (docList.length > 0) {
          setSelectedDoctorId(String(docList[0].id));
        }
      })
      .catch(() => {
        // Keep form interactive even if backend is waking up
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!selectedDoctorId || !date) {
      setAvailableSlots([]);
      setTimeSlot("");
      return;
    }
    let cancelled = false;
    setLoadingSlots(true);
    fetchDoctorSlots(Number(selectedDoctorId), date)
      .then((res) => {
        if (cancelled) return;
        const open = [...res.morning, ...res.afternoon, ...res.evening].filter(
          (s) => s.available
        );
        setAvailableSlots(open);
        setTimeSlot(open[0]?.label ?? "");
      })
      .catch(() => {
        if (!cancelled) {
          setAvailableSlots([]);
          setTimeSlot("");
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [selectedDoctorId, date]);

  const filteredDoctors = useMemo(() => {
    if (!specialtyId) return doctors;
    return doctors.filter((d) => String(d.specialty_id) === specialtyId);
  }, [doctors, specialtyId]);

  const handleSpecialtyChange = (nextSpecialtyId: string) => {
    setSpecialtyId(nextSpecialtyId);
    const firstMatch = doctors.find(
      (d) => String(d.specialty_id) === nextSpecialtyId
    );
    setSelectedDoctorId(firstMatch ? String(firstMatch.id) : "");
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDoctorId) {
      router.push(
        specialtyId ? `/doctors?specialty_id=${specialtyId}` : "/doctors"
      );
      return;
    }
    const params = new URLSearchParams({ date });
    if (timeSlot) params.set("time", timeSlot);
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
          <p className="text-xs text-slate-500">Live slots · Instant confirmation</p>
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
            {specialties.length === 0 ? (
              <option value="">Loading specialties...</option>
            ) : (
              specialties.map((sp) => (
                <option key={sp.id} value={String(sp.id)}>
                  {sp.name}
                </option>
              ))
            )}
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
            disabled={doctors.length > 0 && filteredDoctors.length === 0}
            onChange={(e) => setSelectedDoctorId(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2.5 text-sm text-[#0F172A] outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15 disabled:opacity-60"
          >
            {doctors.length === 0 ? (
              <option value="">Loading doctors...</option>
            ) : filteredDoctors.length === 0 ? (
              <option value="">No doctors in this specialty</option>
            ) : (
              filteredDoctors.map((doc) => (
                <option key={doc.id} value={String(doc.id)}>
                  {doc.full_name} (${Number(doc.consultation_fee).toFixed(0)})
                </option>
              ))
            )}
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
              disabled={loadingSlots || availableSlots.length === 0}
              onChange={(e) => setTimeSlot(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-2 text-xs text-[#0F172A] outline-none transition focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15 disabled:opacity-60 sm:text-sm"
            >
              {loadingSlots ? (
                <option value="">Loading...</option>
              ) : availableSlots.length === 0 ? (
                <option value="">No slots on this day</option>
              ) : (
                availableSlots.map((slot) => (
                  <option key={slot.starts_at} value={slot.label}>
                    {slot.label}
                  </option>
                ))
              )}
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
