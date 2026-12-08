import React from 'react';
import { ArrowLeft, ShoppingCart, User, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';

interface StoreHeaderProps {
  cartItemCount: number;
  onOpenCart: () => void;
  currentUser?: any;
  title?: string;
  isPrivate?: boolean;
  returnTo?: string;
}

export function StoreHeader({ cartItemCount, onOpenCart, currentUser, title, isPrivate, returnTo = '/store' }: StoreHeaderProps) {
  return (
    <header className="bg-surface-900 border-b border-surface-800 sticky top-0 z-40 backdrop-blur-md bg-opacity-80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <Link to="/" className="flex items-center gap-2 text-surface-400 hover:text-surface-100 transition-colors">
          <ArrowLeft className="w-5 h-5" />
          <span className="font-medium">Back</span>
        </Link>
        <div className="flex items-center gap-2">
          <h1 className="text-xl font-bold font-serif tracking-widest text-primary-400 uppercase">
            {title || 'STORE'}
          </h1>
          {isPrivate && (
            <span className="hidden sm:inline-flex items-center text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30 tracking-wider">
              Private
            </span>
          )}
        </div>
        <div className="flex items-center gap-3">
          {currentUser ? (
            <Link
              to="/portal"
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-semibold border border-surface-700/60 transition-colors"
              title="Open Client Portal"
            >
              <User className="w-3.5 h-3.5 text-primary-400" />
              <span className="hidden sm:inline">Portal</span>
            </Link>
          ) : (
            <Link
              to={`/portal/login?mode=register&returnTo=${encodeURIComponent(returnTo)}`}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-primary-500/10 hover:bg-primary-500/20 text-primary-400 text-xs font-semibold border border-primary-500/30 transition-colors"
              title="Sign in or create free account for rewards & tracking"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Join & Save</span>
              <span className="sm:hidden">Join</span>
            </Link>
          )}

          <button 
            onClick={onOpenCart}
            className="relative p-2 text-surface-400 hover:text-surface-100 transition-colors"
            aria-label="Open Cart"
          >
            <ShoppingCart className="w-6 h-6" />
            {cartItemCount > 0 && (
              <span className="absolute top-0 right-0 w-5 h-5 bg-primary-500 text-surface-900 text-xs font-bold rounded-full flex items-center justify-center translate-x-1 -translate-y-1">
                {cartItemCount}
              </span>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}
