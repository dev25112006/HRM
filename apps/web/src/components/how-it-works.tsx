import { Building, CheckCircle, Users, Calendar } from "lucide-react";

export function HowItWorks() {
  return (
    <section id="how-it-works" className="py-24 lg:py-32 bg-background">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-12">
          <h2 className="text-4xl lg:text-5xl font-bold tracking-tight text-primary">
            How It Works
          </h2>
          <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">
            Get started in just a few simple steps.
          </p>
        </div>

        <div className="grid md:grid-cols-3 gap-6">
          <div className="rounded-2xl bg-card border border-shadow p-8 text-center relative flex flex-col items-start">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-6 flex-shrink-0">
              <Building className="h-7 w-7 text-primary" />
            </div>
            <h3 className="text-2xl font-bold text-primary mb-3">Create an Organization</h3>
            <p className="text-muted-foreground/60 text-sm">
              Sign up and set up your company profile. Verify account and company
              details to activate your organization.
            </p>
          </div>

          <div className="rounded-2xl bg-card border border-shadow p-8 text-center relative flex flex-col items-start">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-6 flex-shrink-0">
              <CheckCircle className="h-7 w-7 text-primary" />
            </div>
            <h3 className="text-2xl font-bold text-primary mb-3">Verify Account</h3>
            <p className="text-muted-foreground/60 text-sm">
              Complete email verification and company validation. Configure branches
              and departments to organize your workforce.
            </p>
          </div>

          <div className="rounded-2xl bg-card border border-shadow p-8 text-center relative flex flex-col items-start">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-6 flex-shrink-0">
              <Users className="h-7 w-7 text-primary" />
            </div>
            <h3 className="text-2xl font-bold text-primary mb-3">Configure Settings</h3>
            <p className="text-muted-foreground/60 text-sm">
              Set up work schedules, HR policies, and organizational structure.
              Define roles and permissions for your team.
            </p>
          </div>

          <div className="rounded-2xl bg-card border border-shadow p-8 text-center relative flex flex-col items-start">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-6 flex-shrink-0">
              <Calendar className="h-7 w-7 text-primary" />
            </div>
            <h3 className="text-2xl font-bold text-primary mb-3">Invite Employees</h3>
            <p className="text-muted-foreground/60 text-sm">
              Send invitations to employees via email. Each recipient sets up their
              account and gains role-based access.
            </p>
          </div>

          <div className="rounded-2xl bg-card border border-shadow p-8 text-center relative flex flex-col items-start">
            <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center mb-6 flex-shrink-0">
              <Calendar className="h-7 w-7 text-primary" />
            </div>
            <h3 className="text-2xl font-bold text-primary mb-3">Start Managing</h3>
            <p className="text-muted-foreground/60 text-sm">
              Begin managing attendance, leave, payroll and recruitment. Every
              employee&apos;s data is isolated by organization.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
