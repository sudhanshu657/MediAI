"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  FileText,
  Loader2,
  Plus,
  Save,
  Trash2,
  Video,
  X,
} from "lucide-react";
import { DoctorPortalShell } from "@/components/DoctorPortalShell";
import { useAuth } from "@/context/AuthContext";
import {
  type DoctorAppointmentItem,
  type DoctorScheduleSlot,
  fetchDoctorAppointments,
  fetchDoctorSchedule,
  updateDoctorAppointmentStatus,
  updateDoctorSchedule,
} from "@/services/doctorApi";
import type { AppointmentStatus, DoctorConsultType } from "@/services/saasApi";

const DAYS = [
  { dow: 0, label: "Sun" },
  { dow: 1, label: "Mon" },
  { dow: 2, label: "Tue" },
  { dow: 3, label: "Wed" },
  { dow: 4, label: "Thu" },
  { dow: 5, label: "Fri" },
  { dow: 6, label: "Sat" },
];

const STATUS_TABS: { label: string; value: AppointmentStatus | "ALL" }[] = [
  { label: "All", value: "ALL" },
  { label: "Confirmed", value: "CONFIRMED" },
  { label: "Pending", value: "PENDING" },
  { label: "Completed", value: "COMPLETED" },
  { label: "Cancelled", value: "CANCELLED" },
];

function formatUtcDate(iso: string) {
  return new Date(iso).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
}

function formatUtcTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "UTC",
  });
}

function trimTime(t: string) {
  return t.slice(0, 5); // "09:00:00" -> "09:00"
}

function DoctorScheduleInner() {
  const { user } = useAuth();
  const [loading, setLoading] = useState(true);
  const [savingSchedule, setSavingSchedule] = useState(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false);
  const [savedBanner, setSavedBanner] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Schedule & Calendar state
  const [calMonth, setCalMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [selectedDateKey, setSelectedDateKey] = useState<string | null>(null);
  const [selectedDow, setSelectedDow] = useState<number>(() =>
    new Date().getDay()
  );
  const [consultType, setConsultType] = useState<DoctorConsultType>("BOTH");
  const [slotDuration, setSlotDuration] = useState<number>(30);
  const [schedules, setSchedules] = useState<DoctorScheduleSlot[]>([]);

  // Appointments state
  const [appointments, setAppointments] = useState<DoctorAppointmentItem[]>([]);
  const [videoCount, setVideoCount] = useState<number>(0);
  const [inClinicCount, setInClinicCount] = useState<number>(0);
  const [statusFilter, setStatusFilter] = useState<AppointmentStatus | "ALL">(
    "ALL"
  );
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const loadAll = useCallback(async () => {
    if (!user || user.role !== "DOCTOR") return;
    setLoading(true);
    setError(null);
    try {
      const [schedData, apptsData] = await Promise.all([
        fetchDoctorSchedule(),
        fetchDoctorAppointments(),
      ]);
      setConsultType(schedData.consultation_type);
      setSchedules(
        schedData.schedules.map((s) => ({
          ...s,
          start_time: trimTime(s.start_time),
          end_time: trimTime(s.end_time),
        }))
      );
      if (schedData.schedules.length > 0) {
        setSlotDuration(schedData.schedules[0].slot_duration_mins);
      }
      setAppointments(apptsData.appointments);
      setVideoCount(apptsData.video_count);
      setInClinicCount(apptsData.in_clinic_count);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load schedule."
      );
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const daySlots = useMemo(
    () =>
      schedules
        .map((s, idx) => ({ ...s, _idx: idx }))
        .filter((s) => s.day_of_week === selectedDow),
    [schedules, selectedDow]
  );

  const handleAddWindow = () => {
    setSavedBanner(null);
    setHasUnsavedChanges(true);
    setSchedules((prev) => [
      ...prev,
      {
        day_of_week: selectedDow,
        start_time: "09:00",
        end_time: "13:00",
        slot_duration_mins: slotDuration,
        is_available: true,
      },
    ]);
  };

  const handleUpdateSlot = (
    idx: number,
    patch: Partial<DoctorScheduleSlot>
  ) => {
    setSavedBanner(null);
    setHasUnsavedChanges(true);
    setSchedules((prev) =>
      prev.map((item, i) => (i === idx ? { ...item, ...patch } : item))
    );
  };

  const handleRemoveSlot = (idx: number) => {
    setSavedBanner(null);
    setHasUnsavedChanges(true);
    setSchedules((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSaveSchedule = async () => {
    setSavingSchedule(true);
    setError(null);
    setSavedBanner(null);
    try {
      const payloadSchedules = schedules.map((s) => ({
        day_of_week: s.day_of_week,
        start_time: `${trimTime(s.start_time)}:00`,
        end_time: `${trimTime(s.end_time)}:00`,
        slot_duration_mins: slotDuration,
        is_available: s.is_available,
      }));
      await updateDoctorSchedule({
        consultation_type: consultType,
        schedules: payloadSchedules,
      });
      setHasUnsavedChanges(false);
      setSavedBanner("Weekly schedule and consultation preferences saved!");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save schedule."
      );
    } finally {
      setSavingSchedule(false);
    }
  };

  const handleStatusChange = async (
    appointmentId: number,
    nextStatus: AppointmentStatus
  ) => {
    setUpdatingId(appointmentId);
    try {
      await updateDoctorAppointmentStatus(appointmentId, nextStatus);
      await loadAll();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not update status."
      );
    } finally {
      setUpdatingId(null);
    }
  };

  const toUtcDateKey = (iso: string) => {
    const d = new Date(iso);
    const y = d.getUTCFullYear();
    const m = String(d.getUTCMonth() + 1).padStart(2, "0");
    const day = String(d.getUTCDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  };

  const makeDateKey = (year: number, monthZeroIdx: number, day: number) =>
    `${year}-${String(monthZeroIdx + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

  const calendarDays = useMemo(() => {
    const year = calMonth.getFullYear();
    const month = calMonth.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [calMonth]);

  const apptDaysInMonth = useMemo(() => {
    const set = new Set<number>();
    appointments.forEach((apt) => {
      if (apt.status === "CANCELLED") return;
      const d = new Date(apt.starts_at);
      if (
        d.getUTCFullYear() === calMonth.getFullYear() &&
        d.getUTCMonth() === calMonth.getMonth()
      ) {
        set.add(d.getUTCDate());
      }
    });
    return set;
  }, [appointments, calMonth]);

  const filteredAppointments = useMemo(() => {
    return appointments.filter((a) => {
      const matchesStatus = statusFilter === "ALL" || a.status === statusFilter;
      const matchesDate =
        !selectedDateKey || toUtcDateKey(a.starts_at) === selectedDateKey;
      return matchesStatus && matchesDate;
    });
  }, [appointments, statusFilter, selectedDateKey]);

  const upcomingSummary = useMemo(
    () =>
      appointments
        .filter((a) => a.status === "CONFIRMED" || a.status === "PENDING")
        .slice(0, 3),
    [appointments]
  );

  const totalBreakdown = videoCount + inClinicCount;
  const videoPct =
    totalBreakdown > 0 ? Math.round((videoCount / totalBreakdown) * 100) : 50;
  const inClinicPct = 100 - videoPct;

  const supportsInClinic =
    consultType === "IN_CLINIC" || consultType === "BOTH";
  const supportsVideo = consultType === "VIDEO" || consultType === "BOTH";

  const toggleConsultMode = (mode: "IN_CLINIC" | "VIDEO") => {
    setSavedBanner(null);
    setHasUnsavedChanges(true);
    if (mode === "IN_CLINIC") {
      if (supportsInClinic && supportsVideo) setConsultType("VIDEO");
      else if (!supportsInClinic) setConsultType("BOTH");
    } else {
      if (supportsVideo && supportsInClinic) setConsultType("IN_CLINIC");
      else if (!supportsVideo) setConsultType("BOTH");
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
        <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
        Loading schedule &amp; appointments...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-500">
            Doctor Portal /{" "}
            <span className="font-semibold text-[#0F172A]">
              Appointments &amp; Schedule
            </span>
          </p>
          <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0F172A]">
            Appointments &amp; Weekly Schedule
          </h1>
        </div>

        <button
          type="button"
          disabled={savingSchedule}
          onClick={handleSaveSchedule}
          className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition disabled:opacity-50 ${
            hasUnsavedChanges
              ? "bg-[#0284C7] ring-4 ring-sky-500/20 hover:bg-sky-700"
              : "bg-[#0D9488] hover:bg-[#0F766E]"
          }`}
        >
          {savingSchedule ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          {hasUnsavedChanges ? "Save Schedule (Unsaved)" : "Save Schedule"}
        </button>
      </header>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {savedBanner && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {savedBanner}
        </div>
      )}

      {/* Top Grid: Slot Manager + Summary & Breakdown */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Weekly Slot Manager */}
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-[#0F172A]">
              <CalendarClock className="h-4.5 w-4.5 text-[#0D9488]" />
              Weekly Calendar Slot Manager
            </h2>
            <div className="flex items-center gap-2">
              <label
                htmlFor="slot-duration"
                className="text-xs font-medium text-slate-500"
              >
                Slot Duration:
              </label>
              <select
                id="slot-duration"
                value={slotDuration}
                onChange={(e) => {
                  setSlotDuration(Number(e.target.value));
                  setSavedBanner(null);
                  setHasUnsavedChanges(true);
                }}
                className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-[#0F172A] outline-none focus:border-[#0D9488]"
              >
                <option value={15}>15 mins</option>
                <option value={30}>30 mins</option>
                <option value={45}>45 mins</option>
                <option value={60}>60 mins</option>
              </select>
            </div>
          </div>

          {/* Day Selector Pills */}
          <div className="mt-4 grid grid-cols-7 gap-1 sm:gap-2">
            {DAYS.map((d) => {
              const active = selectedDow === d.dow;
              const count = schedules.filter(
                (s) => s.day_of_week === d.dow && s.is_available
              ).length;
              return (
                <button
                  key={d.dow}
                  type="button"
                  onClick={() => setSelectedDow(d.dow)}
                  className={`flex flex-col items-center rounded-xl border py-2.5 text-xs font-semibold transition ${
                    active
                      ? "border-[#0D9488] bg-[#0D9488] text-white shadow-xs"
                      : "border-slate-200 bg-slate-50/70 text-slate-700 hover:border-teal-300"
                  }`}
                >
                  <span>{d.label}</span>
                  <span
                    className={`mt-0.5 text-[10px] font-normal ${
                      active ? "text-teal-100" : "text-slate-400"
                    }`}
                  >
                    {count} win
                  </span>
                </button>
              );
            })}
          </div>

          {/* Availability Toggles */}
          <div className="mt-5 grid gap-3 rounded-xl border border-slate-100 bg-slate-50/70 p-3.5 sm:grid-cols-2">
            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-[#0F172A]">
              <span className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#0D9488]" />
                In-Clinic Consultations
              </span>
              <input
                type="checkbox"
                checked={supportsInClinic}
                onChange={() => toggleConsultMode("IN_CLINIC")}
                className="h-4 w-4 accent-[#0D9488]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-2 text-xs font-semibold text-[#0F172A]">
              <span className="flex items-center gap-2">
                <Video className="h-4 w-4 text-[#0284C7]" />
                Video Consultations
              </span>
              <input
                type="checkbox"
                checked={supportsVideo}
                onChange={() => toggleConsultMode("VIDEO")}
                className="h-4 w-4 accent-[#0D9488]"
              />
            </label>
          </div>

          {/* Time Windows for Selected Day */}
          <div className="mt-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Time Windows ({DAYS.find((d) => d.dow === selectedDow)?.label})
              </p>
              <button
                type="button"
                onClick={handleAddWindow}
                className="inline-flex items-center gap-1 rounded-lg border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-[#0D9488] hover:bg-teal-100"
              >
                <Plus className="h-3.5 w-3.5" />
                Add Window
              </button>
            </div>

            {daySlots.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500">
                No availability windows set for this day. Click{" "}
                <strong>Add Window</strong> to open slots.
              </div>
            ) : (
              <div className="space-y-2.5">
                {daySlots.map((slot) => (
                  <div
                    key={slot._idx}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3.5 py-2.5"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <Clock className="h-3.5 w-3.5 text-[#0D9488]" />
                      <input
                        type="time"
                        value={trimTime(slot.start_time)}
                        onChange={(e) =>
                          handleUpdateSlot(slot._idx, {
                            start_time: e.target.value,
                          })
                        }
                        className="rounded-md border border-slate-200 px-2 py-1 text-xs text-[#0F172A] outline-none focus:border-[#0D9488]"
                      />
                      <span className="text-slate-400">to</span>
                      <input
                        type="time"
                        value={trimTime(slot.end_time)}
                        onChange={(e) =>
                          handleUpdateSlot(slot._idx, {
                            end_time: e.target.value,
                          })
                        }
                        className="rounded-md border border-slate-200 px-2 py-1 text-xs text-[#0F172A] outline-none focus:border-[#0D9488]"
                      />
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-600">
                        <input
                          type="checkbox"
                          checked={slot.is_available}
                          onChange={(e) =>
                            handleUpdateSlot(slot._idx, {
                              is_available: e.target.checked,
                            })
                          }
                          className="h-3.5 w-3.5 accent-[#0D9488]"
                        />
                        Active
                      </label>
                      <button
                        type="button"
                        onClick={() => handleRemoveSlot(slot._idx)}
                        className="rounded-md p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="Remove window"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Right Column: Compact Calendar + Upcoming Summary + Breakdown */}
        <div className="space-y-5 lg:col-span-4">
          <section className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-sm font-bold text-[#0F172A]">
                {calMonth.toLocaleDateString("en-US", {
                  month: "long",
                  year: "numeric",
                })}
              </h2>
              <div className="flex gap-1">
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth(
                      new Date(
                        calMonth.getFullYear(),
                        calMonth.getMonth() - 1,
                        1
                      )
                    )
                  }
                  className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
                  aria-label="Previous month"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setCalMonth(
                      new Date(
                        calMonth.getFullYear(),
                        calMonth.getMonth() + 1,
                        1
                      )
                    )
                  }
                  className="rounded-md p-1 text-slate-500 hover:bg-slate-100"
                  aria-label="Next month"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-semibold text-slate-400">
              {DAYS.map((d) => (
                <span key={d.dow} className="py-1">
                  {d.label.slice(0, 2)}
                </span>
              ))}
            </div>

            <div className="mt-1 grid grid-cols-7 gap-1 text-center text-xs">
              {calendarDays.map((day, idx) => {
                if (!day) return <span key={`empty-${idx}`} />;
                const dateKey = makeDateKey(
                  calMonth.getFullYear(),
                  calMonth.getMonth(),
                  day
                );
                const dow = new Date(
                  calMonth.getFullYear(),
                  calMonth.getMonth(),
                  day
                ).getDay();
                const hasAppt = apptDaysInMonth.has(day);
                const isSelected = selectedDateKey === dateKey;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => {
                      setSelectedDow(dow);
                      setSelectedDateKey((prev) =>
                        prev === dateKey ? null : dateKey
                      );
                    }}
                    aria-pressed={isSelected}
                    className={`mx-auto flex h-7 w-7 cursor-pointer items-center justify-center rounded-lg text-[11px] font-medium transition ${
                      isSelected
                        ? "bg-[#0284C7] font-bold text-white ring-2 ring-[#0284C7]/30 ring-offset-1"
                        : hasAppt
                          ? "bg-[#0D9488] font-bold text-white hover:bg-[#0F766E]"
                          : "text-slate-700 hover:bg-slate-100"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            {selectedDateKey && (
              <button
                type="button"
                onClick={() => setSelectedDateKey(null)}
                className="mt-3 w-full rounded-lg border border-slate-200 py-1.5 text-[11px] font-semibold text-slate-600 transition hover:bg-slate-50"
              >
                Show all dates
              </button>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Upcoming Schedule Summary
            </h2>
            {upcomingSummary.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No upcoming confirmed or pending visits.
              </p>
            ) : (
              <div className="mt-3 space-y-2.5">
                {upcomingSummary.map((apt) => (
                  <div
                    key={apt.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-[#0F172A]">
                        {apt.patient_name}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {formatUtcDate(apt.starts_at)} ·{" "}
                        {formatUtcTime(apt.starts_at)}
                      </p>
                    </div>
                    <span className="shrink-0 rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-semibold text-[#0D9488]">
                      {apt.consultation_type === "VIDEO"
                        ? "Video"
                        : "In-Clinic"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
            <h2 className="text-sm font-bold text-[#0F172A]">
              Consultation Breakdown
            </h2>
            <div className="mt-4 flex items-center gap-5">
              <div
                className="relative flex h-24 w-24 shrink-0 items-center justify-center rounded-full"
                style={{
                  background: `conic-gradient(#0D9488 0% ${videoPct}%, #0284C7 ${videoPct}% 100%)`,
                }}
              >
                <div className="flex h-16 w-16 flex-col items-center justify-center rounded-full bg-white text-center">
                  <span className="text-sm font-extrabold text-[#0F172A]">
                    {totalBreakdown}
                  </span>
                  <span className="text-[9px] text-slate-400">Total</span>
                </div>
              </div>

              <div className="space-y-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0D9488]" />
                  <span className="text-slate-600">Video:</span>
                  <strong className="text-[#0F172A]">
                    {videoPct}% ({videoCount})
                  </strong>
                </div>
                <div className="flex items-center gap-2">
                  <span className="h-2.5 w-2.5 rounded-full bg-[#0284C7]" />
                  <span className="text-slate-600">In-Clinic:</span>
                  <strong className="text-[#0F172A]">
                    {inClinicPct}% ({inClinicCount})
                  </strong>
                </div>
              </div>
            </div>
          </section>
        </div>
      </div>

      {/* All Appointments Table */}
      <section className="rounded-2xl border border-slate-200 bg-white shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-base font-bold text-[#0F172A]">
              {selectedDateKey
                ? `Appointments on ${formatUtcDate(`${selectedDateKey}T00:00:00Z`)} (${filteredAppointments.length})`
                : `All Appointments (${filteredAppointments.length})`}
            </h2>
            {selectedDateKey && (
              <button
                type="button"
                onClick={() => setSelectedDateKey(null)}
                className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-50"
              >
                Show all dates
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STATUS_TABS.map((tab) => {
              const active = statusFilter === tab.value;
              return (
                <button
                  key={tab.value}
                  type="button"
                  onClick={() => setStatusFilter(tab.value)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    active
                      ? "bg-[#0D9488] text-white"
                      : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        {filteredAppointments.length === 0 ? (
          <div className="px-5 py-10 text-center text-xs text-slate-500">
            No appointments match this status filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead className="border-b border-slate-100 bg-slate-50/70 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-5 py-3">Patient</th>
                  <th className="px-4 py-3">Date &amp; Time</th>
                  <th className="px-4 py-3">Visit Type</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAppointments.map((apt) => {
                  const busy = updatingId === apt.id;
                  return (
                    <tr key={apt.id} className="transition hover:bg-slate-50/60">
                      <td className="px-5 py-3.5">
                        <p className="font-bold text-[#0F172A]">
                          {apt.patient_name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          {apt.appointment_code}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                        {formatUtcDate(apt.starts_at)} ·{" "}
                        {formatUtcTime(apt.starts_at)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        {apt.consultation_type === "VIDEO"
                          ? "Video"
                          : "In-Clinic"}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                          {apt.status}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {apt.status === "PENDING" && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleStatusChange(apt.id, "CONFIRMED")
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-[#0D9488] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[#0F766E] disabled:opacity-50"
                            >
                              <Check className="h-3 w-3" />
                              Accept
                            </button>
                          )}
                          {(apt.status === "CONFIRMED" ||
                            apt.status === "COMPLETED") && (
                            <Link
                              href={`/doctor/records/${apt.id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-semibold text-[#0F172A] hover:bg-slate-50"
                            >
                              <FileText className="h-3 w-3 text-[#0D9488]" />
                              {apt.has_record ? "Edit Record" : "Write Record"}
                            </Link>
                          )}
                          {(apt.status === "PENDING" ||
                            apt.status === "CONFIRMED") && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() =>
                                handleStatusChange(apt.id, "CANCELLED")
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2.5 py-1 text-[11px] font-semibold text-rose-600 hover:bg-rose-50 disabled:opacity-50"
                            >
                              <X className="h-3 w-3" />
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

export default function DoctorSchedulePage() {
  return (
    <DoctorPortalShell>
      <DoctorScheduleInner />
    </DoctorPortalShell>
  );
}
