import Link from "next/link";
import { Sun, Moon, Shield, Users, Calendar, Building, CheckCircle } from "lucide-react";

export function Hero() {
  return (
    <section
      id="hero"
      className="min-h-[80vh] relative overflow-hidden bg-background"
    >
      <div className="relative grid min-h-[80vh] lg:min-h-[90vh] gap-6 lg:gap-8 md:grid-cols-2 items-center">
        <div className="relative flex flex-col items-start lg:items-center pt-10">
          <div className="rounded-2xl overflow-hidden bg-card border border-border shadow-sm">
            <div className="p-6">
              <p className="text-sm text-muted-foreground mb-4">
                Product demonstration using isolated sample data. No real customer or
                employee information is exposed.
              </p>
            </div>
          </div>
        </div>

        <div className="self-start lg:self-start pt-10 lg:pt-0">
          <h1 className="text-5xl lg:text-6xl font-bold tracking-tight text-primary leading-[1.1]">
            One Intelligent Platform to Manage Your Entire Workforce
          </h1>

          <p className="text-lg lg:text-xl text-muted-foreground mb-6 max-w-2xl">
            People Pilot simplifies employee management, attendance tracking, leave
            management, payroll processing, recruitment, and overall workforce
            operations into a single intelligent platform.
          </p>

          <div className="flex flex-wrap gap-3 mb-8">
            <Link href="/register"
              className="bg-primary text-white rounded-full px-6 py-3 text-lg font-medium transition-all hover:bg-primary/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Start Free Trial
            </Link>
            <a
             href="#product"
              className="bg-white/20 text-primary rounded-full px-6 py-3 text-lg font-medium transition-all hover:bg-primary/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Explore Platform
            </a>
          </div>

          <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
            <div className="flex items-start gap-3">
              <CheckCircle className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-primary">99.9% Uptime</p>
                <p className="text-sm text-muted-foreground">Reliable platform availability</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Users className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-primary">Multi-Tenant</p>
                <p className="text-sm text-muted-foreground">Organization isolation</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Calendar className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-primary">Compliance-Ready</p>
                <p className="text-sm text-muted-foreground">Role-based access control</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Building className="h-5 w-5 text-primary flex-shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-primary">Global Reach</p>
                <p className="text-sm text-muted-foreground">Worldwide organizations</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

