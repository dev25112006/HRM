export function Footer() {
  return (
    <footer className="bg-background py-20 border-t">
      <div className="max-w-7xl mx-auto px-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 mb-12">
          {/* Left Column */}
          <div className="flex flex-col gap-4">
            <div>
              <span className="text-xl font-bold text-primary">MYR</span>
              <span className="text-sm text-muted">HRM</span>
            </div>
            <p className="text-muted-foreground/60 text-sm">
              Premium HRM SaaS platform for employee management, attendance, leave,
              payroll and recruitment.
            </p>
          </div>

          {/* Navigation Links */}
          <div>
            <h4 className="font-semibold text-primary mb-3">Product</h4>
            <ul className="space-y-2 text-sm text-muted-foreground/60">
              <li><a href="#product" className="hover:text-primary transition-colors">Product</a></li>
              <li>
  <a
    href="#demonstration"
    className="hover:text-primary transition-colors"
  >
    Demo
  </a>
</li>
              <li><a href="#pricing" className="hover:text-primary transition-colors">Pricing</a></li>
              <li><a href="#industry" className="hover:text-primary transition-colors">Solutions</a></li>
            </ul>
          </div>

          {/* Solutions */}
          <div>
            <h4 className="font-semibold text-primary mb-3">Solutions</h4>
            <ul className="space-y-2 text-sm text-muted-foreground/60">
              <li><a href="#industry" className="hover:text-primary transition-colors">IT and Technology</a></li>
              <li><a href="#industry" className="hover:text-primary transition-colors">Healthcare</a></li>
              <li><a href="#industry" className="hover:text-primary transition-colors">Manufacturing</a></li>
              <li><a href="#industry" className="hover:text-primary transition-colors">Retail</a></li>
            </ul>
          </div>

          {/* Company */}
          <div>
            <h4 className="font-semibold text-primary mb-3">Company</h4>
            <ul className="space-y-2 text-sm text-muted-foreground/60">
              <li><a href="#contact" className="hover:text-primary transition-colors">About</a></li>
              <li><a href="#contact" className="hover:text-primary transition-colors">Careers</a></li>
              <li><a href="#contact" className="hover:text-primary transition-colors">Contact</a></li>
            </ul>
          </div>
        </div>

        {/* Bottom Section */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-6 pt-8 border-t border-border">
          <div>
            <h5 className="font-semibold text-primary mb-3">Resources</h5>
            <ul className="space-y-2 text-sm text-muted-foreground/60">
              <li><a href="#faq" className="hover:text-primary transition-colors">FAQ</a></li>
              <a href="#security" className="hover:text-primary transition-colors">
  Security
</a>
            <a href="#integrations" className="hover:text-primary transition-colors">
  Integrations
</a>  
            </ul>
          </div>

          <div>
            <h5 className="font-semibold text-primary mb-3">Legal</h5>
            <ul className="space-y-2 text-sm text-muted-foreground/60">
              <li><a href="#terms" className="hover:text-primary transition-colors">Terms of Service</a></li>
              <li>
  <a href="#privacy" className="hover:text-primary transition-colors">
    Privacy Policy
  </a>
</li>
<li>
  <a href="#cookie" className="hover:text-primary transition-colors">
    Cookie Policy
  </a>
</li>
            </ul>
          </div>

          {/* Social/Contact */}
          <div>
            <h5 className="font-semibold text-primary mb-3">Contact</h5>
            <ul className="space-y-2 text-sm text-muted-foreground/60">
              <li>
                <a href="mailto:info@hrm-software.com" className="hover:text-primary transition-colors">
                  info@hrm-software.com
                </a>
              </li>
              <li>
                <a href="tel:+1-800-HRM-HYBRID" className="hover:text-primary transition-colors">
                  +1-800-HRM-HYBRID
                </a>
              </li>
            </ul>
          </div>
        </div>

        {/* Bottom Bar */}
        <div className="pt-6 border-t border-border flex flex-col lg:flex-row justify-between align-center gap-4 text-xs text-muted-foreground">
          <span>© 2024 Hybrid HRM. All rights reserved.</span>
          <div className="flex gap-4">
            <a href="#terms" className="hover:text-primary transition-colors">
              Terms of Service
            </a>
            <a href="#privacy" className="hover:text-primary transition-colors">
              Privacy Policy
            </a>
            <a href="#cookie" className="hover:text-primary transition-colors">
              Cookie Policy
            </a>
          </div>
        </div>
      </div>
    </footer>
  );
}