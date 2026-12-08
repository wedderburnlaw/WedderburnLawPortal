import React from 'react';
import { X, FileText, Send, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { Product } from '../../types';

interface StoreQuoteModalProps {
  quoteItem: { product: Product; addons: any[] };
  quoteForm: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    company: string;
    preferredMethod: string;
    timeline: string;
    notes: string;
  };
  onFormChange: (field: string, value: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  onClose: () => void;
  isSubmitting: boolean;
  submitError: string;
  successResult: { invoiceNumber: string } | null;
}

export function StoreQuoteModal({
  quoteItem,
  quoteForm,
  onFormChange,
  onSubmit,
  onClose,
  isSubmitting,
  submitError,
  successResult,
}: StoreQuoteModalProps) {
  return (
    <div className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4 z-[80] overflow-y-auto">
      <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-xl overflow-hidden shadow-2xl my-8">
        <div className="p-6 border-b border-surface-800 flex justify-between items-center sticky top-0 bg-surface-900/95 backdrop-blur-md z-10">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/10 border border-amber-500/20 rounded-xl text-amber-400">
              <FileText className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-white">Request Scope Quote</h2>
              <p className="text-xs text-surface-400 mt-0.5">Submit requirements for formal review and tailored pricing</p>
            </div>
          </div>
          <button 
            onClick={onClose}
            className="p-2 hover:bg-surface-800 rounded-full transition-colors text-surface-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {successResult ? (
          <div className="p-8 text-center space-y-4">
            <div className="w-16 h-16 bg-emerald-500/10 border border-emerald-500/20 rounded-full flex items-center justify-center mx-auto text-emerald-400">
              <CheckCircle2 className="w-8 h-8" />
            </div>
            <h3 className="text-2xl font-bold text-white">Quote Request Received!</h3>
            <p className="text-surface-300 text-sm max-w-md mx-auto leading-relaxed">
              Your inquiry has been submitted as a draft scope estimate (<strong>#{successResult.invoiceNumber}</strong>). Our team is reviewing your requirements and will follow up with your formal proposal.
            </p>
            <div className="p-4 bg-surface-950 border border-surface-800 rounded-xl text-xs text-surface-400 max-w-md mx-auto text-left space-y-1">
              <p className="font-semibold text-surface-200">What happens next?</p>
              <p>&bull; Prices remain in administrative review until officially approved as an invoice.</p>
              <p>&bull; You can review the scope anytime from your client portal.</p>
            </div>
            <div className="pt-4 flex justify-center gap-3">
              <Link
                to="/portal"
                className="px-5 py-2.5 bg-primary-500 hover:bg-primary-400 text-surface-950 rounded-xl font-bold text-sm transition-colors"
              >
                View in Client Portal
              </Link>
              <button
                onClick={onClose}
                className="px-5 py-2.5 bg-surface-800 hover:bg-surface-700 text-white rounded-xl font-medium text-sm transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="p-6 space-y-5" autoComplete="on">
            {/* Product Summary Banner */}
            <div className="p-4 bg-surface-950 border border-surface-800 rounded-xl">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-xs uppercase font-bold text-amber-400">Item in Inquiry</span>
                  <h4 className="font-bold text-base text-surface-100">{quoteItem.product.name}</h4>
                </div>
                <span className="font-bold text-emerald-400 text-sm">
                  {quoteItem.product.quoteOnly && !quoteItem.product.showPriceOnQuote ? (
                    <span className="text-amber-400 text-xs font-semibold">Quote on Request</span>
                  ) : (
                    <>
                      {quoteItem.product.quoteOnly && <span className="text-xs text-surface-400 font-normal mr-1">Base:</span>}
                      ${(quoteItem.product.price || 0).toFixed(2)}
                    </>
                  )}
                </span>
              </div>
              {!quoteItem.product.hideAddonsOnQuote && quoteItem.addons.length > 0 && (
                <div className="mt-3 pt-3 border-t border-surface-800">
                  <span className="text-xs font-semibold text-surface-400 block mb-1">
                    Included Add-on Modules ({quoteItem.addons.length}):
                  </span>
                  <div className="space-y-1">
                    {quoteItem.addons.map((addon: any, idx: number) => (
                      <div key={idx} className="flex justify-between text-xs text-surface-300">
                        <span>+ {addon.name}</span>
                        <span className="text-emerald-400">
                          {quoteItem.product.quoteOnly && !quoteItem.product.showPriceOnQuote ? (
                            <span className="text-amber-400 text-xs font-semibold">Included in Scope</span>
                          ) : (
                            `+$${(addon.price || 0).toFixed(2)}`
                          )}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {submitError && (
              <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-xs">
                {submitError}
              </div>
            )}

            {/* Form fields */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="quote-first-name" className="block text-xs font-semibold text-surface-400 mb-1">First Name *</label>
                <input
                  id="quote-first-name"
                  name="given-name"
                  type="text"
                  autoComplete="given-name"
                  required
                  value={quoteForm.firstName}
                  onChange={e => onFormChange('firstName', e.target.value)}
                  placeholder="Jane"
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>
              <div>
                <label htmlFor="quote-last-name" className="block text-xs font-semibold text-surface-400 mb-1">Last Name</label>
                <input
                  id="quote-last-name"
                  name="family-name"
                  type="text"
                  autoComplete="family-name"
                  value={quoteForm.lastName}
                  onChange={e => onFormChange('lastName', e.target.value)}
                  placeholder="Doe"
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>
              <div>
                <label htmlFor="quote-email" className="block text-xs font-semibold text-surface-400 mb-1">Email Address *</label>
                <input
                  id="quote-email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  value={quoteForm.email}
                  onChange={e => onFormChange('email', e.target.value)}
                  placeholder="jane@company.com"
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>
              <div>
                <label htmlFor="quote-phone" className="block text-xs font-semibold text-surface-400 mb-1">Phone Number</label>
                <input
                  id="quote-phone"
                  name="tel"
                  type="tel"
                  autoComplete="tel"
                  value={quoteForm.phone}
                  onChange={e => onFormChange('phone', e.target.value)}
                  placeholder="(555) 000-0000"
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="quote-company" className="block text-xs font-semibold text-surface-400 mb-1">Company / Organization</label>
                <input
                  id="quote-company"
                  name="organization"
                  type="text"
                  autoComplete="organization"
                  value={quoteForm.company}
                  onChange={e => onFormChange('company', e.target.value)}
                  placeholder="Acme Enterprises LLC"
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-surface-400 mb-1">Target Timeline</label>
                <select
                  value={quoteForm.timeline}
                  onChange={e => onFormChange('timeline', e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                >
                  <option value="Urgent (Within 1 week)">Urgent (Within 1 week)</option>
                  <option value="Within 2-4 weeks">Within 2-4 weeks</option>
                  <option value="1-2 months">1-2 months</option>
                  <option value="Flexible / Planning ahead">Flexible / Planning ahead</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-surface-400 mb-1">Preferred Contact</label>
                <select
                  value={quoteForm.preferredMethod}
                  onChange={e => onFormChange('preferredMethod', e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-amber-500 transition-colors"
                >
                  <option value="email">Email</option>
                  <option value="phone">Phone Call</option>
                  <option value="sms">SMS Text</option>
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-surface-400 mb-1">Project Details &amp; Custom Requirements</label>
                <textarea
                  rows={3}
                  value={quoteForm.notes}
                  onChange={e => onFormChange('notes', e.target.value)}
                  placeholder="Describe any custom integrations, special requests, or delivery requirements..."
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl p-3 text-sm text-surface-100 focus:outline-none focus:border-amber-500 transition-colors resize-none"
                />
              </div>
            </div>

            <div className="pt-2 flex gap-3">
              <button
                type="button"
                onClick={onClose}
                className="flex-1 px-4 py-3 bg-surface-800 hover:bg-surface-700 text-white rounded-xl font-medium text-sm transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="flex-[2] px-4 py-3 bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-surface-950 rounded-xl font-bold text-sm transition-all shadow-lg shadow-amber-500/20 flex items-center justify-center gap-2"
              >
                {isSubmitting ? (
                  <div className="w-5 h-5 border-2 border-surface-950 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Send className="w-4 h-4" /> Submit Scope Request
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
