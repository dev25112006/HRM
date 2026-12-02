
"use client";

import Link from "next/link";
import { useState, useEffect } from "react";
import { Sun, Moon, Menu, X } from "lucide-react";
import { BrandLogo } from '@/components/branding/BrandLogo';

const navigationLinks = [
  { label: "Home", href: "#hero" },
  { label: "Product", href: "#product" },
  { label: "Demo", href: "#demonstration" },
  { label: "Pricing", href: "#pricing" },
  { label: "Solutions", href: "#industry" },
  { label: "Security", href: "#security" },
  { label: "Integrations", href: "#integrations" },
];

export function Navigation() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    const handler = () => setScrollY(window.scrollY);

    window.addEventListener("scroll", handler);
    handler();

    return () => window.removeEventListener("scroll", handler);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileOpen ? "hidden" : "";

    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileOpen]);

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 backdrop-blur border-b border-border/50 transition-all duration-300 ${
        scrollY > 20
          ? "bg-sidebar/95 text-sidebar-foreground shadow-md"
          : "bg-sidebar/90 text-sidebar-foreground shadow-sm"
      }`}
    >
      <div className="max-w-7xl mx-auto px-6 h-20">
        <div className="flex items-center justify-between h-full">
          {/* Logo */}
          <Link href="/" className="flex items-center gap-1">
            <BrandLogo className="h-12 w-48 rounded-md" />
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-7">
            {navigationLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="text-sidebar-foreground/80 hover:text-primary transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>

          {/* Desktop Authentication */}
          <div className="hidden md:flex items-center gap-4">
            <Link
              href="/login"
              className="text-amber-300 hover:text-amber-200 transition-colors"
            >
              Login
            </Link>

            <Link
              href="/register"
              className="px-5 py-2.5 rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
            >
              Register
            </Link>
          </div>

          {/* Mobile Controls */}
          <div className="flex items-center gap-3 md:hidden">
            <Link href="/login" className="text-primary text-sm">
              Login
            </Link>

            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="p-2 rounded-lg hover:bg-white/10"
              aria-label={mobileOpen ? "Close menu" : "Open menu"}
              aria-expanded={mobileOpen}
            >
              {mobileOpen ? (
                <X className="h-6 w-6 text-primary" />
              ) : (
                <Menu className="h-6 w-6 text-primary" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 top-20 z-40 bg-black/50 backdrop-blur-sm md:hidden">
          <div className="bg-white w-full p-6 shadow-xl space-y-5">
            {navigationLinks.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileOpen(false)}
                className="block text-lg text-gray-700 hover:text-primary transition-colors"
              >
                {item.label}
              </Link>
            ))}

            <div className="pt-4 border-t border-gray-200">
              <Link
                href="/register"
                onClick={() => setMobileOpen(false)}
                className="block w-full text-center px-5 py-3 rounded-lg bg-primary text-white"
              >
                Get Started
              </Link>
            </div>
          </div>
        </div>
      )}
    </nav>
  );
}
