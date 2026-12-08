import React, { useState, useEffect } from 'react';
import { collection, query, onSnapshot, doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../../utils/firebase';
import { Star, MessageSquare, ExternalLink, Send, CheckCircle2, ThumbsUp, ThumbsDown, Settings, AlertTriangle } from 'lucide-react';
import { useLocationContext } from '../../contexts/LocationContext';
import { validateGoogleReviewUrl } from './SettingsModule';
import { ReviewsMetricsCardsView } from '../../views/dashboard/reviews/ReviewsMetricsCardsView';

export interface FeedbackReview {
  id: string;
  customerName: string;
  customerEmail: string;
  rating: number;
  comments: string;
  redirectedToGoogle: boolean;
  createdAt: any;
}

export function ReviewsModule() {
  const [reviews, setReviews] = useState<FeedbackReview[]>([]);
  const { activeLocationId } = useLocationContext();
  const [googleReviewUrl, setGoogleReviewUrl] = useState('');
  const [isSavingUrl, setIsSavingUrl] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [testPhone, setTestPhone] = useState('');

  useEffect(() => {
    // Fetch Google Review URL settings
    const fetchSettings = async () => {
      try {
        const docId = activeLocationId === 'main_store' ? 'reviews' : `reviews_${activeLocationId}`;
        const snap = await getDoc(doc(db, 'settings', docId));
        if (snap.exists()) {
          setGoogleReviewUrl(snap.data().googleReviewUrl || '');
        } else {
          setGoogleReviewUrl('');
        }
      } catch (err) {
        console.error(err);
      }
    };
    fetchSettings();

    // Fetch Reviews & Feedback Submissions
    const q = query(collection(db, 'reviews'));
    const unsub = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs
        .map(d => ({ id: d.id, ...d.data() } as FeedbackReview))
        .filter(d => ((d as any).locationId || 'main_store') === activeLocationId);
      docs.sort((a, b) => (b.createdAt?.toDate ? b.createdAt.toDate().getTime() : 0) - (a.createdAt?.toDate ? a.createdAt.toDate().getTime() : 0));
      setReviews(docs);
    });

    return () => unsub();
  }, [activeLocationId]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingUrl(true);
    try {
      const validation = validateGoogleReviewUrl(googleReviewUrl);
      let targetUrl = googleReviewUrl.trim();
      if (validation.placeId && !targetUrl.startsWith('http')) {
        targetUrl = `https://search.google.com/local/writereview?placeid=${validation.placeId}`;
      }

      const docId = activeLocationId === 'main_store' ? 'reviews' : `reviews_${activeLocationId}`;
      await setDoc(doc(db, 'settings', docId), {
        googleReviewUrl: targetUrl,
        isValidated: validation.isValid,
        placeId: validation.placeId || null,
        updatedAt: serverTimestamp()
      }, { merge: true });

      setGoogleReviewUrl(targetUrl);
      alert('Google Business Profile Review Link verified and saved!');
    } catch (err: any) {
      alert('Failed to save link: ' + err.message);
    } finally {
      setIsSavingUrl(false);
    }
  };

  const averageRating = reviews.length > 0
    ? (reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length).toFixed(1)
    : '5.0';

  const totalFiveStar = reviews.filter(r => r.rating >= 4).length;

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 pb-28 md:pb-8 custom-scrollbar space-y-8">
      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-900 p-6 rounded-2xl border border-surface-800 shadow-xl">
        <div className="flex items-center gap-3">
          <div className="p-3 bg-yellow-500/10 text-yellow-400 rounded-xl border border-yellow-500/20">
            <Star className="w-8 h-8 fill-yellow-400 text-yellow-400" />
          </div>
          <div>
            <h1 className="text-2xl font-extrabold text-surface-100 tracking-tight">Review & Reputation Management</h1>
            <p className="text-sm text-surface-400">Automate review requests and gate 5-star reviews to your Google Business Profile.</p>
          </div>
        </div>
      </div>

      {/* Google Business Profile Configuration Card */}
      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 space-y-4 shadow-xl">
        <div className="flex items-center gap-2 text-surface-100 font-bold text-lg border-b border-surface-800 pb-3">
          <Settings className="w-5 h-5 text-primary-400" /> Google Business Profile Configuration
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-surface-300 uppercase tracking-wider mb-2">
              Your / Client's Google Review Link URL or Place ID *
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input
                type="text"
                required
                placeholder="https://g.page/r/.../review or https://maps.app.goo.gl/... or Place ID"
                value={googleReviewUrl}
                onChange={e => setGoogleReviewUrl(e.target.value)}
                className="flex-1 bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:outline-none focus:border-yellow-500 font-mono"
              />
              <button
                type="submit"
                disabled={isSavingUrl}
                className="bg-yellow-600 hover:bg-yellow-500 text-white font-bold px-6 py-2.5 rounded-xl transition-colors shrink-0 shadow-lg shadow-yellow-900/30 cursor-pointer"
              >
                {isSavingUrl ? 'Saving...' : 'Save Google Link'}
              </button>
            </div>

            {/* Live Validation Indicator */}
            {(() => {
              const val = validateGoogleReviewUrl(googleReviewUrl);
              if (!googleReviewUrl.trim()) return null;

              return (
                <div className={`mt-3 p-3 rounded-xl border flex items-center justify-between text-xs ${
                  val.isValid
                    ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                    : 'bg-red-500/10 border-red-500/30 text-red-300'
                }`}>
                  <div className="flex items-center gap-2">
                    {val.isValid ? <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" /> : <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />}
                    <span>{val.message}</span>
                  </div>
                  {val.isValid && (
                    <a
                      href={val.directUrl || googleReviewUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-bold underline shrink-0 ml-2"
                    >
                      Test Google Link <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              );
            })()}

            <p className="text-xs text-surface-400 mt-2">
              💡 <strong>Smart 5-Star Gate:</strong> Customers rating 4 or 5 stars are automatically redirected to this Google link. Ratings of 1–3 stars submit feedback privately to your dashboard below.
            </p>
          </div>
        </form>
      </div>

      {/* Reputation Metrics */}
      <ReviewsMetricsCardsView
        averageRating={averageRating}
        totalFiveStar={totalFiveStar}
        totalReviews={reviews.length}
      />

      {/* Customer Feedback Feed */}
      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 space-y-4 shadow-xl">
        <h2 className="text-lg font-bold text-surface-100 flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-yellow-400" /> Customer Feedback & Review Submissions
        </h2>

        {reviews.length === 0 ? (
          <p className="text-sm text-surface-500">No review submissions logged yet.</p>
        ) : (
          <div className="space-y-4">
            {reviews.map(rev => (
              <div key={rev.id} className="bg-surface-950 p-4 rounded-xl border border-surface-800 flex flex-col md:flex-row justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-3">
                    <span className="font-bold text-surface-100">{rev.customerName || 'Anonymous Customer'}</span>
                    <span className="text-xs text-surface-400">{rev.customerEmail}</span>
                    <div className="flex text-yellow-400">
                      {[1, 2, 3, 4, 5].map(star => (
                        <Star key={star} className={`w-3.5 h-3.5 ${star <= rev.rating ? 'fill-yellow-400 text-yellow-400' : 'text-surface-700'}`} />
                      ))}
                    </div>
                  </div>
                  {rev.comments && <p className="text-sm text-surface-300 italic">"{rev.comments}"</p>}
                </div>
                <div className="shrink-0 text-right">
                  {rev.redirectedToGoogle ? (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      <ExternalLink className="w-3 h-3" /> Redirected to Google
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-400 border border-amber-500/20">
                      Private Internal Feedback
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
