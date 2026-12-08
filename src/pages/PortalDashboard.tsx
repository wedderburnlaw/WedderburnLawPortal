import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { onAuthStateChanged, signOut, linkWithPopup, GoogleAuthProvider, linkWithCredential, PhoneAuthProvider, RecaptchaVerifier, updateProfile, linkWithPhoneNumber, EmailAuthProvider, ConfirmationResult } from 'firebase/auth';
import { auth, db } from '../utils/firebase';
import { doc, setDoc, onSnapshot, collection, query, where, getDocs, getDoc, addDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { LogOut, Star, ShoppingBag, Shield, ShieldCheck, CheckCircle, Mail, Smartphone, QrCode, Ticket, X, MapPin, Camera, Package, ExternalLink, Home, ArrowLeft, Crown, CreditCard, Sparkles, Play, Tv, Music, Download, BookOpen, Key, Link2, Building2, Calendar, User, Save, Check, FileSpreadsheet, Printer, Receipt, CalendarCheck, AlertCircle, DollarSign, Clock, FileText, CheckCircle2, Eye, Scale, ArrowUpRight, Lock } from 'lucide-react';
import { useCustomerOrders } from '../hooks/useOrders';
import { LanguageSwitcher } from '../components/LanguageSwitcher';
import { customerService } from '../services/customerService';
import { siteConfig } from '../siteConfig';
import { openBookingModal } from '../components/BookingModal';
import { formatDynamicTerms, cleanCustomerScopeNotes } from '../utils/termsHelper';
import { downloadW9Pdf } from '../services/w9Service';
import { AddressAutocompleteInput } from '../components/common/AddressAutocompleteInput';
import { getLicensedModules } from '../utils/licenseHelper';

export function formatConnectedDate(val: any): string {
  if (!val) return 'Recently';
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
  return 'Recently';
}

export function PortalDashboard() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [profile, setProfile] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'overview' | 'contracts' | 'invoices' | 'orders' | 'bookings' | 'membership' | 'media' | 'security'>('overview');
  const [loading, setLoading] = useState(true);

  // Contracts & E-Signatures State
  const [contracts, setContracts] = useState<any[]>([]);
  const [loadingContracts, setLoadingContracts] = useState(true);
  const [contractFilter, setContractFilter] = useState<'all' | 'pending' | 'signed'>('all');

  // Invoices & Quotes State
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(true);
  const [selectedInvoice, setSelectedInvoice] = useState<any | null>(null);
  const [invoiceFilter, setInvoiceFilter] = useState<'all' | 'unpaid' | 'paid' | 'estimates'>('all');

  // Bookings & Sessions State
  const [bookings, setBookings] = useState<any[]>([]);
  const [loadingBookings, setLoadingBookings] = useState(true);

  // Membership State
  const [activeSubscription, setActiveSubscription] = useState<any>(null);
  const [membershipPlans, setMembershipPlans] = useState<any[]>([]);
  const [subscribingPlanId, setSubscribingPlanId] = useState<string | null>(null);
  const [openingPortal, setOpeningPortal] = useState(false);
  const [portalD2CItems, setPortalD2CItems] = useState<any[]>([]);
  const [selectedPortalMedia, setSelectedPortalMedia] = useState<any>(null);
  
  const customerId = user?.email ? user.email.toLowerCase() : user?.uid;
  const { orders, loading: ordersLoading } = useCustomerOrders(customerId);

  // Admin & Sovereign Owner State
  const [isAdmin, setIsAdmin] = useState(false);
  const [adminRole, setAdminRole] = useState<string | null>(null);
  const [canClaimOwner, setCanClaimOwner] = useState(false);
  const [isClaimingOwner, setIsClaimingOwner] = useState(false);

  // Security Tab State
  const [isLinking, setIsLinking] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [editName, setEditName] = useState('');
  const [isUpdatingName, setIsUpdatingName] = useState(false);
  const [editUsername, setEditUsername] = useState('');
  const [isUpdatingUsername, setIsUpdatingUsername] = useState(false);

  // Customer Profile & Address Editor State
  const [profileForm, setProfileForm] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    company: '',
    title: '',
    address: '',
    city: '',
    state: '',
    zip: ''
  });
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [profileSuccessMsg, setProfileSuccessMsg] = useState('');

  // Linking State
  const [showPhoneLink, setShowPhoneLink] = useState(false);
  const [linkPhone, setLinkPhone] = useState('');
  const [linkOtp, setLinkOtp] = useState('');
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);

  const [showEmailLink, setShowEmailLink] = useState(false);
  const [linkEmail, setLinkEmail] = useState('');
  const [linkPassword, setLinkPassword] = useState('');

  // Newsletter State
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [subDocId, setSubDocId] = useState<string | null>(null);
  const [isUpdatingSub, setIsUpdatingSub] = useState(false);

  // QR Modal State
  // QR Modal State
  const [selectedQr, setSelectedQr] = useState<string | null>(null);

  // Photo Modal State
  const [selectedPhoto, setSelectedPhoto] = useState<string | null>(null);

  // Missing Info Prompts State
  const [showMissingInfo, setShowMissingInfo] = useState(false);
  const [missingInfoStep, setMissingInfoStep] = useState<'email' | 'smsOptIn' | 'phone'>('email');
  const [missingEmailInput, setMissingEmailInput] = useState('');
  const [missingPhoneInput, setMissingPhoneInput] = useState('');
  const [isSubmittingInfo, setIsSubmittingInfo] = useState(false);
  const [infoError, setInfoError] = useState('');

  // Tax / W-9 Dynamic Configuration State
  const [taxSettings, setTaxSettings] = useState<any>(null);
  const [isGeneratingW9, setIsGeneratingW9] = useState(false);

  useEffect(() => {
    const unsubTax = onSnapshot(doc(db, 'settings', 'tax'), (snap) => {
      if (snap.exists()) {
        setTaxSettings(snap.data());
      }
    });
    return () => unsubTax();
  }, []);

  // Dynamic Portal Configuration State (D2C toggle, etc.)
  const [portalSettings, setPortalSettings] = useState<any>(null);

  useEffect(() => {
    const unsubPortal = onSnapshot(doc(db, 'settings', 'portal'), (snap) => {
      if (snap.exists()) {
        setPortalSettings(snap.data());
      }
    });
    return () => unsubPortal();
  }, []);

  const licensedModules = getLicensedModules();
  const isD2CLicensed = !licensedModules || licensedModules.includes('d2c_content');
  const isLiveLicensed = !licensedModules || licensedModules.includes('video_rooms') || licensedModules.includes('d2c_content');

  const isD2CEnabled = isD2CLicensed && (portalSettings?.enableD2C !== undefined
    ? Boolean(portalSettings.enableD2C)
    : Boolean((siteConfig as any).features?.d2c_content));

  useEffect(() => {
    if (!isD2CEnabled && activeTab === 'media') {
      setActiveTab('overview');
    }
  }, [isD2CEnabled, activeTab]);

  // When D2C is enabled, listen to published d2c_content drops
  useEffect(() => {
    if (!isD2CEnabled) {
      setPortalD2CItems([]);
      return;
    }
    const qDrops = query(collection(db, 'd2c_content'), where('status', '==', 'published'));
    const unsubDrops = onSnapshot(qDrops, (snap) => {
      const items = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setPortalD2CItems(items);
    }, (err) => console.warn('Could not load D2C drops:', err));
    return () => unsubDrops();
  }, [isD2CEnabled]);

  // Active Live Broadcast State
  const [activeLiveStream, setActiveLiveStream] = useState<any>(null);

  useEffect(() => {
    const unsubLive = onSnapshot(doc(db, 'live_streams', 'main'), (snap) => {
      if (snap.exists()) {
        const d = snap.data();
        if (d.status === 'live') {
          setActiveLiveStream(d);
        } else {
          setActiveLiveStream(null);
        }
      } else {
        setActiveLiveStream(null);
      }
    }, (err) => console.warn('Could not load live stream status:', err));
    return () => unsubLive();
  }, []);

  const handleDownloadW9 = async () => {
    setIsGeneratingW9(true);
    try {
      const mergedTax = {
        legalName: taxSettings?.legalName || (siteConfig as any).tax?.legalName || siteConfig.legalName || siteConfig.name,
        businessName: taxSettings?.businessName || (siteConfig as any).tax?.businessName || siteConfig.legalName || siteConfig.name,
        taxClassification: taxSettings?.taxClassification || (siteConfig as any).tax?.taxClassification || 'llc',
        address: taxSettings?.address || (siteConfig as any).tax?.address || siteConfig.address?.street || siteConfig.address?.full || '',
        cityStateZip: taxSettings?.cityStateZip || (siteConfig as any).tax?.cityStateZip || `${siteConfig.address?.city || ''}, ${siteConfig.address?.state || ''} ${siteConfig.address?.zip || ''}`.trim(),
        ein: taxSettings?.ein || (siteConfig as any).tax?.ein || '',
        ssn: taxSettings?.ssn || (siteConfig as any).tax?.ssn || '',
        signeeName: taxSettings?.signeeName || (siteConfig as any).tax?.signeeName || (siteConfig as any).fullName || siteConfig.name,
        signeeTitle: taxSettings?.signeeTitle || (siteConfig as any).tax?.signeeTitle || 'Authorized Representative'
      };
      await downloadW9Pdf(mergedTax);
    } catch (e) {
      console.error("Failed to generate Form W-9:", e);
      alert("Could not generate Form W-9 PDF at this time.");
    } finally {
      setIsGeneratingW9(false);
    }
  };
  
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        navigate('/portal/login');
        return;
      }
      setUser(currentUser);
      
      // Check admin status & day-zero owner setup
      if (currentUser.email) {
        const emailLower = currentUser.email.toLowerCase();
        getDoc(doc(db, 'admins', emailLower)).then((adminSnap) => {
          if (adminSnap.exists()) {
            setIsAdmin(true);
            setAdminRole(adminSnap.data()?.role || 'admin');
            setCanClaimOwner(false);
          } else {
            setIsAdmin(false);
            setAdminRole(null);
            // Check if admins collection has 0 documents (initial setup)
            getDocs(collection(db, 'admins')).then((allAdminsSnap) => {
              if (allAdminsSnap.empty) {
                setCanClaimOwner(true);
              } else {
                setCanClaimOwner(false);
              }
            }).catch(() => setCanClaimOwner(false));
          }
        }).catch((err) => {
          console.warn('Error checking admin doc:', err);
          setIsAdmin(false);
        });
      }
      
      // Listen to profile
      const custId = currentUser.email ? currentUser.email.toLowerCase() : currentUser.uid;
      const unsubProfile = onSnapshot(doc(db, 'pos_customers', custId), (docSnap) => {
        if (docSnap.exists()) {
          const data = docSnap.data();
          setProfile(data);
          if (data.username) setEditUsername(data.username);
        }
        setLoading(false);
      });
      setEditName(currentUser.displayName || '');

      // Check newsletter subscription
      let unsubSub = () => {};
      if (currentUser.email) {
        const q = query(collection(db, 'subscribers'), where('email', '==', currentUser.email.toLowerCase()));
        unsubSub = onSnapshot(q, (snap) => {
          if (!snap.empty) {
            setIsSubscribed(true);
            setSubDocId(snap.docs[0].id);
          } else {
            setIsSubscribed(false);
            setSubDocId(null);
          }
        });
      }

      // Check for missing info once profile is loaded
      if (currentUser && currentUser.uid) {
        getDoc(doc(db, 'pos_customers', custId)).then(docSnap => {
          if (docSnap.exists()) {
            const data = docSnap.data();
            if (!data.email) {
              setMissingInfoStep('email');
              setShowMissingInfo(true);
            } else if (data.smsOptIn === undefined) {
              setMissingInfoStep('smsOptIn');
              setShowMissingInfo(true);
            }
          }
        });
      }

      // Check user membership subscription
      let unsubUserSub = () => {};
      if (currentUser.email) {
        const qSub = query(
          collection(db, 'subscriptions'),
          where('customerEmail', '==', currentUser.email.toLowerCase())
        );
        unsubUserSub = onSnapshot(qSub, (snap) => {
          if (!snap.empty) {
            const active = snap.docs.map(d => ({ id: d.id, ...d.data() })).find((s: any) => s.status === 'active') || snap.docs[0].data();
            setActiveSubscription(active);
          } else {
            setActiveSubscription(null);
          }
        });
      }

      // Check available membership tiers
      const qPlans = query(collection(db, 'membership_plans'));
      const unsubPlans = onSnapshot(qPlans, (snap) => {
        const plans = snap.docs.map(d => ({ id: d.id, ...d.data() })).filter((p: any) => p.status !== 'archived');
        setMembershipPlans(plans);
      });

      return () => {
        unsubProfile();
        unsubSub();
        unsubUserSub();
        unsubPlans();
      };
    });

    return () => unsubscribeAuth();
  }, [navigate]);

  // Reactive listener for customer invoices & estimates
  useEffect(() => {
    if (!user) {
      setInvoices([]);
      setLoadingInvoices(false);
      return;
    }

    const email = (user.email || profile?.email || '').toLowerCase().trim();
    if (!email) {
      setInvoices([]);
      setLoadingInvoices(false);
      return;
    }

    setLoadingInvoices(true);
    const qInv = query(
      collection(db, 'invoices'),
      where('clientEmail', '==', email)
    );
    const qOrders = query(
      collection(db, 'pos_orders'),
      where('customerEmail', '==', email)
    );

    let invoicesList: any[] = [];
    let ordersList: any[] = [];

    const mergeAndSet = () => {
      const mergedMap = new Map<string, any>();
      
      invoicesList.forEach(inv => {
        mergedMap.set(inv.orderId || inv.id, inv);
      });

      ordersList.forEach(ord => {
        if (!mergedMap.has(ord.id)) {
          mergedMap.set(ord.id, {
            id: ord.id,
            orderId: ord.id,
            invoiceNumber: ord.invoiceNumber || ord.displayId || `ORD-${(ord.id.replace(/^(d2c_ord_|ord_|pos_)/i, '') || ord.id).slice(0, 8).toUpperCase()}`,
            type: 'invoice',
            status: ord.status || 'paid',
            clientEmail: ord.customerEmail || email,
            clientName: ord.customerName || (ord.customerEmail ? ord.customerEmail.split('@')[0] : 'Client'),
            items: (ord.items || []).map((it: any) => ({
              description: it.name || it.description || 'Order item',
              quantity: it.quantity || 1,
              unitPrice: it.price || 0,
              total: (it.price || 0) * (it.quantity || 1)
            })),
            subtotal: ord.subtotal || ord.total || 0,
            tax: ord.tax || 0,
            totalAmount: ord.total || 0,
            paidAmount: (ord.status === 'paid' || ord.status === 'completed') ? (ord.total || 0) : 0,
            createdAt: ord.timestamp,
            source: ord.type === 'ecommerce' ? 'ecommerce_store' : (ord.type || 'pos_orders')
          });
        }
      });

      const fetched = Array.from(mergedMap.values());
      fetched.sort((a, b) => {
        const getT = (item: any) => {
          const c = item.createdAt;
          if (!c) return 0;
          if (c.toDate) return c.toDate().getTime();
          if (c instanceof Date) return c.getTime();
          if (c._seconds) return c._seconds * 1000;
          const parsed = new Date(c).getTime();
          return isNaN(parsed) ? 0 : parsed;
        };
        return getT(b) - getT(a);
      });

      setInvoices(fetched);
      setLoadingInvoices(false);
    };

    const unsubInv = onSnapshot(qInv, (snap) => {
      invoicesList = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      mergeAndSet();
    }, (err) => {
      console.warn("Notice: invoices listener in portal:", err);
      setLoadingInvoices(false);
    });

    const unsubOrders = onSnapshot(qOrders, (snap) => {
      ordersList = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      mergeAndSet();
    }, (err) => {
      console.warn("Notice: pos_orders listener in portal:", err);
    });

    return () => {
      unsubInv();
      unsubOrders();
    };
  }, [user, profile?.email]);

  // Reactive listener for customer contracts & legal agreements
  useEffect(() => {
    if (!user) {
      setContracts([]);
      setLoadingContracts(false);
      return;
    }

    const email = (user.email || profile?.email || '').toLowerCase().trim();
    if (!email) {
      setContracts([]);
      setLoadingContracts(false);
      return;
    }

    setLoadingContracts(true);
    const qContracts = query(
      collection(db, 'contracts'),
      where('clientEmail', '==', email)
    );

    const unsub = onSnapshot(qContracts, (snap) => {
      const fetched: any[] = [];
      snap.forEach(d => fetched.push({ id: d.id, ...d.data() }));
      fetched.sort((a, b) => {
        const getT = (item: any) => {
          const c = item.createdAt;
          if (!c) return 0;
          if (c.toDate) return c.toDate().getTime();
          if (c instanceof Date) return c.getTime();
          if (c._seconds) return c._seconds * 1000;
          const parsed = new Date(c).getTime();
          return isNaN(parsed) ? 0 : parsed;
        };
        return getT(b) - getT(a);
      });
      setContracts(fetched);
      setLoadingContracts(false);
    }, (err) => {
      console.error("Error fetching customer contracts:", err);
      setLoadingContracts(false);
    });

    return () => unsub();
  }, [user, profile?.email]);

  // Reactive listener for customer bookings & sessions
  useEffect(() => {
    if (!user) {
      setBookings([]);
      setLoadingBookings(false);
      return;
    }

    const email = (user.email || profile?.email || '').toLowerCase().trim();
    if (!email) {
      setBookings([]);
      setLoadingBookings(false);
      return;
    }

    setLoadingBookings(true);
    const qBook = query(
      collection(db, 'bookings'),
      where('email', '==', email)
    );

    const unsub = onSnapshot(qBook, (snap) => {
      const fetched: any[] = [];
      snap.forEach(d => fetched.push({ id: d.id, ...d.data() }));
      fetched.sort((a, b) => {
        const dateA = a.date || '';
        const dateB = b.date || '';
        return dateB.localeCompare(dateA);
      });
      setBookings(fetched);
      setLoadingBookings(false);
    }, (err) => {
      console.error("Error fetching customer bookings:", err);
      setLoadingBookings(false);
    });

    return () => unsub();
  }, [user, profile?.email]);

  const handleLogout = () => {
    signOut(auth);
  };

  const toggleSubscription = async () => {
    if (!user?.email || isUpdatingSub) return;
    setIsUpdatingSub(true);
    try {
      if (isSubscribed && subDocId) {
        // Unsubscribe
        await deleteDoc(doc(db, 'subscribers', subDocId));
        setIsSubscribed(false);
        setSubDocId(null);
      } else {
        // Subscribe
        const newDoc = await addDoc(collection(db, 'subscribers'), {
          email: user.email.toLowerCase(),
          createdAt: serverTimestamp(),
          source: 'portal_settings'
        });
        setIsSubscribed(true);
        setSubDocId(newDoc.id);
      }
    } catch (err) {
      console.error("Failed to toggle subscription", err);
      alert("Failed to update subscription status.");
    } finally {
      setIsUpdatingSub(false);
    }
  };

  const handleLinkGoogle = async () => {
    if (!user) return;
    setIsLinking(true);
    setLinkError('');
    try {
      const provider = new GoogleAuthProvider();
      await linkWithPopup(user, provider);
      if (auth.currentUser) await customerService.syncCustomerProfile(auth.currentUser);
      alert('Google Account Linked Successfully!');
      // Force reload user state
      setUser(auth.currentUser);
    } catch (err: any) {
      setLinkError(err.message || 'Failed to link Google account.');
    } finally {
      setIsLinking(false);
    }
  };

  const handleSendPhoneLinkCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !linkPhone || !window.recaptchaVerifier) return;
    setIsLinking(true);
    setLinkError('');
    try {
      const formattedPhone = linkPhone.startsWith('+') ? linkPhone : `+1${linkPhone.replace(/\D/g, '')}`;
      const confirmation = await linkWithPhoneNumber(user, formattedPhone, window.recaptchaVerifier);
      setConfirmationResult(confirmation);
    } catch (err: any) {
      console.error(err);
      setLinkError(err.message || 'Failed to send SMS code');
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
        window.recaptchaVerifier = null;
      }
    } finally {
      setIsLinking(false);
    }
  };

  const handleVerifyPhoneLinkCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !linkOtp || !confirmationResult) return;
    setIsLinking(true);
    setLinkError('');
    try {
      await confirmationResult.confirm(linkOtp);
      if (auth.currentUser) await customerService.syncCustomerProfile(auth.currentUser);
      alert('Phone Number Linked Successfully!');
      setShowPhoneLink(false);
      setConfirmationResult(null);
      setUser(auth.currentUser);
    } catch (err: any) {
      setLinkError(err.message || 'Invalid SMS code');
    } finally {
      setIsLinking(false);
    }
  };

  const handleLinkEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !linkEmail || !linkPassword) return;
    setIsLinking(true);
    setLinkError('');
    try {
      const credential = EmailAuthProvider.credential(linkEmail, linkPassword);
      await linkWithCredential(user, credential);
      if (auth.currentUser) await customerService.syncCustomerProfile(auth.currentUser);
      alert('Email Linked Successfully!');
      setShowEmailLink(false);
      setUser(auth.currentUser);
    } catch (err: any) {
      setLinkError(err.message || 'Failed to link Email');
    } finally {
      setIsLinking(false);
    }
  };

  const handleSmsOptIn = async (optIn: boolean) => {
    if (!user) return;
    setIsSubmittingInfo(true);
    setInfoError('');
    try {
      const custRef = doc(db, 'pos_customers', customerId);
      await setDoc(custRef, { smsOptIn: optIn }, { merge: true });
      if (optIn && !profile?.phone) {
        setMissingInfoStep('phone');
      } else {
        setShowMissingInfo(false);
        if (optIn && profile?.phone) {
          // Send welcome text
          fetch('/api/sms-welcome', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ customerId })
          }).catch(console.error);
        }
      }
    } catch (err: any) {
      setInfoError('Failed to save preference.');
    } finally {
      setIsSubmittingInfo(false);
    }
  };

  const handleSubmitMissingEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !missingEmailInput) return;
    setIsSubmittingInfo(true);
    setInfoError('');
    try {
      const custRef = doc(db, 'pos_customers', customerId);
      await setDoc(custRef, { email: missingEmailInput.toLowerCase() }, { merge: true });
      
      // If we still need to ask for SMS opt in
      if (profile?.smsOptIn === undefined) {
        setMissingInfoStep('smsOptIn');
      } else {
        setShowMissingInfo(false);
      }
    } catch (err: any) {
      setInfoError('Failed to save email.');
    } finally {
      setIsSubmittingInfo(false);
    }
  };

  const handleSubmitMissingPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !missingPhoneInput) return;
    setIsSubmittingInfo(true);
    setInfoError('');
    try {
      const custRef = doc(db, 'pos_customers', customerId);
      await setDoc(custRef, { phone: missingPhoneInput }, { merge: true });
      setShowMissingInfo(false);
      
      if (profile?.smsOptIn) {
        // Send welcome text now that we have their phone
        fetch('/api/sms-welcome', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ customerId })
        }).catch(console.error);
      }
    } catch (err: any) {
      setInfoError('Failed to save phone number.');
    } finally {
      setIsSubmittingInfo(false);
    }
  };

  const handleClaimOwner = async () => {
    if (!user) return;
    setIsClaimingOwner(true);
    try {
      const token = await user.getIdToken();
      const res = await fetch('/api/claim-owner', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ displayName: user.displayName || profile?.firstName || 'Owner' })
      });
      const data = await res.json();
      if (res.ok) {
        alert("🎉 Success! Your account is now initialized as Sovereign Owner. Redirecting to Admin Dashboard...");
        navigate('/dashboard');
      } else {
        alert("Failed to claim owner: " + (data.error || 'Unknown error'));
      }
    } catch (err: any) {
      alert("Error claiming owner: " + err.message);
    } finally {
      setIsClaimingOwner(false);
    }
  };

  const handleSendModalPhoneLinkCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !missingPhoneInput) return;
    setIsSubmittingInfo(true);
    setInfoError('');
    try {
      if (!window.recaptchaVerifier) {
        window.recaptchaVerifier = new RecaptchaVerifier(auth, 'modal-recaptcha-container', { size: 'invisible' });
      }
      const formattedPhone = missingPhoneInput.startsWith('+') ? missingPhoneInput : `+1${missingPhoneInput.replace(/\D/g, '')}`;
      const confirmation = await linkWithPhoneNumber(user, formattedPhone, window.recaptchaVerifier);
      setConfirmationResult(confirmation);
    } catch (err: any) {
      console.error(err);
      setInfoError(err.message || 'Failed to send SMS code');
      if (window.recaptchaVerifier) {
        window.recaptchaVerifier.clear();
        window.recaptchaVerifier = null;
      }
    } finally {
      setIsSubmittingInfo(false);
    }
  };

  const handleVerifyModalPhoneLinkCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !linkOtp || !confirmationResult) return;
    setIsSubmittingInfo(true);
    setInfoError('');
    try {
      await confirmationResult.confirm(linkOtp);
      const custRef = doc(db, 'pos_customers', customerId);
      await setDoc(custRef, { phone: missingPhoneInput }, { merge: true });
      if (auth.currentUser) await customerService.syncCustomerProfile(auth.currentUser);
      alert('Phone Number Linked Successfully!');
      setShowMissingInfo(false);
      setConfirmationResult(null);
      setUser(auth.currentUser);
    } catch (err: any) {
      setInfoError(err.message || 'Invalid SMS code');
    } finally {
      setIsSubmittingInfo(false);
    }
  };

  const handleSendTicketSms = async (orderId: string) => {
    let phoneToUse = profile?.phone;
    if (!phoneToUse) {
      const input = window.prompt("Enter your phone number to receive the ticket via SMS:");
      if (!input) return;
      phoneToUse = input;
    } else {
      const confirm = window.confirm(`Send ticket via SMS to ${phoneToUse}?`);
      if (!confirm) return;
    }

    try {
      const res = await fetch('/api/send-ticket-sms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId, phone: phoneToUse, customerId })
      });
      const data = await res.json();
      if (res.ok) {
        alert("Ticket sent to your phone!");
      } else {
        alert("Failed to send ticket: " + (data.error || 'Unknown error'));
      }
    } catch (err) {
      console.error(err);
      alert("An error occurred while sending the ticket.");
    }
  };

  const handleUpdateName = async () => {
    if (!user || !editName.trim()) return;
    setIsUpdatingName(true);
    try {
      await updateProfile(user, { displayName: editName });
      setUser({ ...user, displayName: editName });
      alert("Name updated successfully!");
    } catch (err) {
      console.error(err);
      alert("Failed to update name.");
    } finally {
      setIsUpdatingName(false);
    }
  };

  const handleUpdateUsername = async () => {
    if (!user || !editUsername.trim()) return;
    const cleanUsername = editUsername.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase();
    
    if (cleanUsername === profile?.username) return;

    setIsUpdatingUsername(true);
    try {
      const { customerService } = await import('../services/customerService');
      const isAvailable = await customerService.checkUsernameAvailability(cleanUsername);
      if (!isAvailable) {
        alert("That username is already taken. Please choose another one.");
        setIsUpdatingUsername(false);
        return;
      }
      
      const custId = user.email ? user.email.toLowerCase() : user.uid;
      await setDoc(doc(db, 'pos_customers', custId), { username: cleanUsername }, { merge: true });
      alert("Username updated successfully!");
    } catch (err) {
      console.error(err);
      alert("Failed to update username.");
    } finally {
      setIsUpdatingUsername(false);
    }
  };

  useEffect(() => {
    if (profile || user) {
      const splitNames = (user?.displayName || '').trim().split(' ');
      const defaultFirst = splitNames[0] || '';
      const defaultLast = splitNames.slice(1).join(' ') || '';

      setProfileForm({
        firstName: profile?.firstName ?? defaultFirst,
        lastName: profile?.lastName ?? defaultLast,
        phone: profile?.phone ?? user?.phoneNumber ?? '',
        company: profile?.company ?? '',
        title: profile?.title ?? '',
        address: profile?.address ?? '',
        city: profile?.city ?? '',
        state: profile?.state ?? '',
        zip: profile?.zip ?? ''
      });
    }
  }, [profile, user]);

  const handleSaveProfileDetails = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setIsSavingProfile(true);
    setProfileSuccessMsg('');
    try {
      const custId = user.email ? user.email.toLowerCase() : user.uid;
      const cleanFirst = profileForm.firstName.trim();
      const cleanLast = profileForm.lastName.trim();
      const combinedName = `${cleanFirst} ${cleanLast}`.trim() || user.displayName || '';

      const updateData: any = {
        firstName: cleanFirst,
        lastName: cleanLast,
        name: combinedName,
        phone: profileForm.phone.trim(),
        company: profileForm.company.trim(),
        title: profileForm.title.trim(),
        address: profileForm.address.trim(),
        city: profileForm.city.trim(),
        state: profileForm.state.trim(),
        zip: profileForm.zip.trim(),
        updatedAt: serverTimestamp()
      };

      await setDoc(doc(db, 'pos_customers', custId), updateData, { merge: true });

      if (combinedName && auth.currentUser) {
        await updateProfile(auth.currentUser, { displayName: combinedName });
        setUser({ ...auth.currentUser, displayName: combinedName });
        setEditName(combinedName);
      }

      setProfileSuccessMsg('Profile and address details saved successfully!');
      setTimeout(() => setProfileSuccessMsg(''), 4500);
    } catch (err: any) {
      console.error('Error saving profile details:', err);
      alert('Failed to save profile: ' + (err.message || 'Unknown error'));
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSubscribe = async (plan: any) => {
    if (!user || !user.email) {
      alert("Please ensure your account has a valid email address before subscribing.");
      return;
    }

    setSubscribingPlanId(plan.id);
    try {
      const response = await fetch('/api/subscription-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planId: plan.id,
          planName: plan.name,
          planPrice: plan.price,
          interval: plan.interval || 'month',
          customerEmail: user.email,
          customerId: customerId,
          returnUrl: window.location.origin
        })
      });

      const data = await response.json();
      if (!response.ok || !data.url) {
        throw new Error(data.error || 'Failed to start subscription checkout');
      }

      window.location.href = data.url;
    } catch (err: any) {
      console.error("Subscription checkout error:", err);
      alert("Failed to initiate subscription: " + err.message);
      setSubscribingPlanId(null);
    }
  };

  const handleOpenCustomerPortal = async () => {
    if (!user || !user.email) return;
    setOpeningPortal(true);
    try {
      const response = await fetch('/api/customer-portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerEmail: user.email,
          returnUrl: window.location.origin
        })
      });

      const data = await response.json();
      if (!response.ok || !data.url) {
        throw new Error(data.error || 'Failed to open customer portal');
      }

      window.location.href = data.url;
    } catch (err: any) {
      console.error("Portal error:", err);
      alert("Could not open billing portal: " + err.message);
      setOpeningPortal(false);
    }
  };

  const providers = user?.providerData.map((p: any) => p.providerId) || [];
  const hasGoogle = providers.includes('google.com');
  const hasPassword = providers.includes('password');
  const hasPhone = providers.includes('phone');

  // Helper to verify if document is officially classified as an invoice ready for billing
  const isClassifiedInvoice = (inv: any): boolean => {
    if (!inv) return false;
    // If client has already paid towards it or status is paid / partially_paid, treat as classified
    if (Number(inv.paidAmount || 0) > 0 || inv.status === 'paid' || inv.status === 'partially_paid') {
      return true;
    }
    // Preliminary customer inquiries and drafts are unclassified until admin approves them as an invoice
    if (inv.type === 'estimate' || inv.status === 'draft' || inv.status === 'estimate') {
      return false;
    }
    return inv.type === 'invoice';
  };

  // Customer Invoices & Billing Calculations
  const isInvoiceFullyPaid = (inv: any) => {
    if (inv.status === 'paid' || inv.paymentStatus === 'paid') return true;
    const total = Number(inv.totalAmount || inv.total || 0);
    const paid = (inv.status === 'paid' || inv.status === 'completed') ? (Number(inv.paidAmount) > 0 ? Number(inv.paidAmount) : total) : Number(inv.paidAmount || 0);
    return isClassifiedInvoice(inv) && total > 0 && (total - paid) <= 0.001;
  };

  const isInvoiceUnpaid = (inv: any) => {
    if (!isClassifiedInvoice(inv)) return false;
    if (inv.status === 'cancelled') return false;
    if (isInvoiceFullyPaid(inv)) return false;
    const total = Number(inv.totalAmount || inv.total || 0);
    const paid = Number(inv.paidAmount || 0);
    return total > 0 && (total - paid) > 0.001;
  };

  const unpaidInvoices = invoices.filter(inv => isInvoiceUnpaid(inv));
  const totalOutstanding = unpaidInvoices.reduce((sum, inv) => {
    const total = Number(inv.totalAmount || inv.total || 0);
    const paid = Number(inv.paidAmount || 0);
    return sum + Math.max(0, total - paid);
  }, 0);
  const paidInvoices = invoices.filter(inv => isInvoiceFullyPaid(inv));
  const estimateInvoices = invoices.filter(inv => !isClassifiedInvoice(inv));

  const filteredInvoices = invoices.filter(inv => {
    if (invoiceFilter === 'unpaid') return isInvoiceUnpaid(inv);
    if (invoiceFilter === 'paid') return isInvoiceFullyPaid(inv);
    if (invoiceFilter === 'estimates') return !isClassifiedInvoice(inv);
    return true;
  });

  // Customer Contracts & Legal Calculations
  const pendingContracts = contracts.filter(c => c.status === 'pending_signature');
  const signedContracts = contracts.filter(c => c.status === 'signed');
  const filteredContracts = contracts.filter(c => {
    if (contractFilter === 'pending') return c.status === 'pending_signature';
    if (contractFilter === 'signed') return c.status === 'signed';
    return true;
  });

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-950 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100 flex flex-col md:flex-row">
      {/* Sidebar */}
      <div className="w-full md:w-64 bg-surface-900 border-r border-surface-800 flex flex-col">
        <div className="p-6 border-b border-surface-800">
          <div className="flex items-center justify-between mb-3">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-surface-800 hover:bg-surface-700 text-xs font-medium text-surface-300 hover:text-white transition-colors"
              title="Return to main homepage"
            >
              <Home className="w-3.5 h-3.5 text-primary-400" />
              <span>Homepage</span>
            </Link>
            <LanguageSwitcher />
          </div>
          <h1 className="text-xl font-bold bg-gradient-to-br from-primary-400 to-primary-600 bg-clip-text text-transparent">
            Client Portal
          </h1>
          <p className="text-surface-400 text-sm mt-1">Welcome back, {profile?.firstName || 'Guest'}!</p>
          <p className="text-surface-500 text-xs mt-1">{user?.email || 'No email'}</p>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          {/* Admin Dashboard Quick Link (Visible only to Admin / Owner) */}
          {isAdmin && (
            <Link
              to="/dashboard"
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-gradient-to-r from-amber-500/20 via-amber-500/15 to-amber-600/10 text-amber-300 border border-amber-500/40 hover:from-amber-500/30 hover:to-amber-600/20 transition-all font-semibold shadow-lg shadow-amber-500/10 mb-2 group"
              title="Access Master Admin Dashboard"
            >
              <div className="flex items-center gap-3">
                <ShieldCheck className="w-5 h-5 text-amber-400 group-hover:scale-110 transition-transform" />
                <span className="text-sm font-bold">Admin Dashboard</span>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-500/30 text-amber-200 px-2 py-0.5 rounded-full border border-amber-400/30">
                {adminRole === 'owner' ? '👑 Owner' : 'Staff'}
              </span>
            </Link>
          )}

          {/* Day Zero: 1-Click Claim Owner Button in Sidebar */}
          {canClaimOwner && (
            <button
              onClick={handleClaimOwner}
              disabled={isClaimingOwner}
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl bg-gradient-to-r from-amber-500/25 to-amber-600/20 text-amber-300 border-2 border-amber-500/50 hover:bg-amber-500/30 transition-all font-bold shadow-lg shadow-amber-500/15 mb-2 cursor-pointer group"
              title="Claim this workspace as Sovereign Owner"
            >
              <div className="flex items-center gap-2.5">
                <Crown className="w-5 h-5 text-amber-400 animate-bounce" />
                <span className="text-xs uppercase tracking-wider">{isClaimingOwner ? 'Claiming...' : 'Claim Owner'}</span>
              </div>
              <span className="text-[10px] bg-amber-500/40 text-amber-100 px-2 py-0.5 rounded-full border border-amber-400/40 font-bold">
                1-Click
              </span>
            </button>
          )}

          <Link
            to="/"
            className="w-full flex items-center gap-3 px-4 py-3 rounded-xl text-surface-300 hover:text-white hover:bg-surface-800 transition-colors border border-surface-800/80 mb-2 group"
          >
            <Home className="w-5 h-5 text-primary-400 group-hover:scale-110 transition-transform" />
            <span className="font-semibold text-sm">Back to Homepage</span>
          </Link>
          <button
            onClick={() => setActiveTab('overview')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
              activeTab === 'overview' ? 'bg-primary-500/10 text-primary-400' : 'text-surface-400 hover:bg-surface-800'
            }`}
          >
            <Star className="w-5 h-5" /> Overview
          </button>
          <button
            onClick={() => setActiveTab('contracts')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'contracts' ? 'bg-primary-500/10 text-primary-400' : 'text-surface-400 hover:bg-surface-800'
            }`}
          >
            <div className="flex items-center gap-3">
              <Scale className="w-5 h-5 text-amber-400" />
              <span>Documents</span>
            </div>
            {pendingContracts.length > 0 ? (
              <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full text-[10px] font-bold animate-pulse">
                {pendingContracts.length} Sign
              </span>
            ) : contracts.length > 0 ? (
              <span className="px-1.5 py-0.5 bg-surface-800 text-surface-400 rounded text-[10px] font-mono">
                {contracts.length}
              </span>
            ) : null}
          </button>
          <button
            onClick={() => setActiveTab('invoices')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-colors ${
              activeTab === 'invoices' ? 'bg-primary-500/10 text-primary-400' : 'text-surface-400 hover:bg-surface-800'
            }`}
          >
            <div className="flex items-center gap-3">
              <FileSpreadsheet className="w-5 h-5 text-sky-400" />
              <span>Invoices & Quotes</span>
            </div>
            {unpaidInvoices.length > 0 ? (
              <span className="px-2 py-0.5 bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-full text-[10px] font-bold">
                {unpaidInvoices.length} Due
              </span>
            ) : invoices.length > 0 ? (
              <span className="px-1.5 py-0.5 bg-surface-800 text-surface-400 rounded text-[10px] font-mono">
                {invoices.length}
              </span>
            ) : null}
          </button>
          <button
            onClick={() => setActiveTab('orders')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
              activeTab === 'orders' ? 'bg-primary-500/10 text-primary-400' : 'text-surface-400 hover:bg-surface-800'
            }`}
          >
            <ShoppingBag className="w-5 h-5" /> Order History
          </button>
          <button
            onClick={() => setActiveTab('bookings')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-colors ${
              activeTab === 'bookings' ? 'bg-primary-500/10 text-primary-400' : 'text-surface-400 hover:bg-surface-800'
            }`}
          >
            <div className="flex items-center gap-3">
              <CalendarCheck className="w-5 h-5 text-emerald-400" />
              <span>Appointments</span>
            </div>
            {bookings.length > 0 && (
              <span className="px-1.5 py-0.5 bg-surface-800 text-surface-300 rounded text-[10px] font-mono">
                {bookings.length}
              </span>
            )}
          </button>
          <button
            onClick={() => setActiveTab('membership')}
            className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-colors cursor-pointer ${
              activeTab === 'membership' ? 'bg-primary-500/10 text-primary-400' : 'text-surface-400 hover:bg-surface-800'
            }`}
          >
            <div className="flex items-center gap-3">
              <Crown className="w-5 h-5 text-amber-400" />
              <span>VIP Membership</span>
            </div>
            {profile?.isMember && (
              <span className="px-1.5 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 rounded text-[10px] font-bold">
                ACTIVE
              </span>
            )}
          </button>
          {isD2CEnabled && (
            <button
              onClick={() => setActiveTab('media')}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl transition-colors cursor-pointer ${
                activeTab === 'media' ? 'bg-primary-500/10 text-primary-400' : 'text-surface-400 hover:bg-surface-800'
              }`}
            >
              <div className="flex items-center gap-3">
                <Play className="w-5 h-5 text-rose-400" />
                <span>Digital Media & Drops</span>
              </div>
              <span className="px-1.5 py-0.5 bg-rose-500/20 text-rose-300 border border-rose-500/30 rounded text-[10px] font-bold">
                D2C
              </span>
            </button>
          )}
          {isLiveLicensed && (
            <Link
              to="/live"
              className="w-full flex items-center justify-between px-4 py-3 rounded-xl transition-colors cursor-pointer text-surface-400 hover:bg-surface-800 hover:text-white"
            >
              <div className="flex items-center gap-3">
                <Tv className="w-5 h-5 text-red-400" />
                <span>Live Cinema</span>
              </div>
              {activeLiveStream ? (
                <span className="flex items-center gap-1 px-1.5 py-0.5 bg-red-500 text-white rounded text-[10px] font-black uppercase tracking-wider animate-pulse">
                  <span className="w-1 h-1 rounded-full bg-white animate-ping" />
                  LIVE
                </span>
              ) : (
                <span className="px-1.5 py-0.5 bg-surface-800 text-surface-400 border border-surface-700 rounded text-[10px] font-semibold">
                  /live
                </span>
              )}
            </Link>
          )}
          <button
            onClick={() => setActiveTab('security')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-colors ${
              activeTab === 'security' ? 'bg-primary-500/10 text-primary-400' : 'text-surface-400 hover:bg-surface-800'
            }`}
          >
            <Shield className="w-5 h-5" /> Account & Security
          </button>
        </nav>

        <div className="p-4 border-t border-surface-800 space-y-3">
          <div className="flex items-center justify-center gap-2 text-[11px] text-surface-400">
            <Link to="/terms" className="hover:text-primary-400 transition-colors">Terms of Service</Link>
            <span>•</span>
            <Link to="/terms#privacy" className="hover:text-primary-400 transition-colors">Privacy Policy</Link>
          </div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 text-red-400 hover:bg-red-500/10 rounded-xl transition-colors text-sm font-medium"
          >
            <LogOut className="w-4 h-4" /> Sign Out
          </button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 p-6 lg:p-10 overflow-y-auto">
        <div className="max-w-4xl mx-auto space-y-8">
          {/* Top Bar with Homepage and Admin Dashboard Buttons */}
          <div className="flex items-center justify-between pb-4 border-b border-surface-800/80">
            <div className="flex items-center gap-2">
              <Link
                to="/"
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-surface-900 hover:bg-surface-800 border border-surface-800 hover:border-primary-500/40 text-xs font-semibold text-surface-200 hover:text-white transition-all shadow-sm group"
              >
                <Home className="w-4 h-4 text-primary-400 group-hover:scale-110 transition-transform" />
                <span>Back to Homepage</span>
              </Link>
              {isAdmin && (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500/20 to-amber-600/10 hover:from-amber-500/30 hover:to-amber-600/20 border border-amber-500/40 text-xs font-bold text-amber-300 hover:text-amber-200 transition-all shadow-sm group"
                  title="Go to Master Admin Dashboard"
                >
                  <ShieldCheck className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
                  <span>Admin Dashboard</span>
                </Link>
              )}
            </div>

            <span className="text-xs text-surface-500 font-mono">
              Signed in as <strong className="text-surface-300">{profile?.firstName || user?.email || 'Client'}</strong>
            </span>
          </div>

          {/* DAY ZERO: 1-Click Owner Claim Banner */}
          {canClaimOwner && (
            <div className="p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 via-primary-500/10 to-amber-600/20 border-2 border-amber-500/50 shadow-xl shadow-amber-500/10 flex flex-col sm:flex-row items-center justify-between gap-4 animate-in fade-in duration-300">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-amber-500/20 text-amber-300 border border-amber-500/30 shrink-0">
                  <Crown className="w-6 h-6 text-amber-400 animate-bounce" />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    Initial Setup: No Owner Found
                    <span className="text-[10px] font-bold uppercase tracking-wider bg-amber-500/30 text-amber-300 px-2 py-0.5 rounded-full border border-amber-400/40">
                      1-Click Setup
                    </span>
                  </h4>
                  <p className="text-xs text-surface-300 mt-0.5">
                    Claim this installation with your current account ({user?.email}) to unlock the full Admin Dashboard without typing fields manually in Firebase.
                  </p>
                </div>
              </div>
              <button
                onClick={handleClaimOwner}
                disabled={isClaimingOwner}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-surface-950 font-bold text-xs uppercase tracking-wider shadow-lg shadow-amber-500/25 transition-all flex items-center gap-2 whitespace-nowrap disabled:opacity-50 cursor-pointer"
              >
                <Crown className="w-4 h-4" />
                <span>{isClaimingOwner ? 'Claiming...' : 'Claim Owner Account'}</span>
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-6 animate-fade-in">
              <h2 className="text-2xl font-bold">Overview</h2>
              
              {/* Active Live Stream Broadcast Alert Banner */}
              {isLiveLicensed && activeLiveStream && (
                <div className="bg-gradient-to-r from-red-950/80 via-surface-900 to-red-950/60 border border-red-500/50 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl shadow-red-500/10 animate-in fade-in duration-300">
                  <div className="flex items-center gap-3.5">
                    <div className="w-12 h-12 rounded-xl bg-red-500/20 border border-red-500/40 text-red-400 flex items-center justify-center shrink-0">
                      <Tv className="w-6 h-6 animate-pulse" />
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-red-500 text-white text-[10px] font-black uppercase tracking-wider animate-pulse flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-white animate-ping" />
                          LIVE BROADCAST NOW
                        </span>
                        <h3 className="font-bold text-white text-base">
                          {activeLiveStream.title || 'Live Studio Broadcast'}
                        </h3>
                      </div>
                      <p className="text-surface-300 text-xs mt-1">
                        {activeLiveStream.description || 'Watch the live broadcast, participate in live chat, and support the stream with Super Chat tips!'}
                      </p>
                    </div>
                  </div>
                  <Link
                    to="/live"
                    className="px-5 py-2.5 bg-gradient-to-r from-red-500 to-rose-600 hover:from-red-400 hover:to-rose-500 text-white font-black rounded-xl text-xs uppercase tracking-wider transition-all shrink-0 flex items-center justify-center gap-2 shadow-lg shadow-red-500/25 cursor-pointer"
                  >
                    <span>Tune In Live</span>
                    <ArrowUpRight className="w-4 h-4" />
                  </Link>
                </div>
              )}

              {/* Pending Contracts Alert Banner */}
              {pendingContracts.length > 0 && (
                <div className="bg-gradient-to-r from-amber-500/15 via-zinc-900 to-amber-500/10 border-l-4 border-amber-500 rounded-r-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg animate-in fade-in duration-200">
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                      <Scale className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-amber-300 text-base">
                        Action Required: {pendingContracts.length} Document{pendingContracts.length > 1 ? 's' : ''} Awaiting Your Legal Signature
                      </h3>
                      <p className="text-surface-300 text-xs mt-0.5">
                        Please review and sign your agreements to authorize services and lock in your project deployment.
                      </p>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveTab('contracts')}
                    className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-bold rounded-xl text-xs transition-colors shrink-0 flex items-center justify-center gap-1.5 shadow-md cursor-pointer border-none"
                  >
                    <span>Review & Sign</span>
                    <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
                  </button>
                </div>
              )}

              {/* Outstanding Invoices Alert Banner */}
              {unpaidInvoices.length > 0 && (
                <div className="bg-amber-500/10 border-l-4 border-amber-500 rounded-r-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg animate-in fade-in duration-200">
                  <div className="flex items-center gap-3.5">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
                      <FileSpreadsheet className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-bold text-amber-300 text-base">
                        You have {unpaidInvoices.length} outstanding invoice{unpaidInvoices.length > 1 ? 's' : ''} (${totalOutstanding.toFixed(2)})
                      </h3>
                      <p className="text-surface-300 text-xs mt-0.5">Pay your invoice securely online via credit card or digital wallet.</p>
                    </div>
                  </div>
                  <button
                    onClick={() => setActiveTab('invoices')}
                    className="px-4 py-2 bg-amber-500 hover:bg-amber-400 text-surface-950 font-bold rounded-xl text-xs transition-colors shrink-0 flex items-center justify-center gap-1.5 shadow-md cursor-pointer border-none"
                  >
                    <span>View & Pay Invoices</span>
                    <ArrowLeft className="w-3.5 h-3.5 rotate-180" />
                  </button>
                </div>
              )}

              {/* Active Deliveries Banner */}
              {orders.filter(o => o.fulfillmentMethod === 'local_delivery' && ['pending_delivery', 'paid', 'accepted', 'preparing', 'out_for_delivery'].includes(o.driverStatus || o.status)).map(activeOrder => (
                <div key={activeOrder.id} className="bg-purple-900/20 border-l-4 border-purple-500 rounded-r-2xl p-6 flex items-center justify-between shadow-lg mb-6">
                  <div>
                    <h3 className="font-bold text-purple-400 text-lg">Active Delivery: Order #{activeOrder.id.slice(-6).toUpperCase()}</h3>
                    <p className="text-surface-300 text-sm mt-1">Your order is {activeOrder.driverStatus === 'out_for_delivery' ? 'on the way!' : 'being processed.'}</p>
                  </div>
                  <Link 
                    to={`/track/${activeOrder.id}`}
                    className="px-6 py-2.5 bg-purple-500 hover:bg-purple-400 text-white rounded-xl font-medium shadow-md transition-colors"
                  >
                    Track Live
                  </Link>
                </div>
              ))}

              {/* 4-Stat Overview Cards */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
                <div className="bg-gradient-to-br from-primary-500/20 to-primary-600/10 border border-primary-500/20 rounded-2xl p-5 relative overflow-hidden">
                  <div className="relative z-10">
                    <p className="text-primary-400 font-semibold text-xs mb-1">Loyalty Points</p>
                    <p className="text-2xl sm:text-3xl font-black text-surface-50">{profile?.loyaltyPoints || 0}</p>
                    <p className="text-surface-400 text-[11px] mt-2">1 pt per $1 spent</p>
                  </div>
                  <Star className="absolute -bottom-2 -right-2 w-16 h-16 text-primary-500/10" />
                </div>
                
                <div className="bg-surface-900 border border-surface-800 rounded-2xl p-5">
                  <p className="text-surface-400 font-semibold text-xs mb-1">Total Spent</p>
                  <p className="text-2xl sm:text-3xl font-black text-surface-50">${(profile?.totalSpent || 0).toFixed(2)}</p>
                  <p className="text-surface-400 text-[11px] mt-2">Lifetime payments</p>
                </div>

                <div
                  onClick={() => setActiveTab('invoices')}
                  className="bg-surface-900 border border-surface-800 hover:border-sky-500/40 rounded-2xl p-5 cursor-pointer transition-colors group"
                >
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-surface-400 group-hover:text-sky-400 font-semibold text-xs transition-colors">Invoices & Bills</p>
                    <FileSpreadsheet className="w-4 h-4 text-sky-400" />
                  </div>
                  <p className="text-2xl sm:text-3xl font-black text-surface-50">{invoices.filter(i => isClassifiedInvoice(i)).length}</p>
                  <p className="text-[11px] mt-2">
                    {unpaidInvoices.length > 0 ? (
                      <span className="text-amber-400 font-bold">{unpaidInvoices.length} Due (${totalOutstanding.toFixed(2)})</span>
                    ) : estimateInvoices.length > 0 ? (
                      <span className="text-purple-400 font-medium">{estimateInvoices.length} Scope in review</span>
                    ) : (
                      <span className="text-emerald-400 font-medium">All settled up ✓</span>
                    )}
                  </p>
                </div>

                <div
                  onClick={() => setActiveTab('orders')}
                  className="bg-surface-900 border border-surface-800 hover:border-primary-500/40 rounded-2xl p-5 cursor-pointer transition-colors group"
                >
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-surface-400 group-hover:text-primary-400 font-semibold text-xs transition-colors">Orders Placed</p>
                    <ShoppingBag className="w-4 h-4 text-primary-400" />
                  </div>
                  <p className="text-2xl sm:text-3xl font-black text-surface-50">{orders.length}</p>
                  <p className="text-surface-400 text-[11px] mt-2">Store & POS items</p>
                </div>
              </div>

              {/* VIP Membership Status Banner */}
              <div className="p-6 rounded-3xl border border-surface-800 bg-gradient-to-r from-surface-900 via-surface-900/90 to-surface-950 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-xl">
                <div className="flex items-center gap-4">
                  <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
                    profile?.isMember || activeSubscription?.status === 'active'
                      ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
                      : 'bg-surface-800 border-surface-700 text-surface-400'
                  }`}>
                    <Crown className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="font-bold text-white text-base">
                        {profile?.isMember || activeSubscription?.status === 'active'
                          ? `VIP Member: ${profile?.membershipPlan || activeSubscription?.planName || 'Active Tier'}`
                          : 'Seventy One VIP Club'}
                      </h3>
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                        profile?.isMember || activeSubscription?.status === 'active'
                          ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30'
                          : 'bg-surface-800 text-surface-400 border-surface-700'
                      }`}>
                        {profile?.isMember || activeSubscription?.status === 'active' ? 'Active' : 'Not Enrolled'}
                      </span>
                    </div>
                    <p className="text-xs text-surface-400 mt-1">
                      {profile?.isMember || activeSubscription?.status === 'active'
                        ? `Auto-renews ${activeSubscription?.nextBillingDate || 'monthly'} • Exclusive rates on all bookings & gear.`
                        : 'Subscribe to unlock exclusive discounts on sessions, gear, and VIP vault privileges.'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setActiveTab('membership')}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs transition-all shadow-md shrink-0 cursor-pointer"
                >
                  {profile?.isMember || activeSubscription?.status === 'active' ? 'Manage Membership →' : 'Explore VIP Tiers →'}
                </button>
              </div>

              {/* Recent Invoices & Estimates Preview */}
              {invoices.length > 0 && (
                <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <FileSpreadsheet className="w-5 h-5 text-sky-400" />
                      <h3 className="font-bold text-white text-base">Invoices & Estimates</h3>
                    </div>
                    <button
                      onClick={() => setActiveTab('invoices')}
                      className="text-xs font-bold text-sky-400 hover:text-sky-300 transition-colors"
                    >
                      View All ({invoices.length}) →
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {invoices.slice(0, 2).map((inv) => {
                      const isClassified = isClassifiedInvoice(inv);
                      const isPaid = inv.status === 'paid';
                      const total = Number(inv.totalAmount || inv.total || 0);
                      const paid = Number(inv.paidAmount || 0);
                      const balance = Math.max(0, total - paid);

                      return (
                        <div key={inv.id} className="p-4 rounded-2xl bg-surface-950 border border-surface-800/80 flex flex-col justify-between gap-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-mono text-sm font-bold text-surface-100">
                                  #{(inv.invoiceNumber || inv.id.slice(0, 8)).replace(/^#+/, '')}
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  !isClassified
                                    ? 'bg-purple-500/10 text-purple-300 border border-purple-500/30'
                                    : 'bg-sky-500/10 text-sky-300 border border-sky-500/30'
                                }`}>
                                  {!isClassified ? 'Scope Inquiry' : (inv.type || 'invoice')}
                                </span>
                              </div>
                              <p className="text-[11px] text-surface-400 mt-1">
                                {!isClassified ? 'Status: Pending Scope Review' : `Due: ${inv.dueDate || 'Upon receipt'}`}
                              </p>
                            </div>
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                              !isClassified
                                ? 'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                                : isPaid
                                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                : 'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                            }`}>
                              {!isClassified ? 'In Review' : (isPaid ? 'Paid' : 'Unpaid')}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-surface-800/60">
                            <div>
                              <p className="text-[10px] text-surface-500">
                                {!isClassified ? 'Pricing Status' : 'Balance'}
                              </p>
                              <p className="text-sm font-bold text-surface-100">
                                {!isClassified ? 'Scope Under Review' : `$${balance.toFixed(2)}`}
                              </p>
                            </div>
                            <div className="flex items-center gap-2">
                              <button
                                onClick={() => setSelectedInvoice(inv)}
                                className="px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-medium rounded-xl transition-colors cursor-pointer border-none"
                              >
                                {!isClassified ? 'View Scope' : 'View'}
                              </button>
                              {isClassified && !isPaid && (
                                <Link
                                  to={`/invoice/${inv.id}`}
                                  className="px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-surface-950 text-xs font-bold rounded-xl transition-colors inline-flex items-center gap-1"
                                >
                                  <span>Pay</span>
                                  <ArrowLeft className="w-3 h-3 rotate-180" />
                                </Link>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Booked Sessions Preview */}
              {bookings.length > 0 && (
                <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <CalendarCheck className="w-5 h-5 text-emerald-400" />
                      <h3 className="font-bold text-white text-base">Booked Sessions & Meetings</h3>
                    </div>
                    <button
                      onClick={() => setActiveTab('bookings')}
                      className="text-xs font-bold text-emerald-400 hover:text-emerald-300 transition-colors"
                    >
                      View All ({bookings.length}) →
                    </button>
                  </div>

                  <div className="space-y-2.5">
                    {bookings.slice(0, 2).map((bk) => (
                      <div key={bk.id} className="p-3.5 bg-surface-950 rounded-2xl border border-surface-800 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                            <Calendar className="w-5 h-5" />
                          </div>
                          <div>
                            <h4 className="font-bold text-sm text-surface-100">{bk.service || bk.services?.join(', ') || 'Consultation Session'}</h4>
                            <p className="text-xs text-surface-400 mt-0.5">
                              📅 {bk.date || 'Scheduled'} {bk.time ? `at ${bk.time}` : ''}
                            </p>
                          </div>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase ${
                          bk.status === 'confirmed' ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30' :
                          bk.status === 'completed' ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30' :
                          bk.status === 'cancelled' ? 'bg-rose-500/10 text-rose-400 border border-rose-500/30' :
                          'bg-amber-500/10 text-amber-300 border border-amber-500/30'
                        }`}>
                          {bk.status || 'Pending'}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {activeTab === 'contracts' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-surface-50 flex items-center gap-2">
                    <Scale className="w-6 h-6 text-amber-400" />
                    <span>Documents & Agreements</span>
                  </h2>
                  <p className="text-xs text-surface-400 mt-1">
                    Review, download, and electronically execute binding legal documents, statements of work, and project agreements.
                  </p>
                </div>
              </div>

              {/* Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-surface-900 border border-surface-800 shadow-md">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-surface-400 uppercase tracking-wider">Total Documents</span>
                    <FileText className="w-4 h-4 text-surface-400" />
                  </div>
                  <p className="text-2xl font-black text-surface-100">{contracts.length}</p>
                  <p className="text-[11px] text-surface-400 mt-1">Issued to your client account</p>
                </div>

                <div className="p-5 rounded-2xl bg-surface-900 border border-amber-500/30 shadow-md">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-amber-400 uppercase tracking-wider">Awaiting Signature</span>
                    <Clock className="w-4 h-4 text-amber-400" />
                  </div>
                  <p className="text-2xl font-black text-amber-400">{pendingContracts.length}</p>
                  <p className="text-[11px] text-surface-400 mt-1">Action required by client</p>
                </div>

                <div className="p-5 rounded-2xl bg-surface-900 border border-emerald-500/30 shadow-md">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-emerald-400 uppercase tracking-wider">Signed & Executed</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  </div>
                  <p className="text-2xl font-black text-emerald-400">{signedContracts.length}</p>
                  <p className="text-[11px] text-surface-400 mt-1">Certified legal records</p>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {[
                  { id: 'all', label: `All Documents (${contracts.length})` },
                  { id: 'pending', label: `Pending Signature (${pendingContracts.length})` },
                  { id: 'signed', label: `Signed & Executed (${signedContracts.length})` }
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setContractFilter(f.id as any)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                      contractFilter === f.id
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40 shadow-sm'
                        : 'bg-surface-900 text-surface-400 border-surface-800 hover:border-surface-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Contracts List */}
              {loadingContracts ? (
                <div className="p-16 text-center text-surface-400">
                  <div className="w-8 h-8 border-2 border-amber-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  <p className="text-xs">Loading legal agreements...</p>
                </div>
              ) : filteredContracts.length === 0 ? (
                <div className="bg-surface-900 border border-surface-800 rounded-3xl p-12 text-center text-surface-400">
                  <Scale className="w-12 h-12 mx-auto mb-3 opacity-40 text-amber-400" />
                  <h4 className="font-bold text-surface-200 text-base">No agreements found</h4>
                  <p className="text-xs text-surface-400 mt-1 max-w-sm mx-auto">
                    {contractFilter === 'pending'
                      ? 'You have zero pending documents waiting for signature!'
                      : 'Any agreements or statements of work prepared for your account will appear here.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredContracts.map((c) => {
                    const isSigned = c.status === 'signed';
                    const linkedInvoice = invoices.find(inv => 
                      (c.invoiceReference && (inv.invoiceNumber === c.invoiceReference || inv.invoiceNumber?.toLowerCase() === c.invoiceReference?.toLowerCase())) ||
                      (c.invoiceId && inv.id === c.invoiceId) ||
                      (inv.contractId && inv.contractId === c.id) ||
                      (inv.contractNumber && inv.contractNumber === c.contractNumber)
                    );

                    return (
                      <div
                        key={c.id}
                        className="bg-surface-900 border border-surface-800 rounded-3xl p-5 sm:p-6 shadow-xl hover:border-surface-700 transition-all space-y-4"
                      >
                        {/* Top Line */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-800">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="font-mono text-base font-bold text-surface-100">
                              #{c.contractNumber || c.id.slice(0, 8)}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-surface-800 text-surface-300 border border-surface-700">
                              {c.category || 'Agreement'}
                            </span>
                            {c.invoiceReference && (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono text-amber-300 bg-amber-500/10 border border-amber-500/30">
                                Invoice #{c.invoiceReference}
                              </span>
                            )}
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              isSigned
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30 animate-pulse'
                            }`}>
                              {isSigned ? '✓ Signed & Executed' : 'Awaiting Signature'}
                            </span>
                          </div>

                          <div className="flex items-center gap-3 text-xs text-surface-400">
                            {c.createdAt && (
                              <span>Created: {formatConnectedDate(c.createdAt)}</span>
                            )}
                          </div>
                        </div>

                        {/* Title & Description */}
                        <div>
                          <h3 className="text-lg font-bold text-surface-100">{c.title}</h3>
                          <p className="text-xs text-surface-400 mt-1 line-clamp-2 leading-relaxed">
                            {c.content ? c.content.slice(0, 200).replace(/[#*_-]/g, ' ').trim() + '...' : 'Official digital agreement.'}
                          </p>
                        </div>

                        {/* Executed Details */}
                        {isSigned && (
                          <div className="bg-emerald-950/20 border border-emerald-500/20 rounded-2xl p-3.5 flex items-center justify-between text-xs text-surface-300 flex-wrap gap-2">
                            <div className="flex items-center gap-2">
                              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                              <span>Digitally signed by <strong className="text-emerald-300">{c.signerName || 'Authorized Signatory'}</strong></span>
                            </div>
                            <span className="text-surface-400 font-mono text-[11px]">
                              {c.signedAt ? formatConnectedDate(c.signedAt) : 'Recent'}
                            </span>
                          </div>
                        )}

                        {/* Linked Invoice Banner */}
                        {linkedInvoice && (() => {
                          const isLinkedClassified = isClassifiedInvoice(linkedInvoice);
                          const total = Number(linkedInvoice.totalAmount || linkedInvoice.total || 0);
                          const paid = Number(linkedInvoice.paidAmount || 0);
                          const balance = Math.max(0, total - paid);

                          return (
                            <div className="bg-surface-950/80 border border-surface-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400 shrink-0">
                                  <FileSpreadsheet className="w-5 h-5" />
                                </div>
                                <div>
                                  <div className="flex items-center gap-2 flex-wrap">
                                    <span className="font-bold text-surface-200 text-sm">
                                      {isLinkedClassified ? 'Linked Invoice' : 'Linked Scope Inquiry'} #{(linkedInvoice.invoiceNumber || linkedInvoice.id.slice(0, 8)).replace(/^#+/, '')}
                                    </span>
                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                      !isLinkedClassified
                                        ? 'bg-purple-500/15 text-purple-300 border border-purple-500/20'
                                        : linkedInvoice.status === 'paid'
                                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/20'
                                        : linkedInvoice.status === 'partially_paid'
                                        ? 'bg-purple-500/15 text-purple-300 border border-purple-500/20'
                                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/20'
                                    }`}>
                                      {!isLinkedClassified ? 'Scope In Review' : linkedInvoice.status === 'paid' ? 'Paid in Full' : linkedInvoice.status === 'partially_paid' ? 'Partially Paid' : 'Payment Due'}
                                    </span>
                                  </div>
                                  <p className="text-xs text-surface-400 mt-0.5">
                                    {!isLinkedClassified ? (
                                      <span>Pricing: <strong className="text-amber-300">Under Scope Review (Confirmed upon invoice approval)</strong></span>
                                    ) : (
                                      <>
                                        Invoice Total: <strong className="text-surface-100 font-mono">${total.toFixed(2)}</strong>
                                        {linkedInvoice.status !== 'paid' && (
                                          <> • Balance: <strong className="text-amber-400 font-mono">${balance.toFixed(2)}</strong></>
                                        )}
                                      </>
                                    )}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 self-end sm:self-auto">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedInvoice(linkedInvoice);
                                    setActiveTab('invoices');
                                  }}
                                  className="px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-semibold rounded-lg border border-surface-700 transition-colors flex items-center gap-1.5 cursor-pointer"
                                >
                                  <Eye className="w-3.5 h-3.5 text-surface-400" />
                                  <span>{isLinkedClassified ? 'View Bill' : 'View Scope'}</span>
                                </button>
                                {isLinkedClassified && linkedInvoice.status !== 'paid' && (
                                  <Link
                                    to={`/invoice/${linkedInvoice.id}`}
                                    className="px-3.5 py-1.5 bg-sky-500 hover:bg-sky-400 text-surface-950 text-xs font-bold rounded-lg transition-colors flex items-center gap-1.5 shadow-sm"
                                  >
                                    <CreditCard className="w-3.5 h-3.5" />
                                    <span>Pay Invoice</span>
                                  </Link>
                                )}
                              </div>
                            </div>
                          );
                        })()}

                        {/* Action Buttons */}
                        <div className="flex items-center justify-end gap-3 pt-2">
                          <Link
                            to={`/sign/${c.id}`}
                            className={`px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 shadow-md ${
                              isSigned
                                ? 'bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700'
                                : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black shadow-amber-500/20'
                            }`}
                          >
                            <Scale className="w-4 h-4" />
                            <span>{isSigned ? 'View Executed Agreement' : 'Review & Sign Document →'}</span>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'invoices' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-surface-50 flex items-center gap-2">
                    <FileSpreadsheet className="w-6 h-6 text-sky-400" />
                    <span>Invoices, Estimates & Billing</span>
                  </h2>
                  <p className="text-xs text-surface-400 mt-1">
                    Review all digital invoices, formal project estimates, payment receipts, and balance history issued to your account.
                  </p>
                </div>
              </div>

              {/* Financial Summary Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-5 rounded-2xl bg-surface-900 border border-surface-800 shadow-md">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-surface-400 uppercase tracking-wider">Total Outstanding</span>
                    <DollarSign className="w-4 h-4 text-amber-400" />
                  </div>
                  <p className="text-2xl font-black text-amber-400">${totalOutstanding.toFixed(2)}</p>
                  <p className="text-[11px] text-surface-400 mt-1">
                    {unpaidInvoices.length > 0
                      ? `Across ${unpaidInvoices.length} unpaid bill${unpaidInvoices.length !== 1 ? 's' : ''}`
                      : 'All bills settled in full'}
                  </p>
                </div>

                <div className="p-5 rounded-2xl bg-surface-900 border border-surface-800 shadow-md">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-surface-400 uppercase tracking-wider">Paid Invoices</span>
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  </div>
                  <p className="text-2xl font-black text-emerald-400">{paidInvoices.length}</p>
                  <p className="text-[11px] text-surface-400 mt-1">Completed & settled payments</p>
                </div>

                <div className="p-5 rounded-2xl bg-surface-900 border border-surface-800 shadow-md">
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-xs font-semibold text-surface-400 uppercase tracking-wider">Quotes & Estimates</span>
                    <FileText className="w-4 h-4 text-purple-400" />
                  </div>
                  <p className="text-2xl font-black text-purple-400">{estimateInvoices.length}</p>
                  <p className="text-[11px] text-surface-400 mt-1">Project proposals & quotes</p>
                </div>
              </div>

              {/* Filter Tabs */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
                {[
                  { id: 'all', label: `All (${invoices.length})` },
                  { id: 'unpaid', label: `Unpaid / Due (${unpaidInvoices.length})` },
                  { id: 'paid', label: `Paid (${paidInvoices.length})` },
                  { id: 'estimates', label: `Estimates (${estimateInvoices.length})` }
                ].map((f) => (
                  <button
                    key={f.id}
                    onClick={() => setInvoiceFilter(f.id as any)}
                    className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer border ${
                      invoiceFilter === f.id
                        ? 'bg-sky-500/20 text-sky-300 border-sky-500/40 shadow-sm'
                        : 'bg-surface-900 text-surface-400 border-surface-800 hover:border-surface-700'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              {/* Vendor Tax Certification (IRS Form W-9) - Gated by Statutory $600 IRS Threshold */}
              {(() => {
                const clientCumulativeSpend = invoices.reduce((acc, inv) => {
                  const amt = Number(inv.paidAmount || inv.totalAmount || inv.total || 0);
                  return acc + (isNaN(amt) ? 0 : amt);
                }, 0);
                const clientOrderSpend = orders.reduce((acc, o) => {
                  const amt = Number(o.total || o.amount || 0);
                  return acc + (isNaN(amt) ? 0 : amt);
                }, 0);
                const clientProfileSpend = Number(profile?.totalSpent || profile?.spend || 0);
                const maxSingleInvoice = invoices.reduce((max, inv) => {
                  const amt = Number(inv.totalAmount || inv.total || 0);
                  return Math.max(max, isNaN(amt) ? 0 : amt);
                }, 0);

                const totalAccountSpend = Math.max(clientProfileSpend, clientCumulativeSpend + clientOrderSpend);
                const qualifiesForW9 = totalAccountSpend >= 600 || maxSingleInvoice >= 600;

                return qualifiesForW9 ? (
                  <div className="bg-gradient-to-r from-emerald-500/10 via-surface-900 to-sky-500/10 border border-emerald-500/30 rounded-3xl p-5 sm:p-6 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3.5">
                      <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0 shadow-inner">
                        <FileText className="w-6 h-6" />
                      </div>
                      <div>
                        <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-bold uppercase mb-1">
                          <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                          <span>Corporate Vendor Records</span>
                          <span>•</span>
                          <span>Statutory Spend Met ($600+)</span>
                        </div>
                        <h3 className="font-bold text-white text-base">Corporate Vendor Form W-9</h3>
                        <p className="text-xs text-surface-400 mt-0.5 max-w-lg leading-relaxed">
                          Your account qualifies for corporate tax records (Spend: ${totalAccountSpend.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}). Download the certified Form W-9 for {taxSettings?.businessName || (siteConfig as any).tax?.businessName || siteConfig.legalName || siteConfig.name}.
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={handleDownloadW9}
                      disabled={isGeneratingW9}
                      className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-surface-950 font-bold text-xs transition-all shadow-md shrink-0 cursor-pointer disabled:opacity-50"
                    >
                      <Download className="w-4 h-4" />
                      <span>{isGeneratingW9 ? 'Building PDF...' : 'Download W-9 (PDF)'}</span>
                    </button>
                  </div>
                ) : null;
              })()}

              {/* Invoices List */}
              {loadingInvoices ? (
                <div className="p-16 text-center text-surface-400">
                  <div className="w-8 h-8 border-2 border-sky-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  <p className="text-xs">Loading billing records...</p>
                </div>
              ) : filteredInvoices.length === 0 ? (
                <div className="bg-surface-900 border border-surface-800 rounded-3xl p-12 text-center text-surface-400">
                  <FileSpreadsheet className="w-12 h-12 mx-auto mb-3 opacity-40 text-sky-400" />
                  <h4 className="font-bold text-surface-200 text-base">No invoices found</h4>
                  <p className="text-xs text-surface-400 mt-1 max-w-sm mx-auto">
                    {invoiceFilter === 'unpaid'
                      ? 'You have zero outstanding bills. All accounts are settled up!'
                      : 'Any estimates or invoices sent to your email will automatically appear here.'}
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredInvoices.map((inv) => {
                    const isClassified = isClassifiedInvoice(inv);
                    const total = Number(inv.totalAmount || inv.total || 0);
                    const paid = Number(inv.paidAmount || 0);
                    const balance = Math.max(0, total - paid);
                    const isPaid = inv.status === 'paid' || (total > 0 && balance <= 0);
                    const items = Array.isArray(inv.items) ? inv.items : [];
                    const linkedContract = contracts.find(c =>
                      (inv.contractId && c.id === inv.contractId) ||
                      (inv.contractNumber && c.contractNumber === inv.contractNumber) ||
                      (c.invoiceReference && (c.invoiceReference === inv.invoiceNumber || c.invoiceReference?.toLowerCase() === inv.invoiceNumber?.toLowerCase())) ||
                      (c.invoiceId && c.invoiceId === inv.id)
                    );

                    // Payment Plan calculations (only applicable to classified invoices)
                    const hasPaymentPlan = isClassified && Boolean(inv.paymentPlan?.enabled);
                    const planFrequency = inv.paymentPlan?.frequency || 'monthly';
                    const rawSchedule: any[] = Array.isArray(inv.paymentPlan?.schedule) && inv.paymentPlan.schedule.length > 0
                      ? inv.paymentPlan.schedule
                      : (hasPaymentPlan ? (() => {
                          const dp = Number(inv.paymentPlan?.downPayment || 0);
                          const instCount = Math.max(1, Number(inv.paymentPlan?.installmentsCount || 3));
                          const instAmount = Number(inv.paymentPlan?.installmentAmount || ((total - dp) / instCount));
                          const steps = [];
                          if (dp > 0) {
                            steps.push({
                              step: 1,
                              title: 'Initial Deposit / Down Payment',
                              dueDate: inv.dueDate || 'Upon Receipt',
                              amount: dp,
                              status: (paid >= dp - 0.01) ? 'paid' : 'pending'
                            });
                          }
                          for (let i = 0; i < instCount; i++) {
                            steps.push({
                              step: (dp > 0 ? 2 : 1) + i,
                              title: `Installment #${i + 1}`,
                              dueDate: `Scheduled (${planFrequency})`,
                              amount: instAmount,
                              status: 'pending'
                            });
                          }
                          return steps;
                        })() : []);

                    let runningTotal = 0;
                    const enrichedSchedule = rawSchedule.map((s) => {
                      const stepAmount = Number(s.amount || 0);
                      runningTotal += stepAmount;
                      const isStepPaid = s.status === 'paid' || (paid >= runningTotal - 0.05);
                      return {
                        ...s,
                        amount: stepAmount,
                        isPaid: isStepPaid
                      };
                    });

                    const nextPendingInstallment = enrichedSchedule.find(s => !s.isPaid);
                    const paidInstallmentsCount = enrichedSchedule.filter(s => s.isPaid).length;
                    const totalInstallmentsCount = enrichedSchedule.length;

                    // Clean scope notes if unclassified, otherwise dynamically sync amounts
                    const displayNotes = !isClassified
                      ? cleanCustomerScopeNotes(inv.notes)
                      : formatDynamicTerms(inv.notes, { total, deposit: inv.depositAmount, plan: inv.paymentPlan });

                    return (
                      <div
                        key={inv.id}
                        className="bg-surface-900 border border-surface-800 rounded-3xl p-5 sm:p-6 shadow-xl hover:border-surface-700 transition-all space-y-4"
                      >
                        {/* Top Line */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-surface-800">
                          <div className="flex items-center gap-2.5 flex-wrap">
                            <span className="font-mono text-base font-bold text-surface-100">
                              #{(inv.invoiceNumber || inv.id.slice(0, 8)).replace(/^#+/, '')}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              !isClassified
                                ? 'bg-purple-500/10 text-purple-300 border border-purple-500/30'
                                : 'bg-sky-500/10 text-sky-300 border border-sky-500/30'
                            }`}>
                              {!isClassified ? 'Scope Inquiry / Estimate' : 'Official Invoice'}
                            </span>
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                              !isClassified
                                ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                : isPaid
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : inv.status === 'partially_paid' || paid > 0
                                ? 'bg-purple-500/15 text-purple-300 border border-purple-500/30'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            }`}>
                              {!isClassified ? 'Scope In Review' : isPaid ? '✓ Paid in Full' : (inv.status === 'partially_paid' || paid > 0) ? 'Partially Paid' : 'Payment Due'}
                            </span>
                            {hasPaymentPlan && (
                              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-indigo-500/15 text-indigo-300 border border-indigo-500/30 flex items-center gap-1 shadow-sm">
                                <Clock className="w-3 h-3 text-indigo-400" />
                                <span>Flexible Plan ({totalInstallmentsCount} Installments • {planFrequency})</span>
                              </span>
                            )}
                            {linkedContract && (
                              <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1 ${
                                linkedContract.status === 'signed'
                                  ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                              }`}>
                                <Scale className="w-3 h-3" />
                                <span>Agreement Attached</span>
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-3 text-xs text-surface-400">
                            {inv.createdAt && (
                              <span>Issued: {formatConnectedDate(inv.createdAt)}</span>
                            )}
                            <span>•</span>
                            <span className="text-surface-300 font-medium">
                              {!isClassified ? 'Status: Scope Under Review' : `Due: ${inv.dueDate || 'Upon receipt'}`}
                            </span>
                          </div>
                        </div>

                        {/* Items Breakdown Table */}
                        {items.length > 0 && (
                          <div className="overflow-x-auto">
                            <table className="w-full text-left text-xs">
                              <thead>
                                <tr className="text-surface-400 border-b border-surface-800/60 pb-2">
                                  <th className="pb-2 font-semibold">Service / Scope Item</th>
                                  <th className="pb-2 font-semibold text-center w-16">Qty</th>
                                  {isClassified ? (
                                    <>
                                      <th className="pb-2 font-semibold text-right w-24">Rate</th>
                                      <th className="pb-2 font-semibold text-right w-24">Amount</th>
                                    </>
                                  ) : (
                                    <th className="pb-2 font-semibold text-right w-44">Scope Status</th>
                                  )}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-surface-800/40">
                                {items.map((item: any, idx: number) => {
                                  const itemPrice = Number(item.unitPrice ?? item.price ?? item.rate ?? 0);
                                  const lineTotal = Number(item.total ?? ((item.quantity || 1) * itemPrice));
                                  return (
                                    <tr key={idx} className="text-surface-200">
                                      <td className="py-2.5 font-medium">
                                        {(item.productId || item.id) ? (
                                          <Link
                                            to={`/store?buy=${encodeURIComponent(item.productId || item.id)}`}
                                            className="text-primary-400 hover:text-primary-300 hover:underline inline-flex items-center gap-1 font-semibold"
                                            title="View item in store"
                                          >
                                            <span>{item.description || item.name || 'Scope Item'}</span>
                                            <ExternalLink className="w-3 h-3 inline shrink-0" />
                                          </Link>
                                        ) : (
                                          <span>{item.description || item.name || 'Scope Item'}</span>
                                        )}
                                      </td>
                                      <td className="py-2.5 text-center text-surface-400 font-mono">{item.quantity || 1}</td>
                                      {isClassified ? (
                                        <>
                                          <td className="py-2.5 text-right text-surface-400 font-mono">${itemPrice.toFixed(2)}</td>
                                          <td className="py-2.5 text-right font-mono font-bold text-surface-100">
                                            ${lineTotal.toFixed(2)}
                                          </td>
                                        </>
                                      ) : (
                                        <td className="py-2.5 text-right text-amber-300/80 font-medium">
                                          Pending Scope Review
                                        </td>
                                      )}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        )}

                        {/* Payment Progress Bar & Installment Plan Section (Classified Invoices Only) */}
                        {isClassified && total > 0 && (
                          <div className="bg-surface-950/70 border border-surface-800 rounded-2xl p-4 sm:p-5 space-y-3.5">
                            <div className="flex items-center justify-between text-xs flex-wrap gap-2">
                              <div className="flex items-center gap-2">
                                <span className="font-semibold text-surface-300">Payment Status:</span>
                                <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                                  isPaid
                                    ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                    : paid > 0
                                    ? 'bg-blue-500/15 text-blue-300 border border-blue-500/30'
                                    : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                }`}>
                                  {isPaid ? '100% Settled' : paid > 0 ? `${Math.round((paid / total) * 100)}% Settled` : 'Awaiting Payment'}
                                </span>
                                {hasPaymentPlan && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-indigo-500/20 text-indigo-300 border border-indigo-500/40">
                                    {isPaid ? `${totalInstallmentsCount}/${totalInstallmentsCount} Installments Paid` : `${paidInstallmentsCount} of ${totalInstallmentsCount} Installments Paid`}
                                  </span>
                                )}
                              </div>
                              <span className="font-mono text-xs text-surface-400">
                                Paid: <strong className="text-emerald-400">${paid.toFixed(2)}</strong> of <strong className="text-surface-200">${total.toFixed(2)}</strong>
                              </span>
                            </div>

                            {/* Visual Progress Bar */}
                            <div className="w-full bg-surface-900 rounded-full h-3 overflow-hidden border border-surface-800/80 p-0.5">
                              <div
                                className={`h-full transition-all duration-700 rounded-full ${
                                  isPaid
                                    ? 'bg-emerald-500'
                                    : paid > 0
                                    ? 'bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400'
                                    : 'bg-transparent'
                                }`}
                                style={{ width: `${Math.min(100, Math.round((paid / total) * 100))}%` }}
                              />
                            </div>

                            {/* Interactive Installment Timeline / Schedule Track if Payment Plan is Enabled */}
                            {hasPaymentPlan && enrichedSchedule.length > 0 && (
                              <div className="pt-2 border-t border-surface-800/70 space-y-2.5">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-semibold text-surface-300 flex items-center gap-1.5">
                                    <Clock className="w-3.5 h-3.5 text-indigo-400" />
                                    <span>Installment Schedule Timeline</span>
                                  </span>
                                  <span className="text-[11px] text-surface-400 capitalize">
                                    Billing Frequency: <strong className="text-surface-200">{planFrequency}</strong>
                                  </span>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                                  {enrichedSchedule.map((step: any, sIdx: number) => {
                                    const isCurrent = !step.isPaid && (!nextPendingInstallment || nextPendingInstallment.step === step.step);
                                    return (
                                      <div
                                        key={sIdx}
                                        className={`p-2.5 rounded-xl border text-xs flex flex-col justify-between transition-all ${
                                          step.isPaid
                                            ? 'bg-emerald-950/20 border-emerald-500/30 text-emerald-300'
                                            : isCurrent
                                            ? 'bg-indigo-950/30 border-indigo-500/50 text-indigo-200 ring-1 ring-indigo-500/40 shadow-sm'
                                            : 'bg-surface-900/60 border-surface-800/70 text-surface-400'
                                        }`}
                                      >
                                        <div className="flex items-center justify-between gap-1 mb-1">
                                          <span className="font-bold truncate text-[11px] flex items-center gap-1">
                                            {step.isPaid ? (
                                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                            ) : isCurrent ? (
                                              <Clock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                            ) : (
                                              <span className="w-3.5 h-3.5 rounded-full border border-surface-600 inline-block shrink-0" />
                                            )}
                                            <span>{step.title || `Installment #${sIdx + 1}`}</span>
                                          </span>
                                          <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase tracking-wider ${
                                            step.isPaid
                                              ? 'bg-emerald-500/20 text-emerald-300'
                                              : isCurrent
                                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                              : 'bg-surface-800 text-surface-400'
                                          }`}>
                                            {step.isPaid ? 'Paid' : isCurrent ? 'Next Due' : 'Upcoming'}
                                          </span>
                                        </div>
                                        <div className="flex items-center justify-between text-[11px] pt-1 border-t border-surface-800/40">
                                          <span className="text-surface-400 truncate">{step.dueDate || 'Scheduled'}</span>
                                          <span className="font-mono font-bold text-surface-100">${Number(step.amount).toFixed(2)}</span>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            {/* Deposit info if traditional deposit without payment plan */}
                            {!hasPaymentPlan && Number(inv.depositAmount || 0) > 0 && (
                              <div className="flex items-center justify-between text-[11px] text-surface-400 pt-0.5">
                                <span>Required Mobilization Deposit: <strong className="text-amber-300 font-mono">${Number(inv.depositAmount).toFixed(2)}</strong></span>
                                <span>Remaining Balance: <strong className="text-surface-200 font-mono">${balance.toFixed(2)}</strong></span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Unclassified Scope Review Notice */}
                        {!isClassified && (
                          <div className="bg-surface-950/70 border border-surface-800 rounded-2xl p-4 sm:p-5 flex items-center justify-between gap-3 text-xs">
                            <div className="flex items-center gap-3">
                              <div className="w-9 h-9 rounded-xl bg-purple-500/10 border border-purple-500/25 flex items-center justify-center text-purple-400 shrink-0">
                                <Clock className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="font-bold text-surface-200 text-xs">Scope Inquiry In Review</p>
                                <p className="text-[11px] text-surface-400 mt-0.5">
                                  Our engineering team is analyzing your project requirements. Official itemized pricing, mobilization deposit terms, and payment plans will be established once approved into an official invoice.
                                </p>
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Notes / Terms if present */}
                        {displayNotes && (
                          <div className="p-3 bg-surface-950/70 border border-surface-800 rounded-xl text-xs text-surface-400 leading-relaxed">
                            <strong className="text-surface-300 block mb-0.5">Notes / Terms:</strong>
                            <p className="whitespace-pre-wrap">{displayNotes}</p>
                          </div>
                        )}

                        {/* Linked Contract Notice */}
                        {linkedContract && (
                          <div className={`p-4 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                            linkedContract.status === 'signed'
                              ? 'bg-emerald-950/20 border-emerald-500/20 text-emerald-300'
                              : 'bg-amber-950/25 border-amber-500/30 text-amber-300'
                          }`}>
                            <div className="flex items-center gap-3">
                              <div className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                                linkedContract.status === 'signed'
                                  ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                  : 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                              }`}>
                                <Scale className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="font-bold text-surface-100 flex items-center gap-2">
                                  <span>{linkedContract.title || 'Legal Service Agreement'}</span>
                                  <span className="font-mono text-[11px] text-surface-400 font-normal">#{linkedContract.contractNumber || linkedContract.id.slice(0, 8)}</span>
                                </p>
                                <p className="text-[11px] text-surface-400 mt-0.5">
                                  {linkedContract.status === 'signed'
                                    ? `✓ Fully executed by ${linkedContract.signerName || 'client'}`
                                    : '⚠️ Action Required: Legally binding signature pending for this project.'}
                                </p>
                              </div>
                            </div>

                            <Link
                              to={`/sign/${linkedContract.id}`}
                              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 self-end sm:self-auto shrink-0 shadow-sm ${
                                linkedContract.status === 'signed'
                                  ? 'bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700'
                                  : 'bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black shadow-amber-500/20'
                              }`}
                            >
                              <Scale className="w-3.5 h-3.5" />
                              <span>{linkedContract.status === 'signed' ? 'View Agreement' : 'Review & Sign Document →'}</span>
                            </Link>
                          </div>
                        )}

                        {/* Totals & Action Bar */}
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-surface-800">
                          {isClassified ? (
                            <div className="flex items-center gap-4 text-xs">
                              <div>
                                <span className="text-surface-500 block text-[10px] uppercase tracking-wider">Total</span>
                                <span className="font-bold text-surface-200 font-mono text-sm">${total.toFixed(2)}</span>
                              </div>
                              {paid > 0 && (
                                <div>
                                  <span className="text-surface-500 block text-[10px] uppercase tracking-wider">Paid</span>
                                  <span className="font-bold text-emerald-400 font-mono text-sm">${paid.toFixed(2)}</span>
                                </div>
                              )}
                              <div>
                                <span className="text-surface-500 block text-[10px] uppercase tracking-wider">Balance Due</span>
                                <span className={`font-black font-mono text-base ${isPaid ? 'text-emerald-400' : 'text-amber-400'}`}>
                                  ${balance.toFixed(2)}
                                </span>
                              </div>
                            </div>
                          ) : (
                            <div className="flex items-center gap-4 text-xs">
                              <div>
                                <span className="text-surface-500 block text-[10px] uppercase tracking-wider">Classification</span>
                                <span className="font-bold text-purple-300 text-xs">Scope Inquiry / Estimate</span>
                              </div>
                              <div>
                                <span className="text-surface-500 block text-[10px] uppercase tracking-wider">Pricing Status</span>
                                <span className="font-semibold text-surface-300 text-xs">Provided upon invoice classification</span>
                              </div>
                            </div>
                          )}

                          <div className="flex items-center gap-2 flex-wrap justify-end">
                            <button
                              onClick={() => setSelectedInvoice(inv)}
                              className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-semibold rounded-xl transition-colors cursor-pointer border border-surface-700 flex items-center gap-1.5"
                            >
                              <Printer className="w-3.5 h-3.5 text-surface-400" />
                              <span>{isClassified ? 'View & Print' : 'View Scope Details'}</span>
                            </button>

                            {isClassified && !isPaid && (
                              <>
                                {hasPaymentPlan && nextPendingInstallment && (
                                  <Link
                                    to={`/invoice/${inv.id}?choice=installment`}
                                    className="px-4 py-2 bg-gradient-to-r from-indigo-500 via-sky-500 to-indigo-600 hover:from-indigo-400 hover:to-sky-400 text-white text-xs font-bold rounded-xl transition-all shadow-lg shadow-indigo-500/25 flex items-center gap-1.5"
                                  >
                                    <CreditCard className="w-3.5 h-3.5" />
                                    <span>Pay Next: {nextPendingInstallment.title} (${Number(nextPendingInstallment.amount).toFixed(2)})</span>
                                  </Link>
                                )}

                                {Number(inv.depositAmount || 0) > 0 && paid === 0 && Number(inv.depositAmount) < balance && !hasPaymentPlan && (
                                  <Link
                                    to={`/invoice/${inv.id}?choice=deposit`}
                                    className="px-4 py-2 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black text-xs font-bold rounded-xl transition-all shadow-md flex items-center gap-1.5"
                                  >
                                    <CreditCard className="w-3.5 h-3.5" />
                                    <span>Pay Deposit (${Number(inv.depositAmount).toFixed(2)})</span>
                                  </Link>
                                )}

                                <Link
                                  to={`/invoice/${inv.id}${hasPaymentPlan ? '?choice=full' : ''}`}
                                  className={`px-4 py-2 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 ${
                                    hasPaymentPlan
                                      ? 'bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700'
                                      : 'bg-sky-500 hover:bg-sky-400 text-surface-950 shadow-md'
                                  }`}
                                >
                                  <CreditCard className="w-3.5 h-3.5" />
                                  <span>Pay Full Balance (${balance.toFixed(2)})</span>
                                </Link>
                              </>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-6 animate-fade-in">
              <h2 className="text-2xl font-bold">Order History</h2>
              <div className="bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden">
                {orders.length === 0 ? (
                  <div className="p-12 text-center text-surface-400">
                    <ShoppingBag className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>You haven't placed any orders yet.</p>
                  </div>
                ) : (
                  <table className="w-full text-left">
                    <thead className="bg-surface-950 text-surface-400 text-sm">
                      <tr>
                        <th className="px-6 py-4 font-medium">Date</th>
                        <th className="px-6 py-4 font-medium">Order ID</th>
                        <th className="px-6 py-4 font-medium">Items</th>
                        <th className="px-6 py-4 font-medium text-right">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-800">
                      {orders.map(order => (
                        <React.Fragment key={order.id}>
                          <tr className="hover:bg-surface-800/50 transition-colors">
                            <td className="px-6 py-4 text-sm">
                              {order.timestamp?.toDate().toLocaleDateString() || 'Recent'}
                            </td>
                            <td className="px-6 py-4 text-surface-400 text-sm font-mono">{order.id.slice(0, 8)}</td>
                            <td className="px-6 py-4 text-sm">
                              {order.type === 'ticket' ? (
                                <div className="flex items-center gap-2 text-primary-400">
                                  <Ticket className="w-4 h-4" /> {order.eventTitle || 'Event Ticket'}
                                  {order.qrCodeUrl && (
                                    <>
                                      <button onClick={() => setSelectedQr(order.qrCodeUrl)} className="flex items-center gap-1 ml-2 text-xs bg-primary-500/10 px-2 py-1 rounded-md hover:bg-primary-500/20 transition-colors">
                                        <QrCode className="w-3 h-3" /> QR Code
                                      </button>
                                      <button onClick={() => handleSendTicketSms(order.id)} className="flex items-center gap-1 ml-2 text-xs bg-surface-700 px-2 py-1 rounded-md hover:bg-surface-600 transition-colors">
                                        Send to Phone
                                      </button>
                                    </>
                                  )}
                                </div>
                              ) : (
                                <div className="flex flex-col gap-1.5">
                                  {Array.isArray(order.items) && order.items.length > 0 ? (
                                    <div className="flex flex-col gap-1">
                                      {order.items.map((it: any, iIdx: number) => {
                                        const prodId = it.productId || it.id;
                                        return (
                                          <div key={iIdx} className="flex items-center gap-1.5 text-xs">
                                            <span className="text-surface-500 font-mono">×{it.quantity || 1}</span>
                                            {prodId ? (
                                              <Link
                                                to={`/store?buy=${encodeURIComponent(prodId)}`}
                                                className="text-primary-400 hover:text-primary-300 hover:underline font-semibold inline-flex items-center gap-1"
                                                title="View item in store"
                                              >
                                                <span>{it.name || it.description || 'Item'}</span>
                                                <ExternalLink className="w-3 h-3 inline shrink-0" />
                                              </Link>
                                            ) : (
                                              <span className="text-surface-200">{it.name || it.description || 'Item'}</span>
                                            )}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  ) : (
                                    <span>{order.items?.length || 0} items</span>
                                  )}
                                  {order.deliveryRequested && (
                                    <span className={`text-xs font-bold mt-1 ${
                                      order.driverStatus === 'delivered' ? 'text-emerald-400' :
                                      order.driverStatus === 'out_for_delivery' ? 'text-purple-400 animate-pulse' :
                                      'text-amber-400'
                                    }`}>
                                      {order.driverStatus === 'delivered' ? '✓ Delivered' :
                                       order.driverStatus === 'out_for_delivery' ? '🚗 Out for delivery' :
                                       order.status === 'accepted' ? '📦 Preparing' : '⏳ Pending'}
                                    </span>
                                  )}
                                  {order.fulfillmentMethod === 'postage' && (
                                    <span className="text-xs font-bold mt-1 text-blue-400">
                                      {order.trackingNumber ? '🚚 Shipped' : '📦 Processing'}
                                    </span>
                                  )}
                                </div>
                              )}
                            </td>
                            <td className="px-6 py-4 text-right font-medium text-primary-400">
                              ${order.total?.toFixed(2)}
                            </td>
                          </tr>
                          {order.fulfillmentMethod === 'local_delivery' && order.driverStatus !== 'delivered' && order.status !== 'completed' && (
                            <tr>
                              <td colSpan={4} className="p-0 border-t-0 bg-surface-950/50">
                                <div className="px-6 py-3 border-l-4 border-purple-500 flex items-center justify-between">
                                  <div className="flex items-center gap-2 text-purple-400 font-bold text-sm">
                                    <MapPin className="w-4 h-4 animate-bounce" />
                                    Live Driver Tracking Available
                                  </div>
                                  <Link 
                                    to={`/track/${order.id}`}
                                    className="px-4 py-1.5 bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 text-sm font-medium rounded-lg transition-colors border border-purple-500/30"
                                  >
                                    View Map
                                  </Link>
                                </div>
                              </td>
                            </tr>
                          )}
                          {order.fulfillmentMethod === 'local_delivery' && order.driverStatus === 'delivered' && order.proofOfDeliveryUrl && (
                            <tr>
                              <td colSpan={4} className="p-0 border-t-0 bg-surface-950/50">
                                <div className="px-6 py-3 border-l-4 border-emerald-500 flex items-center justify-between">
                                  <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                                    <CheckCircle className="w-4 h-4" />
                                    Delivered Securely
                                  </div>
                                  <button 
                                    onClick={() => setSelectedPhoto(order.proofOfDeliveryUrl)}
                                    className="px-4 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-sm font-medium rounded-lg transition-colors border border-emerald-500/30 flex items-center gap-2"
                                  >
                                    <Camera className="w-4 h-4" /> View Photo
                                  </button>
                                </div>
                              </td>
                            </tr>
                          )}
                          {order.fulfillmentMethod === 'postage' && order.trackingNumber && (
                            <tr>
                              <td colSpan={4} className="p-0 border-t-0 bg-surface-950/50">
                                <div className="px-6 py-3 border-l-4 border-blue-500 flex items-center justify-between">
                                  <div className="flex items-center gap-2 text-blue-400 font-bold text-sm">
                                    <Package className="w-4 h-4" />
                                    Shipped via {order.shippingCarrier || 'Carrier'}
                                  </div>
                                  <a 
                                    href={`https://google.com/search?q=${order.trackingNumber}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="px-4 py-1.5 bg-blue-500/20 hover:bg-blue-500/30 text-blue-300 text-sm font-medium rounded-lg transition-colors border border-blue-500/30 flex items-center gap-2"
                                  >
                                    <ExternalLink className="w-4 h-4" /> Track Package
                                  </a>
                                </div>
                              </td>
                            </tr>
                          )}
                        </React.Fragment>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {activeTab === 'bookings' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold flex items-center gap-2">
                    <CalendarCheck className="w-6 h-6 text-emerald-400" />
                    <span>Appointments & Bookings</span>
                  </h2>
                  <p className="text-surface-400 text-sm mt-0.5">
                    View your upcoming studio sessions, consultations, service appointments, and scheduling history.
                  </p>
                </div>

                <button
                  onClick={() => openBookingModal()}
                  className="inline-flex items-center gap-2 px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-surface-950 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer shrink-0"
                >
                  <Calendar className="w-4 h-4" />
                  <span>Book New Session</span>
                </button>
              </div>

              {loadingBookings ? (
                <div className="bg-surface-900 border border-surface-800 rounded-3xl p-12 text-center text-surface-400">
                  <div className="w-8 h-8 border-2 border-emerald-400 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  <p className="text-sm">Loading your bookings...</p>
                </div>
              ) : bookings.length === 0 ? (
                <div className="bg-surface-900 border border-surface-800 rounded-3xl p-12 text-center space-y-4">
                  <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                    <CalendarCheck className="w-8 h-8" />
                  </div>
                  <div className="max-w-md mx-auto">
                    <h3 className="text-lg font-bold text-white">No Appointments Scheduled</h3>
                    <p className="text-surface-400 text-sm mt-1">
                      You do not have any active appointments or studio bookings under this email. Schedule your next session now.
                    </p>
                  </div>
                  <button
                    onClick={() => openBookingModal()}
                    className="inline-flex items-center gap-2 px-6 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-surface-950 rounded-xl text-xs font-bold transition-all shadow-md cursor-pointer"
                  >
                    <Calendar className="w-4 h-4" />
                    <span>Schedule Appointment</span>
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {bookings.map((bk) => {
                    const status = bk.status || 'pending';
                    const isUpcoming = ['confirmed', 'pending'].includes(status.toLowerCase());
                    return (
                      <div
                        key={bk.id}
                        className={`bg-surface-900 border rounded-3xl p-6 transition-all hover:border-surface-700 space-y-4 relative ${
                          isUpcoming ? 'border-emerald-500/30 shadow-lg shadow-emerald-500/5' : 'border-surface-800'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className={`w-12 h-12 rounded-2xl flex items-center justify-center shrink-0 border ${
                              status === 'confirmed' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' :
                              status === 'completed' ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' :
                              status === 'cancelled' ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' :
                              'bg-amber-500/10 border-amber-500/30 text-amber-400'
                            }`}>
                              <Calendar className="w-6 h-6" />
                            </div>
                            <div>
                              <h3 className="font-bold text-base text-white">
                                {bk.service || bk.services?.join(', ') || 'Consultation Session'}
                              </h3>
                              <p className="text-xs text-surface-400 font-mono mt-0.5">
                                Ref: #{bk.id.slice(0, 8)}
                              </p>
                            </div>
                          </div>

                          <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
                            status === 'confirmed' ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400' :
                            status === 'completed' ? 'bg-blue-500/10 border-blue-500/30 text-blue-400' :
                            status === 'cancelled' ? 'bg-rose-500/10 border-rose-500/30 text-rose-400' :
                            'bg-amber-500/10 border-amber-500/30 text-amber-300'
                          }`}>
                            {status}
                          </span>
                        </div>

                        <div className="bg-surface-950 rounded-2xl p-4 border border-surface-800/80 space-y-2 text-xs">
                          <div className="flex items-center justify-between text-surface-300">
                            <span className="flex items-center gap-1.5 text-surface-400">
                              <Calendar className="w-3.5 h-3.5 text-emerald-400" /> Date:
                            </span>
                            <span className="font-semibold text-white">{bk.date || 'TBD'}</span>
                          </div>
                          {bk.time && (
                            <div className="flex items-center justify-between text-surface-300">
                              <span className="flex items-center gap-1.5 text-surface-400">
                                <Clock className="w-3.5 h-3.5 text-emerald-400" /> Time:
                              </span>
                              <span className="font-semibold text-white">{bk.time}</span>
                            </div>
                          )}
                          {bk.duration && (
                            <div className="flex items-center justify-between text-surface-300">
                              <span className="text-surface-400">Duration:</span>
                              <span className="font-medium text-surface-200">{bk.duration} mins</span>
                            </div>
                          )}
                          {bk.notes && (
                            <div className="pt-2 border-t border-surface-800 text-surface-400">
                              <span className="font-medium text-surface-300">Notes:</span> {bk.notes}
                            </div>
                          )}
                        </div>

                        <div className="flex items-center justify-between pt-1">
                          <span className="text-[11px] text-surface-500">
                            Booked on {formatConnectedDate(bk.createdAt)}
                          </span>
                          <button
                            onClick={() => openBookingModal()}
                            className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 transition-colors"
                          >
                            Book Another Session →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'membership' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold flex items-center gap-2">
                    <Crown className="w-6 h-6 text-amber-400" />
                    VIP Membership & Perks
                  </h2>
                  <p className="text-surface-400 text-sm mt-0.5">
                    Unlock exclusive production discounts, VIP Audio Vault privileges, and direct priority scheduling.
                  </p>
                </div>

                {profile?.isMember && (
                  <button
                    onClick={handleOpenCustomerPortal}
                    disabled={openingPortal}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 rounded-xl text-xs font-bold transition-all shadow-sm cursor-pointer disabled:opacity-50"
                  >
                    <CreditCard className="w-3.5 h-3.5 text-primary-400" />
                    <span>{openingPortal ? 'Loading Stripe Portal...' : 'Manage Billing & Cards'}</span>
                    <ExternalLink className="w-3 h-3 text-surface-400" />
                  </button>
                )}
              </div>

              {/* Active Membership Banner Card */}
              {profile?.isMember || activeSubscription?.status === 'active' ? (
                <div className="bg-gradient-to-br from-amber-500/10 via-surface-900 to-surface-950 border border-amber-500/30 rounded-3xl p-6 sm:p-8 space-y-6 shadow-xl relative overflow-hidden">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 relative z-10">
                    <div className="flex items-center gap-4">
                      <div className="w-16 h-16 rounded-2xl bg-amber-500/20 border border-amber-500/30 flex items-center justify-center text-amber-400 shrink-0 shadow-lg">
                        <Crown className="w-8 h-8" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-xl sm:text-2xl font-black text-white">
                            {profile?.membershipPlan || activeSubscription?.planName || 'VIP Producer Tier'}
                          </h3>
                          <span className="px-2.5 py-0.5 rounded-full text-xs font-bold uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Active Pass
                          </span>
                        </div>
                        <p className="text-surface-300 text-xs sm:text-sm mt-1">
                          Billing rate: <strong className="text-white">${activeSubscription?.amount || 49}/{activeSubscription?.interval || 'month'}</strong> • Next renewal: {activeSubscription?.nextBillingDate || 'Auto-renews'}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={handleOpenCustomerPortal}
                      disabled={openingPortal}
                      className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-black font-extrabold text-xs transition-all shadow-lg shrink-0 cursor-pointer flex items-center gap-2 disabled:opacity-50"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>{openingPortal ? 'Loading...' : 'Manage in Stripe Portal'}</span>
                    </button>
                  </div>

                  {/* Active Perks Grid */}
                  <div className="pt-4 border-t border-surface-800/80 grid grid-cols-1 sm:grid-cols-3 gap-3 relative z-10 text-xs">
                    <div className="p-3 bg-surface-950/70 border border-surface-800/80 rounded-xl space-y-1">
                      <span className="text-amber-400 font-bold block flex items-center gap-1.5">
                        <Sparkles className="w-3.5 h-3.5" /> Exclusive Member Discounts
                      </span>
                      <p className="text-surface-400">Save on recording sessions, audio engineering, and custom AI creations.</p>
                    </div>
                    <div className="p-3 bg-surface-950/70 border border-surface-800/80 rounded-xl space-y-1">
                      <span className="text-sky-400 font-bold block flex items-center gap-1.5">
                        <CheckCircle className="w-3.5 h-3.5" /> VIP Audio Vault Access
                      </span>
                      <p className="text-surface-400">Unlimited streaming and access to exclusive multi-tracks and stems.</p>
                    </div>
                    <div className="p-3 bg-surface-950/70 border border-surface-800/80 rounded-xl space-y-1">
                      <span className="text-emerald-400 font-bold block flex items-center gap-1.5">
                        <Shield className="w-3.5 h-3.5" /> Zero Deposit Booking
                      </span>
                      <p className="text-surface-400">Skip standard security deposits on calendar reservations.</p>
                    </div>
                  </div>
                </div>
              ) : (
                /* Available Plans Selection Grid */
                <div className="space-y-6">
                  <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 text-center space-y-2">
                    <h3 className="text-lg font-bold text-white">Select a VIP Plan to Activate</h3>
                    <p className="text-xs text-surface-400 max-w-lg mx-auto">
                      All subscriptions run on automated Stripe recurring billing with 256-bit encryption. You can cancel or switch tiers anytime in your portal.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {(membershipPlans.length > 0 ? membershipPlans : [
                      {
                        id: 'vip_producer_default',
                        name: 'VIP Producer Club Pass',
                        price: 49,
                        interval: 'month',
                        description: 'Full monthly VIP access, discounts on in-studio recording, and unlimited audio vault playback.',
                        features: ['15% off Studio Bookings', 'Exclusive Audio Stems Access', 'Priority Support', 'No Booking Deposit']
                      },
                      {
                        id: 'vip_annual_default',
                        name: 'VIP Annual All-Access',
                        price: 499,
                        interval: 'year',
                        description: 'Best value! 1 full year of VIP privileges, free stem downloads, and VIP event invitations.',
                        features: ['20% off All Services', 'Full Audio Vault Catalog', '1 Free 2-Hour Vocal Comping Session', 'VIP Event Passes']
                      }
                    ]).map((plan) => (
                      <div
                        key={plan.id}
                        className="bg-surface-900 border border-surface-800 rounded-3xl p-6 flex flex-col justify-between space-y-6 shadow-xl hover:border-amber-500/40 transition-all group"
                      >
                        <div className="space-y-4">
                          <div className="flex justify-between items-start">
                            <div>
                              <span className="text-[10px] uppercase font-bold text-amber-400 tracking-wider">Membership Tier</span>
                              <h4 className="text-xl font-bold text-white mt-0.5">{plan.name}</h4>
                            </div>
                            <div className="text-right">
                              <span className="text-2xl font-black text-emerald-400">${plan.price}</span>
                              <span className="text-xs text-surface-400 font-normal">/{plan.interval}</span>
                            </div>
                          </div>

                          <p className="text-xs text-surface-300 leading-relaxed">
                            {plan.description || 'Access to exclusive member perks and booking discounts.'}
                          </p>

                          <div className="pt-2 border-t border-surface-800 space-y-2 text-xs">
                            <span className="text-surface-400 font-bold block uppercase text-[10px]">What's Included:</span>
                            {(plan.features || ['Full Member Access', 'Exclusive Discounts', 'Priority Booking']).map((feat: string, idx: number) => (
                              <div key={idx} className="flex items-center gap-2 text-surface-200">
                                <CheckCircle className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                <span>{feat}</span>
                              </div>
                            ))}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={subscribingPlanId === plan.id}
                          onClick={() => handleSubscribe(plan)}
                          className="w-full py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs rounded-xl transition-all shadow-lg flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>
                            {subscribingPlanId === plan.id ? 'Redirecting to Stripe...' : `Join for $${plan.price}/${plan.interval}`}
                          </span>
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          
          {/* Digital Media & Drops Tab */}
          {isD2CEnabled && activeTab === 'media' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-surface-900 border border-surface-800 p-6 rounded-2xl shadow-xl">
                <div>
                  <h2 className="text-2xl font-bold text-white flex items-center gap-2">
                    <Play className="w-6 h-6 text-rose-400" />
                    Digital Media Drops & Gated Content
                  </h2>
                  <p className="text-surface-400 text-xs mt-1">
                    Stream video masterclasses, listen to lossless audio stems, and download lifetime assets unlocked on your account.
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <a
                    href="/media"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-rose-500 hover:bg-rose-400 text-surface-950 font-bold rounded-xl text-xs transition-all shadow-md shadow-rose-500/20 flex items-center gap-1.5"
                  >
                    <span>Browse Public Catalog</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* Status Banner */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-surface-900 border border-surface-800 rounded-2xl">
                  <span className="text-xs font-mono text-surface-400 block mb-1">VIP Membership Status</span>
                  {profile?.isMember ? (
                    <span className="text-emerald-400 font-bold flex items-center gap-1.5 text-sm">
                      <Crown className="w-4 h-4 text-amber-400" /> Active Member ({profile.membershipPlan || 'VIP Pass'})
                    </span>
                  ) : (
                    <span className="text-surface-400 text-sm">Standard Account</span>
                  )}
                </div>

                <div className="p-4 bg-surface-900 border border-surface-800 rounded-2xl">
                  <span className="text-xs font-mono text-surface-400 block mb-1">Lifetime Drops Unlocked</span>
                  <span className="text-2xl font-black text-white">
                    {(profile?.unlockedDrops || []).length}
                  </span>
                </div>

                <div className="p-4 bg-surface-900 border border-surface-800 rounded-2xl">
                  <span className="text-xs font-mono text-surface-400 block mb-1">Total Catalog Drops</span>
                  <span className="text-2xl font-black text-rose-400">
                    {portalD2CItems.length}
                  </span>
                </div>
              </div>

              {/* Media Drops Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {portalD2CItems.length === 0 ? (
                  <div className="col-span-full p-12 text-center bg-surface-900 rounded-2xl border border-surface-800 text-surface-400">
                    No digital media drops published yet. Check back soon!
                  </div>
                ) : (
                  portalD2CItems.map(item => {
                    const isUnlockedLifetime = (profile?.unlockedDrops || []).includes(item.id);
                    const isMemberUnlocked = profile?.isMember && (
                      item.accessTier === 'member_only' || 
                      item.accessTier === 'hybrid' || 
                      (!item.allowedPlanIds || item.allowedPlanIds.length === 0 || item.allowedPlanIds.includes(profile?.membershipPlanId))
                    );
                    const isFree = item.accessTier === 'free' || item.accessTier === 'lead_capture';
                    const canAccess = isUnlockedLifetime || isMemberUnlocked || isFree;

                    return (
                      <div key={item.id} className="bg-surface-900 border border-surface-800 rounded-2xl overflow-hidden shadow-lg flex flex-col justify-between">
                        <div className="relative aspect-video w-full bg-surface-950">
                          <img 
                            src={item.thumbnail || 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80'} 
                            alt={item.title} 
                            className="w-full h-full object-cover" 
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-surface-950/80 to-transparent"></div>
                          
                          <div className="absolute top-2 left-2">
                            <span className="px-2 py-0.5 rounded-full bg-surface-900/80 text-[10px] font-bold text-surface-200 capitalize">
                              {item.type}
                            </span>
                          </div>

                          <div className="absolute top-2 right-2">
                            {canAccess ? (
                              <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold flex items-center gap-1">
                                <CheckCircle className="w-3 h-3" /> Unlocked
                              </span>
                            ) : (
                              <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 text-[10px] font-bold">
                                ${item.price || 0}
                              </span>
                            )}
                          </div>

                          {canAccess && (
                            <button
                              type="button"
                              onClick={() => setSelectedPortalMedia(item)}
                              className="absolute inset-0 m-auto w-10 h-10 rounded-full bg-rose-500 text-white flex items-center justify-center shadow-xl cursor-pointer hover:scale-110 transition-transform"
                            >
                              <Play className="w-4 h-4 fill-current ml-0.5" />
                            </button>
                          )}
                        </div>

                        <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                          <div>
                            <span className="text-[10px] font-mono uppercase text-rose-400 block">{item.category || 'Media'}</span>
                            <h4 className="font-bold text-sm text-surface-100 line-clamp-1">{item.title}</h4>
                            <p className="text-xs text-surface-400 line-clamp-2 mt-1">{item.desc}</p>
                          </div>

                          <div className="pt-2 border-t border-surface-800 flex items-center justify-between">
                            <span className="text-[11px] font-mono text-surface-500">{item.duration || 'Full Access'}</span>
                            {canAccess ? (
                              <button
                                type="button"
                                onClick={() => setSelectedPortalMedia(item)}
                                className="px-3 py-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 text-xs font-bold transition-colors cursor-pointer"
                              >
                                View / Play
                              </button>
                            ) : (
                              <a
                                href={`/media?drop=${item.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold transition-colors"
                              >
                                Unlock Drop
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Portal Media Player Modal */}
              {selectedPortalMedia && (
                <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
                  <div className="bg-surface-900 border border-surface-800 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl p-6 space-y-4">
                    <div className="flex items-center justify-between border-b border-surface-800 pb-3">
                      <h3 className="font-bold text-white text-base truncate">{selectedPortalMedia.title}</h3>
                      <button onClick={() => setSelectedPortalMedia(null)} className="text-surface-400 hover:text-white">
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    {selectedPortalMedia.type === 'video' && (
                      <div className="aspect-video w-full rounded-2xl bg-black overflow-hidden flex items-center justify-center">
                        {selectedPortalMedia.url.includes('youtube.com') || selectedPortalMedia.url.includes('youtu.be') ? (
                          <iframe 
                            className="w-full h-full"
                            src={selectedPortalMedia.url.replace('watch?v=', 'embed/')} 
                            title={selectedPortalMedia.title} 
                            allowFullScreen 
                          />
                        ) : (
                          <video controls autoPlay className="w-full h-full object-contain" src={selectedPortalMedia.url} />
                        )}
                      </div>
                    )}

                    {selectedPortalMedia.type === 'audio' && (
                      <div className="p-8 bg-surface-950 rounded-2xl border border-surface-800 text-center space-y-4">
                        <Music className="w-12 h-12 text-violet-400 mx-auto" />
                        <h4 className="text-base font-bold text-white">{selectedPortalMedia.title}</h4>
                        <audio controls autoPlay className="w-full" src={selectedPortalMedia.url} />
                      </div>
                    )}

                    {(selectedPortalMedia.type === 'download' || selectedPortalMedia.type === 'course' || selectedPortalMedia.type === 'license' || selectedPortalMedia.type === 'art') && (
                      <div className="p-8 bg-surface-950 rounded-2xl border border-surface-800 text-center space-y-4">
                        <Download className="w-12 h-12 text-cyan-400 mx-auto" />
                        <h4 className="text-base font-bold text-white">{selectedPortalMedia.title}</h4>
                        <p className="text-xs text-surface-400 max-w-md mx-auto">{selectedPortalMedia.desc}</p>
                        <a
                          href={selectedPortalMedia.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 px-6 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-bold rounded-xl text-xs transition-all"
                        >
                          <Download className="w-4 h-4" /> Download / Access Asset
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}


          {activeTab === 'security' && (
            <div className="space-y-6 animate-fade-in">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-bold text-surface-50">Profile & Account Settings</h2>
                  <p className="text-xs text-surface-400 mt-0.5">Manage your personal contact information, mailing address, username, and login methods.</p>
                </div>
              </div>

              {/* Relationship Milestones Card */}
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-5 shadow-lg">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="flex items-center gap-3 p-3 bg-surface-950/70 rounded-2xl border border-surface-800">
                    <div className="w-10 h-10 rounded-xl bg-primary-500/10 border border-primary-500/20 flex items-center justify-center text-primary-400 shrink-0">
                      <Calendar className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-surface-400 uppercase tracking-wider">Connected With Us</p>
                      <p className="text-sm font-bold text-surface-100 truncate">
                        {formatConnectedDate(profile?.connectedAt || profile?.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-3 bg-surface-950/70 rounded-2xl border border-surface-800">
                    <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
                      <Shield className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-surface-400 uppercase tracking-wider">Portal Member Since</p>
                      <p className="text-sm font-bold text-surface-100 truncate">
                        {formatConnectedDate(user?.metadata?.creationTime || profile?.accountCreatedAt || profile?.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 p-3 bg-surface-950/70 rounded-2xl border border-surface-800">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400 shrink-0">
                      <Star className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-semibold text-surface-400 uppercase tracking-wider">Loyalty Rewards</p>
                      <p className="text-sm font-bold text-amber-400 truncate">
                        {profile?.loyaltyPoints || 0} pts (${(profile?.totalSpent || 0).toFixed(2)} spent)
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Comprehensive Profile & Address Details Card */}
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-5">
                <div className="flex items-center justify-between pb-3 border-b border-surface-800">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-lg bg-primary-500/15 text-primary-400 flex items-center justify-center">
                      <User className="w-4 h-4" />
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-surface-100">Personal & Contact Details</h3>
                      <p className="text-xs text-surface-400">Keep your billing address and contact phone updated for order fulfillment and communications.</p>
                    </div>
                  </div>
                </div>

                {profileSuccessMsg && (
                  <div className="p-3.5 bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 rounded-xl text-xs font-semibold flex items-center gap-2 animate-in fade-in duration-200">
                    <Check className="w-4 h-4 text-emerald-400" />
                    <span>{profileSuccessMsg}</span>
                  </div>
                )}

                <form onSubmit={handleSaveProfileDetails} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5">First Name *</label>
                      <input
                        type="text"
                        required
                        value={profileForm.firstName}
                        onChange={(e) => setProfileForm({ ...profileForm, firstName: e.target.value })}
                        placeholder="Alex"
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5">Last Name</label>
                      <input
                        type="text"
                        value={profileForm.lastName}
                        onChange={(e) => setProfileForm({ ...profileForm, lastName: e.target.value })}
                        placeholder="Smith"
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                      <Smartphone className="w-3.5 h-3.5 text-primary-400" />
                      <span>Phone Number</span>
                    </label>
                    <input
                      type="tel"
                      value={profileForm.phone}
                      onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })}
                      placeholder="+1 (555) 000-0000"
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                        <Building2 className="w-3.5 h-3.5 text-primary-400" />
                        <span>Company / Organization</span>
                      </label>
                      <input
                        type="text"
                        value={profileForm.company}
                        onChange={(e) => setProfileForm({ ...profileForm, company: e.target.value })}
                        placeholder="Business or Brand Name"
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5 flex items-center gap-1.5">
                        <User className="w-3.5 h-3.5 text-primary-400" />
                        <span>Job Title / Role</span>
                      </label>
                      <input
                        type="text"
                        value={profileForm.title}
                        onChange={(e) => setProfileForm({ ...profileForm, title: e.target.value })}
                        placeholder="e.g. CEO, Founder, Director"
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-surface-800/60 space-y-3">
                    <label className="block text-xs font-semibold text-surface-400 uppercase tracking-wider flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-primary-400" />
                      <span>Address & Location Details</span>
                    </label>

                    <div>
                      <label className="block text-xs text-surface-400 mb-1">Street Address</label>
                      <AddressAutocompleteInput
                        value={profileForm.address}
                        onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })}
                        onAddressSelect={(parsed) => {
                          setProfileForm(prev => ({
                            ...prev,
                            address: parsed.street || parsed.fullAddress,
                            city: parsed.city || prev.city,
                            state: parsed.state || prev.state,
                            zip: parsed.zip || prev.zip,
                          }));
                        }}
                        placeholder="123 Main St, Suite 400"
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl py-2.5 text-sm text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs text-surface-400 mb-1">City</label>
                        <input
                          type="text"
                          value={profileForm.city}
                          onChange={(e) => setProfileForm({ ...profileForm, city: e.target.value })}
                          placeholder="Newark"
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2 text-sm text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-surface-400 mb-1">State</label>
                        <input
                          type="text"
                          value={profileForm.state}
                          onChange={(e) => setProfileForm({ ...profileForm, state: e.target.value })}
                          placeholder="NJ"
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2 text-sm text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                        />
                      </div>
                      <div>
                        <label className="block text-xs text-surface-400 mb-1">ZIP Code</label>
                        <input
                          type="text"
                          value={profileForm.zip}
                          onChange={(e) => setProfileForm({ ...profileForm, zip: e.target.value })}
                          placeholder="07102"
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3.5 py-2 text-sm text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                        />
                      </div>
                    </div>
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="submit"
                      disabled={isSavingProfile}
                      className="px-6 py-2.5 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold text-xs uppercase tracking-wider rounded-xl transition-all shadow-md flex items-center gap-2 disabled:opacity-50"
                    >
                      {isSavingProfile ? (
                        <>
                          <div className="w-4 h-4 border-2 border-surface-950/30 border-t-surface-950 rounded-full animate-spin" />
                          <span>Saving Profile...</span>
                        </>
                      ) : (
                        <>
                          <Save className="w-4 h-4" />
                          <span>Save Profile Details</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              </div>

              {/* Username & Public Identity */}
              <div className="bg-surface-900 border border-surface-800 p-6 rounded-3xl flex flex-col gap-4 shadow-xl">
                <div>
                  <h3 className="text-base font-bold text-surface-100 mb-1">Unique Username</h3>
                  <p className="text-xs text-surface-400 mb-3">Your custom handle for your client portal link and receipts.</p>
                  <div className="flex gap-3">
                    <div className="relative flex-1">
                      <span className="absolute left-4 top-2 text-surface-500">@</span>
                      <input
                        type="text"
                        value={editUsername}
                        onChange={(e) => setEditUsername(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').toLowerCase())}
                        placeholder="cooluser123"
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl pl-9 pr-4 py-2 text-sm text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                      />
                    </div>
                    <button
                      onClick={handleUpdateUsername}
                      disabled={isUpdatingUsername || editUsername === profile?.username}
                      className="bg-primary-500 hover:bg-primary-400 text-surface-950 px-6 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-colors disabled:opacity-50"
                    >
                      {isUpdatingUsername ? 'Saving...' : 'Save'}
                    </button>
                  </div>
                </div>
              </div>

              <h2 className="text-2xl font-bold mt-10">Account Linking</h2>
              <p className="text-surface-400 max-w-2xl">
                Link multiple login methods to your account so you can sign in easily without losing your loyalty points.
              </p>

              {linkError && (
                <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-4 rounded-xl text-sm">
                  {linkError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-surface-900 border border-surface-800 p-6 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center">
                      <img src="https://www.svgrepo.com/show/475656/google-color.svg" className="w-5 h-5" alt="Google" />
                    </div>
                    <div>
                      <p className="font-medium">Google Account</p>
                      <p className="text-sm text-surface-400">{hasGoogle ? 'Linked' : 'Not linked'}</p>
                    </div>
                  </div>
                  {hasGoogle ? (
                    <CheckCircle className="w-6 h-6 text-primary-500" />
                  ) : (
                    <button onClick={handleLinkGoogle} disabled={isLinking} className="text-sm bg-surface-800 hover:bg-surface-700 px-4 py-2 rounded-lg transition-colors">
                      Link
                    </button>
                  )}
                </div>

                <div className="bg-surface-900 border border-surface-800 p-6 rounded-2xl flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-surface-800 flex items-center justify-center text-surface-200">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-medium">Email / Password</p>
                      <p className="text-sm text-surface-400">{hasPassword ? 'Linked' : 'Not linked'}</p>
                    </div>
                  </div>
                  {hasPassword ? (
                    <CheckCircle className="w-6 h-6 text-primary-500" />
                  ) : (
                    <button onClick={() => setShowEmailLink(!showEmailLink)} disabled={isLinking} className="text-sm bg-surface-800 hover:bg-surface-700 px-4 py-2 rounded-lg transition-colors">
                      Link
                    </button>
                  )}
                </div>
                {showEmailLink && !hasPassword && (
                  <form onSubmit={handleLinkEmail} className="bg-surface-800/50 border border-surface-700 p-4 rounded-xl mt-2 space-y-3 animate-fade-in md:col-span-2">
                    <p className="text-sm text-surface-300">Enter an email and password to link to this account.</p>
                    <div className="flex flex-col sm:flex-row gap-3">
                      <input
                        type="email"
                        placeholder="Email Address"
                        value={linkEmail}
                        onChange={(e) => setLinkEmail(e.target.value)}
                        className="flex-1 bg-surface-900 border border-surface-700 rounded-lg px-4 py-2 focus:outline-none focus:border-primary-500 transition-colors"
                        required
                      />
                      <input
                        type="password"
                        placeholder="Password"
                        value={linkPassword}
                        onChange={(e) => setLinkPassword(e.target.value)}
                        className="flex-1 bg-surface-900 border border-surface-700 rounded-lg px-4 py-2 focus:outline-none focus:border-primary-500 transition-colors"
                        required
                      />
                      <button
                        type="submit"
                        disabled={isLinking || !linkEmail || !linkPassword}
                        className="bg-primary-500 hover:bg-primary-400 text-surface-950 px-6 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
                      >
                        {isLinking ? 'Linking...' : 'Link Email'}
                      </button>
                    </div>
                  </form>
                )}

                <div className="bg-surface-900 border border-surface-800 p-6 rounded-2xl flex items-center justify-between md:col-span-2">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-surface-800 flex items-center justify-center text-surface-200">
                      <Smartphone className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="font-medium">Phone Number</p>
                      {profile?.phone ? (
                        <div className="flex items-center gap-2 mt-0.5">
                          <p className="text-sm text-surface-300 font-medium">{profile.phone}</p>
                          {!hasPhone && (
                            <span className="text-[10px] uppercase font-bold bg-amber-500/10 text-amber-500 px-2 py-0.5 rounded-full border border-amber-500/30 animate-pulse shadow-[0_0_10px_rgba(245,158,11,0.2)]">
                              Not Linked
                            </span>
                          )}
                        </div>
                      ) : (
                        <p className="text-sm text-surface-400">Not linked</p>
                      )}
                    </div>
                  </div>
                  {hasPhone ? (
                    <CheckCircle className="w-6 h-6 text-primary-500" />
                  ) : (
                    <button onClick={() => setShowPhoneLink(!showPhoneLink)} disabled={isLinking} className="text-sm bg-surface-800 hover:bg-surface-700 px-4 py-2 rounded-lg transition-colors">
                      Link
                    </button>
                  )}
                </div>
                {showPhoneLink && !hasPhone && (
                  <div className="bg-surface-800/50 border border-surface-700 p-4 rounded-xl mt-2 space-y-3 animate-fade-in md:col-span-2">
                    <p className="text-sm text-surface-300">Link a phone number to sign in via SMS.</p>
                    <div id="link-recaptcha-container"></div>
                    
                    {!confirmationResult ? (
                      <form onSubmit={handleSendPhoneLinkCode} className="flex flex-col sm:flex-row gap-3">
                        <input
                          type="tel"
                          placeholder="Phone Number (e.g. 555-0199)"
                          value={linkPhone}
                          onChange={(e) => setLinkPhone(e.target.value)}
                          className="flex-1 bg-surface-900 border border-surface-700 rounded-lg px-4 py-2 focus:outline-none focus:border-primary-500 transition-colors"
                          required
                        />
                        <button
                          type="submit"
                          disabled={isLinking || !linkPhone}
                          className="bg-primary-500 hover:bg-primary-400 text-surface-950 px-6 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
                        >
                          {isLinking ? 'Sending...' : 'Send SMS Code'}
                        </button>
                      </form>
                    ) : (
                      <form onSubmit={handleVerifyPhoneLinkCode} className="flex flex-col sm:flex-row gap-3">
                        <input
                          type="text"
                          placeholder="6-Digit SMS Code"
                          value={linkOtp}
                          onChange={(e) => setLinkOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                          className="flex-1 bg-surface-900 border border-surface-700 rounded-lg px-4 py-2 focus:outline-none focus:border-primary-500 transition-colors tracking-widest font-mono"
                          required
                        />
                        <button
                          type="submit"
                          disabled={isLinking || linkOtp.length !== 6}
                          className="bg-primary-500 hover:bg-primary-400 text-surface-950 px-6 py-2 rounded-lg font-medium transition-colors disabled:opacity-50"
                        >
                          {isLinking ? 'Verifying...' : 'Verify & Link'}
                        </button>
                      </form>
                    )}
                  </div>
                )}
              </div>
              
              <h3 className="text-xl font-bold mt-10">Preferences</h3>
              <div className="bg-surface-900 border border-surface-800 p-6 rounded-2xl flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary-500/10 flex items-center justify-center text-primary-500 border border-primary-500/20">
                    <Ticket className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-medium">Newsletter & Offers</p>
                    <p className="text-sm text-surface-400">Receive updates and exclusive discounts.</p>
                  </div>
                </div>
                <button
                  onClick={toggleSubscription}
                  disabled={isUpdatingSub || !user?.email}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    isSubscribed ? 'bg-primary-500' : 'bg-surface-600'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      isSubscribed ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>

              <div className="bg-surface-900 border border-surface-800 p-6 rounded-2xl flex items-center justify-between mt-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary-500/10 flex items-center justify-center text-primary-500 border border-primary-500/20">
                    <Smartphone className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="font-medium">SMS Updates & Alerts</p>
                    <p className="text-sm text-surface-400">Receive order updates and exclusive offers via text.</p>
                  </div>
                </div>
                <button
                  onClick={() => handleSmsOptIn(!profile?.smsOptIn)}
                  disabled={isSubmittingInfo}
                  className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                    profile?.smsOptIn ? 'bg-primary-500' : 'bg-surface-600'
                  }`}
                >
                  <span
                    className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                      profile?.smsOptIn ? 'translate-x-6' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
            </div>
          )}

          {/* Footer with Terms & Privacy Policy */}
          <footer className="pt-8 pb-4 text-center text-xs text-surface-500 border-t border-surface-800/60 mt-12 flex flex-col sm:flex-row items-center justify-between gap-3">
            <p>© {new Date().getFullYear()} Seventy One Services LLC. All rights reserved.</p>
            <div className="flex items-center gap-4 text-surface-400">
              <Link to="/terms" className="hover:text-primary-400 transition-colors">Terms of Service &amp; SOW</Link>
              <Link to="/terms#privacy" className="hover:text-primary-400 transition-colors">Privacy Policy</Link>
              <Link to="/" className="hover:text-primary-400 transition-colors">Main Site</Link>
            </div>
          </footer>
        </div>
      </div>

      {/* QR Code Modal */}
      {selectedQr && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white p-8 rounded-3xl relative max-w-sm w-full shadow-2xl">
            <button onClick={() => setSelectedQr(null)} className="absolute top-4 right-4 text-gray-400 hover:text-gray-600">
              <X className="w-6 h-6" />
            </button>
            <h3 className="text-xl font-bold text-gray-900 mb-6 text-center">Your Ticket QR</h3>
            <img src={selectedQr} alt="QR Code" className="w-full h-auto" />
            <p className="text-center text-gray-500 mt-6 text-sm">Present this code at the entrance</p>
          </div>
        </div>
      )}

      {/* Photo Modal */}
      {selectedPhoto && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="relative max-w-4xl w-full">
            <button
              onClick={() => setSelectedPhoto(null)}
              className="absolute -top-12 right-0 text-white hover:text-surface-300 transition-colors"
            >
              <X className="w-8 h-8" />
            </button>
            <img 
              src={selectedPhoto} 
              alt="Photo full size" 
              className="w-full h-auto max-h-[85vh] object-contain rounded-lg"
            />
          </div>
        </div>
      )}

      {/* Missing Info Prompt Modal */}
      {showMissingInfo && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-surface-900 border border-surface-800 p-8 rounded-3xl relative max-w-md w-full shadow-2xl">
            {missingInfoStep !== 'smsOptIn' && (
              <button
                onClick={() => setShowMissingInfo(false)}
                className="absolute top-4 right-4 text-surface-400 hover:text-white transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            )}

            {missingInfoStep === 'email' && (
              <div>
                <h3 className="text-2xl font-bold mb-2">Action Required</h3>
                <p className="text-surface-400 mb-6">Please provide an email address to secure your account and ensure you don't lose your data.</p>
                
                {infoError && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg text-sm mb-4">
                    {infoError}
                  </div>
                )}
                
                <form onSubmit={handleSubmitMissingEmail}>
                  <input
                    type="email"
                    placeholder="Enter your email"
                    value={missingEmailInput}
                    onChange={(e) => setMissingEmailInput(e.target.value)}
                    className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-3 focus:outline-none focus:border-primary-500 transition-colors mb-4"
                    required
                  />
                  <button
                    type="submit"
                    disabled={isSubmittingInfo || !missingEmailInput}
                    className="w-full bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold py-3 rounded-lg transition-colors disabled:opacity-50"
                  >
                    {isSubmittingInfo ? 'Saving...' : 'Save Email'}
                  </button>
                </form>
              </div>
            )}

            {missingInfoStep === 'smsOptIn' && (
              <div>
                <h3 className="text-2xl font-bold mb-2">SMS Updates</h3>
                <p className="text-surface-400 mb-6">Would you like to receive order updates and exclusive offers via text message? You will not be spammed.</p>
                
                {infoError && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg text-sm mb-4">
                    {infoError}
                  </div>
                )}
                
                <div className="flex gap-3">
                  <button
                    onClick={() => handleSmsOptIn(true)}
                    disabled={isSubmittingInfo}
                    className="flex-1 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold py-3 rounded-lg transition-colors disabled:opacity-50"
                  >
                    Yes, Opt-In
                  </button>
                  <button
                    onClick={() => handleSmsOptIn(false)}
                    disabled={isSubmittingInfo}
                    className="flex-1 bg-surface-800 hover:bg-surface-700 text-white font-medium py-3 rounded-lg transition-colors disabled:opacity-50 border border-surface-700"
                  >
                    No Thanks
                  </button>
                </div>
              </div>
            )}

            {missingInfoStep === 'phone' && (
              <div>
                <h3 className="text-2xl font-bold mb-2">Phone Number</h3>
                <p className="text-surface-400 mb-6">Please enter your mobile number to receive SMS updates.</p>
                
                {infoError && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-400 p-3 rounded-lg text-sm mb-4">
                    {infoError}
                  </div>
                )}
                
                <div id="modal-recaptcha-container"></div>

                {!confirmationResult ? (
                  <div className="space-y-4">
                    <input
                      type="tel"
                      placeholder="Phone Number (e.g. 555-0199)"
                      value={missingPhoneInput}
                      onChange={(e) => setMissingPhoneInput(e.target.value)}
                      className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-3 focus:outline-none focus:border-primary-500 transition-colors"
                      required
                    />
                    <div className="flex flex-col gap-2 pt-2">
                      <button
                        onClick={handleSendModalPhoneLinkCode}
                        disabled={isSubmittingInfo || !missingPhoneInput}
                        className="w-full bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold py-3 rounded-lg transition-colors disabled:opacity-50"
                      >
                        {isSubmittingInfo ? 'Processing...' : 'Verify & Link for Login'}
                      </button>
                      <button
                        onClick={handleSubmitMissingPhone}
                        disabled={isSubmittingInfo || !missingPhoneInput}
                        className="w-full bg-surface-800 hover:bg-surface-700 text-surface-200 font-medium py-3 rounded-lg transition-colors disabled:opacity-50"
                      >
                        Save Number Only
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleVerifyModalPhoneLinkCode}>
                    <p className="text-sm text-surface-300 mb-4">Enter the 6-digit code sent to {missingPhoneInput}</p>
                    <input
                      type="text"
                      placeholder="6-Digit SMS Code"
                      value={linkOtp}
                      onChange={(e) => setLinkOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                      className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-3 focus:outline-none focus:border-primary-500 transition-colors tracking-widest font-mono mb-4"
                      required
                    />
                    <button
                      type="submit"
                      disabled={isSubmittingInfo || linkOtp.length !== 6}
                      className="w-full bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold py-3 rounded-lg transition-colors disabled:opacity-50"
                    >
                      {isSubmittingInfo ? 'Verifying...' : 'Verify & Link'}
                    </button>
                  </form>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Itemized & Printable Invoice Modal */}
      {selectedInvoice && (() => {
        const isModalClassified = isClassifiedInvoice(selectedInvoice);
        const total = Number(selectedInvoice.totalAmount ?? selectedInvoice.total ?? 0);
        const paid = Number(selectedInvoice.paidAmount ?? 0);
        const balance = Math.max(0, total - paid);
        const discount = Number(selectedInvoice.discountAmount ?? selectedInvoice.discount ?? 0);
        const isPaid = selectedInvoice.status === 'paid' || balance <= 0;
        const plan = selectedInvoice.paymentPlan;
        const hasPlan = isModalClassified && Boolean(plan?.enabled);
        const planFrequency = plan?.frequency || 'monthly';

        // Payment plan steps for classified invoices
        const dp = Number(plan?.downPayment || 0);
        const instCount = Math.max(1, Number(plan?.installmentsCount || 3));
        const instAmount = Number(plan?.installmentAmount || ((total - dp) / instCount));
        const rawSteps: any[] = Array.isArray(plan?.schedule) && plan.schedule.length > 0
          ? plan.schedule
          : (hasPlan ? (() => {
              const steps = [];
              if (dp > 0) {
                steps.push({
                  step: 1,
                  title: 'Initial Deposit / Down Payment',
                  dueDate: selectedInvoice.dueDate || 'Upon Receipt',
                  amount: dp,
                  status: (paid >= dp - 0.01) ? 'paid' : 'pending'
                });
              }
              for (let i = 0; i < instCount; i++) {
                steps.push({
                  step: (dp > 0 ? 2 : 1) + i,
                  title: `Installment #${i + 1}`,
                  dueDate: `Scheduled (${planFrequency})`,
                  amount: instAmount,
                  status: 'pending'
                });
              }
              return steps;
            })() : []);

        let cum = 0;
        const modalSchedule = rawSteps.map((s) => {
          const sAmt = Number(s.amount || 0);
          cum += sAmt;
          const isStepPaid = s.status === 'paid' || (paid >= cum - 0.05);
          return { ...s, amount: sAmt, isPaid: isStepPaid };
        });

        const displayNotes = !isModalClassified
          ? cleanCustomerScopeNotes(selectedInvoice.notes)
          : formatDynamicTerms(selectedInvoice.notes, { total, deposit: selectedInvoice.depositAmount, plan: selectedInvoice.paymentPlan });

        return (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-surface-900 border border-surface-800 rounded-3xl max-w-2xl w-full p-6 sm:p-8 space-y-6 shadow-2xl relative my-8 print:m-0 print:p-8 print:border-none print:shadow-none print:bg-white print:text-black">
              {/* Header Actions */}
              <div className="flex items-center justify-between border-b border-surface-800 pb-4 print:hidden">
                <div className="flex items-center gap-2">
                  <Receipt className="w-5 h-5 text-sky-400" />
                  <span className="font-bold text-sm text-surface-200">
                    {isModalClassified ? 'Official Invoice' : 'Implementation Scope & Estimate Request'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => window.print()}
                    className="px-3.5 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer border border-surface-700"
                  >
                    <Printer className="w-3.5 h-3.5 text-primary-400" />
                    <span>{isModalClassified ? 'Print Receipt' : 'Print Scope Document'}</span>
                  </button>
                  <button
                    onClick={() => setSelectedInvoice(null)}
                    className="w-8 h-8 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-400 hover:text-white flex items-center justify-center transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Document Header */}
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <h3 className="text-2xl font-black text-white print:text-black">{siteConfig.name || 'Personal Hub'}</h3>
                  <p className="text-xs text-surface-400 print:text-gray-600 mt-1">
                    {isModalClassified ? 'Official Client Portal Billing Record' : 'Official Project Scope & Estimate Inquiry'}
                  </p>
                  <div className="mt-3 text-xs text-surface-300 print:text-gray-700 space-y-0.5">
                    <p><span className="text-surface-500 print:text-gray-500">Record ID:</span> #{selectedInvoice.id}</p>
                    <p><span className="text-surface-500 print:text-gray-500">Date:</span> {formatConnectedDate(selectedInvoice.createdAt || selectedInvoice.date)}</p>
                    {isModalClassified && selectedInvoice.dueDate && (
                      <p><span className="text-surface-500 print:text-gray-500">Due Date:</span> {formatConnectedDate(selectedInvoice.dueDate)}</p>
                    )}
                  </div>
                </div>

                <div className="text-left sm:text-right">
                  <span className={`inline-block px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
                    !isModalClassified
                      ? 'bg-purple-500/10 text-purple-300 border-purple-500/30'
                      : isPaid
                      ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30'
                      : 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                  }`}>
                    {!isModalClassified ? 'Scope In Review' : selectedInvoice.status || 'Payment Due'}
                  </span>
                  <p className="text-xs text-surface-500 print:text-gray-500 mt-2">Billed / Requested For:</p>
                  <p className="text-sm font-bold text-white print:text-black">{selectedInvoice.clientName || profile?.name || 'Valued Client'}</p>
                  <p className="text-xs text-surface-400 print:text-gray-600">{selectedInvoice.clientEmail || user?.email}</p>
                  {selectedInvoice.clientPhone && (
                    <p className="text-xs text-surface-400 print:text-gray-600 font-mono">{selectedInvoice.clientPhone}</p>
                  )}
                </div>
              </div>

              {/* Line Items Table */}
              <div className="border border-surface-800 print:border-gray-300 rounded-2xl overflow-hidden">
                <table className="w-full text-left text-xs">
                  <thead className="bg-surface-950 print:bg-gray-100 text-surface-400 print:text-gray-700 uppercase font-semibold text-[10px] tracking-wider border-b border-surface-800 print:border-gray-300">
                    <tr>
                      <th className="px-4 py-3">Service / Scope Item</th>
                      <th className="px-4 py-3 text-center">Qty</th>
                      {isModalClassified ? (
                        <>
                          <th className="px-4 py-3 text-right">Price</th>
                          <th className="px-4 py-3 text-right">Total</th>
                        </>
                      ) : (
                        <th className="px-4 py-3 text-right">Scope Status</th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-800 print:divide-gray-200">
                    {(selectedInvoice.items && selectedInvoice.items.length > 0) ? (
                      selectedInvoice.items.map((item: any, i: number) => {
                        const qty = Number(item.quantity) || 1;
                        const price = Number(item.unitPrice ?? item.price ?? item.rate) || 0;
                        const lineTotal = Number(item.total) || (qty * price);
                        return (
                          <tr key={i} className="text-surface-200 print:text-gray-800">
                            <td className="px-4 py-3">
                              <span className="font-medium text-white print:text-black">{item.description || item.name || 'Service Item'}</span>
                            </td>
                            <td className="px-4 py-3 text-center text-surface-400 print:text-gray-600">{qty}</td>
                            {isModalClassified ? (
                              <>
                                <td className="px-4 py-3 text-right font-mono text-surface-400 print:text-gray-600">${price.toFixed(2)}</td>
                                <td className="px-4 py-3 text-right font-mono font-bold text-white print:text-black">${lineTotal.toFixed(2)}</td>
                              </>
                            ) : (
                              <td className="px-4 py-3 text-right font-medium text-amber-300 print:text-amber-700">
                                Pending Scope Review
                              </td>
                            )}
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={isModalClassified ? 4 : 3} className="px-4 py-6 text-center text-surface-500">
                          {selectedInvoice.description || 'Project Scope & Services'}
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Payment Plan & Installment Schedule Table (Classified Invoices Only) */}
              {hasPlan && modalSchedule.length > 0 && (
                <div className="border border-surface-800 print:border-gray-300 rounded-2xl overflow-hidden bg-surface-950/40 print:bg-transparent space-y-0">
                  <div className="px-4 py-2.5 bg-surface-950 print:bg-gray-100 border-b border-surface-800 print:border-gray-300 flex items-center justify-between">
                    <span className="font-bold text-xs text-surface-200 print:text-black flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Payment Plan & Installment Schedule</span>
                    </span>
                    <span className="text-[10px] uppercase font-bold tracking-wider text-indigo-400 print:text-indigo-800">
                      {planFrequency} Schedule
                    </span>
                  </div>
                  <table className="w-full text-left text-xs">
                    <thead className="text-surface-400 print:text-gray-700 uppercase font-semibold text-[10px] tracking-wider border-b border-surface-800 print:border-gray-300">
                      <tr>
                        <th className="px-4 py-2">Milestone / Step</th>
                        <th className="px-4 py-2">Scheduled Due Date</th>
                        <th className="px-4 py-2 text-right">Amount</th>
                        <th className="px-4 py-2 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-800 print:divide-gray-200">
                      {modalSchedule.map((step, idx) => (
                        <tr key={idx} className="text-surface-200 print:text-gray-800">
                          <td className="px-4 py-2.5 font-medium flex items-center gap-2">
                            {step.isPaid ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 text-surface-500 shrink-0" />
                            )}
                            <span>{step.title || `Installment #${idx + 1}`}</span>
                          </td>
                          <td className="px-4 py-2.5 text-surface-400 print:text-gray-600">{step.dueDate || 'Upon receipt'}</td>
                          <td className="px-4 py-2.5 text-right font-mono font-bold text-surface-100 print:text-black">
                            ${Number(step.amount).toFixed(2)}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                              step.isPaid
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            }`}>
                              {step.isPaid ? '✓ Paid' : 'Pending'}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Financial Totals & Scope Details */}
              <div className="space-y-4">
                {/* Payment Progress in Modal (Classified Invoices Only) */}
                {isModalClassified && total > 0 && (
                  <div className="bg-surface-950 print:hidden p-3.5 rounded-xl border border-surface-800 space-y-2">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-surface-300 flex items-center gap-1.5">
                        {hasPlan && <Clock className="w-3.5 h-3.5 text-indigo-400" />}
                        <span>{hasPlan ? 'Payment Plan Breakdown' : 'Payment Breakdown'}</span>
                      </span>
                      <span className="text-surface-400 font-mono">
                        {isPaid ? '100% Complete' : `${Math.round((paid / total) * 100)}% Paid`} (${paid.toFixed(2)} / ${total.toFixed(2)})
                      </span>
                    </div>
                    <div className="w-full bg-surface-900 rounded-full h-2.5 overflow-hidden border border-surface-800">
                      <div
                        className={`h-full transition-all duration-500 rounded-full ${
                          isPaid ? 'bg-emerald-500' : 'bg-gradient-to-r from-indigo-500 via-sky-500 to-emerald-400'
                        }`}
                        style={{ width: `${Math.min(100, Math.round((paid / total) * 100))}%` }}
                      />
                    </div>
                  </div>
                )}

                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pt-2">
                  <div className="space-y-2 max-w-xs text-xs text-surface-400 print:text-gray-600">
                    {displayNotes && (
                      <div className="p-3 bg-surface-950 print:bg-gray-50 rounded-xl border border-surface-800/80 print:border-gray-200">
                        <span className="font-semibold text-surface-300 print:text-gray-700 block mb-1">
                          {isModalClassified ? 'Invoice Notes & Terms:' : 'Scope Notes:'}
                        </span>
                        <p className="whitespace-pre-wrap">{displayNotes}</p>
                      </div>
                    )}
                  </div>

                  {isModalClassified ? (
                    <div className="w-full sm:w-64 space-y-2 text-xs">
                      {discount > 0 && (
                        <div className="flex justify-between text-emerald-400 print:text-emerald-700">
                          <span>Discount:</span>
                          <span className="font-mono font-semibold">-${discount.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-surface-300 print:text-gray-700">
                        <span>Invoice Total:</span>
                        <span className="font-mono font-bold text-white print:text-black">${total.toFixed(2)}</span>
                      </div>
                      {paid > 0 && (
                        <div className="flex justify-between text-emerald-400 print:text-emerald-700">
                          <span>Amount Paid:</span>
                          <span className="font-mono font-semibold">-${paid.toFixed(2)}</span>
                        </div>
                      )}
                      <div className="flex justify-between pt-2 border-t border-surface-800 print:border-gray-300 text-sm font-black">
                        <span className="text-white print:text-black">Balance Due:</span>
                        <span className={`font-mono ${isPaid ? 'text-emerald-400 print:text-emerald-700' : 'text-sky-400 print:text-sky-700'}`}>
                          ${balance.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="w-full sm:w-72 p-4 bg-surface-950 print:bg-gray-50 rounded-xl border border-surface-800 print:border-gray-200 text-right space-y-1">
                      <span className="text-[10px] uppercase font-bold text-surface-400 print:text-gray-600 tracking-wider">Classification</span>
                      <p className="font-bold text-purple-300 print:text-purple-700 text-sm">Scope Inquiry / Estimate</p>
                      <p className="text-[11px] text-surface-400 print:text-gray-500 mt-1">
                        Pricing and installment schedules will appear upon official invoice classification.
                      </p>
                    </div>
                  )}
                </div>

                {/* Modal Footer Actions */}
                <div className="flex flex-col sm:flex-row items-center justify-end gap-3 pt-4 border-t border-surface-800 print:hidden">
                  <button
                    onClick={() => setSelectedInvoice(null)}
                    className="w-full sm:w-auto px-5 py-2.5 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-xs font-semibold transition-colors cursor-pointer"
                  >
                    {isModalClassified ? 'Close Receipt' : 'Close Scope Details'}
                  </button>
                  {isModalClassified && !isPaid && (
                    <>
                      {hasPlan && (
                        <Link
                          to={`/invoice/${selectedInvoice.id}?choice=installment`}
                          className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-indigo-500 via-sky-500 to-indigo-600 hover:from-indigo-400 hover:to-sky-400 text-white font-bold rounded-xl text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>Pay Next Installment Online</span>
                        </Link>
                      )}
                      {Number(selectedInvoice.depositAmount || 0) > 0 && paid === 0 && Number(selectedInvoice.depositAmount) < balance && !hasPlan && (
                        <Link
                          to={`/invoice/${selectedInvoice.id}?choice=deposit`}
                          className="w-full sm:w-auto px-5 py-2.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-bold rounded-xl text-xs transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <CreditCard className="w-4 h-4" />
                          <span>Pay Mobilization Deposit (${Number(selectedInvoice.depositAmount).toFixed(2)})</span>
                        </Link>
                      )}
                      <Link
                        to={`/invoice/${selectedInvoice.id}${hasPlan ? '?choice=full' : ''}`}
                        className={`w-full sm:w-auto px-6 py-2.5 ${hasPlan ? 'bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700' : 'bg-sky-500 hover:bg-sky-400 text-surface-950 shadow-lg'} font-bold rounded-xl text-xs transition-all flex items-center justify-center gap-2 cursor-pointer`}
                      >
                        <CreditCard className="w-4 h-4" />
                        <span>Pay Remaining Balance (${balance.toFixed(2)})</span>
                      </Link>
                    </>
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
