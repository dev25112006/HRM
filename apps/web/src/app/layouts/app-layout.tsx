import "./globals.css";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "HRM",
  description: "HRM SaaS Platform",
};

export default function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="bg-background text-foreground">
        {children}
      </body>
    </html>
  );
}