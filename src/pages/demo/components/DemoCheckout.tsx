import React, { useState } from 'react';
import { ArrowLeft, CreditCard, Tag, Check, Calendar, MapPin, Info, Gift } from 'lucide-react';
import { DEMO_TEMPLATES } from '../../../utils/demoData';

interface DemoCheckoutProps {
  templateId: 'retail' | 'sports' | 'services' | 'restaurant';
  cart: any[];
  onBack: () => void;
  onCompletePayment: (orderData: any) => void;
}

export function DemoCheckout({
  templateId,
  cart,
  onBack,
  onCompletePayment
}: DemoCheckoutProps) {
  const template = DEMO_TEMPLATES.find(t => t.id === templateId)!;

  // Form States
  const [email, setEmail] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');

  // Service Booking Slot (Services only)
  const [selectedDate, setSelectedDate] = useState('2026-08-17');
  const [selectedTime, setSelectedTime] = useState('10:00 AM');

  // Sports Waiver Signature (Sports only)
  const [signedWaiver, setSignedWaiver] = useState(false);
  const [studentName, setStudentName] = useState('');
  const [studentDob, setStudentDob] = useState('');

  // Fulfillment Method States
  const defaultMethod = templateId === 'restaurant' ? 'local_delivery' : (templateId === 'retail' ? 'postage' : 'standard');
  const [fulfillmentMethod, setFulfillmentMethod] = useState<string>(defaultMethod);

  // Promo Code States
  const [promoInput, setPromoInput] = useState('');
  const [appliedPromo, setAppliedPromo] = useState<any>(null);
  const [promoError, setPromoError] = useState('');

  // Payment states
  const [cardNumber, setCardNumber] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvc, setCardCvc] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const cartTotal = cart.reduce((sum, item) => sum + ((item.price || item.unitPrice || 0) * (item.quantity || 1)), 0);

  // Calculate discount
  let discountValue = 0;
  if (appliedPromo) {
    if (appliedPromo.type === 'percent' || appliedPromo.discountType === 'percentage') {
      const val = appliedPromo.value || appliedPromo.discountValue || 0;
      discountValue = cartTotal * (val / 100);
    } else {
      discountValue = appliedPromo.value || appliedPromo.discountValue || 0;
    }
  }

  // Calculate fees
  let fulfillmentFee = 0;
  if (fulfillmentMethod === 'postage') {
    fulfillmentFee = 5.00;
  } else if (fulfillmentMethod === 'local_delivery') {
    fulfillmentFee = 3.00;
  }

  const subtotalAfterDiscount = Math.max(0, cartTotal - discountValue);
  const tax = subtotalAfterDiscount * 0.08;
  const finalTotal = subtotalAfterDiscount + tax + fulfillmentFee;

  const handleApplyPromo = () => {
    setPromoError('');
    const code = promoInput.trim().toUpperCase();
    if (!code) return;

    // Search in template sampleData.discounts
    const matchingDiscount = template.sampleData.discounts?.find(
      (d: any) => d.code.toUpperCase() === code
    );

    if (matchingDiscount) {
      setAppliedPromo(matchingDiscount);
      setPromoInput('');
    } else {
      setPromoError('Invalid promo code for this business storefront.');
    }
  };

  const handleRemovePromo = () => {
    setAppliedPromo(null);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (templateId === 'sports' && !signedWaiver) {
      setErrorMessage('You must sign/agree to the liability waiver.');
      return;
    }
    if (templateId === 'sports' && !studentName) {
      setErrorMessage('Please enter the student/player name.');
      return;
    }

    setIsProcessing(true);
    setErrorMessage('');

    setTimeout(() => {
      setIsProcessing(false);
      onCompletePayment({
        items: cart,
        customer: {
          email,
          firstName,
          lastName,
          phone,
          address,
          notes
        },
        sportsDetails: templateId === 'sports' ? { studentName, studentDob } : undefined,
        serviceDetails: templateId === 'services' ? { date: selectedDate, time: selectedTime } : undefined,
        fulfillmentMethod,
        fees: {
          subtotal: cartTotal,
          discount: discountValue,
          tax,
          fulfillmentFee,
          total: finalTotal
        },
        promoCode: appliedPromo ? appliedPromo.code : null
      });
    }, 2000);
  };

  const getAccentBgClass = () => {
    switch (templateId) {
      case 'sports': return 'bg-primary-500 hover:bg-primary-400 text-surface-950';
      case 'restaurant': return 'bg-orange-500 hover:bg-orange-400 text-white';
      case 'services': return 'bg-purple-500 hover:bg-purple-400 text-white';
      default: return 'bg-primary-500 hover:bg-primary-400 text-surface-950';
    }
  };

  const getAccentBorderClass = () => {
    switch (templateId) {
      case 'sports': return 'border-primary-500 text-primary-400';
      case 'restaurant': return 'border-orange-500 text-orange-400';
      case 'services': return 'border-purple-500 text-purple-400';
      default: return 'border-primary-500 text-primary-400';
    }
  };

  const getAccentTextClass = () => {
    switch (templateId) {
      case 'sports': return 'text-primary-400';
      case 'restaurant': return 'text-orange-400';
      case 'services': return 'text-purple-400';
      default: return 'text-primary-400';
    }
  };

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100 font-sans py-12 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        
        {/* Navigation */}
        <button 
          onClick={onBack}
          className="flex items-center gap-2 text-surface-400 hover:text-white transition-colors mb-8 text-sm font-bold"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Store
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Checkout Forms (Left side, 7 cols) */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 sm:p-8 shadow-xl">
              <h2 className="text-2xl font-black text-white mb-6">Storefront Checkout</h2>
              
              <form onSubmit={handleSubmit} className="space-y-6">
                
                {/* Section 1: Customer Info */}
                <div className="space-y-4">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-surface-400 pb-2 border-b border-surface-800">
                    1. Contact Information
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-surface-400 mb-1">First Name</label>
                      <input 
                        type="text" 
                        required 
                        value={firstName} 
                        onChange={e => setFirstName(e.target.value)}
                        placeholder="John"
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700" 
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-surface-400 mb-1">Last Name</label>
                      <input 
                        type="text" 
                        required 
                        value={lastName} 
                        onChange={e => setLastName(e.target.value)}
                        placeholder="Doe"
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700" 
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-surface-400 mb-1">Email Address</label>
                      <input 
                        type="email" 
                        required 
                        value={email} 
                        onChange={e => setEmail(e.target.value)}
                        placeholder="john.doe@example.com"
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700" 
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-surface-400 mb-1">Phone Number</label>
                      <input 
                        type="tel" 
                        required 
                        value={phone} 
                        onChange={e => setPhone(e.target.value)}
                        placeholder="(555) 000-0000"
                        className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700" 
                      />
                    </div>
                  </div>
                </div>

                {/* Section 2: Fulfillment Details (Template Dependent) */}
                <div className="space-y-4 pt-2">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-surface-400 pb-2 border-b border-surface-800">
                    2. Fulfillment & Custom Details
                  </h3>

                  {/* Retail & E-Commerce OS */}
                  {templateId === 'retail' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-2 gap-4">
                        <button
                          type="button"
                          onClick={() => setFulfillmentMethod('pickup')}
                          className={`p-4 rounded-xl border text-sm font-bold transition-all ${fulfillmentMethod === 'pickup' ? getAccentBorderClass() + ' bg-surface-950' : 'border-surface-800 bg-surface-950/30'}`}
                        >
                          Store Pickup (Free)
                        </button>
                        <button
                          type="button"
                          onClick={() => setFulfillmentMethod('postage')}
                          className={`p-4 rounded-xl border text-sm font-bold transition-all ${fulfillmentMethod === 'postage' ? getAccentBorderClass() + ' bg-surface-950' : 'border-surface-800 bg-surface-950/30'}`}
                        >
                          Shipping (+$5.00)
                        </button>
                      </div>
                      {fulfillmentMethod === 'postage' && (
                        <div>
                          <label className="block text-xs font-semibold text-surface-400 mb-1">Shipping Address</label>
                          <input 
                            type="text" 
                            required 
                            value={address} 
                            onChange={e => setAddress(e.target.value)}
                            placeholder="123 Main St, New York, NY 10001"
                            className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700" 
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Restaurant & Delivery OS */}
                  {templateId === 'restaurant' && (
                    <div className="space-y-4">
                      <div className="grid grid-cols-3 gap-2">
                        <button
                          type="button"
                          onClick={() => setFulfillmentMethod('dine_in')}
                          className={`p-3 rounded-xl border text-xs sm:text-sm font-bold transition-all ${fulfillmentMethod === 'dine_in' ? getAccentBorderClass() + ' bg-surface-950' : 'border-surface-800 bg-surface-950/30'}`}
                        >
                          Dine-in (Free)
                        </button>
                        <button
                          type="button"
                          onClick={() => setFulfillmentMethod('pickup')}
                          className={`p-3 rounded-xl border text-xs sm:text-sm font-bold transition-all ${fulfillmentMethod === 'pickup' ? getAccentBorderClass() + ' bg-surface-950' : 'border-surface-800 bg-surface-950/30'}`}
                        >
                          Takeout (Free)
                        </button>
                        <button
                          type="button"
                          onClick={() => setFulfillmentMethod('local_delivery')}
                          className={`p-3 rounded-xl border text-xs sm:text-sm font-bold transition-all ${fulfillmentMethod === 'local_delivery' ? getAccentBorderClass() + ' bg-surface-950' : 'border-surface-800 bg-surface-950/30'}`}
                        >
                          Delivery (+$3.00)
                        </button>
                      </div>
                      
                      {fulfillmentMethod === 'local_delivery' && (
                        <div>
                          <label className="block text-xs font-semibold text-surface-400 mb-1">Delivery Address</label>
                          <input 
                            type="text" 
                            required 
                            value={address} 
                            onChange={e => setAddress(e.target.value)}
                            placeholder="742 Evergreen Terrace, Springfield"
                            className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700" 
                          />
                        </div>
                      )}
                      
                      {fulfillmentMethod === 'dine_in' && (
                        <div>
                          <label className="block text-xs font-semibold text-surface-400 mb-1">Table Number (If already seated, or leave empty)</label>
                          <input 
                            type="text" 
                            value={notes} 
                            onChange={e => setNotes(e.target.value)}
                            placeholder="Table #4"
                            className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700" 
                          />
                        </div>
                      )}
                    </div>
                  )}

                  {/* Sports Club & Academy OS */}
                  {templateId === 'sports' && (
                    <div className="space-y-4 bg-surface-950/50 p-4 rounded-2xl border border-surface-800">
                      <div>
                        <label className="block text-xs font-semibold text-surface-400 mb-1">Student / Player Full Name</label>
                        <input 
                          type="text" 
                          required 
                          value={studentName} 
                          onChange={e => setStudentName(e.target.value)}
                          placeholder="Liam Hayes"
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700" 
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-surface-400 mb-1">Student Date of Birth</label>
                        <input 
                          type="date" 
                          required 
                          value={studentDob} 
                          onChange={e => setStudentDob(e.target.value)}
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700" 
                        />
                      </div>
                      <div className="pt-2 border-t border-surface-800">
                        <p className="text-xs text-surface-400 font-bold mb-2">Digital Liability Waiver Signature</p>
                        <label className="flex items-start gap-3 cursor-pointer">
                          <input 
                            type="checkbox" 
                            checked={signedWaiver} 
                            onChange={e => setSignedWaiver(e.target.checked)}
                            className="mt-1 w-4.5 h-4.5 rounded border-surface-800 bg-surface-950 text-primary-500 focus:ring-primary-500" 
                          />
                          <span className="text-xs text-surface-400 leading-relaxed">
                            I hereby release Apex Academy, its directors, staff, and coaches from any and all liability for injuries sustained during training, games, or trial sessions.
                          </span>
                        </label>
                      </div>
                    </div>
                  )}

                  {/* Service & Appointment OS */}
                  {templateId === 'services' && (
                    <div className="space-y-4 bg-surface-950/50 p-4 rounded-2xl border border-surface-800">
                      <div className="flex gap-4">
                        <div className="flex-1">
                          <label className="block text-xs font-semibold text-surface-400 mb-1">Appointment Date</label>
                          <input 
                            type="date" 
                            required 
                            value={selectedDate} 
                            onChange={e => setSelectedDate(e.target.value)}
                            className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700" 
                          />
                        </div>
                        <div className="flex-1">
                          <label className="block text-xs font-semibold text-surface-400 mb-1">Time Slot</label>
                          <select 
                            value={selectedTime} 
                            onChange={e => setSelectedTime(e.target.value)}
                            className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700"
                          >
                            <option value="9:00 AM">9:00 AM</option>
                            <option value="10:00 AM">10:00 AM</option>
                            <option value="11:30 AM">11:30 AM</option>
                            <option value="1:00 PM">1:00 PM</option>
                            <option value="2:30 PM">2:30 PM</option>
                            <option value="4:00 PM">4:00 PM</option>
                          </select>
                        </div>
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-surface-400 mb-1">Project Brief / Service Requirements</label>
                        <textarea 
                          rows={3} 
                          value={notes} 
                          onChange={e => setNotes(e.target.value)}
                          placeholder="Provide details about your objectives or special requests..."
                          className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700" 
                        />
                      </div>
                    </div>
                  )}

                </div>

                {/* Section 3: Mock Stripe Payment Card */}
                <div className="space-y-4 pt-2">
                  <h3 className="text-sm font-bold uppercase tracking-wider text-surface-400 pb-2 border-b border-surface-800">
                    3. Secure Stripe Payment
                  </h3>

                  <div className="bg-surface-950 p-6 rounded-2xl border border-surface-800 space-y-4">
                    <div className="flex items-center gap-2 text-surface-400 text-xs pb-2 border-b border-surface-900">
                      <CreditCard className="w-4 h-4 text-emerald-500" />
                      <span>Card details processed via secure Stripe proxy (Demo Sandbox)</span>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-surface-400 mb-1">Card Number</label>
                      <input 
                        type="text" 
                        required 
                        maxLength={19}
                        value={cardNumber} 
                        onChange={e => setCardNumber(e.target.value.replace(/\s?/g, '').replace(/(\d{4})/g, '$1 ').trim())}
                        placeholder="4242 4242 4242 4242"
                        className="w-full bg-surface-900 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700 font-mono" 
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-semibold text-surface-400 mb-1">Expiration Date</label>
                        <input 
                          type="text" 
                          required 
                          maxLength={5}
                          value={cardExpiry} 
                          onChange={e => setCardExpiry(e.target.value.replace(/^(\d{2})\/?(\d{2})?$/, '$1/$2'))}
                          placeholder="MM/YY"
                          className="w-full bg-surface-900 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700 font-mono" 
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-surface-400 mb-1">CVC Code</label>
                        <input 
                          type="text" 
                          required 
                          maxLength={3}
                          value={cardCvc} 
                          onChange={e => setCardCvc(e.target.value.replace(/\D/g, ''))}
                          placeholder="123"
                          className="w-full bg-surface-900 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-white focus:outline-none focus:border-surface-700 font-mono" 
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Error Box */}
                {errorMessage && (
                  <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-sm p-4 rounded-xl">
                    {errorMessage}
                  </div>
                )}

                {/* Complete Button */}
                <button
                  type="submit"
                  disabled={isProcessing}
                  className={`w-full py-4 rounded-xl font-extrabold text-lg flex items-center justify-center gap-2 shadow-lg transition-transform transform hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50 ${getAccentBgClass()}`}
                >
                  {isProcessing ? (
                    <>
                      <div className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin"></div>
                      <span>Authorizing Secure Transaction...</span>
                    </>
                  ) : (
                    <>
                      <CreditCard className="w-5 h-5" />
                      <span>Confirm & Authorize ${finalTotal.toFixed(2)}</span>
                    </>
                  )}
                </button>

              </form>
            </div>
          </div>

          {/* Cart Summary & Promos (Right side, 5 cols) */}
          <div className="lg:col-span-5 space-y-6">
            
            {/* Promo Code Card */}
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl">
              <h3 className="text-sm font-bold uppercase tracking-wider text-surface-400 pb-3 border-b border-surface-800 mb-4 flex items-center gap-2">
                <Tag className="w-4 h-4" /> Promotional Discount
              </h3>
              
              {!appliedPromo ? (
                <div className="space-y-3">
                  <div className="flex gap-2">
                    <input 
                      type="text" 
                      value={promoInput} 
                      onChange={e => setPromoInput(e.target.value)}
                      placeholder="e.g. SUMMER20"
                      className="flex-1 bg-surface-950 border border-surface-800 rounded-xl px-4 py-2 text-sm text-white focus:outline-none focus:border-surface-700 uppercase font-bold" 
                    />
                    <button 
                      type="button" 
                      onClick={handleApplyPromo}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${getAccentBgClass()}`}
                    >
                      Apply
                    </button>
                  </div>
                  {promoError && <p className="text-red-400 text-xs font-medium">{promoError}</p>}
                  
                  {/* Tip Box showing available coupon */}
                  <div className="bg-surface-950 p-3 rounded-xl border border-surface-800/80 flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-surface-400 shrink-0 mt-0.5" />
                    <p className="text-xs text-surface-400 leading-normal">
                      Hint: Use the code <strong className={`font-bold ${getAccentTextClass()}`}>{template.sampleData.discounts?.[0]?.code || 'PROMO'}</strong> for a demo discount.
                    </p>
                  </div>
                </div>
              ) : (
                <div className="flex items-center justify-between bg-surface-950 border border-surface-800 p-4 rounded-xl">
                  <div className="flex items-center gap-3">
                    <div className={`p-2 rounded-lg bg-surface-900 border border-surface-800 ${getAccentTextClass()}`}>
                      <Gift className="w-5 h-5" />
                    </div>
                    <div>
                      <p className="text-xs text-surface-400">Coupon Active</p>
                      <h4 className="font-extrabold text-white text-sm">{appliedPromo.code}</h4>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-emerald-400 text-xs font-bold">
                      -{appliedPromo.type === 'percent' || appliedPromo.discountType === 'percentage' ? `${appliedPromo.value || appliedPromo.discountValue}%` : `$${appliedPromo.value || appliedPromo.discountValue}`} Off
                    </span>
                    <button 
                      type="button" 
                      onClick={handleRemovePromo}
                      className="text-surface-500 hover:text-red-400 text-xs font-bold hover:underline"
                    >
                      Remove
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Order Items Summary */}
            <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-6">
              <h3 className="text-sm font-bold uppercase tracking-wider text-surface-400 pb-3 border-b border-surface-800">
                Order Summary
              </h3>

              <div className="space-y-4 max-h-[300px] overflow-y-auto custom-scrollbar">
                {cart.map((item) => (
                  <div key={item.id} className="flex justify-between items-start gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="bg-surface-800 text-surface-400 text-xs px-2 py-0.5 rounded font-black shrink-0">
                          {item.quantity}x
                        </span>
                        <h4 className="font-bold text-white text-sm truncate">{item.name || item.title}</h4>
                      </div>
                      <p className="text-xs text-surface-500 capitalize ml-7 mt-0.5">
                        {item.category || (item.date ? 'Event' : 'Offering')}
                      </p>
                    </div>
                    <span className="font-extrabold text-sm text-surface-200 shrink-0">
                      ${((item.price || item.unitPrice || 0) * (item.quantity || 1)).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="border-t border-surface-800 pt-4 space-y-3 text-sm">
                <div className="flex justify-between text-surface-400 font-semibold">
                  <span>Subtotal</span>
                  <span className="text-surface-200">${cartTotal.toFixed(2)}</span>
                </div>
                {appliedPromo && (
                  <div className="flex justify-between text-emerald-400 font-bold">
                    <span>Discount ({appliedPromo.code})</span>
                    <span>-${discountValue.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-surface-400 font-semibold">
                  <span>Taxes (8%)</span>
                  <span className="text-surface-200">${tax.toFixed(2)}</span>
                </div>
                {fulfillmentFee > 0 && (
                  <div className="flex justify-between text-surface-400 font-semibold">
                    <span>Fulfillment Fee</span>
                    <span className="text-surface-200">${fulfillmentFee.toFixed(2)}</span>
                  </div>
                )}
                
                <div className="border-t border-surface-800 pt-4 flex justify-between items-end">
                  <div>
                    <span className="block text-xs text-surface-500 font-bold uppercase tracking-wider">Total Charge</span>
                    <span className="text-2xl font-black text-white leading-none">${finalTotal.toFixed(2)}</span>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs text-surface-400 bg-surface-950 px-3 py-1.5 rounded-lg border border-surface-800">
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Authorized Sandbox</span>
                  </div>
                </div>
              </div>
            </div>

          </div>

        </div>

      </div>
    </div>
  );
}
