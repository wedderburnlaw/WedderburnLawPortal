import React from 'react';
import { Star, ThumbsUp, MessageSquare } from 'lucide-react';

interface ReviewsMetricsCardsViewProps {
  averageRating: string;
  totalFiveStar: number;
  totalReviews: number;
}

export function ReviewsMetricsCardsView({
  averageRating,
  totalFiveStar,
  totalReviews,
}: ReviewsMetricsCardsViewProps) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Average Rating</p>
          <div className="flex items-center gap-2 mt-1">
            <p className="text-3xl font-black text-yellow-400">{averageRating}</p>
            <div className="flex text-yellow-400">
              {[1, 2, 3, 4, 5].map(i => (
                <Star key={i} className="w-4 h-4 fill-yellow-400" />
              ))}
            </div>
          </div>
        </div>
        <div className="p-3 bg-yellow-500/10 text-yellow-400 rounded-xl">
          <Star className="w-6 h-6 fill-yellow-400" />
        </div>
      </div>

      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">5-Star Google Conversions</p>
          <p className="text-3xl font-black text-emerald-400 mt-1">{totalFiveStar}</p>
        </div>
        <div className="p-3 bg-emerald-500/10 text-emerald-400 rounded-xl">
          <ThumbsUp className="w-6 h-6" />
        </div>
      </div>

      <div className="bg-surface-900 p-6 rounded-2xl border border-surface-800 flex items-center justify-between">
        <div>
          <p className="text-xs uppercase tracking-wider font-bold text-surface-400">Internal Feedback Captured</p>
          <p className="text-3xl font-black text-surface-100 mt-1">{totalReviews}</p>
        </div>
        <div className="p-3 bg-purple-500/10 text-purple-400 rounded-xl">
          <MessageSquare className="w-6 h-6" />
        </div>
      </div>
    </div>
  );
}
