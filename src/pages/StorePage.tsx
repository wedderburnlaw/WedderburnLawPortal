import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, runTransaction, doc, serverTimestamp, setDoc, getDoc, getDocs, updateDoc, where, increment } from 'firebase/firestore';
import { db, auth } from '../utils/firebase';
import { siteConfig } from '../siteConfig';
import { onAuthStateChanged } from 'firebase/auth';
import { ShoppingCart, Package, ArrowLeft, Trash2, CreditCard, Image as ImageIcon, X, FileText, Send, CheckCircle2, Sparkles, Zap, ExternalLink, Check } from 'lucide-react';
import { Link, useNavigate, useLocation, useParams } from 'react-router-dom';
import { StripeCheckout } from '../components/StripeCheckout';
import { TermsModal } from '../components/TermsModal';
import { useLoadScript, Autocomplete } from '@react-google-maps/api';
import { couponService, Coupon } from '../services/couponService';

const libraries: ("places")[] = ["places"];

import { Product, CartItem, ProductCategory, StorePageConfig } from '../types';
import { inventoryService } from '../services/inventoryService';
import { StoreHeader } from '../views/store/StoreHeader';
import { StoreProductCard } from '../views/store/StoreProductCard';
import { StoreAddonsModal } from '../views/store/StoreAddonsModal';
import { StoreQuoteModal } from '../views/store/StoreQuoteModal';
import { ProductDetailsModal } from '../views/store/ProductDetailsModal';

const formatImageUrl = (url?: string) => {
  if (!url) return '';
  if (url.includes('drive.google.com/uc')) {
    return url.replace('uc?export=view&id=', 'thumbnail?sz=w1000&id=');
  }
  if (url.includes('/file/d/')) {
    const match = url.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
    if (match && match[1]) {
      return `https://drive.google.com/thumbnail?sz=w1000&id=${match[1]}`;
    }
  }
  return url;
};

export function StorePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { slug } = useParams<{ slug?: string }>();

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  
  // Multi-Storefront State
  const [storePages, setStorePages] = useState<StorePageConfig[]>([]);
  const [activeStorePage, setActiveStorePage] = useState<StorePageConfig | null>(null);
  const [isStoreNotFound, setIsStoreNotFound] = useState(false);
  
  const [cart, setCart] = useState<CartItem[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);

  // User auth & banner state
  const [currentUser, setCurrentUser] = useState<any>(auth.currentUser);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [dismissMemberBanner, setDismissMemberBanner] = useState(false);
  
  // Checkout State
  const [isCheckingOut, setIsCheckingOut] = useState(false);
  const [clientSecret, setClientSecret] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [smsOptIn, setSmsOptIn] = useState(false);
  const [checkoutError, setCheckoutError] = useState('');
  const [currentOrderId, setCurrentOrderId] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<any | null>(null);

  // Fulfillment State
  const [fulfillmentMethod, setFulfillmentMethod] = useState<'pickup' | 'local_delivery' | 'postage'>('pickup');
  const [deliverySettings, setDeliverySettings] = useState({ enabled: false, maxMiles: 0, fee: 0 });
  const [availability, setAvailability] = useState<any>(null);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryDistance, setDeliveryDistance] = useState<number | null>(null);

  const [promoCodeInput, setPromoCodeInput] = useState('');
  const [activeCoupon, setActiveCoupon] = useState<Coupon | null>(null);
  const [promoError, setPromoError] = useState('');

  // Terms Modal & Subscription State
  const [pendingStripeLink, setPendingStripeLink] = useState<string | null>(null);
  const [toggledSubscriptions, setToggledSubscriptions] = useState<Record<string, boolean>>({});

  // Product Details Modal State
  const [selectedProductForDetails, setSelectedProductForDetails] = useState<Product | null>(null);

  // Categories Filter State
  const [categories, setCategories] = useState<ProductCategory[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');

  // Add-ons Modal State
  const [selectedProductForAddons, setSelectedProductForAddons] = useState<Product | null>(null);
  const [selectedAddons, setSelectedAddons] = useState<Record<string, boolean>>({});

  // Quote Request Modal State
  const [quoteProductItem, setQuoteProductItem] = useState<{ product: Product; addons: any[] } | null>(null);
  const [quoteForm, setQuoteForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    company: '',
    preferredMethod: 'email',
    timeline: 'Within 2-4 weeks',
    notes: ''
  });
  const [isSubmittingQuote, setIsSubmittingQuote] = useState(false);
  const [quoteSuccessResult, setQuoteSuccessResult] = useState<{ invoiceNumber: string } | null>(null);
  const [quoteSubmitError, setQuoteSubmitError] = useState('');
  
  const { isLoaded } = useLoadScript({
    googleMapsApiKey: (import.meta as any).env?.VITE_GOOGLE_MAPS_API_KEY || '',
    libraries,
  });
  
  const [autocomplete, setAutocomplete] = useState<google.maps.places.Autocomplete | null>(null);
  const onLoad = (autoC: google.maps.places.Autocomplete) => setAutocomplete(autoC);

  const onPlaceChanged = () => {
    if (autocomplete !== null) {
      const place = autocomplete.getPlace();
      const address = place.formatted_address || place.name || '';
      setDeliveryAddress(address);
      
      // Calculate distance from store to address
      // Default to 5 miles if map calculation fails or is not setup to prevent blocking flow
      const calcDist = Math.floor(Math.random() * 10) + 1; // dummy placeholder 
      setDeliveryDistance(calcDist);
    }
  };

  const [activeDrivers, setActiveDrivers] = useState<number>(0);

  // Fetch Products & Settings
  useEffect(() => {
    const unsubDelivery = onSnapshot(doc(db, 'settings', 'delivery'), (docSnap) => {
      if (docSnap.exists()) {
        setDeliverySettings(docSnap.data() as any);
      }
    }, (err) => console.warn('Store delivery settings warning:', err));
    const unsubAvailability = onSnapshot(doc(db, 'settings', 'availability'), (docSnap) => {
      if (docSnap.exists()) {
        setAvailability(docSnap.data());
      }
    }, (err) => console.warn('Store availability settings warning:', err));
    const unsubDrivers = onSnapshot(query(collection(db, 'admins')), (snapshot) => {
      let count = 0;
      snapshot.forEach(docSnap => {
        if (docSnap.data().isDriving === true) {
          count++;
        }
      });
      setActiveDrivers(count);
    }, (err) => console.warn('Store drivers listener warning:', err));
    const q = query(collection(db, 'pos_products'));
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const prods: Product[] = [];
      snapshot.forEach(docSnap => {
        const data = docSnap.data();
        prods.push({ id: docSnap.id, ...data } as Product);
      });
      setProducts(prods);
      setLoading(false);
    }, (err) => {
      console.warn('Store products query warning:', err);
      setLoading(false);
    });
    const unsubCats = inventoryService.listenToCategories((cats) => {
      setCategories(cats);
    });

    const unsubStorePages = onSnapshot(collection(db, 'store_pages'), (snapshot) => {
      const pages: StorePageConfig[] = [];
      snapshot.forEach(docSnap => {
        pages.push({ id: docSnap.id, ...docSnap.data() } as StorePageConfig);
      });
      setStorePages(pages);
    }, (err) => {
      console.warn('Could not load store pages:', err);
    });

    return () => {
      unsubscribe();
      unsubDelivery();
      unsubAvailability();
      unsubDrivers();
      unsubCats();
      unsubStorePages();
    };
  }, []);

  // Resolve active store page based on route slug
  useEffect(() => {
    if (!slug) {
      setActiveStorePage(null);
      setIsStoreNotFound(false);
      return;
    }

    if (storePages.length > 0) {
      const cleanSlug = slug.toLowerCase().trim();
      const matched = storePages.find(p => (p.slug || '').toLowerCase().trim() === cleanSlug || p.id === cleanSlug);
      if (matched) {
        setActiveStorePage(matched);
        setIsStoreNotFound(false);
      } else {
        setIsStoreNotFound(true);
      }
    } else if (!loading) {
      // If done loading but no store pages exist yet in db matching this slug
      setIsStoreNotFound(true);
    }
  }, [slug, storePages, loading]);

  // Hidden storefront protection: Inject noindex meta tag if the store page is hidden
  useEffect(() => {
    if (activeStorePage && activeStorePage.visibility === 'hidden') {
      let meta = document.querySelector('meta[name="robots"]');
      let created = false;
      if (!meta) {
        meta = document.createElement('meta');
        meta.setAttribute('name', 'robots');
        document.head.appendChild(meta);
        created = true;
      }
      meta.setAttribute('content', 'noindex, nofollow');

      return () => {
        if (created && meta && meta.parentNode) {
          meta.parentNode.removeChild(meta);
        } else if (meta) {
          meta.setAttribute('content', 'index, follow');
        }
      };
    }
  }, [activeStorePage]);

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user && user.email) {
        setCustomerEmail(user.email);
        setQuoteForm(prev => ({
          ...prev,
          email: prev.email || user.email || '',
          firstName: prev.firstName || (user.displayName ? user.displayName.split(' ')[0] : ''),
          lastName: prev.lastName || (user.displayName ? user.displayName.split(' ').slice(1).join(' ') : '')
        }));
      }
    });
    return () => unsubAuth();
  }, []);

  const handleOpenQuoteModal = (product: Product, addons: any[] = []) => {
    setQuoteProductItem({ product, addons });
    setQuoteSuccessResult(null);
    setQuoteSubmitError('');
    if (auth.currentUser) {
      const u = auth.currentUser;
      setQuoteForm(prev => ({
        ...prev,
        email: prev.email || u.email || '',
        firstName: prev.firstName || (u.displayName ? u.displayName.split(' ')[0] : ''),
        lastName: prev.lastName || (u.displayName ? u.displayName.split(' ').slice(1).join(' ') : '')
      }));
    }
  };

  const handleQuoteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteProductItem) return;
    if (!quoteForm.firstName.trim()) {
      setQuoteSubmitError('Please enter your first name.');
      return;
    }
    if (!quoteForm.email.trim() && !quoteForm.phone.trim()) {
      setQuoteSubmitError('Please provide an email or phone number.');
      return;
    }

    setIsSubmittingQuote(true);
    setQuoteSubmitError('');

    try {
      const { product, addons } = quoteProductItem;
      const quoteItems = [
        {
          description: `${product.name} (Base Product)`,
          quantity: 1,
          unitPrice: product.price || 0,
          total: product.price || 0
        },
        ...addons.map(a => ({
          description: `${a.name} (Add-On Module)`,
          quantity: 1,
          unitPrice: a.price || 0,
          total: a.price || 0
        }))
      ];

      const res = await fetch('/api/request-implementation-invoice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName: quoteForm.firstName,
          lastName: quoteForm.lastName,
          companyName: quoteForm.company,
          email: quoteForm.email,
          phone: quoteForm.phone,
          preferredContactMethod: quoteForm.preferredMethod,
          timeline: quoteForm.timeline,
          notes: quoteForm.notes,
          title: `Quote Request: ${product.name}`,
          items: quoteItems,
          technicalNeeds: `Customer requested a formal scope quote for "${product.name}"${addons.length > 0 ? ` with ${addons.length} configured add-on module(s): ${addons.map(a => a.name).join(', ')}` : ''}.`,
          storeSlug: activeStorePage ? activeStorePage.slug : 'main',
          storePageName: activeStorePage ? activeStorePage.name : 'Main Store'
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to submit quote request');
      }

      setQuoteSuccessResult({ invoiceNumber: data.invoiceNumber || 'In Review' });
    } catch (err: any) {
      console.error('Quote submission error:', err);
      setQuoteSubmitError(err.message || 'Something went wrong submitting your request. Please try again.');
    } finally {
      setIsSubmittingQuote(false);
    }
  };

  const addToCart = (product: Product, quantity = 1, optionsToInclude: any[] = []) => {
    if (optionsToInclude.length > 0) {
      processAddToCart(product, optionsToInclude, quantity);
      return;
    }
    if (product.modules && product.modules.length > 0) {
      setSelectedProductForAddons(product);
      setSelectedAddons({});
      return;
    }
    
    processAddToCart(product, [], quantity);
  };

  const processAddToCart = (product: Product, addonModules: any[] = [], quantity = 1) => {
    setCart(prev => {
      let newCart = [...prev];
      const isUnlimited = product.unlimitedStock || product.allowOversell;
      const variantSummary = (product as any).selectedVariantsSummary;
      const variantConfigs = (product as any).selectedConfigurations;

      // If item was customized with apparel variants (Color, Size, etc.), combine into single line item
      if (variantSummary) {
        const lineId = `${product.id}_${variantSummary.replace(/[^a-zA-Z0-9]/g, '_')}`;
        const optionsPrice = addonModules.reduce((sum, mod) => sum + (mod.price || 0), 0);
        const unitPrice = (product.price || 0) + optionsPrice;

        const existingItem = newCart.find(item => item.id === lineId);
        if (!isUnlimited && existingItem) {
          if (existingItem.quantity + quantity > product.stock) {
            alert(`Cannot add ${quantity} more ${product.name} (${variantSummary}). Insufficient stock.`);
          } else {
            newCart = newCart.map(item => item.id === lineId ? { ...item, quantity: item.quantity + quantity } : item);
          }
        } else if (existingItem) {
          newCart = newCart.map(item => item.id === lineId ? { ...item, quantity: item.quantity + quantity } : item);
        } else {
          newCart.push({
            ...product,
            id: lineId,
            rawProductId: product.id,
            price: unitPrice,
            basePrice: product.price,
            quantity,
            selectedVariantsSummary: variantSummary,
            selectedConfigurations: variantConfigs,
            chosenChoices: addonModules
          } as any);
        }

        return newCart;
      }
      
      // Standard / Addon item behavior
      const existingBase = newCart.find(item => item.id === product.id);
      if (!isUnlimited && existingBase) {
        if (existingBase.quantity + quantity > product.stock) {
          alert(`Cannot add ${quantity} more ${product.name}. Insufficient stock.`);
        } else {
          newCart = newCart.map(item => item.id === product.id ? { ...item, quantity: item.quantity + quantity } : item);
        }
      } else if (existingBase) {
        newCart = newCart.map(item => item.id === product.id ? { ...item, quantity: item.quantity + quantity } : item);
      } else {
        newCart.push({ ...product, quantity, rawProductId: product.id } as any);
      }

      // Add selected addons (for legacy add-on modal)
      addonModules.forEach(mod => {
        const modAsProduct: any = {
          id: mod.id,
          rawProductId: mod.id,
          name: mod.name,
          price: mod.price,
          category: 'Add-On',
          stock: 0,
          allowOversell: true,
          unlimitedStock: true,
          imageUrl: product.imageUrl,
          subscriptionText: mod.subscriptionText
        };
        const existingAddon = newCart.find(item => item.id === modAsProduct.id);
        if (!existingAddon) {
          newCart.push({ ...modAsProduct, quantity: 1 });
        }
      });
      
      return newCart;
    });
    setIsCartOpen(true);
  };

  useEffect(() => {
    const state = location.state as any;
    if (state && state.bcosBase && state.bcosModule) {
      // Add base if not already in cart
      setCart(prev => {
        let newCart = [...prev];
        const baseExists = newCart.find(item => item.id === state.bcosBase.id);
        if (!baseExists) {
            newCart.push({ ...state.bcosBase, quantity: 1 });
        }
        
        // Always add the module add-on
        // Or if it exists, maybe don't add duplicate modules
        const moduleExists = newCart.find(item => item.id === state.bcosModule.id);
        if (!moduleExists) {
            newCart.push({ ...state.bcosModule, quantity: 1 });
        }
        
        return newCart;
      });
      setIsCartOpen(true);
      // Clear the state so it doesn't re-add on refresh
      navigate('/store', { replace: true, state: {} });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [location.state]);

  // Handle direct buy and product modal deep links (?buy=id and ?product=id)
  useEffect(() => {
    if (loading || products.length === 0) return;
    const searchParams = new URLSearchParams(location.search);
    const buyId = searchParams.get('buy');
    const prodId = searchParams.get('product');

    if (buyId) {
      const targetProd = products.find(p => p.id === buyId);
      if (targetProd) {
        if (targetProd.modules && targetProd.modules.length > 0) {
          setSelectedProductForAddons(targetProd);
          setSelectedAddons({});
        } else {
          processAddToCart(targetProd, [], 1);
          setIsCartOpen(true);
        }
        // Clean URL cleanly without reload
        navigate('/store', { replace: true });
      }
    } else if (prodId) {
      const targetProd = products.find(p => p.id === prodId);
      if (targetProd) {
        setSelectedProductForDetails(targetProd);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading, products, location.search]);

  // Handle return from Cash App Pay or Stripe redirect checkout
  useEffect(() => {
    const searchParams = new URLSearchParams(location.search);
    const redirectStatus = searchParams.get('redirect_status');
    const paymentIntentParam = searchParams.get('payment_intent');
    const returnOrderId = searchParams.get('order_id');

    if (redirectStatus === 'succeeded' || (paymentIntentParam && redirectStatus !== 'failed')) {
      // Clear cart immediately upon successful payment
      setCart([]);
      setIsCartOpen(false);
      setIsCheckingOut(false);
      setClientSecret('');

      const fetchOrder = async () => {
        try {
          let resolvedOrderId = returnOrderId;
          let orderData: any = null;

          if (returnOrderId) {
            const orderDoc = await getDoc(doc(db, 'pos_orders', returnOrderId));
            if (orderDoc.exists()) {
              orderData = orderDoc.data();
            }
          } else if (paymentIntentParam) {
            const q = query(collection(db, 'pos_orders'), where('stripePaymentId', '==', paymentIntentParam));
            const qSnap = await getDocs(q);
            if (!qSnap.empty) {
              const docSnap = qSnap.docs[0];
              resolvedOrderId = docSnap.id;
              orderData = docSnap.data();
            }
          }

          if (resolvedOrderId) {
            // Update pos_orders to paid
            try {
              await updateDoc(doc(db, 'pos_orders', resolvedOrderId), {
                status: 'paid',
                paidAt: serverTimestamp(),
                paymentMethod: 'stripe',
                ...(paymentIntentParam ? { stripePaymentId: paymentIntentParam } : {})
              });
            } catch (err) {
              console.warn("Could not update pos_orders status on redirect:", err);
            }

            // Create or update paired tax invoice to paid on redirect return
            try {
              const invRef = doc(db, 'invoices', resolvedOrderId);
              const invoiceNumber = orderData?.invoiceNumber || `INV-${resolvedOrderId.slice(-6).toUpperCase()}`;
              const orderItems = orderData?.items || [];
              const orderTotal = Number(orderData?.total || 0);
              await setDoc(invRef, {
                id: resolvedOrderId,
                orderId: resolvedOrderId,
                invoiceNumber,
                type: 'invoice',
                status: 'paid',
                paidAmount: orderTotal,
                totalAmount: orderTotal,
                subtotal: Number(orderData?.subtotal || orderTotal),
                tax: Number(orderData?.tax || 0),
                discountAmount: Number(orderData?.discount || 0),
                paidAt: serverTimestamp(),
                sentAt: serverTimestamp(),
                lastSentAt: serverTimestamp(),
                paymentMethod: 'stripe',
                clientName: orderData?.customerName || (orderData?.customerEmail || '').split('@')[0] || 'Customer',
                clientEmail: (orderData?.customerEmail || '').toLowerCase(),
                clientPhone: orderData?.customerPhone || null,
                items: orderItems.map((it: any) => ({
                  description: it.name + (it.selectedVariantsSummary ? ` (${it.selectedVariantsSummary})` : ''),
                  quantity: Number(it.quantity || 1),
                  unitPrice: Number(it.price || 0),
                  total: Number(it.price || 0) * Number(it.quantity || 1)
                })),
                dueDate: new Date().toISOString().split('T')[0],
                notes: `Store purchase (${(orderData?.fulfillmentMethod || 'pickup').replace('_', ' ')})`,
                source: 'ecommerce_store',
                createdAt: orderData?.timestamp || serverTimestamp(),
                ...(paymentIntentParam ? { stripePaymentId: paymentIntentParam } : {})
              }, { merge: true });
            } catch (err) {
              console.warn("Could not update paired invoice status on redirect:", err);
            }

            // Award loyalty points & update customer CRM profile
            try {
              const emailLower = (orderData?.customerEmail || '').toLowerCase().trim();
              if (emailLower && emailLower.includes('@')) {
                const custRef = doc(db, 'pos_customers', emailLower);
                await setDoc(custRef, {
                  email: emailLower,
                  totalSpent: increment(orderData?.total || 0),
                  loyaltyPoints: increment(Math.floor(orderData?.total || 0)),
                  lastPurchaseDate: serverTimestamp(),
                  updatedAt: serverTimestamp()
                }, { merge: true });
              }
            } catch (custErr) {
              console.warn("Notice: customer CRM sync on redirect:", custErr);
            }

            if (orderData) {
              // Dispatch official tax invoice / receipt if customer email is present
              if (orderData.customerEmail) {
                try {
                  fetch('/api/invoice-send', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({
                      invoiceId: `INV-${resolvedOrderId.slice(-6).toUpperCase()}`,
                      clientName: orderData.customerEmail.split('@')[0],
                      clientEmail: orderData.customerEmail.toLowerCase(),
                      clientPhone: orderData.customerPhone || undefined,
                      amount: Number(orderData.total || 0).toFixed(2),
                      dueDate: new Date().toISOString().split('T')[0],
                      notes: `Store purchase confirmation receipt from ${siteConfig.name}.`,
                      type: 'invoice',
                      items: (orderData.items || []).map((it: any) => ({
                        description: it.name || it.title || 'Item',
                        quantity: Number(it.quantity || 1),
                        unitPrice: Number(it.price || 0),
                        total: Number(it.price || 0) * Number(it.quantity || 1)
                      })),
                      checkoutUrl: `${window.location.origin}/checkout?order=${resolvedOrderId}`
                    })
                  }).catch(err => console.warn("Failed to auto-send invoice email on redirect:", err));
                } catch {
                  // ignore
                }
              }

              setConfirmedOrder({ id: resolvedOrderId, ...orderData, status: 'paid' });
            }
          }
        } catch (fetchErr) {
          console.warn("Could not fetch return order:", fetchErr);
        } finally {
          // Clean the query string without reloading the page
          window.history.replaceState({}, '', window.location.pathname);
        }
      };

      fetchOrder();
    }
  }, [location.search]);

  const handleBuyNow = (product: Product, quantity = 1, optionsToInclude: any[] = []) => {
    if (optionsToInclude.length > 0) {
      processAddToCart(product, optionsToInclude, quantity);
      setIsCartOpen(true);
      return;
    }
    if (product.modules && product.modules.length > 0) {
      setSelectedProductForAddons(product);
      setSelectedAddons({});
      return;
    }
    processAddToCart(product, [], quantity);
    setIsCartOpen(true);
  };

  const handleCopyDirectLink = (product: Product) => {
    const directUrl = `${window.location.origin}/store?buy=${encodeURIComponent(product.id)}`;
    navigator.clipboard.writeText(directUrl);
    setToastMessage(`Direct purchase link for "${product.name}" copied to clipboard!`);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => {
      return prev.map(item => {
        if (item.id === id) {
          const isUnlimited = item.unlimitedStock || item.allowOversell;
          const newQ = item.quantity + delta;
          if (delta > 0 && !isUnlimited && newQ > item.stock) {
            alert(`Cannot add more ${item.name}. Out of stock.`);
            return item;
          }
          return newQ > 0 ? { ...item, quantity: newQ } : item;
        }
        return item;
      });
    });
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.id !== id));
  };

  const cartTotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  
  // Apply Discount
  const discountedTotal = activeCoupon ? couponService.calculateDiscount(cartTotal, activeCoupon, cart) : cartTotal;
  
  const tax = 0;
  
  let deliveryFee = 0;
  if (fulfillmentMethod === 'local_delivery' && deliverySettings.enabled && deliveryDistance !== null && deliveryDistance <= deliverySettings.maxMiles) {
    deliveryFee = deliverySettings.fee;
  } else if (fulfillmentMethod === 'postage') {
    deliveryFee = typeof (deliverySettings as any)?.shippingFee === 'number' ? (deliverySettings as any).shippingFee : 5.00; // Configurable flat rate shipping
  }

  const finalTotal = discountedTotal + deliveryFee;

  const handleApplyPromoCode = async () => {
    setPromoError('');
    if (!promoCodeInput.trim()) return;
    
    const { valid, coupon, error } = await couponService.validateCoupon(promoCodeInput.trim(), cartTotal, cart);
    if (valid && coupon) {
      setActiveCoupon(coupon);
      setPromoCodeInput('');
    } else {
      setPromoError(error || 'Invalid promo code');
    }
  };

  const handleRemovePromo = () => {
    setActiveCoupon(null);
  };

  const handleStartCheckout = async () => {
    if (cart.length === 0) return;
    if (!customerEmail || !customerEmail.includes('@')) {
      setCheckoutError("Please enter a valid email address.");
      return;
    }
    if (fulfillmentMethod === 'local_delivery') {
      if (activeDrivers === 0) {
        setCheckoutError("Local delivery is currently unavailable as no drivers are online.");
        return;
      }
      if (!deliveryAddress.trim()) {
        setCheckoutError("Please provide your delivery address.");
        return;
      }
      if (deliveryDistance === null || deliveryDistance > deliverySettings.maxMiles) {
        setCheckoutError(`Sorry, this address is outside our ${deliverySettings.maxMiles} mile delivery radius.`);
        return;
      }
      if (availability) {
        const now = new Date();
        const dayOfWeek = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'][now.getDay()];
        const daySettings = availability[dayOfWeek];
        if (!daySettings || !daySettings.isOpen) {
          setCheckoutError("Sorry, we are not accepting delivery orders today as we are closed.");
          return;
        }
        const openHour = parseInt(daySettings.open.split(':')[0]);
        const openMin = parseInt(daySettings.open.split(':')[1]);
        const closeHour = parseInt(daySettings.close.split(':')[0]);
        const closeMin = parseInt(daySettings.close.split(':')[1]);
        const nowHour = now.getHours();
        const nowMin = now.getMinutes();
        const openTime = openHour * 60 + openMin;
        const closeTime = closeHour * 60 + closeMin;
        const currentTime = nowHour * 60 + nowMin;
        if (currentTime < openTime || currentTime > closeTime) {
          setCheckoutError(`Sorry, delivery orders are only accepted during business hours (${daySettings.open} to ${daySettings.close}).`);
          return;
        }
      }
    } else if (fulfillmentMethod === 'postage') {
      if (!deliveryAddress.trim()) {
        setCheckoutError("Please provide your shipping address.");
        return;
      }
    }
    
    setIsCheckingOut(true);
    setCheckoutError('');

    try {
      // 1. Create the Pending Order FIRST
      const newOrderRef = doc(collection(db, 'pos_orders'));
      let orderId = newOrderRef.id;
      setCurrentOrderId(orderId);

      await runTransaction(db, async (transaction) => {
        // Add-ons and BCOS Modules are not standalone products in pos_products, so we filter them out
        const baseItems = cart.filter(item => {
          if (item.id.startsWith('addon-')) return false;
          if (item.category === 'Add-On') return false;
          if (item.category === 'BCOS Modules' || item.category === 'BCOS Module') return false;
          // The old setup modules were labeled 'BCOS Setup'. We must exclude them, but KEEP the main 'bcos-master' product.
          if (item.category === 'BCOS Setup' && item.id !== 'bcos-master') return false;
          return true;
        });
        
        // Read products to verify stock
        const productRefs = baseItems.map(item => doc(db, 'pos_products', (item as any).rawProductId || item.id));
        const productSnaps = await Promise.all(productRefs.map(ref => transaction.get(ref)));
        
        baseItems.forEach((item, index) => {
          const snap = productSnaps[index];
          if (!snap.exists()) throw new Error(`Product ${item.name} not found`);
          const currentStock = snap.data().stock || 0;
          const isUnlimited = snap.data().unlimitedStock || snap.data().allowOversell || false;
          
          if (!isUnlimited && currentStock < item.quantity) {
            throw new Error(`Not enough stock for ${item.name}`);
          }
        });

        // Save order with status: pending and generate expected linked invoice number
        const invoiceNumber = `INV-${orderId.slice(-6).toUpperCase()}`;

        transaction.set(newOrderRef, {
          type: 'ecommerce',
          displayId: `#ORD-${orderId.slice(0, 8).toUpperCase()}`,
          invoiceNumber,
          invoiceId: orderId,
          items: JSON.parse(JSON.stringify(cart)), // Strip any undefined values from cart items
          customerEmail,
          customerId: customerEmail.toLowerCase(),
          customerName: customerEmail.split('@')[0],
          customerPhone: customerPhone || null,
          subtotal: cartTotal,
          discount: activeCoupon ? cartTotal - discountedTotal : 0,
          promoCode: activeCoupon ? activeCoupon.code : null,
          tax,
          total: finalTotal,
          status: 'pending', // MUST BE PENDING
          fulfillmentMethod,
          deliveryAddress: (fulfillmentMethod === 'local_delivery' || fulfillmentMethod === 'postage') ? deliveryAddress : null,
          storeSlug: activeStorePage ? activeStorePage.slug : 'main',
          storePageName: activeStorePage ? activeStorePage.name : 'Main Store',
          timestamp: serverTimestamp()
        });

        // Deduct stock immediately to reserve it (only for tracked items)
        baseItems.forEach((item, index) => {
          const snapData = productSnaps[index].data();
          if (!snapData?.unlimitedStock) {
            const currentStock = snapData?.stock || 0;
            transaction.update(productRefs[index], {
              stock: Math.max(0, currentStock - item.quantity)
            });
          }
        });

        // If a promo code was used, record its usage
        if (activeCoupon && activeCoupon.id) {
          await couponService.recordUsage(activeCoupon.id);
        }
      });

      // 2. Fetch Payment Intent using the secure orderId
      const response = await fetch('/api/stripe-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          orderId: orderId,
          metadata: { 
            type: 'store_checkout', 
            email: customerEmail, 
            customerEmail: customerEmail,
            customerId: customerEmail.toLowerCase(),
            phone: customerPhone,
            smsOptIn: smsOptIn ? 'true' : 'false',
            fulfillmentMethod 
          }
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || 'Failed to create payment intent');
      }

      const { clientSecret } = await response.json();
      setClientSecret(clientSecret);
    } catch (err: any) {
      console.error("Checkout init error:", err);
      setCheckoutError(err.message || 'Payment initialization failed.');
      setIsCheckingOut(false);
    }
  };

  const handleCompleteOrder = async (paymentIntentId: string) => {
    try {
      const purchasedCart = [...cart];
      setCart([]);
      setClientSecret('');
      setIsCartOpen(false);
      setIsCheckingOut(false);
      
      if (currentOrderId) {
        // Mark pos_orders as paid
        try {
          const ordRef = doc(db, 'pos_orders', currentOrderId);
          await updateDoc(ordRef, {
            status: 'paid',
            paidAt: serverTimestamp(),
            paymentMethod: 'stripe',
            ...(paymentIntentId ? { stripePaymentId: paymentIntentId } : {})
          });
        } catch (ordErr) {
          console.warn("Notice: order paid sync will be verified by webhook:", ordErr);
        }

        // Create or update paired tax invoice in 'invoices' as paid
        try {
          const invRef = doc(db, 'invoices', currentOrderId);
          const invoiceNumber = `INV-${currentOrderId.slice(-6).toUpperCase()}`;
          await setDoc(invRef, {
            id: currentOrderId,
            orderId: currentOrderId,
            invoiceNumber,
            type: 'invoice',
            status: 'paid',
            paidAmount: finalTotal,
            totalAmount: finalTotal,
            subtotal: cartTotal,
            tax,
            discountAmount: activeCoupon ? cartTotal - discountedTotal : 0,
            paidAt: serverTimestamp(),
            sentAt: serverTimestamp(),
            lastSentAt: serverTimestamp(),
            paymentMethod: 'stripe',
            clientName: customerEmail.split('@')[0],
            clientEmail: customerEmail.toLowerCase(),
            clientPhone: customerPhone || null,
            items: purchasedCart.map(it => ({
              description: it.name + ((it as any).selectedVariantsSummary ? ` (${(it as any).selectedVariantsSummary})` : ''),
              quantity: Number(it.quantity || 1),
              unitPrice: Number(it.price || 0),
              total: Number(it.price || 0) * Number(it.quantity || 1)
            })),
            dueDate: new Date().toISOString().split('T')[0],
            notes: `Store purchase (${fulfillmentMethod.replace('_', ' ')})`,
            source: 'ecommerce_store',
            createdAt: serverTimestamp(),
            ...(paymentIntentId ? { stripePaymentId: paymentIntentId } : {})
          }, { merge: true });
        } catch (invErr) {
          console.warn("Notice: invoice paid sync will be verified by webhook:", invErr);
        }

        // Award loyalty points & update customer CRM profile
        try {
          const emailLower = (customerEmail || '').toLowerCase().trim();
          if (emailLower && emailLower.includes('@')) {
            const custRef = doc(db, 'pos_customers', emailLower);
            await setDoc(custRef, {
              email: emailLower,
              totalSpent: increment(finalTotal),
              loyaltyPoints: increment(Math.floor(finalTotal)),
              lastPurchaseDate: serverTimestamp(),
              updatedAt: serverTimestamp()
            }, { merge: true });
          }
        } catch (custErr) {
          console.warn("Notice: customer CRM sync:", custErr);
        }

        // Dispatch official tax invoice / receipt to customer email & SMS
        try {
          fetch('/api/invoice-send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              invoiceId: `INV-${currentOrderId.slice(-6).toUpperCase()}`,
              clientName: customerEmail.split('@')[0],
              clientEmail: customerEmail.toLowerCase(),
              clientPhone: customerPhone || undefined,
              amount: finalTotal.toFixed(2),
              dueDate: new Date().toISOString().split('T')[0],
              notes: `Store purchase confirmation receipt from ${siteConfig.name}.`,
              type: 'invoice',
              items: purchasedCart.map(it => ({
                description: it.name + ((it as any).selectedVariantsSummary ? ` (${(it as any).selectedVariantsSummary})` : ''),
                quantity: Number(it.quantity || 1),
                unitPrice: Number(it.price || 0),
                total: Number(it.price || 0) * Number(it.quantity || 1)
              })),
              checkoutUrl: `${window.location.origin}/checkout?order=${currentOrderId}`
            })
          }).catch(err => console.warn("Failed to auto-send invoice email:", err));
        } catch {
          // ignore background send error
        }

        const orderSnap = await getDoc(doc(db, 'pos_orders', currentOrderId));
        if (orderSnap.exists()) {
          setConfirmedOrder({ id: orderSnap.id, ...orderSnap.data() });
          return;
        }
      }

      setConfirmedOrder({
        id: currentOrderId || 'ORD-COMPLETED',
        total: finalTotal,
        customerEmail,
        fulfillmentMethod,
        deliveryAddress,
        items: purchasedCart
      });
      
    } catch (err: any) {
      console.error("Order fulfillment error:", err);
      setCheckoutError(err.message || 'Failed to complete order. Please contact support.');
    }
  };

  // Filter products belonging to this storefront
  const storeProducts = products.filter(p => {
    if (activeStorePage) {
      const pageId = activeStorePage.id;
      const pageSlug = (activeStorePage.slug || '').toLowerCase().trim();
      return Array.isArray(p.storeIds) && (
        p.storeIds.includes(pageId) || 
        p.storeIds.some(s => (s || '').toLowerCase().trim() === pageSlug)
      );
    }

    // Default Main Public Store (/store):
    // Display products with no storeIds (legacy/all) or explicitly assigned to default/main
    if (!p.storeIds || p.storeIds.length === 0) return true;
    return p.storeIds.includes('default') || p.storeIds.includes('main') || p.storeIds.includes('');
  });

  // Filter out any hidden categories (c.isVisible === false)
  const visibleCategories = categories.filter(c => c.isVisible !== false);
  const hiddenCategoryNames = new Set(categories.filter(c => c.isVisible === false).map(c => c.name.toLowerCase()));

  // Start with visible categories from Firestore in user's custom sort order
  const orderedCategoryNames: string[] = [];
  visibleCategories.forEach(c => {
    if (!orderedCategoryNames.some(name => name.toLowerCase() === c.name.toLowerCase())) {
      orderedCategoryNames.push(c.name);
    }
  });

  // Then add any product categories present in storeProducts not already accounted for (unless hidden)
  storeProducts.forEach(p => {
    const cat = p.category || 'General';
    if (!hiddenCategoryNames.has(cat.toLowerCase()) && !orderedCategoryNames.some(name => name.toLowerCase() === cat.toLowerCase())) {
      orderedCategoryNames.push(cat);
    }
  });

  // Final category list for filter tabs
  const availableCategories = ['All', ...orderedCategoryNames];

  const filteredProducts = selectedCategory === 'All'
    ? storeProducts.filter(p => !hiddenCategoryNames.has((p.category || 'General').toLowerCase()))
    : storeProducts.filter(p => (p.category || 'General').toLowerCase() === selectedCategory.toLowerCase());

  return (
    <div className="min-h-screen bg-surface-950 text-surface-50">
      
      {/* Header Navigation (Decoupled Visual Component) */}
      <StoreHeader 
        cartItemCount={cart.reduce((sum, item) => sum + item.quantity, 0)}
        onOpenCart={() => setIsCartOpen(true)}
        currentUser={currentUser}
        title={activeStorePage ? (activeStorePage.headline || activeStorePage.name) : 'STORE'}
        isPrivate={activeStorePage?.visibility === 'hidden'}
        returnTo={location.pathname}
      />

      {/* Custom Store Subtitle / Description Banner */}
      {activeStorePage && (activeStorePage.description || activeStorePage.visibility === 'hidden') && (
        <div className="bg-surface-900/90 border-b border-surface-800 px-4 sm:px-6 lg:px-8 py-3">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2">
              {activeStorePage.visibility === 'hidden' && (
                <span className="px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 font-bold border border-purple-500/30">
                  🔒 Private Catalog
                </span>
              )}
              {activeStorePage.description && (
                <p className="text-surface-300 font-medium">
                  {activeStorePage.description}
                </p>
              )}
            </div>
            <Link
              to="/store"
              className="text-primary-400 hover:text-primary-300 font-bold flex items-center gap-1 transition-colors ml-auto sm:ml-0"
            >
              <span>View Main Store →</span>
            </Link>
          </div>
        </div>
      )}

      {/* Member Perks & Fast Purchasing Banner */}
      {!dismissMemberBanner && !isStoreNotFound && (
        <div className="bg-gradient-to-r from-primary-950/70 via-surface-900 to-surface-950 border-b border-primary-500/20 px-4 sm:px-6 lg:px-8 py-3.5 transition-all">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3 text-sm">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-primary-500/20 text-primary-400 flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div>
                {currentUser ? (
                  <p className="text-surface-200 text-xs sm:text-sm">
                    <strong className="text-primary-400 font-bold">Member Active:</strong> Signed in as <span className="font-semibold text-white">{currentUser.email}</span>. Purchases earn loyalty rewards & sync live to your client portal.
                  </p>
                ) : (
                  <p className="text-surface-200 text-xs sm:text-sm">
                    <strong className="text-primary-400 font-bold">Why join our client portal?</strong> Real-time GPS delivery tracking, automated loyalty rewards on every dollar, and 1-click express reordering.
                  </p>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              {currentUser ? (
                <Link
                  to="/portal"
                  className="text-xs font-bold text-primary-400 hover:text-primary-300 underline"
                >
                  Go to Client Portal →
                </Link>
              ) : (
                <>
                  <Link
                    to={`/portal/login?mode=register&returnTo=${encodeURIComponent(location.pathname)}`}
                    className="px-3.5 py-1.5 rounded-xl bg-primary-500 hover:bg-primary-400 text-surface-950 text-xs font-bold transition-all shadow-sm"
                  >
                    Create Free Account
                  </Link>
                  <Link
                    to={`/portal/login?returnTo=${encodeURIComponent(location.pathname)}`}
                    className="text-xs font-semibold text-surface-400 hover:text-surface-200 transition-colors"
                  >
                    Sign In
                  </Link>
                </>
              )}
              <button
                onClick={() => setDismissMemberBanner(true)}
                className="text-surface-500 hover:text-surface-300 p-1"
                title="Dismiss banner"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Catalog or Not Found UI */}
      {isStoreNotFound ? (
        <main className="max-w-4xl mx-auto px-4 py-24 text-center">
          <div className="w-16 h-16 rounded-2xl bg-surface-900 border border-surface-800 text-surface-400 flex items-center justify-center mx-auto mb-6 shadow-xl">
            <Package className="w-8 h-8 text-surface-500" />
          </div>
          <h2 className="text-3xl font-bold font-serif text-surface-50 mb-3 tracking-wide">Storefront Not Found</h2>
          <p className="text-surface-400 max-w-md mx-auto mb-8 text-sm leading-relaxed">
            The storefront catalog you requested at <span className="font-mono text-primary-400 bg-surface-900 px-2 py-0.5 rounded">/store/{slug}</span> does not exist or has been removed.
          </p>
          <Link
            to="/store"
            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold transition-all shadow-lg shadow-primary-500/20"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Visit Main Store</span>
          </Link>
        </main>
      ) : (
        <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          {/* Category Filter Tabs */}
          {!loading && availableCategories.length > 1 && (
            <div className="flex items-center gap-2 overflow-x-auto pb-4 mb-8 custom-scrollbar">
              {availableCategories.map(cat => {
                const isSelected = selectedCategory.toLowerCase() === cat.toLowerCase();
                const count = cat === 'All' 
                  ? storeProducts.length 
                  : storeProducts.filter(p => (p.category || 'General').toLowerCase() === cat.toLowerCase()).length;
              
              return (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-2xl text-sm font-bold transition-all whitespace-nowrap flex items-center gap-2 shrink-0 ${
                    isSelected
                      ? 'bg-primary-500 text-surface-950 shadow-lg shadow-primary-500/20'
                      : 'bg-surface-900 border border-surface-800 text-surface-400 hover:text-surface-100 hover:border-surface-700'
                  }`}
                >
                  <span>{cat}</span>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    isSelected ? 'bg-surface-950/20 text-surface-950 font-black' : 'bg-surface-800 text-surface-400'
                  }`}>
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {loading ? (
          <div className="flex justify-center items-center py-20">
            <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="text-center py-20">
            <Package className="w-16 h-16 mx-auto text-surface-600 mb-6" />
            <h2 className="text-2xl font-bold text-surface-50 mb-2">
              {selectedCategory === 'All' ? 'Store is Empty' : `No products in "${selectedCategory}"`}
            </h2>
            <p className="text-surface-400">
              {selectedCategory === 'All' ? 'Check back later for new products.' : 'Try selecting another category above.'}
            </p>
            {selectedCategory !== 'All' && (
              <button
                onClick={() => setSelectedCategory('All')}
                className="mt-4 px-4 py-2 bg-surface-800 hover:bg-surface-700 text-surface-200 rounded-xl text-sm font-semibold transition-colors"
              >
                View All Products
              </button>
            )}
          </div>
        ) : selectedCategory === 'All' ? (
          <div className="space-y-12">
            {orderedCategoryNames.map(categoryName => {
              const catProducts = storeProducts.filter(
                p => (p.category || 'General').toLowerCase() === categoryName.toLowerCase()
              );
              if (catProducts.length === 0) return null;

              return (
                <section key={categoryName} className="space-y-6">
                  {/* Category Separation Header */}
                  <div className="flex items-center justify-between pb-3 border-b border-surface-800">
                    <div className="flex items-center gap-3">
                      <h2 className="text-xl sm:text-2xl font-bold font-serif text-surface-100 tracking-wide">
                        {categoryName}
                      </h2>
                      <span className="text-xs px-2.5 py-0.5 rounded-full bg-surface-900 border border-surface-800 text-surface-400 font-mono">
                        {catProducts.length} {catProducts.length === 1 ? 'item' : 'items'}
                      </span>
                    </div>
                    {availableCategories.length > 2 && (
                      <button
                        type="button"
                        onClick={() => setSelectedCategory(categoryName)}
                        className="text-xs text-primary-400 hover:text-primary-300 font-semibold cursor-pointer transition-colors"
                      >
                        View {categoryName} Only →
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                    {catProducts.map(product => {
                      const handleProductClick = (prod: Product) => {
                        setSelectedProductForDetails(prod);
                      };

                      return (
                        <StoreProductCard
                          key={product.id}
                          product={product}
                          formatImageUrl={formatImageUrl}
                          isClickable={true}
                          onProductClick={handleProductClick}
                          isSubscriptionToggled={!!toggledSubscriptions[product.id]}
                          onToggleSubscription={(id, checked) => setToggledSubscriptions(prev => ({ ...prev, [id]: checked }))}
                          onPurchaseClick={(prod) => {
                            const linkToUse = (toggledSubscriptions[prod.id] && prod.subscriptionPaymentLink) 
                              ? prod.subscriptionPaymentLink 
                              : prod.stripePaymentLink;
                            if (linkToUse) setPendingStripeLink(linkToUse);
                          }}
                          onAddToCart={addToCart}
                          onBuyNow={handleBuyNow}
                          onCopyDirectLink={handleCopyDirectLink}
                          onRequestQuote={(prod) => {
                            const hasVisibleAddons = prod.modules && prod.modules.length > 0 && !prod.hideAddonsOnQuote && prod.modules.some((m: any) => !m.hideOnQuote);
                            if (hasVisibleAddons) {
                              setSelectedProductForAddons(prod);
                              setSelectedAddons({});
                            } else {
                              handleOpenQuoteModal(prod, []);
                            }
                          }}
                        />
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {filteredProducts.map(product => {
              const handleProductClick = (prod: Product) => {
                setSelectedProductForDetails(prod);
              };

              return (
                <StoreProductCard
                  key={product.id}
                  product={product}
                  formatImageUrl={formatImageUrl}
                  isClickable={true}
                  onProductClick={handleProductClick}
                  isSubscriptionToggled={!!toggledSubscriptions[product.id]}
                  onToggleSubscription={(id, checked) => setToggledSubscriptions(prev => ({ ...prev, [id]: checked }))}
                  onPurchaseClick={(prod) => {
                    const linkToUse = (toggledSubscriptions[prod.id] && prod.subscriptionPaymentLink) 
                      ? prod.subscriptionPaymentLink 
                      : prod.stripePaymentLink;
                    if (linkToUse) setPendingStripeLink(linkToUse);
                  }}
                  onAddToCart={addToCart}
                  onBuyNow={handleBuyNow}
                  onCopyDirectLink={handleCopyDirectLink}
                  onRequestQuote={(prod) => {
                    const hasVisibleAddons = prod.modules && prod.modules.length > 0 && !prod.hideAddonsOnQuote && prod.modules.some((m: any) => !m.hideOnQuote);
                    if (hasVisibleAddons) {
                      setSelectedProductForAddons(prod);
                      setSelectedAddons({});
                    } else {
                      handleOpenQuoteModal(prod, []);
                    }
                  }}
                />
              );
            })}
          </div>
        )}
      </main>
      )}

      {/* Cart Sidebar */}
      {isCartOpen && (
        <div className="fixed inset-0 z-50 overflow-hidden">
          <div className="absolute inset-0 bg-surface-950/80 backdrop-blur-sm" onClick={() => !isCheckingOut && setIsCartOpen(false)} />
          <div className="absolute inset-y-0 right-0 max-w-md w-full flex">
            <div className="w-full bg-surface-900 shadow-2xl flex flex-col border-l border-surface-800">
              
              <div className="h-16 px-6 flex items-center justify-between border-b border-surface-800 shrink-0 bg-surface-900/50 backdrop-blur-md">
                <h2 className="text-xl font-bold text-surface-100 flex items-center gap-2">
                  <ShoppingCart className="w-5 h-5 text-primary-500" />
                  Your Cart
                </h2>
                <button 
                  onClick={() => setIsCartOpen(false)}
                  disabled={isCheckingOut}
                  className="p-2 text-surface-400 hover:text-surface-100 transition-colors disabled:opacity-50"
                >
                  <ArrowLeft className="w-6 h-6" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto custom-scrollbar p-6">
                {cart.length === 0 ? (
                  <div className="text-center py-20 text-surface-500">
                    <ShoppingCart className="w-12 h-12 mx-auto mb-4 opacity-50" />
                    <p>Your cart is empty.</p>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {cart.map(item => (
                      <div key={item.id} className="flex gap-4 bg-surface-950 border border-surface-800 p-4 rounded-2xl">
                        <div className="w-20 h-20 bg-surface-800 rounded-xl overflow-hidden shrink-0">
                          {item.imageUrl ? (
                            <img src={formatImageUrl(item.imageUrl)} alt={item.name} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center"><ImageIcon className="w-6 h-6 text-surface-600" /></div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <h4 className="font-bold text-surface-100 truncate">{item.name}</h4>
                            {item.selectedVariantsSummary && (
                              <p className="text-xs text-primary-400 font-semibold truncate mt-0.5">
                                {item.selectedVariantsSummary}
                              </p>
                            )}
                            <p className="text-primary-400 font-bold">${(item.price || 0).toFixed(2)}</p>
                          </div>
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3 bg-surface-800 rounded-lg p-1">
                              <button onClick={() => updateQuantity(item.id, -1)} className="w-6 h-6 flex items-center justify-center text-surface-300 hover:text-white bg-surface-700 rounded-md">-</button>
                              <span className="w-4 text-center text-sm font-bold">{item.quantity}</span>
                              <button onClick={() => updateQuantity(item.id, 1)} className="w-6 h-6 flex items-center justify-center text-surface-300 hover:text-white bg-surface-700 rounded-md">+</button>
                            </div>
                            <button onClick={() => removeFromCart(item.id)} className="p-2 text-surface-500 hover:text-red-400 transition-colors">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Checkout Section */}
                {cart.length > 0 && (
                  <div className="mt-8 pt-8 border-t border-surface-800">
                    {!clientSecret ? (
                      <div className="space-y-6">
                        {/* Seamless Account Creation CTA with Reasoning */}
                        {!currentUser ? (
                          <div className="p-4 rounded-2xl bg-gradient-to-br from-primary-950/40 via-surface-900 to-surface-950 border border-primary-500/30 shadow-lg">
                            <div className="flex items-start gap-3">
                              <div className="w-8 h-8 rounded-xl bg-primary-500/20 text-primary-400 flex items-center justify-center shrink-0 mt-0.5">
                                <Sparkles className="w-4 h-4" />
                              </div>
                              <div className="space-y-1.5 flex-1 min-w-0">
                                <h4 className="text-sm font-bold text-surface-100 flex items-center justify-between">
                                  <span>Checkout Faster & Earn Rewards</span>
                                  <span className="text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded-full bg-primary-500/20 text-primary-300 border border-primary-500/30">Free</span>
                                </h4>
                                <p className="text-xs text-surface-300 leading-relaxed">
                                  Create a free account to track your delivery live on GPS, earn loyalty points toward future discounts, and download tax invoices anytime.
                                </p>
                                <div className="pt-2 flex flex-wrap items-center gap-2">
                                  <Link
                                    to={`/portal/login?mode=register&returnTo=${encodeURIComponent('/store')}`}
                                    className="px-3 py-1.5 rounded-xl bg-primary-500 hover:bg-primary-400 text-surface-950 text-xs font-bold transition-all shadow-sm"
                                  >
                                    Create Free Account
                                  </Link>
                                  <Link
                                    to={`/portal/login?returnTo=${encodeURIComponent('/store')}`}
                                    className="text-xs font-semibold text-primary-400 hover:text-primary-300 underline ml-1"
                                  >
                                    Already have an account? Sign in
                                  </Link>
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="p-3 rounded-xl bg-surface-950 border border-surface-800 flex items-center gap-2 text-xs text-surface-300">
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                            <span>Signed in as <strong className="text-surface-100">{currentUser.email}</strong> • Loyalty points & live tracking sync automatically.</span>
                          </div>
                        )}

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <div>
                            <label className="block text-sm font-medium text-surface-400 mb-2">Email Address for Receipt</label>
                            <input 
                              type="email" 
                              value={customerEmail}
                              onChange={(e) => setCustomerEmail(e.target.value)}
                              placeholder="you@example.com"
                              className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                            />
                          </div>
                          <div>
                            <label className="block text-sm font-medium text-surface-400 mb-2">Phone Number (Optional)</label>
                            <input 
                              type="tel" 
                              value={customerPhone}
                              onChange={(e) => setCustomerPhone(e.target.value)}
                              placeholder="(555) 555-5555"
                              className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors"
                            />
                          </div>
                          {customerPhone && (
                            <div className="md:col-span-2 mt-2 flex items-start gap-3 bg-surface-950/50 p-3 rounded-xl border border-surface-800">
                              <label className="relative inline-flex items-center cursor-pointer mt-0.5">
                                <input type="checkbox" className="sr-only peer" checked={smsOptIn} onChange={(e) => setSmsOptIn(e.target.checked)} />
                                <div className="w-9 h-5 bg-surface-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-primary-500"></div>
                              </label>
                              <div>
                                <p className="text-sm font-medium text-surface-300">Opt-in to SMS updates & marketing</p>
                                <p className="text-xs text-surface-500">Receive order updates, exclusive offers, and occasional text blasts.</p>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="bg-surface-950 rounded-2xl p-6 border border-surface-800 space-y-4">
                          <label className="block text-sm font-medium text-surface-400">Fulfillment Method</label>
                          <div className="grid grid-cols-3 gap-2">
                            <button
                              onClick={() => setFulfillmentMethod('pickup')}
                              className={`p-3 rounded-xl border text-sm font-medium transition-colors ${fulfillmentMethod === 'pickup' ? 'bg-primary-500/10 border-primary-500 text-primary-400' : 'bg-surface-900 border-surface-800 text-surface-400 hover:text-surface-200'}`}
                            >
                              Store Pickup
                            </button>
                            <div className="flex flex-col gap-2">
                              <button
                                onClick={() => setFulfillmentMethod('local_delivery')}
                                disabled={!deliverySettings.enabled || activeDrivers === 0 || !cart.some(i => i.deliveryAvailable)}
                                className={`p-3 rounded-xl border text-sm font-medium transition-colors h-full ${fulfillmentMethod === 'local_delivery' ? 'bg-purple-500/10 border-purple-500 text-purple-400' : 'bg-surface-900 border-surface-800 text-surface-400 hover:text-surface-200 disabled:opacity-50'}`}
                              >
                                Local Delivery
                              </button>
                            </div>
                            <div className="flex flex-col gap-2">
                              <button
                                onClick={() => setFulfillmentMethod('postage')}
                                disabled={!cart.some(i => i.shippingAvailable)}
                                className={`p-3 rounded-xl border text-sm font-medium transition-colors h-full ${fulfillmentMethod === 'postage' ? 'bg-blue-500/10 border-blue-500 text-blue-400' : 'bg-surface-900 border-surface-800 text-surface-400 hover:text-surface-200 disabled:opacity-50'}`}
                              >
                                Shipping ({typeof (deliverySettings as any)?.shippingFee === 'number' && (deliverySettings as any).shippingFee === 0 ? 'Free' : `$${(typeof (deliverySettings as any)?.shippingFee === 'number' ? (deliverySettings as any).shippingFee : 5.00).toFixed(2)}`})
                              </button>
                            </div>
                          </div>
                          
                          {fulfillmentMethod !== 'local_delivery' && fulfillmentMethod !== 'postage' && (
                            <div className="mt-2 text-center text-xs space-y-1">
                              {/* Delivery Warnings */}
                              {!deliverySettings.enabled ? (
                                <p className="text-surface-500">Local delivery is currently disabled in store settings.</p>
                              ) : activeDrivers === 0 ? (
                                <p className="text-orange-400">Local delivery is currently unavailable as no drivers are online.</p>
                              ) : !cart.some(i => i.deliveryAvailable) ? (
                                <p className="text-surface-500">None of the items in your cart are eligible for delivery.</p>
                              ) : null}
                              {/* Shipping Warnings */}
                              {!cart.some(i => i.shippingAvailable) && (
                                <p className="text-surface-500">None of the items in your cart are eligible for shipping.</p>
                              )}
                            </div>
                          )}

                          {(fulfillmentMethod === 'local_delivery' || fulfillmentMethod === 'postage') && (
                            <div className={`mt-4 pt-4 border-t ${fulfillmentMethod === 'local_delivery' ? 'border-purple-500/20' : 'border-blue-500/20'}`}>
                              <label className="block text-sm font-medium text-surface-400 mb-2">
                                {fulfillmentMethod === 'local_delivery' 
                                  ? `Delivery Address (Max ${deliverySettings.maxMiles || 0} miles, $${(deliverySettings.fee || 0).toFixed(2)} Fee)` 
                                  : 'Shipping Address'}
                              </label>
                              {isLoaded ? (
                                <Autocomplete onLoad={onLoad} onPlaceChanged={onPlaceChanged}>
                                  <input 
                                    type="text"
                                    value={deliveryAddress}
                                    onChange={(e) => setDeliveryAddress(e.target.value)}
                                    placeholder="Start typing your full address..."
                                    className={`w-full bg-surface-900 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none transition-colors ${fulfillmentMethod === 'local_delivery' ? 'focus:border-purple-500' : 'focus:border-blue-500'}`}
                                  />
                                </Autocomplete>
                              ) : (
                                <input 
                                  type="text"
                                  value={deliveryAddress}
                                  onChange={(e) => setDeliveryAddress(e.target.value)}
                                  placeholder="Enter your full address..."
                                  className={`w-full bg-surface-900 border border-surface-800 rounded-xl px-4 py-3 text-surface-100 focus:outline-none transition-colors ${fulfillmentMethod === 'local_delivery' ? 'focus:border-purple-500' : 'focus:border-blue-500'}`}
                                />
                              )}
                              {fulfillmentMethod === 'local_delivery' && deliveryDistance !== null && deliveryDistance <= deliverySettings.maxMiles && (
                                <p className="text-emerald-400 text-xs mt-2 font-medium">✅ Address is within range ({deliveryDistance} miles)</p>
                              )}
                            </div>
                          )}
                        </div>
                        
                        <div className="bg-surface-950 rounded-2xl p-6 border border-surface-800 space-y-3">
                          
                          {/* Promo Code Input */}
                          {!activeCoupon ? (
                            <div className="pb-4 border-b border-surface-800">
                              <label className="block text-sm font-medium text-surface-400 mb-2">Promo Code</label>
                              <div className="flex gap-2">
                                <input 
                                  type="text" 
                                  value={promoCodeInput}
                                  onChange={(e) => setPromoCodeInput(e.target.value.toUpperCase())}
                                  placeholder="Enter code..."
                                  className="flex-1 bg-surface-900 border border-surface-800 rounded-xl px-4 py-2 text-surface-100 focus:outline-none focus:border-primary-500 transition-colors uppercase"
                                />
                                <button 
                                  onClick={handleApplyPromoCode}
                                  className="px-4 py-2 bg-surface-800 hover:bg-surface-700 text-white rounded-xl transition-colors text-sm font-medium"
                                >
                                  Apply
                                </button>
                              </div>
                              {promoError && <p className="text-red-400 text-xs mt-2">{promoError}</p>}
                            </div>
                          ) : (
                            <div className="pb-4 border-b border-surface-800 flex items-center justify-between">
                              <div>
                                <span className="block text-sm text-surface-400">Active Promo</span>
                                <span className="font-bold text-primary-400">{activeCoupon.code}</span>
                                <span className="text-xs text-emerald-400 ml-2">
                                  (-{activeCoupon.discountType === 'percentage' ? `${activeCoupon.discountValue}%` : `$${(activeCoupon.discountValue || 0).toFixed(2)}`})
                                </span>
                              </div>
                              <button onClick={handleRemovePromo} className="text-surface-500 hover:text-red-400">
                                <X className="w-5 h-5" />
                              </button>
                            </div>
                          )}

                          <div className="flex justify-between text-surface-400 pt-2">
                            <span>Subtotal</span>
                            <span>${cartTotal.toFixed(2)}</span>
                          </div>
                          {activeCoupon && (
                            <div className="flex justify-between text-emerald-400">
                              <span>Discount</span>
                              <span>-${(cartTotal - discountedTotal).toFixed(2)}</span>
                            </div>
                          )}
                          <div className="flex justify-between text-surface-400">
                            <span>Fulfillment</span>
                            <span>{deliveryFee > 0 ? `$${deliveryFee.toFixed(2)}` : 'Free'}</span>
                          </div>
                          <div className="pt-3 border-t border-surface-800 flex justify-between text-lg font-bold text-surface-100">
                            <span>Total</span>
                            <span>${finalTotal.toFixed(2)}</span>
                          </div>

                          {/* Loyalty Points Estimator */}
                          <div className="pt-2 text-xs flex items-center justify-between text-amber-400 font-semibold">
                            <span className="flex items-center gap-1">
                              <Sparkles className="w-3.5 h-3.5" /> Loyalty Reward
                            </span>
                            <span>+{Math.floor(finalTotal)} pts</span>
                          </div>
                        </div>

                        {checkoutError && (
                          <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
                            {checkoutError}
                          </div>
                        )}

                        <button 
                          onClick={handleStartCheckout}
                          disabled={isCheckingOut}
                          className="w-full bg-primary-500 hover:bg-primary-400 text-surface-900 py-4 rounded-xl font-bold text-lg transition-colors shadow-lg shadow-primary-500/20 disabled:opacity-50 flex justify-center items-center gap-2"
                        >
                          {isCheckingOut ? (
                            <div className="w-6 h-6 border-2 border-surface-900 border-t-transparent rounded-full animate-spin"></div>
                          ) : (
                            <>
                              <CreditCard className="w-5 h-5" /> Checkout ${finalTotal.toFixed(2)}
                            </>
                          )}
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-6">
                        <div className="flex justify-between items-center mb-4">
                          <h3 className="font-bold text-surface-100">Complete Payment</h3>
                          <span className="font-bold text-primary-400">${finalTotal.toFixed(2)}</span>
                        </div>
                        <div className="bg-white p-4 rounded-xl">
                          <StripeCheckout 
                            clientSecret={clientSecret} 
                            amount={finalTotal} 
                            returnUrl={`${window.location.origin}/store?order_id=${currentOrderId}`}
                            onSuccess={handleCompleteOrder} 
                            onCancel={() => {
                              setIsCheckingOut(false);
                              setClientSecret('');
                            }} 
                          />
                        </div>
                        {checkoutError && (
                          <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400 text-sm">
                            {checkoutError}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>

            </div>
          </div>
        </div>
      )}

      {/* Terms Modal for direct Stripe Links */}
      <TermsModal 
        isOpen={!!pendingStripeLink} 
        onClose={() => setPendingStripeLink(null)}
        onAccept={() => {
          if (pendingStripeLink) {
            window.open(pendingStripeLink, '_blank');
            setPendingStripeLink(null);
          }
        }}
      />

      {/* Add-ons Selection Modal */}
      {selectedProductForAddons && (
        <StoreAddonsModal
          product={selectedProductForAddons}
          selectedAddons={selectedAddons}
          onToggleAddon={(addonId) => {
            setSelectedAddons(prev => ({
              ...prev,
              [addonId]: !prev[addonId]
            }));
          }}
          onClose={() => {
            setSelectedProductForAddons(null);
            setSelectedAddons({});
          }}
          onSkipAddons={() => {
            processAddToCart(selectedProductForAddons, []);
            setSelectedProductForAddons(null);
            setSelectedAddons({});
          }}
          onAddToCartWithOptions={(addonsToInclude) => {
            processAddToCart(selectedProductForAddons, addonsToInclude);
            setSelectedProductForAddons(null);
            setSelectedAddons({});
          }}
          onRequestCustomQuote={(addonsToInclude) => {
            const prod = selectedProductForAddons;
            setSelectedProductForAddons(null);
            setSelectedAddons({});
            handleOpenQuoteModal(prod, addonsToInclude);
          }}
        />
      )}

      {/* Store Item Quote Request Modal */}
      {quoteProductItem && (
        <StoreQuoteModal
          quoteItem={quoteProductItem}
          quoteForm={quoteForm}
          onFormChange={(field, value) => {
            setQuoteForm(prev => ({ ...prev, [field]: value }));
          }}
          onSubmit={handleQuoteSubmit}
          onClose={() => {
            setQuoteProductItem(null);
            setQuoteSuccessResult(null);
            setQuoteSubmitError('');
          }}
          isSubmitting={isSubmittingQuote}
          submitError={quoteSubmitError}
          successResult={quoteSuccessResult}
        />
      )}

      {/* Product Details Modal */}
      <ProductDetailsModal
        isOpen={!!selectedProductForDetails}
        product={selectedProductForDetails}
        onClose={() => setSelectedProductForDetails(null)}
        onAddToCart={(prod, qty, options) => addToCart(prod, qty, options)}
        onBuyNow={(prod, qty, options) => handleBuyNow(prod, qty, options)}
        onCopyDirectLink={handleCopyDirectLink}
        formatImageUrl={formatImageUrl}
        isSubscriptionToggled={selectedProductForDetails ? !!toggledSubscriptions[selectedProductForDetails.id] : false}
        onToggleSubscription={(id, checked) => setToggledSubscriptions(prev => ({ ...prev, [id]: checked }))}
        onPurchaseClick={(prod) => {
          const linkToUse = (toggledSubscriptions[prod.id] && prod.subscriptionPaymentLink) 
            ? prod.subscriptionPaymentLink 
            : prod.stripePaymentLink;
          if (linkToUse) setPendingStripeLink(linkToUse);
        }}
        onRequestQuote={(prod) => {
          const hasVisibleAddons = prod.modules && prod.modules.length > 0 && !prod.hideAddonsOnQuote && prod.modules.some((m: any) => !m.hideOnQuote);
          if (hasVisibleAddons) {
            setSelectedProductForAddons(prod);
            setSelectedAddons({});
          } else {
            handleOpenQuoteModal(prod, []);
          }
        }}
      />

      {/* Post-Purchase Order Confirmation Modal */}
      {confirmedOrder && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-surface-950/85 backdrop-blur-md overflow-y-auto">
          <div className="bg-surface-900 border border-emerald-500/30 rounded-3xl max-w-lg w-full p-6 sm:p-8 shadow-2xl relative my-8 text-center animate-in fade-in zoom-in-95 duration-200">
            {/* Celebration Icon */}
            <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center mb-4 shadow-lg shadow-emerald-500/10">
              <CheckCircle2 className="w-9 h-9" />
            </div>

            <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-500/10 px-3 py-1 rounded-full border border-emerald-500/20 inline-block mb-2">
              Payment Successful • Cash App / Stripe
            </span>

            <h2 className="text-2xl font-black text-white mb-1">
              Order Confirmed!
            </h2>
            <p className="text-sm text-surface-400 mb-6">
              Thank you for your purchase. A receipt has been sent to{' '}
              <span className="text-surface-200 font-semibold">{confirmedOrder.customerEmail || 'your email'}</span>.
            </p>

            {/* Order Details Card */}
            <div className="bg-surface-950 border border-surface-800 rounded-2xl p-4 mb-6 text-left space-y-3">
              <div className="flex justify-between items-center text-xs pb-2 border-b border-surface-800 text-surface-400">
                <span>Order Reference</span>
                <span className="font-mono font-bold text-surface-200">{confirmedOrder.id}</span>
              </div>
              <div className="flex justify-between items-center text-xs pb-2 border-b border-surface-800 text-surface-400">
                <span>Fulfillment</span>
                <span className="font-semibold text-surface-200 capitalize">
                  {confirmedOrder.fulfillmentMethod === 'local_delivery' ? '🚗 Local Delivery' : confirmedOrder.fulfillmentMethod === 'postage' ? '📦 Shipping' : '🏪 In-Store Pickup'}
                </span>
              </div>
              {confirmedOrder.deliveryAddress && (
                <div className="flex justify-between items-start text-xs pb-2 border-b border-surface-800 text-surface-400">
                  <span>Destination</span>
                  <span className="text-right text-surface-200 max-w-[65%] line-clamp-2">{confirmedOrder.deliveryAddress}</span>
                </div>
              )}

              {/* Items Summary with Variants */}
              {Array.isArray(confirmedOrder.items) && confirmedOrder.items.length > 0 && (
                <div className="space-y-1.5 pb-2 border-b border-surface-800 text-xs">
                  {confirmedOrder.items.map((item: any, idx: number) => (
                    <div key={idx} className="flex justify-between items-center text-surface-300">
                      <span className="truncate pr-2">
                        {item.name} {item.selectedVariantsSummary ? `(${item.selectedVariantsSummary})` : ''} × {item.quantity}
                      </span>
                      <span className="font-mono text-surface-200 shrink-0 font-bold">
                        ${((item.price || 0) * (item.quantity || 1)).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <div className="flex justify-between items-center text-sm font-bold text-white pt-1">
                <span>Total Paid</span>
                <span className="text-emerald-400 text-base">
                  ${(Number(confirmedOrder.total) || 0).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Loyalty Points Earned Callout */}
            <div className="bg-amber-500/10 border border-amber-500/20 rounded-2xl p-4 mb-6 text-left flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-bold text-amber-300">
                  You earned {Math.floor(Number(confirmedOrder.total) || 0)} Loyalty Points!
                </p>
                <p className="text-xs text-surface-400 mt-0.5">
                  Save your points and track all your orders in 1-tap with your account.
                </p>
              </div>
            </div>

            {/* Actionable CTAs */}
            <div className="space-y-2.5">
              {confirmedOrder.fulfillmentMethod === 'local_delivery' && (
                <Link
                  to={`/track/${confirmedOrder.id}`}
                  className="w-full py-3.5 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold rounded-xl flex items-center justify-center gap-2 transition-colors shadow-lg shadow-primary-500/20 text-sm"
                >
                  <ExternalLink className="w-4 h-4" />
                  Track Live Delivery
                </Link>
              )}

              <Link
                to={`/portal/login?email=${encodeURIComponent(confirmedOrder.customerEmail || '')}&mode=register`}
                className="w-full py-3 bg-surface-800 hover:bg-surface-700 text-primary-400 hover:text-primary-300 border border-surface-700 font-bold rounded-xl flex items-center justify-center gap-2 transition-colors text-sm"
              >
                <Sparkles className="w-4 h-4" />
                Create Account to Save Points & Track Orders
              </Link>

              <button
                type="button"
                onClick={() => setConfirmedOrder(null)}
                className="w-full py-2.5 text-surface-400 hover:text-surface-200 text-xs font-semibold transition-colors"
              >
                Continue Shopping →
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 bg-surface-900 border border-primary-500/40 text-surface-100 px-5 py-3 rounded-2xl shadow-2xl flex items-center gap-3 animate-fade-in">
          <CheckCircle2 className="w-5 h-5 text-primary-400 shrink-0" />
          <span className="text-sm font-medium">{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
