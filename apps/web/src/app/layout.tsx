
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "People Pilot | Human Resource Management",
  description:
    "A modern HRM SaaS platform for employee management, attendance, leave, payroll and workforce administration.",
  keywords: [
    "People Pilot",
    "HRM",
    "HR software",
    "employee management",
    "attendance management",
    "HR SaaS",
  ],
  authors: [{ name: "People Pilot" }],
  creator: "People Pilot",
  robots: {
    index: true,
    follow: true,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="bg-background text-foreground">
        <ThemeProvider><AppShell>{children}</AppShell></ThemeProvider>
      </body>
    </html>
  );
}


