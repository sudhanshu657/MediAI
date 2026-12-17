import Link from "next/link";
import {
  Activity,
  ArrowRight,
  Baby,
  BadgeCheck,
  Bone,
  Brain,
  CalendarCheck2,
  Clock,
  HeartPulse,
  MapPin,
  Search,
  ShieldCheck,
  Sparkles,
  Star,
  Stethoscope,
  Users,
} from "lucide-react";
import { HeroQuickBooking } from "@/components/HeroQuickBooking";
import { PLATFORM_STATS } from "@/data/saasData";
import {
  fetchDoctors,
  fetchFeaturedTestimonials,
  fetchSpecialties,
} from "@/services/saasApi";

export const dynamic = "force-dynamic";

function resolveSpecialtyIcon(name: string) {
  const key = name.toLowerCase();
  if (key.includes("cardio")) return HeartPulse;
  if (key.includes("pediat")) return Baby;
  if (key.includes("ortho")) return Bone;
  if (key.includes("derma")) return Sparkles;
  if (key.includes("neuro")) return Brain;
  return Stethoscope;
}

const TRUST_HIGHLIGHTS = [
  {
    icon: Activity,
    title: "Emergency Care",
    description: "Fast triage guidance and urgent care access.",
  },
  {
    icon: CalendarCheck2,
    title: "Easy Appointments",
    description: "Book in-clinic or video visits in seconds.",
  },
  {
    icon: ShieldCheck,
    title: "Insurance Accepted",
    description: "Transparent fees with major plans supported.",
  },
  {
    icon: Clock,
    title: "24/7 Support",
    description: "AI health tools and care assistance anytime.",
  },
];

export default async function HomePage() {
  const [specialtiesRes, doctorsRes, testimonialsRes] = await Promise.allSettled([
    fetchSpecialties(),
    fetchDoctors({ sort: "rating" }),
    fetchFeaturedTestimonials(3),
  ]);

  const specialties =
    specialtiesRes.status === "fulfilled" ? specialtiesRes.value : [];
  const topDoctors =
    doctorsRes.status === "fulfilled" ? doctorsRes.value.slice(0, 4) : [];
  const testimonials =
    testimonialsRes.status === "fulfilled" ? testimonialsRes.value : [];

  return (
    <main className="bg-white">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-100 bg-gradient-to-br from-[#F0FDFA] via-[#F0F9FF] to-white">
        <div className="pointer-events-none absolute -right-24 -top-24 h-80 w-80 rounded-full bg-teal-200/25 blur-3xl" />
        <div className="pointer-events-none absolute -left-20 bottom-0 h-72 w-72 rounded-full bg-sky-200/25 blur-3xl" />

        <div className="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8 lg:py-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            {/* Left Copy & Search */}
            <div className="lg:col-span-5">
              <div className="inline-flex items-center gap-2 rounded-full border border-teal-200 bg-white/90 px-3.5 py-1 text-xs font-semibold text-[#0D9488] shadow-xs">
                <BadgeCheck className="h-3.5 w-3.5" />
                Trusted Healthcare Platform
              </div>

              <h1 className="mt-5 text-4xl font-extrabold leading-[1.12] tracking-tight text-[#0F172A] sm:text-5xl">
                Your Health,
                <br />
                <span className="text-[#0D9488]">Our Top Priority</span>
              </h1>

              <p className="mt-4 max-w-md text-base leading-relaxed text-slate-600">
                Find expert doctors, schedule in-clinic or video appointments,
                and keep your medical reports organized in one secure portal.
              </p>

              {/* Inline Search Bar */}
              <form
                action="/doctors"
                method="GET"
                className="mt-6 flex flex-col gap-2 rounded-xl border border-slate-200 bg-white p-2 shadow-sm sm:flex-row sm:items-center"
              >
                <div className="flex flex-1 items-center gap-2 px-2.5">
                  <Search className="h-4 w-4 shrink-0 text-slate-400" />
                  <input
                    type="text"
                    name="q"
                    placeholder="Doctor, specialty, or city..."
                    className="w-full bg-transparent py-1.5 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none"
                  />
                </div>
                <div className="hidden h-6 w-px bg-slate-200 sm:block" />
                <div className="flex items-center gap-1.5 px-2.5 sm:w-36">
                  <MapPin className="h-4 w-4 shrink-0 text-slate-400" />
                  <input
                    type="text"
                    name="location"
                    placeholder="Location"
                    className="w-full bg-transparent py-1.5 text-sm text-[#0F172A] placeholder:text-slate-400 outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center rounded-lg bg-[#0D9488] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F766E]"
                >
                  Search
                </button>
              </form>

              <div className="mt-5 flex flex-wrap items-center gap-4 text-xs font-medium text-slate-600">
                <Link
                  href="/instant-doctor"
                  className="inline-flex items-center gap-1.5 text-[#0284C7] hover:underline"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Try Instant AI Doctor
                </Link>
                <span className="text-slate-300">•</span>
                <Link
                  href="/analyzer"
                  className="inline-flex items-center gap-1.5 text-[#0D9488] hover:underline"
                >
                  <Activity className="h-3.5 w-3.5" />
                  Analyze a Lab Report
                </Link>
              </div>
            </div>

            {/* Center Doctor Visual */}
            <div className="relative flex justify-center lg:col-span-3">
              <div className="relative h-[320px] w-full max-w-[260px] overflow-hidden rounded-3xl border border-white bg-gradient-to-b from-teal-100/60 to-sky-100/60 shadow-lg sm:h-[360px]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src="/doctors/gp.png"
                  alt="Verified Medico Physician"
                  className="h-full w-full object-cover object-top"
                />
                <div className="absolute inset-x-3 bottom-3 rounded-xl bg-white/95 px-3 py-2 shadow-md backdrop-blur-sm">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-[#0F172A]">
                      500+ Specialists
                    </span>
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-500">
                      <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
                      4.9
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Board-certified &amp; verified
                  </p>
                </div>
              </div>
            </div>

            {/* Right Quick-Booking Card */}
            <div className="lg:col-span-4">
              <HeroQuickBooking />
            </div>
          </div>
        </div>
      </section>

      {/* Trust Strip */}
      <section className="border-b border-slate-100 bg-white">
        <div className="mx-auto grid max-w-7xl gap-6 px-4 py-8 sm:grid-cols-2 sm:px-6 lg:grid-cols-4 lg:px-8">
          {TRUST_HIGHLIGHTS.map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="flex items-start gap-3.5">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#0D9488]">
                  <Icon className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#0F172A]">
                    {item.title}
                  </h3>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    {item.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Our Specialties */}
      <section
        id="specialties"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
              Our Specialties
            </h2>
            <p className="mt-1.5 text-sm text-slate-600">
              Browse experienced specialists across essential medical fields.
            </p>
          </div>
          <Link
            href="/doctors"
            className="inline-flex items-center gap-1 text-sm font-semibold text-[#0D9488] hover:text-[#0F766E]"
          >
            View All
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {specialties.map((sp) => {
            const Icon = resolveSpecialtyIcon(sp.name);
            return (
              <Link
                key={sp.id}
                href={`/doctors?specialty_id=${sp.id}`}
                className="group flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 transition hover:border-[#0D9488]/40 hover:shadow-md hover:shadow-teal-900/5"
              >
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-teal-50 text-[#0D9488] transition group-hover:bg-[#0D9488] group-hover:text-white">
                  <Icon className="h-6 w-6" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-base font-bold text-[#0F172A] group-hover:text-[#0D9488]">
                      {sp.name}
                    </h3>
                    <span className="shrink-0 text-[11px] font-medium text-slate-400">
                      {sp.doctor_count} doctor{sp.doctor_count === 1 ? "" : "s"}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {sp.description}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </section>

      {/* Top Rated Doctors */}
      <section className="border-y border-slate-100 bg-slate-50/70">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
                Top Rated Doctors
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Highly reviewed physicians ready for in-clinic or video visits.
              </p>
            </div>
            <Link
              href="/doctors"
              className="inline-flex items-center gap-1 text-sm font-semibold text-[#0D9488] hover:text-[#0F766E]"
            >
              View All
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {topDoctors.map((doc) => (
              <div
                key={doc.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:shadow-md"
              >
                <div className="relative h-48 w-full bg-slate-100">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={doc.profile_pic_url || "/doctors/gp.png"}
                    alt={doc.full_name}
                    className="h-full w-full object-cover object-top"
                  />
                  {doc.is_verified && (
                    <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-0.5 text-[11px] font-semibold text-[#0D9488] shadow-xs">
                      <BadgeCheck className="h-3.5 w-3.5" />
                      Verified
                    </span>
                  )}
                </div>

                <div className="flex flex-1 flex-col p-4">
                  <span className="text-xs font-semibold text-[#0284C7]">
                    {doc.specialty_name}
                  </span>
                  <h3 className="mt-0.5 text-base font-bold text-[#0F172A]">
                    {doc.full_name}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {doc.experience_years} years experience · $
                    {Number(doc.consultation_fee).toFixed(0)} / visit
                  </p>

                  <div className="mt-2.5 flex items-center gap-1.5 text-xs">
                    <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
                    <span className="font-bold text-[#0F172A]">
                      {Number(doc.rating_avg).toFixed(1)}
                    </span>
                    <span className="text-slate-400">
                      ({doc.total_reviews} review{doc.total_reviews === 1 ? "" : "s"})
                    </span>
                  </div>

                  <Link
                    href={`/doctors/${doc.id}`}
                    className="mt-4 inline-flex w-full items-center justify-center rounded-lg bg-[#0D9488] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#0F766E]"
                  >
                    Book Appointment
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Why Choose Us */}
      <section
        id="why-choose-us"
        className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8"
      >
        <div className="rounded-3xl border border-teal-100 bg-gradient-to-r from-[#F0FDFA] via-white to-[#F0F9FF] p-8 sm:p-10 lg:p-12">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-[#0D9488] shadow-xs">
                <Users className="h-3.5 w-3.5" />
                Why Choose Us
              </span>
              <h2 className="mt-4 text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
                Connected care built around your schedule
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-600">
                Medico brings verified specialists, seamless appointment
                scheduling, lab report understanding, and instant AI triage into
                one modern patient portal — so you spend less time waiting and
                more time feeling your best.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <Link
                  href="/doctors"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0D9488] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#0F766E]"
                >
                  Find a Doctor
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/dashboard"
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#0F172A] transition hover:bg-slate-50"
                >
                  Open Dashboard
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-4 lg:col-span-6">
              {PLATFORM_STATS.map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-2xl border border-slate-200/80 bg-white p-5 text-center shadow-xs"
                >
                  <p className="text-2xl font-extrabold text-[#0D9488] sm:text-3xl">
                    {stat.value}
                  </p>
                  <p className="mt-1 text-xs font-medium text-slate-600">
                    {stat.label}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      {testimonials.length > 0 && (
        <section
          id="testimonials"
          className="mx-auto max-w-7xl px-4 pb-8 pt-2 sm:px-6 lg:px-8"
        >
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#0F172A] sm:text-3xl">
                Testimonials
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Verified feedback from patients who booked with Medico.
              </p>
            </div>
            <Link
              href="/doctors"
              className="text-sm font-semibold text-[#0D9488] hover:text-[#0F766E]"
            >
              View All Reviews →
            </Link>
          </div>

          <div className="mt-8 grid gap-5 md:grid-cols-3">
            {testimonials.map((item) => {
              const initials = item.patient_name
                .split(" ")
                .map((p) => p[0])
                .join("")
                .slice(0, 2)
                .toUpperCase();
              return (
                <div
                  key={item.id}
                  className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs"
                >
                  <div>
                    <div className="flex items-center gap-0.5 text-amber-400">
                      {Array.from({ length: item.rating }).map((_, idx) => (
                        <Star
                          key={idx}
                          className="h-4 w-4 fill-amber-400 text-amber-400"
                        />
                      ))}
                    </div>
                    <p className="mt-4 text-sm leading-relaxed text-slate-600">
                      &ldquo;{item.comment}&rdquo;
                    </p>
                  </div>
                  <div className="mt-5 flex items-center gap-3 border-t border-slate-100 pt-4">
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-teal-50 text-xs font-bold text-[#0D9488]">
                      {initials}
                    </div>
                    <div>
                      <p className="text-sm font-bold text-[#0F172A]">
                        {item.patient_name}
                      </p>
                      <p className="text-xs text-slate-500">
                        Verified visit with {item.doctor_name}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </main>
  );
}
