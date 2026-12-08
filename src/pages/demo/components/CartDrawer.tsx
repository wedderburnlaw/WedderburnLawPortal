import React from 'react';
import { X, Trash2, ShoppingBag, ArrowRight } from 'lucide-react';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  cart: any[];
  updateQuantity: (id: string, delta: number) => void;
  removeFromCart: (id: string) => void;
  onCheckout: () => void;
  templateId: string;
}

export function CartDrawer({
  isOpen,
  onClose,
  cart,
  updateQuantity,
  removeFromCart,
  onCheckout,
  templateId
}: CartDrawerProps) {
  if (!isOpen) return null;

  const totalItems = cart.reduce((sum, item) => sum + (item.quantity || 1), 0);
  const subtotal = cart.reduce((sum, item) => sum + ((item.price || item.unitPrice || 0) * (item.quantity || 1)), 0);

  const getAccentColorClass = () => {
    switch (templateId) {
      case 'sports': return 'bg-primary-500 hover:bg-primary-400 text-surface-950';
      case 'restaurant': return 'bg-orange-500 hover:bg-orange-400 text-white';
      case 'services': return 'bg-purple-500 hover:bg-purple-400 text-white';
      default: return 'bg-primary-500 hover:bg-primary-400 text-surface-950';
    }
  };

  return (
    <div className="fixed inset-0 z-50 overflow-hidden font-sans">
      <div 
        className="absolute inset-0 bg-surface-950/80 backdrop-blur-sm transition-opacity duration-300"
        onClick={onClose}
      />
      <div className="absolute inset-y-0 right-0 max-w-md w-full flex pl-10">
        <div className="w-full bg-surface-900/95 border-l border-surface-800 backdrop-blur-md shadow-2xl flex flex-col h-full animate-in slide-in-from-right duration-350">
          
          {/* Header */}
          <div className="p-6 border-b border-surface-800 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-surface-400" />
              <h2 className="text-xl font-black text-white tracking-tight">Your Cart</h2>
              <span className="bg-surface-800 text-surface-300 text-xs px-2.5 py-1 rounded-full font-bold">
                {totalItems}
              </span>
            </div>
            <button 
              onClick={onClose}
              className="p-2 text-surface-400 hover:text-white hover:bg-surface-800 rounded-full transition-all"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Items List */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4 custom-scrollbar">
            {cart.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center space-y-4 opacity-50 py-20">
                <ShoppingBag className="w-16 h-16 text-surface-600" />
                <div>
                  <h3 className="text-lg font-bold text-white">Cart is empty</h3>
                  <p className="text-sm text-surface-400 mt-1">Add items from the store to check out</p>
                </div>
              </div>
            ) : (
              cart.map((item) => (
                <div 
                  key={item.id} 
                  className="flex gap-4 p-4 bg-surface-950/50 border border-surface-800 rounded-2xl group hover:border-surface-700/50 transition-colors"
                >
                  {item.image && (
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-surface-900 border border-surface-800 shrink-0">
                      <img src={item.image} alt={item.name || item.title} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <h4 className="font-bold text-white text-sm truncate leading-snug">
                        {item.name || item.title}
                      </h4>
                      <p className="text-xs text-surface-400 capitalize mt-0.5">
                        {item.category || (item.date ? 'Event' : 'Offering')}
                      </p>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <div className="flex items-center gap-2 bg-surface-800 rounded-lg p-1">
                        <button 
                          onClick={() => updateQuantity(item.id, -1)}
                          className="w-5 h-5 flex items-center justify-center text-surface-400 hover:text-white bg-surface-700 hover:bg-surface-600 rounded transition-colors text-xs font-black"
                        >
                          -
                        </button>
                        <span className="w-4 text-center text-xs font-extrabold text-white">
                          {item.quantity}
                        </span>
                        <button 
                          onClick={() => updateQuantity(item.id, 1)}
                          className="w-5 h-5 flex items-center justify-center text-surface-400 hover:text-white bg-surface-700 hover:bg-surface-600 rounded transition-colors text-xs font-black"
                        >
                          +
                        </button>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="font-black text-white text-sm">
                          ${((item.price || item.unitPrice || 0) * (item.quantity || 1)).toFixed(2)}
                        </span>
                        <button 
                          onClick={() => removeFromCart(item.id)}
                          className="text-surface-500 hover:text-red-400 p-1 rounded hover:bg-surface-800/80 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Footer Checkout info */}
          {cart.length > 0 && (
            <div className="p-6 border-t border-surface-800 bg-surface-900/80 space-y-4">
              <div className="flex items-center justify-between text-sm font-semibold text-surface-300">
                <span>Subtotal</span>
                <span className="text-white text-base font-black">${subtotal.toFixed(2)}</span>
              </div>
              <p className="text-xs text-surface-400 leading-relaxed">
                Taxes, shipping, and discount coupons will be calculated at checkout.
              </p>
              <button 
                onClick={onCheckout}
                className={`w-full py-4 px-6 rounded-xl font-extrabold text-sm flex items-center justify-center gap-2 shadow-lg transition-transform transform hover:scale-[1.02] active:scale-[0.98] ${getAccentColorClass()}`}
              >
                Proceed to Checkout <ArrowRight className="w-4.5 h-4.5" />
              </button>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
