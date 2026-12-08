import React, { useRef, useState, UIEvent } from 'react';
import { X, Shield, CheckCircle2 } from 'lucide-react';
import { siteConfig } from '../siteConfig';

interface TermsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAccept: () => void;
  termsType?: 'generic' | 'business_core_os';
}

export function TermsModal({ isOpen, onClose, onAccept, termsType = 'generic' }: TermsModalProps) {
  const [hasScrolledToBottom, setHasScrolledToBottom] = useState(false);
  const contentRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const handleScroll = (e: UIEvent<HTMLDivElement>) => {
    const { scrollTop, scrollHeight, clientHeight } = e.currentTarget;
    // Add a 20px buffer to ensure it triggers even with rounding issues
    if (scrollHeight - scrollTop <= clientHeight + 20) {
      setHasScrolledToBottom(true);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
      <div className="bg-surface-900 border border-surface-800 rounded-3xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl">
        
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-surface-800 shrink-0">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-indigo-500/20 flex items-center justify-center border border-indigo-500/30">
              <Shield className="w-5 h-5 text-indigo-400" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Terms of Service</h2>
              <p className="text-xs text-surface-400">Please read entirely to accept</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="w-10 h-10 rounded-full flex items-center justify-center text-surface-400 hover:text-white hover:bg-surface-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div 
          ref={contentRef}
          onScroll={handleScroll}
          className="p-6 md:p-8 overflow-y-auto custom-scrollbar flex-1 prose prose-invert prose-slate max-w-none prose-sm"
        >
          <p className="text-surface-400 font-mono text-xs mb-8">
            Last Updated: {new Date().toLocaleDateString()}
          </p>

          {termsType === 'business_core_os' ? (
            <>
              <p>
                This Master Implementation, Modular Licensing, and Redistribution Agreement (the "Agreement") is entered into as of the date of acceptance (the "Effective Date") by and between <strong>{siteConfig.legalName || siteConfig.name}</strong> (the "Provider") and the purchasing business entity or individual (the "Client").
              </p>
    
              <h2 className="text-lg font-medium text-white mt-8 mb-4">1. DEFINITIONS</h2>
              <ul className="list-disc pl-6 space-y-2 text-surface-300">
                <li><strong>"Framework"</strong> refers to the Business Core Operating System (Business Core OS), including all proprietary operational modules, software architecture, and underlying systems engineered by Provider.</li>
                <li><strong>"Foundational Core"</strong> refers to the baseline deliverable encompassing <em>Strategic Discovery, Business Needs Analysis, Asset Collection & Brand Integration</em>, custom responsive web architecture, and the dedicated Sovereign Cloud Data Infrastructure & Vault ($0.00 / Free Included Base Setup).</li>
                <li><strong>"Add-On Feature Modules"</strong> refers to any of the operational software capabilities itemized in Provider's Master Feature Catalog (including but not limited to Point of Sale, Invoicing & Estimates, Dynamic Booking & Availability, Sovereign CRM & Loyalty, Adaptive Intake Forms, Universal Gift Cards, Direct Publishing Blog, Team Timeclock & Payroll, and Multi-Channel SMS & Email Campaigns) selected and commissioned by Client.</li>
                <li><strong>"Sovereign Data Vault"</strong> refers to Client's dedicated, private Google Firebase cloud database (Firestore), authentication (Auth), and storage repository over which Client retains 100% data sovereignty and root credentials, provisioned and included at zero ongoing software licensing cost.</li>
                <li><strong>"End-User"</strong> refers to any customer, client, staff member, or third-party entity engaging with the Framework deployed by Client.</li>
              </ul>
    
              <h2 className="text-lg font-medium text-white mt-8 mb-4">2. SERVICES AND SCOPE OF DELIVERY</h2>
              <div className="space-y-4 text-surface-300">
                <p><strong>2.1 Combined Discovery, Business Needs Analysis, Asset Collection & Brand Integration.</strong> Upon order placement, Provider shall execute the Foundational Core scope. This includes an in-depth operational workflow analysis, intake questionnaire assessment, brand asset extraction, color palette and typography integration, and responsive layout styling. Client agrees to deliver all necessary brand assets (vector logos, text copy, brand guidelines, and DNS registrar credentials) within fourteen (14) business days of kickoff. Foundational Core includes up to two (2) complimentary revision rounds for visual brand alignment.</p>
                <p><strong>2.2 Modular Add-On Configuration.</strong> Provider shall configure, integrate, and verify each Add-On Feature Module explicitly ordered by Client. Modules are delivered with complete feature functionality as defined in the official Master Offerings Catalog. Client may purchase and activate additional Add-On Feature Modules at any time via a supplemental Implementation Invoice issued by Provider without requiring a new master agreement.</p>
                <p><strong>2.3 Sovereign Data Vault Guarantee.</strong> Provider guarantees that all customer databases, order transactions, payment records, and business files are stored strictly within Client's dedicated private infrastructure. Once master deployment and credential transfer are finalized, Provider retains zero backdoor access, zero administrative visibility, and zero data rights. Provider shall never scan, sell, monetize, or train third-party artificial intelligence models on Client data.</p>
                <p><strong>2.4 Optional Cloud Care Retainer.</strong> Client may elect to subscribe to an ongoing Cloud Care & System Maintenance retainer. This subscription is 100% optional. If Client declines or cancels this retainer, the deployed Framework remains fully functional and perpetual, and Provider holds no further obligation to perform routine software maintenance, external API adaptation, or custom troubleshooting.</p>
                <p><strong>2.5 Self-Service Client Portal & Digital Record Access.</strong> Clients and authorized End-Users access digital invoices, formal estimates, appointment bookings, payment receipts, order fulfillment history, and profile records through Provider's secure self-service Client Portal (/portal).</p>
              </div>
    
              <h2 className="text-lg font-medium text-white mt-8 mb-4">3. COMPENSATION AND INVOICE BILLING</h2>
              <div className="space-y-4 text-surface-300">
                <p><strong>3.1 Implementation and Add-On Fees via Official Invoice.</strong> All implementation fees for the Foundational Core baseline and commissioned Add-On Feature Modules are determined based on Client's selected operational scope and explicitly itemized on Provider's official Implementation Invoice issued directly to Client. Payment of the agreed invoiced amount is due prior to system provisioning, code deployment, and credential handoff.</p>
                <p><strong>3.2 Zero Recurring Platform Software Fees.</strong> Provider charges zero mandatory monthly software licensing fees, zero seat fees, and zero order commission fees for the deployed core operating system software. The Sovereign Cloud Data Infrastructure & Vault is included free ($0.00) in the base foundation.</p>
                <p><strong>3.3 Third-Party Provider Pass-Through Costs.</strong> Client is solely responsible for usage costs directly assessed by third-party infrastructure providers that Client elects to link to their own accounts (such as Stripe/Square payment processing transaction percentages, optional SMS carrier fees via SMSGate/Twilio, Shippo postage label costs, or Google Cloud usage exceeding free-tier limits).</p>
                <p><strong>3.4 Late Payments.</strong> Any undisputed balance not paid when due shall bear interest at 1.5% per month or the maximum statutory rate permitted by New Jersey law.</p>
                <p><strong>3.5 Partial Payments & Mobilization Deposits.</strong> Invoices and Statements of Work may specify an upfront mobilization deposit (typically 50% of the total implementation fee) due upon execution to commence architecture provisioning. The remaining balance is payable upon milestone completion or live production cutover. Provider allows partial online payments via credit card, digital wallet, or Point of Sale register, with real-time balance tracking maintained in the Client Portal. All authorized partial payments are applied immediately against the outstanding invoice balance.</p>
              </div>
    
              <h2 className="text-lg font-medium text-white mt-8 mb-4">4. LICENSING, REDISTRIBUTION AND WHITE-LABEL RIGHTS</h2>
              <div className="space-y-4 text-surface-300">
                <p><strong>4.1 Perpetual License Grant.</strong> Upon full payment of the implementation fees, Provider grants Client a perpetual, worldwide, transferable, non-exclusive license to execute, utilize, modify, and display the Framework and all enabled Add-On Feature Modules.</p>
                <p><strong>4.2 White-Label and Redistribution Rights.</strong> Client possesses the explicit right to white-label, rebrand, adapt, and deploy the Framework for Client's internal business operations or to distribute customer-facing interfaces to Client's End-Users under Client's own brand identity and domain.</p>
                <p><strong>4.3 Intellectual Property Reservation.</strong> Provider retains all underlying proprietary copyright and intellectual property rights in and to the base system source architecture. This Agreement does not convey exclusive copyright ownership of Provider's core framework codebase, but rather a perpetual commercial operational license as set forth herein.</p>
              </div>
    
              <h2 className="text-lg font-medium text-white mt-8 mb-4">5. CLIENT RESPONSIBILITIES & ASSET SUBMISSIONS</h2>
              <div className="space-y-4 text-surface-300">
                <p><strong>5.1 Accurate Content & Permissions.</strong> Client represents and warrants that all text copy, trademarks, logos, audio files, images, and brand materials furnished to Provider for integration are owned by Client or properly licensed, and do not infringe on any third-party intellectual property or privacy rights.</p>
                <p><strong>5.2 Compliance with Laws.</strong> Client is solely responsible for compliance with industry-specific laws governing Client's operations, including state sales tax collection, TCPA regulations regarding SMS broadcast opt-ins, and PCI-DSS merchant compliance.</p>
              </div>

              <h2 className="text-lg font-medium text-white mt-8 mb-4">6. DISCLAIMER OF WARRANTIES</h2>
              <p className="text-surface-300 uppercase text-xs leading-relaxed">
                THE FRAMEWORK AND IMPLEMENTATION SERVICES ARE PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED. PROVIDER SPECIFICALLY DISCLAIMS ALL IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE, AND NON-INFRINGEMENT. PROVIDER DOES NOT WARRANT THAT SYSTEM FUNCTIONS WILL OPERATE COMPLETELY UNINTERRUPTED OR ERROR-FREE, OR THAT THIRD-PARTY APIS WILL NEVER ALTER THEIR SPECIFICATIONS.
              </p>
    
              <h2 className="text-lg font-medium text-white mt-8 mb-4">7. LIMITATION OF LIABILITY</h2>
              <p className="text-surface-300 uppercase text-xs leading-relaxed">
                UNDER NO CIRCUMSTANCES SHALL PROVIDER, ITS MEMBERS, OR AFFILIATES BE LIABLE FOR ANY INCIDENTAL, CONSEQUENTIAL, SPECIAL, PUNITIVE, OR INDIRECT DAMAGES ARISING FROM OR RELATED TO THIS AGREEMENT OR USE OF THE FRAMEWORK, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGES. PROVIDER'S TOTAL CUMULATIVE LIABILITY SHALL NOT EXCEED THE TOTAL IMPLEMENTATION FEES PAID BY CLIENT UNDER THE APPLICABLE ORDER.
              </p>
    
              <h2 className="text-lg font-medium text-white mt-8 mb-4">8. INDEMNIFICATION</h2>
              <p className="text-surface-300 mb-2">Client agrees to defend, indemnify, and hold harmless Provider and its officers, directors, and agents against any third-party claims, liabilities, damages, and legal expenses (including reasonable attorney fees) arising from: (a) Client's or End-Users' use of the system; (b) Client's breach of this Agreement; or (c) any content, products, or services sold or advertised by Client through the platform.</p>
    
              <h2 className="text-lg font-medium text-white mt-8 mb-4">9. GENERAL PROVISIONS</h2>
              <div className="space-y-4 text-surface-300">
                <p><strong>9.1 Governing Law and Jurisdiction.</strong> This Agreement shall be construed in accordance with the substantive laws of the State of New Jersey, without giving effect to conflict of laws principles. The parties consent to exclusive jurisdiction and venue in the state and federal courts located in Essex County, New Jersey.</p>
                <p><strong>9.2 Severability.</strong> If any provision is deemed unenforceable by a court of competent jurisdiction, the remaining provisions shall continue in full force and effect.</p>
                <p><strong>9.3 Entire Agreement.</strong> This Agreement constitutes the complete and exclusive understanding between Provider and Client concerning Business Core OS implementation and supersedes all prior proposals, marketing flyers, or discussions.</p>
              </div>
            </>
          ) : (
            <>
              <p>
                These General Terms of Service (the "Terms") govern the provision of products, services, or consulting by <strong>{siteConfig.legalName || siteConfig.name}</strong> (the "Provider") to the purchasing entity (the "Client").
              </p>
              
              <h2 className="text-lg font-medium text-white mt-8 mb-4">1. SERVICES AND PAYMENT</h2>
              <div className="space-y-4 text-surface-300">
                <p><strong>1.1 Delivery of Services.</strong> The Provider agrees to deliver the services, digital products, or physical goods as described in the invoice or order summary.</p>
                <p><strong>1.2 Payment Terms.</strong> Payment is due upon receipt unless otherwise stated. Late payments may incur a late fee of 1.5% per month or the highest rate permitted by law.</p>
                <p><strong>1.3 Refunds.</strong> All sales are final and non-refundable once services have been rendered or digital products delivered, unless explicitly agreed upon in writing.</p>
              </div>
              
              <h2 className="text-lg font-medium text-white mt-8 mb-4">2. DISCLAIMER OF WARRANTIES</h2>
              <p className="text-surface-300 uppercase text-xs leading-relaxed">
                ALL PRODUCTS AND SERVICES ARE PROVIDED "AS IS" WITHOUT WARRANTIES OF ANY KIND, WHETHER EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO IMPLIED WARRANTIES OF MERCHANTABILITY OR FITNESS FOR A PARTICULAR PURPOSE. THE PROVIDER DOES NOT WARRANT THAT THE SERVICES WILL BE UNINTERRUPTED OR ERROR-FREE.
              </p>
              
              <h2 className="text-lg font-medium text-white mt-8 mb-4">3. LIMITATION OF LIABILITY</h2>
              <p className="text-surface-300 uppercase text-xs leading-relaxed">
                IN NO EVENT SHALL THE PROVIDER BE LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, OR CONSEQUENTIAL DAMAGES. THE TOTAL CUMULATIVE LIABILITY UNDER THESE TERMS SHALL NOT EXCEED THE AMOUNT PAID BY THE CLIENT FOR THE SPECIFIC INVOICE.
              </p>
              
              <h2 className="text-lg font-medium text-white mt-8 mb-4">4. GENERAL PROVISIONS</h2>
              <div className="space-y-4 text-surface-300">
                <p><strong>4.1 Governing Law.</strong> This Agreement shall be governed by and construed in accordance with the laws of the Provider's primary jurisdiction.</p>
                <p><strong>4.2 Severability.</strong> If any provision of this Agreement is held to be invalid or unenforceable, the remaining provisions will remain in full force and effect.</p>
              </div>
            </>
          )}
        </div>

        {/* Footer actions */}
        <div className="p-6 border-t border-surface-800 bg-surface-950/50 shrink-0">
          <button
            onClick={() => {
              if (hasScrolledToBottom) {
                onAccept();
                onClose();
              }
            }}
            disabled={!hasScrolledToBottom}
            className={`w-full py-4 rounded-xl flex items-center justify-center gap-2 font-bold text-lg transition-all duration-300 ${
              hasScrolledToBottom 
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white shadow-lg shadow-indigo-500/20' 
                : 'bg-surface-800 text-surface-500 cursor-not-allowed'
            }`}
          >
            {hasScrolledToBottom ? (
              <>
                <CheckCircle2 className="w-6 h-6" />
                I Agree to the Terms
              </>
            ) : (
              'Scroll to bottom to agree'
            )}
          </button>
        </div>

      </div>
    </div>
  );
}
