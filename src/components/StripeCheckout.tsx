import React, { useState, useEffect } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  PaymentElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';

// Load Stripe outside of components' render to avoid recreating the `Stripe` object on every render.
const stripePublishableKey = (import.meta as any).env?.VITE_STRIPE_PUBLISHABLE_KEY;
const stripePromise = stripePublishableKey ? loadStripe(stripePublishableKey) : null;

interface CheckoutFormProps {
  onSuccess: (paymentIntentId: string) => void;
  onCancel: () => void;
  amount: number;
  returnUrl?: string;
}

const CheckoutForm = ({ onSuccess, onCancel, amount, returnUrl }: CheckoutFormProps) => {
  const stripe = useStripe();
  const elements = useElements();
  
  const [errorMessage, setErrorMessage] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  // Handle redirect return status (e.g. from Cash App Pay, 3D Secure, or mobile redirects)
  useEffect(() => {
    if (!stripe) return;

    const urlParams = new URLSearchParams(window.location.search);
    const clientSecretParam = urlParams.get('payment_intent_client_secret');
    const redirectStatus = urlParams.get('redirect_status');

    if (!clientSecretParam) return;

    stripe.retrievePaymentIntent(clientSecretParam).then(({ paymentIntent }) => {
      if (paymentIntent && (paymentIntent.status === 'succeeded' || paymentIntent.status === 'requires_capture')) {
        onSuccess(paymentIntent.id);
      } else if (redirectStatus === 'succeeded' && paymentIntent) {
        onSuccess(paymentIntent.id);
      } else if (paymentIntent?.status === 'processing') {
        setErrorMessage('Your payment is processing.');
      } else if (paymentIntent?.last_payment_error) {
        setErrorMessage(paymentIntent.last_payment_error.message || 'Payment was not completed.');
      }
    });
  }, [stripe]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!stripe || !elements) {
      return;
    }

    setIsProcessing(true);
    setErrorMessage('');

    // Cash App Pay and redirect-based methods strictly require return_url
    const safeReturnUrl = returnUrl || window.location.href;

    // Confirm the PaymentIntent using the details collected by the PaymentElement
    const { error, paymentIntent } = await stripe.confirmPayment({
      elements,
      confirmParams: {
        return_url: safeReturnUrl,
      },
      redirect: 'if_required',
    });

    if (error) {
      setErrorMessage(error.message || 'An unknown error occurred.');
      setIsProcessing(false);
    } else if (paymentIntent && (paymentIntent.status === 'succeeded' || paymentIntent.status === 'requires_capture')) {
      setIsProcessing(false);
      onSuccess(paymentIntent.id);
    } else {
      setErrorMessage('Payment failed or requires additional action.');
      setIsProcessing(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full flex flex-col gap-4">
      <div className="bg-surface-800 p-4 rounded-xl border border-surface-700">
        <PaymentElement />
      </div>
      
      {errorMessage && (
        <div className="text-red-400 text-sm bg-red-400/10 p-3 rounded-lg border border-red-400/20">
          {errorMessage}
        </div>
      )}

      <div className="flex gap-3 mt-4">
        <button
          type="button"
          onClick={onCancel}
          disabled={isProcessing}
          className="flex-1 bg-surface-800 hover:bg-surface-700 text-surface-200 py-3 rounded-xl font-medium transition-colors border border-surface-700"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!stripe || isProcessing}
          className="flex-1 bg-primary-500 hover:bg-primary-400 text-surface-900 py-3 rounded-xl font-bold transition-colors shadow-lg shadow-primary-500/20 disabled:opacity-50"
        >
          {isProcessing ? 'Processing...' : `Pay $${amount.toFixed(2)}`}
        </button>
      </div>
    </form>
  );
};

export function StripeCheckout({ clientSecret, amount, onSuccess, onCancel, returnUrl }: {
  clientSecret: string;
  amount: number;
  onSuccess: (paymentIntentId: string) => void;
  onCancel: () => void;
  returnUrl?: string;
}) {
  return (
    <Elements stripe={stripePromise} options={{ clientSecret, appearance: { theme: 'night' } }}>
      <CheckoutForm onSuccess={onSuccess} onCancel={onCancel} amount={amount} returnUrl={returnUrl} />
    </Elements>
  );
}
