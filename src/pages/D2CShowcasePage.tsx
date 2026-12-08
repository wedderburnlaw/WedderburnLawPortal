import React, { useState, useEffect } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { collection, query, where, onSnapshot, doc, getDoc, setDoc, serverTimestamp, orderBy } from 'firebase/firestore';
import { onAuthStateChanged } from 'firebase/auth';
import { db, auth } from '../utils/firebase';
import { 
  Play, Video, Music, Download, BookOpen, Key, Image as ImageIcon, 
  Tv, Lock, Sparkles, DollarSign, Search, CheckCircle2, ExternalLink, 
  Shield, Crown, Clock, ArrowRight, X, ArrowLeft, Share2, Check, UserPlus, Loader2
} from 'lucide-react';
import { D2CItem } from '../modules/dashboard/D2CContentModule';

export function D2CShowcasePage() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [items, setItems] = useState<D2CItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [user, setUser] = useState<any>(null);
  const [customerProfile, setCustomerProfile] = useState<any>(null);
  const [selectedDrop, setSelectedDrop] = useState<D2CItem | null>(null);
  const [activeVaultUrl, setActiveVaultUrl] = useState<string | null>(null);
  const [loadingVault, setLoadingVault] = useState(false);
  const [vaultError, setVaultError] = useState<string | null>(null);
  const [purchasingDrop, setPurchasingDrop] = useState<D2CItem | null>(null);
  const [purchasing, setPurchasing] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const handleOpenDrop = async (item: D2CItem) => {
    setSelectedDrop(item);
    setActiveVaultUrl(null);
    setVaultError(null);

    // If item already has a direct public url (e.g. free or legacy non-vault)
    if (item.url && !item.isVaultProtected) {
      setActiveVaultUrl(item.url);
      return;
    }

    // Fetch from protected d2c_vault
    setLoadingVault(true);
    try {
      const vaultSnap = await getDoc(doc(db, 'd2c_vault', item.id));
      if (vaultSnap.exists() && vaultSnap.data().url) {
        setActiveVaultUrl(vaultSnap.data().url);
      } else if (item.url) {
        setActiveVaultUrl(item.url);
      } else {
        setVaultError("Protected media asset could not be retrieved or permission was denied.");
      }
    } catch (err: any) {
      console.error("Vault access error:", err);
      setVaultError(err.message || "Access denied to protected vault drop.");
    } finally {
      setLoadingVault(false);
    }
  };

  useEffect(() => {
    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      if (currentUser?.email) {
        const custRef = doc(db, 'pos_customers', currentUser.email.toLowerCase().trim());
        const snap = await getDoc(custRef);
        if (snap.exists()) {
          setCustomerProfile(snap.data());
        }
      } else {
        setCustomerProfile(null);
      }
    });

    // Query published D2C items
    const q = query(collection(db, 'd2c_content'), where('status', '==', 'published'));
    const unsubItems = onSnapshot(q, (snap) => {
      const list = snap.docs.map(d => ({ id: d.id, ...d.data() } as D2CItem));
      // Sort by creation desc
      list.sort((a, b) => {
        const timeA = a.createdAt?.seconds || 0;
        const timeB = b.createdAt?.seconds || 0;
        return timeB - timeA;
      });
      setItems(list);
      setLoading(false);

      // Deep link support via ?drop=id
      const dropId = searchParams.get('drop');
      if (dropId) {
        const found = list.find(i => i.id === dropId);
        if (found) handleOpenDrop(found);
      }
    }, (err) => {
      console.error("Error reading d2c_content:", err);
      setLoading(false);
    });

    return () => {
      unsubAuth();
      unsubItems();
    };
  }, [searchParams]);

  // Check customer access
  const hasAccess = (item: D2CItem): boolean => {
    if (item.accessTier === 'free') return true;
    if (item.accessTier === 'lead_capture' && user) return true;
    
    // Check membership
    const isMember = customerProfile?.isMember === true;
    const customerPlanId = customerProfile?.membershipPlanId;
    if (isMember) {
      if (item.accessTier === 'member_only' || item.accessTier === 'hybrid') {
        if (!item.allowedPlanIds || item.allowedPlanIds.length === 0) return true;
        if (customerPlanId && item.allowedPlanIds.includes(customerPlanId)) return true;
      }
    }

    // Check one-time lifetime unlocks
    const unlockedList: string[] = customerProfile?.unlockedDrops || [];
    if (unlockedList.includes(item.id)) return true;

    return false;
  };

  const handleOneTimePurchase = async (item: D2CItem) => {
    if (!user) {
      navigate(`/portal/login?redirect=${encodeURIComponent(`/media?drop=${item.id}`)}`);
      return;
    }

    setPurchasing(true);
    try {
      const custEmail = user.email.toLowerCase().trim();

      // If the item is free or $0, unlock immediately
      if (!item.price || item.price <= 0 || item.accessTier === 'free') {
        const custRef = doc(db, 'pos_customers', custEmail);
        const currentUnlocks = customerProfile?.unlockedDrops || [];
        const updatedUnlocks = Array.from(new Set([...currentUnlocks, item.id]));

        await setDoc(custRef, {
          unlockedDrops: updatedUnlocks,
          updatedAt: serverTimestamp()
        }, { merge: true });

        setCustomerProfile((prev: any) => ({ ...(prev || {}), unlockedDrops: updatedUnlocks }));
        setPurchasingDrop(null);
        handleOpenDrop(item);
        return;
      }

      // Paid item: create pending order in pos_orders and route to /pay/:orderId (Stripe checkout)
      const orderRef = doc(collection(db, 'pos_orders'));
      const orderId = orderRef.id;

      await setDoc(orderRef, {
        id: orderId,
        orderId,
        customerEmail: custEmail,
        customerName: user.displayName || customerProfile?.name || 'Customer',
        total: Number(item.price || 0),
        subtotal: Number(item.price || 0),
        tax: 0,
        items: [{
          id: item.id,
          name: item.title,
          price: Number(item.price || 0),
          quantity: 1,
          type: 'd2c_lifetime_drop'
        }],
        status: 'pending',
        type: 'd2c_drop',
        dropId: item.id,
        locationId: 'online_d2c',
        createdAt: serverTimestamp()
      });

      setPurchasingDrop(null);
      navigate(`/pay/${orderId}?returnTo=${encodeURIComponent(`/media?drop=${item.id}`)}`);
    } catch (err: any) {
      console.error("Purchase error:", err);
      alert("Failed to initialize checkout: " + err.message);
    } finally {
      setPurchasing(false);
    }
  };

  const handleShare = (item: D2CItem) => {
    const url = `${window.location.origin}/media?drop=${item.id}`;
    navigator.clipboard.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const filteredItems = items.filter(item => {
    if (activeTab !== 'all' && item.type !== activeTab) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      return (
        item.title?.toLowerCase().includes(q) ||
        item.desc?.toLowerCase().includes(q) ||
        item.category?.toLowerCase().includes(q)
      );
    }
    return true;
  });

  const getFormatIcon = (t: D2CItem['type']) => {
    switch (t) {
      case 'video': return <Video className="w-4 h-4 text-rose-400" />;
      case 'audio': return <Music className="w-4 h-4 text-violet-400" />;
      case 'course': return <BookOpen className="w-4 h-4 text-amber-400" />;
      case 'download': return <Download className="w-4 h-4 text-cyan-400" />;
      case 'license': return <Key className="w-4 h-4 text-emerald-400" />;
      case 'art': return <ImageIcon className="w-4 h-4 text-pink-400" />;
      default: return <Tv className="w-4 h-4 text-surface-400" />;
    }
  };

  const getTierBadge = (item: D2CItem) => {
    switch (item.accessTier) {
      case 'free':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Sparkles className="w-3 h-3" /> 100% Free
          </span>
        );
      case 'member_only':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Crown className="w-3 h-3" /> VIP Member Perk
          </span>
        );
      case 'hybrid':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20">
            <Crown className="w-3 h-3" /> VIP Free or ${item.price}
          </span>
        );
      case 'paywalled':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <DollarSign className="w-3 h-3" /> ${item.price} Lifetime Access
          </span>
        );
      case 'lead_capture':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
            <UserPlus className="w-3 h-3" /> Free with Account
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-1 rounded-full bg-surface-800 text-surface-300">
            Instant Access
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100 flex flex-col">
      {/* Top Navigation Bar */}
      <header className="border-b border-surface-800 bg-surface-900/90 backdrop-blur-md sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-surface-400 hover:text-white transition-colors flex items-center gap-1.5 text-xs font-semibold">
              <ArrowLeft className="w-4 h-4" /> Home
            </Link>
            <div className="w-px h-4 bg-surface-800"></div>
            <h1 className="text-base font-extrabold tracking-tight flex items-center gap-2">
              <span className="bg-gradient-to-r from-rose-400 via-pink-400 to-amber-300 bg-clip-text text-transparent">
                Digital Media & Content Drops
              </span>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
                Direct-to-Consumer
              </span>
            </h1>
          </div>

          <div className="flex items-center gap-3">
            {user ? (
              <Link 
                to="/portal" 
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl bg-surface-800 hover:bg-surface-700 text-xs font-semibold text-surface-200 border border-surface-700 transition-colors"
              >
                <span>My Client Portal</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            ) : (
              <Link 
                to="/portal/login" 
                className="inline-flex items-center gap-2 px-4 py-1.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-surface-950 font-bold text-xs shadow-lg shadow-rose-500/20 transition-all"
              >
                Sign In to Unlock
              </Link>
            )}
          </div>
        </div>
      </header>

      {/* Hero Banner */}
      <div className="relative border-b border-surface-800 bg-gradient-to-b from-surface-900 via-surface-950 to-surface-950 py-12 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto text-center space-y-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" /> Gated Sovereign Distribution
          </div>
          <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
            Exclusive Digital Drops, Video Streams & Masterclasses
          </h2>
          <p className="text-surface-400 text-sm sm:text-base max-w-2xl mx-auto leading-relaxed">
            Direct-to-consumer access to high-definition video masterclasses, VIP audio podcast episodes, software blueprints, and downloadable creative assets. One-time lifetime unlocks or VIP membership perks.
          </p>

          {/* Search & Tabs */}
          <div className="pt-4 flex flex-col sm:flex-row items-center justify-center gap-3 max-w-xl mx-auto">
            <div className="relative w-full">
              <Search className="w-4 h-4 text-surface-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search masterclasses, audio tracks, PDFs..."
                className="w-full pl-10 pr-4 py-2.5 bg-surface-900 border border-surface-800 rounded-xl text-sm text-surface-100 placeholder-surface-500 focus:border-rose-500 outline-none shadow-inner"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="border-b border-surface-800 bg-surface-900/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-4 overflow-x-auto">
          <div className="flex items-center gap-2">
            {[
              { id: 'all', label: 'All Formats' },
              { id: 'video', label: 'Videos & Streams' },
              { id: 'audio', label: 'Audio & Podcasts' },
              { id: 'course', label: 'Masterclasses' },
              { id: 'download', label: 'Asset Downloads' },
              { id: 'license', label: 'Software Keys' },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                    : 'text-surface-400 hover:text-white hover:bg-surface-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <span className="text-xs font-mono text-surface-500 whitespace-nowrap shrink-0">
            {filteredItems.length} drops available
          </span>
        </div>
      </div>

      {/* Catalog Grid */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 py-8 w-full">
        {loading ? (
          <div className="text-center py-20 text-surface-400 animate-pulse">
            Loading digital drops...
          </div>
        ) : filteredItems.length === 0 ? (
          <div className="text-center py-20 bg-surface-900/40 rounded-3xl border border-surface-800 p-8 space-y-3">
            <Tv className="w-12 h-12 text-surface-600 mx-auto" />
            <h3 className="text-lg font-bold text-surface-300">No media drops found</h3>
            <p className="text-xs text-surface-500">Check back soon for new releases, masterclasses, and digital downloads.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map(item => {
              const unlocked = hasAccess(item);

              return (
                <div
                  key={item.id}
                  className="group bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden hover:border-surface-700 transition-all duration-300 shadow-xl flex flex-col justify-between"
                >
                  {/* Thumbnail */}
                  <div className="relative aspect-video w-full bg-surface-950 overflow-hidden">
                    <img 
                      src={item.thumbnail || 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80'} 
                      alt={item.title} 
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-surface-950 via-surface-950/20 to-transparent"></div>

                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="px-2.5 py-1 rounded-full bg-surface-900/80 backdrop-blur-md border border-surface-700/60 text-xs font-semibold text-surface-200 flex items-center gap-1.5">
                        {getFormatIcon(item.type)}
                        <span className="capitalize">{item.type}</span>
                      </span>
                    </div>

                    <div className="absolute top-3 right-3">
                      {getTierBadge(item)}
                    </div>

                    {/* Unlocked overlay or Play */}
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => handleOpenDrop(item)}
                        className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-emerald-500 text-white flex items-center justify-center shadow-2xl transition-all scale-95 group-hover:scale-105 cursor-pointer"
                        title="Stream / Open Unlocked Asset"
                      >
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </button>
                    ) : (
                      <div className="absolute inset-0 flex items-center justify-center bg-surface-950/40 backdrop-blur-[2px]">
                        <div className="w-12 h-12 rounded-full bg-surface-900/90 border border-surface-700 text-surface-300 flex items-center justify-center shadow-xl">
                          <Lock className="w-5 h-5" />
                        </div>
                      </div>
                    )}

                    <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-surface-300 font-mono">
                      <span>{item.duration || 'Full Drop'}</span>
                      {unlocked && (
                        <span className="text-emerald-400 font-bold flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" /> Unlocked
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Body Content */}
                  <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                    <div>
                      <span className="text-[11px] font-mono uppercase tracking-wider text-rose-400 block mb-1">
                        {item.category || 'Digital Media'}
                      </span>
                      <h3 className="text-base font-bold text-surface-100 group-hover:text-rose-400 transition-colors line-clamp-2">
                        {item.title}
                      </h3>
                      <p className="text-surface-400 text-xs mt-2 line-clamp-3 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>

                    {/* Action Footer */}
                    <div className="pt-3 border-t border-surface-800/80 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => handleShare(item)}
                        className="p-2 text-surface-400 hover:text-surface-100 hover:bg-surface-800 rounded-xl transition-colors cursor-pointer"
                        title="Copy direct share link"
                      >
                        <Share2 className="w-4 h-4" />
                      </button>

                      {unlocked ? (
                        <button
                          type="button"
                          onClick={() => handleOpenDrop(item)}
                          className="flex-1 py-2 px-4 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" /> Stream / View Drop
                        </button>
                      ) : item.accessTier === 'member_only' ? (
                        <Link
                          to="/portal"
                          className="flex-1 py-2 px-4 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-400 border border-amber-500/30 text-xs font-bold transition-all flex items-center justify-center gap-1.5 text-center"
                        >
                          <Crown className="w-3.5 h-3.5" /> Join VIP to Access
                        </Link>
                      ) : item.accessTier === 'lead_capture' ? (
                        <Link
                          to="/portal/login"
                          className="flex-1 py-2 px-4 rounded-xl bg-sky-500/10 hover:bg-sky-500/20 text-sky-400 border border-sky-500/30 text-xs font-bold transition-all flex items-center justify-center gap-1.5 text-center"
                        >
                          <UserPlus className="w-3.5 h-3.5" /> Sign In (Free)
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setPurchasingDrop(item)}
                          className="flex-1 py-2 px-4 rounded-xl bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold transition-all shadow-md shadow-rose-500/20 flex items-center justify-center gap-1.5 cursor-pointer"
                        >
                          <DollarSign className="w-3.5 h-3.5" /> Buy Lifetime (${item.price})
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Copy Toast */}
      {copiedLink && (
        <div className="fixed bottom-6 right-6 z-50 bg-emerald-500 text-surface-950 font-bold px-4 py-2.5 rounded-xl shadow-2xl flex items-center gap-2 animate-bounce text-xs">
          <Check className="w-4 h-4" /> Direct Drop Link Copied!
        </div>
      )}

      {/* Media Player / Viewer Modal */}
      {selectedDrop && (
        <div className="fixed inset-0 z-50 bg-surface-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl animate-fade-in flex flex-col max-h-[90vh]">
            <div className="p-4 border-b border-surface-800 flex items-center justify-between">
              <div className="flex items-center gap-2 min-w-0">
                {getFormatIcon(selectedDrop.type)}
                <span className="font-bold text-surface-100 text-sm truncate">{selectedDrop.title}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedDrop(null)}
                className="p-1.5 text-surface-400 hover:text-surface-100 rounded-lg hover:bg-surface-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 overflow-y-auto custom-scrollbar">
              {loadingVault ? (
                <div className="py-20 text-center space-y-3">
                  <div className="w-8 h-8 border-2 border-rose-500/30 border-t-rose-500 rounded-full animate-spin mx-auto" />
                  <p className="text-xs text-surface-400 font-mono">Unlocking secure vault media stream...</p>
                </div>
              ) : vaultError ? (
                <div className="p-5 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs space-y-2">
                  <div className="flex items-center gap-2 font-bold text-rose-400">
                    <Shield className="w-4 h-4" /> Vault Security Restricted
                  </div>
                  <p>{vaultError}</p>
                  <p className="text-[11px] text-surface-400">
                    If this is a paywalled or member-only release, verify your active VIP membership or account lifetime purchase.
                  </p>
                </div>
              ) : (() => {
                const mediaUrl = activeVaultUrl || selectedDrop.url || '';
                if (!mediaUrl) {
                  return (
                    <div className="p-8 text-center bg-surface-950 rounded-2xl border border-surface-800 text-surface-400 text-xs">
                      Media asset stream unavailable.
                    </div>
                  );
                }

                return (
                  <>
                    {/* Video Player */}
                    {selectedDrop.type === 'video' && (
                      <div className="aspect-video w-full rounded-2xl bg-black overflow-hidden shadow-inner flex items-center justify-center">
                        {mediaUrl.includes('youtube.com') || mediaUrl.includes('youtu.be') ? (
                          <iframe 
                            className="w-full h-full"
                            src={mediaUrl.replace('watch?v=', 'embed/')} 
                            title={selectedDrop.title} 
                            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                            allowFullScreen 
                          />
                        ) : (
                          <video 
                            controls 
                            autoPlay
                            className="w-full h-full object-contain"
                            src={mediaUrl} 
                          />
                        )}
                      </div>
                    )}

                    {/* Audio Player */}
                    {selectedDrop.type === 'audio' && (
                      <div className="p-8 bg-surface-950 rounded-2xl border border-surface-800 text-center space-y-4">
                        <Music className="w-12 h-12 text-violet-400 mx-auto" />
                        <h4 className="text-base font-bold text-surface-200">{selectedDrop.title}</h4>
                        <audio controls autoPlay className="w-full" src={mediaUrl} />
                      </div>
                    )}

                    {/* Download / Course / Key */}
                    {(selectedDrop.type === 'download' || selectedDrop.type === 'course' || selectedDrop.type === 'license' || selectedDrop.type === 'art') && (
                      <div className="p-8 bg-surface-950 rounded-2xl border border-surface-800 text-center space-y-4">
                        <Download className="w-12 h-12 text-cyan-400 mx-auto" />
                        <h4 className="text-lg font-bold text-surface-200">{selectedDrop.title}</h4>
                        <p className="text-xs text-surface-400 max-w-md mx-auto">{selectedDrop.desc}</p>
                        <div className="pt-2">
                          <a
                            href={mediaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 px-6 py-3 bg-rose-500 hover:bg-rose-400 text-white font-bold rounded-xl text-sm transition-all shadow-lg shadow-rose-500/20"
                          >
                            <Download className="w-4 h-4" /> Download / Access Asset
                          </a>
                        </div>
                      </div>
                    )}
                  </>
                );
              })()}

              <div className="text-xs text-surface-400 flex items-center justify-between border-t border-surface-800 pt-3">
                <span>Access: <strong className="text-emerald-400">Unlimited Lifetime</strong></span>
                <span className="font-mono">{selectedDrop.duration || 'Full Drop'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* One-Time Purchase Modal */}
      {purchasingDrop && (
        <div className="fixed inset-0 z-50 bg-surface-950/90 backdrop-blur-md flex items-center justify-center p-4">
          <div className="bg-surface-900 border border-surface-800 rounded-3xl w-full max-w-md overflow-hidden shadow-2xl p-6 space-y-5 animate-fade-in">
            <div className="flex items-center justify-between border-b border-surface-800 pb-3">
              <h3 className="text-lg font-bold text-surface-100 flex items-center gap-2">
                <DollarSign className="w-5 h-5 text-rose-400" /> Lifetime One-Time Purchase
              </h3>
              <button onClick={() => setPurchasingDrop(null)} className="text-surface-400 hover:text-white">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="p-4 bg-surface-950 rounded-2xl border border-surface-800">
                <h4 className="font-bold text-surface-100 text-sm">{purchasingDrop.title}</h4>
                <p className="text-xs text-surface-400 mt-1 line-clamp-2">{purchasingDrop.desc}</p>
                <div className="mt-3 flex items-center justify-between pt-2 border-t border-surface-800/80">
                  <span className="text-xs font-mono text-surface-400">Price (One-Time)</span>
                  <span className="text-2xl font-black text-rose-400">${purchasingDrop.price}</span>
                </div>
              </div>

              <div className="space-y-1.5 text-xs text-surface-300">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Unlimited lifetime streaming & downloads</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Available forever inside your customer account portal</span>
                </div>
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>Zero recurring subscription charges</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setPurchasingDrop(null)}
                className="px-4 py-2.5 rounded-xl border border-surface-700 text-surface-300 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={purchasing}
                onClick={() => handleOneTimePurchase(purchasingDrop)}
                className="px-6 py-2.5 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs shadow-lg shadow-rose-500/20 disabled:opacity-50 cursor-pointer flex items-center gap-1.5"
              >
                {purchasing ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Proceeding to Checkout...</span>
                  </>
                ) : (
                  <span>Proceed to Checkout (${purchasingDrop.price})</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
