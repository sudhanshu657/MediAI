import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { AuthModal } from "@/components/AuthModal";
import { Footer } from "@/components/Footer";
import { Navbar } from "@/components/Navbar";
import { AuthProvider } from "@/context/AuthContext";
import "./globals.css";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Medico — Medical Appointments & AI Healthcare Platform",
  description:
    "Book top-rated doctors, manage appointments, analyze lab reports, and consult our Instant AI Doctor all in one place.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="flex min-h-screen flex-col bg-white font-sans text-[#0F172A] antialiased">
        <AuthProvider>
          <Navbar />
          <div className="flex-1">{children}</div>
          <Footer />
          <AuthModal />
        </AuthProvider>
      </body>
    </html>
  );
}
