"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BadgeCheck,
  Building2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  Search,
  SlidersHorizontal,
  Star,
  Video,
  X,
} from "lucide-react";
import {
  type ApiDoctorListItem,
  type ApiSpecialty,
  type DoctorConsultType,
  fetchDoctors,
  fetchSpecialties,
} from "@/services/saasApi";

type SortOption = "rating" | "fee_asc" | "experience";

const EXPERIENCE_OPTIONS = [
  { label: "Any Experience", value: 0 },
  { label: "5+ Years", value: 5 },
  { label: "10+ Years", value: 10 },
  { label: "12+ Years", value: 12 },
];
const RATING_OPTIONS = [
  { label: "Any Rating", value: 0 },
  { label: "4.0+ Stars", value: 4.0 },
  { label: "4.5+ Stars", value: 4.5 },
  { label: "4.8+ Stars", value: 4.8 },
];

const ITEMS_PER_PAGE = 4;

export function DoctorDirectoryClient() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get("q") ?? searchParams.get("location") ?? "";
  const initialSpecialtyId = searchParams.get("specialty_id")
    ? Number(searchParams.get("specialty_id"))
    : undefined;

  const [specialties, setSpecialties] = useState<ApiSpecialty[]>([]);
  const [doctors, setDoctors] = useState<ApiDoctorListItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const [query, setQuery] = useState(initialQuery);
  const [specialtyId, setSpecialtyId] = useState<number | undefined>(
    initialSpecialtyId
  );
  const [consultType, setConsultType] = useState<DoctorConsultType | undefined>(
    undefined
  );
  const [minExperience, setMinExperience] = useState<number>(0);
  const [minRating, setMinRating] = useState<number>(0);
  const [sortBy, setSortBy] = useState<SortOption>("rating");
  const [page, setPage] = useState<number>(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  useEffect(() => {
    fetchSpecialties()
      .then(setSpecialties)
      .catch(() => {
        // Non-fatal
      });
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);

    const timer = setTimeout(() => {
      fetchDoctors({
        q: query,
        specialty_id: specialtyId,
        consultation_type: consultType,
        min_rating: minRating,
        min_experience: minExperience,
        sort: sortBy,
      })
        .then((list) => {
          if (!cancelled) {
            setDoctors(list);
            setPage(1);
          }
        })
        .catch((err) => {
          if (!cancelled) {
            setError(
              err instanceof Error ? err.message : "Failed to load doctors."
            );
          }
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 150);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, specialtyId, consultType, minRating, minExperience, sortBy]);

  const resetFilters = () => {
    setQuery("");
    setSpecialtyId(undefined);
    setConsultType(undefined);
    setMinExperience(0);
    setMinRating(0);
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(doctors.length / ITEMS_PER_PAGE));
  const safePage = Math.min(page, totalPages);
  const paginatedDoctors = doctors.slice(
    (safePage - 1) * ITEMS_PER_PAGE,
    safePage * ITEMS_PER_PAGE
  );

  const activeFilterCount =
    (specialtyId ? 1 : 0) +
    (consultType ? 1 : 0) +
    (minExperience > 0 ? 1 : 0) +
    (minRating > 0 ? 1 : 0);

  const filterSidebarContent = (
    <div className="space-y-6">
      <div>
        <label
          htmlFor="dir-search"
          className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500"
        >
          Search
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            id="dir-search"
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Name, specialty, city..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50/70 py-2 pl-9 pr-3 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none focus:border-[#0D9488] focus:bg-white focus:ring-2 focus:ring-teal-500/15"
          />
        </div>
      </div>

      {/* Specialty */}
      <div>
        <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
          Specialty
        </h3>
        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input
              type="radio"
              name="specialty"
              checked={specialtyId === undefined}
              onChange={() => setSpecialtyId(undefined)}
              className="h-4 w-4 accent-[#0D9488]"
            />
            <span>All Specialties</span>
          </label>
          {specialties.map((sp) => (
            <label
              key={sp.id}
              className="flex cursor-pointer items-center justify-between gap-2 text-sm text-slate-700"
            >
              <span className="flex items-center gap-2.5">
                <input
                  type="radio"
                  name="specialty"
                  checked={specialtyId === sp.id}
                  onChange={() => setSpecialtyId(sp.id)}
                  className="h-4 w-4 accent-[#0D9488]"
                />
                <span
                  className={
                    specialtyId === sp.id ? "font-semibold text-[#0F172A]" : ""
                  }
                >
                  {sp.name}
                </span>
              </span>
              <span className="text-[11px] text-slate-400">
                {sp.doctor_count}
              </span>
            </label>
          ))}
        </div>
      </div>

      {/* Consultation Type */}
      <div>
        <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
          Consultation Type
        </h3>
        <div className="space-y-2">
          {[
            { label: "All Types", value: undefined },
            { label: "In-Clinic", value: "IN_CLINIC" as DoctorConsultType },
            { label: "Video Consult", value: "VIDEO" as DoctorConsultType },
          ].map((opt) => (
            <label
              key={opt.label}
              className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700"
            >
              <input
                type="radio"
                name="consult-type"
                checked={consultType === opt.value}
                onChange={() => setConsultType(opt.value)}
                className="h-4 w-4 accent-[#0D9488]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* Experience */}
      <div>
        <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
          Experience
        </h3>
        <select
          value={minExperience}
          onChange={(e) => setMinExperience(Number(e.target.value))}
          className="w-full rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-[#0F172A] outline-none focus:border-[#0D9488] focus:bg-white"
        >
          {EXPERIENCE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Minimum Rating */}
      <div>
        <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
          Minimum Rating
        </h3>
        <div className="space-y-2">
          {RATING_OPTIONS.map((opt) => (
            <label
              key={opt.value}
              className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700"
            >
              <input
                type="radio"
                name="min-rating"
                checked={minRating === opt.value}
                onChange={() => setMinRating(opt.value)}
                className="h-4 w-4 accent-[#0D9488]"
              />
              <span>{opt.label}</span>
            </label>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={resetFilters}
        className="w-full rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 hover:text-[#0F172A]"
      >
        Clear All Filters
      </button>
    </div>
  );

  return (
    <main className="min-h-screen bg-slate-50/60">
      <section className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
          <nav className="flex items-center gap-2 text-xs text-slate-500">
            <Link href="/" className="hover:text-[#0D9488]">
              Home
            </Link>
            <span>/</span>
            <span className="font-semibold text-[#0F172A]">Find Doctors</span>
          </nav>

          <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl">
                Find Top Doctors &amp; Specialists
              </h1>
              <p className="mt-1 text-sm text-slate-600">
                {loading ? (
                  "Searching verified doctors..."
                ) : (
                  <>
                    Showing{" "}
                    <strong className="font-semibold text-[#0F172A]">
                      {doctors.length}
                    </strong>{" "}
                    verified doctor{doctors.length === 1 ? "" : "s"} from Neon DB
                  </>
                )}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm font-semibold text-[#0F172A] lg:hidden"
              >
                <SlidersHorizontal className="h-4 w-4 text-[#0D9488]" />
                Filters
                {activeFilterCount > 0 && (
                  <span className="rounded-full bg-[#0D9488] px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              <div className="flex items-center gap-2">
                <label
                  htmlFor="sort-doctors"
                  className="hidden text-xs font-medium text-slate-500 sm:inline"
                >
                  Sort by:
                </label>
                <select
                  id="sort-doctors"
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-[#0F172A] outline-none focus:border-[#0D9488]"
                >
                  <option value="rating">Highest Rated</option>
                  <option value="fee_asc">Lowest Fee</option>
                  <option value="experience">Most Experienced</option>
                </select>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          <aside className="hidden lg:col-span-3 lg:block">
            <div className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <h2 className="flex items-center gap-2 text-sm font-bold text-[#0F172A]">
                  <SlidersHorizontal className="h-4 w-4 text-[#0D9488]" />
                  Filters
                </h2>
                {activeFilterCount > 0 && (
                  <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-semibold text-[#0D9488]">
                    {activeFilterCount} active
                  </span>
                )}
              </div>
              {filterSidebarContent}
            </div>
          </aside>

          <div className="lg:col-span-9">
            {error && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error} — make sure the FastAPI backend is running on port 8000.
              </div>
            )}

            {loading ? (
              <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white py-20 text-sm text-slate-500">
                <Loader2 className="mr-2 h-5 w-5 animate-spin text-[#0D9488]" />
                Loading doctors...
              </div>
            ) : paginatedDoctors.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center shadow-xs">
                <Search className="mx-auto h-10 w-10 text-slate-300" />
                <h3 className="mt-4 text-lg font-bold text-[#0F172A]">
                  No doctors match your filters
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Try widening your search query or clearing some filter options.
                </p>
                <button
                  type="button"
                  onClick={resetFilters}
                  className="mt-5 inline-flex items-center rounded-lg bg-[#0D9488] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#0F766E]"
                >
                  Reset Filters
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {paginatedDoctors.map((doc) => {
                  const types =
                    doc.consultation_type === "BOTH"
                      ? ["In-Clinic", "Video"]
                      : doc.consultation_type === "VIDEO"
                        ? ["Video"]
                        : ["In-Clinic"];

                  return (
                    <article
                      key={doc.id}
                      className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:border-[#0D9488]/40 hover:shadow-md sm:flex-row sm:items-center"
                    >
                      <Link
                        href={`/doctors/${doc.id}`}
                        className="relative h-44 w-full shrink-0 overflow-hidden rounded-xl bg-slate-100 sm:h-36 sm:w-36"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={doc.profile_pic_url || "/doctors/gp.png"}
                          alt={doc.full_name}
                          className="h-full w-full object-cover object-top"
                        />
                      </Link>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0284C7]">
                            {doc.specialty_name}
                          </span>
                          {doc.is_verified && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-semibold text-[#0D9488]">
                              <BadgeCheck className="h-3.5 w-3.5" />
                              Verified
                            </span>
                          )}
                        </div>

                        <Link href={`/doctors/${doc.id}`}>
                          <h3 className="mt-2 text-lg font-bold text-[#0F172A] hover:text-[#0D9488]">
                            {doc.full_name}
                          </h3>
                        </Link>
                        <p className="text-xs text-slate-500">
                          {doc.qualifications}
                        </p>

                        <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                          <span className="inline-flex items-center gap-1 font-semibold text-[#0F172A]">
                            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                            {Number(doc.rating_avg).toFixed(1)}
                            <span className="font-normal text-slate-400">
                              ({doc.total_reviews} review
                              {doc.total_reviews === 1 ? "" : "s"})
                            </span>
                          </span>
                          <span>{doc.experience_years} yrs experience</span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="h-3.5 w-3.5 text-slate-400" />
                            {doc.clinic.name}, {doc.clinic.city}
                          </span>
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-2">
                          {types.map((type) => (
                            <span
                              key={type}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                            >
                              {type === "Video" ? (
                                <Video className="h-3 w-3 text-[#0284C7]" />
                              ) : (
                                <Building2 className="h-3 w-3 text-[#0D9488]" />
                              )}
                              {type}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-col justify-between gap-3 border-t border-slate-100 pt-4 sm:w-48 sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0 sm:text-right">
                        <div>
                          <p className="text-[11px] font-medium text-slate-500">
                            Consultation Fee
                          </p>
                          <p className="mt-0.5 text-xl font-extrabold text-[#0F172A]">
                            ${Number(doc.consultation_fee).toFixed(0)}
                            <span className="text-xs font-normal text-slate-500">
                              {" "}
                              / visit
                            </span>
                          </p>
                        </div>

                        <div className="flex gap-2 sm:flex-col">
                          <Link
                            href={`/doctors/${doc.id}`}
                            className="inline-flex flex-1 items-center justify-center rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-[#0F172A] transition hover:bg-slate-50"
                          >
                            View Profile
                          </Link>
                          <Link
                            href={`/doctors/${doc.id}`}
                            className="inline-flex flex-1 items-center justify-center rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E]"
                          >
                            Book Appointment
                          </Link>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}

            {totalPages > 1 && (
              <div className="mt-8 flex items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={safePage <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft className="h-4 w-4" />
                  Prev
                </button>
                {Array.from({ length: totalPages }).map((_, idx) => {
                  const pageNum = idx + 1;
                  const active = pageNum === safePage;
                  return (
                    <button
                      key={pageNum}
                      type="button"
                      onClick={() => setPage(pageNum)}
                      className={`h-9 w-9 rounded-lg text-xs font-bold transition ${
                        active
                          ? "bg-[#0D9488] text-white shadow-xs"
                          : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {pageNum}
                    </button>
                  );
                })}
                <button
                  type="button"
                  disabled={safePage >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      </section>

      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative ml-auto flex h-full w-full max-w-xs flex-col bg-white p-5 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
              <h2 className="text-base font-bold text-[#0F172A]">Filters</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="Close filters"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto pr-1">
              {filterSidebarContent}
            </div>
            <button
              type="button"
              onClick={() => setMobileFiltersOpen(false)}
              className="mt-4 w-full rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white"
            >
              Show {doctors.length} Doctors
            </button>
          </div>
        </div>
      )}
    </main>
  );
}
