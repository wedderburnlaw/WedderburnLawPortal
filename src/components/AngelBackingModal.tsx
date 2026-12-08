import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { X, Sparkles, TrendingUp, CheckCircle2, ShieldCheck, ArrowRight, Loader2 } from 'lucide-react';
import { StripeCheckout } from './StripeCheckout';
import { openConnectModal } from './ConnectModal';

export function openAngelModal(initialTier?: string, initialAmount?: number) {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('open-angel-modal', {
        detail: { tier: initialTier, amount: initialAmount },
      })
    );
  }
}

interface AngelBackingModalProps {
  isOpen?: boolean;
  onClose?: () => void;
  enableGlobalListener?: boolean;
}

const PRESET_TIERS = [
  { id: 'seed', label: 'Seed Backer', amount: 25, desc: 'Supports independent tools and open-source R&D.' },
  { id: 'patron', label: 'Community Patron', amount: 50, desc: 'Empowers local youth creative mentorship at 60 Franklin St.' },
  { id: 'innovator', label: 'Innovation Partner', amount: 100, desc: 'Accelerates sovereign business software & hardware experiments.' },
  { id: 'founding', label: 'Founding Backer', amount: 250, desc: 'High-impact backing for foundational tech infrastructure.' },
];

export function AngelBackingModal({
  isOpen: controlledIsOpen,
  onClose: controlledOnClose,
  enableGlobalListener = false,
}: AngelBackingModalProps) {
  const [internalIsOpen, setInternalIsOpen] = useState(false);
  const isModalOpen = controlledIsOpen !== undefined ? controlledIsOpen : internalIsOpen;

  const [selectedTier, setSelectedTier] = useState<string>('patron');
  const [customAmount, setCustomAmount] = useState<string>('50');
  const [isCustom, setIsCustom] = useState<boolean>(false);
  
  const [backerName, setBackerName] = useState<string>('');
  const [backerEmail, setBackerEmail] = useState<string>('');
  const [backerNotes, setBackerNotes] = useState<string>('');

  const [step, setStep] = useState<'tier' | 'checkout' | 'success'>('tier');
  const [clientSecret, setClientSecret] = useState<string>('');
  const [loadingIntent, setLoadingIntent] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string>('');

  useEffect(() => {
    if (!enableGlobalListener) return;

    const handleOpen = (e: CustomEvent<{ tier?: string; amount?: number }>) => {
      setInternalIsOpen(true);
      setStep('tier');
      setErrorMsg('');
      if (e.detail?.amount) {
        setCustomAmount(e.detail.amount.toString());
        setIsCustom(true);
      } else if (e.detail?.tier) {
        setSelectedTier(e.detail.tier);
        const match = PRESET_TIERS.find((t) => t.id === e.detail.tier);
        if (match) {
          setCustomAmount(match.amount.toString());
          setIsCustom(false);
        }
      }
    };

    window.addEventListener('open-angel-modal' as any, handleOpen as any);
    return () => window.removeEventListener('open-angel-modal' as any, handleOpen as any);
  }, [enableGlobalListener]);

  const handleClose = () => {
    if (controlledOnClose) {
      controlledOnClose();
    } else {
      setInternalIsOpen(false);
    }
    setTimeout(() => {
      setStep('tier');
      setErrorMsg('');
      setClientSecret('');
    }, 300);
  };

  const getEffectiveAmount = (): number => {
    if (isCustom) {
      const parsed = parseFloat(customAmount);
      return isNaN(parsed) || parsed < 1 ? 25 : parsed;
    }
    const match = PRESET_TIERS.find((t) => t.id === selectedTier);
    return match ? match.amount : 50;
  };

  const handleProceedToPayment = async () => {
    setErrorMsg('');
    const amt = getEffectiveAmount();
    if (amt < 1) {
      setErrorMsg('Please specify an amount of at least $1.00.');
      return;
    }

    setLoadingIntent(true);
    try {
      const res = await fetch('/api/stripe-intent', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          amount: amt,
          metadata: {
            type: 'angel_backing',
            tier: isCustom ? 'custom' : selectedTier,
            backerName: backerName.trim() || 'Anonymous Patron',
            backerEmail: backerEmail.trim() || '',
            notes: backerNotes.trim() || '',
          },
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.clientSecret) {
        throw new Error(data.error || 'Failed to initialize secure checkout.');
      }

      setClientSecret(data.clientSecret);
      setStep('checkout');
    } catch (err: any) {
      setErrorMsg(err.message || 'Unable to start checkout. Please try again.');
    } finally {
      setLoadingIntent(false);
    }
  };

  const handlePaymentSuccess = () => {
    setStep('success');
  };

  const handleStrategicInquiry = () => {
    handleClose();
    setTimeout(() => {
      openConnectModal(
        ['Technology & Consulting', 'Strategic Angel Backing'],
        'Inquiring about strategic angel investment, sovereign platform co-development, or equity participation with 71.'
      );
    }, 150);
  };

  return (
    <AnimatePresence>
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleClose}
            className="fixed inset-0 bg-surface-950/80 backdrop-blur-md cursor-pointer"
          />

          {/* Modal Container */}
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 20 }}
            transition={{ type: 'spring', damping: 25, stiffness: 300 }}
            className="relative w-full max-w-xl bg-surface-900 border border-surface-800 rounded-3xl shadow-2xl p-6 sm:p-8 z-10 text-surface-100 overflow-hidden my-8"
          >
            {/* Background Glow */}
            <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/3 w-80 h-80 bg-amber-500/15 rounded-full blur-[90px] pointer-events-none" />
            <div className="absolute bottom-0 left-0 translate-y-1/3 -translate-x-1/3 w-80 h-80 bg-primary-500/10 rounded-full blur-[90px] pointer-events-none" />

            {/* Close Button */}
            <button
              onClick={handleClose}
              className="absolute top-5 right-5 p-2 rounded-full text-surface-400 hover:text-white bg-surface-800/60 hover:bg-surface-700 transition-colors z-20 cursor-pointer"
              aria-label="Close"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Header */}
            <div className="relative z-10 mb-6">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20 text-xs font-mono font-medium mb-3">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Angel & Patron Backing</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-display font-bold text-surface-100 tracking-tight">
                Back the Vision
              </h2>
              <p className="text-xs sm:text-sm text-surface-400 mt-1.5 leading-relaxed font-light">
                Fuel sovereign software R&D, creative audio production, and grassroots community technology in East Orange, NJ.
              </p>
            </div>

            {/* Body Steps */}
            <div className="relative z-10">
              {step === 'tier' && (
                <div className="space-y-6">
                  {/* Preset Tiers */}
                  <div className="grid grid-cols-2 gap-2.5">
                    {PRESET_TIERS.map((tier) => {
                      const isSelected = !isCustom && selectedTier === tier.id;
                      return (
                        <button
                          key={tier.id}
                          type="button"
                          onClick={() => {
                            setIsCustom(false);
                            setSelectedTier(tier.id);
                            setCustomAmount(tier.amount.toString());
                          }}
                          className={`p-3.5 rounded-2xl text-left border transition-all cursor-pointer flex flex-col justify-between ${
                            isSelected
                              ? 'bg-amber-500/10 border-amber-500/50 shadow-sm shadow-amber-500/10'
                              : 'bg-surface-950/60 border-surface-800/80 hover:border-surface-700'
                          }`}
                        >
                          <div className="flex items-center justify-between w-full mb-1">
                            <span className="text-xs font-medium text-surface-300">{tier.label}</span>
                            <span className={`text-base font-bold font-mono ${isSelected ? 'text-amber-400' : 'text-surface-100'}`}>
                              ${tier.amount}
                            </span>
                          </div>
                          <p className="text-[11px] text-surface-400 leading-tight font-light">{tier.desc}</p>
                        </button>
                      );
                    })}
                  </div>

                  {/* Custom Amount Option */}
                  <div
                    onClick={() => setIsCustom(true)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isCustom
                        ? 'bg-amber-500/10 border-amber-500/50'
                        : 'bg-surface-950/60 border-surface-800/80 hover:border-surface-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <span className="text-xs font-medium text-surface-300 block">Custom Backing Amount</span>
                        <span className="text-[11px] text-surface-400 font-light">Choose any amount you wish to contribute</span>
                      </div>
                      <div className="relative flex items-center max-w-[130px]">
                        <span className="absolute left-3 text-surface-400 font-mono text-sm">$</span>
                        <input
                          type="number"
                          min="1"
                          step="1"
                          value={customAmount}
                          onFocus={() => setIsCustom(true)}
                          onChange={(e) => {
                            setIsCustom(true);
                            setCustomAmount(e.target.value);
                          }}
                          className="w-full bg-surface-900 border border-surface-700 rounded-xl pl-7 pr-3 py-1.5 text-sm font-mono text-surface-100 focus:outline-none focus:border-amber-400 text-right"
                          placeholder="Amount"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Optional Backer Details */}
                  <div className="space-y-3 pt-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="text-[11px] font-mono text-surface-400 uppercase tracking-wider block mb-1">
                          Your Name (Optional)
                        </label>
                        <input
                          type="text"
                          value={backerName}
                          onChange={(e) => setBackerName(e.target.value)}
                          placeholder="Patron / Supporter"
                          className="w-full bg-surface-950/80 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-200 placeholder:text-surface-600 focus:outline-none focus:border-amber-400"
                        />
                      </div>
                      <div>
                        <label className="text-[11px] font-mono text-surface-400 uppercase tracking-wider block mb-1">
                          Email (For Receipt)
                        </label>
                        <input
                          type="email"
                          value={backerEmail}
                          onChange={(e) => setBackerEmail(e.target.value)}
                          placeholder="your.email@example.com"
                          className="w-full bg-surface-950/80 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-200 placeholder:text-surface-600 focus:outline-none focus:border-amber-400"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-[11px] font-mono text-surface-400 uppercase tracking-wider block mb-1">
                        Encouragement or Vision Note (Optional)
                      </label>
                      <input
                        type="text"
                        value={backerNotes}
                        onChange={(e) => setBackerNotes(e.target.value)}
                        placeholder="Keep building independent systems..."
                        className="w-full bg-surface-950/80 border border-surface-800 rounded-xl px-3 py-2 text-xs text-surface-200 placeholder:text-surface-600 focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  </div>

                  {errorMsg && (
                    <div className="text-red-400 text-xs bg-red-500/10 border border-red-500/20 p-2.5 rounded-xl">
                      {errorMsg}
                    </div>
                  )}

                  {/* Submit Button */}
                  <button
                    type="button"
                    onClick={handleProceedToPayment}
                    disabled={loadingIntent}
                    className="w-full py-3.5 rounded-full bg-amber-500 hover:bg-amber-400 text-surface-950 font-semibold text-sm transition-all flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 cursor-pointer disabled:opacity-50"
                  >
                    {loadingIntent ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Initializing Secure Backing...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" />
                        <span>Back the Vision (${getEffectiveAmount().toFixed(2)})</span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>

                  {/* Strategic Angel Card */}
                  <div className="pt-4 border-t border-surface-800/80">
                    <div className="p-4 rounded-2xl bg-surface-950/70 border border-amber-500/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2">
                          <TrendingUp className="w-4 h-4 text-amber-400" />
                          <h4 className="text-xs font-semibold text-surface-100">Strategic Angel & Venture Interest</h4>
                        </div>
                        <p className="text-[11px] text-surface-400 font-light leading-relaxed">
                          For accredited investors, grant partners, or tech co-development discussions.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={handleStrategicInquiry}
                        className="px-3.5 py-1.5 rounded-full bg-surface-800/80 hover:bg-surface-700 text-amber-300 text-xs font-medium border border-surface-700 transition-colors shrink-0 cursor-pointer"
                      >
                        Start Dialogue
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {step === 'checkout' && clientSecret && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between p-3 rounded-2xl bg-surface-950/80 border border-surface-800">
                    <div className="text-xs text-surface-300">
                      Backing Contribution: <strong className="font-mono text-amber-400">${getEffectiveAmount().toFixed(2)}</strong>
                    </div>
                    <button
                      type="button"
                      onClick={() => setStep('tier')}
                      className="text-xs text-surface-400 hover:text-white underline cursor-pointer"
                    >
                      Change Amount
                    </button>
                  </div>

                  <StripeCheckout
                    clientSecret={clientSecret}
                    amount={getEffectiveAmount()}
                    onSuccess={handlePaymentSuccess}
                    onCancel={() => setStep('tier')}
                  />
                </div>
              )}

              {step === 'success' && (
                <div className="py-8 text-center space-y-4">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>
                  <div>
                    <h3 className="text-xl font-display font-bold text-surface-100">
                      Thank You For Backing the Vision!
                    </h3>
                    <p className="text-xs text-surface-300 font-light max-w-md mx-auto mt-2 leading-relaxed">
                      Your support directly powers independent software development, sovereign infrastructure, and youth creative education at 60 Franklin St.
                    </p>
                  </div>
                  <div className="pt-4">
                    <button
                      type="button"
                      onClick={handleClose}
                      className="px-6 py-2.5 rounded-full bg-surface-800 hover:bg-surface-700 text-surface-200 text-xs font-semibold transition-colors cursor-pointer"
                    >
                      Close Window
                    </button>
                  </div>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
