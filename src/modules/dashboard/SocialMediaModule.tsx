import React, { useState, useEffect } from 'react';
import { 
  Share2, Facebook, Instagram, Twitter, Youtube, Send, Calendar, 
  Image as ImageIcon, CheckCircle2, AlertCircle, TrendingUp, Users, 
  Eye, Heart, MessageSquare, Repeat, ShieldCheck, Sparkles, Plus, 
  Trash2, Clock, Filter, ExternalLink, Info
} from 'lucide-react';

import { SocialPost } from '../../types';
import { socialService } from '../../services/socialService';
import { SocialMediaStatsView } from '../../views/dashboard/social-media/SocialMediaStatsView';

export function SocialMediaModule() {
  const [activeTab, setActiveTab] = useState<'composer' | 'facebook' | 'instagram' | 'twitter' | 'youtube'>('composer');
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [serverStatus, setServerStatus] = useState<{
    configured: boolean;
    facebookConnected: boolean;
    instagramConnected: boolean;
    twitterConnected: boolean;
    youtubeConnected: boolean;
  }>({
    configured: false,
    facebookConnected: false,
    instagramConnected: false,
    twitterConnected: false,
    youtubeConnected: false,
  });

  const [socialStats, setSocialStats] = useState<any>({
    facebook: { pageLikes: 0, impressions: 0, engagement: '0%', linkClicks: 0, name: '', picture: '' },
    instagram: { followers: 0, posts: 0, username: '', picture: '' },
    twitter: { followers: 0, impressions: 0, retweets: 0, profileVisits: 0, username: '', picture: '' },
    youtube: { subscribers: 0, views: 0, watchTime: '0 hrs', newSubscribers: 0, name: '', picture: '' }
  });

  // Post Composer Form State
  const [content, setContent] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [selectedPlatforms, setSelectedPlatforms] = useState<('facebook' | 'instagram' | 'twitter' | 'youtube')[]>([
    'facebook', 'instagram', 'twitter', 'youtube'
  ]);
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledTime, setScheduledTime] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [notification, setNotification] = useState<string | null>(null);

  // Load initial demo posts and check server status
  useEffect(() => {
    const unsubscribe = socialService.listenToPosts((fetchedPosts) => {
      setPosts(fetchedPosts);
    });

    // Query backend to check if API keys are configured in environment variables
    fetch('/api/social/stats')
      .then(res => res.json())
      .then(data => {
        if (data.status) {
          setServerStatus(data.status);
        }
        if (data.stats) {
          setSocialStats(data.stats);
        }
      })
      .catch(() => {
        // Fallback to sandbox test mode if offline or backend route initializing
        setServerStatus({
          configured: false,
          facebookConnected: false,
          instagramConnected: false,
          twitterConnected: false,
          youtubeConnected: false
        });
      });

    return () => {
      unsubscribe();
    };
  }, []);

  const togglePlatform = (platform: 'facebook' | 'instagram' | 'twitter' | 'youtube') => {
    if (selectedPlatforms.includes(platform)) {
      if (selectedPlatforms.length > 1) {
        setSelectedPlatforms(selectedPlatforms.filter(p => p !== platform));
      }
    } else {
      setSelectedPlatforms([...selectedPlatforms, platform]);
    }
  };

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim()) return;

    setIsSubmitting(true);
    setNotification(null);

    try {
      const response = await fetch('/api/social/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content,
          mediaUrl,
          platforms: selectedPlatforms,
          isScheduled,
          scheduledTime
        })
      });

      const result = await response.json();

      const newPost = {
        content,
        mediaUrl: mediaUrl || null,
        platforms: selectedPlatforms,
        status: isScheduled ? 'scheduled' : 'published',
        scheduledTime: isScheduled ? scheduledTime : null,
        stats: { likes: 0, comments: 0, shares: 0, views: 0 }
      };

      await socialService.savePost(newPost);

      setContent('');
      setMediaUrl('');
      setIsScheduled(false);
      setScheduledTime('');
      setNotification(result.message || 'Post published successfully across selected channels!');
    } catch (err: any) {
      setNotification('Post processed in Sandbox Test Mode (API keys missing in .env).');
    } finally {
      setIsSubmitting(false);
      setTimeout(() => setNotification(null), 5000);
    }
  };

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-6 md:p-12 pb-28 md:pb-12 custom-scrollbar text-surface-100">
      <div className="max-w-7xl mx-auto space-y-8">
        
        {/* ── Top Header & Server API Status Indicator ── */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-surface-900 p-6 rounded-3xl border border-surface-800 shadow-xl">
          <div>
            <div className="flex items-center gap-3 mb-1">
              <div className="w-10 h-10 rounded-xl bg-primary-500/10 border border-primary-500/30 flex items-center justify-center text-primary-400">
                <Share2 className="w-5 h-5" />
              </div>
              <h1 className="text-2xl font-bold text-white">Social Media Manager</h1>
            </div>
            <p className="text-surface-400 text-sm">
              Publish, schedule, and analyze content across Facebook, Instagram, Twitter (X), and YouTube from one dashboard.
            </p>
          </div>

          {/* Secure Environment Key Badge */}
          <div className="bg-surface-950 px-4 py-2.5 rounded-2xl border border-surface-800 flex items-center gap-3 shrink-0">
            {serverStatus.configured ? (
              <ShieldCheck className="w-5 h-5 text-green-400" />
            ) : (
              <AlertCircle className="w-5 h-5 text-amber-400" />
            )}
            <div>
              <div className="text-xs font-semibold text-surface-200">
                {serverStatus.configured ? 'Live API Keys Active (.env)' : 'API Keys Required'}
              </div>
              <div className="text-[11px] text-surface-400">
                {serverStatus.configured ? 'Connected to live Social APIs' : 'Configure FACEBOOK/TWITTER/YOUTUBE keys in Vercel .env'}
              </div>
            </div>
          </div>
        </div>

        {/* ── Aggregate Channel Metrics ── */}
        <SocialMediaStatsView socialStats={socialStats} />

        {/* ── Sub-Navigation Tabs ── */}
        <div className="flex items-center gap-2 overflow-x-auto custom-scrollbar border-b border-surface-800 pb-3">
          <button
            onClick={() => setActiveTab('composer')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all border ${
              activeTab === 'composer'
                ? 'bg-primary-500 text-surface-950 border-primary-400 shadow-md shadow-primary-500/20'
                : 'bg-surface-900 text-surface-300 border-surface-800 hover:border-surface-700 hover:text-surface-100'
            }`}
          >
            <Sparkles className="w-4 h-4" /> Multi-Channel Publisher
          </button>

          <button
            onClick={() => setActiveTab('facebook')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all border ${
              activeTab === 'facebook'
                ? 'bg-blue-600 text-white border-blue-500 shadow-md'
                : 'bg-surface-900 text-surface-300 border-surface-800 hover:border-surface-700 hover:text-surface-100'
            }`}
          >
            <Facebook className="w-4 h-4 text-blue-400" /> Facebook
          </button>

          <button
            onClick={() => setActiveTab('instagram')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all border ${
              activeTab === 'instagram'
                ? 'bg-pink-600 text-white border-pink-500 shadow-md'
                : 'bg-surface-900 text-surface-300 border-surface-800 hover:border-surface-700 hover:text-surface-100'
            }`}
          >
            <Instagram className="w-4 h-4 text-pink-400" /> Instagram
          </button>

          <button
            onClick={() => setActiveTab('twitter')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all border ${
              activeTab === 'twitter'
                ? 'bg-sky-600 text-white border-sky-500 shadow-md'
                : 'bg-surface-900 text-surface-300 border-surface-800 hover:border-surface-700 hover:text-surface-100'
            }`}
          >
            <Twitter className="w-4 h-4 text-sky-400" /> Twitter (X)
          </button>

          <button
            onClick={() => setActiveTab('youtube')}
            className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition-all border ${
              activeTab === 'youtube'
                ? 'bg-red-600 text-white border-red-500 shadow-md'
                : 'bg-surface-900 text-surface-300 border-surface-800 hover:border-surface-700 hover:text-surface-100'
            }`}
          >
            <Youtube className="w-4 h-4 text-red-400" /> YouTube
          </button>
        </div>

        {/* ── Main Content Views ── */}
        {activeTab === 'composer' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            
            {/* Post Publisher Form (Left 7 Cols) */}
            <div className="lg:col-span-7 bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Send className="w-5 h-5 text-primary-400" /> Compose New Post
                </h2>
                <span className="text-xs text-surface-400">Targeting {selectedPlatforms.length} Channel(s)</span>
              </div>

              {notification && (
                <div className="p-3.5 rounded-2xl bg-primary-500/10 border border-primary-500/30 text-primary-300 text-xs flex items-center gap-2">
                  <Info className="w-4 h-4 text-primary-400 shrink-0" /> {notification}
                </div>
              )}

              <form onSubmit={handlePublish} className="space-y-5">
                {/* Platform Selector Buttons */}
                <div>
                  <label className="block text-xs font-semibold text-surface-300 mb-2">Select Target Social Channels</label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <button
                      type="button"
                      onClick={() => togglePlatform('facebook')}
                      className={`p-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                        selectedPlatforms.includes('facebook')
                          ? 'bg-blue-600/20 border-blue-500 text-blue-300'
                          : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                      }`}
                    >
                      <Facebook className="w-4 h-4 text-blue-400" /> Facebook
                    </button>

                    <button
                      type="button"
                      onClick={() => togglePlatform('instagram')}
                      className={`p-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                        selectedPlatforms.includes('instagram')
                          ? 'bg-pink-600/20 border-pink-500 text-pink-300'
                          : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                      }`}
                    >
                      <Instagram className="w-4 h-4 text-pink-400" /> Instagram
                    </button>

                    <button
                      type="button"
                      onClick={() => togglePlatform('twitter')}
                      className={`p-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                        selectedPlatforms.includes('twitter')
                          ? 'bg-sky-600/20 border-sky-500 text-sky-300'
                          : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                      }`}
                    >
                      <Twitter className="w-4 h-4 text-sky-400" /> Twitter (X)
                    </button>

                    <button
                      type="button"
                      onClick={() => togglePlatform('youtube')}
                      className={`p-3 rounded-2xl border text-xs font-semibold flex items-center justify-center gap-2 transition-all ${
                        selectedPlatforms.includes('youtube')
                          ? 'bg-red-600/20 border-red-500 text-red-300'
                          : 'bg-surface-950 border-surface-800 text-surface-400 hover:border-surface-700'
                      }`}
                    >
                      <Youtube className="w-4 h-4 text-red-400" /> YouTube
                    </button>
                  </div>
                </div>

                {/* Post Content Input */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-surface-300">Post Message / Caption</label>
                    <span className={`text-[11px] font-mono ${content.length > 280 ? 'text-amber-400' : 'text-surface-400'}`}>
                      {content.length} characters {selectedPlatforms.includes('twitter') && content.length > 280 ? '(Twitter max 280)' : ''}
                    </span>
                  </div>
                  <textarea
                    rows={4}
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    placeholder="What would you like to announce to your followers today? #Business #Update"
                    className="w-full bg-surface-950 border border-surface-800 rounded-2xl p-4 text-sm text-surface-100 focus:outline-none focus:border-primary-500 resize-none"
                  ></textarea>
                </div>

                {/* Media Image / Video URL Input */}
                <div>
                  <label className="block text-xs font-semibold text-surface-300 mb-1">Media Image or Video URL (Optional)</label>
                  <div className="relative">
                    <ImageIcon className="w-4 h-4 absolute left-3 top-3.5 text-surface-500" />
                    <input
                      type="url"
                      value={mediaUrl}
                      onChange={(e) => setMediaUrl(e.target.value)}
                      placeholder="https://images.unsplash.com/photo-..."
                      className="w-full bg-surface-950 border border-surface-800 rounded-2xl pl-9 pr-4 py-2.5 text-xs text-surface-100 focus:outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                {/* Schedule Option Toggle */}
                <div className="pt-2 border-t border-surface-800 flex items-center justify-between">
                  <label className="flex items-center gap-2 text-xs text-surface-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isScheduled}
                      onChange={(e) => setIsScheduled(e.target.checked)}
                      className="w-4 h-4 rounded border-surface-700 bg-surface-950 text-primary-500 focus:ring-primary-500"
                    />
                    <Clock className="w-4 h-4 text-primary-400" /> Schedule for later date/time
                  </label>

                  {isScheduled && (
                    <input
                      type="datetime-local"
                      value={scheduledTime}
                      onChange={(e) => setScheduledTime(e.target.value)}
                      className="bg-surface-950 border border-surface-800 rounded-xl px-3 py-1.5 text-xs text-surface-100 focus:outline-none focus:border-primary-500"
                    />
                  )}
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting || !content.trim()}
                  className="w-full bg-gradient-to-r from-primary-500 to-primary-600 hover:from-primary-400 hover:to-primary-500 text-surface-950 font-bold py-3.5 rounded-2xl shadow-xl shadow-primary-500/20 transition-all flex items-center justify-center gap-2 text-sm disabled:opacity-50"
                >
                  <Send className="w-4 h-4" /> {isScheduled ? 'Schedule Across Channels' : 'Publish Immediately'}
                </button>
              </form>
            </div>

            {/* Live Feed & Scheduled Queue (Right 5 Cols) */}
            <div className="lg:col-span-5 space-y-6">
              <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl">
                <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
                  <Clock className="w-5 h-5 text-primary-400" /> Recent & Scheduled Posts
                </h2>

                <div className="space-y-4">
                  {posts.map((post) => (
                    <div key={post.id} className="bg-surface-950 border border-surface-800 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5">
                          {post.platforms.includes('facebook') && <Facebook className="w-3.5 h-3.5 text-blue-400" />}
                          {post.platforms.includes('instagram') && <Instagram className="w-3.5 h-3.5 text-pink-400" />}
                          {post.platforms.includes('twitter') && <Twitter className="w-3.5 h-3.5 text-sky-400" />}
                          {post.platforms.includes('youtube') && <Youtube className="w-3.5 h-3.5 text-red-400" />}
                        </div>
                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          post.status === 'published' ? 'bg-green-500/10 text-green-400 border border-green-500/30' : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                        }`}>
                          {post.status === 'published' ? 'Published' : `Scheduled: ${post.scheduledTime}`}
                        </span>
                      </div>

                      <p className="text-xs text-surface-200 line-clamp-3">{post.content}</p>

                      {post.mediaUrl && (
                        <div className="h-32 rounded-xl overflow-hidden bg-surface-900">
                          <img src={post.mediaUrl} alt="Post media" className="w-full h-full object-cover" />
                        </div>
                      )}

                      <div className="flex items-center justify-between text-[11px] text-surface-400 pt-1 border-t border-surface-900">
                        <span>{post.createdAt ? new Date(post.createdAt).toLocaleDateString() : 'Just now'}</span>
                        {post.stats && (
                          <div className="flex items-center gap-3">
                            <span className="flex items-center gap-1"><Heart className="w-3 h-3 text-pink-400" /> {post.stats.likes}</span>
                            <span className="flex items-center gap-1"><MessageSquare className="w-3 h-3 text-sky-400" /> {post.stats.comments}</span>
                            <span className="flex items-center gap-1"><Eye className="w-3 h-3 text-purple-400" /> {post.stats.views || 0}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── Platform Specific Tabs (Facebook, Instagram, Twitter, YouTube) ── */}
        {activeTab === 'facebook' && (
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-6">
            <div className="flex items-center justify-between border-b border-surface-800 pb-4">
              <div className="flex items-center gap-3">
                {socialStats?.facebook?.picture ? (
                  <img src={socialStats.facebook.picture} alt="FB Page" className="w-10 h-10 rounded-xl object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 flex items-center justify-center">
                    <Facebook className="w-6 h-6" />
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-bold text-white">{socialStats?.facebook?.name || 'Facebook Page Insights'}</h3>
                  <p className="text-xs text-surface-400">Connected Page</p>
                </div>
              </div>
              <span className="text-xs bg-blue-500/10 text-blue-400 border border-blue-500/30 px-3 py-1 rounded-full font-semibold">{socialStats?.facebook?.pageLikes.toLocaleString()} Page Likes</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-surface-950 p-4 rounded-2xl border border-surface-800">
                <div className="text-xs text-surface-400">Page Impressions (30d)</div>
                <div className="text-xl font-bold text-white mt-1">{socialStats?.facebook?.impressions.toLocaleString()}</div>
              </div>
              <div className="bg-surface-950 p-4 rounded-2xl border border-surface-800">
                <div className="text-xs text-surface-400">Post Engagement</div>
                <div className="text-xl font-bold text-white mt-1">{socialStats?.facebook?.engagement}</div>
              </div>
              <div className="bg-surface-950 p-4 rounded-2xl border border-surface-800">
                <div className="text-xs text-surface-400">Link Clicks</div>
                <div className="text-xl font-bold text-white mt-1">{socialStats?.facebook?.linkClicks.toLocaleString()}</div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'instagram' && (
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-6">
            <div className="flex items-center justify-between border-b border-surface-800 pb-4">
              <div className="flex items-center gap-3">
                {socialStats?.instagram?.picture ? (
                  <img src={socialStats.instagram.picture} alt="IG Profile" className="w-10 h-10 rounded-xl object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-pink-600/20 text-pink-400 flex items-center justify-center">
                    <Instagram className="w-6 h-6" />
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-bold text-white">Instagram Business Feed</h3>
                  <p className="text-xs text-surface-400">{socialStats?.instagram?.username ? `@${socialStats.instagram.username}` : 'Account Not Found'}</p>
                </div>
              </div>
              <span className="text-xs bg-pink-500/10 text-pink-400 border border-pink-500/30 px-3 py-1 rounded-full font-semibold">{socialStats?.instagram?.followers.toLocaleString()} Followers</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              {[1, 2, 3, 4].map(idx => (
                <div key={idx} className="aspect-square rounded-2xl overflow-hidden bg-surface-950 border border-surface-800 relative group flex items-center justify-center">
                  <div className="text-surface-600 flex flex-col items-center">
                    <Instagram className="w-8 h-8 opacity-20 mb-2" />
                    <span className="text-xs opacity-40">No Posts Found</span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {activeTab === 'twitter' && (
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-6">
            <div className="flex items-center justify-between border-b border-surface-800 pb-4">
              <div className="flex items-center gap-3">
                {socialStats?.twitter?.picture ? (
                  <img src={socialStats.twitter.picture} alt="Twitter Profile" className="w-10 h-10 rounded-xl object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-sky-600/20 text-sky-400 flex items-center justify-center">
                    <Twitter className="w-6 h-6" />
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-bold text-white">Twitter (X) Profile</h3>
                  <p className="text-xs text-surface-400">{socialStats?.twitter?.username ? `@${socialStats.twitter.username}` : 'Handle Not Provided'}</p>
                </div>
              </div>
              <span className="text-xs bg-sky-500/10 text-sky-400 border border-sky-500/30 px-3 py-1 rounded-full font-semibold">{socialStats?.twitter?.followers.toLocaleString()} Followers</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-surface-950 p-4 rounded-2xl border border-surface-800">
                <div className="text-xs text-surface-400">Tweet Impressions</div>
                <div className="text-xl font-bold text-white mt-1">{socialStats?.twitter?.impressions.toLocaleString()}</div>
              </div>
              <div className="bg-surface-950 p-4 rounded-2xl border border-surface-800">
                <div className="text-xs text-surface-400">Retweets & Quotes</div>
                <div className="text-xl font-bold text-white mt-1">{socialStats?.twitter?.retweets.toLocaleString()}</div>
              </div>
              <div className="bg-surface-950 p-4 rounded-2xl border border-surface-800">
                <div className="text-xs text-surface-400">Profile Visits</div>
                <div className="text-xl font-bold text-white mt-1">{socialStats?.twitter?.profileVisits.toLocaleString()}</div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'youtube' && (
          <div className="bg-surface-900 border border-surface-800 rounded-3xl p-6 shadow-xl space-y-6">
            <div className="flex items-center justify-between border-b border-surface-800 pb-4">
              <div className="flex items-center gap-3">
                {socialStats?.youtube?.picture ? (
                  <img src={socialStats.youtube.picture} alt="YouTube Channel" className="w-10 h-10 rounded-xl object-cover" />
                ) : (
                  <div className="w-10 h-10 rounded-xl bg-red-600/20 text-red-400 flex items-center justify-center">
                    <Youtube className="w-6 h-6" />
                  </div>
                )}
                <div>
                  <h3 className="text-lg font-bold text-white">{socialStats?.youtube?.name || 'YouTube Channel'}</h3>
                  <p className="text-xs text-surface-400">Channel Analytics</p>
                </div>
              </div>
              <span className="text-xs bg-red-500/10 text-red-400 border border-red-500/30 px-3 py-1 rounded-full font-semibold">{socialStats?.youtube?.subscribers.toLocaleString()} Subscribers</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-surface-950 p-4 rounded-2xl border border-surface-800">
                <div className="text-xs text-surface-400">Total Video Views</div>
                <div className="text-xl font-bold text-white mt-1">{socialStats?.youtube?.views.toLocaleString()}</div>
              </div>
              <div className="bg-surface-950 p-4 rounded-2xl border border-surface-800">
                <div className="text-xs text-surface-400">Watch Time (Hours)</div>
                <div className="text-xl font-bold text-white mt-1">{socialStats?.youtube?.watchTime}</div>
              </div>
              <div className="bg-surface-950 p-4 rounded-2xl border border-surface-800">
                <div className="text-xs text-surface-400">New Subscribers (30d)</div>
                <div className="text-xl font-bold text-green-400 mt-1">+{socialStats?.youtube?.newSubscribers.toLocaleString()}</div>
              </div>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
