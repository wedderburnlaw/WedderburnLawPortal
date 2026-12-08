import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Mail, ArrowRight, Smartphone } from 'lucide-react';
import { auth, db } from '../utils/firebase';
import { doc, setDoc } from 'firebase/firestore';
import { customerService } from '../services/customerService';

export function Welcome() {
  const navigate = useNavigate();
  const location = useLocation();
  const returnTo = new URLSearchParams(location.search).get('returnTo') || '/portal';
  const [optIn, setOptIn] = useState(true);
  const [phone, setPhone] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      if (auth.currentUser) {
        await customerService.updateNewsletterOptIn(auth.currentUser, optIn);
        
        if (phone.trim()) {
          const customerId = auth.currentUser.email ? auth.currentUser.email.toLowerCase() : auth.currentUser.uid;
          await setDoc(doc(db, 'pos_customers', customerId), { 
            phone: phone.trim(),
            smsOptIn: true 
          }, { merge: true });

          // Send welcome text
          fetch('/api/sms-welcome', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ customerId })
          }).catch((err) => console.error('Failed to trigger SMS welcome:', err));
        }
      }
    } catch (err) {
      console.error('Failed to update preferences', err);
    } finally {
      navigate(returnTo);
    }
  };

  const handleSkip = () => {
    navigate(returnTo);
  };

  return (
    <div className="min-h-screen bg-surface-950 flex flex-col justify-center py-12 sm:px-6 lg:px-8 relative overflow-hidden">
      {/* Background Gradients */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-primary-500/10 rounded-full blur-3xl pointer-events-none"></div>
      <div className="absolute bottom-0 right-1/4 w-96 h-96 bg-blue-500/10 rounded-full blur-3xl pointer-events-none"></div>

      <div className="sm:mx-auto sm:w-full sm:max-w-md relative z-10 text-center">
        <div className="w-20 h-20 mx-auto rounded-full bg-gradient-to-br from-primary-400 to-primary-600 flex items-center justify-center shadow-lg shadow-primary-500/20 mb-6">
            <Mail className="w-10 h-10 text-surface-900" />
        </div>
        <h2 className="text-3xl font-extrabold text-surface-50 mb-2">Welcome Aboard!</h2>
        <p className="text-surface-400 mb-8">Your account has been successfully created.</p>
      </div>

      <div className="mt-2 sm:mx-auto sm:w-full sm:max-w-md relative z-10">
        <div className="bg-surface-900/50 backdrop-blur-xl py-8 px-6 shadow-2xl sm:rounded-3xl sm:px-10 border border-surface-800">
            <h3 className="text-xl font-bold text-white mb-4">Stay in the Loop</h3>
            <p className="text-surface-300 text-sm mb-6">
              Join our newsletter to receive the latest updates, special offers, and tips to help you get the most out of your experience. We never spam.
            </p>
            
            <form onSubmit={handleSubmit} className="space-y-6">
                <div className="space-y-2">
                    <label htmlFor="phone" className="block text-surface-200 font-semibold text-sm">
                        Mobile Phone (to complete connection)
                    </label>
                    <div className="relative rounded-xl shadow-sm">
                        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                            <Smartphone className="h-5 w-5 text-surface-500" />
                        </div>
                        <input
                            type="tel"
                            id="phone"
                            value={phone}
                            onChange={(e) => setPhone(e.target.value)}
                            className="block w-full pl-10 pr-3 py-3 bg-surface-950 border border-surface-700 rounded-xl text-white placeholder-surface-600 focus:outline-none focus:ring-1 focus:ring-primary-500 focus:border-primary-500 text-sm"
                            placeholder="(555) 000-0000"
                        />
                    </div>
                </div>

                <label className="flex items-start gap-3 p-4 rounded-xl border border-surface-700 bg-surface-950 cursor-pointer hover:bg-surface-800 transition-colors">
                    <div className="flex items-center h-5 mt-0.5">
                        <input
                            type="checkbox"
                            className="w-5 h-5 rounded border-surface-600 text-primary-500 focus:ring-primary-500 bg-surface-900 cursor-pointer"
                            checked={optIn}
                            onChange={(e) => setOptIn(e.target.checked)}
                        />
                    </div>
                    <div className="flex flex-col">
                        <span className="text-surface-100 font-semibold">Subscribe to Newsletter</span>
                        <span className="text-surface-400 text-sm">You can unsubscribe at any time.</span>
                    </div>
                </label>

                <div className="pt-2 flex flex-col gap-3">
                    <button
                        type="submit"
                        disabled={isSubmitting}
                        className="w-full flex justify-center items-center gap-2 py-3.5 px-4 rounded-xl shadow-sm text-sm font-bold text-surface-900 bg-primary-500 hover:bg-primary-400 transition-all disabled:opacity-50"
                    >
                        {isSubmitting ? 'Saving...' : 'Continue'}
                        <ArrowRight className="w-4 h-4" />
                    </button>
                    <button
                        type="button"
                        onClick={handleSkip}
                        className="w-full py-3 px-4 text-sm font-medium text-surface-400 hover:text-surface-200 transition-colors"
                    >
                        Skip for now
                    </button>
                </div>
            </form>
        </div>
      </div>
    </div>
  );
}
