import React, { useState } from 'react';
import { 
  CreditCard, Smartphone, Banknote, ShoppingBag, Plus, Minus, Trash2, 
  Search, CheckCircle2, Printer, RefreshCw, X, Sparkles, User, Tag, 
  ArrowLeft, ShieldCheck, Receipt, Percent
} from 'lucide-react';

interface PosWalkthroughProps {
  onClose?: () => void;
}

interface ProductItem {
  id: string;
  name: string;
  price: number;
  category: string;
  stock: number;
  sku: string;
  image: string;
}

const SAMPLE_PRODUCTS: ProductItem[] = [
  { id: 'pos-1', name: 'Heavyweight Studio Hoodie', price: 85.00, category: 'Apparel', stock: 18, sku: 'APP-HD-01', image: 'https://images.unsplash.com/photo-1556905055-8f358a7a47b2?w=500&auto=format&fit=crop' },
  { id: 'pos-2', name: 'Technical Performance Tee', price: 42.00, category: 'Apparel', stock: 34, sku: 'APP-TEE-02', image: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=500&auto=format&fit=crop' },
  { id: 'pos-3', name: 'Double-Walled Steel Flask 32oz', price: 32.00, category: 'Gear', stock: 12, sku: 'EQP-FLK-03', image: 'https://images.unsplash.com/photo-1602143407151-7111542de6e8?w=500&auto=format&fit=crop' },
  { id: 'pos-4', name: 'Cold Brew Reserve Can (4-Pack)', price: 16.00, category: 'Beverage', stock: 45, sku: 'BEV-CB-04', image: 'https://images.unsplash.com/photo-1517701550927-30cf4ba1dba5?w=500&auto=format&fit=crop' },
  { id: 'pos-5', name: 'Artisan Matcha Latte Can', price: 6.50, category: 'Beverage', stock: 28, sku: 'BEV-MAT-05', image: 'https://images.unsplash.com/photo-1536256263959-770b48d82b0a?w=500&auto=format&fit=crop' },
  { id: 'pos-6', name: 'Corduroy Structured Cap', price: 36.00, category: 'Gear', stock: 19, sku: 'ACC-CAP-06', image: 'https://images.unsplash.com/photo-1588850561407-ed78c282e89b?w=500&auto=format&fit=crop' },
  { id: 'pos-7', name: '1-on-1 Studio Consulting (1 Hr)', price: 150.00, category: 'Services', stock: 99, sku: 'SRV-CSL-07', image: 'https://images.unsplash.com/photo-1497215728101-856f4ea42174?w=500&auto=format&fit=crop' },
  { id: 'pos-8', name: 'NFC Smart Metal Business Card', price: 45.00, category: 'Gear', stock: 22, sku: 'EQP-NFC-08', image: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=500&auto=format&fit=crop' },
];

const TAX_OPTIONS = [
  { label: 'Standard Sales Tax (6.625%)', rate: 0.06625 },
  { label: 'Urban Enterprise Zone UEZ (3.3125%)', rate: 0.033125 },
  { label: 'Tax Exempt (0%)', rate: 0.0 },
];

export function PosWalkthrough({ onClose }: PosWalkthroughProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [cart, setCart] = useState<{ product: ProductItem; quantity: number }[]>([
    { product: SAMPLE_PRODUCTS[0], quantity: 1 },
    { product: SAMPLE_PRODUCTS[4], quantity: 2 },
  ]);
  const [selectedTax, setSelectedTax] = useState(TAX_OPTIONS[0]);
  const [attachedCustomer, setAttachedCustomer] = useState<{ name: string; email: string; points: number } | null>({
    name: 'Marcus Vance',
    email: 'marcus.v@example.com',
    points: 420
  });
  const [discountCode, setDiscountCode] = useState('');
  const [appliedDiscount, setAppliedDiscount] = useState<{ code: string; percent: number } | null>({ code: 'VIP10', percent: 10 });
  
  // Payment Modal States
  const [checkoutModal, setCheckoutModal] = useState<'none' | 'tap_to_pay' | 'cash' | 'receipt'>('none');
  const [tapStatus, setTapStatus] = useState<'ready' | 'tapping' | 'approved'>('ready');
  const [cashTendered, setCashTendered] = useState<number>(100);
  const [lastOrderDetails, setLastOrderDetails] = useState<any>(null);

  const categories = ['All', 'Apparel', 'Beverage', 'Gear', 'Services'];

  const filteredProducts = SAMPLE_PRODUCTS.filter(p => {
    const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
    const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) || p.sku.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesCategory && matchesSearch;
  });

  const addToCart = (product: ProductItem) => {
    setCart(prev => {
      const idx = prev.findIndex(item => item.product.id === product.id);
      if (idx >= 0) {
        const next = [...prev];
        next[idx].quantity += 1;
        return next;
      }
      return [...prev, { product, quantity: 1 }];
    });
  };

  const updateQuantity = (productId: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.product.id === productId) {
        const q = item.quantity + delta;
        return q > 0 ? { ...item, quantity: q } : null;
      }
      return item;
    }).filter(Boolean) as { product: ProductItem; quantity: number }[]);
  };

  const clearCart = () => setCart([]);

  // Financial calculations
  const subtotal = cart.reduce((sum, item) => sum + (item.product.price * item.quantity), 0);
  const discountAmount = appliedDiscount ? subtotal * (appliedDiscount.percent / 100) : 0;
  const taxableAmount = Math.max(0, subtotal - discountAmount);
  const taxAmount = taxableAmount * selectedTax.rate;
  const grandTotal = taxableAmount + taxAmount;

  const handleStartTapToPay = () => {
    setCheckoutModal('tap_to_pay');
    setTapStatus('ready');
  };

  const simulateContactlessTap = () => {
    setTapStatus('tapping');
    setTimeout(() => {
      setTapStatus('approved');
      setTimeout(() => {
        completeOrder('Tap to Pay on Phone (Apple Pay)');
      }, 1200);
    }, 1500);
  };

  const completeOrder = (method: string) => {
    const orderId = `POS-${Math.floor(100000 + Math.random() * 900000)}`;
    setLastOrderDetails({
      orderId,
      date: new Date().toLocaleString(),
      items: [...cart],
      subtotal,
      discountAmount,
      taxAmount,
      grandTotal,
      taxName: selectedTax.label,
      paymentMethod: method,
      customer: attachedCustomer,
      earnedPoints: Math.round(grandTotal),
    });
    setCheckoutModal('receipt');
  };

  return (
    <div className="bg-surface-950 text-surface-100 min-h-screen flex flex-col font-sans select-none">
      
      {/* ── Top POS Header ── */}
      <header className="bg-surface-900 border-b border-surface-800 px-6 py-3.5 flex flex-wrap items-center justify-between gap-4 sticky top-0 z-30 shadow-md">
        <div className="flex items-center gap-4">
          {onClose && (
            <button 
              onClick={onClose}
              className="p-2 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-300 hover:text-white transition-colors"
              title="Return to Demos"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}
          <div>
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></span>
              <h1 className="text-lg font-black tracking-tight text-white">BCOS Touch Register</h1>
              <span className="text-[10px] font-bold uppercase tracking-wider bg-primary-500/10 text-primary-400 border border-primary-500/20 px-2 py-0.5 rounded-md">
                Live POS Simulator
              </span>
            </div>
            <p className="text-xs text-surface-400">Register #01 • Cashier: Alex Rivera • Terminal ID: BCOS-TERM-NYC</p>
          </div>
        </div>

        {/* Sync & Vault Indicator */}
        <div className="flex items-center gap-3">
          <div className="hidden sm:flex items-center gap-2 bg-surface-950 border border-surface-800 px-3.5 py-1.5 rounded-xl text-xs">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-surface-300">Sovereign Data Vault: <strong className="text-emerald-400">Connected ($0 SaaS)</strong></span>
          </div>
          <button 
            onClick={() => {
              setCart([
                { product: SAMPLE_PRODUCTS[0], quantity: 1 },
                { product: SAMPLE_PRODUCTS[4], quantity: 2 },
              ]);
              setAppliedDiscount({ code: 'VIP10', percent: 10 });
            }}
            className="flex items-center gap-1.5 text-xs font-semibold bg-surface-800 hover:bg-surface-700 text-surface-200 px-3 py-1.5 rounded-xl border border-surface-700 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" /> Reset Cart
          </button>
        </div>
      </header>

      {/* ── Main POS Workspace (Grid: Products + Cart Register) ── */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden">
        
        {/* LEFT COLUMN: Products Catalog & Categories (7 or 8 cols) */}
        <div className="lg:col-span-7 xl:col-span-8 p-6 flex flex-col gap-6 overflow-y-auto">
          
          {/* Search & Categories Bar */}
          <div className="space-y-4">
            <div className="relative">
              <Search className="w-5 h-5 text-surface-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input 
                type="text"
                placeholder="Scan barcode, enter SKU or search products..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-surface-900 border border-surface-800 focus:border-primary-500 rounded-2xl pl-12 pr-4 py-3 text-sm text-white placeholder-surface-500 focus:outline-none transition-colors"
              />
            </div>

            {/* Category Pills */}
            <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
              {categories.map(cat => (
                <button
                  key={cat}
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all ${
                    selectedCategory === cat 
                      ? 'bg-primary-500 text-surface-950 shadow-md shadow-primary-500/20' 
                      : 'bg-surface-900 text-surface-300 hover:bg-surface-800 hover:text-white border border-surface-800'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Product Cards Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-4">
            {filteredProducts.map(product => (
              <button
                key={product.id}
                onClick={() => addToCart(product)}
                className="group p-3 rounded-2xl bg-surface-900 border border-surface-800 hover:border-primary-500/50 hover:bg-surface-850 transition-all text-left flex flex-col justify-between shadow-sm hover:shadow-lg transform active:scale-95"
              >
                <div>
                  <div className="relative aspect-square w-full rounded-xl overflow-hidden mb-3 bg-surface-950">
                    <img 
                      src={product.image} 
                      alt={product.name} 
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                    />
                    <span className="absolute top-2 right-2 bg-surface-950/80 backdrop-blur-md text-[10px] font-bold text-surface-300 px-2 py-0.5 rounded-md border border-surface-800">
                      Stock: {product.stock}
                    </span>
                  </div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-surface-400 block mb-1">
                    {product.sku}
                  </span>
                  <h3 className="text-xs font-bold text-white line-clamp-2 mb-2 group-hover:text-primary-400 transition-colors">
                    {product.name}
                  </h3>
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-surface-800/60 mt-1">
                  <span className="text-sm font-black text-white">${product.price.toFixed(2)}</span>
                  <span className="p-1 rounded-lg bg-surface-800 group-hover:bg-primary-500 group-hover:text-surface-950 text-surface-300 transition-colors">
                    <Plus className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>

        {/* RIGHT COLUMN: Interactive Register & Checkout Terminal (5 or 4 cols) */}
        <div className="lg:col-span-5 xl:col-span-4 bg-surface-900 border-l border-surface-800 flex flex-col justify-between shadow-2xl">
          
          {/* Top Customer / Register Bar */}
          <div className="p-5 border-b border-surface-800 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-surface-400 uppercase tracking-wider flex items-center gap-1.5">
                <ShoppingBag className="w-3.5 h-3.5 text-primary-400" /> Current Ticket
              </span>
              {cart.length > 0 && (
                <button 
                  onClick={clearCart}
                  className="text-xs font-medium text-red-400 hover:text-red-300 transition-colors"
                >
                  Clear All
                </button>
              )}
            </div>

            {/* Attached Loyalty Customer */}
            <div className="bg-surface-950 border border-surface-800 rounded-xl p-3 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-primary-500/10 border border-primary-500/20 text-primary-400 flex items-center justify-center font-bold text-xs">
                  MV
                </div>
                <div>
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    {attachedCustomer ? attachedCustomer.name : 'Walk-in Guest'}
                    {attachedCustomer && (
                      <span className="text-[9px] bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-1.5 py-0.2 rounded font-semibold">
                        VIP
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-surface-400">
                    {attachedCustomer ? `${attachedCustomer.points} pts available` : 'Attach customer for rewards'}
                  </p>
                </div>
              </div>
              <button 
                onClick={() => setAttachedCustomer(attachedCustomer ? null : { name: 'Marcus Vance', email: 'marcus.v@example.com', points: 420 })}
                className="text-xs font-semibold text-primary-400 hover:text-primary-300 transition-colors"
              >
                {attachedCustomer ? 'Change' : '+ Add'}
              </button>
            </div>
          </div>

          {/* Cart Items List */}
          <div className="flex-1 p-5 overflow-y-auto space-y-3 max-h-[350px]">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center text-surface-500 py-12">
                <ShoppingBag className="w-12 h-12 text-surface-700 mb-3" />
                <p className="text-sm font-semibold text-surface-400">Ticket is empty</p>
                <p className="text-xs text-surface-500 mt-1">Tap any item from the left catalog to add to order</p>
              </div>
            ) : (
              cart.map(({ product, quantity }) => (
                <div key={product.id} className="flex items-center justify-between p-3 rounded-xl bg-surface-950/70 border border-surface-800">
                  <div className="flex-1 pr-3">
                    <h4 className="text-xs font-bold text-white line-clamp-1">{product.name}</h4>
                    <p className="text-[11px] text-surface-400">${product.price.toFixed(2)} each</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex items-center border border-surface-700 bg-surface-900 rounded-lg">
                      <button 
                        onClick={() => updateQuantity(product.id, -1)}
                        className="p-1 hover:text-white text-surface-400 transition-colors"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-6 text-center text-xs font-bold text-white">{quantity}</span>
                      <button 
                        onClick={() => updateQuantity(product.id, 1)}
                        className="p-1 hover:text-white text-surface-400 transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-xs font-black text-white w-14 text-right">
                      ${(product.price * quantity).toFixed(2)}
                    </span>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Pricing Ledger & Calculation Controls */}
          <div className="p-5 border-t border-surface-800 bg-surface-950/60 space-y-3">
            
            {/* Promo & Discount Row */}
            <div className="flex items-center justify-between gap-2">
              {appliedDiscount ? (
                <div className="flex items-center justify-between w-full bg-primary-500/10 border border-primary-500/20 px-3 py-1.5 rounded-xl text-xs text-primary-400 font-semibold">
                  <span className="flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5" /> Promo: {appliedDiscount.code} ({appliedDiscount.percent}% off)
                  </span>
                  <button onClick={() => setAppliedDiscount(null)} className="text-surface-400 hover:text-white">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 w-full">
                  <input 
                    type="text"
                    placeholder="Discount code (VIP10)"
                    value={discountCode}
                    onChange={e => setDiscountCode(e.target.value)}
                    className="flex-1 bg-surface-900 border border-surface-800 rounded-xl px-3 py-1.5 text-xs text-white placeholder-surface-500 focus:outline-none focus:border-primary-500 uppercase"
                  />
                  <button 
                    onClick={() => {
                      if (discountCode.trim().toUpperCase() === 'VIP10') {
                        setAppliedDiscount({ code: 'VIP10', percent: 10 });
                        setDiscountCode('');
                      }
                    }}
                    className="bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-bold px-3 py-1.5 rounded-xl border border-surface-700"
                  >
                    Apply
                  </button>
                </div>
              )}
            </div>

            {/* Tax Preset Selector */}
            <div className="flex items-center justify-between text-xs text-surface-400">
              <span>Sales Tax Jurisdiction:</span>
              <select 
                value={selectedTax.rate}
                onChange={e => {
                  const opt = TAX_OPTIONS.find(o => o.rate === parseFloat(e.target.value));
                  if (opt) setSelectedTax(opt);
                }}
                className="bg-surface-900 border border-surface-800 text-surface-300 rounded-lg px-2 py-1 text-[11px] focus:outline-none"
              >
                {TAX_OPTIONS.map(opt => (
                  <option key={opt.label} value={opt.rate}>{opt.label}</option>
                ))}
              </select>
            </div>

            {/* Subtotal Breakdown */}
            <div className="space-y-1.5 text-xs pt-2 border-t border-surface-800">
              <div className="flex justify-between text-surface-400">
                <span>Subtotal:</span>
                <span>${subtotal.toFixed(2)}</span>
              </div>
              {appliedDiscount && (
                <div className="flex justify-between text-emerald-400">
                  <span>Discount ({appliedDiscount.code}):</span>
                  <span>-${discountAmount.toFixed(2)}</span>
                </div>
              )}
              <div className="flex justify-between text-surface-400">
                <span>Tax ({selectedTax.label}):</span>
                <span>${taxAmount.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-base font-black text-white pt-2 border-t border-surface-800">
                <span>Total Due:</span>
                <span className="text-primary-400">${grandTotal.toFixed(2)}</span>
              </div>
            </div>

            {/* Tender / Payment Actions */}
            <div className="grid grid-cols-2 gap-2 pt-3">
              <button
                disabled={cart.length === 0}
                onClick={handleStartTapToPay}
                className="flex items-center justify-center gap-2 py-3.5 px-3 rounded-2xl bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-400 hover:to-primary-500 text-surface-950 font-black text-xs shadow-lg shadow-primary-500/10 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform active:scale-95"
              >
                <Smartphone className="w-4 h-4" /> Tap to Pay
              </button>
              <button
                disabled={cart.length === 0}
                onClick={() => {
                  setCashTendered(Math.ceil(grandTotal / 10) * 10);
                  setCheckoutModal('cash');
                }}
                className="flex items-center justify-center gap-2 py-3.5 px-3 rounded-2xl bg-surface-800 hover:bg-surface-700 text-white font-black text-xs border border-surface-700 disabled:opacity-50 disabled:cursor-not-allowed transition-all transform active:scale-95"
              >
                <Banknote className="w-4 h-4 text-emerald-400" /> Cash Tender
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── MODAL: Tap to Pay on Phone Simulation ── */}
      {checkoutModal === 'tap_to_pay' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl max-w-md w-full p-6 text-center space-y-6 relative shadow-2xl">
            <button 
              onClick={() => setCheckoutModal('none')}
              className="absolute top-4 right-4 text-surface-400 hover:text-white p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="inline-flex p-3 rounded-2xl bg-primary-500/10 border border-primary-500/20 text-primary-400">
              <Smartphone className="w-8 h-8" />
            </div>

            <div>
              <h3 className="text-xl font-black text-white">Tap to Pay on Phone</h3>
              <p className="text-xs text-surface-400 mt-1">
                Zero external card readers needed. Hold your contactless card, iPhone, or Apple Watch to the back of the device.
              </p>
            </div>

            {/* Simulated Phone Contactless Reader */}
            <div className="bg-surface-950 border border-surface-800 rounded-3xl p-8 flex flex-col items-center justify-center relative overflow-hidden">
              {tapStatus === 'ready' && (
                <div className="space-y-4">
                  <div className="w-20 h-20 rounded-full border-4 border-dashed border-primary-500/40 flex items-center justify-center animate-spin-slow mx-auto text-primary-400">
                    <Smartphone className="w-8 h-8 animate-pulse" />
                  </div>
                  <p className="text-sm font-bold text-white">Present Card to NFC Area</p>
                  <p className="text-xs text-surface-400">Total: <strong className="text-primary-400">${grandTotal.toFixed(2)}</strong></p>
                  <button 
                    onClick={simulateContactlessTap}
                    className="mt-3 bg-primary-500 hover:bg-primary-400 text-surface-950 text-xs font-black px-6 py-2.5 rounded-xl shadow-lg transition-transform transform active:scale-95"
                  >
                    Simulate Contactless Card Tap
                  </button>
                </div>
              )}

              {tapStatus === 'tapping' && (
                <div className="space-y-3 py-4">
                  <div className="w-16 h-16 rounded-full bg-primary-500/20 border-2 border-primary-500 text-primary-400 flex items-center justify-center animate-ping mx-auto">
                    <Smartphone className="w-6 h-6" />
                  </div>
                  <p className="text-sm font-bold text-primary-400">Reading Chip / NFC Card...</p>
                </div>
              )}

              {tapStatus === 'approved' && (
                <div className="space-y-3 py-4 text-emerald-400">
                  <CheckCircle2 className="w-16 h-16 mx-auto animate-bounce" />
                  <p className="text-base font-black">Payment Approved!</p>
                  <p className="text-xs text-surface-400">Routing direct deposit to connected bank</p>
                </div>
              )}
            </div>

            <div className="text-[11px] text-surface-500 flex items-center justify-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              PCI-DSS Level 1 Compliant • Direct Stripe/Square Processor
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: Cash Tender Calculator ── */}
      {checkoutModal === 'cash' && (
        <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl max-w-md w-full p-6 space-y-6 relative shadow-2xl">
            <button 
              onClick={() => setCheckoutModal('none')}
              className="absolute top-4 right-4 text-surface-400 hover:text-white p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400">
                <Banknote className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-black text-white">Cash Tender & Change</h3>
                <p className="text-xs text-surface-400">Total Due: <strong className="text-white">${grandTotal.toFixed(2)}</strong></p>
              </div>
            </div>

            <div className="space-y-4">
              <div>
                <label className="text-xs font-bold text-surface-400 uppercase tracking-wider block mb-2">
                  Amount Tendered ($)
                </label>
                <input 
                  type="number"
                  step="0.01"
                  value={cashTendered}
                  onChange={e => setCashTendered(parseFloat(e.target.value) || 0)}
                  className="w-full bg-surface-950 border border-surface-800 focus:border-emerald-500 rounded-2xl px-4 py-3 text-2xl font-black text-white focus:outline-none"
                />
              </div>

              {/* Quick Cash Buttons */}
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: 'Exact', amount: grandTotal },
                  { label: '$20', amount: 20 },
                  { label: '$50', amount: 50 },
                  { label: '$100', amount: 100 },
                ].map(b => (
                  <button
                    key={b.label}
                    onClick={() => setCashTendered(b.amount)}
                    className="p-2.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-xs font-bold text-white border border-surface-700 transition-colors"
                  >
                    {b.label}
                  </button>
                ))}
              </div>

              {/* Calculated Change */}
              <div className="bg-surface-950 border border-surface-800 rounded-2xl p-4 flex items-center justify-between">
                <span className="text-xs font-bold text-surface-400">Change Due:</span>
                <span className={`text-xl font-black ${cashTendered >= grandTotal ? 'text-emerald-400' : 'text-red-400'}`}>
                  ${Math.max(0, cashTendered - grandTotal).toFixed(2)}
                </span>
              </div>
            </div>

            <button
              disabled={cashTendered < grandTotal}
              onClick={() => completeOrder(`Cash ($${cashTendered.toFixed(2)} tendered)`)}
              className="w-full bg-emerald-500 hover:bg-emerald-400 text-surface-950 font-black py-3.5 rounded-2xl text-sm shadow-lg disabled:opacity-40 disabled:cursor-not-allowed transition-all"
            >
              Confirm Cash Sale & Open Drawer
            </button>
          </div>
        </div>
      )}

      {/* ── MODAL: Live Thermal Receipt ── */}
      {checkoutModal === 'receipt' && lastOrderDetails && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl max-w-md w-full p-6 space-y-6 relative shadow-2xl animate-fade-in">
            <button 
              onClick={() => {
                setCheckoutModal('none');
                clearCart();
              }}
              className="absolute top-4 right-4 text-surface-400 hover:text-white p-1 rounded-lg"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="text-center">
              <span className="text-[10px] font-black uppercase tracking-widest bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 px-3 py-1 rounded-full">
                Transaction Successful
              </span>
              <h3 className="text-xl font-black text-white mt-2">Digital Thermal Receipt</h3>
              <p className="text-xs text-surface-400">Order #{lastOrderDetails.orderId}</p>
            </div>

            {/* Stylized White Paper Receipt */}
            <div className="bg-white text-surface-950 p-6 rounded-2xl font-mono text-xs shadow-inner space-y-3 border border-surface-300">
              <div className="text-center border-b border-surface-300 pb-3">
                <p className="font-extrabold text-sm tracking-tight">SEVENTY ONE SERVICES LLC</p>
                <p className="text-[10px] text-surface-600">60 Franklin St, East Orange, NJ 07017</p>
                <p className="text-[10px] text-surface-600">{lastOrderDetails.date}</p>
              </div>

              <div className="space-y-1.5 border-b border-surface-300 pb-3">
                {lastOrderDetails.items.map((item: any) => (
                  <div key={item.product.id} className="flex justify-between">
                    <span>{item.quantity}x {item.product.name}</span>
                    <span>${(item.product.price * item.quantity).toFixed(2)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-1 border-b border-surface-300 pb-3 text-[11px]">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>${lastOrderDetails.subtotal.toFixed(2)}</span>
                </div>
                {lastOrderDetails.discountAmount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount:</span>
                    <span>-${lastOrderDetails.discountAmount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Tax ({lastOrderDetails.taxName}):</span>
                  <span>${lastOrderDetails.taxAmount.toFixed(2)}</span>
                </div>
                <div className="flex justify-between font-bold text-sm pt-1 border-t border-surface-200">
                  <span>Total Paid:</span>
                  <span>${lastOrderDetails.grandTotal.toFixed(2)}</span>
                </div>
              </div>

              <div className="text-[10px] text-surface-600 space-y-0.5">
                <p>Payment: {lastOrderDetails.paymentMethod}</p>
                {lastOrderDetails.customer && (
                  <p>Customer: {lastOrderDetails.customer.name} (+{lastOrderDetails.earnedPoints} pts earned)</p>
                )}
                <p className="text-center font-bold text-surface-900 pt-2">POWERED BY BUSINESS CORE OS • ZERO SAAS FEES</p>
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-3">
              <button
                onClick={() => window.print()}
                className="flex-1 flex items-center justify-center gap-1.5 bg-surface-800 hover:bg-surface-700 text-white font-bold py-3 rounded-xl text-xs border border-surface-700 transition-colors"
              >
                <Printer className="w-4 h-4" /> Print Receipt
              </button>
              <button
                onClick={() => {
                  setCheckoutModal('none');
                  clearCart();
                }}
                className="flex-1 bg-primary-500 hover:bg-primary-400 text-surface-950 font-black py-3 rounded-xl text-xs shadow-lg transition-transform transform active:scale-95"
              >
                Start New Sale
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
