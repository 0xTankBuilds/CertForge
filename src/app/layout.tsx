import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { ThemeProvider } from "@/components/theme-provider";
import { ProfileProvider } from "@/components/profiles/profile-provider";
import { ProfileGate } from "@/components/profiles/profile-gate";
import { CertProvider } from "@/components/cert/cert-provider";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
});

export const metadata: Metadata = {
  title: "CertForge",
  description: "Azure certification exam preparation tool",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={inter.variable} suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <ProfileProvider>
            <CertProvider>
              <ProfileGate>
                <DashboardLayout>{children}</DashboardLayout>
              </ProfileGate>
            </CertProvider>
          </ProfileProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
