import { Sun, Moon, Shield, Users, Calendar, Building, Globe } from "lucide-react";

export function ProductDemonstration() {
  return (
    <section id="demonstration" className="py-24 lg:py-32 bg-background">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-12">
          <h2 className="text-4xl lg:text-5xl font-bold tracking-tight text-primary">
            Interactive Product Demonstration
          </h2>
          <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">
            Explore role-specific capabilities using isolated sample data.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Admin Dashboard Preview */}
          <div className="rounded-2xl overflow-hidden bg-card border border-shadow shadow-sm hover:shadow-md transition-shadow">
            <div className="p-6 border-b border-border">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-primary">Admin Dashboard</h3>
                  <p className="text-xs text-muted-foreground">Platform Administrator</p>
                </div>
                <span className="text-xs text-primary/80">Full Access</span>
              </div>
            </div>
            <div className="p-4">
              <ul className="text-xs text-muted-foreground/50 space-y-1">
                <li>Manage SaaS organizations and subscriptions</li>
                <li>View platform-wide analytics</li>
                <li>User management across all tenants</li>
                <li>Configure platform settings</li>
                <li>View organization memberships</li>
              </ul>
            </div>
          </div>

          {/* HR Dashboard Preview */}
          <div className="rounded-2xl overflow-hidden bg-card border border-shadow shadow-sm hover:shadow-md transition-shadow">
            <div className="p-6 border-b border-border">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-primary">HR Dashboard</h3>
                  <p className="text-xs text-muted-foreground">HR Manager</p>
                </div>
                <span className="text-xs text-primary/80">HR Access</span>
              </div>
            </div>
            <div className="p-4">
              <ul className="text-xs text-muted-foreground/50 space-y-1">
                <li>Manage employees and attendance</li>
                <li>Approve leave requests</li>
                <li>View workforce analytics</li>
                <li>Configure HR policies</li>
                <li>Recruitment pipeline</li>
              </ul>
            </div>
          </div>

          {/* Employee Portal Preview */}
          <div className="rounded-2xl overflow-hidden bg-card border border-shadow shadow-sm hover:shadow-md transition-shadow">
            <div className="p-6 border-b border-border">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-semibold text-primary">Employee Portal</h3>
                  <p className="text-xs text-muted-foreground">Employee</p>
                </div>
                <span className="text-xs text-primary/80">Self-Service</span>
              </div>
            </div>
            <div className="p-4">
              <ul className="text-xs text-muted-foreground/50 space-y-1">
                <li>View own attendance records</li>
                <li>Submit leave requests</li>
                <li>Access payslips</li>
                <li>Profile management</li>
                <li>Self check-in/check-out</li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-border">
          <p className="text-sm text-muted-foreground">
            Product demonstration using isolated sample data. No real customer or
            employee information is exposed. Role capabilities reflect actual
            implemented functionality.
          </p>
        </div>
      </div>
    </section>
  );
}