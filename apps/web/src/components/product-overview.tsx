import { Users, Calendar, CheckCircle, Building } from "lucide-react";

export function ProductOverview() {
  return (
    <section id="product" className="py-24 lg:py-32 bg-background">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-12">
          <h2 className="text-4xl lg:text-5xl font-bold tracking-tight text-primary">
            Product Overview
          </h2>
          <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">
            People Pilot provides a comprehensive suite of tools to manage your entire
            workforce efficiently and compliantly.
          </p>
        </div>
      </div>
    </section>
  );
}
