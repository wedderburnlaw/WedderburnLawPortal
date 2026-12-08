import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, setDoc, addDoc, serverTimestamp, deleteDoc, updateDoc, arrayUnion } from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { FileSpreadsheet, Plus, Search, Mail, Send, DollarSign, Clock, CheckCircle2, XCircle, AlertCircle, Copy, FileText, ArrowRight, HandCoins, ScanLine, Trash2, CreditCard, Banknote, Scale, ChevronDown, Check, ExternalLink, RefreshCw, X, Smartphone, AlertTriangle, Star, Eye } from 'lucide-react';
import QRCode from 'react-qr-code';
import { useLocationContext } from '../../contexts/LocationContext';
import { startSquareTransaction, getSquareTransactionUrl, isSquareConfigured } from '../../utils/squarePosApi';
import { InvoiceModal } from '../../components/modals/InvoiceModal';
import { InvoiceViewModal } from '../../components/modals/InvoiceViewModal';
import { loyaltyService, LoyaltySettings } from '../../services/loyaltyService';
import { crmService } from '../../services/crmService';
import { InvoicingStatsView } from '../../views/dashboard/invoicing/InvoicingStatsView';

export interface InvoiceItem {
  description: string;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface InvoiceHistoryEntry {
  action: 'draft_created' | 'draft_saved' | 'sent' | 'paid' | 'partial' | 'converted';
  timestamp: string;
  recipient?: string;
  channel?: 'email' | 'sms' | 'system';
  notes?: string;
}

export interface InstallmentItem {
  number: number;
  label: string;
  amount: number;
  dueDate: string;
  status: 'pending' | 'paid';
  paidAt?: any;
  stripePaymentId?: string;
}

export interface PaymentPlanConfig {
  enabled: boolean;
  depositAmount: number;
  numberOfInstallments: number;
  frequency: 'weekly' | 'biweekly' | 'monthly';
  installmentAmount: number;
  schedule: InstallmentItem[];
}

export interface Invoice {
  id: string;
  invoiceNumber: string;
  type: 'invoice' | 'estimate';
  clientName: string;
  clientEmail: string;
  clientPhone?: string;
  status: 'draft' | 'sent' | 'paid' | 'partial' | 'overdue' | 'cancelled';
  items: InvoiceItem[];
  subtotal: number;
  tax: number;
  discountType?: 'fixed' | 'percent';
  discountValue?: number;
  discountAmount?: number;
  depositAmount?: number;
  paymentPlan?: PaymentPlanConfig;
  totalAmount: number;
  paidAmount: number;
  paidAt?: any;
  dueDate: string;
  notes?: string;
  createdAt: any;
  updatedAt?: any;
  sentAt?: any;
  lastSentAt?: any;
  contractId?: string;
  contractNumber?: string;
  contractStatus?: 'draft' | 'pending_signature' | 'signed' | 'cancelled';
  history?: InvoiceHistoryEntry[];
}

export function InvoicingModule({ adminEmail }: { adminEmail?: string }) {
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const { activeLocationId } = useLocationContext();
  const [searchQuery, setSearchQuery] = useState('');
  const [filterType, setFilterType] = useState<'all' | 'invoice' | 'estimate'>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  
  // Modal State
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingInvoice, setEditingInvoice] = useState<Invoice | null>(null);
  const [viewingInvoice, setViewingInvoice] = useState<Invoice | null>(null);
  const [payInPersonInvoice, setPayInPersonInvoice] = useState<Invoice | null>(null);
  const [cashPaymentAmount, setCashPaymentAmount] = useState<string>('');
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'square' | 'stripe' | 'cash' | 'qr' | 'manual' | 'loyalty'>('square');
  const [squarePlatform, setSquarePlatform] = useState<'ios' | 'android'>(() => {
    return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent) ? 'android' : 'ios';
  });
  const [cashTendered, setCashTendered] = useState<string>('');
  const [customerLoyaltyPoints, setCustomerLoyaltyPoints] = useState<number | null>(null);
  const [loyaltySettings, setLoyaltySettings] = useState<LoyaltySettings | null>(null);

  useEffect(() => {
    if (!payInPersonInvoice) {
      setCustomerLoyaltyPoints(null);
      return;
    }
    loyaltyService.getSettings().then(setLoyaltySettings).catch(() => {});

    const email = (payInPersonInvoice.customerEmail || payInPersonInvoice.clientEmail || '').trim().toLowerCase();
    const custId = payInPersonInvoice.customerId;
    const lookupKey = custId || email;
    if (lookupKey) {
      import('firebase/firestore').then(({ getDoc, doc: fsDoc }) => {
        getDoc(fsDoc(db, 'pos_customers', lookupKey)).then(snap => {
          if (snap.exists()) {
            setCustomerLoyaltyPoints(snap.data()?.loyaltyPoints || 0);
          } else if (email && email !== lookupKey) {
            getDoc(fsDoc(db, 'pos_customers', email)).then(s2 => {
              setCustomerLoyaltyPoints(s2.exists() ? s2.data()?.loyaltyPoints || 0 : 0);
            }).catch(() => setCustomerLoyaltyPoints(0));
          } else {
            setCustomerLoyaltyPoints(0);
          }
        }).catch(() => setCustomerLoyaltyPoints(0));
      });
    } else {
      setCustomerLoyaltyPoints(0);
    }
  }, [payInPersonInvoice]);

  useEffect(() => {
    const q = query(collection(db, 'invoices'));
    const unsub = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs
        .map(d => ({ id: d.id, ...d.data() } as Invoice))
        .filter(d => ((d as any).locationId || 'main_store') === activeLocationId);
      docs.sort((a, b) => (b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0) - (a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0));
      setInvoices(docs);
    });
    return () => unsub();
  }, [activeLocationId]);

  const resetForm = () => {
    setEditingInvoice(null);
  };

  const handleDeleteInvoice = async (invId: string) => {
    if (window.confirm("Are you sure you want to delete this document? This action cannot be undone.")) {
      try {
        await deleteDoc(doc(db, 'invoices', invId));
      } catch (err) {
        console.error(err);
        alert('Failed to delete document.');
      }
    }
  };

  const handleCashPayment = async () => {
    if (!payInPersonInvoice) return;
    
    const amount = parseFloat(cashPaymentAmount);
    if (isNaN(amount) || amount <= 0) {
      alert('Please enter a valid amount.');
      return;
    }

    const currentPaid = payInPersonInvoice.paidAmount || 0;
    const newPaidAmount = currentPaid + amount;
    const totalDue = payInPersonInvoice.totalAmount || 0;
    
    let newStatus = payInPersonInvoice.status;
    if (newPaidAmount >= totalDue) {
      newStatus = 'paid';
    } else {
      newStatus = 'partial';
    }

    try {
      const docRef = doc(db, 'invoices', payInPersonInvoice.id);
      await updateDoc(docRef, {
        paidAmount: newPaidAmount,
        status: newStatus
      });
      // Increment customer's total spent in CRM profile
      await crmService.recordPaymentForCustomer(amount, {
        id: payInPersonInvoice.customerId,
        email: (payInPersonInvoice as any).customerEmail || payInPersonInvoice.clientEmail,
        name: (payInPersonInvoice as any).customerName || payInPersonInvoice.clientName,
        phone: (payInPersonInvoice as any).customerPhone || payInPersonInvoice.clientPhone
      }, { invoiceId: payInPersonInvoice.id, method: 'cash' });

      // Award loyalty points for cash payment on invoice
      await loyaltyService.awardLoyaltyPointsForInvoice(payInPersonInvoice.id, payInPersonInvoice, amount);

      if (newStatus === 'paid') {
        fetch('/api/sales-notification', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            type: 'invoice',
            orderId: payInPersonInvoice.invoiceNumber || payInPersonInvoice.id,
            customerName: (payInPersonInvoice as any).customerName || payInPersonInvoice.clientName || 'Customer',
            customerEmail: (payInPersonInvoice as any).customerEmail || payInPersonInvoice.clientEmail || '',
            customerPhone: (payInPersonInvoice as any).customerPhone || payInPersonInvoice.clientPhone || '',
            amount: amount,
            items: (payInPersonInvoice.items || []).map((i: any) => ({
              name: i.description || i.name || 'Item',
              quantity: i.quantity || 1,
              price: i.unitPrice || i.price || 0
            })),
            source: 'in_person_cash'
          })
        }).catch(e => console.warn('Sales notification error:', e));
      }

      setPayInPersonInvoice(null);
      setCashPaymentAmount('');
    } catch (err) {
      console.error(err);
      alert('Failed to record cash payment.');
    }
  };

  const handleSquarePayment = (platform: 'ios' | 'android') => {
    if (!payInPersonInvoice) return;
    const totalDue = (payInPersonInvoice.totalAmount || 0) - (payInPersonInvoice.paidAmount || 0);
    startSquareTransaction(totalDue, payInPersonInvoice.id, platform, 'invoice');
  };

  const handleConvertEstimateToInvoice = async (inv: Invoice) => {
    try {
      const docRef = doc(db, 'invoices', inv.id);
      await updateDoc(docRef, {
        type: 'invoice',
        status: 'draft',
        invoiceNumber: inv.invoiceNumber.replace('EST-', 'INV-')
      });
    } catch (err) {
      console.error(err);
      alert('Failed to convert estimate to invoice.');
    }
  };

  const handleSendInvoice = async (inv: Invoice) => {
    try {
      const link = `${window.location.origin}/checkout?invoice=${inv.invoiceNumber}`;
      
      const response = await fetch('/api/invoice-send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceId: inv.invoiceNumber,
          clientName: inv.clientName,
          clientEmail: inv.clientEmail,
          clientPhone: inv.clientPhone,
          amount: (inv.totalAmount || (inv.subtotal + inv.tax)).toFixed(2),
          dueDate: inv.dueDate,
          notes: inv.notes,
          type: inv.type,
          items: inv.items,
          checkoutUrl: link
        })
      });

      if (!response.ok) {
        throw new Error('Failed to send invoice via API');
      }

      // Update status to 'sent' with audit record
      const docRef = doc(db, 'invoices', inv.id);
      await updateDoc(docRef, {
        status: 'sent',
        sentAt: serverTimestamp(),
        lastSentAt: serverTimestamp(),
        history: arrayUnion({
          action: 'sent',
          timestamp: new Date().toISOString(),
          recipient: inv.clientEmail,
          channel: 'email'
        })
      });
      alert(`Invoice #${inv.invoiceNumber} successfully sent to ${inv.clientEmail}!`);
    } catch (err) {
      console.error(err);
      alert('Failed to send invoice.');
    }
  };

  const filteredInvoices = invoices.filter(inv => {
    const matchesSearch = inv.clientName?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          inv.clientEmail?.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          inv.invoiceNumber?.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesType = filterType === 'all' || inv.type === filterType;
    const matchesStatus = filterStatus === 'all' || inv.status === filterStatus;
    return matchesSearch && matchesType && matchesStatus;
  });

  const totalOutstanding = invoices
    .filter(i => i.status === 'sent' || i.status === 'partial' || i.status === 'overdue')
    .reduce((sum, i) => sum + (i.totalAmount - (i.paidAmount || 0)), 0);

  const totalPaid = invoices
    .filter(i => i.status === 'paid')
    .reduce((sum, i) => sum + i.totalAmount, 0);

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 pb-28 md:pb-8 custom-scrollbar space-y-8">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-900 p-6 rounded-2xl border border-surface-800 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-sky-500/10 text-sky-400 rounded-xl border border-sky-500/20">
            <FileSpreadsheet className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-surface-100 tracking-tight">Invoicing & Estimates</h1>
            <p className="text-sm text-surface-400">Generate quotes, send digital payment links, and collect client deposits.</p>
          </div>
        </div>

        <button
          onClick={() => { resetForm(); setIsModalOpen(true); }}
          className="flex items-center gap-2 bg-sky-600 hover:bg-sky-500 text-white font-bold px-5 py-3 rounded-xl transition-all shadow-lg shadow-sky-900/30 shrink-0"
        >
          <Plus className="w-5 h-5" /> Create Invoice / Estimate
        </button>
      </div>

      {/* Decoupled Sovereign Visual Component: InvoicingStatsView (protected from upstream overwrites) */}
      <InvoicingStatsView
        totalOutstanding={totalOutstanding}
        totalPaid={totalPaid}
        totalInvoicesCount={invoices.length}
      />

      {/* Filter & Search Bar */}
      <div className="bg-surface-900 p-4 rounded-2xl border border-surface-800 flex flex-col md:flex-row gap-4 items-center justify-between">
        <div className="relative w-full md:w-80">
          <Search className="w-5 h-5 absolute left-3 top-3 text-surface-500" />
          <input
            type="text"
            placeholder="Search by client or #..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-10 pr-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-sky-500"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <select
            value={filterType}
            onChange={e => setFilterType(e.target.value as any)}
            className="bg-surface-950 border border-surface-800 text-surface-200 text-sm rounded-xl px-3 py-2.5 focus:outline-none"
          >
            <option value="all">All Document Types</option>
            <option value="invoice">Invoices Only</option>
            <option value="estimate">Estimates / Quotes Only</option>
          </select>

          <select
            value={filterStatus}
            onChange={e => setFilterStatus(e.target.value)}
            className="bg-surface-950 border border-surface-800 text-surface-200 text-sm rounded-xl px-3 py-2.5 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="sent">Sent</option>
            <option value="paid">Paid</option>
            <option value="partial">Partial</option>
            <option value="overdue">Overdue</option>
            <option value="cancelled">Cancelled</option>
          </select>
        </div>
      </div>

      {/* Mobile Invoices Cards (Visible on screens < md) */}
      <div className="block md:hidden space-y-3">
        {filteredInvoices.length === 0 ? (
          <div className="text-center p-8 text-surface-500 bg-surface-900 border border-surface-800 rounded-2xl">
            No invoices or estimates found. Click "Create Invoice / Estimate" to start.
          </div>
        ) : (
          filteredInvoices.map((inv) => (
            <div key={`m-inv-${inv.id}`} className="bg-surface-900 border border-surface-800 rounded-2xl p-4 shadow-lg space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase mb-1 ${
                    inv.type === 'invoice' ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                  }`}>
                    {inv.type}
                  </span>
                  <h4 className="font-mono font-bold text-surface-100 text-sm flex items-center gap-1.5 flex-wrap">
                    <span>{inv.invoiceNumber}</span>
                    {inv.contractNumber && (
                      <span className="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20 inline-flex items-center gap-1">
                        <Scale className="w-2.5 h-2.5" /> #{inv.contractNumber}
                      </span>
                    )}
                  </h4>
                  <p className="font-bold text-surface-200 text-sm mt-0.5">{inv.clientName}</p>
                  <p className="text-xs text-surface-400 truncate">{inv.clientEmail}</p>
                </div>
                <div className="text-right">
                  <p className="text-lg font-black text-emerald-400">${(inv.totalAmount || 0).toFixed(2)}</p>
                  <span className={`inline-block text-[10px] font-bold px-2 py-0.5 rounded-lg border uppercase mt-1 ${
                    inv.status === 'paid' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                    inv.status === 'partial' ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' :
                    inv.status === 'sent' ? 'bg-sky-500/10 text-sky-400 border-sky-500/30' :
                    inv.status === 'overdue' ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' :
                    'bg-surface-800 text-surface-300 border-surface-700'
                  }`}>
                    {inv.status}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-surface-800 text-xs text-surface-400">
                <span>Due: {inv.dueDate || 'Upon receipt'}</span>
                {inv.depositAmount !== undefined && inv.depositAmount > 0 && (
                  <span className="text-amber-400 font-semibold">Deposit: ${(inv.depositAmount).toFixed(2)}</span>
                )}
              </div>

              {/* Partial Payment Progress Bar */}
              {inv.totalAmount > 0 && (() => {
                const effPaid = inv.status === 'paid' ? (Number(inv.paidAmount) > 0 ? Number(inv.paidAmount) : Number(inv.totalAmount || 0)) : Number(inv.paidAmount || 0);
                const pct = Math.min(100, Math.round((effPaid / inv.totalAmount) * 100));
                return (
                  <div className="pt-2 border-t border-surface-800/80 space-y-1">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="text-surface-400">Paid: ${effPaid.toFixed(2)} / ${Number(inv.totalAmount).toFixed(2)}</span>
                      <span className={effPaid >= inv.totalAmount ? "text-emerald-400 font-bold" : "text-primary-400 font-bold"}>
                        {pct}%
                      </span>
                    </div>
                    <div className="w-full h-1.5 bg-surface-950 rounded-full overflow-hidden border border-surface-800">
                      <div 
                        className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })()}

              {/* Payment Plan Badge (Mobile) */}
              {inv.paymentPlan?.enabled && (
                <div className="pt-1.5">
                  <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-emerald-500/10 border border-emerald-500/20 text-[11px] font-mono text-emerald-400">
                    <CreditCard className="w-3 h-3 text-emerald-400" />
                    <span>Plan: {inv.paymentPlan.numberOfInstallments} payments ({inv.paymentPlan.frequency})</span>
                  </span>
                </div>
              )}

              {/* Mobile Transmission Audit Record */}
              <div className="text-[11px] pt-1 text-surface-400 flex items-center gap-1 font-mono">
                {inv.sentAt ? (
                  <span className="text-sky-400 flex items-center gap-1">
                    <Send className="w-3 h-3" />
                    Sent {inv.sentAt?.toDate ? inv.sentAt.toDate().toLocaleDateString() : 'Yes'}
                    {inv.history && inv.history.length > 1 && ` (${inv.history.filter((h: any) => h.action === 'sent').length}x)`}
                  </span>
                ) : (
                  <span className="text-surface-500">📝 Draft (Not yet dispatched)</span>
                )}
              </div>

              <div className="flex items-center justify-end gap-1.5 pt-2 border-t border-surface-800/80">
                <button
                  onClick={() => {
                    setEditingInvoice(inv);
                    setIsModalOpen(true);
                  }}
                  className="p-2 text-surface-300 hover:text-primary-400 bg-surface-800 hover:bg-surface-750 rounded-lg text-xs font-semibold border border-surface-700 flex items-center gap-1"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Edit</span>
                </button>
                {inv.type === 'estimate' && (
                  <button
                    onClick={() => handleConvertEstimateToInvoice(inv)}
                    className="p-2 bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 rounded-lg text-xs font-semibold flex items-center gap-1"
                  >
                    <span>To Invoice</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                )}
                <button
                  onClick={() => handleSendInvoice(inv)}
                  className="p-2 text-sky-400 bg-sky-500/10 hover:bg-sky-500/20 rounded-lg text-xs font-semibold border border-sky-500/20 flex items-center gap-1"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Send</span>
                </button>
                {inv.status !== 'paid' && (
                  <button
                    onClick={() => {
                      setPayInPersonInvoice(inv);
                      setCashPaymentAmount(((inv.totalAmount || 0) - (inv.paidAmount || 0)).toFixed(2));
                    }}
                    className="p-2 text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 rounded-lg text-xs font-semibold border border-emerald-500/20 flex items-center gap-1"
                  >
                    <Banknote className="w-3.5 h-3.5" />
                    <span>Pay</span>
                  </button>
                )}
                <button
                  onClick={() => handleDeleteInvoice(inv.id)}
                  className="p-2 text-red-400 bg-surface-800 hover:bg-red-500/20 rounded-lg border border-surface-700"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Invoices List Table (Hidden on screens < md) */}
      <div className="hidden md:block bg-surface-900 rounded-2xl border border-surface-800 overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-surface-300 min-w-[750px]">
            <thead className="bg-surface-950 text-surface-400 uppercase text-xs font-semibold border-b border-surface-800">
              <tr>
                <th className="p-4">Document #</th>
                <th className="p-4">Type</th>
                <th className="p-4">Client</th>
                <th className="p-4">Due Date</th>
                <th className="p-4">Total Amount</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-800">
              {filteredInvoices.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center p-8 text-surface-500">
                    No invoices or estimates found. Click "Create Invoice / Estimate" to start.
                  </td>
                </tr>
              ) : (
                filteredInvoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-surface-800/40 transition-colors">
                    <td className="p-4">
                      <button
                        type="button"
                        onClick={() => setViewingInvoice(inv)}
                        className="font-mono font-bold text-surface-100 hover:text-primary-400 block text-left transition-colors cursor-pointer"
                        title="Click to view official invoice & receipt"
                      >
                        {inv.invoiceNumber}
                      </button>
                      {inv.contractNumber ? (
                        <span className="text-[10px] font-mono text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/20 inline-flex items-center gap-1 mt-1">
                          <Scale className="w-3 h-3 text-amber-400" /> #{inv.contractNumber}
                          {inv.contractStatus === 'signed' ? ' (Signed)' : ' (Pending)'}
                        </span>
                      ) : (
                        <span className="text-[10px] text-surface-500 block mt-0.5">No contract linked</span>
                      )}
                      {inv.paymentPlan?.enabled && (
                        <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20 inline-flex items-center gap-1 mt-1">
                          <CreditCard className="w-3 h-3 text-emerald-400" /> {inv.paymentPlan.numberOfInstallments}x Plan ({inv.paymentPlan.frequency})
                        </span>
                      )}
                    </td>
                    <td className="p-4">
                      <span className={`inline-block px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                        inv.type === 'invoice' ? 'bg-sky-500/10 text-sky-400 border border-sky-500/20' : 'bg-purple-500/10 text-purple-400 border border-purple-500/20'
                      }`}>
                        {inv.type}
                      </span>
                    </td>
                    <td className="p-4">
                      <button
                        type="button"
                        onClick={() => setViewingInvoice(inv)}
                        className="font-bold text-surface-100 hover:text-primary-400 block text-left transition-colors cursor-pointer"
                        title="Click to view invoice details"
                      >
                        {inv.clientName}
                      </button>
                      <div className="text-xs text-surface-400 flex items-center gap-1">
                        <Mail className="w-3 h-3 text-surface-500" />
                        {inv.clientEmail}
                      </div>
                      {inv.status === 'paid' ? (
                        <div className="text-[10px] text-emerald-400 font-mono mt-0.5 flex items-center gap-1 font-semibold">
                          <CheckCircle2 className="w-2.5 h-2.5" />
                          <span>
                            Paid • Receipt Sent {(inv.sentAt || inv.paidAt || inv.createdAt || inv.updatedAt)?.toDate 
                              ? (inv.sentAt || inv.paidAt || inv.createdAt || inv.updatedAt).toDate().toLocaleDateString() 
                              : (inv.sentAt || inv.paidAt || inv.createdAt || inv.updatedAt) 
                                ? new Date(inv.sentAt || inv.paidAt || inv.createdAt || inv.updatedAt).toLocaleDateString() 
                                : 'Completed'}
                          </span>
                        </div>
                      ) : (inv.sentAt || inv.status === 'sent' || inv.status === 'partial') ? (
                        <div className="text-[10px] text-sky-400 font-mono mt-0.5 flex items-center gap-1">
                          <Send className="w-2.5 h-2.5" />
                          <span>
                            Sent {(inv.sentAt || inv.createdAt || inv.updatedAt)?.toDate 
                              ? (inv.sentAt || inv.createdAt || inv.updatedAt).toDate().toLocaleDateString() 
                              : (inv.sentAt || inv.createdAt || inv.updatedAt) 
                                ? new Date(inv.sentAt || inv.createdAt || inv.updatedAt).toLocaleDateString() 
                                : 'Issued'}
                          </span>
                          {inv.history && inv.history.length > 1 && (
                            <span className="text-surface-400">
                              ({inv.history.filter((h: any) => h.action === 'sent').length}x)
                            </span>
                          )}
                        </div>
                      ) : (
                        <div className="text-[10px] text-surface-500 font-mono mt-0.5">
                          📝 Draft (Not sent)
                        </div>
                      )}
                    </td>
                    <td className="p-4 text-surface-300">{inv.dueDate}</td>
                    <td className="p-4">
                      <div className="font-bold text-surface-100">${(inv.totalAmount || 0).toFixed(2)}</div>
                      {inv.totalAmount > 0 && (() => {
                        const effPaid = inv.status === 'paid' ? (Number(inv.paidAmount) > 0 ? Number(inv.paidAmount) : Number(inv.totalAmount || 0)) : Number(inv.paidAmount || 0);
                        const pct = Math.min(100, Math.round((effPaid / inv.totalAmount) * 100));
                        return (
                          <div className="mt-1.5 w-32 space-y-1">
                            <div className="flex items-center justify-between text-[10px] text-surface-400 font-mono">
                              <span className={effPaid >= inv.totalAmount ? "text-emerald-400 font-bold" : ""}>{pct}%</span>
                              <span>${effPaid.toFixed(0)}/${(inv.totalAmount || 0).toFixed(0)}</span>
                            </div>
                            <div className="w-full h-1.5 bg-surface-950 rounded-full overflow-hidden border border-surface-800">
                              <div 
                                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 rounded-full"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          {inv.depositAmount !== undefined && inv.depositAmount > 0 && (inv.paidAmount || 0) < inv.depositAmount && (
                            <div className="text-[10px] text-amber-400 font-mono">
                              Dep: ${(inv.depositAmount).toFixed(0)}
                            </div>
                          )}
                          {inv.paymentPlan?.enabled && (
                            <div className="text-[10px] text-emerald-400 font-mono font-semibold">
                              ${Number(inv.paymentPlan.installmentAmount || 0).toFixed(0)}/{inv.paymentPlan.frequency === 'monthly' ? 'mo' : inv.paymentPlan.frequency === 'biweekly' ? '2wk' : 'wk'}
                            </div>
                          )}
                        </div>
                        );
                      })()}
                    </td>
                    <td className="p-4">
                      <span
                        className={`inline-block text-xs font-bold px-2.5 py-1 rounded-lg border uppercase ${
                          inv.status === 'paid' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30' :
                          inv.status === 'partial' ? 'bg-amber-500/10 text-amber-400 border-amber-500/30' :
                          inv.status === 'sent' ? 'bg-sky-500/10 text-sky-400 border-sky-500/30' :
                          inv.status === 'overdue' ? 'bg-rose-500/10 text-rose-400 border-rose-500/30' :
                          'bg-surface-800 text-surface-300 border-surface-700'
                        }`}
                      >
                        {inv.status}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setViewingInvoice(inv)}
                          className="p-2 text-surface-400 hover:text-sky-400 hover:bg-sky-500/10 rounded-lg transition-colors border border-transparent hover:border-sky-500/20 cursor-pointer"
                          title="View / Print Invoice & Receipt"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingInvoice(inv);
                            setIsModalOpen(true);
                          }}
                          className="p-2 text-surface-400 hover:text-primary-400 hover:bg-primary-500/10 rounded-lg transition-colors border border-transparent hover:border-primary-500/20 cursor-pointer"
                          title="Edit Invoice"
                        >
                          <FileText className="w-4 h-4" />
                        </button>
                        {inv.type === 'estimate' && (
                          <button
                            onClick={() => handleConvertEstimateToInvoice(inv)}
                            title="Convert to Invoice"
                            className="bg-purple-600/20 hover:bg-purple-600/30 text-purple-300 p-1.5 rounded-lg text-xs font-bold transition-colors inline-flex items-center gap-1"
                          >
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        )}
                        <button
                          onClick={() => handleSendInvoice(inv)}
                          title="Send to Client"
                          className="bg-blue-600/20 hover:bg-blue-600/30 text-blue-400 p-1.5 rounded-lg transition-colors inline-block"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            setPayInPersonInvoice(inv);
                            const balance = Math.max(0, (inv.totalAmount || 0) - (inv.paidAmount || 0));
                            setCashPaymentAmount(balance.toFixed(2));
                            setCashTendered(balance.toFixed(2));
                          }}
                          title="Pay In Person"
                          className="bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-400 p-1.5 rounded-lg transition-colors inline-block"
                        >
                          <HandCoins className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => {
                            const link = `${window.location.origin}/checkout?invoice=${inv.invoiceNumber}`;
                            navigator.clipboard.writeText(link);
                            alert('Client Payment Link copied to clipboard!');
                          }}
                          title="Copy Payment Link"
                          className="bg-surface-800 hover:bg-surface-700 text-surface-200 p-1.5 rounded-lg transition-colors inline-block"
                        >
                          <Copy className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteInvoice(inv.id)}
                          title="Delete Document"
                          className="bg-rose-600/20 hover:bg-rose-600/30 text-rose-400 p-1.5 rounded-lg transition-colors inline-block"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal: Create / Edit Document */}
      <InvoiceModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          resetForm();
        }}
        editingInvoice={editingInvoice}
        activeLocationId={activeLocationId}
      />

      {/* Modal: View / Print Document */}
      <InvoiceViewModal
        isOpen={Boolean(viewingInvoice)}
        onClose={() => setViewingInvoice(null)}
        invoice={viewingInvoice}
        onEdit={(inv) => {
          setViewingInvoice(null);
          setEditingInvoice(inv);
          setIsModalOpen(true);
        }}
      />

      {/* Modal: Pay In Person (Unified POS Terminal Design) */}
      {payInPersonInvoice && (() => {
        const totalDue = Math.max(0, (payInPersonInvoice.totalAmount || 0) - (payInPersonInvoice.paidAmount || 0));
        const paymentLink = `${window.location.origin}/checkout?invoice=${payInPersonInvoice.invoiceNumber || payInPersonInvoice.id}`;

        const handleRecordPayment = async (method: 'square' | 'stripe' | 'cash' | 'manual' | 'loyalty', amountOverride?: number) => {
          const tendered = typeof amountOverride === 'number' ? amountOverride : (parseFloat(cashTendered) || totalDue);
          if (isNaN(tendered) || tendered <= 0) {
            alert('Please enter a valid amount.');
            return;
          }

          const currentPaid = payInPersonInvoice.paidAmount || 0;
          const newPaidAmount = currentPaid + tendered;
          const fullTotal = payInPersonInvoice.totalAmount || 0;
          const newStatus = newPaidAmount >= fullTotal - 0.01 ? 'paid' : 'partial';

          try {
            const docRef = doc(db, 'invoices', payInPersonInvoice.id);
            await updateDoc(docRef, {
              paidAmount: newPaidAmount,
              status: newStatus,
              updatedAt: serverTimestamp(),
              history: arrayUnion({
                action: newStatus === 'paid' ? 'paid' : 'partial',
                timestamp: new Date().toISOString(),
                channel: 'system',
                notes: `In-person payment of $${tendered.toFixed(2)} recorded via ${method.toUpperCase()}${method === 'cash' ? ` (Tendered: $${cashTendered})` : ''}.`
              })
            });

            // Increment customer's total spent in CRM profile
            await crmService.recordPaymentForCustomer(tendered, {
              id: payInPersonInvoice.customerId,
              email: (payInPersonInvoice as any).customerEmail || payInPersonInvoice.clientEmail,
              name: (payInPersonInvoice as any).customerName || payInPersonInvoice.clientName,
              phone: (payInPersonInvoice as any).customerPhone || payInPersonInvoice.clientPhone
            }, { invoiceId: payInPersonInvoice.id, method });

            // If not redeemed via loyalty points, award points for this payment!
            if (method !== 'loyalty') {
              await loyaltyService.awardLoyaltyPointsForInvoice(payInPersonInvoice.id, payInPersonInvoice, tendered);
            }

            if (newStatus === 'paid') {
              fetch('/api/sales-notification', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                  type: 'invoice',
                  orderId: payInPersonInvoice.invoiceNumber || payInPersonInvoice.id,
                  customerName: (payInPersonInvoice as any).customerName || payInPersonInvoice.clientName || 'Customer',
                  customerEmail: (payInPersonInvoice as any).customerEmail || payInPersonInvoice.clientEmail || '',
                  customerPhone: (payInPersonInvoice as any).customerPhone || payInPersonInvoice.clientPhone || '',
                  amount: tendered,
                  items: (payInPersonInvoice.items || []).map((i: any) => ({
                    name: i.description || i.name || 'Item',
                    quantity: i.quantity || 1,
                    price: i.unitPrice || i.price || 0
                  })),
                  source: `in_person_${method}`
                })
              }).catch(e => console.warn('Sales notification error:', e));
            }

            alert(`Payment of $${tendered.toFixed(2)} recorded! Invoice marked as ${newStatus.toUpperCase()}.`);
            setPayInPersonInvoice(null);
            setCashTendered('');
          } catch (err) {
            console.error(err);
            alert('Failed to record payment on invoice.');
          }
        };

        return (
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 z-[100] overflow-y-auto">
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-5 sm:p-8 w-full max-w-lg shadow-2xl flex flex-col items-center text-center max-h-[92vh] overflow-y-auto custom-scrollbar my-auto">
              <div className="w-full flex justify-between items-center mb-4 sm:mb-6 shrink-0">
                <div className="text-left">
                  <h2 className="text-xl sm:text-2xl font-bold text-surface-100 flex items-center gap-2">
                    <HandCoins className="w-6 h-6 text-emerald-400" />
                    Payment Terminal
                  </h2>
                  <p className="text-xs text-surface-400 font-mono mt-0.5">
                    {payInPersonInvoice.invoiceNumber} • {payInPersonInvoice.clientName}
                  </p>
                </div>
                <button 
                  onClick={() => setPayInPersonInvoice(null)} 
                  className="text-surface-400 hover:text-surface-200 p-1"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              <div className="text-3xl sm:text-4xl font-black text-primary-500 mb-4 sm:mb-6">
                ${totalDue.toFixed(2)}
              </div>

              {/* Payment Method Selector Dropdown */}
              <div className="w-full text-left mb-5 space-y-2">
                <label className="block text-xs sm:text-sm font-semibold text-surface-300">
                  Payment Method
                </label>
                <div className="relative">
                  <select
                    value={selectedPaymentMethod}
                    onChange={(e) => setSelectedPaymentMethod(e.target.value as any)}
                    className="w-full bg-surface-950 border-2 border-surface-750 hover:border-surface-600 focus:border-primary-500 rounded-2xl px-4 py-3 text-xs sm:text-sm text-surface-100 font-bold appearance-none transition-all outline-none cursor-pointer pr-10 shadow-inner"
                  >
                    <option value="stripe">💳 Stripe Customer Self-Pay (Dynamic QR Code)</option>
                    <option value="square">🟦 Square POS App (Tap to Pay / Mobile Register)</option>
                    <option value="cash">💵 Cash Payment (with Change Calculator)</option>
                    <option value="manual">📟 External Card Terminal / Card on File</option>
                    <option value="loyalty">⭐ Customer Loyalty Points Redemption</option>
                  </select>
                  <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-surface-400">
                    <ChevronDown className="w-4 h-4" />
                  </div>
                </div>
              </div>

              {/* Dynamic Action Container based on Selected Payment Method */}
              <div className="w-full mb-4">
                {/* 1. SQUARE POS (TAP TO PAY) */}
                {selectedPaymentMethod === 'square' && (
                  <div className="w-full bg-surface-950/70 border border-blue-500/30 rounded-2xl p-4 sm:p-5 text-left space-y-4">
                    {!isSquareConfigured() ? (
                      <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-xl space-y-2 text-left">
                        <div className="flex items-center gap-2 text-amber-400 font-bold text-sm">
                          <AlertTriangle className="w-4 h-4 shrink-0" />
                          <span>Square POS Not Configured</span>
                        </div>
                        <p className="text-xs text-surface-300">
                          In-person Square POS deep linking is optional. To enable it on your register, configure your Square Application ID in Admin Settings &rarr; POS.
                        </p>
                        <p className="text-[11px] text-surface-400">
                          (Client instances do not inherit any default Square credentials; each client can configure their own).
                        </p>
                      </div>
                    ) : (
                      <>
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <div className="flex items-center gap-2">
                            <div className="p-2 bg-blue-500/10 text-blue-400 rounded-xl">
                              <ScanLine className="w-5 h-5" />
                            </div>
                            <div>
                              <h4 className="text-sm font-bold text-surface-100">Square Contactless & Tap to Pay</h4>
                              <p className="text-xs text-surface-400">Deep-links directly into Square POS app</p>
                            </div>
                          </div>

                          {/* Platform Selector Badge */}
                          <div className="flex items-center gap-1 bg-surface-900 border border-surface-800 p-1 rounded-xl text-xs">
                            <button
                              type="button"
                              onClick={() => setSquarePlatform('ios')}
                              className={`px-2 py-0.5 rounded-lg font-medium transition-colors ${squarePlatform === 'ios' ? 'bg-blue-600 text-white shadow-sm' : 'text-surface-400 hover:text-surface-200'}`}
                            >
                              iOS App
                            </button>
                            <button
                              type="button"
                              onClick={() => setSquarePlatform('android')}
                              className={`px-2 py-0.5 rounded-lg font-medium transition-colors ${squarePlatform === 'android' ? 'bg-blue-600 text-white shadow-sm' : 'text-surface-400 hover:text-surface-200'}`}
                            >
                              Android App
                            </button>
                          </div>
                        </div>

                        <p className="text-xs text-surface-300">
                          Launches Square Point of Sale on your phone to accept <strong>Tap to Pay</strong> from contactless debit/credit cards, Apple Pay, Google Pay, or chip insert.
                        </p>

                        <a
                          href={getSquareTransactionUrl(totalDue, payInPersonInvoice.id, squarePlatform, 'invoice')}
                          className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl flex items-center justify-center gap-2.5 transition-all text-sm sm:text-base shadow-lg shadow-blue-600/30 cursor-pointer"
                        >
                          <ScanLine className="w-5 h-5" />
                          <span>Charge ${totalDue.toFixed(2)} in Square POS</span>
                        </a>

                        <div className="pt-2 border-t border-surface-800/80 flex items-center justify-between text-xs text-surface-400">
                          <span>Already completed in Square?</span>
                          <button
                            type="button"
                            onClick={() => handleRecordPayment('square', totalDue)}
                            className="text-blue-400 hover:text-blue-300 font-semibold underline cursor-pointer"
                          >
                            Mark Invoice as Paid
                          </button>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {/* 2. STRIPE CUSTOMER SELF-PAY (QR CODE) */}
                {selectedPaymentMethod === 'stripe' && (
                  <div className="w-full bg-surface-950/80 border border-primary-500/30 rounded-2xl p-4 sm:p-6 text-center space-y-4">
                    <div>
                      <h4 className="text-sm sm:text-base font-bold text-surface-100 flex items-center justify-center gap-2">
                        <CreditCard className="w-5 h-5 text-primary-400" />
                        <span>Customer Self-Pay QR Code</span>
                      </h4>
                      <p className="text-xs text-surface-400 mt-1">
                        Customer scans with iPhone or Android camera to pay with Apple Pay, Google Pay, or Card
                      </p>
                    </div>

                    {/* Centered High Visibility QR Code */}
                    <div className="bg-white p-4 rounded-2xl w-fit mx-auto shadow-2xl shadow-primary-950/60 border-4 border-primary-500/20">
                      <QRCode value={paymentLink} size={180} />
                    </div>

                    {/* Real-time Listening Indicator */}
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface-900 border border-surface-800 text-xs text-surface-300">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      <span>Listening for customer payment...</span>
                    </div>

                    <div className="pt-2 border-t border-surface-800/80 flex items-center justify-between text-xs text-surface-400">
                      <span>Need to enter on this device?</span>
                      <a
                        href={paymentLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary-400 hover:text-primary-300 underline font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span>Open Checkout Screen</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                )}

                {/* 3. CASH PAYMENT */}
                {selectedPaymentMethod === 'cash' && (
                  <div className="w-full bg-surface-950/70 border border-emerald-500/30 rounded-2xl p-4 sm:p-5 text-left space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-emerald-500/10 text-emerald-400 rounded-xl">
                        <Banknote className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-surface-100">Cash Tendered & Change Due</h4>
                        <p className="text-xs text-surface-400">Total Due: <span className="text-emerald-400 font-bold">${totalDue.toFixed(2)}</span></p>
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-surface-300 mb-1.5">Cash Tendered</label>
                      <div className="relative">
                        <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-surface-400 font-bold">$</span>
                        <input
                          type="number"
                          step="any"
                          value={cashTendered}
                          onChange={(e) => setCashTendered(e.target.value)}
                          className="w-full bg-surface-900 border border-surface-800 rounded-xl pl-8 pr-4 py-2.5 text-base text-surface-100 font-mono font-bold focus:outline-none focus:border-emerald-500"
                          placeholder={totalDue.toFixed(2)}
                        />
                      </div>

                      {/* Quick Presets */}
                      <div className="flex items-center gap-2 mt-2 flex-wrap">
                        <button
                          type="button"
                          onClick={() => setCashTendered(totalDue.toFixed(2))}
                          className="px-2.5 py-1 bg-surface-800 hover:bg-surface-750 text-surface-300 rounded-lg text-xs font-mono font-semibold"
                        >
                          Exact (${totalDue.toFixed(2)})
                        </button>
                        {[10, 20, 50, 100].map(amt => {
                          if (amt < totalDue && amt !== 100) return null;
                          return (
                            <button
                              key={amt}
                              type="button"
                              onClick={() => setCashTendered(amt.toFixed(2))}
                              className="px-2.5 py-1 bg-surface-800 hover:bg-surface-750 text-surface-300 rounded-lg text-xs font-mono font-semibold"
                            >
                              ${amt}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Change Calculation Box */}
                    {(() => {
                      const tendered = parseFloat(cashTendered) || 0;
                      const change = tendered - totalDue;
                      if (tendered >= totalDue) {
                        return (
                          <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl flex items-center justify-between">
                            <span className="text-xs text-emerald-400 font-bold">Change Due:</span>
                            <span className="text-lg font-black text-emerald-400 font-mono">${change.toFixed(2)}</span>
                          </div>
                        );
                      } else if (tendered > 0) {
                        return (
                          <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl flex items-center justify-between">
                            <span className="text-xs text-amber-400 font-bold">Remaining Balance:</span>
                            <span className="text-sm font-bold text-amber-400 font-mono">${(totalDue - tendered).toFixed(2)}</span>
                          </div>
                        );
                      }
                      return null;
                    })()}

                    <button
                      type="button"
                      onClick={() => {
                        const tendered = parseFloat(cashTendered) || totalDue;
                        if (tendered < totalDue) {
                          if (!window.confirm(`Tendered amount ($${tendered.toFixed(2)}) is less than total due ($${totalDue.toFixed(2)}). Accept partial payment?`)) {
                            return;
                          }
                        }
                        handleRecordPayment('cash', Math.min(tendered, totalDue));
                      }}
                      className="w-full py-3.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl flex items-center justify-center gap-2 transition-all text-sm sm:text-base shadow-lg shadow-emerald-600/30 cursor-pointer"
                    >
                      <Banknote className="w-5 h-5" />
                      <span>Complete Cash Transaction</span>
                    </button>
                  </div>
                )}

                {/* 4. CUSTOMER SELF-PAY QR */}
                {selectedPaymentMethod === 'qr' && (
                  <div className="w-full bg-surface-950/70 border border-surface-800 rounded-2xl p-5 text-center space-y-4">
                    <div className="bg-white p-4 rounded-2xl inline-block shadow-lg">
                      <QRCode value={paymentLink} size={180} />
                    </div>
                    <p className="text-xs sm:text-sm text-surface-300 max-w-sm mx-auto">
                      Ask the customer to point their camera at this QR code to complete checkout via Apple Pay, Google Pay, or Credit Card.
                    </p>
                    <div className="flex items-center justify-center gap-2 text-xs text-amber-400 font-medium bg-amber-500/10 py-2 px-3 rounded-xl border border-amber-500/20">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Listening in real time — screen updates instantly once paid</span>
                    </div>
                  </div>
                )}

                {/* 5. EXTERNAL TERMINAL */}
                {selectedPaymentMethod === 'manual' && (
                  <div className="w-full bg-surface-950/70 border border-surface-800 rounded-2xl p-4 sm:p-5 text-left space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-surface-800 text-surface-300 rounded-xl">
                        <CreditCard className="w-5 h-5" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-surface-100">External Terminal / Standalone Hardware</h4>
                        <p className="text-xs text-surface-400">Card processed on a separate credit card terminal</p>
                      </div>
                    </div>

                    <p className="text-xs text-surface-300">
                      Use this if you swiped or dipped the card on a standalone countertop terminal (e.g., Clover, Verifone, or Dejavoo) and want to record the completed sale against this invoice in Business Core OS.
                    </p>

                    <button
                      type="button"
                      onClick={() => handleRecordPayment('manual', totalDue)}
                      className="w-full py-3.5 bg-surface-800 hover:bg-surface-750 text-surface-100 font-bold rounded-xl flex items-center justify-center gap-2 transition-all text-sm sm:text-base border border-surface-700 shadow-md cursor-pointer"
                    >
                      <Check className="w-5 h-5 text-emerald-400" />
                      <span>Mark Invoice as Settled (${totalDue.toFixed(2)})</span>
                    </button>
                  </div>
                )}

                {/* 6. LOYALTY POINTS REDEMPTION */}
                {selectedPaymentMethod === 'loyalty' && (
                  <div className="w-full bg-surface-950/70 border border-amber-500/30 rounded-2xl p-4 sm:p-5 text-left space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-amber-500/10 text-amber-400 rounded-xl">
                        <Star className="w-5 h-5 fill-amber-400" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-surface-100">Redeem Customer Loyalty Points</h4>
                        <p className="text-xs text-surface-400">Available: <span className="text-amber-400 font-bold">{customerLoyaltyPoints !== null ? `${customerLoyaltyPoints} pts` : 'Loading...'}</span></p>
                      </div>
                    </div>

                    {customerLoyaltyPoints === null ? (
                      <p className="text-xs text-surface-400">Looking up customer loyalty profile...</p>
                    ) : customerLoyaltyPoints <= 0 ? (
                      <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-300">
                        This customer does not have any loyalty points available to redeem.
                      </div>
                    ) : (
                      (() => {
                        const redemptionRate = loyaltySettings?.redemptionRate || 100; // 100 pts = $1
                        const maxDollarValue = customerLoyaltyPoints / redemptionRate;
                        const dollarCredit = Math.min(totalDue, maxDollarValue);
                        const pointsToUse = Math.ceil(dollarCredit * redemptionRate);

                        return (
                          <div className="space-y-3">
                            <div className="p-3 bg-surface-900 border border-surface-800 rounded-xl space-y-1">
                              <div className="flex justify-between text-xs text-surface-300">
                                <span>Conversion Rate:</span>
                                <span className="font-mono text-surface-100">{redemptionRate} pts = $1.00</span>
                              </div>
                              <div className="flex justify-between text-xs text-surface-300">
                                <span>Max Customer Value:</span>
                                <span className="font-mono text-amber-400 font-bold">${maxDollarValue.toFixed(2)}</span>
                              </div>
                              <div className="flex justify-between text-xs text-surface-300 border-t border-surface-800 pt-1 mt-1">
                                <span className="font-semibold text-surface-200">Points to Apply:</span>
                                <span className="font-mono text-amber-400 font-bold">{pointsToUse} pts (${dollarCredit.toFixed(2)})</span>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={async () => {
                                const custId = payInPersonInvoice.customerId || (payInPersonInvoice.customerEmail || payInPersonInvoice.clientEmail || '').trim().toLowerCase();
                                if (!custId) {
                                  alert('No customer profile associated with this invoice to deduct points from.');
                                  return;
                                }
                                const success = await loyaltyService.redeemLoyaltyPoints(custId, pointsToUse, payInPersonInvoice.id);
                                if (!success) {
                                  alert('Insufficient points or loyalty deduction failed.');
                                  return;
                                }
                                await handleRecordPayment('loyalty', dollarCredit);
                              }}
                              className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-bold rounded-xl flex items-center justify-center gap-2 transition-all text-sm sm:text-base shadow-lg shadow-amber-500/20 cursor-pointer"
                            >
                              <Star className="w-5 h-5 fill-black" />
                              <span>Redeem {pointsToUse} Points (-${dollarCredit.toFixed(2)})</span>
                            </button>
                          </div>
                        );
                      })()
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
