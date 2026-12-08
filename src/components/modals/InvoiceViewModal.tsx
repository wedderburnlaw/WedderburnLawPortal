import React, { useState } from 'react';
import { 
  Receipt, 
  Printer, 
  X, 
  ExternalLink, 
  Copy, 
  Check, 
  Send, 
  CreditCard, 
  CheckCircle2, 
  Clock, 
  Building2, 
  Mail, 
  Phone, 
  MapPin, 
  Calendar, 
  ShieldCheck, 
  FileText, 
  Sparkles, 
  DollarSign, 
  AlertCircle, 
  Edit2,
  Scale
} from 'lucide-react';
import QRCode from 'react-qr-code';
import { siteConfig } from '../../siteConfig';

export interface InvoiceViewModalProps {
  isOpen: boolean;
  onClose: () => void;
  invoice: any | null;
  onEdit?: (invoice: any) => void;
}

export function formatInvoiceDate(val: any): string {
  if (!val) return 'N/A';
  try {
    if (typeof val.toDate === 'function') {
      return val.toDate().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    if (val instanceof Date) {
      return val.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    if (typeof val._seconds === 'number') {
      return new Date(val._seconds * 1000).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  } catch (e) {}
  return String(val);
}

export function formatInvoiceDateTime(val: any): string {
  if (!val) return 'N/A';
  try {
    if (typeof val.toDate === 'function') {
      return val.toDate().toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
    if (val instanceof Date) {
      return val.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
    if (typeof val._seconds === 'number') {
      return new Date(val._seconds * 1000).toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
    const d = new Date(val);
    if (!isNaN(d.getTime())) {
      return d.toLocaleString('en-US', { month: 'short', day: 'numeric', year: 'numeric', hour: '2-digit', minute: '2-digit' });
    }
  } catch (e) {}
  return String(val);
}

export function InvoiceViewModal({ isOpen, onClose, invoice, onEdit }: InvoiceViewModalProps) {
  const [copiedLink, setCopiedLink] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState(false);

  if (!isOpen || !invoice) return null;

  const total = Number(invoice.totalAmount ?? invoice.total ?? ((invoice.subtotal || 0) + (invoice.tax || 0)));
  const paid = (invoice.status === 'paid' || invoice.status === 'completed') 
    ? (Number(invoice.paidAmount) > 0 ? Number(invoice.paidAmount) : total) 
    : Number(invoice.paidAmount || 0);
  const balance = Math.max(0, total - paid);
  const isPaid = invoice.status === 'paid' || balance <= 0.009;
  const isEstimate = invoice.type === 'estimate';
  const invoiceNumber = invoice.invoiceNumber || (invoice.id ? `INV-${invoice.id.slice(-6).toUpperCase()}` : 'INV-DOCUMENT');

  const publicLink = `${window.location.origin}/checkout?invoice=${encodeURIComponent(invoiceNumber)}`;

  const handleCopyLink = () => {
    navigator.clipboard.writeText(publicLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handlePrint = () => {
    window.print();
  };

  const handleSendReceipt = async () => {
    const recipientEmail = (invoice.clientEmail || invoice.customerEmail || '').toLowerCase().trim();
    if (!recipientEmail || !recipientEmail.includes('@')) {
      alert('No valid client email address found on this invoice.');
      return;
    }
    setIsSending(true);
    setSendSuccess(false);
    try {
      const res = await fetch('/api/invoice-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: invoiceNumber,
          clientName: invoice.clientName || invoice.customerName || recipientEmail.split('@')[0],
          clientEmail: recipientEmail,
          clientPhone: invoice.clientPhone || invoice.customerPhone || undefined,
          amount: total.toFixed(2),
          dueDate: invoice.dueDate || new Date().toISOString().split('T')[0],
          notes: invoice.notes || `${isPaid ? 'Payment confirmation receipt' : 'Digital invoice'} from ${siteConfig.name}.`,
          channel: 'email'
        })
      });
      if (res.ok) {
        setSendSuccess(true);
        setTimeout(() => setSendSuccess(false), 4000);
      } else {
        const err = await res.json().catch(() => ({}));
        alert(`Could not send: ${err.error || 'Server error'}`);
      }
    } catch (e: any) {
      alert(`Dispatch error: ${e.message}`);
    } finally {
      setIsSending(false);
    }
  };

  // Payment Plan breakdown
  const plan = invoice.paymentPlan;
  const hasPlan = Boolean(plan?.enabled && Array.isArray(plan?.schedule) && plan.schedule.length > 0);

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-hidden print:p-0 print:bg-white print:static print:inset-auto">
      {/* Print isolation style */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #printable-invoice-modal, #printable-invoice-modal * {
            visibility: visible;
          }
          #printable-invoice-modal {
            position: absolute;
            left: 0;
            top: 0;
            width: 100% !important;
            margin: 0 !important;
            padding: 24px !important;
            background: white !important;
            color: black !important;
            box-shadow: none !important;
            border: none !important;
          }
          .no-print {
            display: none !important;
          }
        }
      `}</style>

      <div 
        id="printable-invoice-modal"
        className="bg-surface-900 border border-surface-800 rounded-3xl max-w-3xl w-full max-h-[92vh] sm:max-h-[90vh] flex flex-col shadow-2xl relative my-auto print:my-0 print:border-none print:shadow-none print:bg-white print:text-black print:w-full print:max-w-none print:max-h-none text-surface-100 overflow-hidden"
      >
        {/* Action Toolbar (Pinned Header, Hidden in Print) */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-800 p-4 sm:p-6 bg-surface-900/95 backdrop-blur-md shrink-0 z-10 print:hidden">
          <div className="flex items-center gap-2">
            <div className={`p-2 rounded-xl ${isPaid ? 'bg-emerald-500/10 text-emerald-400' : isEstimate ? 'bg-purple-500/10 text-purple-400' : 'bg-sky-500/10 text-sky-400'}`}>
              <Receipt className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-sm text-surface-200">
                {isPaid ? 'Official Tax Invoice & Paid Receipt' : isEstimate ? 'Project Estimate & Proposal' : 'Official Payable Invoice'}
              </span>
              <p className="text-[11px] text-surface-500 font-mono">#{invoiceNumber}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={handlePrint}
              className="px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-surface-700"
              title="Print Document or Save as PDF"
            >
              <Printer className="w-3.5 h-3.5 text-primary-400" />
              <span>Print / PDF</span>
            </button>

            <button
              type="button"
              onClick={handleCopyLink}
              className="px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-surface-700"
              title="Copy Customer Payment & Receipt URL"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-surface-400" />}
              <span>{copiedLink ? 'Copied Link' : 'Copy Link'}</span>
            </button>

            <a
              href={publicLink}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-surface-700"
              title="Open Public Customer View in New Tab"
            >
              <ExternalLink className="w-3.5 h-3.5 text-surface-400" />
              <span>Public View</span>
            </a>

            <button
              type="button"
              onClick={handleSendReceipt}
              disabled={isSending}
              className="px-3 py-1.5 bg-primary-500/15 hover:bg-primary-500/25 text-primary-300 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-primary-500/30 disabled:opacity-50"
              title="Dispatch to client email"
            >
              <Send className="w-3.5 h-3.5 text-primary-400" />
              <span>{isSending ? 'Sending...' : sendSuccess ? 'Dispatched!' : isPaid ? 'Email Receipt' : 'Send Invoice'}</span>
            </button>

            {onEdit && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(invoice);
                }}
                className="px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-surface-700"
                title="Edit Document"
              >
                <Edit2 className="w-3.5 h-3.5 text-surface-400" />
                <span>Edit</span>
              </button>
            )}

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer border border-surface-700 ml-1"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Scrollable Document Body */}
        <div className="flex-1 overflow-y-auto overscroll-contain p-6 sm:p-10 space-y-6 custom-scrollbar print:overflow-visible print:p-0 print:space-y-6">
          {/* ─── DOCUMENT HEADER ─── */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-6 border-b border-surface-800 pb-6 print:border-gray-300">
            <div>
              <div className="flex items-center gap-3">
                <img 
                  src={siteConfig.logo} 
                alt={siteConfig.name} 
                className="h-10 w-auto object-contain print:h-8"
                onError={(e: any) => { e.target.style.display = 'none'; }}
              />
              <div>
                <h2 className="text-2xl font-black text-white print:text-black tracking-tight">
                  {siteConfig.name}
                </h2>
                <p className="text-xs text-surface-400 print:text-gray-600 font-medium">
                  {siteConfig.tax?.businessName || siteConfig.legalName || siteConfig.name}
                </p>
              </div>
            </div>

            <div className="mt-3 text-xs text-surface-400 print:text-gray-600 space-y-0.5 leading-relaxed">
              <p className="flex items-center gap-1.5">
                <MapPin className="w-3 h-3 text-surface-500 print:hidden" />
                <span>{siteConfig.address?.full || `${siteConfig.tax?.address}, ${siteConfig.tax?.cityStateZip}`}</span>
              </p>
              <p className="flex items-center gap-1.5">
                <Mail className="w-3 h-3 text-surface-500 print:hidden" />
                <span>{siteConfig.email}</span>
              </p>
              <p className="flex items-center gap-1.5">
                <Phone className="w-3 h-3 text-surface-500 print:hidden" />
                <span>{siteConfig.phoneFormatted || siteConfig.phone}</span>
              </p>
              {siteConfig.tax?.ein && (
                <p className="text-[11px] font-mono text-surface-500 print:text-gray-500 pt-0.5">
                  Tax ID / EIN: {siteConfig.tax.ein}
                </p>
              )}
            </div>
          </div>

          <div className="text-left sm:text-right space-y-2">
            <div className="inline-block">
              <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
                isPaid ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40 print:bg-emerald-50 print:text-emerald-800 print:border-emerald-300' :
                invoice.status === 'partial' ? 'bg-amber-500/15 text-amber-400 border-amber-500/40 print:bg-amber-50 print:text-amber-800 print:border-amber-300' :
                invoice.status === 'sent' ? 'bg-sky-500/15 text-sky-400 border-sky-500/40 print:bg-sky-50 print:text-sky-800 print:border-sky-300' :
                invoice.status === 'overdue' ? 'bg-rose-500/15 text-rose-400 border-rose-500/40 print:bg-rose-50 print:text-rose-800 print:border-rose-300' :
                'bg-surface-800 text-surface-300 border-surface-700 print:bg-gray-100 print:text-gray-800 print:border-gray-300'
              }`}>
                {isPaid ? <CheckCircle2 className="w-3.5 h-3.5" /> : <Clock className="w-3.5 h-3.5" />}
                <span>{isPaid ? 'PAID IN FULL' : invoice.status ? invoice.status.toUpperCase() : 'ISSUED'}</span>
              </span>
            </div>

            <h1 className="text-2xl font-black text-surface-100 print:text-black tracking-tight">
              {isPaid ? 'TAX RECEIPT' : isEstimate ? 'PROJECT ESTIMATE' : 'INVOICE'}
            </h1>

            <div className="text-xs text-surface-300 print:text-gray-700 space-y-1 font-mono">
              <p>
                <span className="text-surface-500 print:text-gray-500">Document No:</span>{' '}
                <strong className="text-surface-100 print:text-black">{invoiceNumber}</strong>
              </p>
              {invoice.orderId && invoice.orderId !== invoice.id && (
                <p>
                  <span className="text-surface-500 print:text-gray-500">Order Ref:</span>{' '}
                  <span>#{invoice.orderId.slice(0, 8).toUpperCase()}</span>
                </p>
              )}
              <p>
                <span className="text-surface-500 print:text-gray-500">Issue Date:</span>{' '}
                <span>{formatInvoiceDate(invoice.createdAt || invoice.timestamp || invoice.date)}</span>
              </p>
              {isPaid ? (
                <p className="text-emerald-400 print:text-emerald-700 font-bold">
                  <span className="text-surface-500 print:text-gray-500 font-normal">Paid At:</span>{' '}
                  <span>{formatInvoiceDateTime(invoice.paidAt || invoice.lastPaymentDate || invoice.updatedAt)}</span>
                </p>
              ) : (
                <p>
                  <span className="text-surface-500 print:text-gray-500">Due Date:</span>{' '}
                  <span className="font-semibold text-surface-200 print:text-black">{invoice.dueDate || 'Upon Receipt'}</span>
                </p>
              )}
              {invoice.paymentMethod && (
                <p className="text-[11px] text-surface-400 print:text-gray-600">
                  <span className="text-surface-500 print:text-gray-500">Payment Via:</span>{' '}
                  <span className="capitalize">{invoice.paymentMethod}</span>
                  {invoice.stripePaymentId && ` (${invoice.stripePaymentId.slice(-8)})`}
                </p>
              )}
            </div>
          </div>
        </div>

        {/* ─── BILL TO & CONTRACT SECTION ─── */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-surface-950/60 print:bg-gray-50 rounded-2xl p-4 sm:p-5 border border-surface-800 print:border-gray-200">
          <div>
            <span className="text-[10px] uppercase font-bold tracking-wider text-surface-500 print:text-gray-500 block mb-1">
              Billed To
            </span>
            <p className="text-base font-bold text-white print:text-black">
              {invoice.clientName || invoice.customerName || (invoice.clientEmail || '').split('@')[0] || 'Valued Client'}
            </p>
            <p className="text-xs text-surface-300 print:text-gray-700 flex items-center gap-1 mt-0.5">
              <Mail className="w-3 h-3 text-surface-500 print:hidden" />
              <span>{invoice.clientEmail || invoice.customerEmail || 'No email provided'}</span>
            </p>
            {(invoice.clientPhone || invoice.customerPhone) && (
              <p className="text-xs text-surface-400 print:text-gray-600 flex items-center gap-1 mt-0.5 font-mono">
                <Phone className="w-3 h-3 text-surface-500 print:hidden" />
                <span>{invoice.clientPhone || invoice.customerPhone}</span>
              </p>
            )}
            {invoice.deliveryAddress && (
              <p className="text-xs text-surface-400 print:text-gray-600 flex items-start gap-1 mt-1">
                <MapPin className="w-3 h-3 text-surface-500 print:hidden shrink-0 mt-0.5" />
                <span>
                  {typeof invoice.deliveryAddress === 'string'
                    ? invoice.deliveryAddress
                    : `${invoice.deliveryAddress.street || ''}, ${invoice.deliveryAddress.city || ''} ${invoice.deliveryAddress.state || ''} ${invoice.deliveryAddress.zip || ''}`}
                </span>
              </p>
            )}
          </div>

          <div className="sm:text-right flex flex-col justify-between">
            <div>
              <span className="text-[10px] uppercase font-bold tracking-wider text-surface-500 print:text-gray-500 block mb-1">
                Payment Status
              </span>
              <div className="text-xl sm:text-2xl font-black font-mono">
                {isPaid ? (
                  <span className="text-emerald-400 print:text-emerald-700 flex items-center sm:justify-end gap-1.5">
                    <CheckCircle2 className="w-5 h-5" /> $0.00 DUE
                  </span>
                ) : (
                  <span className="text-amber-400 print:text-amber-700">
                    ${balance.toFixed(2)} DUE
                  </span>
                )}
              </div>
              <p className="text-xs text-surface-400 print:text-gray-600 mt-0.5 font-mono">
                Total Billed: ${total.toFixed(2)} • Paid: ${paid.toFixed(2)}
              </p>
            </div>

            {invoice.contractNumber && (
              <div className="pt-2">
                <span className="inline-flex items-center gap-1 text-[11px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 print:border-amber-300 print:text-amber-800">
                  <Scale className="w-3 h-3" /> Agreement #{invoice.contractNumber} {invoice.contractStatus === 'signed' ? '(Executed)' : '(Pending)'}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* ─── ITEMIZED PRODUCTS / SERVICES TABLE ─── */}
        <div>
          <h3 className="text-xs font-bold uppercase tracking-wider text-surface-400 print:text-gray-600 mb-2">
            Itemized Details
          </h3>
          <div className="overflow-x-auto rounded-2xl border border-surface-800 print:border-gray-200">
            <table className="w-full text-left text-xs">
              <thead className="bg-surface-950/80 print:bg-gray-100 text-surface-400 print:text-gray-700 uppercase font-mono text-[10px] border-b border-surface-800 print:border-gray-200">
                <tr>
                  <th className="p-3 sm:p-4">Item / Description</th>
                  <th className="p-3 sm:p-4 text-center">Qty</th>
                  <th className="p-3 sm:p-4 text-right">Unit Price</th>
                  <th className="p-3 sm:p-4 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-800 print:divide-gray-200">
                {Array.isArray(invoice.items) && invoice.items.length > 0 ? (
                  invoice.items.map((it: any, idx: number) => {
                    const desc = it.description || it.name || 'Service / Product';
                    const qty = Number(it.quantity || 1);
                    const unitPrice = Number(it.unitPrice ?? it.price ?? 0);
                    const lineTotal = Number(it.total ?? (unitPrice * qty));
                    return (
                      <tr key={idx} className="hover:bg-surface-800/30 print:hover:bg-transparent">
                        <td className="p-3 sm:p-4">
                          <p className="font-semibold text-surface-100 print:text-black text-sm">{desc}</p>
                          {it.selectedVariantsSummary && (
                            <p className="text-[11px] text-primary-400 print:text-gray-600 font-mono mt-0.5">
                              {it.selectedVariantsSummary}
                            </p>
                          )}
                          {Array.isArray(it.selectedModules) && it.selectedModules.length > 0 && (
                            <p className="text-[11px] text-surface-400 print:text-gray-500 mt-0.5">
                              Modules: {it.selectedModules.map((m: any) => m.name || m.id).join(', ')}
                            </p>
                          )}
                        </td>
                        <td className="p-3 sm:p-4 text-center font-mono text-surface-300 print:text-black">
                          {qty}
                        </td>
                        <td className="p-3 sm:p-4 text-right font-mono text-surface-300 print:text-black">
                          ${unitPrice.toFixed(2)}
                        </td>
                        <td className="p-3 sm:p-4 text-right font-mono font-bold text-surface-100 print:text-black">
                          ${lineTotal.toFixed(2)}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={4} className="p-4 text-center text-surface-500 font-mono">
                      {invoice.notes || 'No detailed line items provided.'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* ─── FINANCIAL TOTALS ─── */}
        <div className="flex flex-col sm:flex-row justify-between items-start gap-6 pt-2">
          {/* Notes & Terms */}
          <div className="w-full sm:w-1/2 space-y-2">
            {invoice.notes && (
              <div className="p-3.5 bg-surface-950/60 print:bg-gray-50 rounded-xl border border-surface-800 print:border-gray-200">
                <span className="text-[10px] font-bold uppercase tracking-wider text-surface-400 print:text-gray-600 block mb-1">
                  Scope & Terms
                </span>
                <p className="text-xs text-surface-300 print:text-gray-700 whitespace-pre-wrap leading-relaxed">
                  {invoice.notes}
                </p>
              </div>
            )}
            
            <div className="p-3 bg-surface-950/40 print:hidden rounded-xl border border-surface-800/80 flex items-center gap-3">
              <QRCode value={publicLink} size={44} className="rounded shrink-0 bg-white p-1" />
              <div className="text-[11px] text-surface-400 leading-snug">
                <strong className="text-surface-200 block">Instant Verification QR</strong>
                Scan to verify receipt or access digital payment portal.
              </div>
            </div>
          </div>

          {/* Totals Table */}
          <div className="w-full sm:w-2/5 space-y-2 font-mono text-xs">
            <div className="flex justify-between py-1 text-surface-400 print:text-gray-600">
              <span>Subtotal:</span>
              <span className="text-surface-200 print:text-black font-semibold">
                ${Number(invoice.subtotal ?? (total - (invoice.tax || 0))).toFixed(2)}
              </span>
            </div>

            {Number(invoice.discountAmount || invoice.discount || 0) > 0 && (
              <div className="flex justify-between py-1 text-emerald-400 print:text-emerald-700">
                <span>Discount / Promo:</span>
                <span>-${Number(invoice.discountAmount || invoice.discount).toFixed(2)}</span>
              </div>
            )}

            {Number(invoice.tax || 0) > 0 && (
              <div className="flex justify-between py-1 text-surface-400 print:text-gray-600">
                <span>Tax:</span>
                <span className="text-surface-200 print:text-black">
                  ${Number(invoice.tax).toFixed(2)}
                </span>
              </div>
            )}

            <div className="flex justify-between py-2 border-t border-surface-800 print:border-gray-300 text-sm font-bold text-surface-100 print:text-black">
              <span>Total Amount:</span>
              <span>${total.toFixed(2)}</span>
            </div>

            {paid > 0 && (
              <div className="flex justify-between py-1 text-emerald-400 print:text-emerald-700">
                <span>Amount Paid:</span>
                <span>-${paid.toFixed(2)}</span>
              </div>
            )}

            <div className={`flex justify-between py-2.5 px-3 rounded-xl border font-bold text-sm ${
              isPaid
                ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400 print:bg-emerald-50 print:border-emerald-300 print:text-emerald-800'
                : 'bg-amber-500/10 border-amber-500/30 text-amber-400 print:bg-amber-50 print:border-amber-300 print:text-amber-800'
            }`}>
              <span>Balance Due:</span>
              <span className="text-base">${balance.toFixed(2)}</span>
            </div>
          </div>
        </div>

        {/* ─── STRUCTURED PAYMENT PLAN (IF APPLICABLE) ─── */}
        {hasPlan && (
          <div className="border-t border-surface-800 pt-4 print:border-gray-200">
            <h3 className="text-xs font-bold uppercase tracking-wider text-surface-400 print:text-gray-600 mb-2 flex items-center gap-1.5">
              <CreditCard className="w-3.5 h-3.5 text-primary-400" />
              Scheduled Installment Milestones ({plan.schedule.length} Payments)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {plan.schedule.map((step: any, sIdx: number) => {
                const sPaid = step.status === 'paid';
                return (
                  <div 
                    key={sIdx} 
                    className={`p-3 rounded-xl border text-xs font-mono space-y-1 ${
                      sPaid 
                        ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 print:bg-emerald-50 print:text-emerald-800' 
                        : 'bg-surface-950/60 border-surface-800 text-surface-400 print:bg-gray-50 print:text-gray-700'
                    }`}
                  >
                    <div className="flex justify-between items-center font-bold">
                      <span>{step.label || `Payment #${sIdx + 1}`}</span>
                      <span className={`text-[10px] px-1.5 py-0.5 rounded uppercase ${sPaid ? 'bg-emerald-500/20 text-emerald-400' : 'bg-surface-800 text-surface-400'}`}>
                        {sPaid ? 'Paid' : 'Pending'}
                      </span>
                    </div>
                    <div className="flex justify-between text-surface-200 print:text-black">
                      <span>Due: {step.dueDate}</span>
                      <strong className="text-sm">${Number(step.amount || 0).toFixed(2)}</strong>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

          {/* ─── FOOTER ─── */}
          <div className="border-t border-surface-800 pt-4 print:border-gray-300 text-center text-xs text-surface-500 print:text-gray-500 space-y-1">
            <p className="font-medium text-surface-400 print:text-gray-700">
              Thank you for choosing {siteConfig.name}. We appreciate your business!
            </p>
            <p className="text-[11px]">
              For questions or billing inquiries, contact us at {siteConfig.email} or call {siteConfig.phoneFormatted || siteConfig.phone}.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
