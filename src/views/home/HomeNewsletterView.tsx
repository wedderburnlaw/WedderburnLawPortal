import React from 'react';
import { Ticket } from 'lucide-react';
import { motion } from 'motion/react';

interface HomeNewsletterViewProps {
  email: string;
  onEmailChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
  isSubscribing: boolean;
  subMessage: string;
}

export function HomeNewsletterView({
  email,
  onEmailChange,
  onSubmit,
  isSubscribing,
  subMessage
}: HomeNewsletterViewProps) {
  return (
    <div className="mt-20 max-w-xl mx-auto px-6">
      <div className="bg-surface-900/80 backdrop-blur-md border border-surface-800 p-8 rounded-3xl shadow-2xl">
        <div className="flex items-center justify-center gap-3 mb-4">
          <Ticket className="w-6 h-6 text-primary-500" />
          <h3 className="text-2xl font-bold text-surface-100">Subscribe for Updates</h3>
        </div>
        <p className="text-surface-400 text-sm mb-6">
          Join our newsletter to receive the latest updates, creative insights, and exclusive discounts!
        </p>
        
        <form onSubmit={onSubmit} className="flex flex-col sm:flex-row gap-3" autoComplete="on">
          <input
            id="newsletter-email"
            name="email"
            type="email"
            autoComplete="email"
            value={email}
            onChange={(e) => onEmailChange(e.target.value)}
            placeholder="Enter your email address"
            className="flex-1 bg-surface-950 border border-surface-800 rounded-xl px-5 py-3 text-surface-100 placeholder-surface-500 focus:outline-none focus:border-primary-500 transition-colors"
            required
          />
          <button
            type="submit"
            disabled={isSubscribing}
            className="bg-surface-100 hover:bg-white text-surface-900 font-bold px-6 py-3 rounded-xl transition-colors disabled:opacity-50"
          >
            {isSubscribing ? "Subscribing..." : "Subscribe"}
          </button>
        </form>
        {subMessage && (
          <motion.p 
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={`mt-4 text-sm font-medium ${subMessage.includes('wrong') ? 'text-red-400' : 'text-primary-400'}`}
          >
            {subMessage}
          </motion.p>
        )}
      </div>
    </div>
  );
}
