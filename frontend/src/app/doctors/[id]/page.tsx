import React, { Suspense } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  BadgeCheck,
  Building2,
  MapPin,
  Star,
  Video,
} from "lucide-react";
import { DoctorBookingCard } from "@/components/DoctorBookingCard";
import { fetchDoctorDetail } from "@/services/saasApi";

export const dynamic = "force-dynamic";

export default async function DoctorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const doctorId = Number(id);
  if (!Number.isInteger(doctorId) || doctorId <= 0) {
    notFound();
  }

  let doctor;
  try {
    doctor = await fetchDoctorDetail(doctorId);
  } catch {
    notFound();
  }

  const consultTypes =
    doctor.consultation_type === "BOTH"
      ? ["In-Clinic Visit", "Video Consult"]
      : doctor.consultation_type === "VIDEO"
        ? ["Video Consult"]
        : ["In-Clinic Visit"];

  return (
    <main className="min-h-screen bg-slate-50/60 pb-16">
      <div className="border-b border-slate-200/80 bg-white">
        <div className="mx-auto max-w-7xl px-4 py-4 sm:px-6 lg:px-8">
          <nav className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Link href="/" className="hover:text-[#0D9488]">
              Home
            </Link>
            <span>/</span>
            <Link href="/doctors" className="hover:text-[#0D9488]">
              Find Doctors
            </Link>
            <span>/</span>
            <span className="font-semibold text-[#0F172A]">
              {doctor.full_name}
            </span>
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-4 pt-8 sm:px-6 lg:px-8">
        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Column */}
          <div className="space-y-6 lg:col-span-8">
            <section className="flex flex-col gap-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:flex-row sm:items-center">
              <div className="h-36 w-36 shrink-0 overflow-hidden rounded-2xl bg-slate-100 ring-1 ring-slate-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={doctor.profile_pic_url || "/doctors/gp.png"}
                  alt={doctor.full_name}
                  className="h-full w-full object-cover object-top"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-[#0284C7]">
                    {doctor.specialty_name}
                  </span>
                  {doctor.is_verified && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2.5 py-0.5 text-xs font-semibold text-[#0D9488]">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Verified Specialist
                    </span>
                  )}
                </div>

                <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h1 className="text-2xl font-extrabold text-[#0F172A] sm:text-3xl">
                      {doctor.full_name}
                    </h1>
                    <p className="mt-0.5 text-sm text-slate-600">
                      {doctor.qualifications}
                    </p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-xs text-slate-500">Consult Fee</p>
                    <p className="text-2xl font-extrabold text-[#0D9488]">
                      ${Number(doctor.consultation_fee).toFixed(0)}
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1 font-bold text-[#0F172A]">
                    <Star className="h-4 w-4 fill-amber-400 text-amber-400" />
                    {Number(doctor.rating_avg).toFixed(1)}
                    <span className="font-normal text-slate-400">
                      ({doctor.total_reviews} review
                      {doctor.total_reviews === 1 ? "" : "s"})
                    </span>
                  </span>
                  <span>{doctor.experience_years}+ Years Experience</span>
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-slate-400" />
                    {doctor.clinic.name}
                  </span>
                </div>

                <div className="mt-4 flex flex-wrap gap-2">
                  {consultTypes.map((label) => (
                    <span
                      key={label}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 text-xs font-semibold text-slate-700"
                    >
                      {label.includes("Video") ? (
                        <Video className="h-3.5 w-3.5 text-[#0284C7]" />
                      ) : (
                        <Building2 className="h-3.5 w-3.5 text-[#0D9488]" />
                      )}
                      {label}
                    </span>
                  ))}
                </div>
              </div>
            </section>

            {/* About */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-lg font-bold text-[#0F172A]">
                About {doctor.full_name}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">
                {doctor.bio || "Experienced specialist committed to compassionate, evidence-based care."}
              </p>
            </section>

            {/* Clinic Location */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="text-lg font-bold text-[#0F172A]">
                Clinic Location
              </h2>
              <p className="mt-2 flex items-center gap-2 text-sm text-slate-600">
                <MapPin className="h-4 w-4 text-[#0D9488]" />
                <strong className="font-semibold text-[#0F172A]">
                  {doctor.clinic.name}
                </strong>{" "}
                — {doctor.clinic.address}, {doctor.clinic.city}
              </p>

              <div className="relative mt-4 flex h-44 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-gradient-to-br from-sky-50 via-teal-50/60 to-slate-100">
                <div
                  className="absolute inset-0 opacity-30"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)",
                    backgroundSize: "32px 32px",
                  }}
                />
                <div className="relative flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2.5 shadow-md">
                  <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#0D9488] text-white">
                    <MapPin className="h-4 w-4" />
                  </div>
                  <div className="text-left">
                    <p className="text-xs font-bold text-[#0F172A]">
                      {doctor.clinic.name}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      {doctor.clinic.address}, {doctor.clinic.city}
                    </p>
                  </div>
                </div>
              </div>
            </section>

            {/* Reviews */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-bold text-[#0F172A]">
                  Patient Reviews &amp; Ratings
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-700">
                  <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                  {Number(doctor.rating_avg).toFixed(1)} / 5.0 (
                  {doctor.total_reviews} review
                  {doctor.total_reviews === 1 ? "" : "s"})
                </span>
              </div>

              {doctor.reviews.length === 0 ? (
                <p className="mt-4 text-sm text-slate-500">
                  No verified patient reviews yet. Be the first after your visit!
                </p>
              ) : (
                <div className="mt-4 divide-y divide-slate-100">
                  {doctor.reviews.map((review) => (
                    <div key={review.id} className="py-4 first:pt-2 last:pb-0">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-bold text-[#0F172A]">
                            {review.patient_name}
                          </span>
                          <span className="inline-flex items-center gap-0.5 text-amber-400">
                            {Array.from({ length: review.rating }).map((_, i) => (
                              <Star
                                key={i}
                                className="h-3.5 w-3.5 fill-amber-400 text-amber-400"
                              />
                            ))}
                          </span>
                        </div>
                        <span className="text-xs text-slate-400">
                          {new Date(review.created_at).toLocaleDateString()}
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
                        {review.comment}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>

          {/* Right Column */}
          <aside className="lg:col-span-4">
            <div className="sticky top-24">
              <Suspense
                fallback={
                  <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500">
                    Loading booking widget...
                  </div>
                }
              >
                <DoctorBookingCard doctor={doctor} />
              </Suspense>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
