
import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { ThemeProvider } from "@/components/providers/ThemeProvider";
import { AppShell } from "@/components/layout/AppShell";
import "./globals.css";

export const metadata: Metadata = {
  title: "MYR HRM | Human Resource Management",
  description:
    "A modern HRM SaaS platform for employee management, attendance, leave, payroll and workforce administration.",
  keywords: [
    "MYR HRM",
    "HRM",
    "HR software",
    "employee management",
    "attendance management",
    "HR SaaS",
  ],
  authors: [{ name: "MYR HRM" }],
  creator: "MYR HRM",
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


