import type { Metadata } from "next";
import { DashboardClient } from "@/components/DashboardClient";

export const metadata: Metadata = {
  title: "Patient Dashboard — Medico",
  description:
    "Manage upcoming appointments, prescriptions, lab reports, and AI consultations.",
};

export default function DashboardPage() {
  return <DashboardClient />;
}
