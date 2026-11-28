export function SecurityTrust() {
  return (
    <section id="security" className="py-24 lg:py-32 bg-background">
      <div className="max-w-7xl mx-auto px-6">
        <div className="text-center mb-12">
          <h2 className="text-4xl lg:text-5xl font-bold tracking-tight text-primary">
            Security and Trust
          </h2>
          <p className="text-muted-foreground mt-3 max-w-2xl mx-auto">
            Enterprise-grade security protecting your workforce data.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8">
          {/* Authentication */}
          <div className="rounded-2xl bg-card border border-shadow p-6">
            <h3 className="text-xl font-bold text-primary mb-4">Authentication</h3>
            <ul className="space-y-2 text-sm text-muted-foreground/60">
              <li>Secure JWT-based authentication with refresh token rotation</li>
              <li>Email verification flow for new accounts</li>
              <li>Password reset functionality</li>
              <li>Session expiry with automatic logout</li>
            </ul>
          </div>

          {/* RBAC */}
          <div className="rounded-2xl bg-card border border-shadow p-6">
            <h3 className="text-xl font-bold text-primary mb-4">Role-Based Access Control</h3>
            <ul className="space-y-2 text-sm text-muted-foreground/60">
              <li>
                Platform Admin: Full platform administration and organization management
              </li>
              <li>
                Client Admin: Organization-scoped management with tenant isolation
              </li>
              <li>
                HR Manager: Workforce operations within assigned permissions
              </li>
              <li>
                Employee: Self-service access to own records only
              </li>
            </ul>
          </div>

          {/* Tenant Isolation */}
          <div className="rounded-2xl bg-card border border-shadow p-6">
            <h3 className="text-xl font-bold text-primary mb-4">Organization-Level Tenant Isolation</h3>
            <ul className="space-y-2 text-sm text-muted-foreground/60">
              <li>
                Each organization&apos;s data is isolated and inaccessible to other tenants
              </li>
              <li>
                Queries automatically filter by organizationId from authenticated session
              </li>
              <li>
                Platform admins cannot access tenant records without explicit
                authorization and scope
              </li>
            </ul>
          </div>

          {/* Session Handling */}
          <div className="rounded-2xl bg-card border border-shadow p-6">
            <h3 className="text-xl font-bold text-primary mb-4">Secure Session Handling</h3>
            <ul className="space-y-2 text-sm text-muted-foreground/60">
              <li>HttpOnly cookies for refresh token storage</li>
              <li>Access tokens with short expiration and rotation</li>
              <li>Token blacklisting on logout</li>
              <li>Concurrent session management</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-8 border-t border-border text-center text-sm text-muted-foreground">
          <p>
            Security features described above reflect implemented capabilities. For
            verified compliance certifications and encryption standards, contact
            sales or review the official security documentation.
          </p>
        </div>
      </div>
    </section>
  );
}
