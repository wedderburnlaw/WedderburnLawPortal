import React, { useState, useEffect } from 'react';
import {
  Search, Filter, Receipt, User, Clock, Trash2, RefreshCw, ChevronDown, ChevronUp,
  Package, ExternalLink, Loader2, FileSpreadsheet, Sparkles, AlertTriangle,
  CheckCircle2, DollarSign, Check, X, Copy, Send
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { collection, query, onSnapshot, doc, updateDoc, deleteDoc, serverTimestamp, arrayUnion } from 'firebase/firestore';
import { db, auth } from '../../utils/firebase';
import { useOrders } from '../../hooks/useOrders';
import { orderService } from '../../services/orderService';
import { crmService } from '../../services/crmService';
import { loyaltyService } from '../../services/loyaltyService';
import { Order } from '../../types';
import { Invoice } from './InvoicingModule';
import { CustomRole } from './SettingsModule';
import { OrdersStatsView } from '../../views/dashboard/orders/OrdersStatsView';

export interface UnifiedTransaction {
  id: string;
  source: 'order' | 'invoice';
  displayId: string;
  timestamp: any;
  dateStr: string;
  customerName?: string;
  customerEmail: string;
  title: string;
  type: string;
  amount: number;
  paidAmount?: number;
  status: string;
  items: any[];
  rawOrder?: Order;
  rawInvoice?: Invoice;
  invoiceNumber?: string;
  invoiceId?: string;
  paymentUrl?: string;
  stripePaymentId?: string;
  fulfillmentMethod?: string;
  deliveryAddress?: string;
  trackingNumber?: string;
}

export function OrdersModule({ adminRole, customRole }: { adminRole: 'owner' | 'staff' | null, customRole?: CustomRole | null }) {
  const { orders, loading: loadingOrders } = useOrders();
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState('');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'orders' | 'invoices'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'paid' | 'pending' | 'completed' | 'cancelled'>('all');
  const [expandedRowId, setExpandedRowId] = useState<string | null>(null);

  // Stale Orders Cleanup Modal State
  const [isCleanupModalOpen, setIsCleanupModalOpen] = useState(false);
  const [staleThresholdHours, setStaleThresholdHours] = useState<number>(24);
  const [staleOrders, setStaleOrders] = useState<any[]>([]);
  const [loadingStaleCheck, setLoadingStaleCheck] = useState(false);
  const [isCleaning, setIsCleaning] = useState(false);
  const [cleanupResult, setCleanupResult] = useState<{ count: number; totalRestoredValue: number; totalRestockedItems: number } | null>(null);

  // Real-time listener for invoices
  useEffect(() => {
    const qInvoices = query(collection(db, 'invoices'));
    const unsubscribe = onSnapshot(qInvoices, (snapshot) => {
      const fetched: Invoice[] = [];
      snapshot.forEach((docSnap) => {
        fetched.push({ id: docSnap.id, ...docSnap.data() } as Invoice);
      });
      setInvoices(fetched);
      setLoadingInvoices(false);
    }, (err) => {
      console.warn("Failed to subscribe to invoices in OrdersModule:", err);
      setLoadingInvoices(false);
    });

    return () => unsubscribe();
  }, []);

  const formatDate = (timestamp: any) => {
    if (!timestamp) return 'Unknown Date';
    try {
      const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
      if (isNaN(date.getTime())) return 'Unknown Date';
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
        hour: 'numeric',
        minute: '2-digit'
      }).format(date);
    } catch {
      return 'Unknown Date';
    }
  };

  // Build unified transactions list
  const transactions: UnifiedTransaction[] = React.useMemo(() => {
    const list: UnifiedTransaction[] = [];

    // Map pos_orders
    orders.forEach((ord) => {
      const matchingInvoice = invoices.find(inv => inv.orderId === ord.id || inv.id === ord.id || (ord as any).invoiceId === inv.id);
      const invoiceNumber = matchingInvoice?.invoiceNumber || (ord as any).invoiceNumber;
      const invoiceId = matchingInvoice?.id || (ord as any).invoiceId;

      list.push({
        id: ord.id,
        source: 'order',
        displayId: ord.displayId || `#ORD-${ord.id.slice(0, 8).toUpperCase()}`,
        timestamp: ord.timestamp,
        dateStr: formatDate(ord.timestamp),
        customerName: ord.customerName || (ord.customerEmail ? ord.customerEmail.split('@')[0] : 'Guest'),
        customerEmail: ord.customerEmail || 'Guest',
        title: ord.eventTitle || (ord.type === 'ticket' ? 'Event Ticket' : ord.type === 'ecommerce' ? 'Store Order' : 'POS Register'),
        type: ord.type === 'ticket' ? 'Ticket' : ord.type === 'ecommerce' ? 'Store' : 'POS',
        amount: ord.total || 0,
        paidAmount: (ord.status === 'paid' || ord.status === 'completed') ? (Number(ord.total) || 0) : Number(ord.paidAmount || 0),
        status: ord.status || 'pending',
        items: ord.items || [],
        rawOrder: ord,
        invoiceNumber,
        invoiceId,
        paymentUrl: `/checkout?order=${ord.id}`,
        stripePaymentId: ord.stripePaymentId,
        fulfillmentMethod: ord.fulfillmentMethod,
        deliveryAddress: ord.deliveryAddress,
        trackingNumber: ord.trackingNumber
      });
    });

    // Map invoices (avoid duplicate rows for orders that already have paired invoices)
    invoices.forEach((inv) => {
      const isAlreadyLinked = orders.some(ord => ord.id === inv.orderId || ord.id === inv.id || (ord as any).invoiceId === inv.id);
      if (isAlreadyLinked) return;

      list.push({
        id: inv.id,
        source: 'invoice',
        displayId: inv.invoiceNumber || `#INV-${inv.id.slice(0, 8).toUpperCase()}`,
        timestamp: inv.createdAt,
        dateStr: formatDate(inv.createdAt),
        customerName: inv.clientName || 'Client',
        customerEmail: inv.clientEmail || 'No Email',
        title: inv.type === 'estimate' ? `Estimate (${inv.invoiceNumber})` : `Invoice (${inv.invoiceNumber})`,
        type: inv.type === 'estimate' ? 'Estimate' : 'Invoice',
        amount: Number(inv.totalAmount || inv.total || 0),
        paidAmount: (inv.status === 'paid') ? (Number(inv.paidAmount) > 0 ? Number(inv.paidAmount) : Number(inv.totalAmount || inv.total || 0)) : Number(inv.paidAmount || 0),
        status: inv.status || 'pending',
        items: inv.items || [],
        rawInvoice: inv,
        invoiceNumber: inv.invoiceNumber,
        invoiceId: inv.id,
        paymentUrl: `/checkout?invoice=${inv.invoiceNumber || inv.id}`
      });
    });

    // Sort newest first
    list.sort((a, b) => {
      const tsA = a.timestamp?.toMillis ? a.timestamp.toMillis() : new Date(a.timestamp || 0).getTime();
      const tsB = b.timestamp?.toMillis ? b.timestamp.toMillis() : new Date(b.timestamp || 0).getTime();
      return tsB - tsA;
    });

    return list;
  }, [orders, invoices]);

  // Stale orders count check (pending orders > 24 hours)
  const stalePendingCount = React.useMemo(() => {
    const cutoff = Date.now() - 24 * 3600 * 1000;
    return orders.filter(o => {
      if (o.status !== 'pending') return false;
      const ts = o.timestamp?.toMillis ? o.timestamp.toMillis() : new Date(o.timestamp || 0).getTime();
      return ts > 0 && ts < cutoff;
    }).length;
  }, [orders]);

  // Load stale orders when modal opens or threshold changes
  const checkStaleOrders = async (hours: number) => {
    setLoadingStaleCheck(true);
    try {
      const stale = await orderService.getStalePendingOrders(hours);
      setStaleOrders(stale);
    } catch (err) {
      console.error("Failed to check stale orders", err);
    } finally {
      setLoadingStaleCheck(false);
    }
  };

  const openCleanupModal = () => {
    setIsCleanupModalOpen(true);
    setCleanupResult(null);
    checkStaleOrders(staleThresholdHours);
  };

  const handleExecuteCleanup = async (action: 'cancel' | 'delete') => {
    const confirmMsg = action === 'delete'
      ? `Permanently delete ${staleOrders.length} stale pending orders? Product inventory will be restored.`
      : `Cancel ${staleOrders.length} stale pending orders and release reserved inventory back to your store?`;

    if (!window.confirm(confirmMsg)) return;

    setIsCleaning(true);
    try {
      const res = await orderService.cleanupStalePendingOrders(staleThresholdHours, action);
      setCleanupResult(res);
      setStaleOrders([]);
    } catch (err: any) {
      console.error("Cleanup failed:", err);
      alert("Failed to cleanup stale orders: " + (err.message || 'Unknown error'));
    } finally {
      setIsCleaning(false);
    }
  };

  // Filter transactions
  const filteredTransactions = transactions.filter((tx) => {
    if (sourceFilter === 'orders' && tx.source !== 'order') return false;
    if (sourceFilter === 'invoices' && tx.source !== 'invoice') return false;

    if (statusFilter !== 'all') {
      if (statusFilter === 'paid' && tx.status !== 'paid' && tx.status !== 'completed') return false;
      if (statusFilter === 'pending' && tx.status !== 'pending' && tx.status !== 'partial' && tx.status !== 'sent') return false;
      if (statusFilter === 'completed' && tx.status !== 'completed' && tx.status !== 'paid') return false;
      if (statusFilter === 'cancelled' && tx.status !== 'cancelled' && tx.status !== 'refunded') return false;
    }

    if (searchQuery.trim()) {
      const s = searchQuery.toLowerCase();
      const matchId = tx.displayId.toLowerCase().includes(s) || tx.id.toLowerCase().includes(s);
      const matchCustomer = (tx.customerEmail || '').toLowerCase().includes(s) || (tx.customerName || '').toLowerCase().includes(s);
      const matchTitle = (tx.title || '').toLowerCase().includes(s);
      return matchId || matchCustomer || matchTitle;
    }

    return true;
  });

  // Calculate Metrics
  const totalGrossRevenue = transactions
    .filter(t => t.status === 'paid' || t.status === 'completed')
    .reduce((sum, t) => sum + (t.amount || 0), 0);

  const totalOutstanding = transactions
    .filter(t => t.status === 'pending' || t.status === 'partial' || t.status === 'sent')
    .reduce((sum, t) => sum + Math.max(0, (t.amount || 0) - (t.paidAmount || 0)), 0);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'paid':
      case 'completed':
        return 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30';
      case 'pending':
      case 'partial':
      case 'sent':
        return 'bg-amber-500/15 text-amber-400 border-amber-500/30';
      case 'refunded':
      case 'cancelled':
        return 'bg-rose-500/15 text-rose-400 border-rose-500/30';
      case 'draft':
        return 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30';
      default:
        return 'bg-zinc-800 text-zinc-300 border-zinc-700';
    }
  };

  const handleUpdateStatus = async (tx: UnifiedTransaction, newStatus: string) => {
    try {
      if (tx.source === 'invoice') {
        const updatePayload: any = {
          status: newStatus,
          updatedAt: serverTimestamp()
        };
        if (newStatus === 'paid') {
          updatePayload.paidAmount = tx.amount;
          updatePayload.paidAt = serverTimestamp();
          updatePayload.history = arrayUnion({
            action: 'paid',
            timestamp: new Date().toISOString(),
            channel: 'admin',
            notes: 'Manually marked as paid in Orders & Invoices Hub.'
          });
        }
        await updateDoc(doc(db, 'invoices', tx.id), updatePayload);

        // When marked paid, sync CRM customer totalSpent & award loyalty points
        if (newStatus === 'paid') {
          await crmService.recordPaymentForCustomer(
            tx.amount,
            {
              id: (tx.rawInvoice as any)?.customerId,
              email: tx.customerEmail,
              name: tx.customerName,
              phone: tx.rawInvoice?.clientPhone
            },
            { invoiceId: tx.id, method: 'manual' }
          );

          if (tx.rawInvoice) {
            await loyaltyService.awardLoyaltyPointsForInvoice(tx.id, tx.rawInvoice, tx.amount).catch(() => null);
          }
        }
      } else {
        const additionalPayload: any = {};
        if (newStatus === 'paid' || newStatus === 'completed') {
          additionalPayload.paidAmount = tx.amount;
          additionalPayload.paidAt = serverTimestamp();
        }
        await orderService.updateOrderStatus(tx.id, newStatus, additionalPayload);

        if (newStatus === 'paid' || newStatus === 'completed') {
          await crmService.recordPaymentForCustomer(
            tx.amount,
            {
              id: (tx.rawOrder as any)?.customerId,
              email: tx.customerEmail,
              name: tx.customerName,
              phone: (tx.rawOrder as any)?.customerPhone
            },
            { invoiceId: tx.id, method: 'manual' }
          );
        }
      }
    } catch (err: any) {
      console.error("Failed to update status:", err);
      alert("Failed to update transaction status: " + err.message);
    }
  };

  const handleDelete = async (tx: UnifiedTransaction, e: React.MouseEvent) => {
    e.stopPropagation();
    const typeLabel = tx.source === 'invoice' ? 'invoice' : 'order';
    if (!window.confirm(`Are you sure you want to permanently delete this ${typeLabel}?`)) return;

    try {
      if (tx.source === 'invoice') {
        await deleteDoc(doc(db, 'invoices', tx.id));
      } else {
        await orderService.deleteOrder(tx.id);
      }
    } catch (err: any) {
      console.error(`Failed to delete ${typeLabel}:`, err);
      alert(`Failed to delete: ${err.message}`);
    }
  };

  const isLoading = loadingOrders || loadingInvoices;

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-4 sm:p-6 md:p-10 pb-28 md:pb-8 custom-scrollbar space-y-6">
      {/* Top Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-surface-900 border border-surface-800 rounded-2xl p-5 md:p-6 shadow-xl">
        <div>
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-primary-500/10 text-primary-400 rounded-xl border border-primary-500/20">
              <Receipt className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-white tracking-tight">Orders & Invoices Hub</h2>
              <p className="text-surface-400 text-xs sm:text-sm mt-0.5">
                Consolidated ledger of Store sales, POS checkout, Event tickets, and Digital Invoices.
              </p>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={openCleanupModal}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 text-xs font-bold transition-all shadow-sm cursor-pointer"
            title="Scan and cleanup stale abandoned pending orders"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>Clean Stale Orders</span>
            {stalePendingCount > 0 && (
              <span className="px-1.5 py-0.2 bg-amber-500/20 text-amber-300 rounded-full text-[10px] font-mono border border-amber-500/30">
                {stalePendingCount} stale
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Decoupled Sovereign Visual Component: OrdersStatsView (protected from upstream overwrites) */}
      <OrdersStatsView
        totalVolume={transactions.reduce((acc, t) => acc + (t.amount || 0), 0)}
        totalEntriesCount={transactions.length}
        totalGrossRevenue={totalGrossRevenue}
        totalOutstanding={totalOutstanding}
        invoicesCount={invoices.length}
      />

      {/* Control Bar: Source Filter Tabs & Search */}
      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 space-y-3 shadow-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Grouping Filter Tabs */}
          <div className="flex items-center gap-1.5 p-1 bg-surface-950 border border-surface-800 rounded-xl overflow-x-auto max-w-full">
            <button
              onClick={() => setSourceFilter('all')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                sourceFilter === 'all'
                  ? 'bg-primary-500 text-black shadow-sm'
                  : 'text-surface-400 hover:text-surface-100 hover:bg-surface-900'
              }`}
            >
              All Transactions ({transactions.length})
            </button>
            <button
              onClick={() => setSourceFilter('orders')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                sourceFilter === 'orders'
                  ? 'bg-primary-500 text-black shadow-sm'
                  : 'text-surface-400 hover:text-surface-100 hover:bg-surface-900'
              }`}
            >
              Store & POS Orders ({orders.length})
            </button>
            <button
              onClick={() => setSourceFilter('invoices')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all shrink-0 cursor-pointer ${
                sourceFilter === 'invoices'
                  ? 'bg-primary-500 text-black shadow-sm'
                  : 'text-surface-400 hover:text-surface-100 hover:bg-surface-900'
              }`}
            >
              Invoices & Estimates ({invoices.length})
            </button>
          </div>

          {/* Search Input & Status Pill */}
          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-surface-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, client, email..."
                className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-9 pr-3 py-1.5 text-xs text-white placeholder-surface-500 focus:outline-none focus:border-primary-500"
              />
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as any)}
              className="bg-surface-950 border border-surface-800 text-surface-300 rounded-xl px-2.5 py-1.5 text-xs font-semibold focus:outline-none cursor-pointer"
            >
              <option value="all">All Statuses</option>
              <option value="paid">Paid / Settled</option>
              <option value="pending">Pending / Due</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled / Refunded</option>
            </select>
          </div>
        </div>
      </div>

      {/* Mobile Card List (< md) */}
      <div className="block md:hidden space-y-3">
        {isLoading ? (
          <div className="p-8 text-center text-surface-500">
            <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary-500 mb-2" />
            Loading transactions...
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="p-8 text-center bg-surface-900/60 border border-surface-800 rounded-2xl text-surface-500 text-xs">
            No matching transactions found.
          </div>
        ) : (
          filteredTransactions.map((tx) => (
            <div
              key={`m-tx-${tx.source}-${tx.id}`}
              className="bg-surface-900 border border-surface-800 rounded-2xl p-4 shadow-lg space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="flex items-center gap-1.5 text-xs text-surface-400 mb-1">
                    <Clock className="w-3.5 h-3.5 text-surface-500" />
                    <span>{tx.dateStr}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="font-mono text-xs font-bold text-white">{tx.displayId}</span>
                    <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                      tx.source === 'invoice' ? 'bg-sky-500/20 text-sky-300 border border-sky-500/30' : 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                    }`}>
                      {tx.type}
                    </span>
                  </div>
                  <p className="text-xs text-surface-300 mt-1 truncate">{tx.customerEmail}</p>
                </div>
                <div className="text-right">
                  <p className="text-base font-black text-white">${tx.amount.toFixed(2)}</p>
                  <span className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border mt-1 ${getStatusBadge(tx.status)}`}>
                    {tx.status}
                  </span>
                </div>
              </div>

              {/* Action Buttons for Mobile */}
              <div className="flex items-center justify-between pt-2 border-t border-surface-800/80 gap-2">
                <select
                  value={tx.status}
                  onChange={(e) => handleUpdateStatus(tx, e.target.value)}
                  className={`px-2 py-1 rounded-lg text-xs font-semibold border focus:outline-none cursor-pointer ${getStatusBadge(tx.status)}`}
                >
                  <option value="draft" className="bg-surface-900 text-surface-400">Draft</option>
                  <option value="sent" className="bg-surface-900 text-sky-400">Sent</option>
                  <option value="pending" className="bg-surface-900 text-amber-400">Pending</option>
                  <option value="paid" className="bg-surface-900 text-emerald-400">Paid</option>
                  <option value="completed" className="bg-surface-900 text-blue-400">Completed</option>
                  <option value="cancelled" className="bg-surface-900 text-surface-400">Cancelled</option>
                  <option value="refunded" className="bg-surface-900 text-rose-400">Refunded</option>
                </select>

                <div className="flex items-center gap-1.5">
                  {tx.paymentUrl && (
                    <a
                      href={tx.paymentUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="p-1.5 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-lg text-xs flex items-center"
                      title="Open Payment/Invoice Link"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                  <button
                    onClick={() => setExpandedRowId(expandedRowId === tx.id ? null : tx.id)}
                    className="px-2 py-1 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-lg text-xs font-medium cursor-pointer"
                  >
                    {expandedRowId === tx.id ? 'Hide' : 'Details'}
                  </button>
                  {(adminRole === 'owner' || customRole?.permissions?.canDeleteOrders) && (
                    <button
                      onClick={(e) => handleDelete(tx, e)}
                      className="p-1.5 text-surface-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg cursor-pointer"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* Expanded details */}
              {expandedRowId === tx.id && (
                <div className="pt-2 border-t border-surface-800/80 text-xs text-surface-400 space-y-1 bg-surface-950/60 p-3 rounded-xl">
                  <p><strong>Client:</strong> {tx.customerName} ({tx.customerEmail})</p>
                  <p><strong>Category:</strong> {tx.title}</p>
                  {tx.items && tx.items.length > 0 && (
                    <div className="mt-2 pt-2 border-t border-surface-800">
                      <p className="font-semibold text-surface-300 mb-1">Items ({tx.items.length}):</p>
                      <ul className="space-y-1 pl-2">
                        {tx.items.map((it: any, idx: number) => {
                          const prodId = it.productId || it.id;
                          return (
                            <li key={idx} className="flex justify-between items-center text-surface-400">
                              <span className="flex items-center gap-1.5">
                                <span>×{it.quantity || 1}</span>
                                {prodId ? (
                                  <a
                                    href={`/store?buy=${encodeURIComponent(prodId)}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="text-primary-400 hover:text-primary-300 hover:underline inline-flex items-center gap-1 font-semibold"
                                  >
                                    <span>{it.name || it.description || 'Item'}</span>
                                    <ExternalLink className="w-3 h-3 inline" />
                                  </a>
                                ) : (
                                  <span>{it.name || it.description || 'Item'}</span>
                                )}
                              </span>
                              <span>${Number(it.price || it.total || it.unitPrice || 0).toFixed(2)}</span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                  {tx.fulfillmentMethod && <p className="mt-1"><strong>Fulfillment:</strong> {tx.fulfillmentMethod}</p>}
                  {tx.deliveryAddress && <p><strong>Address:</strong> {tx.deliveryAddress}</p>}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Desktop Unified Transactions Table (>= md) */}
      <div className="hidden md:block bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[800px]">
            <thead>
              <tr className="bg-surface-950/70 border-b border-surface-800 text-xs font-bold uppercase tracking-wider text-surface-400">
                <th className="p-4">Date</th>
                <th className="p-4">Transaction / ID</th>
                <th className="p-4">Type</th>
                <th className="p-4">Customer</th>
                <th className="p-4">Amount</th>
                <th className="p-4">Status</th>
                <th className="p-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-800/70 text-sm">
              {isLoading ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-surface-500">
                    <Loader2 className="w-6 h-6 animate-spin mx-auto text-primary-500 mb-2" />
                    Loading transactions & invoices...
                  </td>
                </tr>
              ) : filteredTransactions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-surface-500">
                    No transactions found matching your criteria.
                  </td>
                </tr>
              ) : (
                filteredTransactions.map((tx) => (
                  <React.Fragment key={`${tx.source}-${tx.id}`}>
                    <tr
                      onClick={() => setExpandedRowId(expandedRowId === tx.id ? null : tx.id)}
                      className="hover:bg-surface-800/40 transition-colors group cursor-pointer"
                    >
                      <td className="p-4 text-surface-300 text-xs whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {expandedRowId === tx.id ? (
                            <ChevronUp className="w-3.5 h-3.5 text-surface-500" />
                          ) : (
                            <ChevronDown className="w-3.5 h-3.5 text-surface-500" />
                          )}
                          <Clock className="w-3.5 h-3.5 text-surface-500" />
                          <span>{tx.dateStr}</span>
                        </div>
                      </td>

                      <td className="p-4 font-mono text-xs font-bold text-white whitespace-nowrap">
                        <div>{tx.displayId}</div>
                        {tx.invoiceNumber && tx.invoiceNumber !== tx.displayId && (
                          <div className="text-[10px] text-primary-400 font-normal">{tx.invoiceNumber}</div>
                        )}
                      </td>

                      <td className="p-4">
                        <span className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold uppercase border ${
                          tx.source === 'invoice'
                            ? 'bg-sky-500/15 text-sky-300 border-sky-500/30'
                            : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                        }`}>
                          {tx.type}
                        </span>
                      </td>

                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          <div className="w-6 h-6 rounded-full bg-primary-500/10 flex items-center justify-center shrink-0">
                            <User className="w-3 h-3 text-primary-400" />
                          </div>
                          <div className="min-w-0">
                            <p className="font-semibold text-white truncate text-xs">{tx.customerName}</p>
                            <p className="text-[11px] text-surface-400 truncate">{tx.customerEmail}</p>
                          </div>
                        </div>
                      </td>

                      <td className="p-4 font-bold text-white whitespace-nowrap">
                        ${tx.amount.toFixed(2)}
                      </td>

                      <td className="p-4" onClick={(e) => e.stopPropagation()}>
                        <select
                          value={tx.status}
                          onChange={(e) => handleUpdateStatus(tx, e.target.value)}
                          className={`px-2.5 py-1 rounded-lg text-xs font-bold border focus:outline-none cursor-pointer transition-colors ${getStatusBadge(tx.status)}`}
                        >
                          <option value="draft" className="bg-surface-900 text-surface-400">Draft</option>
                          <option value="sent" className="bg-surface-900 text-sky-400">Sent</option>
                          <option value="pending" className="bg-surface-900 text-amber-400">Pending</option>
                          <option value="paid" className="bg-surface-900 text-emerald-400">Paid</option>
                          <option value="completed" className="bg-surface-900 text-blue-400">Completed</option>
                          <option value="cancelled" className="bg-surface-900 text-surface-400">Cancelled</option>
                          <option value="refunded" className="bg-surface-900 text-rose-400">Refunded</option>
                        </select>
                      </td>

                      <td className="p-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-1.5">
                          {tx.paymentUrl && (
                            <a
                              href={tx.paymentUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="p-1.5 bg-surface-800 hover:bg-surface-700 text-surface-300 hover:text-white rounded-lg transition-colors cursor-pointer"
                              title="Open Checkout / Invoice Link"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                          {(adminRole === 'owner' || customRole?.permissions?.canDeleteOrders) && (
                            <button
                              onClick={(e) => handleDelete(tx, e)}
                              className="p-1.5 text-surface-500 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                              title="Delete Transaction"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>

                    {/* Desktop Expanded Row */}
                    {expandedRowId === tx.id && (
                      <tr className="bg-surface-950/80 border-b border-surface-800">
                        <td colSpan={7} className="p-5">
                          <div className="space-y-3 text-xs text-surface-300 max-w-4xl">
                            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                              <div>
                                <span className="text-surface-500 block uppercase text-[10px] font-bold">Category & Title</span>
                                <span className="font-semibold text-white">{tx.title}</span>
                              </div>
                              <div>
                                <span className="text-surface-500 block uppercase text-[10px] font-bold">Customer Contact</span>
                                <span>{tx.customerName} • {tx.customerEmail}</span>
                              </div>
                              <div>
                                <span className="text-surface-500 block uppercase text-[10px] font-bold">Direct Link / Invoice</span>
                                {tx.paymentUrl ? (
                                  <div className="flex items-center gap-2 mt-1">
                                    <a href={tx.paymentUrl} target="_blank" rel="noopener noreferrer" className="text-primary-400 hover:underline flex items-center gap-1 font-mono text-[11px]">
                                      {tx.paymentUrl} <ExternalLink className="w-3 h-3" />
                                    </a>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        const fullUrl = `${window.location.origin}${tx.paymentUrl}`;
                                        navigator.clipboard.writeText(fullUrl);
                                        alert('Link copied to clipboard!');
                                      }}
                                      className="p-1 px-2 rounded bg-surface-800 hover:bg-surface-700 text-[10px] font-semibold text-surface-200 inline-flex items-center gap-1 transition-colors cursor-pointer"
                                      title="Copy Checkout Link"
                                    >
                                      <Copy className="w-2.5 h-2.5" />
                                      <span>Copy</span>
                                    </button>
                                  </div>
                                ) : (
                                  <span className="text-surface-500">N/A</span>
                                )}
                              </div>
                            </div>

                            {tx.items && tx.items.length > 0 && (
                              <div className="pt-2 border-t border-surface-800">
                                <span className="text-surface-400 font-bold block mb-1">Itemized Line Details:</span>
                                <div className="space-y-1 bg-surface-900/60 p-3 rounded-xl border border-surface-800/60 max-w-2xl">
                                  {tx.items.map((it: any, idx: number) => {
                                    const prodId = it.productId || it.id;
                                    return (
                                      <div key={idx} className="flex justify-between items-center text-xs">
                                        <span className="text-surface-200 flex items-center gap-1.5">
                                          <span className="text-surface-500 font-mono">×{it.quantity || 1}</span>
                                          {prodId ? (
                                            <a
                                              href={`/store?buy=${encodeURIComponent(prodId)}`}
                                              target="_blank"
                                              rel="noopener noreferrer"
                                              className="text-primary-400 hover:text-primary-300 hover:underline inline-flex items-center gap-1 font-semibold"
                                            >
                                              <span>{it.name || it.description || 'Item'}</span>
                                              <ExternalLink className="w-3 h-3 inline" />
                                            </a>
                                          ) : (
                                            <span>{it.name || it.description || 'Item'}</span>
                                          )}
                                        </span>
                                        <span className="font-mono text-surface-300 font-bold">
                                          ${Number(it.price || it.total || it.unitPrice || 0).toFixed(2)}
                                        </span>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {(tx.fulfillmentMethod || tx.deliveryAddress || tx.trackingNumber) && (
                              <div className="pt-2 border-t border-surface-800 grid grid-cols-3 gap-4 text-xs">
                                {tx.fulfillmentMethod && (
                                  <div>
                                    <span className="text-surface-500 block uppercase text-[10px]">Fulfillment</span>
                                    <span className="capitalize">{tx.fulfillmentMethod.replace('_', ' ')}</span>
                                  </div>
                                )}
                                {tx.deliveryAddress && (
                                  <div>
                                    <span className="text-surface-500 block uppercase text-[10px]">Delivery Address</span>
                                    <span>{tx.deliveryAddress}</span>
                                  </div>
                                )}
                                {tx.trackingNumber && (
                                  <div>
                                    <span className="text-surface-500 block uppercase text-[10px]">Tracking Number</span>
                                    <span className="font-mono">{tx.trackingNumber}</span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Stale Orders Cleanup Modal */}
      {isCleanupModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-lg p-6 space-y-5 shadow-2xl">
            <div className="flex items-start justify-between border-b border-surface-800 pb-4">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-amber-500/10 text-amber-400 rounded-xl border border-amber-500/20">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white">Clean Stale Pending Orders</h3>
                  <p className="text-xs text-surface-400 mt-0.5">
                    Cancel or delete abandoned orders and restore reserved inventory stock.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsCleanupModalOpen(false)}
                className="text-surface-400 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Threshold Selector */}
            <div className="space-y-2">
              <label className="text-xs font-bold uppercase text-surface-300 tracking-wider">
                Stale Age Threshold:
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { label: '24 Hours', hours: 24 },
                  { label: '48 Hours', hours: 48 },
                  { label: '7 Days', hours: 168 }
                ].map(opt => (
                  <button
                    key={opt.hours}
                    type="button"
                    onClick={() => {
                      setStaleThresholdHours(opt.hours);
                      checkStaleOrders(opt.hours);
                    }}
                    className={`py-2 px-3 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                      staleThresholdHours === opt.hours
                        ? 'bg-primary-500 text-black border-primary-400 shadow-sm'
                        : 'bg-surface-950 text-surface-300 border-surface-800 hover:bg-surface-800'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Scan Results Preview */}
            <div className="p-4 bg-surface-950 border border-surface-800 rounded-xl space-y-2.5">
              {loadingStaleCheck ? (
                <div className="flex items-center justify-center py-4 text-xs text-surface-400 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-primary-400" />
                  Scanning orders...
                </div>
              ) : cleanupResult ? (
                <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-xl text-emerald-300 text-xs space-y-1">
                  <p className="font-bold flex items-center gap-1.5">
                    <Check className="w-4 h-4" /> Cleanup Complete!
                  </p>
                  <p>Processed {cleanupResult.count} orders (${cleanupResult.totalRestoredValue.toFixed(2)} value).</p>
                  {cleanupResult.totalRestockedItems > 0 && (
                    <p>Restocked {cleanupResult.totalRestockedItems} items back to pos_products inventory!</p>
                  )}
                </div>
              ) : staleOrders.length === 0 ? (
                <p className="text-xs text-surface-400 text-center py-2 italic">
                  ✓ No stale pending orders found older than {staleThresholdHours} hours!
                </p>
              ) : (
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between items-center text-surface-300 font-semibold">
                    <span>Found Stale Orders:</span>
                    <span className="font-mono font-bold text-amber-400">{staleOrders.length} orders</span>
                  </div>
                  <div className="flex justify-between items-center text-surface-300 font-semibold">
                    <span>Total Abandoned Value:</span>
                    <span className="font-mono font-bold text-white">
                      ${staleOrders.reduce((acc, o) => acc + (o.total || 0), 0).toFixed(2)}
                    </span>
                  </div>
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pt-2 custom-scrollbar">
                    {staleOrders.slice(0, 10).map((ord) => (
                      <div key={ord.id} className="p-2 bg-surface-900 border border-surface-800/80 rounded-lg flex items-center justify-between text-[11px]">
                        <span className="font-mono text-surface-400">#{ord.id.slice(0, 8)}</span>
                        <span className="text-surface-300 truncate max-w-[140px]">{ord.customerEmail || 'Guest'}</span>
                        <span className="font-bold text-white">${(ord.total || 0).toFixed(2)}</span>
                      </div>
                    ))}
                    {staleOrders.length > 10 && (
                      <p className="text-[10px] text-surface-500 text-center">...and {staleOrders.length - 10} more</p>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setIsCleanupModalOpen(false)}
                className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-300 text-xs font-semibold rounded-xl cursor-pointer"
              >
                Close
              </button>
              {staleOrders.length > 0 && !cleanupResult && (
                <>
                  <button
                    type="button"
                    disabled={isCleaning}
                    onClick={() => handleExecuteCleanup('cancel')}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-black text-xs font-extrabold rounded-xl transition-all shadow-md flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
                  >
                    {isCleaning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                    <span>Cancel & Restock Stock</span>
                  </button>
                  <button
                    type="button"
                    disabled={isCleaning}
                    onClick={() => handleExecuteCleanup('delete')}
                    className="px-3.5 py-2 bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold rounded-xl transition-all disabled:opacity-50 cursor-pointer"
                  >
                    Delete Permanently
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
