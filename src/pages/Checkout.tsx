import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, Link, useSearchParams } from 'react-router-dom';
import { doc, getDoc, getDocs, onSnapshot, updateDoc, setDoc, arrayUnion, serverTimestamp, collection, query, where, increment } from 'firebase/firestore';
import { db, auth } from '../utils/firebase';
import { onAuthStateChanged } from 'firebase/auth';
import { siteConfig } from '../siteConfig';
import { CreditCard, CheckCircle2, Loader2, ArrowLeft, AlertCircle, Star, Copy, Check, ExternalLink, QrCode, Sparkles, Clock, Play, Printer, Receipt } from 'lucide-react';
import QRCode from 'react-qr-code';
import { TermsModal } from '../components/TermsModal';
import { StripeCheckout } from '../components/StripeCheckout';
import { useAutofill } from '../hooks/useAutofill';

export function Checkout() {
  const { orderId: paramOrderId, invoiceId: paramInvoiceId } = useParams<{ orderId?: string; invoiceId?: string }>();
  const [searchParams] = useSearchParams();
  const searchOrder = searchParams.get('order') || searchParams.get('orderId');
  const searchInvoice = searchParams.get('invoice') || searchParams.get('invoiceId');
  const invoiceId = searchInvoice || paramInvoiceId;
  const orderId = searchOrder || paramOrderId;
  const [order, setOrder] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentSuccess, setPaymentSuccess] = useState(false);
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [isTermsModalOpen, setIsTermsModalOpen] = useState(false);
  const [error, setError] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [currentUser, setCurrentUser] = useState<any>(null);
  const { profile: autofillProfile, saveProfile: saveAutofillProfile } = useAutofill();
  const [reviewSettings, setReviewSettings] = useState<any>(null);
  const [dynamicReviewCode, setDynamicReviewCode] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [paymentChoice, setPaymentChoice] = useState<'full' | 'deposit' | 'custom' | 'installment'>('full');
  const [customAmount, setCustomAmount] = useState<string>('');

  // Check if any item in the order is Business Core OS
  const isBusinessCoreOS = order?.items?.some((item: any) => {
    const itemName = (item.name || item.description || '').toLowerCase();
    return itemName.includes('business core os');
  });
  const termsType = isBusinessCoreOS ? 'business_core_os' : 'generic';

  // Load Google Maps review settings
  useEffect(() => {
    const unsubReviews = onSnapshot(doc(db, 'settings', 'reviews'), (snap) => {
      if (snap.exists()) {
        setReviewSettings(snap.data());
      }
    });
    return () => unsubReviews();
  }, []);

  // Autofill email if logged in or from sitewide autofill profile
  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      if (user) {
        setCurrentUser(user);
        if (user.email && !email) {
          setEmail(user.email);
        }
      } else {
        setCurrentUser(null);
        if (!email && autofillProfile.email) {
          setEmail(autofillProfile.email);
        }
      }
    });
    return () => unsubAuth();
  }, [email, autofillProfile]);



  useEffect(() => {
    if (paymentSuccess && !dynamicReviewCode) {
      const targetId = orderId || invoiceId || order?.id || 'ORD';
      const dynCode = `REV-${targetId.slice(-5).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;
      setDynamicReviewCode(dynCode);
    }
  }, [paymentSuccess, dynamicReviewCode, orderId, invoiceId, order]);

  useEffect(() => {
    const lookupId = invoiceId || orderId;

    if (!lookupId) {
      setError('No order or invoice specified.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    let isSubscribed = true;
    let unsubActive: (() => void) | null = null;

    const populateDocument = (data: any, id: string) => {
      data.id = id;
      setOrder(data);
      if (data.clientEmail || data.customerEmail) {
        setEmail(prev => prev || data.clientEmail || data.customerEmail);
      }
      if (data.status === 'paid' || data.status === 'completed') {
        setPaymentSuccess(true);
      }
      setLoading(false);
    };

    const preferInvoice = Boolean(invoiceId && !orderId);

    const tryFindDoc = async () => {
      try {
        if (preferInvoice) {
          // 1. Direct doc lookup in 'invoices'
          const invRef = doc(db, 'invoices', lookupId);
          unsubActive = onSnapshot(invRef, async (invSnap) => {
            if (invSnap.exists()) {
              populateDocument(invSnap.data(), invSnap.id);
            } else {
              // 2. Query 'invoices' by invoiceNumber
              const qInv = query(collection(db, 'invoices'), where('invoiceNumber', '==', lookupId));
              const qInvSnap = await getDocs(qInv);
              if (!qInvSnap.empty) {
                populateDocument(qInvSnap.docs[0].data(), qInvSnap.docs[0].id);
                return;
              }

              // 3. Query 'invoices' by orderId
              const qInvOrder = query(collection(db, 'invoices'), where('orderId', '==', lookupId));
              const qInvOrderSnap = await getDocs(qInvOrder);
              if (!qInvOrderSnap.empty) {
                populateDocument(qInvOrderSnap.docs[0].data(), qInvOrderSnap.docs[0].id);
                return;
              }

              // 4. Fallback: check 'pos_orders'
              const posRef = doc(db, 'pos_orders', lookupId);
              const posSnap = await getDoc(posRef);
              if (posSnap.exists()) {
                populateDocument(posSnap.data(), posSnap.id);
                return;
              }

              if (isSubscribed) {
                setError('Invoice or order not found.');
                setLoading(false);
              }
            }
          }, (err) => {
            console.error('Invoice stream error:', err);
            if (isSubscribed) {
              setError('Error loading invoice.');
              setLoading(false);
            }
          });
        } else {
          // Order preferred (or orderId query param)
          const orderRef = doc(db, 'pos_orders', lookupId);
          unsubActive = onSnapshot(orderRef, async (docSnap) => {
            if (docSnap.exists()) {
              populateDocument(docSnap.data(), docSnap.id);
            } else {
              // 2. Check 'invoices' by doc ID
              const invSnap = await getDoc(doc(db, 'invoices', lookupId));
              if (invSnap.exists()) {
                populateDocument(invSnap.data(), invSnap.id);
                return;
              }

              // 3. Check 'invoices' by orderId
              const qInvOrder = query(collection(db, 'invoices'), where('orderId', '==', lookupId));
              const qInvOrderSnap = await getDocs(qInvOrder);
              if (!qInvOrderSnap.empty) {
                populateDocument(qInvOrderSnap.docs[0].data(), qInvOrderSnap.docs[0].id);
                return;
              }

              // 4. Check 'invoices' by invoiceNumber
              const qInvNum = query(collection(db, 'invoices'), where('invoiceNumber', '==', lookupId));
              const qInvNumSnap = await getDocs(qInvNum);
              if (!qInvNumSnap.empty) {
                populateDocument(qInvNumSnap.docs[0].data(), qInvNumSnap.docs[0].id);
                return;
              }

              if (isSubscribed) {
                setError('Order or invoice not found.');
                setLoading(false);
              }
            }
          }, (err) => {
            console.error('Order stream error:', err);
            if (isSubscribed) {
              setError('Error loading order.');
              setLoading(false);
            }
          });
        }
      } catch (err: any) {
        console.error('Order / invoice lookup error:', err);
        if (isSubscribed) {
          setError(err.message || 'Error loading transaction.');
          setLoading(false);
        }
      }
    };

    tryFindDoc();

    return () => {
      isSubscribed = false;
      if (unsubActive) unsubActive();
    };
  }, [orderId, invoiceId]);

  const isInvoice = Boolean(invoiceId || order?.type === 'invoice' || order?.invoiceNumber);
  const totalAmount = Number(order?.totalAmount ?? order?.total ?? ((order?.subtotal || 0) + (order?.tax || 0)));
  const paidAmount = (order?.status === 'paid' || order?.status === 'completed') ? (Number(order?.paidAmount) > 0 ? Number(order?.paidAmount) : totalAmount) : Number(order?.paidAmount || 0);
  const balanceDue = isInvoice ? Math.max(0, totalAmount - paidAmount) : totalAmount;
  const depositRequired = Number(order?.depositAmount || 0);
  const depositRemaining = Math.max(0, depositRequired - paidAmount);
  const hasDepositOption = isInvoice && depositRemaining > 0 && depositRemaining < balanceDue;

  const hasPaymentPlan = Boolean(isInvoice && order?.paymentPlan?.enabled && Array.isArray(order?.paymentPlan?.schedule) && order.paymentPlan.schedule.length > 0);

  const currentPendingInstallment = useMemo(() => {
    if (!hasPaymentPlan) return null;
    const schedule: any[] = order.paymentPlan.schedule || [];
    return schedule.find((s: any) => s.status !== 'paid') || schedule[schedule.length - 1];
  }, [hasPaymentPlan, order]);

  // Auto-switch to installment or deposit choice
  useEffect(() => {
    if (hasPaymentPlan && balanceDue > 0) {
      setPaymentChoice('installment');
    } else if (hasDepositOption && searchParams.get('choice') === 'deposit') {
      setPaymentChoice('deposit');
    }
  }, [hasPaymentPlan, hasDepositOption, searchParams, balanceDue]);

  // Calculate actual payable amount based on user selection
  let finalPayableAmount = balanceDue > 0 ? balanceDue : totalAmount;
  if (isInvoice) {
    if (hasPaymentPlan && paymentChoice === 'installment' && currentPendingInstallment) {
      finalPayableAmount = Math.min(balanceDue, Number(currentPendingInstallment.amount || 0));
    } else if (paymentChoice === 'deposit' && hasDepositOption) {
      finalPayableAmount = depositRemaining;
    } else if (paymentChoice === 'custom') {
      const parsedCustom = parseFloat(customAmount);
      if (!isNaN(parsedCustom) && parsedCustom > 0) {
        finalPayableAmount = Math.min(parsedCustom, balanceDue);
      }
    }
  }

  // Auto-initialize Stripe Tap to Pay / Card Element for in-store POS orders
  useEffect(() => {
    if (!order || loading || isInvoice || clientSecret || isProcessing) return;
    if (order.status !== 'pending') return;

    let isMounted = true;
    const autoInitStripe = async () => {
      try {
        setIsProcessing(true);
        const effectiveEmail = email.trim() || order.customerEmail || 'instore-guest@seventy1.net';
        const response = await fetch('/api/stripe-intent', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            orderId: order.id,
            paymentAmount: finalPayableAmount,
            paymentType: 'full',
            metadata: {
              type: order.type || 'pos_checkout',
              orderId: order.id,
              dropId: order.dropId || undefined,
              email: effectiveEmail,
              payableAmount: finalPayableAmount.toString()
            }
          }),
        });
        if (response.ok) {
          const data = await response.json();
          if (data.clientSecret && isMounted) {
            setClientSecret(data.clientSecret);
          }
        }
      } catch (err) {
        console.warn('Auto-init Stripe for POS order failed, will fall back to manual form:', err);
      } finally {
        if (isMounted) setIsProcessing(false);
      }
    };

    autoInitStripe();
    return () => {
      isMounted = false;
    };
  }, [order?.id, loading, isInvoice, clientSecret, finalPayableAmount]);

  const handleCheckoutInit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) {
      setError('Email is required to send your receipt and claim loyalty points.');
      return;
    }
    if (!agreedToTerms) {
      setError('You must agree to the Terms of Service before completing your purchase.');
      return;
    }
    if (isInvoice && paymentChoice === 'custom') {
      const parsed = parseFloat(customAmount);
      if (isNaN(parsed) || parsed < 1) {
        setError('Custom payment amount must be at least $1.00');
        return;
      }
    }
    
    setIsProcessing(true);
    setError('');
    saveAutofillProfile({ email: email.trim().toLowerCase() });

    try {
      const response = await fetch('/api/stripe-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          orderId: isInvoice ? undefined : order?.id,
          paymentAmount: finalPayableAmount,
          paymentType: paymentChoice,
          metadata: { 
            type: isInvoice ? 'invoice' : (order?.type || 'store_checkout'), 
            invoiceId: isInvoice ? order?.id : undefined,
            invoiceNumber: order?.invoiceNumber || undefined,
            orderId: isInvoice ? undefined : order?.id,
            dropId: order?.dropId || undefined,
            email: email.trim().toLowerCase(),
            paymentType: paymentChoice,
            payableAmount: finalPayableAmount.toString()
          }
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to initialize payment');
      }

      const data = await response.json();
      setClientSecret(data.clientSecret);
    } catch (err: any) {
      console.error("Payment initialization failed", err);
      setError(err.message || 'Payment initialization failed. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handlePaymentSuccess = async (paymentIntentId?: string) => {
    try {
      const activeId = order?.id || invoiceId || orderId;
      if (isInvoice && activeId) {
        const invoiceRef = doc(db, 'invoices', activeId);
        const newPaid = paidAmount + finalPayableAmount;
        let updatedSchedule = order?.paymentPlan?.schedule;
        if (hasPaymentPlan && Array.isArray(updatedSchedule)) {
          let credit = finalPayableAmount;
          updatedSchedule = updatedSchedule.map((step: any) => {
            if (step.status !== 'paid' && credit >= (step.amount - 0.05)) {
              credit -= step.amount;
              return {
                ...step,
                status: 'paid',
                paidAt: new Date().toISOString(),
                ...(paymentIntentId ? { stripePaymentId: paymentIntentId } : {})
              };
            }
            return step;
          });
        }

        const updatePayload: any = {
          status: newPaid >= totalAmount ? 'paid' : 'partial',
          paidAmount: newPaid,
          paidAt: new Date(),
          sentAt: new Date(),
          lastSentAt: new Date(),
          ...(paymentIntentId ? { stripePaymentId: paymentIntentId } : {})
        };
        if (updatedSchedule) {
          updatePayload['paymentPlan.schedule'] = updatedSchedule;
        }

        await updateDoc(invoiceRef, updatePayload);

        // Also update paired pos_orders if exists
        if (order?.orderId) {
          try {
            await updateDoc(doc(db, 'pos_orders', order.orderId), {
              status: 'paid',
              paidAt: new Date(),
              ...(paymentIntentId ? { stripePaymentId: paymentIntentId } : {})
            });
          } catch (e) {}
        }
      } else if (activeId) {
        const orderRef = doc(db, 'pos_orders', activeId);
        await updateDoc(orderRef, {
          status: 'paid',
          paidAt: new Date(),
          ...(paymentIntentId ? { stripePaymentId: paymentIntentId } : {})
        });

        // Also check if paired invoice exists in invoices collection
        try {
          const invRef = doc(db, 'invoices', activeId);
          const invSnap = await getDoc(invRef);
          if (invSnap.exists()) {
            await updateDoc(invRef, {
              status: 'paid',
              paidAmount: invSnap.data()?.totalAmount || invSnap.data()?.total || totalAmount,
              paidAt: new Date(),
              sentAt: invSnap.data()?.sentAt || new Date(),
              lastSentAt: new Date(),
              ...(paymentIntentId ? { stripePaymentId: paymentIntentId } : {})
            });
          } else {
            const invoiceNumber = order?.invoiceNumber || `INV-${activeId.slice(-6).toUpperCase()}`;
            await setDoc(invRef, {
              id: activeId,
              orderId: activeId,
              invoiceNumber,
              type: 'invoice',
              status: 'paid',
              paidAmount: totalAmount,
              totalAmount: totalAmount,
              subtotal: Number(order?.subtotal || totalAmount),
              tax: Number(order?.tax || 0),
              paidAt: new Date(),
              sentAt: new Date(),
              lastSentAt: new Date(),
              clientName: order?.customerName || order?.clientName || email.split('@')[0],
              clientEmail: (order?.customerEmail || order?.clientEmail || email || '').toLowerCase(),
              clientPhone: order?.customerPhone || order?.clientPhone || null,
              items: order?.items || [],
              source: 'ecommerce_store',
              createdAt: order?.timestamp || new Date(),
              ...(paymentIntentId ? { stripePaymentId: paymentIntentId } : {})
            }, { merge: true });
          }
        } catch (e) {}

        // Update customer account in CRM: totalSpent & loyaltyPoints
        try {
          const targetEmail = (order?.customerEmail || order?.clientEmail || email || '').toLowerCase().trim();
          if (targetEmail && targetEmail.includes('@')) {
            const custRef = doc(db, 'pos_customers', targetEmail);
            await setDoc(custRef, {
              email: targetEmail,
              totalSpent: increment(totalAmount),
              loyaltyPoints: increment(Math.floor(totalAmount)),
              lastPurchaseDate: serverTimestamp(),
              updatedAt: serverTimestamp()
            }, { merge: true });
          }
        } catch (crmErr) {
          console.warn("Notice: CRM sync in checkout:", crmErr);
        }

        // If this is a D2C digital media drop, unlock it on the customer account immediately
        if (order?.type === 'd2c_drop' || order?.dropId) {
          const dropId = order.dropId;
          const targetEmail = (order.customerEmail || email || '').toLowerCase().trim();
          if (dropId && targetEmail) {
            try {
              const custRef = doc(db, 'pos_customers', targetEmail);
              await setDoc(custRef, {
                unlockedDrops: arrayUnion(dropId),
                updatedAt: serverTimestamp()
              }, { merge: true });
            } catch (unlockErr) {
              console.error("Failed to unlock drop in customer profile:", unlockErr);
            }
          }
        }
      }
    } catch (e) {
      console.error("Failed to update order status on payment success:", e);
    }
    setPaymentSuccess(true);
  };

  // Handle return from Stripe redirect checkout (e.g. Cash App Pay, 3D Secure)
  const redirectHandledRef = useRef(false);
  useEffect(() => {
    const redirectStatus = searchParams.get('redirect_status');
    const paymentIntentParam = searchParams.get('payment_intent');
    if ((redirectStatus === 'succeeded' || (paymentIntentParam && redirectStatus !== 'failed')) && !redirectHandledRef.current) {
      if (order || orderId || invoiceId) {
        redirectHandledRef.current = true;
        handlePaymentSuccess(paymentIntentParam || undefined);
      }
    }
  }, [searchParams, order, orderId, invoiceId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-950 flex flex-col items-center justify-center p-4">
        <Loader2 className="w-8 h-8 text-primary-500 animate-spin mb-4" />
        <p className="text-surface-400">Loading your order...</p>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="min-h-screen bg-surface-950 flex flex-col items-center justify-center p-4 text-center">
        <AlertCircle className="w-12 h-12 text-red-500 mb-4" />
        <h1 className="text-2xl font-bold text-surface-100 mb-2">Oops!</h1>
        <p className="text-surface-400">{error || 'Order not found.'}</p>
      </div>
    );
  }

  if (paymentSuccess) {
    const rawGoogleUrl = reviewSettings?.googleReviewUrl || '';
    const discountPct = reviewSettings?.discountPercent || 10;
    const finalReviewLink = rawGoogleUrl || `https://www.google.com/search?q=${encodeURIComponent(siteConfig.name)}+reviews`;

    return (
      <div className="min-h-screen bg-surface-950 flex flex-col items-center justify-center p-4 text-center my-8">
        <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 max-w-lg w-full shadow-2xl relative overflow-hidden space-y-6">
          <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-emerald-400 via-amber-400 to-primary-500"></div>
          
          <div>
            <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto mb-3" />
            <h1 className="text-2xl sm:text-3xl font-black text-surface-100">Payment Successful!</h1>
            <p className="text-surface-400 text-xs sm:text-sm mt-1">
              Thank you for your payment to <strong>{siteConfig.name}</strong>. Your loyalty points have been credited!
            </p>
          </div>

          <div className="bg-surface-950 rounded-2xl p-4 border border-surface-800 flex items-center justify-between">
            <div className="text-left">
              <div className="text-surface-500 text-xs uppercase font-mono tracking-wider">Amount Paid</div>
              <div className="text-2xl font-black text-surface-100">
                ${Number(order?.paidAmount || order?.totalAmount || order?.total || finalPayableAmount || 0).toFixed(2)}
              </div>
            </div>
            {(order?.invoiceNumber || order?.id) && (
              <div className="text-right">
                <div className="text-surface-500 text-xs uppercase font-mono tracking-wider">{order?.invoiceNumber ? 'Invoice #' : 'Order #'}</div>
                <div className="text-sm font-mono text-primary-400 font-bold">{order?.invoiceNumber || `#${order?.id?.slice(0, 8).toUpperCase()}`}</div>
              </div>
            )}
          </div>

          {/* Itemized Line Items Breakdown */}
          {Array.isArray(order?.items) && order.items.length > 0 && (
            <div className="bg-surface-950/80 rounded-2xl p-4 border border-surface-800 text-left space-y-2">
              <div className="flex justify-between items-center pb-2 border-b border-surface-800/80">
                <span className="text-[11px] font-bold uppercase tracking-wider text-surface-400">Order Items</span>
                <span className="text-[11px] text-surface-500 font-mono">{order.items.length} item{order.items.length !== 1 ? 's' : ''}</span>
              </div>
              <div className="divide-y divide-surface-800/50 max-h-48 overflow-y-auto pr-1">
                {order.items.map((it: any, idx: number) => (
                  <div key={idx} className="py-2 flex justify-between items-start text-xs">
                    <div className="pr-2">
                      <p className="font-semibold text-surface-200">{it.name || it.description || 'Purchased Item'}</p>
                      {it.selectedVariantsSummary && (
                        <p className="text-[11px] text-primary-400 font-mono mt-0.5">{it.selectedVariantsSummary}</p>
                      )}
                      <p className="text-[10px] text-surface-500">Qty: {it.quantity || 1}</p>
                    </div>
                    <span className="font-mono font-bold text-surface-100 whitespace-nowrap">
                      ${Number((it.price ?? it.unitPrice ?? 0) * (it.quantity || 1)).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* D2C Drop Access Button */}
          {(order?.type === 'd2c_drop' || order?.dropId || searchParams.get('returnTo')) && (
            <div className="p-4 bg-emerald-500/10 border border-emerald-500/30 rounded-2xl text-center space-y-2">
              <div className="flex items-center justify-center gap-2 text-emerald-400 font-bold text-sm">
                <Sparkles className="w-4 h-4" />
                <span>Your Digital Access Is Active!</span>
              </div>
              <p className="text-xs text-surface-300">
                Lifetime access to this media drop has been unlocked on your account.
              </p>
              <div className="pt-1">
                <Link
                  to={searchParams.get('returnTo') || (order?.dropId ? `/media?drop=${order.dropId}` : '/media')}
                  className="inline-flex items-center justify-center gap-2 w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-surface-950 font-bold rounded-xl text-xs sm:text-sm shadow-lg shadow-emerald-500/20 transition-all cursor-pointer"
                >
                  <Play className="w-4 h-4 fill-surface-950" />
                  <span>Stream / Access Your Drop Now</span>
                </Link>
              </div>
            </div>
          )}

          {/* Google Maps Review & Dynamic Reward Card */}
          <div className="bg-gradient-to-b from-yellow-500/10 via-surface-950/80 to-surface-950 border border-yellow-500/30 rounded-2xl p-5 text-left space-y-4 shadow-inner">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-yellow-500/20 text-yellow-400">
                  <Star className="w-5 h-5 fill-yellow-400" />
                </div>
                <div>
                  <h3 className="font-extrabold text-sm text-surface-100 flex items-center gap-1.5">
                    <span>Review Us on Google Maps</span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 font-bold">
                      {discountPct}% OFF REWARD
                    </span>
                  </h3>
                  <p className="text-xs text-surface-400">
                    Leave a quick 5-star review on our Google Business Profile to claim your reward!
                  </p>
                </div>
              </div>
            </div>

            {/* Dynamic Code Box */}
            {dynamicReviewCode && (
              <div className="p-3 bg-surface-900 border border-yellow-500/20 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-[10px] text-surface-400 font-mono uppercase block">Your Dynamic Reward Code:</span>
                  <span className="text-base font-black font-mono text-yellow-400 tracking-wider">{dynamicReviewCode}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard.writeText(dynamicReviewCode);
                    setCopiedCode(true);
                    setTimeout(() => setCopiedCode(false), 2000);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-surface-800 hover:bg-surface-700 text-xs font-semibold text-surface-200 flex items-center gap-1 transition-colors cursor-pointer"
                >
                  {copiedCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedCode ? 'Copied' : 'Copy Code'}</span>
                </button>
              </div>
            )}

            {/* Direct Button and QR Code */}
            <div className="flex flex-col sm:flex-row items-center gap-3 pt-1">
              <a
                href={finalReviewLink}
                target="_blank"
                rel="noopener noreferrer"
                className="flex-1 w-full py-3 px-4 bg-yellow-500 hover:bg-yellow-400 text-surface-950 font-bold rounded-xl text-xs sm:text-sm flex items-center justify-center gap-2 shadow-lg shadow-yellow-500/20 transition-all text-center"
              >
                <Star className="w-4 h-4 fill-surface-950 text-surface-950" />
                <span>Open Google Maps Review</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>

              {rawGoogleUrl && (
                <div className="bg-white p-2 rounded-xl shrink-0 shadow-md hidden sm:block" title="Scan with camera to review on mobile">
                  <QRCode value={finalReviewLink} size={48} />
                </div>
              )}
            </div>
          </div>

          <p className="text-surface-500 text-xs">
            A confirmation receipt has also been dispatched to your email. You can safely close this window.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-950 flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md mb-8 text-center">
        <img src={siteConfig.logo} alt={siteConfig.name} className="h-12 mx-auto mb-4" />
        <h1 className="text-2xl font-bold text-surface-100">
          {invoiceId ? (order.type === 'estimate' ? 'Estimate Approval' : 'Invoice Payment') : 'Checkout'}
        </h1>
        {invoiceId && order?.invoiceNumber && (
          <p className="text-primary-400 font-mono text-sm mt-1">{order.invoiceNumber}</p>
        )}
      </div>

      <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 w-full max-w-md shadow-2xl mb-6">
        <h2 className="text-lg font-semibold text-surface-100 mb-4 pb-4 border-b border-surface-800">
          {invoiceId ? 'Invoice Summary' : 'Order Summary'}
        </h2>
        
        <div className="space-y-4 mb-6">
          {order.items?.map((item: any, idx: number) => {
            const itemName = item.name || item.description;
            const itemPrice = Number(item.price ?? item.unitPrice ?? 0);
            const itemQty = Number(item.quantity || 1);
            return (
              <div key={idx} className="flex justify-between items-start">
                <div className="flex-1 pr-3">
                  <div className="font-medium text-surface-200">{itemName}</div>
                  <div className="text-sm text-surface-500">Qty: {itemQty}</div>
                  {Array.isArray(item.selectedModules) && item.selectedModules.length > 0 && (
                    <div className="mt-2 space-y-1 pl-2.5 border-l-2 border-primary-500/40">
                      <div className="text-[11px] font-semibold tracking-wider uppercase text-primary-400">Included Modules:</div>
                      {item.selectedModules.map((mod: any, mIdx: number) => (
                        <div key={mIdx} className="text-xs text-surface-300 flex items-center justify-between">
                          <span className="truncate pr-2">• {mod.name}</span>
                          <span className="font-mono text-surface-400 text-[11px] shrink-0">
                            {Number(mod.price) > 0 ? `+$${Number(mod.price).toFixed(2)}` : 'Free'}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
                <div className="text-surface-300 font-medium whitespace-nowrap">${(itemPrice * itemQty).toFixed(2)}</div>
              </div>
            );
          })}
        </div>

        <div className="border-t border-surface-800 pt-4 space-y-2 mb-6">
          <div className="flex justify-between text-surface-400">
            <span>Subtotal</span>
            <span>${(Number(order.subtotal ?? (totalAmount - (order.tax || 0)))).toFixed(2)}</span>
          </div>
          {Number(order.tax || 0) > 0 && (
            <div className="flex justify-between text-surface-400">
              <span>Tax</span>
              <span>${Number(order.tax).toFixed(2)}</span>
            </div>
          )}
          <div className="flex justify-between items-end mt-4">
            <span className="text-surface-200 font-bold">{invoiceId ? 'Total Invoiced' : 'Total'}</span>
            <span className="text-2xl font-bold text-surface-100">${totalAmount.toFixed(2)}</span>
          </div>

          {/* Partial Payment Progress Bar for Invoices */}
          {isInvoice && totalAmount > 0 && (
            <div className="mt-4 pt-3 border-t border-surface-800/80">
              <div className="flex items-center justify-between text-xs text-surface-400 mb-1.5 font-medium">
                <span className="flex items-center gap-1.5">
                  <span className={`w-2 h-2 rounded-full ${paidAmount >= totalAmount ? 'bg-emerald-400' : paidAmount > 0 ? 'bg-amber-400' : 'bg-surface-600'}`}></span>
                  Payment Progress
                </span>
                <span className="font-mono text-surface-300">
                  {Math.min(100, Math.round((paidAmount / totalAmount) * 100))}% (${paidAmount.toFixed(2)} / ${totalAmount.toFixed(2)})
                </span>
              </div>
              <div className="w-full h-2.5 bg-surface-950 rounded-full overflow-hidden border border-surface-800 flex">
                <div 
                  className="h-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-500 rounded-full"
                  style={{ width: `${Math.min(100, (paidAmount / totalAmount) * 100)}%` }}
                />
              </div>
            </div>
          )}

          {invoiceId && paidAmount > 0 && (
            <div className="flex justify-between text-emerald-400 text-sm pt-2">
              <span>Already Paid</span>
              <span>-${paidAmount.toFixed(2)}</span>
            </div>
          )}

          {/* Structured Payment Plan Schedule (if active on invoice) */}
          {hasPaymentPlan && (
            <div className="mt-5 pt-4 border-t border-surface-800 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 uppercase tracking-wider">
                  <CreditCard className="w-3.5 h-3.5" />
                  Payment Plan Schedule ({order?.paymentPlan?.numberOfInstallments} payments)
                </span>
                <span className="text-[10px] text-surface-400 font-mono">
                  {order?.paymentPlan?.frequency}
                </span>
              </div>
              <div className="bg-surface-950 rounded-xl p-3 border border-surface-800 space-y-2">
                {(order?.paymentPlan?.schedule || []).map((step: any, idx: number) => {
                  const isPaid = step.status === 'paid';
                  const isCurrent = step.number === currentPendingInstallment?.number && !isPaid;
                  return (
                    <div key={idx} className={`flex items-center justify-between text-xs font-mono p-2 rounded-lg border ${
                      isPaid ? 'bg-emerald-500/5 border-emerald-500/20 text-surface-400' :
                      isCurrent ? 'bg-emerald-500/10 border-emerald-500/40 text-surface-100 ring-1 ring-emerald-500/30' :
                      'bg-surface-900/50 border-surface-800 text-surface-400'
                    }`}>
                      <div className="flex items-center gap-2">
                        <span className={`w-2 h-2 rounded-full ${isPaid ? 'bg-emerald-400' : isCurrent ? 'bg-amber-400 animate-pulse' : 'bg-surface-600'}`}></span>
                        <span className="font-semibold">{step.label}</span>
                        <span className="text-[10px] text-surface-500">({step.dueDate})</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-surface-200">${Number(step.amount || 0).toFixed(2)}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded uppercase font-bold ${
                          isPaid ? 'bg-emerald-500/20 text-emerald-300' :
                          isCurrent ? 'bg-amber-500/20 text-amber-300' :
                          'bg-surface-800 text-surface-400'
                        }`}>
                          {isPaid ? 'Paid' : isCurrent ? 'Due Now' : 'Upcoming'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Payment Type Selection (Full vs Deposit vs Custom) for Invoices */}
          {isInvoice && balanceDue > 0 && (
            <div className="mt-5 pt-4 border-t border-surface-800 space-y-2.5">
              <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">
                Select Payment Option
              </label>

              {/* Option: Scheduled Installment (Payment Plan) */}
              {hasPaymentPlan && currentPendingInstallment && (
                <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                  paymentChoice === 'installment' 
                    ? 'bg-emerald-500/10 border-emerald-500/40 text-surface-100 ring-1 ring-emerald-500/30' 
                    : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                }`}>
                  <input
                    type="radio"
                    name="paymentChoice"
                    value="installment"
                    checked={paymentChoice === 'installment'}
                    onChange={() => setPaymentChoice('installment')}
                    className="mt-1 text-emerald-500 focus:ring-emerald-500"
                  />
                  <div className="flex-1 text-left">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-surface-200">
                        {currentPendingInstallment.label} (Current Due)
                      </span>
                      <span className="font-mono font-bold text-emerald-400">
                        ${Math.min(balanceDue, Number(currentPendingInstallment.amount || 0)).toFixed(2)}
                      </span>
                    </div>
                    <p className="text-xs text-surface-400 mt-0.5">
                      Pay today's scheduled installment ({order?.paymentPlan?.frequency} schedule).
                    </p>
                  </div>
                </label>
              )}

              {/* Option: Deposit (if available) */}
              {hasDepositOption && !hasPaymentPlan && (
                <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                  paymentChoice === 'deposit' 
                    ? 'bg-amber-500/10 border-amber-500/40 text-surface-100 ring-1 ring-amber-500/30' 
                    : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                }`}>
                  <input
                    type="radio"
                    name="paymentChoice"
                    value="deposit"
                    checked={paymentChoice === 'deposit'}
                    onChange={() => setPaymentChoice('deposit')}
                    className="mt-1 text-amber-500 focus:ring-amber-500"
                  />
                  <div className="flex-1 text-left">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-sm text-surface-200">Mobilization Deposit</span>
                      <span className="font-mono font-bold text-amber-400">${depositRemaining.toFixed(2)}</span>
                    </div>
                    <p className="text-xs text-surface-400 mt-0.5">
                      Required retainer to mobilize project resources. Remainder billed on project milestone.
                    </p>
                  </div>
                </label>
              )}

              {/* Option: Pay Full Balance */}
              <label className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-all ${
                paymentChoice === 'full' 
                  ? 'bg-primary-500/10 border-primary-500/40 text-surface-100 ring-1 ring-primary-500/30' 
                  : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
              }`}>
                <input
                  type="radio"
                  name="paymentChoice"
                  value="full"
                  checked={paymentChoice === 'full'}
                  onChange={() => setPaymentChoice('full')}
                  className="mt-1 text-primary-500 focus:ring-primary-500"
                />
                <div className="flex-1 text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-sm text-surface-200">Full Remaining Balance</span>
                    <span className="font-mono font-bold text-primary-400">${balanceDue.toFixed(2)}</span>
                  </div>
                  <p className="text-xs text-surface-400 mt-0.5">
                    Pay complete outstanding balance in full today.
                  </p>
                </div>
              </label>

              {/* Option: Custom Amount */}
              <label className={`flex flex-col gap-2 p-3 rounded-xl border cursor-pointer transition-all ${
                paymentChoice === 'custom' 
                  ? 'bg-blue-500/10 border-blue-500/40 text-surface-100 ring-1 ring-blue-500/30' 
                  : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
              }`}>
                <div className="flex items-start gap-3">
                  <input
                    type="radio"
                    name="paymentChoice"
                    value="custom"
                    checked={paymentChoice === 'custom'}
                    onChange={() => setPaymentChoice('custom')}
                    className="mt-1 text-blue-500 focus:ring-blue-500"
                  />
                  <div className="flex-1 text-left">
                    <span className="font-bold text-sm text-surface-200">Custom Installment</span>
                    <p className="text-xs text-surface-400 mt-0.5">
                      Enter any partial installment amount (max ${balanceDue.toFixed(2)})
                    </p>
                  </div>
                </div>

                {paymentChoice === 'custom' && (
                  <div className="mt-2 pl-7">
                    <div className="relative">
                      <span className="absolute left-3 top-2.5 text-surface-400 font-bold">$</span>
                      <input
                        type="number"
                        min="1"
                        max={balanceDue}
                        step="0.01"
                        placeholder={`e.g. ${(balanceDue / 2).toFixed(2)}`}
                        value={customAmount}
                        onChange={(e) => setCustomAmount(e.target.value)}
                        className="w-full bg-surface-900 border border-surface-700 rounded-lg pl-7 pr-3 py-2 text-surface-100 text-sm focus:outline-none focus:border-blue-400"
                        onClick={(e) => e.stopPropagation()}
                      />
                    </div>
                  </div>
                )}
              </label>
            </div>
          )}

          <div className="flex justify-between items-end mt-4 pt-3 border-t border-surface-800">
            <span className="text-surface-200 font-bold">
              {isInvoice && paymentChoice === 'installment' ? 'Installment Due Now' : isInvoice && paymentChoice === 'deposit' ? 'Deposit Due Now' : isInvoice && paymentChoice === 'custom' ? 'Custom Amount Due' : 'Amount Due Now'}
            </span>
            <span className="text-3xl font-black text-primary-400">${finalPayableAmount.toFixed(2)}</span>
          </div>
        </div>

        {((invoiceId && !['draft', 'sent', 'partial', 'overdue'].includes(order.status)) || (!invoiceId && order.status !== 'pending')) ? (
          <div className="p-6 bg-surface-950/80 border border-emerald-500/30 rounded-2xl text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-surface-100">
                {order.status === 'paid' ? 'Paid in Full • Official Receipt' : `Document Status: ${String(order.status).toUpperCase()}`}
              </h3>
              <p className="text-xs text-surface-400 mt-1">
                {order.status === 'paid'
                  ? `Payment was completed and recorded on ${order.paidAt ? (order.paidAt?.toDate ? order.paidAt.toDate().toLocaleDateString() : new Date(order.paidAt).toLocaleDateString()) : 'this account'}.`
                  : `This ${invoiceId ? 'invoice' : 'order'} is currently ${order.status}.`}
              </p>
            </div>

            <div className="p-3.5 bg-surface-900 border border-surface-800 rounded-xl text-xs space-y-1.5 font-mono text-left">
              <div className="flex justify-between text-surface-400">
                <span>Total Amount:</span>
                <span className="text-surface-200 font-bold">${totalAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-emerald-400">
                <span>Amount Paid:</span>
                <span className="font-bold">${paidAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-surface-400 pt-1.5 border-t border-surface-800">
                <span>Balance Remaining:</span>
                <span className="text-emerald-400 font-bold">$0.00</span>
              </div>
              {order.stripePaymentId && (
                <div className="text-[10px] text-surface-500 truncate pt-1 border-t border-surface-800/60">
                  Transaction Ref: {order.stripePaymentId}
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 px-4 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border border-surface-700 cursor-pointer"
              >
                <Printer className="w-4 h-4 text-primary-400" />
                <span>Print Official Receipt</span>
              </button>
              <Link
                to="/portal"
                className="flex-1 py-2.5 px-4 bg-primary-500/15 hover:bg-primary-500/25 text-primary-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors border border-primary-500/30 cursor-pointer"
              >
                <Receipt className="w-4 h-4 text-primary-400" />
                <span>Client Portal</span>
              </Link>
            </div>
          </div>
        ) : clientSecret ? (
          <div className="mt-8 border-t border-surface-800 pt-8">
            <h3 className="text-xl font-semibold mb-4 text-surface-100">Complete Payment</h3>
            <StripeCheckout 
              clientSecret={clientSecret}
              amount={finalPayableAmount}
              onSuccess={handlePaymentSuccess}
              onCancel={() => setClientSecret('')}
            />
          </div>
        ) : (
          <form onSubmit={handleCheckoutInit} className="space-y-4 border-t border-surface-800 pt-6">
            {currentUser ? (
              <div className="bg-emerald-500/10 border border-emerald-500/20 rounded-xl p-4 mb-4 text-sm text-emerald-400 flex items-center justify-between">
                <div>
                  <span className="font-bold">Signed in as {currentUser.email}</span>
                  <br />
                  <span className="text-emerald-500/80">Loyalty points will be automatically applied to this account.</span>
                </div>
              </div>
            ) : (
              <div className="bg-primary-500/10 border border-primary-500/20 rounded-xl p-4 mb-4 text-sm text-surface-200">
                <span className="font-semibold text-primary-400">Want to track your loyalty points?</span> 
                <br />
                <Link 
                  to={`/portal/login?returnTo=${encodeURIComponent(invoiceId ? `/checkout?invoice=${invoiceId}` : `/pay/${orderId}`)}`} 
                  className="text-primary-400 font-bold hover:underline"
                >
                  Sign in or create an account
                </Link> before checking out to automatically sync your order.
              </div>
            )}

            <div>
              <label htmlFor="checkout-email" className="block text-sm font-medium text-surface-400 mb-1">Email for Receipt & Loyalty Points</label>
              <input 
                id="checkout-email"
                name="email"
                type="email" 
                autoComplete="email"
                required
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
              />
            </div>

            <div className="flex items-start gap-3 py-2">
              <input
                type="checkbox"
                id="terms"
                checked={agreedToTerms}
                onChange={(e) => {
                  if (e.target.checked) {
                    setIsTermsModalOpen(true);
                  } else {
                    setAgreedToTerms(false);
                  }
                }}
                className="mt-1 w-4 h-4 rounded border-surface-700 bg-surface-950 text-primary-500 focus:ring-primary-500 cursor-pointer"
              />
              <label htmlFor="terms" className="text-sm text-surface-400">
                I agree to the <button type="button" onClick={() => setIsTermsModalOpen(true)} className="text-primary-400 hover:underline">Terms of Service</button> and confirm my order details.
              </label>
            </div>
            
            <button 
              type="submit"
              disabled={isProcessing || !agreedToTerms}
              className="w-full bg-primary-500 hover:bg-primary-400 text-surface-900 font-bold py-4 rounded-xl transition-all shadow-lg shadow-primary-500/20 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2 mt-4 text-lg"
            >
              {isProcessing ? (
                <><Loader2 className="w-5 h-5 animate-spin" /> Preparing Checkout...</>
              ) : (
                <><CreditCard className="w-5 h-5" /> Proceed to Payment</>
              )}
            </button>
          </form>
        )}
      </div>
      <p className="text-surface-600 text-sm">Powered by {siteConfig.name}</p>

      <TermsModal 
        isOpen={isTermsModalOpen} 
        onClose={() => setIsTermsModalOpen(false)}
        onAccept={() => setAgreedToTerms(true)}
        termsType={termsType}
      />
    </div>
  );
}
