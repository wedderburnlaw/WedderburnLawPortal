import React, { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc } from 'firebase/firestore';
import { db } from '../utils/firebase';
import { siteConfig } from '../siteConfig';
import { ArrowLeft, CheckCircle2, Sparkles } from 'lucide-react';
import { openConnectModal } from '../components/ConnectModal';
import { openRequestInvoiceModal } from '../components/RequestInvoiceModal';
import { openBookingModal } from '../components/BookingModal';

export function BCOSModulePage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [moduleData, setModuleData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Checkout State
  const [includeSubscription, setIncludeSubscription] = useState(false);

  const [masterData, setMasterData] = useState<any>(null);

  useEffect(() => {
    const fetchModule = async () => {
      try {
        if (!id) return;

        const effectiveId = (id || '').toLowerCase();
        const legacyMap: Record<string, string> = {
          'bcos-discovery': 'bcos-foundation',
          'bcos-assets': 'bcos-foundation',
          'discovery_brand': 'bcos-foundation',
          'bcos-config': 'bcos-cloud-infra',
          'bcos-cloud-vault': 'bcos-cloud-infra',
          'private_vault': 'bcos-cloud-infra',
          'rbac_permissions': 'bcos-cloud-infra',
          'smart_card': 'bcos-crm',
          'customer_portal': 'bcos-crm',
          'crm': 'bcos-crm',
          'pos_terminal': 'bcos-pos',
          'tap_to_pay': 'bcos-pos',
          'inventory_barcode': 'bcos-inventory',
          'order_fulfillment': 'bcos-inventory',
          'dimensional_shipping': 'bcos-dispatch',
          'delivery_dispatch': 'bcos-dispatch',
          'driver_app': 'bcos-dispatch',
          'order_tracking': 'bcos-dispatch',
          'invoices_estimates': 'bcos-subscriptions',
          'gift_cards': 'bcos-subscriptions',
          'recurring_memberships': 'bcos-subscriptions',
          'discount_engine': 'bcos-subscriptions',
          'calendar_booking': 'bcos-booking',
          'event_ticketing': 'bcos-booking',
          'door_scanner': 'bcos-booking',
          'forms_builder': 'bcos-booking',
          'live_chat': 'bcos-marketing',
          'email_blasts': 'bcos-marketing',
          'sms_blasts': 'bcos-marketing',
          'social_media': 'bcos-marketing',
          'review_gate': 'bcos-marketing',
          'team_webhooks': 'bcos-marketing',
          'timeclock': 'bcos-timeclock',
          'payroll': 'bcos-timeclock',
        };
        const searchId = legacyMap[effectiveId] || effectiveId;

        // 1. First check local master catalog of features
        const catalogFeature = ((siteConfig as any).bcosFeaturesCatalog || []).find(
          (f: any) => f.id.toLowerCase() === effectiveId || f.id.toLowerCase() === searchId
        );

        // 2. Fetch master product doc from Firestore
        let mData: any = null;
        try {
          const docRef = doc(db, 'pos_products', 'bcos-master');
          const docSnap = await getDoc(docRef);
          if (docSnap.exists()) {
            mData = { id: docSnap.id, ...docSnap.data() };
            setMasterData(mData);
          }
        } catch (e) {
          console.warn("Could not fetch pos_products/bcos-master, using local catalog:", e);
        }

        // 3. Find in Firestore or fallback to siteConfig catalog
        if (mData && Array.isArray(mData.modules)) {
          const found = mData.modules.find((m: any) => {
            const mId = (m.id || '').toLowerCase();
            return mId === effectiveId || mId === searchId;
          });
          if (found) {
            setModuleData(found);
            return;
          }
        }

        if (catalogFeature) {
          setModuleData(catalogFeature);
          return;
        }

        setError('Feature module not found in the Business Core OS catalog.');
      } catch (err) {
        console.error(err);
        setError('Failed to load module details.');
      } finally {
        setLoading(false);
      }
    };
    
    fetchModule();
  }, [id]);

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-950 flex justify-center items-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-500"></div>
      </div>
    );
  }

  if (error || !moduleData) {
    return (
      <div className="min-h-screen bg-surface-950 flex flex-col justify-center items-center text-center p-4">
        <h2 className="text-2xl font-bold text-white mb-4">Oops!</h2>
        <p className="text-surface-400 mb-6">{error || 'Something went wrong.'}</p>
        <button 
          onClick={() => navigate('/platform')}
          className="px-6 py-3 bg-surface-800 hover:bg-surface-700 text-white rounded-xl transition-colors"
        >
          Return to Platform
        </button>
      </div>
    );
  }

  const handleInquire = () => {
    openRequestInvoiceModal([moduleData.name]);
  };

  return (
    <div className="min-h-screen bg-surface-950 text-surface-50 pt-20 pb-24">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        
        {/* Navigation */}
        <button 
          onClick={() => navigate('/platform')}
          className="flex items-center gap-2 text-surface-400 hover:text-surface-100 transition-colors mb-8 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          <span className="font-medium">Back to Business Core OS</span>
        </button>

        {/* Header Section */}
        <div className="glass-panel rounded-3xl p-8 md:p-12 mb-8 relative overflow-hidden border border-surface-700">
          <div className="absolute top-0 right-0 w-64 h-64 bg-primary-500/10 blur-3xl rounded-full pointer-events-none"></div>
          
          <div className="relative z-10">
            <span className="inline-block px-4 py-1 rounded-full bg-primary-500/10 text-primary-400 text-sm font-bold uppercase tracking-wider mb-4 border border-primary-500/20">
              {moduleData.category}
            </span>
            <h1 className="text-4xl md:text-5xl font-extrabold mb-4">{moduleData.name}</h1>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-800 text-surface-300 font-mono text-xs uppercase tracking-wider mb-8 border border-surface-700">
              ★ Modular Capability • Invoiced Directly by Provider
            </div>
            
            <div className="prose prose-invert max-w-none prose-lg">
              {moduleData.description ? (
                <div className="space-y-6 text-surface-300 leading-relaxed whitespace-pre-wrap">
                  {moduleData.description}
                </div>
              ) : (
                <p className="text-surface-400 italic">No detailed description available for this module yet.</p>
              )}

              {Array.isArray(moduleData.deliverables) && moduleData.deliverables.length > 0 && (
                <div className="mt-8 pt-8 border-t border-surface-800">
                  <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-primary-400" />
                    Included Deliverables & Setup:
                  </h3>
                  <ul className="grid sm:grid-cols-2 gap-3 list-none p-0 m-0">
                    {moduleData.deliverables.map((item: string, idx: number) => (
                      <li key={idx} className="flex items-start gap-2.5 text-sm text-surface-200 bg-surface-900/60 p-3 rounded-xl border border-surface-800">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Request Invoice Section */}
        <div className="glass-panel rounded-3xl p-8 md:p-10 border-t border-primary-500/30 text-center relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-primary-500/5 to-transparent pointer-events-none"></div>
          
          <div className="relative z-10 max-w-2xl mx-auto">
            <h2 className="text-2xl font-bold mb-3 text-white">Ready to implement this system?</h2>
            <p className="text-surface-300 mb-8 leading-relaxed">
              Every deployment is tailored to your business workflow. Request an official implementation invoice to receive full scope details and direct onboarding.
            </p>
            
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <button
                type="button"
                onClick={handleInquire}
                className="w-full sm:w-auto px-8 py-4 bg-primary-500 hover:bg-primary-400 text-surface-950 rounded-xl font-extrabold text-base transition-all shadow-[0_0_30px_rgba(245,158,11,0.2)] hover:shadow-[0_0_40px_rgba(245,158,11,0.4)] hover:-translate-y-0.5 flex items-center justify-center gap-3 cursor-pointer"
              >
                Request Implementation Invoice
              </button>
              <button
                type="button"
                onClick={() => openBookingModal('Business Core OS Demo', `Interested in a demo of ${moduleData.name}`)}
                className="w-full sm:w-auto px-6 py-4 bg-surface-800 hover:bg-surface-700 text-white rounded-xl font-bold text-base transition-all border border-surface-700 flex items-center justify-center cursor-pointer"
              >
                Book a Demo
              </button>
            </div>
            <p className="text-xs text-surface-400 mt-4 flex items-center justify-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400" /> Invoiced directly by {siteConfig.legalName || siteConfig.name}
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}
