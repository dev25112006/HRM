import Link from "next/link";
import { Home, Users, Calendar, FileText, DollarSign, Briefcase, Clipboard, BarChart, Bot, Settings, Circle, Crown } from "lucide-react";
import { BrandLogo } from '@/components/branding/BrandLogo';

export function Sidebar() {
  const pathname = window.location.pathname;
  
  const navItems = [
    { href: "/dashboard", label: "Dashboard", icon: "Home" },
    { href: "/employees", label: "Employees", icon: "Users" },
    { href: "/attendance", label: "Attendance", icon: "Calendar" },
    { href: "/leaves", label: "Leaves", icon: "FileText" },
    { href: "/payroll", label: "Payroll", icon: "DollarSign" },
    { href: "/recruitment", label: "Recruitment", icon: "Briefcase" },
    { href: "/performance", label: "Performance", icon: "Clipboard" },
    { href: "/reports", label: "Reports", icon: "BarChart" },
    { href: "/ai-assistant", label: "AI Assistant", icon: "Bot" },
  ];

  const bottomNavItems = [
    { href: "/settings", label: "Settings", icon: "Settings", isSpecial: true },
    { href: "/support", label: "Support", icon: "CircleHelp" },
    { href: "/upgrade", label: "Upgrade Plan", icon: "Crown", isSpecial: true },
  ];

  return (
    <nav className="fixed inset-y-0 left-0 z-50 w-24 transition-all duration-300 bg-navy-900 border-r border-navy-800">
      <div className="flex h-16 items-center px-3">
        <BrandLogo className="h-10 w-14 rounded-md" />
      </div>
      <div className="flex-1 space-y-2 px-2">
        {navItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg px-3 py-2 flex items-center gap-2 text-sm font-medium transition-colors ${isActive ? "bg-amber-600/20 text-amber-400" : "text-slate-400 hover:bg-navy-800 hover:text-white"}`}
            >
              {item.icon && <i className={`lucide-${item.icon} h-4 w-4`} />}{item.label}
            </Link>
          );
        })}
      </div>
      <div className="pt-6 space-y-2">
        {bottomNavItems.map((item) => {
          const isActive = pathname === item.href;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`rounded-lg px-3 py-2 flex items-center gap-2 text-xs font-medium transition-colors ${item.isSpecial ? (isActive ? "border-amber-500 text-amber-400" : "text-slate-400 hover:bg-navy-800 hover:text-white") : (isActive ? "bg-amber-600/20 text-amber-400" : "text-slate-400 hover:bg-navy-800 hover:text-white")}`}
            >
              {item.icon && <i className={`lucide-${item.icon} h-4 w-4`} />}{item.label}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
