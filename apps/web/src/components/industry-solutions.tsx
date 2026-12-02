export function IndustrySolutions() {
  return (
    <section id="industry" className="py-24 lg:py-32 bg-background">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-12">
          <h2 className="text-4xl lg:text-5xl font-bold tracking-tight text-primary">
            Industry Solutions
          </h2>
          <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">
            People Pilot addresses unique HR challenges across various industries.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
          <div className="rounded-2xl bg-card border border-shadow p-6 hover:border-primary transition-colors">
            <h3 className="text-xl font-bold text-primary mb-3">IT and Technology</h3>
            <p className="text-muted-foreground/60 text-sm">
              Fast-paced talent acquisition, remote team management, compliance with
              data protection regulations, and flexible work schedule coordination.
            </p>
          </div>

          <div className="rounded-2xl bg-card border border-shadow p-6 hover:border-primary transition-colors">
            <h3 className="text-xl font-bold text-primary mb-3">Healthcare</h3>
            <p className="text-muted-foreground/60 text-sm">
              Shift scheduling, credential tracking, licensing management, on-call
              rotation coordination and compliance with healthcare regulations.
            </p>
          </div>

          <div className="rounded-2xl bg-card border border-shadow p-6 hover:border-primary transition-colors">
            <h3 className="text-xl font-bold text-primary mb-3">Manufacturing</h3>
            <p className="text-muted-foreground/60 text-sm">
              Multi-shift workforce management, safety training tracking, overtime
              compliance, and cross-departmental coordination across sites.
            </p>
          </div>

          <div className="rounded-2xl bg-card border border-shadow p-6 hover:border-primary transition-colors">
            <h3 className="text-xl font-bold text-primary mb-3">Retail and E-commerce</h3>
            <p className="text-muted-foreground/60 text-sm">
              Seasonal hiring management, shift scheduling for peak hours, inventory
              coordination, and point-of-sale employee management.
            </p>
          </div>

          <div className="rounded-2xl bg-card border border-shadow p-6 hover:border-primary transition-colors">
            <h3 className="text-xl font-bold text-primary mb-3">Education</h3>
            <p className="text-muted-foreground/60 text-sm">
              Academic staff scheduling, course coordination, attendance tracking for
              faculty and students, and grading period management.
            </p>
          </div>

          <div className="rounded-2xl bg-card border border-shadow p-6 hover:border-primary transition-colors">
            <h3 className="text-xl font-bold text-primary mb-3">Professional Services</h3>
            <p className="text-muted-foreground/60 text-sm">
              Project-based resource allocation, time tracking for billable hours,
              client engagement coordination and multi-client organization support.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
