import React, { useEffect, useRef } from 'react';
import { useLocation, Link } from 'react-router-dom';
import { 
  Shield, 
  Lock, 
  CheckCircle2, 
  Printer, 
  ArrowLeft, 
  Scale,
  ArrowDown
} from 'lucide-react';
import { siteConfig } from '../siteConfig';
import { useDynamicBranding } from '../hooks/useDynamicBranding';

interface TermsOfServiceProps {
  defaultTab?: 'terms' | 'privacy' | 'aup';
}

export function TermsOfService({ defaultTab }: TermsOfServiceProps) {
  const brand = useDynamicBranding();
  const legalEntity = brand.legalName || brand.name || siteConfig.legalName || 'Business Legal Name';
  const fullAddress = brand.address?.full || siteConfig.address?.full || 'Corporate Headquarters';
  const contactEmail = brand.email || siteConfig.email || '';
  const contactPhone = brand.phoneFormatted || brand.phone || siteConfig.phoneFormatted || '';
  const location = useLocation();
  const privacyRef = useRef<HTMLDivElement>(null);
  const termsRef = useRef<HTMLDivElement>(null);
  const aupRef = useRef<HTMLDivElement>(null);

  const scrollToSection = (section: 'privacy' | 'terms' | 'aup') => {
    let targetRef: React.RefObject<HTMLDivElement | null> | null = null;
    if (section === 'privacy') targetRef = privacyRef;
    if (section === 'terms') targetRef = termsRef;
    if (section === 'aup') targetRef = aupRef;

    if (targetRef && targetRef.current) {
      targetRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tabParam = params.get('tab') || defaultTab;
    const hash = location.hash.replace('#', '');

    const target = hash || tabParam;
    if (target === 'privacy' || target === 'privacy-policy') {
      setTimeout(() => scrollToSection('privacy'), 150);
    } else if (target === 'terms') {
      setTimeout(() => scrollToSection('terms'), 150);
    } else if (target === 'aup') {
      setTimeout(() => scrollToSection('aup'), 150);
    }
  }, [location, defaultTab]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100 pt-28 pb-24 relative overflow-hidden">
      {/* Background Ambience */}
      <div className="absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-primary-500/30 to-transparent" />
      <div className="absolute top-12 left-1/4 w-96 h-96 bg-primary-500/10 rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute top-1/3 right-10 w-80 h-80 bg-sky-500/10 rounded-full blur-[130px] pointer-events-none" />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 relative z-10">
        {/* Navigation Breadcrumb / Header */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8 print:hidden">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs font-semibold text-surface-400 hover:text-primary-400 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back to Home</span>
          </Link>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              onClick={handlePrint}
              className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-surface-900 border border-surface-800 text-surface-300 hover:text-white hover:border-surface-700 text-xs font-medium transition-colors cursor-pointer"
              title="Print or Save as PDF"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        {/* Page Hero Banner */}
        <div className="bg-surface-900/70 border border-surface-800 rounded-3xl p-6 sm:p-10 mb-10 backdrop-blur-md shadow-2xl">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-6">
            <div className="flex items-start gap-4">
              <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary-500/20 to-sky-500/20 border border-primary-500/30 flex items-center justify-center shrink-0 shadow-inner">
                <Shield className="w-7 h-7 text-primary-400" />
              </div>
              <div>
                <div className="inline-flex items-center gap-2 px-2.5 py-0.5 rounded-full bg-primary-500/10 text-primary-400 border border-primary-500/20 text-[11px] font-mono font-semibold mb-1">
                  <span>Official Legal Documentation</span>
                  {brand.address?.city && (
                    <>
                      <span>•</span>
                      <span>{brand.address.city}, {brand.address.state || ''}</span>
                    </>
                  )}
                </div>
                <h1 className="text-2xl sm:text-4xl font-display font-bold text-surface-50">
                  Legal & Privacy Center
                </h1>
                <p className="text-xs sm:text-sm text-surface-400 mt-1 max-w-xl">
                  Full text for {legalEntity}: Privacy Policy, Sovereign Data Vault Guarantee, Master Terms of Service, and Acceptable Use Policy.
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right text-xs text-surface-400 font-mono space-y-0.5 border-t sm:border-t-0 pt-3 sm:pt-0 border-surface-800">
              <p><strong className="text-surface-200">Entity:</strong> {legalEntity}</p>
              {((siteConfig as any).tax?.isUez || (siteConfig as any).features?.enableUezTax) ? (
                <p><strong className="text-surface-200">Status:</strong> NJ UEZ Certified Business</p>
              ) : (
                <p><strong className="text-surface-200">Status:</strong> Registered Business Entity</p>
              )}
              <p><strong className="text-surface-200">Jurisdiction:</strong> {brand.address?.city ? `${brand.address.city}, ${brand.address.state || ''}` : 'Governing Law State'}</p>
              <p><strong className="text-surface-200">Updated:</strong> {new Date().toLocaleDateString()}</p>
            </div>
          </div>

          {/* Quick Jump Buttons (Scrolls down page) */}
          <div className="mt-8 pt-6 border-t border-surface-800/80 print:hidden">
            <p className="text-[11px] font-mono uppercase tracking-wider text-surface-400 font-bold mb-3 flex items-center gap-1.5">
              <span>Quick Jump to Section</span>
              <ArrowDown className="w-3.5 h-3.5 text-primary-400" />
            </p>
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              <button
                type="button"
                onClick={() => scrollToSection('privacy')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-all whitespace-nowrap cursor-pointer border bg-emerald-500/10 text-emerald-300 border-emerald-500/30 hover:bg-emerald-500/20 hover:border-emerald-500/50 shadow-sm"
              >
                <Lock className="w-4 h-4 text-emerald-400" />
                <span>1. Privacy Policy & Sovereign Guarantee</span>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('terms')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-all whitespace-nowrap cursor-pointer border bg-primary-500/10 text-primary-300 border-primary-500/30 hover:bg-primary-500/20 hover:border-primary-500/50 shadow-sm"
              >
                <Scale className="w-4 h-4 text-primary-400" />
                <span>2. Terms of Service</span>
              </button>

              <button
                type="button"
                onClick={() => scrollToSection('aup')}
                className="flex items-center gap-2 px-4 py-2.5 rounded-xl font-semibold text-xs sm:text-sm transition-all whitespace-nowrap cursor-pointer border bg-amber-500/10 text-amber-300 border-amber-500/30 hover:bg-amber-500/20 hover:border-amber-500/50 shadow-sm"
              >
                <Shield className="w-4 h-4 text-amber-400" />
                <span>3. Acceptable Use Policy</span>
              </button>
            </div>
          </div>
        </div>

        {/* =========================================================================
            ALL DOCUMENTS ON ONE CONTINUOUS PAGE (Firebase & Google Verification)
           ========================================================================= */}
        <div className="space-y-12">
          {/* =======================================================================
              SECTION 1: PRIVACY POLICY & SOVEREIGN DATA VAULT GUARANTEE
             ======================================================================= */}
          <section 
            id="privacy" 
            ref={privacyRef}
            className="scroll-mt-28 bg-surface-900/60 backdrop-blur-md border border-surface-800 rounded-3xl p-6 sm:p-12 space-y-10 shadow-xl leading-relaxed text-surface-300"
          >
            <div>
              <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                <span className="text-xs uppercase font-mono tracking-widest text-emerald-400 font-bold flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  Document 9.0 • Privacy Policy
                </span>
                <span className="text-xs text-surface-500 font-mono">
                  Sovereign Data Vault Guarantee
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-surface-100">
                Privacy Policy & Sovereign Data Vault Guarantee
              </h2>
              <p className="text-xs text-surface-400 font-mono mt-1">
                For {legalEntity} • {fullAddress}
              </p>
            </div>

            {/* Sovereign Data Vault Guarantee Callout Box */}
            <div className="p-6 rounded-3xl bg-gradient-to-br from-emerald-500/15 via-surface-900 to-sky-500/10 border-2 border-emerald-500/30 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center text-emerald-400">
                  <Shield className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-emerald-300">
                    The Sovereign Data Vault Guarantee
                  </h3>
                  <p className="text-xs text-surface-300">
                    An uncompromising commitment to client privacy and complete data ownership.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3.5 rounded-xl bg-surface-950/70 border border-emerald-500/20">
                  <h4 className="text-xs font-bold text-emerald-300 flex items-center gap-2 mb-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    100% In-House Private Cloud
                  </h4>
                  <p className="text-xs text-surface-400 leading-snug">
                    All customer profiles, transactions, financial logs, and files reside exclusively inside Client's private Google Firebase infrastructure.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-surface-950/70 border border-emerald-500/20">
                  <h4 className="text-xs font-bold text-emerald-300 flex items-center gap-2 mb-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Zero Provider Backdoors
                  </h4>
                  <p className="text-xs text-surface-400 leading-snug">
                    Root administrative keys belong solely to you. Once handoff is complete, we maintain zero administrative visibility or telemetry scrapers.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-surface-950/70 border border-emerald-500/20">
                  <h4 className="text-xs font-bold text-emerald-300 flex items-center gap-2 mb-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Zero Data Selling or Renting
                  </h4>
                  <p className="text-xs text-surface-400 leading-snug">
                    We NEVER sell, broker, lease, or monetize your business records, contacts, or invoices to third-party data aggregators.
                  </p>
                </div>

                <div className="p-3.5 rounded-xl bg-surface-950/70 border border-emerald-500/20">
                  <h4 className="text-xs font-bold text-emerald-300 flex items-center gap-2 mb-1">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    Zero AI Model Training
                  </h4>
                  <p className="text-xs text-surface-400 leading-snug">
                    Your private business data, audio recordings, and creative projects are NEVER used to train external public artificial intelligence models.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                1. INFORMATION WE COLLECT DIRECTLY
              </h3>
              <p className="text-sm">
                When you interact with {legalEntity} through our public website ({brand.domain || siteConfig.domain || 'our website'}), interactive modals, booking forms, or direct contact links, we collect:
              </p>
              <ul className="space-y-2 text-sm list-disc pl-5">
                <li>
                  <strong className="text-surface-100">Direct Contact Information:</strong> Name, business entity, email address, mobile phone number, physical mailing address, and project notes submitted via our Connect Modal or Booking Portal.
                </li>
                <li>
                  <strong className="text-surface-100">Billing & Transaction Records:</strong> Invoicing details, order numbers, and payment status. Credit card payments are handled directly by PCI-DSS compliant third-party payment gateways (Stripe, Square). We never store raw credit card numbers on our servers.
                </li>
                <li>
                  <strong className="text-surface-100">Technical Diagnostics:</strong> Non-personally identifiable diagnostic data (browser user agent, referral page, anonymized performance metrics) used to maintain website uptime and security.
                </li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                2. HOW WE USE YOUR INFORMATION
              </h3>
              <p className="text-sm">We use the direct information collected solely to:</p>
              <ul className="space-y-1.5 text-sm list-disc pl-5">
                <li>Prepare and deliver Statements of Work, Implementation Invoices, and project estimates.</li>
                <li>Coordinate audio engineering sessions, music mastering, and creative image commissions.</li>
                <li>Encode and deliver smart NFC physical products, smart paper, and adhesive decals.</li>
                <li>Deliver scheduled calendar appointments and direct video consultation invitations.</li>
                <li>Comply with federal, state, and local commercial tax obligations in New Jersey.</li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                3. DISCLOSURE OF INFORMATION
              </h3>
              <p className="text-sm">
                We will only disclose your direct contact or transaction records under the following circumstances:
              </p>
              <ul className="space-y-1.5 text-sm list-disc pl-5">
                <li>
                  <strong className="text-surface-100">By Legal Mandate:</strong> Where required by valid subpoena, court order, or applicable state or federal law.
                </li>
                <li>
                  <strong className="text-surface-100">Essential Infrastructure Providers:</strong> To licensed merchant payment processors (Stripe/Square) and legal/tax counsel operating under strict non-disclosure obligations.
                </li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                4. DATA SECURITY & RETENTION
              </h3>
              <p className="text-sm">
                We implement industry-standard cryptographic, administrative, and physical measures to safeguard operational records. Communications sent via our forms are encrypted in transit via TLS 1.3. Business invoices and financial records are retained in compliance with New Jersey commercial and tax record retention standards.
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                5. YOUR RIGHTS & PRIVACY INQUIRIES
              </h3>
              <p className="text-sm">
                You possess the right to request access to, correction of, or deletion of your direct contact records on file with us at any time. For all inquiries or data requests, please contact:
              </p>
              <div className="p-4 rounded-2xl bg-surface-950 border border-surface-800 text-xs font-mono space-y-1">
                <p><strong className="text-surface-100">{legalEntity}</strong></p>
                <p>Attention: Privacy & Compliance Desk</p>
                <p>{fullAddress}</p>
                {contactEmail && <p>Email: <a href={`mailto:${contactEmail}`} className="text-primary-400 hover:underline">{contactEmail}</a></p>}
                {contactPhone && <p>Phone: <a href={`tel:${contactPhone.replace(/\D/g, '')}`} className="text-primary-400 hover:underline">{contactPhone}</a></p>}
              </div>
            </div>
          </section>

          {/* =======================================================================
              SECTION 2: TERMS OF SERVICE (MASTER IMPLEMENTATION AGREEMENT)
             ======================================================================= */}
          <section 
            id="terms" 
            ref={termsRef}
            className="scroll-mt-28 bg-surface-900/60 backdrop-blur-md border border-surface-800 rounded-3xl p-6 sm:p-12 space-y-10 shadow-xl leading-relaxed text-surface-300"
          >
            <div>
              <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                <span className="text-xs uppercase font-mono tracking-widest text-primary-400 font-bold flex items-center gap-1.5">
                  <Scale className="w-3.5 h-3.5" />
                  Document 10.0 • Master Agreement
                </span>
                <span className="text-xs text-surface-500 font-mono">
                  Modular Architecture & Multi-Service Terms
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-surface-100">
                Terms of Service & Master Implementation Agreement
              </h2>
              <p className="text-xs text-surface-400 font-mono mt-1">
                For {legalEntity} • Effective upon order placement or invoice payment
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-primary-500/10 border border-primary-500/20 text-xs sm:text-sm text-primary-200 flex items-start gap-3">
              <Shield className="w-5 h-5 text-primary-400 shrink-0 mt-0.5" />
              <div>
                <strong className="text-primary-100">Zero Ongoing Software Rent Guarantee:</strong> Once your custom Business Core OS, custom web application, or creative assets are deployed, you own perpetual commercial operational rights with zero mandatory recurring software seat licenses or platform tax.
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                1. DEFINITIONS
              </h3>
              <ul className="space-y-2.5 text-sm list-disc pl-5">
                <li>
                  <strong className="text-surface-100">"Framework"</strong> refers to the Business Core Operating System (Business Core OS), custom web architecture, interactive modules, software tools, client portals, and codebase engineered and deployed by Provider ({legalEntity}).
                </li>
                <li>
                  <strong className="text-surface-100">"Foundational Core"</strong> refers to the baseline deliverable encompassing discovery, business operational needs analysis, brand integration, responsive web architecture, SSL encryption, and dedicated Sovereign Cloud Data Infrastructure ($0.00 / Free Included Base Setup).
                </li>
                <li>
                  <strong className="text-surface-100">"Add-On Feature Modules"</strong> refers to operational software capabilities itemized in Provider's Master Catalog (e.g., Point of Sale, Invoicing & Estimates, Dynamic Booking & Availability, Sovereign CRM & Loyalty, Adaptive Intake Forms, Gift Cards, Blog CMS, Team Timeclock & Payroll, Multi-Channel SMS & Email, and Video Consultation Rooms).
                </li>
                <li>
                  <strong className="text-surface-100">"Sovereign Data Vault"</strong> refers to Client's dedicated, private Google Firebase cloud database (Firestore), authentication (Auth), and storage repository over which Client holds 100% data sovereignty and root credentials, provisioned at zero ongoing software licensing cost.
                </li>
                <li>
                  <strong className="text-surface-100">"Deliverables"</strong> means all custom code, configured modules, compiled assets, audio productions, graphic artwork, physical smart NFC products, and documentation delivered by Provider.
                </li>
                <li>
                  <strong className="text-surface-100">"End-User"</strong> refers to any customer, client, guest, staff member, or third-party entity engaging with the Framework deployed by Client.
                </li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                2. SERVICES AND SCOPE OF DELIVERY
              </h3>
              <div className="space-y-3 text-sm">
                <p>
                  <strong className="text-surface-100">2.1. Website & Software Engineering:</strong> Upon execution and order placement, Provider executes baseline discovery, operational workflow analysis, brand ingestion, custom styling, and DNS deployment. Client agrees to deliver brand assets within fourteen (14) business days of kickoff. Baseline setup includes up to two (2) complimentary revision rounds for visual alignment.
                </p>
                <p>
                  <strong className="text-surface-100">2.2. Modular Add-On Configuration:</strong> Provider shall configure and verify each Add-On Feature Module explicitly commissioned in the applicable Statement of Work or Implementation Invoice. Client may commission additional modules at any time via a supplemental invoice without requiring a new master agreement.
                </p>
                <p>
                  <strong className="text-surface-100">2.3. Audio Engineering & Music Production:</strong> Provider provides professional on-location/home-visit recording, studio vocal tracking, Waves audio processing (including F6-RTA, C1 Suite, SSL Channel Strip, and WLM Loudness Metering), vocal tuning, mixing, and mastering. Client represents and warrants they hold all copyright and performance rights to provided source recordings and instrumentals. Full commercial rights to finalized masters transfer to Client upon full invoice settlement.
                </p>
                <p>
                  <strong className="text-surface-100">2.4. AI Creative Artwork & Character Transformations:</strong> Provider provides custom digital key art portraits, stylized character transformations (e.g., anime, superhero, and concept art), and commercial branding graphics. Finalized commissioned visuals are delivered with personal or commercial display rights as agreed upon in the project scope.
                </p>
                <p>
                  <strong className="text-surface-100">2.5. Smart NFC Products & Stationary:</strong> Provider supplies NFC smart cards, interactive smart paper (for stationary advertising, menus, and brochures), and adhesive NFC sticker decals programmed to launch custom websites, portals, or vCards. Physical NFC goods include a thirty (30) day replacement guarantee against hardware chip defects under normal usage.
                </p>
                <p>
                  <strong className="text-surface-100">2.6. Optional Cloud Care Retainer:</strong> Client may elect to subscribe to an ongoing Cloud Care & System Maintenance retainer. This subscription is 100% optional. If Client declines or cancels this retainer, the deployed systems remain fully functional, operational, and perpetual.
                </p>
                <p>
                  <strong className="text-surface-100">2.7. Self-Service Client Portal & Digital Record Access:</strong> Clients and authorized End-Users access digital invoices, formal estimates, appointment bookings, payment receipts, order fulfillment history, and profile records through Provider's secure self-service Client Portal (`/portal`).
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                3. COMPENSATION AND INVOICE BILLING
              </h3>
              <div className="space-y-3 text-sm">
                <p>
                  <strong className="text-surface-100">3.1. Official Invoicing:</strong> All implementation fees for software, audio sessions, artwork, and physical hardware are explicitly itemized on Provider's official Implementation Invoices. Invoices are payable via credit card, ACH, or secure payment links prior to credential handoff and master delivery.
                </p>
                <p>
                  <strong className="text-surface-100">3.2. Zero Platform Software Fees:</strong> Provider charges zero mandatory monthly software licensing fees, zero seat fees, and zero order commission fees for the deployed core operating system software.
                </p>
                <p>
                  <strong className="text-surface-100">3.3. Third-Party Pass-Through Costs:</strong> Client is solely responsible for usage costs directly assessed by third-party infrastructure providers that Client elects to link to their own accounts (such as Stripe/Square payment processing transaction percentages, optional SMS carrier fees via SMSGate/Twilio, Shippo postage label costs, or Google Cloud usage exceeding free-tier limits).
                </p>
                <p>
                  <strong className="text-surface-100">3.4. Late Payments:</strong> Any undisputed balance not paid when due shall bear interest at 1.5% per month or the maximum statutory rate permitted by New Jersey law.
                </p>
                <p>
                  <strong className="text-surface-100">3.5. Partial Payments & Mobilization Deposits:</strong> Invoices and Statements of Work may specify an upfront mobilization deposit (typically 50% of the total implementation fee) due upon execution to commence architecture provisioning. The remaining balance is payable upon milestone completion or live production cutover. Provider allows partial online payments via credit card, digital wallet, or Point of Sale register, with real-time balance tracking maintained in the Client Portal. All authorized partial payments are applied immediately against the outstanding invoice balance.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                4. LICENSING, REDISTRIBUTION AND WHITE-LABEL RIGHTS
              </h3>
              <div className="space-y-3 text-sm">
                <p>
                  <strong className="text-surface-100">4.1. Perpetual License Grant:</strong> Upon full payment of the Implementation Invoice, Provider grants Client a perpetual, worldwide, transferable, non-exclusive license to execute, utilize, modify, and display the Framework and all enabled Add-On Feature Modules.
                </p>
                <p>
                  <strong className="text-surface-100">4.2. White-Label and Redistribution Rights:</strong> Client possesses the explicit right to white-label, rebrand, adapt, and deploy the Framework for Client's internal business operations or to distribute customer-facing interfaces to Client's End-Users under Client's own brand identity and domain name.
                </p>
                <p>
                  <strong className="text-surface-100">4.3. Intellectual Property Reservation:</strong> Provider retains all underlying proprietary copyright and intellectual property rights in and to the base system source architecture. This Agreement conveys a perpetual commercial operational license, not an exclusive assignment of the base framework source code.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                5. CLIENT RESPONSIBILITIES & ASSET SUBMISSIONS
              </h3>
              <div className="space-y-3 text-sm">
                <p>
                  <strong className="text-surface-100">5.1. Accurate Content & Ownership:</strong> Client represents and warrants that all text, logos, audio tracks, images, and brand materials furnished to Provider are owned by Client or properly licensed, and do not infringe on any third-party intellectual property or privacy rights.
                </p>
                <p>
                  <strong className="text-surface-100">5.2. Compliance with Laws:</strong> Client is solely responsible for compliance with industry-specific laws governing Client's operations, including state sales tax collection, TCPA regulations regarding SMS broadcast opt-ins, and PCI-DSS merchant compliance.
                </p>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                6. DISCLAIMER OF WARRANTIES
              </h3>
              <p className="text-xs uppercase text-surface-400 leading-relaxed font-mono">
                THE FRAMEWORK, CREATIVE DELIVERABLES, AND IMPLEMENTATION SERVICES ARE PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED. PROVIDER SPECIFICALLY DISCLAIMS ALL IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. PROVIDER DOES NOT WARRANT THAT SYSTEM FUNCTIONS WILL OPERATE COMPLETELY UNINTERRUPTED OR ERROR-FREE, OR THAT THIRD-PARTY APIS (E.G., STRIPE, SHIPPO, GOOGLE) WILL NEVER ALTER THEIR SPECIFICATIONS.
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                7. LIMITATION OF LIABILITY
              </h3>
              <p className="text-xs uppercase text-surface-400 leading-relaxed font-mono">
                UNDER NO CIRCUMSTANCES SHALL PROVIDER, ITS MEMBERS, OR AFFILIATES BE LIABLE FOR ANY INCIDENTAL, CONSEQUENTIAL, SPECIAL, PUNITIVE, OR INDIRECT DAMAGES (INCLUDING LOSS OF PROFITS, DATA LOSS, SYSTEM DOWNTIME, OR BUSINESS INTERRUPTION) ARISING FROM OR RELATED TO THIS AGREEMENT OR USE OF THE DELIVERABLES. PROVIDER'S TOTAL CUMULATIVE MONETARY LIABILITY SHALL NOT EXCEED THE TOTAL FEES ACTUALLY PAID BY CLIENT UNDER THE APPLICABLE INVOICE.
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                8. GOVERNING LAW & JURISDICTION
              </h3>
              <p className="text-sm">
                This Agreement shall be construed in accordance with the substantive laws of the <strong>State of New Jersey</strong>. The parties consent to exclusive jurisdiction and venue in the state and federal courts located in <strong>Essex County, New Jersey</strong>.
              </p>
            </div>
          </section>

          {/* =======================================================================
              SECTION 3: ACCEPTABLE USE POLICY (AUP)
             ======================================================================= */}
          <section 
            id="aup" 
            ref={aupRef}
            className="scroll-mt-28 bg-surface-900/60 backdrop-blur-md border border-surface-800 rounded-3xl p-6 sm:p-12 space-y-10 shadow-xl leading-relaxed text-surface-300"
          >
            <div>
              <div className="flex items-center justify-between flex-wrap gap-2 mb-2">
                <span className="text-xs uppercase font-mono tracking-widest text-amber-400 font-bold flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5" />
                  Document 8.0 • Acceptable Use Policy
                </span>
                <span className="text-xs text-surface-500 font-mono">
                  Operational Standards & Anti-Abuse
                </span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-surface-100">
                Acceptable Use Policy (AUP)
              </h2>
              <p className="text-xs text-surface-400 font-mono mt-1">
                Governing Business Core OS, Cloud Portals, and Communication Modules
              </p>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                1. SOVEREIGN DEPLOYMENT & RESOURCE INTEGRITY
              </h3>
              <p className="text-sm">
                Each Business Core OS deployment operates in a dedicated, sovereign private cloud instance. Users agree to operate their instance responsibly:
              </p>
              <ul className="space-y-1.5 text-sm list-disc pl-5">
                <li>You may not attempt to reverse engineer, decompile, or tamper with the underlying core source framework.</li>
                <li>You may not execute automated scripts or stress tests that purposefully degrade, flood, or bypass security rules on external service gateways (e.g., Google Cloud, Stripe, Square, Shippo).</li>
              </ul>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                2. PROHIBITED USES & COMPLIANCE
              </h3>
              <div className="space-y-3 text-sm">
                <p>You may not utilize Business Core OS or any integrated add-on capability to:</p>
                <ul className="space-y-2 list-disc pl-5">
                  <li>
                    <strong className="text-surface-100">Violate Laws:</strong> Conduct or promote unlawful commercial activities, including copyright or trademark infringement, unauthorized gambling, or sale of illicit contraband.
                  </li>
                  <li>
                    <strong className="text-surface-100">Payment Fraud:</strong> Process fraudulent credit card transactions, stolen cards, or engage in money laundering through connected payment gateways.
                  </li>
                  <li>
                    <strong className="text-surface-100">Spam, Phishing & Unsolicited Marketing:</strong>
                    <ul className="list-circle pl-5 mt-1 space-y-1 text-xs text-surface-400">
                      <li><strong>Email Campaigns:</strong> All email communications sent through SMTP modules must comply strictly with the CAN-SPAM Act. Sending unsolicited bulk emails to scraped or purchased lists is strictly prohibited.</li>
                      <li><strong>SMS Broadcast Marketing:</strong> All text message broadcasts sent through SMS modules must comply with the Telephone Consumer Protection Act (TCPA) and require verifiable prior express written consent with clear opt-out mechanisms ("Reply STOP to cancel").</li>
                    </ul>
                  </li>
                  <li>
                    <strong className="text-surface-100">Malicious Code:</strong> Distribute malware, spyware, trojans, ransomware, or host deceptive credential harvesting pages.
                  </li>
                  <li>
                    <strong className="text-surface-100">Harassment & Hate Speech:</strong> Defame, harass, threaten, or promote violence against individuals or groups.
                  </li>
                </ul>
              </div>
            </div>

            <div className="space-y-4">
              <h3 className="text-lg font-bold text-surface-100 border-b border-surface-800 pb-2">
                3. ENFORCEMENT & REPORTING ABUSE
              </h3>
              <p className="text-sm">
                Provider reserves the right to investigate credible reports of illegal activity or severe policy violations. While Provider does not monitor Client's private sovereign database, if a deployment is reported for fraudulent payment processing, severe phishing, or criminal activity, Provider reserves the right to report such conduct to competent law enforcement and cloud infrastructure authorities.
              </p>
              <div className="p-4 rounded-2xl bg-surface-950 border border-surface-800 text-xs font-mono space-y-1">
                <p><strong className="text-surface-100">Report Policy Violations:</strong></p>
                {contactEmail && <p>Email: <a href={`mailto:${contactEmail}`} className="text-primary-400 hover:underline">{contactEmail}</a></p>}
                {contactPhone && <p>Phone: <a href={`tel:${contactPhone.replace(/\D/g, '')}`} className="text-primary-400 hover:underline">{contactPhone}</a></p>}
                <p>Address: {fullAddress}</p>
              </div>
            </div>
          </section>
        </div>

        {/* Global Footer Quick Navigation */}
        <div className="mt-12 text-center text-xs text-surface-500 font-mono space-y-2 print:hidden">
          <p>
            © {new Date().getFullYear()} {legalEntity}. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => scrollToSection('privacy')}
              className="hover:underline cursor-pointer text-emerald-400 font-bold"
            >
              Privacy Policy & Sovereign Guarantee
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => scrollToSection('terms')}
              className="hover:underline cursor-pointer text-primary-400 font-bold"
            >
              Terms of Service
            </button>
            <span>•</span>
            <button
              type="button"
              onClick={() => scrollToSection('aup')}
              className="hover:underline cursor-pointer text-amber-400 font-bold"
            >
              Acceptable Use Policy
            </button>
            <span>•</span>
            <Link to="/nfc" className="text-surface-400 hover:text-white hover:underline">
              Smart NFC Products
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

