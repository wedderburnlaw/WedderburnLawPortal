import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, setDoc, getDoc, addDoc, serverTimestamp, writeBatch, increment } from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { Plus, Minus, Trash2, ShoppingCart, QrCode, CreditCard, Banknote, X, AlertCircle, ScanLine, Percent, ChevronUp, ChevronDown, Check, Sparkles, Layers, Star, CheckCircle2, Copy, ExternalLink, Smartphone, DollarSign, ArrowRight, ShieldCheck, RefreshCw, AlertTriangle } from 'lucide-react';
import QRCode from 'react-qr-code';
import { BarcodeScanner } from '../../components/BarcodeScanner';
import { useScannerGun } from '../../hooks/useScannerGun';
import { useInventory } from '../../hooks/useInventory';
import { useCustomers } from '../../hooks/useCustomers';
import { inventoryService } from '../../services/inventoryService';
import { startSquareTransaction, getSquareTransactionUrl, isSquareConfigured } from '../../utils/squarePosApi';
import { useLocationContext } from '../../contexts/LocationContext';

import { Customer, Product, CartItem } from '../../types';
import { loyaltyService } from '../../services/loyaltyService';
import { PosCartSummaryView } from '../../views/dashboard/pos/PosCartSummaryView';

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

// Tax rate presets (NJ UEZ 3.3125%, Standard NJ 6.625%, 0% Tax Exempt)
export const TAX_PRESETS = [
  { label: 'NJ Standard (6.625%)', rate: 0.06625 },
  { label: 'NJ UEZ Reduced (3.3125%)', rate: 0.033125 },
  { label: 'Tax Exempt (0%)', rate: 0.0 },
  { label: '8% Example', rate: 0.08 },
];

export function PosModule({ adminName }: { adminName: string }) {
  const { products } = useInventory();
  const { customers } = useCustomers();
  const { activeLocationId } = useLocationContext();
  const [cart, setCart] = useState<CartItem[]>([]);
  
  // Dynamic Tax Rate (stored in localStorage with fallback to Firestore/default)
  const [taxRate, setTaxRate] = useState<number>(() => {
    const saved = localStorage.getItem('pos_tax_rate');
    return saved !== null ? parseFloat(saved) : 0.06625;
  });
  const [showTaxSelector, setShowTaxSelector] = useState(false);
  const [customTaxInput, setCustomTaxInput] = useState('');

  // Mobile cart sheet toggle
  const [isMobileCartOpen, setIsMobileCartOpen] = useState(false);

  // Modals
  const [isAddProductModalOpen, setIsAddProductModalOpen] = useState(false);
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState(false);
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [pendingOrderId, setPendingOrderId] = useState<string | null>(null);
  const [selectedPaymentMethod, setSelectedPaymentMethod] = useState<'square' | 'stripe' | 'cash' | 'qr' | 'manual' | 'loyalty'>('square');
  const [posLoyaltySettings, setPosLoyaltySettings] = useState<any>(null);
  const [squarePlatform, setSquarePlatform] = useState<'ios' | 'android'>(() => {
    return typeof navigator !== 'undefined' && /Android/i.test(navigator.userAgent) ? 'android' : 'ios';
  });
  const [cashTendered, setCashTendered] = useState<string>('');

  useEffect(() => {
    loyaltyService.getSettings().then(setPosLoyaltySettings).catch(() => {});
  }, []);

  // Product Module / Selection Customization Modal
  const [configuringProduct, setConfiguringProduct] = useState<Product | null>(null);
  const [editingCartLineId, setEditingCartLineId] = useState<string | null>(null);
  const [selectedModuleIds, setSelectedModuleIds] = useState<string[]>([]);

  // Post-Order Completion & Google Review Reward Modal
  const [completedOrderReceipt, setCompletedOrderReceipt] = useState<{
    orderId: string;
    total: number;
    paymentMethod: string;
    reviewCode: string;
    pointsEarned?: number;
  } | null>(null);
  const [reviewSettings, setReviewSettings] = useState<any>(null);
  const [copiedReviewCode, setCopiedReviewCode] = useState(false);

  // Subscribe to real-time Google Reviews settings
  useEffect(() => {
    const unsub = onSnapshot(doc(db, 'settings', 'reviews'), (snap) => {
      if (snap.exists()) setReviewSettings(snap.data());
    });
    return () => unsub();
  }, []);

  // Load persistent tax rate if configured in Firestore settings/pos
  useEffect(() => {
    const fetchTaxSetting = async () => {
      try {
        const snap = await getDoc(doc(db, 'settings', 'pos'));
        if (snap.exists() && typeof snap.data().taxRate === 'number') {
          setTaxRate(snap.data().taxRate);
        }
      } catch (e) {
        // Fallback to local state
      }
    };
    fetchTaxSetting();
  }, []);

  const handleUpdateTaxRate = (newRate: number) => {
    setTaxRate(newRate);
    localStorage.setItem('pos_tax_rate', newRate.toString());
    setShowTaxSelector(false);
    // Optionally persist to settings/pos
    setDoc(doc(db, 'settings', 'pos'), { taxRate: newRate }, { merge: true }).catch(() => {});
  };
  
  // Add Product Form
  const [newProductName, setNewProductName] = useState('');
  const [newProductPrice, setNewProductPrice] = useState('');
  const [newProductCategory, setNewProductCategory] = useState('General');
  const [newProductStock, setNewProductStock] = useState('0');
  const [newProductSku, setNewProductSku] = useState('');

  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [manualCustomerInput, setManualCustomerInput] = useState<string>('');

  const handleAddProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProductName.trim() || !newProductPrice) return;
    const parsedPrice = parseFloat(newProductPrice);
    if (isNaN(parsedPrice)) {
      alert("Please enter a valid price.");
      return;
    }
    const parsedStock = parseInt(newProductStock, 10);

    try {
      await inventoryService.addProduct({
        name: newProductName.trim(),
        price: parsedPrice,
        category: newProductCategory || 'General',
        stock: isNaN(parsedStock) ? 0 : parsedStock,
        sku: newProductSku.trim(),
        color: ['bg-red-500', 'bg-blue-500', 'bg-emerald-500', 'bg-purple-500', 'bg-amber-500'][Math.floor(Math.random() * 5)],
        createdAt: new Date().toISOString()
      }, activeLocationId);
      setIsAddProductModalOpen(false);
      setNewProductName('');
      setNewProductPrice('');
      setNewProductStock('0');
      setNewProductSku('');
    } catch (err) {
      console.error("Error adding product:", err);
      alert("Failed to save product.");
    }
  };

  const handleScan = (barcode: string) => {
    // If the "Add New Product" modal is open, let them scan the SKU
    if (isAddProductModalOpen) {
      setNewProductSku(barcode);
      setIsScannerOpen(false);
      return;
    }

    // Otherwise, we are ringing up an item!
    const product = products.find(p => p.sku === barcode);
    if (product) {
      addToCart(product);
      setIsScannerOpen(false); // Close camera if open
      // Optional: Play a barcode beep sound here
    } else {
      // Auto-open the add product modal with this SKU
      setNewProductSku(barcode);
      setIsAddProductModalOpen(true);
      setIsScannerOpen(false);
    }
  };

  useScannerGun(handleScan);

  const handleProductClick = (product: Product) => {
    if (product.modules && product.modules.length > 0) {
      setConfiguringProduct(product);
      setEditingCartLineId(null);
      // Preselect free/included modules by default
      const defaultSelected = product.modules
        .filter((m: any) => m.isFree || m.price === 0)
        .map((m: any) => m.id);
      setSelectedModuleIds(defaultSelected);
    } else {
      addToCart(product);
    }
  };

  const addToCart = (product: Product) => {
    setCart(prev => {
      const existing = prev.find(item => item.id === product.id && (!item.selectedModules || item.selectedModules.length === 0));
      
      if (!product.allowOversell && !product.unlimitedStock) {
        const currentQty = existing ? existing.quantity : 0;
        if (currentQty >= product.stock) {
          alert(`Cannot add more ${product.name}. Stock limit reached.`);
          return prev;
        }
      }

      if (existing) {
        return prev.map(item => (item.id === product.id && (!item.selectedModules || item.selectedModules.length === 0)) ? { ...item, quantity: item.quantity + 1 } : item);
      }
      return [...prev, { ...product, cartLineId: `${product.id}-${Date.now()}`, quantity: 1 }];
    });
  };

  const handleSaveConfiguredProduct = () => {
    if (!configuringProduct) return;

    const allModules = configuringProduct.modules || [];
    const chosenModules = allModules.filter((m: any) => selectedModuleIds.includes(m.id));
    const modulesSum = chosenModules.reduce((sum: number, m: any) => sum + (Number(m.price) || 0), 0);
    const unitPrice = (Number(configuringProduct.price) || 0) + modulesSum;

    setCart(prev => {
      if (editingCartLineId) {
        return prev.map(item => {
          if ((item.cartLineId || item.id) === editingCartLineId) {
            return {
              ...item,
              price: unitPrice,
              basePrice: configuringProduct.price,
              selectedModules: chosenModules,
            };
          }
          return item;
        });
      } else {
        const newLineId = `${configuringProduct.id}-${Date.now()}`;
        const newItem: CartItem = {
          ...configuringProduct,
          cartLineId: newLineId,
          price: unitPrice,
          basePrice: configuringProduct.price,
          selectedModules: chosenModules,
          quantity: 1,
        };
        return [...prev, newItem];
      }
    });

    setConfiguringProduct(null);
    setEditingCartLineId(null);
    setSelectedModuleIds([]);
  };

  const handleEditCartItemSelections = (item: CartItem) => {
    const origProduct = products.find(p => p.id === item.id) || item;
    setConfiguringProduct(origProduct);
    setEditingCartLineId(item.cartLineId || item.id);
    setSelectedModuleIds((item.selectedModules || []).map((m: any) => m.id));
  };

  const updateQuantity = (lineKey: string, delta: number) => {
    setCart(prev => {
      return prev.map(item => {
        const currentKey = item.cartLineId || item.id;
        if (currentKey === lineKey) {
          const newQ = item.quantity + delta;
          if (delta > 0 && !item.allowOversell && newQ > item.stock) {
            alert(`Cannot add more ${item.name}. Stock limit reached.`);
            return item;
          }
          return newQ > 0 ? { ...item, quantity: newQ } : item;
        }
        return item;
      });
    });
  };

  const removeFromCart = (lineKey: string) => {
    setCart(prev => prev.filter(item => (item.cartLineId || item.id) !== lineKey));
  };

  const subtotal = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const tax = Number((subtotal * taxRate).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));

  const handleInitiateCheckout = async () => {
    try {
      const sanitizedItems = cart.map(item => ({
        id: item.id,
        cartLineId: item.cartLineId || item.id,
        name: item.name,
        price: item.price,
        basePrice: item.basePrice ?? item.price,
        quantity: item.quantity,
        selectedModules: (item.selectedModules || []).map((m: any) => ({
          id: m.id || '',
          name: m.name || '',
          price: Number(m.price) || 0,
          isFree: !!m.isFree,
          category: m.category || ''
        })),
        category: item.category || 'General',
        sku: item.sku || '',
        imageUrl: item.imageUrl || '',
        loyaltyEligible: item.loyaltyEligible !== false,
        loyaltyPoints: typeof item.loyaltyPoints === 'number' && item.loyaltyPoints > 0 ? item.loyaltyPoints : 0
      }));

      // Create a pending order immediately
      const orderRef = await addDoc(collection(db, 'pos_orders'), {
        items: sanitizedItems,
        subtotal,
        tax,
        taxRate,
        total,
        cashier: adminName,
        status: 'pending',
        locationId: activeLocationId,
        timestamp: serverTimestamp()
      });
      setPendingOrderId(orderRef.id);
      setCashTendered(total.toFixed(2));
      setIsCheckoutModalOpen(true);
    } catch (err) {
      console.error("Error creating pending order", err);
      alert("Failed to initiate checkout.");
    }
  };

  useEffect(() => {
    if (!pendingOrderId) return;
    
    // Listen to the pending order to see if the customer paid on their phone
    const orderRef = doc(db, 'pos_orders', pendingOrderId);
    const unsubscribe = onSnapshot(orderRef, async (docSnap) => {
      if (docSnap.exists()) {
        const data = docSnap.data();
        if (data.status === 'paid') {
          // The customer paid via the public portal!
          await processSuccessfulOrder(pendingOrderId, data.customerEmail, 'qr');
        }
      }
    });

    return () => unsubscribe();
  }, [pendingOrderId]);

  const processSuccessfulOrder = async (orderId: string, customerEmailParam: string | undefined, method: string) => {
    try {
      // 1. Resolve Customer ID and Email
      let custId = selectedCustomerId || null;
      let custEmail = (customerEmailParam || '').trim().toLowerCase();

      // If manual customer input was provided (email or phone)
      if (!custId && manualCustomerInput.trim()) {
        const queryVal = manualCustomerInput.trim().toLowerCase();
        const matched = customers.find(c => 
          c.id === queryVal || 
          c.email?.toLowerCase() === queryVal || 
          (c.phone && c.phone.replace(/\D/g, '') === queryVal.replace(/\D/g, ''))
        );
        if (matched) {
          custId = matched.id;
          custEmail = matched.email?.toLowerCase() || custEmail;
        } else if (queryVal.includes('@')) {
          custEmail = queryVal;
        }
      }

      // 2. Calculate Loyalty Points earned
      const loyaltySettings = await loyaltyService.getSettings();
      const pointsToEarn = method === 'loyalty_points' ? 0 : loyaltyService.calculateOrderPoints({
        total,
        paymentMethod: method,
        items: cart
      }, loyaltySettings);

      const batch = writeBatch(db);
      
      // 3. Mark order completed
      const orderRef = doc(db, 'pos_orders', orderId);
      const invoiceNumber = `INV-POS-${orderId.slice(-6).toUpperCase()}`;
      const invoiceRef = doc(db, 'invoices', orderId);
      const clientName = (customers.find(c => c.id === custId)?.name) || (custEmail ? custEmail.split('@')[0] : 'In-Store Customer');
      const clientPhone = manualCustomerInput.includes('@') ? '' : manualCustomerInput.trim();

      batch.set(orderRef, {
        status: 'completed',
        paymentMethod: method,
        customerId: custId || (custEmail ? custEmail : null),
        customerEmail: custEmail || undefined,
        customerName: clientName,
        customerPhone: clientPhone || null,
        invoiceNumber,
        invoiceId: orderId,
        loyaltyPointsAwarded: true,
        loyaltyPointsEarned: pointsToEarn,
        completedAt: serverTimestamp()
      }, { merge: true });

      // Generate paired invoice document in 'invoices' collection
      batch.set(invoiceRef, {
        id: orderId,
        orderId: orderId,
        invoiceNumber,
        type: 'invoice',
        status: 'paid',
        clientName,
        clientEmail: custEmail || 'guest@pos.local',
        clientPhone: clientPhone || null,
        customerId: custId || (custEmail ? custEmail : null),
        items: cart.map(it => ({
          description: it.name + (it.selectedModules && it.selectedModules.length > 0 ? ` (+${it.selectedModules.length} options)` : ''),
          quantity: Number(it.quantity || 1),
          unitPrice: Number(it.price || 0),
          total: Number(it.price || 0) * Number(it.quantity || 1)
        })),
        subtotal,
        tax,
        totalAmount: total,
        paidAmount: total,
        dueDate: new Date().toISOString().split('T')[0],
        notes: `POS Register checkout (${method})`,
        source: 'pos_checkout',
        paymentMethod: method,
        createdAt: serverTimestamp(),
        paidAt: serverTimestamp()
      }, { merge: true });

      // 4. Deduct Inventory Stock (only for tracked items)
      cart.forEach(item => {
        if (!item.unlimitedStock) {
          const productRef = doc(db, 'pos_products', item.id);
          batch.set(productRef, { stock: increment(-item.quantity) }, { merge: true });
        }
      });
      
      // 5. Update or Create Customer CRM Record
      if (custId) {
        const customerRef = doc(db, 'pos_customers', custId);
        const updates: any = {
          totalSpent: increment(total),
          lastPurchaseDate: serverTimestamp()
        };
        if (pointsToEarn > 0) {
          updates.loyaltyPoints = increment(pointsToEarn);
        }
        batch.set(customerRef, updates, { merge: true });
      } else if (custEmail) {
        const existingCust = customers.find(c => c.email?.toLowerCase() === custEmail);
        if (existingCust) {
          const customerRef = doc(db, 'pos_customers', existingCust.id);
          const updates: any = {
            totalSpent: increment(total),
            lastPurchaseDate: serverTimestamp()
          };
          if (pointsToEarn > 0) {
            updates.loyaltyPoints = increment(pointsToEarn);
          }
          batch.set(customerRef, updates, { merge: true });
          batch.set(orderRef, { customerId: existingCust.id }, { merge: true });
        } else {
          const newCustomerRef = doc(db, 'pos_customers', custEmail);
          batch.set(newCustomerRef, {
            email: custEmail,
            firstName: 'In-Store',
            lastName: 'Customer',
            phone: manualCustomerInput.includes('@') ? '' : manualCustomerInput.trim(),
            notes: `Auto-created from POS ${method} checkout.`,
            tags: ['In-Store Customer'],
            totalSpent: total,
            loyaltyPoints: pointsToEarn,
            createdAt: serverTimestamp(),
            lastPurchaseDate: serverTimestamp()
          }, { merge: true });
          batch.set(orderRef, { customerId: newCustomerRef.id }, { merge: true });
        }
      }

      await batch.commit();

      // Dispatch receipt via email & SMS if customer contact was provided
      if (custEmail && custEmail.includes('@')) {
        try {
          fetch('/api/invoice-send', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              invoiceId: invoiceNumber,
              clientName,
              clientEmail: custEmail,
              clientPhone: clientPhone || undefined,
              amount: total.toFixed(2),
              dueDate: new Date().toISOString().split('T')[0],
              notes: `Thank you for your in-store purchase!`,
              type: 'invoice',
              items: cart.map(it => ({
                description: it.name + (it.selectedModules && it.selectedModules.length > 0 ? ` (+${it.selectedModules.length} options)` : ''),
                quantity: Number(it.quantity || 1),
                unitPrice: Number(it.price || 0),
                total: Number(it.price || 0) * Number(it.quantity || 1)
              })),
              checkoutUrl: `${window.location.origin}/checkout?order=${orderId}`
            })
          }).catch(err => console.warn("POS auto-email receipt notice:", err));
        } catch {
          // ignore background send error
        }
      }

      const orderKey = orderId || `POS-${Date.now().toString().slice(-6)}`;
      const dynCode = `REV-${orderKey.slice(-5).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

      setCompletedOrderReceipt({
        orderId: orderKey,
        total: total,
        paymentMethod: method,
        reviewCode: dynCode,
        pointsEarned: pointsToEarn
      });

      setCart([]);
      setSelectedCustomerId('');
      setManualCustomerInput('');
      setPendingOrderId(null);
      setIsCheckoutModalOpen(false);
    } catch (err) {
      console.error("Error processing successful order", err);
      alert("Failed to process order.");
    }
  };

  const handleCashPayment = () => {
    if (window.confirm(`Did you receive $${total.toFixed(2)} in cash?`)) {
      processSuccessfulOrder(pendingOrderId, undefined, 'cash');
    }
  };

  const handleSquarePayment = (platform: 'ios' | 'android') => {
    if (!pendingOrderId) {
      alert("Order not fully initialized yet. Please try again in a second.");
      return;
    }
    startSquareTransaction(total, pendingOrderId, platform, 'pos');
  };



  const paymentLink = pendingOrderId ? `${window.location.origin}/pay/${pendingOrderId}` : '';

  return (
    <div className="flex-1 w-full h-full min-h-0 flex flex-col md:flex-row overflow-y-auto overscroll-contain md:overflow-hidden bg-surface-950 custom-scrollbar pb-28 md:pb-0">
      
      {/* Product Grid Area */}
      <div className="flex-1 flex flex-col min-h-0 md:h-full border-b md:border-b-0 md:border-r border-surface-800">
        <div className="p-4 sm:p-6 border-b border-surface-800 flex flex-wrap justify-between items-center gap-3 bg-surface-900 z-10 shrink-0">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-surface-100">Point of Sale</h2>
            <p className="text-xs text-surface-400 hidden sm:block">Touch-screen register & barcode scanner</p>
          </div>
          <div className="flex items-center gap-2">
            {/* Tax Rate Quick Switcher */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowTaxSelector(!showTaxSelector)}
                className="flex items-center gap-1.5 px-3 py-2 bg-surface-800 hover:bg-surface-750 text-surface-200 rounded-xl text-xs font-semibold border border-surface-700 transition-colors"
                title="Configure Tax Rate"
              >
                <Percent className="w-3.5 h-3.5 text-amber-400" />
                <span>Tax: {(taxRate * 100).toFixed(taxRate * 100 % 1 === 0 ? 0 : 3)}%</span>
              </button>

              {showTaxSelector && (
                <div className="absolute right-0 mt-2 w-64 bg-surface-900 border border-surface-700 rounded-2xl p-3 shadow-2xl z-50 space-y-2 text-xs">
                  <div className="font-bold text-surface-100 pb-1 border-b border-surface-800 flex justify-between items-center">
                    <span>Sales Tax Rate</span>
                    <button onClick={() => setShowTaxSelector(false)} className="text-surface-400 hover:text-surface-200">
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="space-y-1">
                    {TAX_PRESETS.map((preset) => (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => handleUpdateTaxRate(preset.rate)}
                        className={`w-full text-left px-2.5 py-1.5 rounded-lg flex justify-between items-center transition-colors ${
                          Math.abs(taxRate - preset.rate) < 0.0001
                            ? 'bg-amber-500/20 text-amber-400 font-bold border border-amber-500/30'
                            : 'hover:bg-surface-800 text-surface-300'
                        }`}
                      >
                        <span>{preset.label}</span>
                        {Math.abs(taxRate - preset.rate) < 0.0001 && <span className="text-[10px]">✓</span>}
                      </button>
                    ))}
                  </div>

                  <div className="pt-2 border-t border-surface-800 flex gap-1.5">
                    <input
                      type="number"
                      step="0.001"
                      placeholder="Custom %"
                      value={customTaxInput}
                      onChange={e => setCustomTaxInput(e.target.value)}
                      className="flex-1 bg-surface-950 border border-surface-700 rounded-lg px-2 py-1 text-surface-100 text-xs focus:outline-none focus:border-amber-500"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        const parsed = parseFloat(customTaxInput);
                        if (!isNaN(parsed) && parsed >= 0) {
                          handleUpdateTaxRate(parsed / 100);
                          setCustomTaxInput('');
                        }
                      }}
                      className="px-2.5 py-1 bg-amber-500 hover:bg-amber-400 text-surface-950 font-bold rounded-lg transition-colors"
                    >
                      Set
                    </button>
                  </div>
                </div>
              )}
            </div>

            <button 
              onClick={() => setIsScannerOpen(true)}
              className="flex items-center justify-center p-2.5 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-xl transition-colors border border-surface-700"
              title="Scan Barcode"
            >
              <ScanLine className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 p-3 sm:p-6 overflow-y-auto custom-scrollbar">
          {products.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-surface-500 py-16">
              <PackageIcon className="w-16 h-16 mb-4 opacity-50" />
              <p className="text-lg">No products found. Add an item to start selling!</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-2.5 sm:gap-4">
              {products.map(product => {
                const isOutOfStock = !product.unlimitedStock && !product.allowOversell && product.stock <= 0;
                const isModular = product.modules && product.modules.length > 0;
                return (
                  <button
                    key={product.id}
                    onClick={() => handleProductClick(product)}
                    className={`border rounded-2xl p-3 sm:p-4 flex flex-col items-center justify-center aspect-square transition-all group relative overflow-hidden text-left cursor-pointer ${
                      isOutOfStock 
                        ? 'bg-surface-900/50 border-red-500/30 opacity-75 hover:border-red-500/50' 
                        : isModular
                        ? 'bg-surface-900 border-primary-500/40 hover:border-primary-400 hover:-translate-y-1 hover:shadow-xl hover:shadow-primary-500/10'
                        : 'bg-surface-900 border-surface-800 hover:border-primary-500 hover:-translate-y-1 hover:shadow-xl'
                    }`}
                  >
                    {isModular && (
                      <span className="absolute top-2 left-2 z-10 px-2 py-0.5 rounded-full bg-primary-500/20 text-primary-300 font-bold text-[10px] border border-primary-500/30 flex items-center gap-1 backdrop-blur-md">
                        <Sparkles className="w-2.5 h-2.5 text-primary-400" />
                        <span>{product.modules.length} Modules</span>
                      </span>
                    )}
                    {product.imageUrl ? (
                      <img src={formatImageUrl(product.imageUrl)} referrerPolicy="no-referrer" alt={product.name} className={`w-12 h-12 sm:w-16 sm:h-16 rounded-xl object-cover mb-2 sm:mb-3 ${isOutOfStock ? 'grayscale opacity-50' : ''}`} />
                    ) : (
                      <div className={`w-10 h-10 sm:w-12 sm:h-12 rounded-full ${product.color || 'bg-primary-500'} bg-opacity-20 flex items-center justify-center mb-2 sm:mb-3 ${isOutOfStock ? 'grayscale opacity-50' : ''}`}>
                        <span className={`text-base sm:text-xl font-bold ${product.color ? product.color.replace('bg-', 'text-') : 'text-primary-500'} ${isOutOfStock ? 'text-surface-500' : ''}`}>
                          {product.name.charAt(0).toUpperCase()}
                        </span>
                      </div>
                    )}
                    <h3 className={`font-medium text-center line-clamp-2 text-xs sm:text-sm mb-1 ${isOutOfStock ? 'text-surface-400' : 'text-surface-100'}`}>{product.name}</h3>
                    <p className={`text-xs sm:text-sm ${isOutOfStock ? 'text-red-400 font-medium flex items-center gap-1' : 'text-surface-400'}`}>
                      {isOutOfStock ? <><AlertCircle className="w-3 h-3"/> Out of Stock</> : isModular ? `Base $${(product.price || 0).toFixed(2)} + Options` : `$${(product.price || 0).toFixed(2)}`}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Cart Sidebar (Desktop: right column, Mobile: sticky slide-over) */}
      <div className={`
        fixed md:relative inset-y-0 right-0 z-40 md:z-0
        w-full sm:w-96 md:w-96 bg-surface-900 flex flex-col h-full shrink-0 shadow-2xl border-l border-surface-800
        transition-transform duration-300 md:translate-x-0
        ${isMobileCartOpen ? 'translate-x-0' : 'translate-x-full md:translate-x-0'}
      `}>
        <div className="p-4 sm:p-6 border-b border-surface-800 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <ShoppingCart className="w-6 h-6 text-primary-500" />
            <h2 className="text-xl font-bold text-surface-100">Current Order</h2>
          </div>
          <button 
            type="button"
            onClick={() => setIsMobileCartOpen(false)}
            className="md:hidden p-2 text-surface-400 hover:text-surface-100"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
          {cart.length === 0 ? (
            <div className="h-full flex items-center justify-center text-surface-500">
              Cart is empty
            </div>
          ) : (
            cart.map(item => {
              const lineKey = item.cartLineId || item.id;
              const hasModules = Array.isArray(item.selectedModules) && item.selectedModules.length > 0;
              return (
                <div key={lineKey} className="bg-surface-950 border border-surface-800 rounded-xl p-3 flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex-1 min-w-0 pr-3">
                      <h4 className="text-surface-100 font-medium truncate">{item.name}</h4>
                      <div className="flex items-center gap-2">
                        <span className="text-primary-500 text-sm font-bold">${(item.price || 0).toFixed(2)}</span>
                        {item.quantity > 1 && (
                          <span className="text-xs text-surface-500 font-mono">(${(item.price * item.quantity).toFixed(2)} total)</span>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center bg-surface-900 rounded-lg border border-surface-800 overflow-hidden">
                        <button onClick={() => updateQuantity(lineKey, -1)} className="p-1.5 hover:bg-surface-800 text-surface-400 hover:text-surface-200 transition-colors">
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="w-8 text-center text-surface-100 text-sm font-medium">{item.quantity}</span>
                        <button onClick={() => updateQuantity(lineKey, 1)} className="p-1.5 hover:bg-surface-800 text-surface-400 hover:text-surface-200 transition-colors">
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                      <button onClick={() => removeFromCart(lineKey)} className="p-1.5 text-surface-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Selected Modules Breakdown */}
                  {hasModules && (
                    <div className="pt-2 border-t border-surface-800/80">
                      <div className="flex items-center justify-between mb-1.5 text-[10px]">
                        <span className="text-surface-400 font-semibold uppercase tracking-wider flex items-center gap-1">
                          <Layers className="w-3 h-3 text-primary-400" />
                          {item.selectedModules!.length} Selected Option{item.selectedModules!.length === 1 ? '' : 's'}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleEditCartItemSelections(item)}
                          className="text-primary-400 hover:text-primary-300 font-bold underline cursor-pointer"
                        >
                          Edit Selections
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto custom-scrollbar pr-0.5">
                        {item.selectedModules!.map((mod: any, mIdx: number) => {
                          const isFree = mod.isFree || Number(mod.price) === 0;
                          return (
                            <span 
                              key={mod.id || mIdx} 
                              className={`text-[10px] px-2 py-0.5 rounded-md border flex items-center gap-1 ${
                                isFree 
                                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/20' 
                                  : 'bg-surface-900 text-surface-300 border-surface-800'
                              }`}
                            >
                              <span>{mod.name}</span>
                              <span className="font-mono opacity-80">{isFree ? '(Free)' : `+$${Number(mod.price).toFixed(2)}`}</span>
                            </span>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Decoupled Sovereign Visual Component: PosCartSummaryView (protected from upstream overwrites) */}
        <PosCartSummaryView
          subtotal={subtotal}
          tax={tax}
          taxRate={taxRate}
          total={total}
          itemCount={cart.length}
          onCheckout={() => {
            setIsMobileCartOpen(false);
            handleInitiateCheckout();
          }}
        />
      </div>

      {/* Mobile Floating Cart Summary Button */}
      {cart.length > 0 && !isMobileCartOpen && (
        <div className="md:hidden fixed bottom-20 left-4 right-4 z-30">
          <button
            onClick={() => setIsMobileCartOpen(true)}
            className="w-full bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold py-3.5 px-5 rounded-2xl shadow-2xl flex items-center justify-between border-2 border-surface-900 animate-in fade-in slide-in-from-bottom duration-200"
          >
            <div className="flex items-center gap-2">
              <span className="w-7 h-7 rounded-full bg-surface-950 text-primary-400 flex items-center justify-center text-xs font-black">
                {cart.reduce((sum, i) => sum + i.quantity, 0)}
              </span>
              <span className="text-sm">View Current Order</span>
            </div>
            <div className="flex items-center gap-2 font-black text-base">
              <span>${total.toFixed(2)}</span>
              <ChevronUp className="w-4 h-4" />
            </div>
          </button>
        </div>
      )}

      {/* Add Product Modal */}
      {isAddProductModalOpen && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-[100]">
          <div className="bg-surface-900 border border-surface-800 rounded-2xl p-6 w-full max-w-md shadow-2xl">
            <div className="flex justify-between items-center mb-6">
              <h2 className="text-xl font-bold text-surface-100">Add New Product</h2>
              <button onClick={() => setIsAddProductModalOpen(false)} className="text-surface-500 hover:text-surface-200">
                <X className="w-6 h-6" />
              </button>
            </div>
            <form onSubmit={handleAddProduct} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-surface-400 mb-1">Product Name</label>
                <input 
                  type="text" 
                  required
                  value={newProductName}
                  onChange={e => setNewProductName(e.target.value)}
                  className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500"
                  placeholder="e.g. Graphic T-Shirt"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Price ($)</label>
                  <input 
                    type="number" 
                    step="0.01"
                    required
                    value={newProductPrice}
                    onChange={e => setNewProductPrice(e.target.value)}
                    className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500"
                    placeholder="25.00"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-surface-400 mb-1">Initial Stock</label>
                  <input 
                    type="number" 
                    value={newProductStock}
                    onChange={e => setNewProductStock(e.target.value)}
                    className="w-full bg-surface-950 border border-surface-800 rounded-lg px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500"
                    placeholder="0"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-sm font-medium text-surface-400 mb-1">SKU / Barcode</label>
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={newProductSku}
                      onChange={e => setNewProductSku(e.target.value)}
                      className="flex-1 bg-surface-950 border border-surface-800 rounded-lg px-4 py-3 text-surface-100 focus:outline-none focus:border-primary-500"
                    />
                    <button 
                      type="button"
                      onClick={() => setIsScannerOpen(true)}
                      className="bg-surface-800 hover:bg-surface-700 text-surface-300 p-3 rounded-lg transition-colors border border-surface-700"
                      title="Scan Barcode"
                    >
                      <ScanLine className="w-5 h-5" />
                    </button>
                  </div>
                </div>
              </div>
              <button type="submit" className="w-full bg-primary-500 hover:bg-primary-400 text-surface-900 font-bold py-3 rounded-lg transition-colors mt-2">
                Add to Inventory
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Product Module / Option Customization Modal */}
      {configuringProduct && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 z-[110] overflow-y-auto">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-5 sm:p-7 w-full max-w-xl shadow-2xl flex flex-col max-h-[92vh] overflow-hidden my-auto text-left">
            {/* Modal Header */}
            <div className="flex justify-between items-start pb-4 border-b border-surface-800 shrink-0">
              <div>
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="px-2.5 py-0.5 rounded-full bg-primary-500/15 text-primary-400 font-bold text-[10px] uppercase tracking-wider border border-primary-500/30 flex items-center gap-1">
                    <Sparkles className="w-3 h-3 text-primary-400" />
                    {configuringProduct.category || 'Modular Item'}
                  </span>
                  <span className="text-xs text-surface-400 font-mono">
                    Base: ${(configuringProduct.price || 0).toFixed(2)}
                  </span>
                </div>
                <h2 className="text-xl sm:text-2xl font-bold text-white leading-tight">
                  {editingCartLineId ? 'Edit' : 'Configure'} {configuringProduct.name}
                </h2>
              </div>
              <button 
                onClick={() => {
                  setConfiguringProduct(null);
                  setEditingCartLineId(null);
                  setSelectedModuleIds([]);
                }} 
                className="p-1.5 text-surface-400 hover:text-white rounded-lg transition-colors"
              >
                <X className="w-6 h-6" />
              </button>
            </div>

            {/* Quick preset action buttons */}
            <div className="py-3 flex items-center justify-between text-xs border-b border-surface-800/80 shrink-0">
              <span className="text-surface-400 font-medium">Select Modules / Add-Ons:</span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedModuleIds((configuringProduct.modules || []).map((m: any) => m.id))}
                  className="text-primary-400 hover:text-primary-300 font-bold px-2.5 py-1 rounded-lg bg-surface-800 hover:bg-surface-750 transition-colors"
                >
                  Select All ({(configuringProduct.modules || []).length})
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedModuleIds((configuringProduct.modules || []).filter((m: any) => m.isFree || m.price === 0).map((m: any) => m.id))}
                  className="text-surface-300 hover:text-white font-medium px-2.5 py-1 rounded-lg bg-surface-800 hover:bg-surface-750 transition-colors"
                >
                  Base Only
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedModuleIds([])}
                  className="text-surface-400 hover:text-surface-200 px-2 py-1"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Scrollable Modules List */}
            <div className="flex-1 overflow-y-auto py-3 space-y-2.5 custom-scrollbar pr-1">
              {(configuringProduct.modules || []).map((mod: any) => {
                const isChecked = selectedModuleIds.includes(mod.id);
                const isFree = mod.isFree || Number(mod.price) === 0;

                return (
                  <label
                    key={mod.id}
                    className={`flex items-start gap-3 p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isChecked
                        ? 'bg-surface-800/95 border-primary-500/50 shadow-md ring-1 ring-primary-500/20'
                        : 'bg-surface-950/60 border-surface-800/80 hover:border-surface-700 opacity-75'
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => {
                        setSelectedModuleIds(prev =>
                          prev.includes(mod.id)
                            ? prev.filter(x => x !== mod.id)
                            : [...prev, mod.id]
                        );
                      }}
                      className="mt-1 w-4 h-4 rounded border-surface-700 bg-surface-900 text-primary-500 focus:ring-primary-500 cursor-pointer shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-surface-100">
                          {mod.name}
                        </span>
                        <span className={`text-xs font-mono font-bold shrink-0 ${
                          isFree ? 'text-emerald-400' : 'text-primary-400'
                        }`}>
                          {isFree ? 'FREE / Included' : `+$${Number(mod.price).toFixed(2)}`}
                        </span>
                      </div>
                      {mod.category && (
                        <span className="text-[10px] text-surface-500 uppercase font-mono block mt-0.5">
                          {mod.category}
                        </span>
                      )}
                      {mod.description && (
                        <p className="text-xs text-surface-400 mt-1 leading-relaxed">
                          {mod.description}
                        </p>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>

            {/* Bottom Price Summary & Add Button */}
            <div className="pt-4 border-t border-surface-800 shrink-0">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <div className="text-xs text-surface-400 font-medium">Total Configured Price:</div>
                  <div className="text-xs text-surface-500 font-mono">
                    Base (${(configuringProduct.price || 0).toFixed(2)}) + {selectedModuleIds.length} Module{selectedModuleIds.length === 1 ? '' : 's'}
                  </div>
                </div>
                <div className="text-3xl font-black text-primary-500">
                  $
                  {(
                    (configuringProduct.price || 0) +
                    (configuringProduct.modules || [])
                      .filter((m: any) => selectedModuleIds.includes(m.id))
                      .reduce((sum: number, m: any) => sum + (Number(m.price) || 0), 0)
                  ).toFixed(2)}
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setConfiguringProduct(null);
                    setEditingCartLineId(null);
                    setSelectedModuleIds([]);
                  }}
                  className="flex-1 py-3 bg-surface-800 hover:bg-surface-750 text-surface-300 font-semibold rounded-xl transition-colors text-sm cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSaveConfiguredProduct}
                  className="flex-[2] py-3 bg-primary-500 hover:bg-primary-400 text-surface-950 font-extrabold rounded-xl transition-all text-sm shadow-lg shadow-primary-500/25 cursor-pointer"
                >
                  {editingCartLineId ? 'Update Item in Order' : 'Add to Order'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Checkout Modal */}
      {isCheckoutModalOpen && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 z-[100] overflow-y-auto">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-5 sm:p-8 w-full max-w-lg shadow-2xl flex flex-col items-center text-center max-h-[92vh] overflow-y-auto custom-scrollbar my-auto">
            <div className="w-full flex justify-between items-center mb-4 sm:mb-6 shrink-0">
              <h2 className="text-xl sm:text-2xl font-bold text-surface-100">Checkout</h2>
              <button onClick={() => setIsCheckoutModalOpen(false)} className="text-surface-400 hover:text-surface-200 p-1">
                <X className="w-6 h-6" />
              </button>
            </div>

            <div className="text-3xl sm:text-4xl font-black text-primary-500 mb-4 sm:mb-6">${total.toFixed(2)}</div>
            
            <div className="w-full text-left mb-6 space-y-2">
              <label className="block text-xs sm:text-sm font-medium text-surface-400">Link to CRM Customer (Optional)</label>
              <select 
                value={selectedCustomerId}
                onChange={(e) => {
                  setSelectedCustomerId(e.target.value);
                  if (e.target.value) setManualCustomerInput('');
                }}
                className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2.5 text-xs sm:text-sm text-surface-100 focus:outline-none focus:border-primary-500 disabled:opacity-50"
              >
                <option value="">Select Existing Customer...</option>
                {customers.map(c => (
                  <option key={c.id} value={c.id}>{c.firstName} {c.lastName} {c.email ? `(${c.email})` : ''} — {c.loyaltyPoints || 0} pts</option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <div className="h-px bg-surface-800 flex-1"></div>
                <span className="text-[10px] text-surface-500 font-bold uppercase">OR</span>
                <div className="h-px bg-surface-800 flex-1"></div>
              </div>

              <input
                type="text"
                placeholder="Or enter customer email or phone for points..."
                value={manualCustomerInput}
                onChange={(e) => {
                  setManualCustomerInput(e.target.value);
                  if (e.target.value) setSelectedCustomerId('');
                }}
                className="w-full bg-surface-950 border border-surface-800 rounded-xl px-3 py-2 text-xs sm:text-sm text-surface-100 placeholder:text-surface-600 focus:outline-none focus:border-primary-500"
              />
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
                        href={pendingOrderId ? getSquareTransactionUrl(total, pendingOrderId, squarePlatform, 'pos') : '#'}
                        onClick={(e) => {
                          if (!pendingOrderId) {
                            e.preventDefault();
                            alert("Order not fully initialized yet. Please try again in a second.");
                          }
                        }}
                        className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-bold rounded-xl flex items-center justify-center gap-2.5 transition-all text-sm sm:text-base shadow-lg shadow-blue-600/30 cursor-pointer"
                      >
                        <ScanLine className="w-5 h-5" />
                        <span>Charge ${total.toFixed(2)} in Square POS</span>
                      </a>

                      <div className="pt-2 border-t border-surface-800/80 flex items-center justify-between text-xs text-surface-400">
                        <span>Already completed in Square?</span>
                        <button
                          type="button"
                          onClick={() => processSuccessfulOrder(pendingOrderId, undefined, 'square')}
                          className="text-blue-400 hover:text-blue-300 font-semibold underline cursor-pointer"
                        >
                          Mark Order as Paid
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
                      href={pendingOrderId ? `${window.location.origin}/pay/${pendingOrderId}` : '#'}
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
                      <p className="text-xs text-surface-400">Total Due: <span className="text-emerald-400 font-bold">${total.toFixed(2)}</span></p>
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
                        placeholder={total.toFixed(2)}
                      />
                    </div>

                    {/* Quick Presets */}
                    <div className="flex items-center gap-2 mt-2 flex-wrap">
                      <button
                        type="button"
                        onClick={() => setCashTendered(total.toFixed(2))}
                        className="px-2.5 py-1 bg-surface-800 hover:bg-surface-750 text-surface-300 rounded-lg text-xs font-mono font-semibold"
                      >
                        Exact (${total.toFixed(2)})
                      </button>
                      {[10, 20, 50, 100].map(amt => {
                        if (amt < total && amt !== 100) return null;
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
                    const change = tendered - total;
                    if (tendered >= total) {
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
                          <span className="text-sm font-bold text-amber-400 font-mono">${(total - tendered).toFixed(2)}</span>
                        </div>
                      );
                    }
                    return null;
                  })()}

                  <button
                    type="button"
                    onClick={() => {
                      const tendered = parseFloat(cashTendered) || total;
                      if (tendered < total) {
                        if (!window.confirm(`Tendered amount ($${tendered.toFixed(2)}) is less than total ($${total.toFixed(2)}). Accept partial/override?`)) {
                          return;
                        }
                      }
                      processSuccessfulOrder(pendingOrderId, undefined, 'cash');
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
                    Use this if you swiped or dipped the card on a standalone countertop terminal (e.g., Clover, Verifone, or Dejavoo) and want to record the completed sale in Business Core OS.
                  </p>

                  <button
                    type="button"
                    onClick={() => processSuccessfulOrder(pendingOrderId, undefined, 'external_terminal')}
                    className="w-full py-3.5 bg-surface-800 hover:bg-surface-750 text-surface-100 font-bold rounded-xl flex items-center justify-center gap-2 transition-all text-sm sm:text-base border border-surface-700 shadow-md cursor-pointer"
                  >
                    <Check className="w-5 h-5 text-emerald-400" />
                    <span>Confirm Terminal Payment (${total.toFixed(2)})</span>
                  </button>
                </div>
              )}

              {/* 6. LOYALTY POINTS REDEMPTION */}
              {selectedPaymentMethod === 'loyalty' && (() => {
                const activeCust = selectedCustomerId
                  ? customers.find(c => c.id === selectedCustomerId)
                  : (manualCustomerInput ? customers.find(c => 
                      c.id === manualCustomerInput.trim().toLowerCase() ||
                      c.email?.toLowerCase() === manualCustomerInput.trim().toLowerCase() ||
                      (c.phone && c.phone.replace(/\D/g, '') === manualCustomerInput.trim().replace(/\D/g, ''))
                    ) : null);

                const redemptionRate = posLoyaltySettings?.redemptionRate || 100;
                // Calculate points needed: sum of (item.pointsPrice || price * rate) * qty
                const pointsNeeded = cart.reduce((sum, item) => {
                  const itemPts = item.pointsPrice && item.pointsPrice > 0 
                    ? item.pointsPrice 
                    : Math.ceil(item.price * redemptionRate);
                  return sum + (itemPts * item.quantity);
                }, 0);

                const custPoints = activeCust?.loyaltyPoints || 0;
                const hasSufficientPoints = activeCust && custPoints >= pointsNeeded;

                return (
                  <div className="w-full bg-surface-950/70 border border-amber-500/30 rounded-2xl p-4 sm:p-5 text-left space-y-4">
                    <div className="flex items-center gap-2">
                      <div className="p-2 bg-amber-500/10 text-amber-400 rounded-xl">
                        <Star className="w-5 h-5 fill-amber-400" />
                      </div>
                      <div>
                        <h4 className="text-sm font-bold text-surface-100">Pay with Customer Loyalty Points</h4>
                        <p className="text-xs text-surface-400">Order Total: <span className="text-amber-400 font-bold">${total.toFixed(2)}</span> ({pointsNeeded} pts)</p>
                      </div>
                    </div>

                    {!activeCust ? (
                      <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-xl text-xs text-amber-300">
                        Please select an existing customer from the dropdown above or enter their email/phone to look up their loyalty balance.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="p-3 bg-surface-900 border border-surface-800 rounded-xl space-y-1">
                          <div className="flex justify-between text-xs text-surface-300">
                            <span>Customer:</span>
                            <span className="font-semibold text-surface-100">{activeCust.firstName} {activeCust.lastName}</span>
                          </div>
                          <div className="flex justify-between text-xs text-surface-300">
                            <span>Current Balance:</span>
                            <span className="font-mono text-amber-400 font-bold">{custPoints} pts</span>
                          </div>
                          <div className="flex justify-between text-xs text-surface-300 border-t border-surface-800 pt-1 mt-1">
                            <span className="font-semibold text-surface-200">Points Required:</span>
                            <span className="font-mono text-amber-400 font-bold">{pointsNeeded} pts</span>
                          </div>
                        </div>

                        {!hasSufficientPoints ? (
                          <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl text-xs text-red-300 flex items-center gap-2">
                            <AlertCircle className="w-4 h-4 shrink-0 text-red-400" />
                            <span>Insufficient balance. Customer needs <strong>{pointsNeeded - custPoints}</strong> more points to complete this purchase.</span>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={async () => {
                              if (!pendingOrderId) {
                                alert("Order not initialized yet. Please try again.");
                                return;
                              }
                              const success = await loyaltyService.redeemLoyaltyPoints(activeCust.id, pointsNeeded, pendingOrderId);
                              if (!success) {
                                alert("Failed to redeem points from customer account.");
                                return;
                              }
                              await processSuccessfulOrder(pendingOrderId, activeCust.email, 'loyalty_points');
                            }}
                            className="w-full py-3.5 bg-gradient-to-r from-amber-500 to-amber-600 hover:from-amber-400 hover:to-amber-500 text-black font-bold rounded-xl flex items-center justify-center gap-2 transition-all text-sm sm:text-base shadow-lg shadow-amber-500/20 cursor-pointer"
                          >
                            <Star className="w-5 h-5 fill-black" />
                            <span>Redeem {pointsNeeded} Points & Complete Order</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>
           </div>
        </div>
      )}

      {/* Post-Order Receipt & Google Review Reward Modal */}
      {completedOrderReceipt && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 z-[110] overflow-y-auto animate-in fade-in duration-200">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 w-full max-w-md shadow-2xl relative overflow-hidden space-y-5 text-center">
            <div className="absolute top-0 left-0 right-0 h-2 bg-gradient-to-r from-emerald-400 via-amber-400 to-primary-500"></div>

            <div className="pt-2">
              <CheckCircle2 className="w-16 h-16 text-emerald-500 mx-auto mb-3" />
              <h2 className="text-2xl font-black text-surface-100">Order Completed!</h2>
              <p className="text-xs text-surface-400 mt-1">Inventory stock has been deducted automatically.</p>
            </div>

            <div className="bg-surface-950 rounded-2xl p-4 border border-surface-800 flex items-center justify-between">
              <div className="text-left">
                <div className="text-[10px] text-surface-500 uppercase font-mono tracking-wider">Amount Paid</div>
                <div className="text-2xl font-black text-surface-100">${completedOrderReceipt.total.toFixed(2)}</div>
              </div>
              <div className="text-right">
                <div className="text-[10px] text-surface-500 uppercase font-mono tracking-wider">Payment</div>
                <div className="text-xs font-mono font-bold text-emerald-400 capitalize bg-emerald-500/10 px-2 py-0.5 rounded-full border border-emerald-500/20">
                  {completedOrderReceipt.paymentMethod}
                </div>
              </div>
            </div>

            {completedOrderReceipt.pointsEarned !== undefined && completedOrderReceipt.pointsEarned > 0 && (
              <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-2xl flex items-center justify-between text-xs text-amber-400 font-bold">
                <span className="flex items-center gap-1.5">
                  <Star className="w-4 h-4 fill-amber-400" />
                  Loyalty Points Credited:
                </span>
                <span className="font-mono text-sm font-black">+{completedOrderReceipt.pointsEarned} pts</span>
              </div>
            )}

            {/* Google Review Card & Dynamic Reward Code */}
            {(() => {
              const reviewUrl = reviewSettings?.googleReviewUrl || '';
              const discountPct = reviewSettings?.discountPercent || 10;
              const directReviewLink = reviewUrl || 'https://www.google.com/maps';

              return (
                <div className="bg-gradient-to-b from-yellow-500/10 via-surface-950/80 to-surface-950 border border-yellow-500/30 rounded-2xl p-4 text-left space-y-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 rounded-xl bg-yellow-500/20 text-yellow-400 shrink-0">
                      <Star className="w-5 h-5 fill-yellow-400" />
                    </div>
                    <div>
                      <h3 className="font-extrabold text-xs sm:text-sm text-surface-100 flex items-center gap-1.5">
                        <span>Google Maps Review Reward</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-yellow-500/20 text-yellow-300 font-bold">
                          {discountPct}% OFF
                        </span>
                      </h3>
                      <p className="text-[11px] text-surface-400">
                        Scan to leave a 5-star review on Google Maps to claim discount!
                      </p>
                    </div>
                  </div>

                  {/* Dynamic Code Box */}
                  <div className="p-2.5 bg-surface-900 border border-yellow-500/20 rounded-xl flex items-center justify-between">
                    <div>
                      <span className="text-[9px] text-surface-400 font-mono uppercase block">Customer Reward Code:</span>
                      <span className="text-sm font-black font-mono text-yellow-400 tracking-wider">
                        {completedOrderReceipt.reviewCode}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(completedOrderReceipt.reviewCode);
                        setCopiedReviewCode(true);
                        setTimeout(() => setCopiedReviewCode(false), 2000);
                      }}
                      className="px-2.5 py-1.5 rounded-lg bg-surface-800 hover:bg-surface-700 text-xs font-semibold text-surface-200 flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      {copiedReviewCode ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedReviewCode ? 'Copied' : 'Copy'}</span>
                    </button>
                  </div>

                  {/* QR Code and Direct Review Button */}
                  <div className="flex items-center gap-3 pt-1">
                    {reviewUrl ? (
                      <div className="bg-white p-2 rounded-xl shrink-0 shadow-md">
                        <QRCode value={reviewUrl} size={64} />
                      </div>
                    ) : (
                      <div className="bg-surface-900 p-2 rounded-xl shrink-0 border border-surface-800 text-[10px] text-surface-400 text-center w-16">
                        No URL set
                      </div>
                    )}
                    <a
                      href={directReviewLink}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 py-2.5 px-3 bg-yellow-500 hover:bg-yellow-400 text-surface-950 font-bold rounded-xl text-xs flex items-center justify-center gap-1.5 shadow-md shadow-yellow-500/20 transition-all text-center"
                    >
                      <Star className="w-3.5 h-3.5 fill-surface-950" />
                      <span>Open Review Link</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                </div>
              );
            })()}

            <button
              type="button"
              onClick={() => setCompletedOrderReceipt(null)}
              className="w-full py-3 bg-primary-600 hover:bg-primary-500 text-white font-bold rounded-xl text-sm transition-all shadow-lg shadow-primary-900/30"
            >
              Start Next Sale
            </button>
          </div>
        </div>
      )}

      {/* Camera Scanner Modal */}
      {isScannerOpen && (
        <BarcodeScanner 
          onScan={handleScan}
          onClose={() => setIsScannerOpen(false)}
        />
      )}
    </div>
  );
}

// Quick fallback icon component
function PackageIcon(props: any) {
  return (
    <svg {...props} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="16.5" y1="9.4" x2="7.5" y2="4.21"></line>
      <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"></path>
      <polyline points="3.27 6.96 12 12.01 20.73 6.96"></polyline>
      <line x1="12" y1="22.08" x2="12" y2="12"></line>
    </svg>
  );
}
