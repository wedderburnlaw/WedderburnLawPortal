import React, { useEffect, useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { doc, getDoc, updateDoc, writeBatch, increment, serverTimestamp } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { crmService } from '../services/crmService';
import { loyaltyService } from '../services/loyaltyService';

export function SquareCallback() {
  const navigate = useNavigate();
  const location = useLocation();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Processing transaction result...');
  const [txType, setTxType] = useState<'invoice' | 'pos' | ''>('');

  useEffect(() => {
    const processCallback = async () => {
      console.log('[SquareCallback] Processing callback. Query string:', location.search);
      const searchParams = new URLSearchParams(location.search);
      let isSuccess = false;
      let transactionId = '';
      let errorMsg = '';
      let orderIdStr = '';
      let typeStr: 'invoice' | 'pos' | '' = '';

      // Check if fallback URL was triggered because POS app was not installed
      const errorParam = searchParams.get('error');
      if (errorParam === 'pos_not_installed') {
        setStatus('error');
        setMessage('Square Point of Sale app is not installed on this device. Please install Square POS from the app store to process card payments directly.');
        return;
      }

      // Check for JSON data object parameter (square-commerce-v1 response)
      const dataParam = searchParams.get('data');
      
      // Check plain or prefixed query parameters (Android POS response)
      transactionId = 
        searchParams.get('server_transaction_id') || 
        searchParams.get('client_transaction_id') || 
        searchParams.get('com.squareup.pos.SERVER_TRANSACTION_ID') || 
        searchParams.get('com.squareup.pos.CLIENT_TRANSACTION_ID') || 
        searchParams.get('transaction_id') || '';

      errorMsg = searchParams.get('error_code') || searchParams.get('com.squareup.pos.ERROR_CODE') || searchParams.get('error') || '';
      let metadataParam = searchParams.get('request_metadata') || searchParams.get('com.squareup.pos.REQUEST_METADATA') || searchParams.get('state');

      if (dataParam) {
        try {
          const data = typeof dataParam === 'string' && dataParam.startsWith('{') 
            ? JSON.parse(dataParam) 
            : JSON.parse(decodeURIComponent(dataParam));
            
          console.log('[SquareCallback] Parsed data parameter:', data);

          if (data.status === 'ok' || data.status === 'success') {
            isSuccess = true;
            transactionId = data.transaction_id || data.client_transaction_id || data.server_transaction_id || transactionId;
            if (data.state) metadataParam = data.state;
          } else {
            errorMsg = data.error_code || data.error || 'Transaction failed or was cancelled.';
          }
        } catch (err) {
          console.error('[SquareCallback] Error parsing JSON data param:', err);
        }
      }

      if (transactionId) {
        isSuccess = true;
      }

      if (metadataParam) {
        try {
          const stateObj = typeof metadataParam === 'string' && metadataParam.startsWith('{')
            ? JSON.parse(metadataParam)
            : JSON.parse(decodeURIComponent(metadataParam));
          orderIdStr = stateObj.orderId || '';
          typeStr = stateObj.type || '';
          console.log('[SquareCallback] Parsed state metadata:', stateObj);
        } catch (e) {
          console.error('[SquareCallback] Failed to parse metadata JSON:', e);
        }
      }

      if (!isSuccess && !errorMsg) {
        errorMsg = 'No transaction data received.';
      }

      setTxType(typeStr);

      if (isSuccess) {
        try {
          if (orderIdStr && typeStr) {
            if (typeStr === 'invoice') {
              const docRef = doc(db, 'invoices', orderIdStr);
              const docSnap = await getDoc(docRef);
              if (docSnap.exists()) {
                const invoiceData = docSnap.data();
                const totalAmount = invoiceData.totalAmount || 0;
                await updateDoc(docRef, {
                  paidAmount: totalAmount,
                  status: 'paid',
                  squareTransactionId: transactionId,
                  paidAt: serverTimestamp()
                });

                // Sync customer totalSpent in CRM & award loyalty points
                await crmService.recordPaymentForCustomer(
                  totalAmount,
                  {
                    id: invoiceData.customerId,
                    email: invoiceData.clientEmail,
                    name: invoiceData.clientName,
                    phone: invoiceData.clientPhone
                  },
                  { invoiceId: orderIdStr, method: 'square' }
                );

                await loyaltyService.awardLoyaltyPointsForInvoice(orderIdStr, invoiceData, totalAmount).catch(() => null);
                console.log(`Invoice ${orderIdStr} marked as paid successfully & synced to CRM.`);
              } else {
                console.error(`Invoice ${orderIdStr} not found in Firestore.`);
              }
            } else if (typeStr === 'pos') {
              const docRef = doc(db, 'pos_orders', orderIdStr);
              const docSnap = await getDoc(docRef);
              if (docSnap.exists()) {
                const orderData = docSnap.data();
                if (orderData.status !== 'completed') {
                  const batch = writeBatch(db);
                  
                  // 1. Mark order completed
                  batch.set(docRef, {
                    status: 'completed',
                    paymentMethod: 'square',
                    squareTransactionId: transactionId,
                    completedAt: serverTimestamp()
                  }, { merge: true });

                  // 2. Deduct Inventory Stock
                  const items = orderData.items || [];
                  items.forEach((item: any) => {
                    const productRef = doc(db, 'pos_products', item.id);
                    batch.set(productRef, { stock: increment(-item.quantity) }, { merge: true });
                  });

                  // 3. Update CRM customer metrics
                  const customerId = orderData.customerId || null;
                  if (customerId) {
                    const customerRef = doc(db, 'pos_customers', customerId);
                    batch.set(customerRef, {
                      totalSpent: increment(orderData.total || 0),
                      loyaltyPoints: increment(Math.floor(orderData.total || 0)),
                      lastPurchaseDate: serverTimestamp()
                    }, { merge: true });
                  }

                  await batch.commit();
                  console.log(`POS Order ${orderIdStr} completed and stocks updated.`);
                }
              } else {
                console.error(`POS Order ${orderIdStr} not found in Firestore.`);
              }
            }
          }
          setStatus('success');
          setMessage(`Payment successful! Transaction ID: ${transactionId}`);
        } catch (dbErr: any) {
          console.error('Failed to update order status in Firestore:', dbErr);
          setStatus('error');
          setMessage(`Payment succeeded but database update failed: ${dbErr.message}`);
        }
      } else {
        setStatus('error');
        setMessage(`Payment failed: ${errorMsg}`);
      }
    };

    processCallback();
  }, [location]);

  return (
    <div className="min-h-screen bg-surface-950 flex flex-col items-center justify-center p-4">
      <div className="bg-surface-900 border border-surface-800 p-8 rounded-3xl max-w-md w-full text-center shadow-2xl">
        {status === 'loading' && (
          <div className="flex flex-col items-center">
            <Loader2 className="w-16 h-16 text-primary-500 animate-spin mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Processing...</h2>
            <p className="text-surface-400">{message}</p>
          </div>
        )}

        {status === 'success' && (
          <div className="flex flex-col items-center">
            <CheckCircle className="w-20 h-20 text-emerald-500 mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Payment Complete!</h2>
            <p className="text-surface-400 mb-8">{message}</p>
            <button 
              onClick={() => navigate('/dashboard')}
              className="w-full py-4 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-xl transition-colors"
            >
              Return to Dashboard
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="flex flex-col items-center">
            <XCircle className="w-20 h-20 text-red-500 mb-4" />
            <h2 className="text-2xl font-bold text-white mb-2">Transaction Failed</h2>
            <p className="text-surface-400 mb-8">{message}</p>
            <button 
              onClick={() => navigate('/dashboard')}
              className="w-full py-4 bg-surface-800 hover:bg-surface-700 text-white font-bold rounded-xl transition-colors border border-surface-700"
            >
              Return to Dashboard
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
