import React, { useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { DEMO_TEMPLATES } from '../../utils/demoData';
import { ShoppingBag, ArrowLeft, Plus, CheckCircle2, Ticket, Calendar } from 'lucide-react';

// Sub-components
import { CartDrawer } from './components/CartDrawer';
import { DemoCheckout } from './components/DemoCheckout';
import { RestaurantSimulation } from './components/RestaurantSimulation';
import { RetailSimulation } from './components/RetailSimulation';
import { SportsSimulation } from './components/SportsSimulation';
import { ServicesSimulation } from './components/ServicesSimulation';
import { PosWalkthrough } from './components/walkthroughs/PosWalkthrough';

export function DemoSite() {
  const { type } = useParams<{ type: string }>();
  const navigate = useNavigate();
  const template = DEMO_TEMPLATES.find(t => t.id === type);

  // States
  const [view, setView] = useState<'storefront' | 'checkout' | 'simulation'>('storefront');
  const [cart, setCart] = useState<any[]>([]);
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [orderData, setOrderData] = useState<any>(null);
  const [showPosWalkthrough, setShowPosWalkthrough] = useState<boolean>(false);

  const handleDirectSimulation = () => {
    if (!template) return;
    const mockOrder = {
      items: [
        { 
          id: template.sampleData.products[0]?.id || 'p1', 
          name: template.sampleData.products[0]?.name || 'Featured Order', 
          price: template.sampleData.products[0]?.price || 65, 
          quantity: 1, 
          image: template.sampleData.products[0]?.image 
        },
      ],
      customer: {
        email: 'marcus.v@example.com',
        firstName: 'Marcus',
        lastName: 'Vance',
        phone: '(555) 234-5678',
        address: '142 Elm Street, East Orange, NJ',
        notes: 'Leave on front porch. Ring bell.'
      },
      fulfillmentMethod: template.id === 'restaurant' ? 'local_delivery' : (template.id === 'retail' ? 'postage' : 'standard'),
      sportsDetails: template.id === 'sports' ? { studentName: 'Jordan Vance', studentDob: '2012-04-15' } : undefined,
      serviceDetails: template.id === 'services' ? { date: '2026-11-04', time: '11:30 AM' } : undefined,
      fees: {
        subtotal: 85.00,
        discount: 10.00,
        tax: 4.97,
        fulfillmentFee: 3.00,
        total: 82.97
      },
      promoCode: 'VIP10'
    };
    setOrderData(mockOrder);
    setView('simulation');
  };

  if (!template) {
    return (
      <div className="min-h-screen bg-surface-950 flex flex-col items-center justify-center text-white">
        <h2>Demo not found</h2>
        <Link to="/demo" className="text-primary-400 mt-4">Return to Demo Hub</Link>
      </div>
    );
  }

  // Cart Handlers
  const handleAddToCart = (item: any) => {
    setCart((prevCart) => {
      const existing = prevCart.find(i => i.id === item.id);
      if (existing) {
        return prevCart.map(i => i.id === item.id ? { ...i, quantity: i.quantity + 1 } : i);
      }
      return [...prevCart, { 
        id: item.id, 
        name: item.name || item.title, 
        price: item.price, 
        image: item.image, 
        category: item.category || (item.date ? 'Event' : 'Offering'), 
        quantity: 1 
      }];
    });

    setToastMessage(`Added "${item.name || item.title}" to order cart!`);
    setTimeout(() => setToastMessage(null), 3000);
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart((prevCart) => {
      return prevCart.map(item => {
        if (item.id === id) {
          const newQ = item.quantity + delta;
          return newQ > 0 ? { ...item, quantity: newQ } : item;
        }
        return item;
      });
    });
  };

  const removeFromCart = (id: string) => {
    setCart((prevCart) => prevCart.filter(item => item.id !== id));
  };

  const handleCheckoutInit = () => {
    setIsCartOpen(false);
    setView('checkout');
  };

  const handleCompletePayment = (data: any) => {
    setOrderData(data);
    setView('simulation');
  };

  const handleRestartSimulation = () => {
    setCart([]);
    setOrderData(null);
    setView('storefront');
  };

  if (showPosWalkthrough) {
    return <PosWalkthrough onClose={() => setShowPosWalkthrough(false)} />;
  }

  // Render Simulation View
  if (view === 'simulation' && orderData) {
    switch (template.id) {
      case 'restaurant':
        return <RestaurantSimulation orderData={orderData} onRestart={handleRestartSimulation} />;
      case 'retail':
        return <RetailSimulation orderData={orderData} onRestart={handleRestartSimulation} />;
      case 'sports':
        return <SportsSimulation orderData={orderData} onRestart={handleRestartSimulation} />;
      case 'services':
        return <ServicesSimulation orderData={orderData} onRestart={handleRestartSimulation} />;
      default:
        break;
    }
  }

  // Render Checkout View
  if (view === 'checkout') {
    return (
      <DemoCheckout 
        templateId={template.id} 
        cart={cart} 
        onBack={() => setView('storefront')} 
        onCompletePayment={handleCompletePayment} 
      />
    );
  }

  // Storefront Accent classes
  const getAccentBgClass = () => {
    switch (template.id) {
      case 'sports': return 'bg-primary-500 hover:bg-primary-400 text-surface-950 shadow-primary-500/20';
      case 'restaurant': return 'bg-orange-500 hover:bg-orange-400 text-white shadow-orange-500/20';
      case 'services': return 'bg-purple-500 hover:bg-purple-400 text-white shadow-purple-500/20';
      default: return 'bg-primary-500 hover:bg-primary-400 text-surface-950 shadow-primary-500/20';
    }
  };

  const getAccentBadgeClass = () => {
    switch (template.id) {
      case 'sports': return 'text-primary-400 bg-primary-500/10 border-primary-500/20';
      case 'restaurant': return 'text-orange-400 bg-orange-500/10 border-orange-500/20';
      case 'services': return 'text-purple-400 bg-purple-500/10 border-purple-500/20';
      default: return 'text-primary-400 bg-primary-500/10 border-primary-500/20';
    }
  };

  const getAccentBorderClass = () => {
    switch (template.id) {
      case 'sports': return 'hover:border-primary-500/50';
      case 'restaurant': return 'hover:border-orange-500/50';
      case 'services': return 'hover:border-purple-500/50';
      default: return 'hover:border-primary-500/50';
    }
  };

  const getAccentButtonClass = () => {
    switch (template.id) {
      case 'sports': return 'bg-surface-800 hover:bg-primary-500 hover:text-surface-950';
      case 'restaurant': return 'bg-surface-800 hover:bg-orange-500 hover:text-white';
      case 'services': return 'bg-surface-800 hover:bg-purple-500 hover:text-white';
      default: return 'bg-surface-800 hover:bg-primary-500 hover:text-surface-950';
    }
  };

  const getAccentTextHoverClass = () => {
    switch (template.id) {
      case 'sports': return 'group-hover:text-primary-400';
      case 'restaurant': return 'group-hover:text-orange-400';
      case 'services': return 'group-hover:text-purple-400';
      default: return 'group-hover:text-primary-400';
    }
  };

  const getAccentNavCartClass = () => {
    switch (template.id) {
      case 'sports': return 'hover:border-primary-500 text-surface-300 hover:text-primary-400';
      case 'restaurant': return 'hover:border-orange-500 text-surface-300 hover:text-orange-400';
      case 'services': return 'hover:border-purple-500 text-surface-300 hover:text-purple-400';
      default: return 'hover:border-primary-500 text-surface-300 hover:text-primary-400';
    }
  };

  const totalCartItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100 font-sans">
      {/* ── Demo Notice Bar ── */}
      <div className="bg-gradient-to-r from-surface-900 via-surface-950 to-surface-900 border-b border-surface-800 px-4 py-2.5 text-surface-300 text-xs font-bold flex flex-wrap items-center justify-between gap-3 sticky top-0 z-50">
        <Link to="/demo" className="flex items-center gap-1.5 hover:text-white transition-colors text-xs font-bold text-surface-400">
          <ArrowLeft className="w-4 h-4" /> Back to Demo Hub
        </Link>
        <div className="flex items-center gap-2">
          <span className="hidden sm:inline text-surface-400">Storefront:</span>
          <span className="text-white font-black">{template.title}</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={handleDirectSimulation}
            className="bg-primary-500 hover:bg-primary-400 text-surface-950 font-black px-3.5 py-1.5 rounded-xl text-xs flex items-center gap-1.5 shadow-md shadow-primary-500/20 transition-all transform active:scale-95"
            title="Skip checkout and test the live back-office simulator"
          >
            ⚡ Jump to Back-Office Simulator
          </button>
          <button
            onClick={() => setShowPosWalkthrough(true)}
            className="bg-surface-800 hover:bg-surface-700 text-surface-200 border border-surface-700 font-bold px-3 py-1.5 rounded-xl text-xs transition-colors"
          >
            📱 In-Store POS
          </button>
        </div>
      </div>

      {/* ── Navbar ── */}
      <nav className="border-b border-surface-800 bg-surface-950/80 backdrop-blur-md sticky top-[41px] z-40">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="text-2xl font-black text-white tracking-tighter">
            {template.id === 'sports' ? 'Apex Academy' : 
             template.id === 'restaurant' ? 'Gourmet Bistro' :
             template.id === 'services' ? 'Elite Services' : 'The Shop'}
          </div>
          <div className="flex items-center gap-6">
            <button className="text-surface-300 hover:text-white text-sm font-semibold transition-colors">Catalog</button>
            <button className="text-surface-300 hover:text-white text-sm font-semibold transition-colors">About Us</button>
            <button className="text-surface-300 hover:text-white text-sm font-semibold transition-colors">Contact</button>
            <button 
              onClick={() => setIsCartOpen(true)}
              className={`relative bg-surface-900 border border-surface-700 p-2 rounded-full transition-colors group ${getAccentNavCartClass()}`}
            >
              <ShoppingBag className="w-5 h-5 transition-colors" />
              {totalCartItems > 0 && (
                <span className="absolute -top-1 -right-1 bg-emerald-500 text-surface-950 text-[10px] font-black w-4.5 h-4.5 rounded-full flex items-center justify-center">
                  {totalCartItems}
                </span>
              )}
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-6 py-12 space-y-16">
        
        {/* ── Hero ── */}
        <div className="relative rounded-3xl overflow-hidden bg-surface-900 border border-surface-800 p-8 md:p-16 shadow-2xl flex flex-col items-start justify-center min-h-[400px]">
          <div className="absolute inset-0 z-0">
             <img src={template.sampleData.products[0]?.image || 'https://images.unsplash.com/photo-1556742049-0a67af642999?w=1200&q=80'} alt="Hero" className="w-full h-full object-cover opacity-30 mix-blend-overlay" />
             <div className="absolute inset-0 bg-gradient-to-r from-surface-950 via-surface-950/90 to-transparent"></div>
          </div>
          
          <div className="relative z-10 max-w-2xl space-y-6">
            <span className={`text-xs font-extrabold uppercase tracking-wider px-3 py-1 rounded-full border ${getAccentBadgeClass()}`}>
              Welcome to our new portal
            </span>
            <h1 className="text-4xl md:text-6xl font-black text-white leading-tight">
              {template.title}
            </h1>
            <p className="text-surface-300 text-lg leading-relaxed">
              Experience a seamless checkout, register for upcoming events, and manage your account directly on our official website.
            </p>
            <div className="flex flex-wrap items-center gap-4">
              <button 
                onClick={() => {
                  const element = document.getElementById('featured-offerings');
                  if (element) {
                    element.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className={`font-extrabold px-8 py-4 rounded-xl text-sm flex items-center gap-2 shadow-lg transition-transform transform hover:scale-105 ${getAccentBgClass()}`}
              >
                <ShoppingBag className="w-5 h-5" /> Start Exploring
              </button>
              <button 
                onClick={handleDirectSimulation}
                className="bg-surface-900/90 hover:bg-surface-800 text-white border border-surface-700 font-extrabold px-6 py-4 rounded-xl text-sm flex items-center gap-2 shadow-lg transition-colors"
              >
                ⚡ Jump to Staff Simulator
              </button>
            </div>
          </div>
        </div>

        {/* ── Notification Toast ── */}
        {toastMessage && (
          <div className="fixed bottom-6 right-6 z-50 bg-emerald-500 text-surface-950 font-bold px-6 py-3 rounded-2xl text-sm flex items-center gap-3 shadow-2xl animate-bounce">
            <CheckCircle2 className="w-5 h-5" /> {toastMessage}
          </div>
        )}

        {/* ── Products Grid ── */}
        {template.sampleData.products && template.sampleData.products.length > 0 && (
          <div id="featured-offerings" className="space-y-6 scroll-mt-24">
            <h3 className="text-2xl font-extrabold text-white">Featured Offerings</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {template.sampleData.products.map((item: any) => (
                <div key={item.id} className={`bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden shadow-xl transition-all duration-300 flex flex-col group ${getAccentBorderClass()}`}>
                  <div className="h-48 overflow-hidden bg-surface-950 relative">
                    <img src={item.image} alt={item.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    <div className="absolute top-3 right-3 bg-surface-950/80 backdrop-blur-md px-2.5 py-1 rounded-full border border-surface-800 text-[11px] font-bold text-surface-300">
                      {item.category}
                    </div>
                  </div>
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <h4 className="text-lg font-bold text-white leading-snug">{item.name}</h4>
                      <div className="text-2xl font-black text-white mt-2">${item.price}.00</div>
                    </div>
                    <button
                      onClick={() => handleAddToCart(item)}
                      className={`w-full text-surface-100 text-sm font-extrabold py-3 rounded-xl transition-all flex items-center justify-center gap-2 ${getAccentButtonClass()}`}
                    >
                      <Plus className="w-4 h-4" /> Add to Cart
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ── Events Grid ── */}
        {template.sampleData.events && template.sampleData.events.length > 0 && (
          <div className="space-y-6">
            <h3 className="text-2xl font-extrabold text-white">Upcoming Events & Classes</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {template.sampleData.events.map((ev: any) => (
                <div key={ev.id} className={`bg-surface-900 border border-surface-800 rounded-3xl p-8 flex flex-col justify-between space-y-6 shadow-xl transition-colors group ${getAccentBorderClass()}`}>
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className={`text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-md border ${getAccentBadgeClass()}`}>
                        {ev.location}
                      </span>
                      <span className="text-2xl font-black text-white">${ev.price}.00</span>
                    </div>
                    <h4 className={`text-xl font-extrabold text-white transition-colors ${getAccentTextHoverClass()}`}>{ev.title}</h4>
                    <p className="text-sm text-surface-400 flex items-center gap-2"><Calendar className="w-4 h-4"/> {ev.date}</p>
                  </div>
                  <button onClick={() => handleAddToCart(ev)} className={`w-full text-white font-extrabold py-3.5 rounded-xl text-sm transition-colors flex items-center justify-center gap-2 ${getAccentButtonClass()}`}>
                    <Ticket className="w-4 h-4" /> Book Spot Now
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-surface-900 border-t border-surface-800 mt-20">
        <div className="max-w-7xl mx-auto px-6 py-12 flex flex-col md:flex-row justify-between items-center gap-6">
          <div className="text-2xl font-black text-white tracking-tighter">
            {template.id === 'sports' ? 'Apex Academy' : 
             template.id === 'restaurant' ? 'Gourmet Bistro' :
             template.id === 'services' ? 'Elite Services' : 'The Shop'}
          </div>
          <div className="text-surface-500 text-sm">
            © 2026 All rights reserved. Powered by the BCOS demo engine.
          </div>
        </div>
      </footer>

      {/* Cart Drawer */}
      <CartDrawer 
        isOpen={isCartOpen} 
        onClose={() => setIsCartOpen(false)} 
        cart={cart} 
        updateQuantity={updateQuantity} 
        removeFromCart={removeFromCart} 
        onCheckout={handleCheckoutInit} 
        templateId={template.id} 
      />
    </div>
  );
}
