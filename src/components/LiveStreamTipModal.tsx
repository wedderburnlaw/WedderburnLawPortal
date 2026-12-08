import React, { useState } from 'react';
import { X, Sparkles, Heart, DollarSign, Send, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import { StripeCheckout } from './StripeCheckout';
import { collection, addDoc, serverTimestamp, doc, updateDoc, increment } from 'firebase/firestore';
import { db } from '../utils/firebase';

interface LiveStreamTipModalProps {
  isOpen: boolean;
  onClose: () => void;
  streamId: string;
  streamTitle?: string;
  defaultDonorName?: string;
  onTipSuccess: (tip: { amount: number; donorName: string; message: string; tierColor: string }) => void;
}

const PRESET_AMOUNTS = [5, 10, 25, 50, 100];

export function getTipTier(amount: number): { name: string; color: string; bgGradient: string; textClass: string; borderClass: string } {
  if (amount >= 50) {
    return {
      name: 'Super Chat Gold',
      color: '#f59e0b',
      bgGradient: 'from-amber-500/20 via-yellow-500/10 to-amber-600/20',
      textClass: 'text-amber-300 font-bold',
      borderClass: 'border-amber-400/50 shadow-amber-500/20'
    };
  }
  if (amount >= 25) {
    return {
      name: 'Super Chat Diamond',
      color: '#06b6d4',
      bgGradient: 'from-cyan-500/20 via-sky-500/10 to-blue-600/20',
      textClass: 'text-cyan-300 font-bold',
      borderClass: 'border-cyan-400/50 shadow-cyan-500/20'
    };
  }
  if (amount >= 10) {
    return {
      name: 'Super Chat Emerald',
      color: '#10b981',
      bgGradient: 'from-emerald-500/20 via-teal-500/10 to-emerald-600/20',
      textClass: 'text-emerald-300 font-bold',
      borderClass: 'border-emerald-400/50 shadow-emerald-500/20'
    };
  }
  return {
    name: 'Super Chat Supporter',
    color: '#6366f1',
    bgGradient: 'from-indigo-500/20 via-purple-500/10 to-indigo-600/20',
    textClass: 'text-indigo-300 font-bold',
    borderClass: 'border-indigo-400/50 shadow-indigo-500/20'
  };
}

export function LiveStreamTipModal({
  isOpen,
  onClose,
  streamId,
  streamTitle,
  defaultDonorName = '',
  onTipSuccess
}: LiveStreamTipModalProps) {
  const [selectedAmount, setSelectedAmount] = useState<number>(10);
  const [customAmount, setCustomAmount] = useState<string>('');
  const [isCustom, setIsCustom] = useState<boolean>(false);
  const [donorName, setDonorName] = useState<string>(defaultDonorName);
  const [message, setMessage] = useState<string>('');
  
  // Checkout flow state
  const [step, setStep] = useState<'details' | 'checkout' | 'success'>('details');
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [isLoadingIntent, setIsLoadingIntent] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string>('');

  if (!isOpen) return null;

  const currentAmount = isCustom ? (parseFloat(customAmount) || 0) : selectedAmount;
  const tierInfo = getTipTier(currentAmount);

  const handleSelectPreset = (amt: number) => {
    setSelectedAmount(amt);
    setIsCustom(false);
    setErrorMessage('');
  };

  const handleSelectCustom = () => {
    setIsCustom(true);
    setErrorMessage('');
  };

  const handleProceedToPayment = async () => {
    if (currentAmount < 1) {
      setErrorMessage('Please enter an amount of at least $1.00');
      return;
    }
    if (message.length > 250) {
      setErrorMessage('Message cannot exceed 250 characters.');
      return;
    }

    setErrorMessage('');
    setIsLoadingIntent(true);

    try {
      const response = await fetch('/api/stripe-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: currentAmount,
          metadata: {
            type: 'live_stream_tip',
            streamId: streamId || 'main',
            streamTitle: streamTitle || 'Live Stream',
            donorName: donorName.trim() || 'Anonymous Patron',
            message: message.trim() || ''
          }
        })
      });

      const data = await response.json();
      if (!response.ok || !data.clientSecret) {
        throw new Error(data.error || 'Failed to initialize secure tipping payment.');
      }

      setClientSecret(data.clientSecret);
      setStep('checkout');
    } catch (err: any) {
      console.error('Error starting tip checkout:', err);
      setErrorMessage(err.message || 'Unable to connect to payment gateway. Please try again.');
    } finally {
      setIsLoadingIntent(false);
    }
  };

  const handlePaymentSuccess = async (paymentIntentId: string) => {
    try {
      // Record tip record in Firestore
      await addDoc(collection(db, 'live_stream_tips'), {
        streamId: streamId || 'main',
        streamTitle: streamTitle || 'Live Stream',
        amount: currentAmount,
        donorName: donorName.trim() || 'Anonymous Patron',
        message: message.trim(),
        paymentIntentId,
        tierName: tierInfo.name,
        createdAt: serverTimestamp()
      });

      // Update stream aggregate total if doc exists
      try {
        const streamRef = doc(db, 'live_streams', streamId || 'main');
        await updateDoc(streamRef, {
          totalTipsAmount: increment(currentAmount)
        });
      } catch (e) {
        // Doc might be virtual or created later
      }

      // Notify parent to broadcast in live chat and show confetti
      onTipSuccess({
        amount: currentAmount,
        donorName: donorName.trim() || 'Anonymous Patron',
        message: message.trim(),
        tierColor: tierInfo.color
      });

      setStep('success');
      setTimeout(() => {
        handleResetAndClose();
      }, 2500);
    } catch (err) {
      console.error('Failed to log tip:', err);
      setStep('success');
      setTimeout(() => {
        handleResetAndClose();
      }, 2500);
    }
  };

  const handleResetAndClose = () => {
    setStep('details');
    setClientSecret(null);
    setMessage('');
    setErrorMessage('');
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-in fade-in duration-200">
      <div 
        className="relative w-full max-w-lg bg-surface-900 border border-surface-700/80 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-surface-800 bg-surface-950/40">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                Send Super Chat Tip
              </h3>
              <p className="text-xs text-surface-400">
                Support the live broadcast without interrupting playback
              </p>
            </div>
          </div>
          <button
            onClick={handleResetAndClose}
            className="p-2 text-surface-400 hover:text-white rounded-lg hover:bg-surface-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5">
          {step === 'details' && (
            <>
              {/* Preset Chips */}
              <div>
                <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">
                  Select Tip Amount
                </label>
                <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                  {PRESET_AMOUNTS.map((amt) => {
                    const isSelected = !isCustom && selectedAmount === amt;
                    return (
                      <button
                        key={amt}
                        type="button"
                        onClick={() => handleSelectPreset(amt)}
                        className={`py-2.5 px-3 rounded-xl font-bold text-sm transition-all border ${
                          isSelected
                            ? 'bg-amber-500 text-surface-950 border-amber-400 shadow-lg shadow-amber-500/20 scale-105'
                            : 'bg-surface-800 hover:bg-surface-700/80 text-surface-200 border-surface-700'
                        }`}
                      >
                        ${amt}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={handleSelectCustom}
                    className={`py-2.5 px-3 rounded-xl font-bold text-sm transition-all border ${
                      isCustom
                        ? 'bg-amber-500 text-surface-950 border-amber-400 shadow-lg shadow-amber-500/20 scale-105'
                        : 'bg-surface-800 hover:bg-surface-700/80 text-surface-200 border-surface-700'
                    }`}
                  >
                    Custom
                  </button>
                </div>
              </div>

              {/* Custom Amount Field */}
              {isCustom && (
                <div className="animate-in fade-in slide-in-from-top-1">
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5">
                    Enter Custom USD ($)
                  </label>
                  <div className="relative">
                    <DollarSign className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-surface-400" />
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      placeholder="e.g. 75"
                      className="w-full bg-surface-950 border border-surface-700 rounded-xl pl-9 pr-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>
              )}

              {/* Super Chat Preview Card */}
              <div className={`p-4 rounded-xl border bg-gradient-to-r ${tierInfo.bgGradient} ${tierInfo.borderClass} transition-all`}>
                <div className="flex items-center justify-between mb-1.5">
                  <span className={`text-xs uppercase tracking-wider ${tierInfo.textClass}`}>
                    {tierInfo.name}
                  </span>
                  <span className="text-base font-extrabold text-white">
                    ${currentAmount.toFixed(2)}
                  </span>
                </div>
                <div className="text-xs text-surface-300">
                  <span className="font-semibold text-white">
                    {donorName.trim() || 'Anonymous Patron'}:
                  </span>{' '}
                  {message.trim() || 'Your custom message will appear pinned at the top of the live chat.'}
                </div>
              </div>

              {/* Donor Name & Message */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-1.5">
                    Your Display Name
                  </label>
                  <input
                    type="text"
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                    placeholder="e.g. Alex M. or @handle"
                    maxLength={40}
                    className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400"
                  />
                </div>

                <div>
                  <div className="flex justify-between items-center mb-1.5">
                    <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider">
                      Super Chat Message
                    </label>
                    <span className="text-[11px] text-surface-500">
                      {message.length}/250
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="Leave some words of encouragement or ask the streamer a question..."
                    maxLength={250}
                    className="w-full bg-surface-950 border border-surface-700 rounded-xl px-4 py-2.5 text-white text-sm focus:outline-none focus:border-amber-400 resize-none"
                  />
                </div>
              </div>

              {errorMessage && (
                <div className="flex items-center gap-2 p-3 text-xs text-red-300 bg-red-500/10 border border-red-500/20 rounded-xl">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{errorMessage}</span>
                </div>
              )}

              {/* Submit Button */}
              <button
                type="button"
                onClick={handleProceedToPayment}
                disabled={isLoadingIntent || currentAmount < 1}
                className="w-full py-3.5 px-4 rounded-xl font-bold text-surface-950 bg-gradient-to-r from-amber-400 via-yellow-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 shadow-lg shadow-amber-500/25 transition-all flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                {isLoadingIntent ? (
                  <div className="w-5 h-5 border-2 border-surface-900 border-t-transparent rounded-full animate-spin" />
                ) : (
                  <>
                    <Heart className="w-4 h-4 fill-current" />
                    <span>Proceed with ${currentAmount.toFixed(2)} Tip</span>
                  </>
                )}
              </button>

              <div className="flex items-center justify-center gap-2 text-[11px] text-surface-500 pt-1">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Encrypted 256-bit Stripe checkout. Playback will not pause.</span>
              </div>
            </>
          )}

          {step === 'checkout' && clientSecret && (
            <div className="space-y-4 animate-in fade-in duration-200">
              <div className="p-3 bg-surface-950/60 rounded-xl border border-surface-800 flex justify-between items-center text-sm">
                <span className="text-surface-400">Tipping Streamer:</span>
                <span className="font-bold text-amber-400">${currentAmount.toFixed(2)}</span>
              </div>

              <StripeCheckout
                clientSecret={clientSecret}
                amount={currentAmount}
                onSuccess={handlePaymentSuccess}
                onCancel={() => setStep('details')}
              />
            </div>
          )}

          {step === 'success' && (
            <div className="py-8 text-center space-y-4 animate-in zoom-in-95 duration-200">
              <div className="w-16 h-16 bg-emerald-500/20 border border-emerald-500/40 text-emerald-400 rounded-full flex items-center justify-center mx-auto shadow-lg shadow-emerald-500/20">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <h4 className="text-xl font-extrabold text-white">Thank You for Your Support!</h4>
                <p className="text-sm text-surface-400 mt-1">
                  Your Super Chat of <span className="text-amber-400 font-bold">${currentAmount.toFixed(2)}</span> was broadcast to the live chat!
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
