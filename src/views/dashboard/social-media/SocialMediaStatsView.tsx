import React from 'react';
import { Users, TrendingUp, Eye, Heart, Youtube } from 'lucide-react';

interface SocialMediaStatsViewProps {
  socialStats: any;
}

export function SocialMediaStatsView({ socialStats }: SocialMediaStatsViewProps) {
  const totalFollowers = (
    (socialStats?.facebook?.pageLikes || 0) +
    (socialStats?.instagram?.followers || 0) +
    (socialStats?.twitter?.followers || 0) +
    (socialStats?.youtube?.subscribers || 0)
  );

  const totalReach = (
    (socialStats?.facebook?.impressions || 0) +
    (socialStats?.twitter?.impressions || 0) +
    (socialStats?.youtube?.views || 0)
  );

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-5 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/30 flex items-center justify-center text-blue-400">
          <Users className="w-6 h-6" />
        </div>
        <div>
          <p className="text-surface-400 text-xs font-semibold uppercase tracking-wider">Total Followers</p>
          <p className="text-2xl font-bold text-white mt-0.5">
            {totalFollowers.toLocaleString()}
          </p>
          <p className="text-green-400 text-xs mt-0.5 flex items-center gap-1 font-medium">
            <TrendingUp className="w-3 h-3" /> Active Audience
          </p>
        </div>
      </div>

      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-5 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-pink-500/10 border border-pink-500/30 flex items-center justify-center text-pink-400">
          <Eye className="w-6 h-6" />
        </div>
        <div>
          <p className="text-surface-400 text-xs font-semibold uppercase tracking-wider">Total Reach</p>
          <p className="text-2xl font-bold text-white mt-0.5">
            {totalReach.toLocaleString()}
          </p>
          <p className="text-surface-400 text-xs mt-0.5 flex items-center gap-1 font-medium">
            Cross-platform reach
          </p>
        </div>
      </div>

      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-5 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-primary-500/10 border border-primary-500/30 flex items-center justify-center text-primary-400">
          <Heart className="w-6 h-6" />
        </div>
        <div>
          <p className="text-surface-400 text-xs font-semibold uppercase tracking-wider">Engagement Rate</p>
          <p className="text-2xl font-bold text-white mt-0.5">{socialStats?.facebook?.engagement || '0%'}</p>
          <p className="text-surface-400 text-xs mt-0.5 font-medium">Based on primary page</p>
        </div>
      </div>

      <div className="bg-surface-900 border border-surface-800 rounded-2xl p-5 flex items-center gap-4">
        <div className="w-12 h-12 rounded-xl bg-red-500/10 border border-red-500/30 flex items-center justify-center text-red-400">
          <Youtube className="w-6 h-6" />
        </div>
        <div>
          <p className="text-surface-400 text-xs font-semibold uppercase tracking-wider">Video Views</p>
          <p className="text-2xl font-bold text-white mt-0.5">
            {(socialStats?.youtube?.views || 0).toLocaleString()}
          </p>
          <p className="text-surface-400 text-xs mt-0.5 flex items-center gap-1 font-medium">
            {socialStats?.youtube?.watchTime || '0 hrs'} watch time
          </p>
        </div>
      </div>
    </div>
  );
}
