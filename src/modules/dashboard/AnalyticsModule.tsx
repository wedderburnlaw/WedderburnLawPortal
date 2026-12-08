import React, { useState, useEffect, useMemo } from 'react';
import {
  collection,
  query,
  getDocs,
  orderBy,
  limit,
  getCountFromServer,
} from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { siteConfig } from '../../siteConfig';
import {
  TrendingUp,
  Users,
  Package,
  DollarSign,
  Calendar,
  Activity,
  BarChart3,
  Clock,
  RefreshCw,
  MessageCircle,
  FileText,
  Briefcase,
  Download,
  Receipt,
  FileCheck,
  Sparkles,
  Ticket,
  CreditCard,
  Building2,
  CheckCircle2,
  Layers,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { AnalyticsKpiCardsView } from '../../views/dashboard/analytics/AnalyticsKpiCardsView';

type DateRange = '7d' | '30d' | '90d' | 'year' | 'all';
type StreamFilter = 'all' | 'invoices' | 'pos_store' | 'bookings' | 'patron' | 'tickets';

interface UnifiedTransaction {
  id: string;
  displayId: string;
  source: 'pos' | 'store' | 'invoice' | 'booking' | 'patron' | 'ticket';
  channelLabel: string;
  title: string;
  customerName: string;
  customerEmail: string;
  date: Date;
  status: 'paid' | 'completed' | 'partial' | 'pending' | 'signed' | 'cancelled';
  amount: number;
  totalDue?: number;
}

export function AnalyticsModule() {
  const [loading, setLoading] = useState(true);
  const [dateRange, setDateRange] = useState<DateRange>('30d');
  const [streamFilter, setStreamFilter] = useState<StreamFilter>('all');

  // Dynamic module enablement check from siteConfig
  const isModuleEnabled = (modId: string): boolean => {
    return (siteConfig as any)?.enabledModules?.[modId] ?? true;
  };

  const bookingLabel = useMemo(() => {
    return (siteConfig as any)?.systemModules?.find((m: any) => m.id === 'booking')?.name || 'Appointments & Bookings';
  }, []);

  // Raw fetched datasets
  const [posOrders, setPosOrders] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [contracts, setContracts] = useState<any[]>([]);
  const [bookingsList, setBookingsList] = useState<any[]>([]);
  const [topCustomers, setTopCustomers] = useState<any[]>([]);
  const [lowStockProducts, setLowStockProducts] = useState<any[]>([]);

  // Count & KPI states
  const [totalCustomersCount, setTotalCustomersCount] = useState(0);
  const [totalProductsCount, setTotalProductsCount] = useState(0);
  const [activeChatsCount, setActiveChatsCount] = useState(0);
  const [formSubmissionsCount, setFormSubmissionsCount] = useState(0);
  const [activeSubscriptionsCount, setActiveSubscriptionsCount] = useState(0);
  const [hoursLogged, setHoursLogged] = useState(0);

  const parseDate = (val: any): Date => {
    if (!val) return new Date(0);
    if (typeof val.toDate === 'function') return val.toDate();
    if (val instanceof Date) return val;
    if (typeof val === 'number') return new Date(val);
    if (typeof val === 'string') {
      const parsed = new Date(val);
      if (!isNaN(parsed.getTime())) return parsed;
    }
    return new Date(0);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const dbPromises = [
        // 0: POS & Store Orders
        getDocs(query(collection(db, 'pos_orders'), orderBy('timestamp', 'desc'), limit(300))),
        // 1: Invoices
        getDocs(query(collection(db, 'invoices'), limit(300))),
        // 2: Contracts
        getDocs(query(collection(db, 'contracts'), limit(200))),
        // 3: Bookings & Appointments
        getDocs(query(collection(db, 'bookings'), limit(200))),
        // 4: CRM Customers Count
        getCountFromServer(collection(db, 'pos_customers')),
        // 5: Products Count
        getCountFromServer(collection(db, 'pos_products')),
        // 6: Open Chats Count
        getCountFromServer(collection(db, 'activeSessions')),
        // 7: Form Submissions Count
        getCountFromServer(collection(db, 'form_submissions')),
        // 8: Subscriptions
        getDocs(query(collection(db, 'subscriptions'), limit(100))),
        // 9: Time entries (last 14 days)
        getDocs(query(collection(db, 'time_entries'), limit(200))),
        // 10: Top Spenders
        getDocs(query(collection(db, 'pos_customers'), orderBy('totalSpent', 'desc'), limit(5))),
        // 11: Low Stock Products
        getDocs(query(collection(db, 'pos_products'), limit(50))),
      ];

      const results = await Promise.allSettled(dbPromises);

      const getDocsFromResult = (result: any) => {
        if (result.status === 'fulfilled') return result.value;
        console.warn('Analytics query fallback:', result.reason);
        return { docs: [], size: 0, data: () => ({ count: 0 }) };
      };

      const snapOrders = getDocsFromResult(results[0]);
      const snapInvoices = getDocsFromResult(results[1]);
      const snapContracts = getDocsFromResult(results[2]);
      const snapBookings = getDocsFromResult(results[3]);
      const snapCustomersCount = getDocsFromResult(results[4]);
      const snapProductsCount = getDocsFromResult(results[5]);
      const snapChatsCount = getDocsFromResult(results[6]);
      const snapFormsCount = getDocsFromResult(results[7]);
      const snapSubscriptions = getDocsFromResult(results[8]);
      const snapTimeEntries = getDocsFromResult(results[9]);
      const snapTopCustomers = getDocsFromResult(results[10]);
      const snapProducts = getDocsFromResult(results[11]);

      // Set state datasets
      setPosOrders(snapOrders.docs.map((d: any) => ({ id: d.id, ...d.data() })));
      setInvoices(snapInvoices.docs.map((d: any) => ({ id: d.id, ...d.data() })));
      setContracts(snapContracts.docs.map((d: any) => ({ id: d.id, ...d.data() })));
      setBookingsList(snapBookings.docs.map((d: any) => ({ id: d.id, ...d.data() })));

      setTotalCustomersCount(snapCustomersCount?.data?.()?.count ?? snapCustomersCount?.size ?? 0);
      setTotalProductsCount(snapProductsCount?.data?.()?.count ?? snapProductsCount?.size ?? 0);
      setActiveChatsCount(snapChatsCount?.data?.()?.count ?? snapChatsCount?.size ?? 0);
      setFormSubmissionsCount(snapFormsCount?.data?.()?.count ?? snapFormsCount?.size ?? 0);
      setActiveSubscriptionsCount(snapSubscriptions.docs.filter((d: any) => d.data()?.status === 'active').length);

      setTopCustomers(snapTopCustomers.docs.map((d: any) => ({ id: d.id, ...d.data() })));
      setLowStockProducts(
        snapProducts.docs
          .map((d: any) => ({ id: d.id, ...d.data() }))
          .filter((p: any) => typeof p.stock === 'number' && p.stock <= 5)
      );

      // Compute hours logged from timeclock entries
      const timeEntries = snapTimeEntries.docs
        .map((d: any) => d.data())
        .sort((a: any, b: any) => (a.timestamp?.toMillis?.() || 0) - (b.timestamp?.toMillis?.() || 0));

      let totalMs = 0;
      const activeClocks: Record<string, number> = {};
      timeEntries.forEach((entry: any) => {
        const ms = entry.timestamp?.toMillis?.() || (entry.timestamp ? new Date(entry.timestamp).getTime() : 0);
        if (entry.type === 'clock_in' && entry.adminEmail) {
          activeClocks[entry.adminEmail] = ms;
        } else if (entry.type === 'clock_out' && entry.adminEmail && activeClocks[entry.adminEmail]) {
          totalMs += Math.max(0, ms - activeClocks[entry.adminEmail]);
          delete activeClocks[entry.adminEmail];
        }
      });
      const nowMs = Date.now();
      for (const email in activeClocks) {
        totalMs += Math.max(0, nowMs - activeClocks[email]);
      }
      setHoursLogged(totalMs / (1000 * 60 * 60));
    } catch (err) {
      console.error('Error fetching analytics data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  // ─── Unified Transaction Ledger ──────────────────────────────
  const unifiedTransactions = useMemo<UnifiedTransaction[]>(() => {
    const list: UnifiedTransaction[] = [];

    // 1. Process POS & Online Store Orders
    posOrders.forEach((o) => {
      const meta = o.metadata || {};
      const date = parseDate(o.timestamp || o.createdAt);
      let source: UnifiedTransaction['source'] = 'store';
      let channelLabel = 'Online Store';

      if (meta.type === 'angel_backing' || meta.type === 'patron_backing') {
        source = 'patron';
        channelLabel = 'Patron Backing';
      } else if (meta.type === 'ticket' || meta.eventId) {
        source = 'ticket';
        channelLabel = 'Event Ticket';
      } else if (o.source === 'pos') {
        source = 'pos';
        channelLabel = 'In-Store POS';
      }

      const isPaid = o.status === 'paid' || o.status === 'completed';
      const isAccepted = o.status === 'accepted' || o.status === 'out_for_delivery';

      list.push({
        id: o.id,
        displayId: (o.orderId || o.id).slice(-8).toUpperCase(),
        source,
        channelLabel,
        title: meta.eventTitle || meta.tier || (o.items?.length ? `${o.items.length} Item(s)` : 'Direct Order'),
        customerName: o.customerName || meta.backerName || 'Customer',
        customerEmail: o.customerEmail || meta.backerEmail || '',
        date,
        status: isPaid ? 'paid' : isAccepted ? 'completed' : 'pending',
        amount: Number(o.total || 0),
      });
    });

    // 2. Process Digital Invoices
    invoices.forEach((inv) => {
      const date = parseDate(inv.createdAt || inv.timestamp);
      const totalAmount = Number(inv.totalAmount ?? ((inv.subtotal || 0) + (inv.tax || 0)));
      const paidAmount = Number(inv.paidAmount || (inv.status === 'paid' ? totalAmount : 0));
      const isPaid = inv.status === 'paid' || (totalAmount > 0 && paidAmount >= totalAmount);
      const isPartial = inv.status === 'partial' || (paidAmount > 0 && paidAmount < totalAmount);

      list.push({
        id: inv.id,
        displayId: inv.invoiceNumber || `INV-${inv.id.slice(-6).toUpperCase()}`,
        source: 'invoice',
        channelLabel: 'Invoice',
        title: inv.items?.[0]?.description || inv.notes || 'Professional Services',
        customerName: inv.clientName || inv.customerName || 'Client',
        customerEmail: inv.clientEmail || inv.customerEmail || '',
        date,
        status: isPaid ? 'paid' : isPartial ? 'partial' : 'pending',
        amount: paidAmount > 0 ? paidAmount : totalAmount,
        totalDue: totalAmount,
      });
    });

    // 3. Process Bookings & Consultations
    bookingsList.forEach((b) => {
      const date = parseDate(b.date || b.timestamp || b.createdAt);
      const fee = Number(b.price || b.fee || b.totalAmount || 0);
      const isConfirmed = b.status === 'confirmed' || b.status === 'completed';

      list.push({
        id: b.id,
        displayId: `BKG-${b.id.slice(-6).toUpperCase()}`,
        source: 'booking',
        channelLabel: bookingLabel,
        title: b.service || b.serviceTitle || `${bookingLabel} Session`,
        customerName: b.clientName || b.customerName || 'Client',
        customerEmail: b.clientEmail || b.customerEmail || '',
        date,
        status: isConfirmed ? 'completed' : b.status === 'cancelled' ? 'cancelled' : 'pending',
        amount: fee,
      });
    });

    return list.sort((a, b) => b.date.getTime() - a.date.getTime());
  }, [posOrders, invoices, bookingsList, bookingLabel]);

  // ─── Filter By Date Range & Stream ───────────────────────────
  const filteredTransactions = useMemo(() => {
    const now = new Date();
    let threshold = new Date(0);

    if (dateRange === '7d') {
      threshold = new Date();
      threshold.setDate(now.getDate() - 7);
    } else if (dateRange === '30d') {
      threshold = new Date();
      threshold.setDate(now.getDate() - 30);
    } else if (dateRange === '90d') {
      threshold = new Date();
      threshold.setDate(now.getDate() - 90);
    } else if (dateRange === 'year') {
      threshold = new Date(now.getFullYear(), 0, 1);
    }

    return unifiedTransactions.filter((tx) => {
      const matchesDate = tx.date >= threshold;
      if (!matchesDate) return false;

      if (streamFilter === 'all') return true;
      if (streamFilter === 'invoices') return tx.source === 'invoice';
      if (streamFilter === 'pos_store') return tx.source === 'pos' || tx.source === 'store';
      if (streamFilter === 'bookings') return tx.source === 'booking';
      if (streamFilter === 'patron') return tx.source === 'patron';
      if (streamFilter === 'tickets') return tx.source === 'ticket';
      return true;
    });
  }, [unifiedTransactions, dateRange, streamFilter]);

  // ─── Financial & Operational Aggregations ─────────────────────
  const financialMetrics = useMemo(() => {
    // 1. Invoices
    let invoiceCollected = 0;
    let invoiceOutstanding = 0;
    let invoicesPaidCount = 0;
    invoices.forEach((inv) => {
      const totalAmount = Number(inv.totalAmount ?? ((inv.subtotal || 0) + (inv.tax || 0)));
      const paidAmount = Number(inv.paidAmount || (inv.status === 'paid' ? totalAmount : 0));
      invoiceCollected += paidAmount;
      if (inv.status !== 'paid' && totalAmount > paidAmount) {
        invoiceOutstanding += totalAmount - paidAmount;
      }
      if (inv.status === 'paid' || (totalAmount > 0 && paidAmount >= totalAmount)) {
        invoicesPaidCount++;
      }
    });

    // 2. POS & Online Store Orders
    let storePosCollected = 0;
    let storeOrdersCount = 0;
    let ticketRevenue = 0;
    let ticketsCount = 0;
    let patronCollected = 0;
    let patronCount = 0;

    posOrders.forEach((o) => {
      const isPaid = o.status === 'paid' || o.status === 'completed';
      const amt = Number(o.total || 0);
      const meta = o.metadata || {};

      if (meta.type === 'angel_backing' || meta.type === 'patron_backing') {
        if (isPaid) {
          patronCollected += amt;
          patronCount++;
        }
      } else if (meta.type === 'ticket' || meta.eventId) {
        if (isPaid) {
          ticketRevenue += amt;
          ticketsCount += Number(meta.quantity || 1);
        }
      } else {
        if (isPaid) {
          storePosCollected += amt;
          storeOrdersCount++;
        }
      }
    });

    // 3. Bookings
    let bookingEstimatedRevenue = 0;
    let bookingsConfirmedCount = 0;
    bookingsList.forEach((b) => {
      if (b.status === 'confirmed' || b.status === 'completed') {
        bookingsConfirmedCount++;
        bookingEstimatedRevenue += Number(b.price || b.fee || 0);
      }
    });

    // 4. Contracts
    let signedContractsCount = 0;
    let totalContractValue = 0;
    contracts.forEach((c) => {
      const val = Number(c.totalAmount || c.investmentAmount || c.finalFee || 0);
      totalContractValue += val;
      if (c.status === 'signed') signedContractsCount++;
    });

    // Totals
    const totalLifetimeGross = invoiceCollected + storePosCollected + patronCollected + ticketRevenue;
    const totalPaidTransactionsCount = invoicesPaidCount + storeOrdersCount + patronCount + (ticketRevenue > 0 ? 1 : 0);
    const averageOrderValue = totalPaidTransactionsCount > 0 ? totalLifetimeGross / totalPaidTransactionsCount : 0;

    // Period specific revenue (from filtered list)
    const periodRevenue = filteredTransactions.reduce((acc, tx) => {
      if (tx.status === 'paid' || tx.status === 'completed') {
        return acc + tx.amount;
      }
      return acc;
    }, 0);

    return {
      totalLifetimeGross,
      periodRevenue,
      invoiceCollected,
      invoiceOutstanding,
      invoicesPaidCount,
      totalInvoicesCount: invoices.length,
      storePosCollected,
      storeOrdersCount,
      patronCollected,
      patronCount,
      ticketRevenue,
      ticketsCount,
      bookingEstimatedRevenue,
      bookingsConfirmedCount,
      totalBookingsCount: bookingsList.length,
      signedContractsCount,
      totalContractsCount: contracts.length,
      totalContractValue,
      totalPaidTransactionsCount,
      averageOrderValue,
    };
  }, [invoices, posOrders, bookingsList, contracts, filteredTransactions]);

  // ─── Dynamic Revenue Bar Chart Buckets ────────────────────────
  const chartData = useMemo(() => {
    const now = new Date();
    const buckets: Array<{ label: string; revenue: number; startDate: Date; endDate: Date }> = [];

    if (dateRange === '7d') {
      for (let i = 6; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        d.setHours(0, 0, 0, 0);
        const end = new Date(d);
        end.setDate(d.getDate() + 1);
        buckets.push({
          label: d.toLocaleDateString('en-US', { weekday: 'short' }),
          revenue: 0,
          startDate: d,
          endDate: end,
        });
      }
    } else if (dateRange === '30d') {
      for (let i = 9; i >= 0; i--) {
        const d = new Date(now);
        d.setDate(d.getDate() - i * 3);
        d.setHours(0, 0, 0, 0);
        const end = new Date(d);
        end.setDate(d.getDate() + 3);
        buckets.push({
          label: d.toLocaleDateString('en-US', { month: 'numeric', day: 'numeric' }),
          revenue: 0,
          startDate: d,
          endDate: end,
        });
      }
    } else {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const end = new Date(now.getFullYear(), now.getMonth() - i + 1, 1);
        buckets.push({
          label: d.toLocaleDateString('en-US', { month: 'short' }),
          revenue: 0,
          startDate: d,
          endDate: end,
        });
      }
    }

    filteredTransactions.forEach((tx) => {
      if (tx.status === 'paid' || tx.status === 'completed') {
        const bucket = buckets.find((b) => tx.date >= b.startDate && tx.date < b.endDate);
        if (bucket) {
          bucket.revenue += tx.amount;
        }
      }
    });

    const maxBucket = Math.max(...buckets.map((b) => b.revenue), 100);
    return { buckets, maxBucket };
  }, [dateRange, filteredTransactions]);

  // ─── 1-Click CSV Export ───────────────────────────────────────
  const handleExportCSV = () => {
    const brandPrefix = (siteConfig.shortName || siteConfig.name || 'Business').replace(/[^a-zA-Z0-9_-]/g, '_');
    const headers = ['Transaction ID', 'Channel', 'Title / Description', 'Customer Name', 'Email', 'Date', 'Status', 'Amount ($)'];
    const rows = filteredTransactions.map((tx) => [
      `"${tx.displayId}"`,
      `"${tx.channelLabel}"`,
      `"${tx.title.replace(/"/g, '""')}"`,
      `"${tx.customerName.replace(/"/g, '""')}"`,
      `"${tx.customerEmail}"`,
      `"${tx.date.toISOString()}"`,
      `"${tx.status}"`,
      tx.amount.toFixed(2),
    ]);

    const csvContent = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `${brandPrefix}_Analytics_Ledger_${dateRange}_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (loading) {
    return (
      <div className="flex-1 flex flex-col justify-center items-center h-full bg-surface-950 text-surface-400 gap-3">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500" />
        <p className="text-xs font-mono uppercase tracking-widest text-surface-400">Loading Omnichannel Metrics...</p>
      </div>
    );
  }

  // Determine whether to show the secondary receivables card or products card
  const showInvoicesPrimary = isModuleEnabled('invoices') || financialMetrics.invoiceOutstanding > 0;

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-4 sm:p-6 md:p-10 pb-28 md:pb-12 custom-scrollbar">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Top Header & Action Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center shrink-0">
              <BarChart3 className="w-6 h-6 text-primary-400" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-2xl font-bold text-white tracking-tight">Omnichannel Business Analytics</h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 text-[10px] font-mono font-medium">
                  LIVE
                </span>
              </div>
              <p className="text-surface-400 text-xs sm:text-sm font-light">
                Consolidated revenue, invoices, POS retail, appointments, and multi-channel activity
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Date Range Selector */}
            <div className="bg-surface-900 border border-surface-800 rounded-xl p-1 flex items-center text-xs">
              {(['7d', '30d', '90d', 'year', 'all'] as DateRange[]).map((range) => (
                <button
                  key={range}
                  type="button"
                  onClick={() => setDateRange(range)}
                  className={`px-3 py-1.5 rounded-lg font-medium transition-all cursor-pointer ${
                    dateRange === range
                      ? 'bg-primary-500 text-surface-950 font-bold shadow-sm'
                      : 'text-surface-400 hover:text-surface-200'
                  }`}
                >
                  {range === '7d' ? '7D' : range === '30d' ? '30D' : range === '90d' ? '90D' : range === 'year' ? 'YTD' : 'All'}
                </button>
              ))}
            </div>

            {/* Export CSV */}
            <button
              type="button"
              onClick={handleExportCSV}
              className="flex items-center gap-2 px-3.5 py-2 bg-surface-900 hover:bg-surface-800 text-surface-200 rounded-xl transition-colors border border-surface-800 text-xs font-medium cursor-pointer shadow-sm"
              title="Export Transactions to CSV / Sheets"
            >
              <Download className="w-3.5 h-3.5 text-primary-400" />
              <span>Export CSV</span>
            </button>

            {/* Refresh Data */}
            <button
              type="button"
              onClick={fetchData}
              className="flex items-center gap-1.5 px-3 py-2 bg-surface-900 hover:bg-surface-800 text-surface-300 hover:text-white rounded-xl transition-colors border border-surface-800 text-xs font-medium cursor-pointer"
              title="Refresh Data"
            >
              <RefreshCw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Decoupled Sovereign Visual Component: AnalyticsKpiCardsView (protected from upstream overwrites) */}
        <AnalyticsKpiCardsView
          financialMetrics={financialMetrics}
          showInvoicesPrimary={showInvoicesPrimary}
          totalProductsCount={totalProductsCount}
          lowStockProductsCount={lowStockProducts.length}
          totalCustomersCount={totalCustomersCount}
          topCustomersCount={topCustomers.length}
        />

        {/* Channel Breakdown Grid (Dynamically filtered by siteConfig) */}
        <div>
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-mono uppercase tracking-wider text-surface-400 font-bold flex items-center gap-2">
              <Layers className="w-4 h-4 text-primary-400" /> Revenue Streams & Channel Performance
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {/* Invoices Stream */}
            {(isModuleEnabled('invoices') || financialMetrics.invoiceCollected > 0) && (
              <div className="bg-surface-900/80 border border-surface-800 rounded-2xl p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-surface-400 font-medium">Invoices</span>
                  <Receipt className="w-4 h-4 text-cyan-400" />
                </div>
                <p className="text-lg font-bold font-mono text-cyan-400">
                  ${financialMetrics.invoiceCollected.toFixed(2)}
                </p>
                <p className="text-[11px] text-surface-400 font-light">
                  {financialMetrics.invoicesPaidCount} of {financialMetrics.totalInvoicesCount} paid
                </p>
              </div>
            )}

            {/* POS & Store Stream */}
            {(isModuleEnabled('pos') || isModuleEnabled('orders') || financialMetrics.storePosCollected > 0) && (
              <div className="bg-surface-900/80 border border-surface-800 rounded-2xl p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-surface-400 font-medium">Store & POS</span>
                  <Building2 className="w-4 h-4 text-emerald-400" />
                </div>
                <p className="text-lg font-bold font-mono text-emerald-400">
                  ${financialMetrics.storePosCollected.toFixed(2)}
                </p>
                <p className="text-[11px] text-surface-400 font-light">
                  {financialMetrics.storeOrdersCount} retail checkouts
                </p>
              </div>
            )}

            {/* Angel & Patron Backing (Only if backer contributions exist) */}
            {financialMetrics.patronCount > 0 && (
              <div className="bg-surface-900/80 border border-surface-800 rounded-2xl p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-surface-400 font-medium">Patron Backing</span>
                  <Sparkles className="w-4 h-4 text-amber-400" />
                </div>
                <p className="text-lg font-bold font-mono text-amber-400">
                  ${financialMetrics.patronCollected.toFixed(2)}
                </p>
                <p className="text-[11px] text-surface-400 font-light">
                  {financialMetrics.patronCount} backer contributions
                </p>
              </div>
            )}

            {/* Bookings & Appointments */}
            {(isModuleEnabled('booking') || financialMetrics.totalBookingsCount > 0) && (
              <div className="bg-surface-900/80 border border-surface-800 rounded-2xl p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-surface-400 font-medium truncate">{bookingLabel}</span>
                  <Calendar className="w-4 h-4 text-rose-400 shrink-0" />
                </div>
                <p className="text-lg font-bold font-mono text-rose-400">
                  {financialMetrics.totalBookingsCount}
                </p>
                <p className="text-[11px] text-surface-400 font-light">
                  {financialMetrics.bookingsConfirmedCount} sessions confirmed
                </p>
              </div>
            )}

            {/* Event Tickets */}
            {(isModuleEnabled('events') || isModuleEnabled('ticket_scanner') || financialMetrics.ticketsCount > 0) && (
              <div className="bg-surface-900/80 border border-surface-800 rounded-2xl p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-surface-400 font-medium">Event Tickets</span>
                  <Ticket className="w-4 h-4 text-purple-400" />
                </div>
                <p className="text-lg font-bold font-mono text-purple-400">
                  ${financialMetrics.ticketRevenue.toFixed(2)}
                </p>
                <p className="text-[11px] text-surface-400 font-light">
                  {financialMetrics.ticketsCount} tickets dispatched
                </p>
              </div>
            )}

            {/* Contracts Pipeline */}
            {(isModuleEnabled('contracts') || financialMetrics.totalContractsCount > 0) && (
              <div className="bg-surface-900/80 border border-surface-800 rounded-2xl p-4 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-surface-400 font-medium">Contracts</span>
                  <FileCheck className="w-4 h-4 text-indigo-400" />
                </div>
                <p className="text-lg font-bold font-mono text-indigo-400">
                  {financialMetrics.signedContractsCount} / {financialMetrics.totalContractsCount}
                </p>
                <p className="text-[11px] text-surface-400 font-light">
                  ${financialMetrics.totalContractValue.toFixed(0)} pipeline value
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Operational & Workforce KPIs */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {(isModuleEnabled('timeclock') || isModuleEnabled('payroll')) && (
            <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center shrink-0">
                <Clock className="w-5 h-5 text-teal-400" />
              </div>
              <div>
                <p className="text-surface-400 text-xs font-medium">Staff & Work Hours</p>
                <p className="text-xl font-bold text-surface-100 font-mono">
                  {hoursLogged.toFixed(1)} <span className="text-xs text-surface-400">hrs</span>
                </p>
              </div>
            </div>
          )}

          {isModuleEnabled('forms') && (
            <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-pink-500/10 border border-pink-500/20 flex items-center justify-center shrink-0">
                <FileText className="w-5 h-5 text-pink-400" />
              </div>
              <div>
                <p className="text-surface-400 text-xs font-medium">Form Intake Leads</p>
                <p className="text-xl font-bold text-surface-100 font-mono">{formSubmissionsCount}</p>
              </div>
            </div>
          )}

          {isModuleEnabled('chats') && (
            <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
                <MessageCircle className="w-5 h-5 text-indigo-400" />
              </div>
              <div>
                <p className="text-surface-400 text-xs font-medium">Active Web Chats</p>
                <p className="text-xl font-bold text-surface-100 font-mono">{activeChatsCount}</p>
              </div>
            </div>
          )}

          {(isModuleEnabled('inventory') || isModuleEnabled('pos')) && (
            <div className="bg-surface-900 border border-surface-800 rounded-2xl p-4 flex items-center gap-4">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center shrink-0">
                <Package className="w-5 h-5 text-amber-400" />
              </div>
              <div>
                <p className="text-surface-400 text-xs font-medium">Low Stock Alerts</p>
                <p className="text-xl font-bold text-surface-100 font-mono">{lowStockProducts.length}</p>
              </div>
            </div>
          )}
        </div>

        {/* Revenue Velocity Chart & Top Spenders */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Revenue Velocity Chart */}
          <div className="lg:col-span-2 bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 shadow-xl">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
              <div>
                <h3 className="text-xl font-bold text-surface-50 tracking-tight">Revenue Velocity</h3>
                <p className="text-xs text-surface-400 font-light mt-0.5">
                  Consolidated collected income across all active streams ({dateRange.toUpperCase()})
                </p>
              </div>
              <div className="flex items-center gap-2 text-xs font-mono bg-surface-800/80 px-3 py-1.5 rounded-xl border border-surface-700/60 text-primary-400">
                <Calendar className="w-3.5 h-3.5" />
                <span>Period Total: ${financialMetrics.periodRevenue.toFixed(2)}</span>
              </div>
            </div>

            <div className="h-64 flex items-end justify-between gap-2 pt-6">
              {chartData.buckets.map((b, i) => {
                const heightPercent = Math.max((b.revenue / chartData.maxBucket) * 100, 3);
                return (
                  <div key={i} className="flex-1 flex flex-col justify-end items-center group relative h-full">
                    {/* Hover Tooltip */}
                    <div className="absolute -top-10 bg-surface-800 text-surface-50 px-2.5 py-1 rounded-lg text-xs font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none whitespace-nowrap shadow-xl border border-surface-700 z-20">
                      ${b.revenue.toFixed(2)}
                    </div>
                    <div className="w-full max-w-[36px] bg-surface-800/60 rounded-t-xl group-hover:bg-surface-700/60 transition-colors relative flex items-end justify-center h-[calc(100%-2rem)]">
                      <motion.div
                        initial={{ height: 0 }}
                        animate={{ height: `${heightPercent}%` }}
                        transition={{ delay: 0.05 * i, type: 'spring', stiffness: 120 }}
                        className="w-full bg-gradient-to-t from-primary-600 to-primary-400 rounded-t-xl"
                      />
                    </div>
                    <span className="text-surface-400 text-[11px] mt-2 font-mono">{b.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Top Customers Leaderboard */}
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-surface-50 tracking-tight">Top Spenders (CRM)</h3>
                <span className="text-xs text-primary-400 font-mono font-medium">VIP Tier</span>
              </div>

              <div className="space-y-4">
                {topCustomers.length === 0 ? (
                  <p className="text-surface-400 text-center py-12 text-sm font-light">No client records yet.</p>
                ) : (
                  topCustomers.map((cust) => (
                    <div
                      key={cust.id}
                      className="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-surface-800/40 transition-colors"
                    >
                      <div className="w-10 h-10 rounded-full bg-surface-800 text-surface-200 flex items-center justify-center font-bold font-mono text-sm shrink-0 border border-surface-700">
                        {cust.email ? cust.email.charAt(0).toUpperCase() : '?'}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-surface-100 text-xs sm:text-sm font-semibold truncate">
                          {cust.name || cust.email || 'Customer'}
                        </p>
                        <p className="text-surface-400 text-[11px] truncate">
                          {cust.email || 'No email on file'}
                        </p>
                      </div>
                      <div className="font-mono font-bold text-primary-400 bg-primary-500/10 px-2.5 py-1 rounded-lg text-xs shrink-0 border border-primary-500/20">
                        ${(cust.totalSpent || 0).toFixed(2)}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="pt-4 border-t border-surface-800/80 mt-4 flex items-center justify-between text-xs text-surface-400 font-light">
              <span>Total Client Database:</span>
              <span className="font-mono font-semibold text-surface-200">{totalCustomersCount} Contacts</span>
            </div>
          </div>
        </div>

        {/* Unified Real-Time Transaction Ledger */}
        <div className="bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden shadow-xl">
          <div className="p-6 sm:p-8 border-b border-surface-800 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xl font-bold text-surface-50 tracking-tight">
                  Unified Transaction & Activity Ledger
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-surface-800 text-surface-300 text-xs font-mono">
                  {filteredTransactions.length} Records
                </span>
              </div>
              <p className="text-surface-400 text-xs font-light mt-0.5">
                Real-time stream across Invoices, POS, Online Retail, Appointments, and Multi-Channel Activity
              </p>
            </div>

            {/* Stream Filter Pills (Dynamically shown based on enabled modules and data presence) */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              {[
                { id: 'all', label: 'All Channels', show: true },
                { id: 'invoices', label: 'Invoices', show: isModuleEnabled('invoices') || financialMetrics.invoiceCollected > 0 },
                { id: 'pos_store', label: 'POS & Store', show: isModuleEnabled('pos') || isModuleEnabled('orders') },
                { id: 'bookings', label: bookingLabel, show: isModuleEnabled('booking') || financialMetrics.totalBookingsCount > 0 },
                { id: 'patron', label: 'Patron Backing', show: financialMetrics.patronCount > 0 },
                { id: 'tickets', label: 'Tickets', show: isModuleEnabled('events') || financialMetrics.ticketsCount > 0 },
              ]
                .filter((p) => p.show)
                .map((pill) => (
                  <button
                    key={pill.id}
                    type="button"
                    onClick={() => setStreamFilter(pill.id as StreamFilter)}
                    className={`px-3 py-1.5 rounded-xl font-medium transition-all cursor-pointer ${
                      streamFilter === pill.id
                        ? 'bg-primary-500 text-surface-950 font-bold'
                        : 'bg-surface-800/60 text-surface-400 hover:text-white border border-surface-700/50'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-surface-950/60 text-surface-400 text-xs font-mono uppercase tracking-wider">
                  <th className="p-4 pl-6 sm:pl-8 font-medium">Record ID</th>
                  <th className="p-4 font-medium">Channel</th>
                  <th className="p-4 font-medium">Customer / Client</th>
                  <th className="p-4 font-medium">Date & Time</th>
                  <th className="p-4 font-medium">Status</th>
                  <th className="p-4 pr-6 sm:pr-8 font-medium text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-800/40 text-xs">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="p-12 text-center text-surface-400 font-light">
                      No transactions recorded matching the selected filter.
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.slice(0, 50).map((tx) => (
                    <tr key={`${tx.source}-${tx.id}`} className="hover:bg-surface-800/30 transition-colors">
                      <td className="p-4 pl-6 sm:pl-8">
                        <span className="font-mono font-medium text-surface-200">#{tx.displayId}</span>
                      </td>
                      <td className="p-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded-lg border ${
                            tx.source === 'invoice'
                              ? 'bg-cyan-500/10 text-cyan-400 border-cyan-500/20'
                              : tx.source === 'pos'
                              ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
                              : tx.source === 'patron'
                              ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
                              : tx.source === 'booking'
                              ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
                              : tx.source === 'ticket'
                              ? 'bg-purple-500/10 text-purple-400 border-purple-500/20'
                              : 'bg-blue-500/10 text-blue-400 border-blue-500/20'
                          }`}
                        >
                          {tx.channelLabel}
                        </span>
                      </td>
                      <td className="p-4">
                        <div>
                          <p className="font-medium text-surface-100">{tx.customerName}</p>
                          {tx.customerEmail && (
                            <p className="text-[11px] text-surface-400 font-light">{tx.customerEmail}</p>
                          )}
                        </div>
                      </td>
                      <td className="p-4 text-surface-300 font-mono text-[11px]">
                        {tx.date.getTime() > 0
                          ? tx.date.toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: 'numeric',
                              minute: '2-digit',
                            })
                          : 'N/A'}
                      </td>
                      <td className="p-4">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-[11px] font-bold rounded-full ${
                            tx.status === 'paid' || tx.status === 'completed'
                              ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                              : tx.status === 'partial'
                              ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20'
                              : tx.status === 'cancelled'
                              ? 'bg-red-500/10 text-red-400 border border-red-500/20'
                              : 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                          }`}
                        >
                          <CheckCircle2 className="w-3 h-3" />
                          <span className="capitalize">{tx.status}</span>
                        </span>
                      </td>
                      <td className="p-4 pr-6 sm:pr-8 text-right font-mono font-bold text-surface-100 text-sm">
                        ${tx.amount.toFixed(2)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
