import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, addDoc, serverTimestamp, updateDoc, deleteDoc, setDoc } from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { 
  RefreshCw, Plus, Search, CheckCircle2, Users, DollarSign, Shield, X, 
  Edit2, UserPlus, Trash2, Ban, Crown, User, Mail, Phone, Sparkles, 
  ArrowRight, ShieldCheck, Check, Calendar, AlertCircle
} from 'lucide-react';
import { SubscriptionsStatsView } from '../../views/dashboard/subscriptions/SubscriptionsStatsView';

export interface MembershipPlan {
  id: string;
  name: string;
  price: number;
  interval: 'month' | 'year';
  description: string;
  features: string[];
  status: 'active' | 'archived';
  createdAt: any;
}

export interface SubscriptionRecord {
  id: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  planName: string;
  planId?: string;
  amount: number;
  interval: string;
  duration?: 'monthly' | 'yearly' | 'lifetime' | 'custom';
  status: 'active' | 'past_due' | 'cancelled';
  nextBillingDate: string;
  notes?: string;
  createdAt: any;
  stripeSubscriptionId?: string;
  isManual?: boolean;
}

export interface CrmCustomerItem {
  id: string;
  name?: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phone?: string;
  company?: string;
  totalSpent?: number;
  loyaltyPoints?: number;
  isMember?: boolean;
  membershipPlan?: string;
  membershipPlanId?: string;
  membershipStatus?: string;
  membershipExpiresAt?: any;
  authUid?: string;
  createdAt?: any;
}

export function SubscriptionsModule() {
  const [plans, setPlans] = useState<MembershipPlan[]>([]);
  const [subscriptions, setSubscriptions] = useState<SubscriptionRecord[]>([]);
  const [crmCustomers, setCrmCustomers] = useState<CrmCustomerItem[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState<'subscribers' | 'crm_accounts' | 'plans'>('subscribers');

  // Modal State - Plan
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [planName, setPlanName] = useState('');
  const [planPrice, setPlanPrice] = useState<number>(49);
  const [interval, setInterval] = useState<'month' | 'year'>('month');
  const [description, setDescription] = useState('');

  // Modal State - CRM Integrated Member Grant
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedCustomer, setSelectedCustomer] = useState<CrmCustomerItem | null>(null);
  const [isCreatingNewCustomer, setIsCreatingNewCustomer] = useState(false);
  const [manualName, setManualName] = useState('');
  const [manualEmail, setManualEmail] = useState('');
  const [manualPhone, setManualPhone] = useState('');
  const [manualPlanId, setManualPlanId] = useState('');
  const [membershipDuration, setMembershipDuration] = useState<'monthly' | 'yearly' | 'lifetime' | 'custom'>('lifetime');
  const [customDays, setCustomDays] = useState(30);
  const [grantNotes, setGrantNotes] = useState('VIP Membership granted by Admin');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    // 1. Listen to Membership Plans
    const qPlans = query(collection(db, 'membership_plans'));
    const unsubPlans = onSnapshot(qPlans, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as MembershipPlan));
      setPlans(docs);
      if (docs.length > 0 && !manualPlanId) {
        setManualPlanId(docs[0].id);
      }
    });

    // 2. Listen to Subscriptions
    const qSubs = query(collection(db, 'subscriptions'));
    const unsubSubs = onSnapshot(qSubs, (snapshot) => {
      const docs = snapshot.docs.map(d => ({ id: d.id, ...d.data() } as SubscriptionRecord));
      setSubscriptions(docs);
    });

    // 3. Listen to CRM Customers
    const qCust = query(collection(db, 'pos_customers'));
    const unsubCust = onSnapshot(qCust, (snapshot) => {
      const docs = snapshot.docs.map(d => {
        const data = d.data();
        const displayName = data.name || (data.firstName ? `${data.firstName} ${data.lastName || ''}`.trim() : d.id);
        return {
          id: d.id,
          name: displayName,
          firstName: data.firstName,
          lastName: data.lastName,
          email: data.email || d.id,
          phone: data.phone,
          company: data.company,
          totalSpent: data.totalSpent,
          loyaltyPoints: data.loyaltyPoints,
          isMember: data.isMember,
          membershipPlan: data.membershipPlan,
          membershipPlanId: data.membershipPlanId,
          membershipStatus: data.membershipStatus,
          membershipExpiresAt: data.membershipExpiresAt,
          authUid: data.authUid,
          createdAt: data.createdAt,
        } as CrmCustomerItem;
      });
      setCrmCustomers(docs);
    });

    return () => {
      unsubPlans();
      unsubSubs();
      unsubCust();
    };
  }, []);

  const handleCreatePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planName || planPrice <= 0) return;

    try {
      await addDoc(collection(db, 'membership_plans'), {
        name: planName,
        price: Number(planPrice),
        interval,
        description,
        features: ['Full Member Access', 'Exclusive Discounts', 'Unlimited Media Streams & Drops'],
        status: 'active',
        createdAt: serverTimestamp()
      });
      setIsPlanModalOpen(false);
      setPlanName('');
      setPlanPrice(49);
      setDescription('');
    } catch (err: any) {
      alert('Failed to create plan: ' + err.message);
    }
  };

  const handleDeletePlan = async (planId: string, name: string) => {
    if (!confirm(`Are you sure you want to delete the plan "${name}"? Existing subscribers will remain, but new users will no longer see this tier.`)) return;
    try {
      await deleteDoc(doc(db, 'membership_plans', planId));
    } catch (err: any) {
      alert('Failed to delete plan: ' + err.message);
    }
  };

  const openGrantModalForCustomer = (cust?: CrmCustomerItem) => {
    if (cust) {
      setSelectedCustomer(cust);
      setManualName(cust.name || '');
      setManualEmail(cust.email || '');
      setManualPhone(cust.phone || '');
      setIsCreatingNewCustomer(false);
    } else {
      setSelectedCustomer(null);
      setManualName('');
      setManualEmail('');
      setManualPhone('');
      setIsCreatingNewCustomer(false);
    }
    setCustomerSearch('');
    setIsManualModalOpen(true);
  };

  const handleGrantManualMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const finalEmail = (isCreatingNewCustomer ? manualEmail : selectedCustomer?.email || manualEmail).toLowerCase().trim();
    const finalName = (isCreatingNewCustomer ? manualName : selectedCustomer?.name || manualName).trim();
    const finalPhone = (isCreatingNewCustomer ? manualPhone : selectedCustomer?.phone || manualPhone).trim();

    if (!finalEmail || !finalName) {
      alert("Customer Name and Email are required.");
      return;
    }

    // VIP Membership is strictly available to clients with an active account
    if (!isCreatingNewCustomer && selectedCustomer && !selectedCustomer.authUid) {
      alert("VIP Membership is strictly available to clients with an active client portal account. Please invite this client to activate their account first, or toggle 'Create New Account' to register their credentials.");
      return;
    }

    const selectedPlan = plans.find(p => p.id === manualPlanId) || plans[0];
    if (!selectedPlan) {
      alert('Please create at least one membership plan first.');
      return;
    }

    setIsSubmitting(true);
    try {
      // Calculate renewal / expiration date
      const nextDate = new Date();
      let nextBillingStr = 'Lifetime (Never Expires)';
      if (membershipDuration === 'monthly') {
        nextDate.setMonth(nextDate.getMonth() + 1);
        nextBillingStr = nextDate.toISOString().split('T')[0];
      } else if (membershipDuration === 'yearly') {
        nextDate.setFullYear(nextDate.getFullYear() + 1);
        nextBillingStr = nextDate.toISOString().split('T')[0];
      } else if (membershipDuration === 'custom') {
        nextDate.setDate(nextDate.getDate() + customDays);
        nextBillingStr = nextDate.toISOString().split('T')[0];
      }

      // 1. Add record to subscriptions collection
      await addDoc(collection(db, 'subscriptions'), {
        customerName: finalName,
        customerEmail: finalEmail,
        customerPhone: finalPhone,
        planName: selectedPlan.name,
        planId: selectedPlan.id,
        amount: selectedPlan.price,
        interval: selectedPlan.interval,
        duration: membershipDuration,
        status: 'active',
        isManual: true,
        nextBillingDate: nextBillingStr,
        notes: grantNotes,
        createdAt: serverTimestamp(),
      });

      // 2. Grant VIP status to customer record in pos_customers (CRM)
      await setDoc(doc(db, 'pos_customers', finalEmail), {
        name: finalName,
        email: finalEmail,
        phone: finalPhone || null,
        isMember: true,
        membershipPlan: selectedPlan.name,
        membershipPlanId: selectedPlan.id,
        membershipStatus: 'active',
        membershipDuration,
        membershipExpiresAt: membershipDuration === 'lifetime' ? null : nextDate,
        membershipGrantedAt: serverTimestamp(),
        membershipNotes: grantNotes,
        updatedAt: serverTimestamp()
      }, { merge: true });

      setIsManualModalOpen(false);
      setSelectedCustomer(null);
      setManualName('');
      setManualEmail('');
      setManualPhone('');
      alert(`VIP Membership successfully granted to ${finalName} (${selectedPlan.name})!`);
    } catch (err: any) {
      console.error("Grant error:", err);
      alert('Failed to grant membership: ' + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelSubscription = async (sub: SubscriptionRecord) => {
    if (!confirm(`Revoke/Cancel active subscription for "${sub.customerName}" (${sub.customerEmail})?`)) return;

    try {
      await updateDoc(doc(db, 'subscriptions', sub.id), {
        status: 'cancelled',
        cancelledAt: serverTimestamp()
      });

      if (sub.customerEmail) {
        await setDoc(doc(db, 'pos_customers', sub.customerEmail.toLowerCase().trim()), {
          isMember: false,
          membershipStatus: 'cancelled',
          updatedAt: serverTimestamp()
        }, { merge: true });
      }
    } catch (err: any) {
      alert('Failed to cancel subscription: ' + err.message);
    }
  };

  const handleRevokeCustomerMembership = async (cust: CrmCustomerItem) => {
    if (!confirm(`Revoke VIP membership for customer account "${cust.name}" (${cust.email})?`)) return;

    try {
      await setDoc(doc(db, 'pos_customers', cust.email.toLowerCase().trim()), {
        isMember: false,
        membershipStatus: 'revoked',
        updatedAt: serverTimestamp()
      }, { merge: true });

      // Update active subscription doc if one exists
      const activeSub = subscriptions.find(s => s.customerEmail.toLowerCase() === cust.email.toLowerCase() && s.status === 'active');
      if (activeSub) {
        await updateDoc(doc(db, 'subscriptions', activeSub.id), {
          status: 'cancelled',
          cancelledAt: serverTimestamp()
        });
      }
    } catch (err: any) {
      alert('Failed to revoke membership: ' + err.message);
    }
  };

  const totalMonthlyRecurringRevenue = subscriptions
    .filter(s => s.status === 'active')
    .reduce((sum, s) => sum + (s.interval === 'year' ? s.amount / 12 : s.amount), 0);

  const filteredSubs = subscriptions.filter(s => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return s.customerName?.toLowerCase().includes(q) || s.customerEmail?.toLowerCase().includes(q) || s.planName?.toLowerCase().includes(q);
  });

  const filteredCrmCustomers = crmCustomers.filter(c => {
    if (!searchQuery) return true;
    const q = searchQuery.toLowerCase();
    return (
      c.name?.toLowerCase().includes(q) ||
      c.email?.toLowerCase().includes(q) ||
      c.phone?.toLowerCase().includes(q) ||
      c.membershipPlan?.toLowerCase().includes(q)
    );
  });

  const matchingCustomersForModal = customerSearch.trim()
    ? crmCustomers.filter(c => 
        c.name?.toLowerCase().includes(customerSearch.toLowerCase()) ||
        c.email?.toLowerCase().includes(customerSearch.toLowerCase()) ||
        c.phone?.includes(customerSearch)
      ).slice(0, 5)
    : [];

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 pb-28 md:pb-8 custom-scrollbar space-y-8">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-900 p-6 rounded-2xl border border-surface-800 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl border border-emerald-500/20">
            <RefreshCw className="w-8 h-8" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-surface-100 tracking-tight flex items-center gap-2">
              Subscriptions & Memberships
              <span className="text-xs bg-emerald-500/20 text-emerald-300 font-mono px-2.5 py-0.5 rounded-full border border-emerald-500/30">
                CRM Integrated
              </span>
            </h1>
            <p className="text-sm text-surface-400">Manage recurring membership tiers, grant VIP status directly to CRM accounts, and control digital media gates.</p>
          </div>
        </div>

        <div className="flex items-center gap-3 flex-wrap">
          <button
            onClick={() => openGrantModalForCustomer()}
            className="flex items-center gap-2 bg-surface-800 hover:bg-surface-700 text-surface-200 hover:text-white font-bold px-4 py-3 rounded-xl transition-all border border-surface-700 shrink-0 text-sm cursor-pointer shadow-md"
          >
            <UserPlus className="w-4 h-4 text-emerald-400" /> Grant VIP Member
          </button>
          <button
            onClick={() => setIsPlanModalOpen(true)}
            className="flex items-center gap-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-5 py-3 rounded-xl transition-all shadow-lg shadow-emerald-900/30 shrink-0 text-sm cursor-pointer"
          >
            <Plus className="w-4 h-4" /> Create Membership Tier
          </button>
        </div>
      </div>

      {/* Decoupled Sovereign Visual Component: SubscriptionsStatsView (protected from upstream overwrites) */}
      <SubscriptionsStatsView
        totalMonthlyRecurringRevenue={totalMonthlyRecurringRevenue}
        activeSubscribersCount={subscriptions.filter(s => s.status === 'active').length}
        crmVipMembersCount={crmCustomers.filter(c => c.isMember === true).length}
        membershipTiersCount={plans.length}
      />

      {/* Tabs */}
      <div className="flex border-b border-surface-800 space-x-6 overflow-x-auto">
        <button
          onClick={() => setActiveTab('subscribers')}
          className={`pb-3 font-bold text-sm border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'subscribers' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-surface-400 hover:text-surface-200'
          }`}
        >
          Billing & Subscription Records ({subscriptions.length})
        </button>
        <button
          onClick={() => setActiveTab('crm_accounts')}
          className={`pb-3 font-bold text-sm border-b-2 transition-colors whitespace-nowrap cursor-pointer flex items-center gap-1.5 ${
            activeTab === 'crm_accounts' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-surface-400 hover:text-surface-200'
          }`}
        >
          <Users className="w-4 h-4" />
          CRM Customer Accounts ({crmCustomers.length})
        </button>
        <button
          onClick={() => setActiveTab('plans')}
          className={`pb-3 font-bold text-sm border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
            activeTab === 'plans' ? 'border-emerald-500 text-emerald-400' : 'border-transparent text-surface-400 hover:text-surface-200'
          }`}
        >
          Membership Tiers ({plans.length})
        </button>
      </div>

      {/* Search Bar */}
      <div className="flex items-center gap-3 bg-surface-900 border border-surface-800 rounded-xl px-4 py-2.5 max-w-md shadow-inner">
        <Search className="w-5 h-5 text-surface-500" />
        <input
          type="text"
          placeholder="Search by customer name, email, phone, or tier..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="bg-transparent border-none text-sm text-surface-100 placeholder-surface-500 focus:outline-none w-full"
        />
        {searchQuery && (
          <button onClick={() => setSearchQuery('')} className="text-surface-500 hover:text-surface-300">
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Tab 1: Subscribers Content */}
      {activeTab === 'subscribers' && (
        <div className="bg-surface-900 rounded-2xl border border-surface-800 overflow-hidden shadow-xl">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-surface-300 min-w-[700px]">
              <thead className="bg-surface-950/60 text-surface-400 uppercase text-xs border-b border-surface-800">
                <tr>
                  <th className="py-4 px-6">Customer</th>
                  <th className="py-4 px-6">Membership Tier</th>
                  <th className="py-4 px-6">Rate & Duration</th>
                  <th className="py-4 px-6">Status</th>
                  <th className="py-4 px-6">Next Renewal / Expiry</th>
                  <th className="py-4 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-800">
                {filteredSubs.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-surface-500">
                      No subscription records found.
                    </td>
                  </tr>
                ) : (
                  filteredSubs.map((sub) => (
                    <tr key={sub.id} className="hover:bg-surface-800/40 transition-colors">
                      <td className="py-4 px-6">
                        <div className="font-bold text-surface-100">{sub.customerName}</div>
                        <div className="text-xs text-surface-400">{sub.customerEmail}</div>
                      </td>
                      <td className="py-4 px-6">
                        <span className="font-semibold text-emerald-400 flex items-center gap-1.5">
                          <Crown className="w-3.5 h-3.5" /> {sub.planName}
                        </span>
                      </td>
                      <td className="py-4 px-6">
                        <span className="font-extrabold text-surface-100">${(sub.amount || 0).toFixed(2)}</span>
                        <span className="text-xs text-surface-500">/{sub.interval}</span>
                        {sub.duration && (
                          <span className="block text-[10px] text-surface-400 uppercase font-mono">{sub.duration}</span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold uppercase ${
                          sub.status === 'active' 
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' 
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
                        }`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${sub.status === 'active' ? 'bg-emerald-400' : 'bg-rose-400'}`}></span>
                          {sub.status}
                        </span>
                      </td>
                      <td className="py-4 px-6 text-xs text-surface-300 font-mono">
                        {sub.nextBillingDate || 'Auto-renew'}
                      </td>
                      <td className="py-4 px-6 text-right">
                        {sub.status === 'active' && (
                          <button
                            onClick={() => handleCancelSubscription(sub)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold text-rose-400 hover:text-white bg-rose-500/10 hover:bg-rose-600 transition-colors border border-rose-500/20 cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" /> Revoke
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 2: CRM Customer Accounts & Live VIP Status */}
      {activeTab === 'crm_accounts' && (
        <div className="bg-surface-900 rounded-2xl border border-surface-800 overflow-hidden shadow-xl space-y-4">
          <div className="p-4 bg-surface-950/60 border-b border-surface-800 flex items-center justify-between text-xs text-surface-400">
            <span>Direct view of customer accounts in CRM database. Grant or revoke VIP membership with 1 click.</span>
            <span className="font-mono text-emerald-400 font-bold">{crmCustomers.filter(c => c.isMember).length} VIPs / {crmCustomers.length} Total Accounts</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-surface-300 min-w-[700px]">
              <thead className="bg-surface-950/60 text-surface-400 uppercase text-xs border-b border-surface-800">
                <tr>
                  <th className="py-4 px-6">Customer Account</th>
                  <th className="py-4 px-6">Contact</th>
                  <th className="py-4 px-6">Account Status</th>
                  <th className="py-4 px-6">VIP Membership Status</th>
                  <th className="py-4 px-6">Active Tier</th>
                  <th className="py-4 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-800">
                {filteredCrmCustomers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-surface-500">
                      No CRM customer accounts match your search query.
                    </td>
                  </tr>
                ) : (
                  filteredCrmCustomers.map((cust) => (
                    <tr key={cust.id} className="hover:bg-surface-800/40 transition-colors">
                      <td className="py-4 px-6">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-xl bg-surface-800 border border-surface-700 flex items-center justify-center font-bold text-surface-200 shrink-0">
                            {cust.name?.charAt(0).toUpperCase() || 'C'}
                          </div>
                          <div>
                            <div className="font-bold text-surface-100 flex items-center gap-2">
                              {cust.name}
                              {cust.isMember && (
                                <Crown className="w-3.5 h-3.5 text-amber-400" />
                              )}
                            </div>
                            <div className="text-xs text-surface-500 font-mono">id: {cust.id}</div>
                          </div>
                        </div>
                      </td>
                      <td className="py-4 px-6 text-xs space-y-0.5">
                        <div className="text-surface-200">{cust.email}</div>
                        {cust.phone && <div className="text-surface-500">{cust.phone}</div>}
                      </td>
                      <td className="py-4 px-6">
                        {cust.authUid ? (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                            <ShieldCheck className="w-3 h-3" /> Portal Account
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20" title="Client has not registered or logged in yet">
                            <AlertCircle className="w-3 h-3" /> Guest (No Account)
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-6">
                        {cust.isMember ? (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/30">
                            <Crown className="w-3 h-3" /> Active VIP
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-surface-800 text-surface-400">
                            Standard Non-Member
                          </span>
                        )}
                      </td>
                      <td className="py-4 px-6 text-xs">
                        {cust.isMember && cust.membershipPlan ? (
                          <span className="font-bold text-emerald-400">{cust.membershipPlan}</span>
                        ) : (
                          <span className="text-surface-500">—</span>
                        )}
                      </td>
                      <td className="py-4 px-6 text-right">
                        {cust.isMember ? (
                          <div className="flex items-center justify-end gap-2">
                            <button
                              onClick={() => openGrantModalForCustomer(cust)}
                              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-surface-300 hover:text-white bg-surface-800 hover:bg-surface-700 transition-colors cursor-pointer"
                            >
                              Edit Tier
                            </button>
                            <button
                              onClick={() => handleRevokeCustomerMembership(cust)}
                              className="px-3 py-1.5 rounded-lg text-xs font-bold text-rose-400 hover:text-white bg-rose-500/10 hover:bg-rose-600 transition-colors border border-rose-500/20 cursor-pointer"
                            >
                              Revoke
                            </button>
                          </div>
                        ) : cust.authUid ? (
                          <button
                            onClick={() => openGrantModalForCustomer(cust)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-bold text-surface-950 bg-emerald-500 hover:bg-emerald-400 transition-all shadow-md shadow-emerald-500/20 cursor-pointer"
                          >
                            <Crown className="w-3.5 h-3.5" /> Grant VIP
                          </button>
                        ) : (
                          <button
                            onClick={() => openGrantModalForCustomer(cust)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-amber-300 bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/30 transition-all cursor-pointer"
                            title="VIP is only available to registered accounts"
                          >
                            <AlertCircle className="w-3.5 h-3.5 text-amber-400" /> Account Required
                          </button>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Tab 3: Membership Tiers */}
      {activeTab === 'plans' && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <div key={plan.id} className="bg-surface-900 border border-surface-800 rounded-2xl p-6 flex flex-col justify-between space-y-4 shadow-xl">
              <div>
                <div className="flex items-center justify-between">
                  <h3 className="text-xl font-bold text-surface-100 flex items-center gap-2">
                    <Crown className="w-5 h-5 text-amber-400" />
                    {plan.name}
                  </h3>
                  <button
                    onClick={() => handleDeletePlan(plan.id, plan.name)}
                    className="p-1.5 text-surface-500 hover:text-rose-400 transition-colors"
                    title="Delete Plan"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="mt-3">
                  <span className="text-3xl font-extrabold text-white">${plan.price}</span>
                  <span className="text-surface-400 text-xs">/{plan.interval}</span>
                </div>
                <p className="text-xs text-surface-400 mt-2">{plan.description}</p>
                <div className="mt-4 pt-3 border-t border-surface-800 space-y-1.5 text-xs text-surface-300">
                  {(plan.features || []).map((f, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-surface-800 flex items-center justify-between text-xs text-surface-500">
                <span>Hooked into D2C Media Gates</span>
                <span className="text-emerald-400 font-mono">Active</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal: Create Membership Plan */}
      {isPlanModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl w-full max-w-md p-6 space-y-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-surface-800 pb-4">
              <h2 className="text-xl font-bold text-surface-100 flex items-center gap-2">
                <Crown className="w-5 h-5 text-emerald-400" /> Create Membership Tier
              </h2>
              <button onClick={() => setIsPlanModalOpen(false)} className="text-surface-400 hover:text-surface-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreatePlan} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">Plan Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. VIP Creator Pass"
                  value={planName}
                  onChange={e => setPlanName(e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">Price ($ USD) *</label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={planPrice}
                    onChange={e => setPlanPrice(Number(e.target.value))}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">Billing Interval *</label>
                  <select
                    value={interval}
                    onChange={e => setInterval(e.target.value as any)}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="month">Monthly</option>
                    <option value="year">Yearly</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">Tier Description</label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Includes unlimited masterclasses, VIP video room invites, and free asset downloads..."
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-emerald-500 resize-none"
                />
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-surface-800">
                <button
                  type="button"
                  onClick={() => setIsPlanModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-surface-700 text-surface-300 hover:bg-surface-800 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition-colors shadow-lg shadow-emerald-900/30"
                >
                  Save Tier
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Grant VIP Member (Integrated with CRM Account System) */}
      {isManualModalOpen && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl w-full max-w-lg p-6 space-y-5 max-h-[92vh] overflow-y-auto my-auto shadow-2xl">
            <div className="flex items-center justify-between border-b border-surface-800 pb-4">
              <div>
                <h2 className="text-xl font-bold text-surface-100 flex items-center gap-2">
                  <Crown className="w-5 h-5 text-amber-400" /> Grant VIP Membership
                </h2>
                <p className="text-xs text-surface-400 mt-0.5">Select a customer account from CRM or register a new one.</p>
              </div>
              <button onClick={() => setIsManualModalOpen(false)} className="text-surface-400 hover:text-surface-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleGrantManualMember} className="space-y-4">
              {/* Account Selection vs New Account Toggle */}
              <div className="flex items-center justify-between p-1 bg-surface-950 rounded-xl border border-surface-800 text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setIsCreatingNewCustomer(false)}
                  className={`flex-1 py-2 rounded-lg transition-all ${
                    !isCreatingNewCustomer ? 'bg-surface-800 text-white shadow-sm' : 'text-surface-400 hover:text-white'
                  }`}
                >
                  Select Existing CRM Account
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingNewCustomer(true);
                    setSelectedCustomer(null);
                  }}
                  className={`flex-1 py-2 rounded-lg transition-all ${
                    isCreatingNewCustomer ? 'bg-emerald-600 text-white shadow-sm' : 'text-surface-400 hover:text-white'
                  }`}
                >
                  Create New Account
                </button>
              </div>

              {!isCreatingNewCustomer ? (
                <div className="space-y-3">
                  <label className="block text-xs font-mono text-surface-400 uppercase">Search Customer Account</label>
                  <div className="relative">
                    <Search className="w-4 h-4 text-surface-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Type name, email, or phone to search CRM..."
                      value={customerSearch}
                      onChange={(e) => setCustomerSearch(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 bg-surface-950 border border-surface-800 rounded-xl text-sm text-surface-100 focus:border-emerald-500 outline-none"
                    />
                  </div>

                  {/* Autocomplete Dropdown List */}
                  {customerSearch.trim() && matchingCustomersForModal.length > 0 && !selectedCustomer && (
                    <div className="bg-surface-950 border border-surface-800 rounded-xl divide-y divide-surface-800 shadow-xl overflow-hidden">
                      {matchingCustomersForModal.map(c => (
                        <div
                          key={c.id}
                          onClick={() => {
                            setSelectedCustomer(c);
                            setCustomerSearch('');
                          }}
                          className="p-3 hover:bg-surface-800/60 cursor-pointer flex items-center justify-between gap-3 transition-colors"
                        >
                          <div>
                            <div className="text-sm font-bold text-surface-100">{c.name}</div>
                            <div className="text-xs text-surface-400">{c.email} {c.phone ? `• ${c.phone}` : ''}</div>
                          </div>
                          {c.isMember ? (
                            <span className="text-[10px] text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full font-bold">
                              Current Member
                            </span>
                          ) : (
                            <span className="text-xs text-emerald-400 font-bold flex items-center gap-1">
                              Select <ArrowRight className="w-3.5 h-3.5" />
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Selected Customer Preview Card */}
                  {selectedCustomer && (
                    selectedCustomer.authUid ? (
                      <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center font-bold">
                            {selectedCustomer.name?.charAt(0).toUpperCase()}
                          </div>
                          <div>
                            <div className="text-sm font-bold text-surface-100 flex items-center gap-2">
                              {selectedCustomer.name}
                              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                            </div>
                            <div className="text-xs text-emerald-300 font-semibold flex items-center gap-1">
                              <ShieldCheck className="w-3 h-3" /> Active Portal Account Verified
                            </div>
                            <div className="text-xs text-surface-400">{selectedCustomer.email}</div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setSelectedCustomer(null)}
                          className="text-xs text-surface-400 hover:text-white px-2 py-1 bg-surface-900 rounded-lg border border-surface-700 cursor-pointer"
                        >
                          Change
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2.5">
                        <div className="p-4 bg-amber-500/10 border border-amber-500/30 rounded-2xl flex items-center justify-between">
                          <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center font-bold">
                              {selectedCustomer.name?.charAt(0).toUpperCase()}
                            </div>
                            <div>
                              <div className="text-sm font-bold text-surface-100 flex items-center gap-2">
                                {selectedCustomer.name}
                                <AlertCircle className="w-4 h-4 text-amber-400" />
                              </div>
                              <div className="text-xs text-amber-300 font-semibold flex items-center gap-1">
                                <AlertCircle className="w-3 h-3" /> Guest Lead (No Account Active)
                              </div>
                              <div className="text-xs text-surface-400">{selectedCustomer.email}</div>
                            </div>
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedCustomer(null)}
                            className="text-xs text-surface-400 hover:text-white px-2 py-1 bg-surface-900 rounded-lg border border-surface-700 cursor-pointer"
                          >
                            Change
                          </button>
                        </div>

                        <div className="p-3.5 bg-amber-500/10 border border-amber-500/30 rounded-xl text-xs space-y-2 text-surface-300">
                          <p className="font-semibold text-amber-300 flex items-center gap-1.5">
                            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
                            Client Portal Account Required for VIP Membership
                          </p>
                          <p className="text-[11px] text-surface-400 leading-relaxed">
                            VIP benefits (portal streaming, gated downloads, member pricing) are strictly linked to client accounts.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setIsCreatingNewCustomer(true);
                              setManualName(selectedCustomer.name || '');
                              setManualEmail(selectedCustomer.email || '');
                              setManualPhone(selectedCustomer.phone || '');
                            }}
                            className="w-full py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg text-xs transition-colors cursor-pointer"
                          >
                            Register Account Credentials for {selectedCustomer.name}
                          </button>
                        </div>
                      </div>
                    )
                  )}
                </div>
              ) : (
                <div className="space-y-3 p-4 bg-surface-950/60 rounded-2xl border border-surface-800">
                  <div>
                    <label className="block text-xs font-mono text-surface-400 mb-1">Full Name *</label>
                    <input
                      type="text"
                      required
                      placeholder="e.g. Jane Smith"
                      value={manualName}
                      onChange={e => setManualName(e.target.value)}
                      className="w-full bg-surface-900 border border-surface-700 rounded-xl px-4 py-2 text-sm text-surface-100 focus:border-emerald-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-surface-400 mb-1">Email Address *</label>
                    <input
                      type="email"
                      required
                      placeholder="e.g. jane@company.com"
                      value={manualEmail}
                      onChange={e => setManualEmail(e.target.value)}
                      className="w-full bg-surface-900 border border-surface-700 rounded-xl px-4 py-2 text-sm text-surface-100 focus:border-emerald-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-surface-400 mb-1">Phone Number (Optional)</label>
                    <input
                      type="tel"
                      placeholder="e.g. 555-123-4567"
                      value={manualPhone}
                      onChange={e => setManualPhone(e.target.value)}
                      className="w-full bg-surface-900 border border-surface-700 rounded-xl px-4 py-2 text-sm text-surface-100 focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>
              )}

              {/* Plan Tier Selection */}
              <div>
                <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5">Select Membership Tier *</label>
                <select
                  value={manualPlanId}
                  onChange={e => setManualPlanId(e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-emerald-500"
                >
                  {plans.map(p => (
                    <option key={p.id} value={p.id}>
                      {p.name} (${p.price}/{p.interval})
                    </option>
                  ))}
                </select>
              </div>

              {/* Membership Duration (Lifetime vs Monthly/Yearly) */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5">Duration</label>
                  <select
                    value={membershipDuration}
                    onChange={e => setMembershipDuration(e.target.value as any)}
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 focus:outline-none focus:border-emerald-500"
                  >
                    <option value="lifetime">👑 Lifetime Access (Never Expires)</option>
                    <option value="monthly">Monthly Cycle (30 Days)</option>
                    <option value="yearly">Annual Cycle (1 Year)</option>
                    <option value="custom">Custom Day Duration</option>
                  </select>
                </div>

                {membershipDuration === 'custom' ? (
                  <div>
                    <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5">Number of Days</label>
                    <input
                      type="number"
                      min="1"
                      value={customDays}
                      onChange={e => setCustomDays(Number(e.target.value))}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5">Comp / Reason</label>
                    <input
                      type="text"
                      value={grantNotes}
                      onChange={e => setGrantNotes(e.target.value)}
                      placeholder="e.g. VIP perk, Partner comp"
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-100 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-4 border-t border-surface-800">
                <button
                  type="button"
                  onClick={() => setIsManualModalOpen(false)}
                  className="px-5 py-2.5 rounded-xl border border-surface-700 text-surface-300 hover:bg-surface-800 text-sm font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || (!isCreatingNewCustomer && !selectedCustomer && !customerSearch)}
                  className="px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-sm transition-colors shadow-lg shadow-emerald-900/30 disabled:opacity-50 cursor-pointer"
                >
                  {isSubmitting ? 'Granting...' : 'Grant VIP Status'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
