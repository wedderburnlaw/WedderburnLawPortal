import React, { useState, useEffect } from 'react';
import { db, storage } from '../../utils/firebase';
import { collection, query, orderBy, onSnapshot, doc, setDoc, deleteDoc, serverTimestamp, getDocs } from 'firebase/firestore';
import { ref, uploadBytesResumable, getDownloadURL } from 'firebase/storage';
import { 
  Play, Film, Music, Download, BookOpen, Key, Image as ImageIcon,
  Plus, Trash2, Edit, ExternalLink, Eye, EyeOff, Lock, Sparkles, 
  Search, DollarSign, Tv, X, Video, Crown, Globe, Copy, Check,
  Layers, Upload, CheckCircle2, ShieldCheck, Link2, Share2, HelpCircle
} from 'lucide-react';
import { MembershipPlan } from './SubscriptionsModule';
import { D2CHeaderView } from '../../views/dashboard/d2c-content/D2CHeaderView';
import { D2CStatsCardsView } from '../../views/dashboard/d2c-content/D2CStatsCardsView';

export interface D2CItem {
  id: string;
  title: string;
  desc: string;
  type: 'video' | 'audio' | 'course' | 'download' | 'license' | 'art';
  accessTier: 'free' | 'member_only' | 'paywalled' | 'hybrid' | 'lead_capture' | 'rental' | 'pay_what_you_want';
  price?: number;
  rentalDays?: number;
  allowedPlanIds?: string[]; // Hook into SubscriptionsModule membership_plans!
  url: string;
  isVaultProtected?: boolean;
  thumbnail?: string;
  duration?: string;
  status: 'published' | 'draft';
  category?: string;
  licenseKeys?: string[];
  downloadCount?: number;
  playCount?: number;
  createdAt?: any;
  updatedAt?: any;
}

const STARTER_D2C_ITEMS: Omit<D2CItem, 'id'>[] = [
  {
    title: 'Sovereign Cloud & Core OS Architecture Masterclass',
    desc: 'Complete walkthrough of self-hosted enterprise infrastructure, zero-SaaS databases, and real-time client portals.',
    type: 'video',
    accessTier: 'hybrid',
    price: 99,
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    thumbnail: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80',
    duration: '48 mins',
    status: 'published',
    category: 'Architecture',
    playCount: 142
  },
  {
    title: 'Autonomous Enterprise Blueprint & Systems Guide',
    desc: 'Itemized implementation diagrams, database schemas, and direct-to-consumer deployment playbooks in PDF.',
    type: 'download',
    accessTier: 'free',
    url: 'https://www.w3.org/WAI/ER/tests/xhtml/testfiles/resources/pdf/dummy.pdf',
    thumbnail: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80',
    duration: '24 Pages (PDF)',
    status: 'published',
    category: 'Guides',
    downloadCount: 389
  },
  {
    title: 'VIP Audio Engineering & Signal Chain Deep Dive',
    desc: 'High-definition lossless audio lecture explaining hybrid analog-digital mastering and stem delivery.',
    type: 'audio',
    accessTier: 'paywalled',
    price: 49,
    url: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
    thumbnail: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80',
    duration: '32 mins',
    status: 'published',
    category: 'Production',
    playCount: 84
  },
  {
    title: 'Full-Stack Modern Web & POS Deployment Course',
    desc: 'Modular curriculum covering offline barcode scanning, automated dispatch, and Stripe/Square processing.',
    type: 'course',
    accessTier: 'member_only',
    url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
    thumbnail: 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80',
    duration: '6 Modules',
    status: 'published',
    category: 'Full-Stack',
    playCount: 215
  }
];

export function D2CContentModule({ adminRole }: { adminRole?: any }) {
  const [items, setItems] = useState<D2CItem[]>([]);
  const [membershipPlans, setMembershipPlans] = useState<MembershipPlan[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState<D2CItem | null>(null);
  const [previewItem, setPreviewItem] = useState<D2CItem | null>(null);
  const [copiedLink, setCopiedLink] = useState<string | null>(null);

  // Form State
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const [type, setType] = useState<D2CItem['type']>('video');
  const [accessTier, setAccessTier] = useState<D2CItem['accessTier']>('paywalled');
  const [price, setPrice] = useState(49);
  const [rentalDays, setRentalDays] = useState(30);
  const [allowedPlanIds, setAllowedPlanIds] = useState<string[]>([]);
  const [url, setUrl] = useState('');
  const [thumbnail, setThumbnail] = useState('');
  const [duration, setDuration] = useState('');
  const [category, setCategory] = useState('Digital Media');
  const [licenseKeysText, setLicenseKeysText] = useState('');
  const [status, setStatus] = useState<'published' | 'draft'>('published');
  const [saving, setSaving] = useState(false);
  const [isUploadingLocalFile, setIsUploadingLocalFile] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  useEffect(() => {
    // 1. Listen to D2C items
    const qItems = query(collection(db, 'd2c_content'), orderBy('createdAt', 'desc'));
    const unsubItems = onSnapshot(qItems, (snap) => {
      const list: D2CItem[] = snap.docs.map(docSnap => ({
        id: docSnap.id,
        ...docSnap.data()
      } as D2CItem));
      setItems(list);
      setLoading(false);
    }, (err) => {
      console.error("Error reading d2c_content:", err);
      setLoading(false);
    });

    // 2. Listen to Membership Plans to hook subscriptions to D2C items
    const qPlans = query(collection(db, 'membership_plans'));
    const unsubPlans = onSnapshot(qPlans, (snap) => {
      const plans = snap.docs.map(d => ({ id: d.id, ...d.data() } as MembershipPlan));
      setMembershipPlans(plans);
    }, (err) => {
      console.error("Error loading membership plans for D2C hook:", err);
    });

    return () => {
      unsubItems();
      unsubPlans();
    };
  }, []);

  const openCreateModal = () => {
    setEditingItem(null);
    setTitle('');
    setDesc('');
    setType('video');
    setAccessTier('paywalled');
    setPrice(49);
    setRentalDays(30);
    setAllowedPlanIds([]);
    setUrl('');
    setThumbnail('');
    setDuration('');
    setCategory('Digital Media');
    setLicenseKeysText('');
    setStatus('published');
    setUploadProgress(null);
    setUploadError(null);
    setShowModal(true);
  };

  const openEditModal = (item: D2CItem) => {
    setEditingItem(item);
    setTitle(item.title);
    setDesc(item.desc);
    setType(item.type);
    setAccessTier(item.accessTier);
    setPrice(item.price || 0);
    setRentalDays(item.rentalDays || 30);
    setAllowedPlanIds(item.allowedPlanIds || []);
    setUrl(item.url);
    setThumbnail(item.thumbnail || '');
    setDuration(item.duration || '');
    setCategory(item.category || 'Digital Media');
    setLicenseKeysText(item.licenseKeys ? item.licenseKeys.join('\n') : '');
    setStatus(item.status);
    setUploadProgress(null);
    setUploadError(null);
    setShowModal(true);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploadingLocalFile(true);
    setUploadProgress(0);
    setUploadError(null);

    const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const storageRef = ref(storage, `d2c/${Date.now()}_${cleanName}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on(
      'state_changed',
      (snapshot) => {
        const progress = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        setUploadProgress(progress);
      },
      (error) => {
        console.error("Firebase Storage upload error:", error);
        setUploadError(error.message || "Failed to upload file to Firebase Cloud Storage.");
        setIsUploadingLocalFile(false);
        setUploadProgress(null);
      },
      async () => {
        try {
          const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
          setUrl(downloadUrl);
          if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ''));
          if (!duration) setDuration(`${(file.size / (1024 * 1024)).toFixed(1)} MB`);
          setIsUploadingLocalFile(false);
          setUploadProgress(100);
          setTimeout(() => setUploadProgress(null), 3000);
        } catch (err: any) {
          console.error("Failed to get download URL:", err);
          setUploadError("Uploaded but failed to retrieve download URL.");
          setIsUploadingLocalFile(false);
          setUploadProgress(null);
        }
      }
    );
  };

  const handleThumbnailUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const cleanName = file.name.replace(/[^a-zA-Z0-9.-]/g, '_');
    const storageRef = ref(storage, `d2c/thumb_${Date.now()}_${cleanName}`);
    const uploadTask = uploadBytesResumable(storageRef, file);

    uploadTask.on(
      'state_changed',
      null,
      (err) => console.error("Thumb upload error:", err),
      async () => {
        const downloadUrl = await getDownloadURL(uploadTask.snapshot.ref);
        setThumbnail(downloadUrl);
      }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !url.trim()) {
      alert("Title and Media/Asset URL or Upload are required.");
      return;
    }

    setSaving(true);
    try {
      const docId = editingItem ? editingItem.id : `d2c_${Date.now()}`;
      const keys = licenseKeysText.split('\n').map(k => k.trim()).filter(Boolean);

      const payload: any = {
        title: title.trim(),
        desc: desc.trim(),
        type,
        accessTier,
        price: (accessTier === 'paywalled' || accessTier === 'hybrid' || accessTier === 'pay_what_you_want') ? Number(price) || 0 : 0,
        rentalDays: accessTier === 'rental' ? Number(rentalDays) || 30 : null,
        allowedPlanIds: (accessTier === 'member_only' || accessTier === 'hybrid') ? allowedPlanIds : [],
        url: url.trim(),
        thumbnail: thumbnail.trim() || getDefaultThumbnail(type),
        duration: duration.trim(),
        category: category.trim() || 'Digital Media',
        licenseKeys: keys.length > 0 ? keys : null,
        status,
        updatedAt: serverTimestamp()
      };

      if (!editingItem) {
        payload.createdAt = serverTimestamp();
        payload.playCount = 0;
        payload.downloadCount = 0;
      }

      const isProtected = accessTier !== 'free';
      if (isProtected) {
        // Save full protected media URL into secured d2c_vault collection
        await setDoc(doc(db, 'd2c_vault', docId), {
          dropId: docId,
          url: url.trim(),
          title: title.trim(),
          accessTier,
          updatedAt: serverTimestamp()
        }, { merge: true });
        payload.isVaultProtected = true;
      }

      await setDoc(doc(db, 'd2c_content', docId), payload, { merge: true });
      setShowModal(false);
    } catch (err: any) {
      console.error("Error saving D2C item:", err);
      alert("Failed to save content item: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (window.confirm("Permanently delete this content drop?")) {
      try {
        await deleteDoc(doc(db, 'd2c_content', id));
        await deleteDoc(doc(db, 'd2c_vault', id)).catch(() => {});
      } catch (err: any) {
        console.error("Error deleting item:", err);
        alert("Failed to delete: " + err.message);
      }
    }
  };

  const handleToggleStatus = async (item: D2CItem) => {
    const newStatus = item.status === 'published' ? 'draft' : 'published';
    try {
      await setDoc(doc(db, 'd2c_content', item.id), { status: newStatus }, { merge: true });
    } catch (err: any) {
      console.error("Error toggling status:", err);
    }
  };

  const handleCopyLink = (item: D2CItem) => {
    const shareUrl = `${window.location.origin}/media?drop=${item.id}`;
    navigator.clipboard.writeText(shareUrl);
    setCopiedLink(item.id);
    setTimeout(() => setCopiedLink(null), 2500);
  };

  const handleCopyCatalogLink = () => {
    const catUrl = `${window.location.origin}/media`;
    navigator.clipboard.writeText(catUrl);
    setCopiedLink('catalog');
    setTimeout(() => setCopiedLink(null), 2500);
  };

  const handleSeedStarters = async () => {
    if (!window.confirm("Seed 4 starter digital media drops into your D2C library?")) return;
    setSaving(true);
    try {
      for (const starter of STARTER_D2C_ITEMS) {
        const docId = `d2c_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
        await setDoc(doc(db, 'd2c_content', docId), {
          ...starter,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp()
        });
      }
    } catch (err: any) {
      console.error("Failed to seed items:", err);
      alert("Seed failed: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const getDefaultThumbnail = (t: D2CItem['type']) => {
    switch (t) {
      case 'video': return 'https://images.unsplash.com/photo-1536240478700-b869070f9279?auto=format&fit=crop&w=800&q=80';
      case 'audio': return 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=800&q=80';
      case 'course': return 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?auto=format&fit=crop&w=800&q=80';
      case 'download': return 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=800&q=80';
      case 'license': return 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80';
      case 'art': return 'https://images.unsplash.com/photo-1579783900882-c0d3dad7b119?auto=format&fit=crop&w=800&q=80';
      default: return 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80';
    }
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

  const totalPublished = items.filter(i => i.status === 'published').length;
  const lifetimeUnlocksCount = items.filter(i => i.accessTier === 'paywalled' || i.accessTier === 'hybrid').length;
  const membershipHookedCount = items.filter(i => i.accessTier === 'member_only' || i.accessTier === 'hybrid').length;
  const totalStreams = items.reduce((acc, curr) => acc + (curr.playCount || 0) + (curr.downloadCount || 0), 0);

  const getTypeIcon = (t: D2CItem['type']) => {
    switch (t) {
      case 'video': return <Video className="w-4 h-4 text-rose-400" />;
      case 'audio': return <Music className="w-4 h-4 text-violet-400" />;
      case 'course': return <BookOpen className="w-4 h-4 text-amber-400" />;
      case 'download': return <Download className="w-4 h-4 text-cyan-400" />;
      case 'license': return <Key className="w-4 h-4 text-emerald-400" />;
      case 'art': return <ImageIcon className="w-4 h-4 text-pink-400" />;
      default: return <Film className="w-4 h-4 text-surface-400" />;
    }
  };

  const getTierBadge = (item: D2CItem) => {
    switch (item.accessTier) {
      case 'free':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
            <Sparkles className="w-3 h-3" /> Public & Free
          </span>
        );
      case 'member_only':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/20">
            <Crown className="w-3 h-3" /> VIP Member Perk
          </span>
        );
      case 'hybrid':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/20">
            <Crown className="w-3 h-3" /> VIP Free or ${item.price} Lifetime
          </span>
        );
      case 'paywalled':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-500/10 text-rose-400 border border-rose-500/20">
            <DollarSign className="w-3 h-3" /> ${item.price} One-Time Lifetime
          </span>
        );
      case 'rental':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-400 border border-orange-500/20">
            <ShieldCheck className="w-3 h-3" /> ${item.price} ({item.rentalDays || 30}d Rental)
          </span>
        );
      case 'lead_capture':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-sky-500/10 text-sky-400 border border-sky-500/20">
            <CheckCircle2 className="w-3 h-3" /> Free with Account
          </span>
        );
      case 'pay_what_you_want':
        return (
          <span className="inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full bg-teal-500/10 text-teal-400 border border-teal-500/20">
            <DollarSign className="w-3 h-3" /> Pay What You Want (${item.price}+)
          </span>
        );
    }
  };

  return (
    <div className="flex-1 w-full h-full min-h-0 overflow-y-auto overscroll-contain bg-surface-950 p-3.5 sm:p-6 md:p-8 pb-32 md:pb-12 custom-scrollbar">
      <div className="max-w-7xl mx-auto space-y-6 sm:space-y-8">
        
        <D2CHeaderView
          itemCount={items.length}
          itemsEmpty={items.length === 0}
          copiedLink={copiedLink}
          saving={saving}
          onCopyCatalogLink={handleCopyCatalogLink}
          onSeedStarters={handleSeedStarters}
          onAddMediaDrop={openCreateModal}
        />

        <D2CStatsCardsView
          totalPublished={totalPublished}
          lifetimeUnlocksCount={lifetimeUnlocksCount}
          membershipHookedCount={membershipHookedCount}
          totalStreams={totalStreams}
        />

        {/* Filter Tabs & Search */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 sm:gap-4">
          <div className="flex items-center gap-1.5 p-1 bg-surface-900 border border-surface-800 rounded-xl overflow-x-auto no-scrollbar w-full sm:w-auto">
            {[
              { id: 'all', label: 'All Formats' },
              { id: 'video', label: 'Videos' },
              { id: 'audio', label: 'Audio' },
              { id: 'course', label: 'Masterclasses' },
              { id: 'download', label: 'Downloads' },
              { id: 'license', label: 'Keys' },
            ].map(tab => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase tracking-wider transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-rose-500 text-white shadow-md shadow-rose-500/20'
                    : 'text-surface-400 hover:text-surface-100 hover:bg-surface-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 text-surface-500 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search content by title, tags..."
              className="w-full pl-10 pr-4 py-2 bg-surface-900 border border-surface-800 rounded-xl text-xs sm:text-sm text-surface-100 placeholder-surface-500 focus:border-rose-500 outline-none"
            />
          </div>
        </div>

        {/* Content Grid */}
        {loading ? (
          <div className="p-12 text-center text-surface-400">Loading digital content library...</div>
        ) : filteredItems.length === 0 ? (
          <div className="p-12 text-center bg-surface-900/50 border border-surface-800 rounded-3xl space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-rose-500/10 flex items-center justify-center mx-auto text-rose-400 border border-rose-500/20">
              <Tv className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-surface-200">No Content Drops Found</h3>
            <p className="text-surface-400 text-sm max-w-md mx-auto">
              Start publishing paywalled video streams, masterclasses, exclusive podcast audio, software licenses, or downloadable PDF assets.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={openCreateModal}
                className="px-6 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-bold rounded-xl text-sm shadow-lg shadow-rose-500/20 cursor-pointer"
              >
                Create Your First Drop
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredItems.map(item => (
              <div 
                key={item.id}
                className="group bg-surface-900 border border-surface-800 rounded-3xl overflow-hidden hover:border-surface-700 transition-all duration-300 shadow-xl flex flex-col justify-between"
              >
                {/* Media Thumbnail Container */}
                <div className="relative aspect-video w-full bg-surface-950 overflow-hidden">
                  <img 
                    src={item.thumbnail || getDefaultThumbnail(item.type)} 
                    alt={item.title} 
                    className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-surface-950 via-surface-950/20 to-transparent"></div>
                  
                  {/* Top Badges */}
                  <div className="absolute top-3 left-3 flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-full bg-surface-900/80 backdrop-blur-md border border-surface-700/60 text-xs font-semibold text-surface-200 flex items-center gap-1.5">
                      {getTypeIcon(item.type)}
                      <span className="capitalize">{item.type}</span>
                    </span>
                    {item.status === 'draft' && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-bold">
                        DRAFT
                      </span>
                    )}
                  </div>

                  <div className="absolute top-3 right-3">
                    {getTierBadge(item)}
                  </div>

                  {/* Play / Preview Button Overlay */}
                  <button
                    type="button"
                    onClick={() => setPreviewItem(item)}
                    className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-rose-500/90 text-white flex items-center justify-center shadow-2xl transition-all duration-300 scale-90 opacity-90 group-hover:scale-100 group-hover:opacity-100 group-hover:bg-rose-500 cursor-pointer"
                    title="Preview Media"
                  >
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  </button>

                  {/* Duration / Stats */}
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-surface-300 font-mono">
                    <span>{item.duration || 'Full Access'}</span>
                    <span>{item.playCount || item.downloadCount || 0} unlocks</span>
                  </div>
                </div>

                {/* Body Details */}
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-mono uppercase tracking-wider text-rose-400 block">
                        {item.category || 'Digital Media'}
                      </span>
                      {item.allowedPlanIds && item.allowedPlanIds.length > 0 && (
                        <span className="text-[10px] text-amber-400 bg-amber-500/10 border border-amber-500/20 px-2 py-0.5 rounded-full">
                          {item.allowedPlanIds.length} Tiers Allowed
                        </span>
                      )}
                    </div>
                    <h3 className="text-base font-bold text-surface-100 group-hover:text-rose-400 transition-colors line-clamp-2">
                      {item.title}
                    </h3>
                    <p className="text-surface-400 text-xs mt-2 line-clamp-3 leading-relaxed">
                      {item.desc}
                    </p>
                  </div>

                  {/* Card Actions Footer */}
                  <div className="pt-3 border-t border-surface-800/80 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => handleToggleStatus(item)}
                      className={`text-xs px-2.5 py-1.5 rounded-lg border font-medium flex items-center gap-1.5 transition-colors cursor-pointer ${
                        item.status === 'published'
                          ? 'border-emerald-500/30 text-emerald-400 hover:bg-emerald-500/10'
                          : 'border-surface-700 text-surface-400 hover:bg-surface-800'
                      }`}
                      title={item.status === 'published' ? 'Click to unpublish' : 'Click to publish'}
                    >
                      {item.status === 'published' ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                      <span>{item.status === 'published' ? 'Live' : 'Draft'}</span>
                    </button>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopyLink(item)}
                        className="p-2 text-surface-400 hover:text-white hover:bg-surface-800 rounded-lg transition-colors cursor-pointer"
                        title="Copy direct share link"
                      >
                        {copiedLink === item.id ? <Check className="w-4 h-4 text-emerald-400" /> : <Link2 className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        className="p-2 text-surface-400 hover:text-surface-100 hover:bg-surface-800 rounded-lg transition-colors cursor-pointer"
                        title="Edit Item"
                      >
                        <Edit className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        className="p-2 text-surface-500 hover:text-red-400 hover:bg-red-500/10 rounded-lg transition-colors cursor-pointer"
                        title="Delete Item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Media Preview Modal */}
        {previewItem && (
          <div className="fixed inset-0 z-50 bg-surface-950/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
            <div className="bg-surface-900 border border-surface-800 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl animate-fade-in flex flex-col max-h-[95vh] sm:max-h-[90vh] my-auto">
              <div className="p-4 border-b border-surface-800 flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2">
                  {getTypeIcon(previewItem.type)}
                  <span className="font-bold text-surface-100 text-xs sm:text-sm line-clamp-1">{previewItem.title}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPreviewItem(null)}
                  className="p-1.5 text-surface-400 hover:text-surface-100 rounded-lg hover:bg-surface-800 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <div className="p-4 sm:p-6 space-y-4 overflow-y-auto custom-scrollbar">
                {previewItem.type === 'video' && (
                  <div className="aspect-video w-full rounded-2xl bg-black overflow-hidden shadow-inner flex items-center justify-center">
                    {previewItem.url.includes('youtube.com') || previewItem.url.includes('youtu.be') ? (
                      <iframe 
                        className="w-full h-full"
                        src={previewItem.url.replace('watch?v=', 'embed/')} 
                        title={previewItem.title} 
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                        allowFullScreen 
                      />
                    ) : (
                      <video 
                        controls 
                        className="w-full h-full object-contain"
                        src={previewItem.url} 
                      />
                    )}
                  </div>
                )}

                {previewItem.type === 'audio' && (
                  <div className="p-8 bg-surface-950 rounded-2xl border border-surface-800 text-center space-y-4">
                    <Music className="w-12 h-12 text-violet-400 mx-auto" />
                    <audio controls className="w-full" src={previewItem.url} />
                  </div>
                )}

                {(previewItem.type === 'course' || previewItem.type === 'download' || previewItem.type === 'license' || previewItem.type === 'art') && (
                  <div className="p-8 bg-surface-950 rounded-2xl border border-surface-800 text-center space-y-4">
                    <Download className="w-12 h-12 text-cyan-400 mx-auto" />
                    <h4 className="text-base font-bold text-surface-200">{previewItem.title}</h4>
                    <p className="text-xs text-surface-400 max-w-md mx-auto">{previewItem.desc}</p>
                    <a
                      href={previewItem.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-6 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-bold rounded-xl text-sm transition-all shadow-lg shadow-rose-500/20"
                    >
                      <ExternalLink className="w-4 h-4" /> Open / Download Asset
                    </a>
                  </div>
                )}

                <div className="text-xs text-surface-400 flex items-center justify-between border-t border-surface-800 pt-3">
                  <span>Access Model: <strong className="text-surface-200 uppercase">{previewItem.accessTier}</strong></span>
                  <span className="font-mono">{previewItem.duration}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Create / Edit Drop Modal */}
        {showModal && (
          <div className="fixed inset-0 z-50 bg-surface-950/85 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
            <div className="bg-surface-900 border border-surface-800 rounded-3xl w-full max-w-3xl overflow-hidden shadow-2xl animate-fade-in max-h-[96vh] sm:max-h-[92vh] flex flex-col my-auto">
              <div className="p-4 sm:p-5 border-b border-surface-800 flex items-center justify-between shrink-0">
                <h3 className="text-base sm:text-lg font-bold text-surface-100 flex items-center gap-2">
                  <Play className="w-5 h-5 text-rose-400 shrink-0" />
                  <span>{editingItem ? 'Edit Media Drop' : 'Create Media Drop'}</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="p-1.5 text-surface-400 hover:text-surface-100 rounded-lg hover:bg-surface-800 cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-4 sm:p-6 space-y-4 sm:space-y-5 overflow-y-auto flex-1 custom-scrollbar">
                <div>
                  <label className="block text-xs font-mono text-surface-400 mb-1">Content Title *</label>
                  <input
                    type="text"
                    required
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="e.g. Masterclass: Full Stack Cloud Blueprint"
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:border-rose-500 outline-none"
                  />
                </div>

                {/* Format and Model Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-mono text-surface-400 mb-1">Media Format</label>
                    <select
                      value={type}
                      onChange={(e) => setType(e.target.value as any)}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:border-rose-500 outline-none"
                    >
                      <option value="video">🎬 Video Stream / Webinar (MP4, Vimeo, YouTube)</option>
                      <option value="audio">🎵 Audio Track / Podcast / Stems (MP3, WAV)</option>
                      <option value="course">🎓 Interactive Course / Masterclass</option>
                      <option value="download">📦 Digital Download (PDF, ZIP, APK, Presets)</option>
                      <option value="license">🔑 Software License / Digital Key Generator</option>
                      <option value="art">🎨 Digital Art & Photo Bundle</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-surface-400 mb-1">D2C Monetization & Access Model</label>
                    <select
                      value={accessTier}
                      onChange={(e) => setAccessTier(e.target.value as any)}
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:border-rose-500 outline-none"
                    >
                      <option value="paywalled">💰 One-Time Purchase (Unlimited Lifetime Access)</option>
                      <option value="member_only">👑 VIP Membership Exclusive (Free for Members)</option>
                      <option value="hybrid">✨ Hybrid: Free for VIP Members OR Buy Lifetime ($)</option>
                      <option value="rental">⏳ Time-Limited Rental (Expires in X Days)</option>
                      <option value="lead_capture">👤 Free with Account Registration (Lead Capture)</option>
                      <option value="pay_what_you_want">🤝 Pay What You Want (Custom Donation)</option>
                      <option value="free">🌐 100% Free Public Showcase</option>
                    </select>
                  </div>
                </div>

                {/* Conditional Pricing & Model Settings */}
                {(accessTier === 'paywalled' || accessTier === 'hybrid' || accessTier === 'pay_what_you_want' || accessTier === 'rental') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 bg-surface-950/60 rounded-2xl border border-surface-800">
                    <div>
                      <label className="block text-xs font-mono text-surface-400 mb-1">
                        {accessTier === 'pay_what_you_want' ? 'Minimum Price ($ USD)' : 'Price ($ USD)'}
                      </label>
                      <div className="relative">
                        <DollarSign className="w-4 h-4 text-surface-500 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="number"
                          min="1"
                          step="1"
                          required
                          value={price}
                          onChange={(e) => setPrice(Number(e.target.value))}
                          className="w-full pl-9 pr-4 py-2 bg-surface-900 border border-surface-700 rounded-xl text-sm text-surface-100 focus:border-rose-500 outline-none"
                        />
                      </div>
                      <span className="text-[10px] text-surface-500 mt-1 block">
                        {accessTier === 'paywalled' || accessTier === 'hybrid' ? 'Customer pays once for unlimited permanent access.' : 'Customer pays set price for access.'}
                      </span>
                    </div>

                    {accessTier === 'rental' && (
                      <div>
                        <label className="block text-xs font-mono text-surface-400 mb-1">Rental Access Duration (Days)</label>
                        <input
                          type="number"
                          min="1"
                          value={rentalDays}
                          onChange={(e) => setRentalDays(Number(e.target.value))}
                          className="w-full px-4 py-2 bg-surface-900 border border-surface-700 rounded-xl text-sm text-surface-100 focus:border-rose-500 outline-none"
                        />
                        <span className="text-[10px] text-surface-500 mt-1 block">Access expires after this number of days from unlock.</span>
                      </div>
                    )}
                  </div>
                )}

                {/* Hook into SubscriptionsModule Membership Plans */}
                {(accessTier === 'member_only' || accessTier === 'hybrid') && (
                  <div className="p-4 bg-amber-500/5 rounded-2xl border border-amber-500/20 space-y-2">
                    <label className="block text-xs font-bold text-amber-300 flex items-center gap-1.5">
                      <Crown className="w-4 h-4" /> Hooked Subscriptions & Membership Plans
                    </label>
                    <p className="text-xs text-surface-400">
                      Select which membership tiers automatically unlock this media drop for free:
                    </p>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <label className="flex items-center gap-2 p-2 bg-surface-900 rounded-xl border border-surface-800 text-xs text-surface-200 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={allowedPlanIds.length === 0}
                          onChange={() => setAllowedPlanIds([])}
                          className="rounded text-amber-500"
                        />
                        <span className="font-bold text-amber-400">All Active Membership Tiers</span>
                      </label>

                      {membershipPlans.map(plan => {
                        const isChecked = allowedPlanIds.includes(plan.id);
                        return (
                          <label key={plan.id} className="flex items-center gap-2 p-2 bg-surface-900 rounded-xl border border-surface-800 text-xs text-surface-200 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => {
                                if (isChecked) {
                                  setAllowedPlanIds(allowedPlanIds.filter(id => id !== plan.id));
                                } else {
                                  setAllowedPlanIds([...allowedPlanIds, plan.id]);
                                }
                              }}
                              className="rounded text-amber-500"
                            />
                            <span>{plan.name} (${plan.price}/{plan.interval})</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* File Upload / Media URL */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-mono text-surface-400">Media File / Stream / Asset URL *</label>
                    <label className="inline-flex items-center gap-1.5 text-xs text-rose-400 hover:text-rose-300 cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{isUploadingLocalFile ? 'Streaming to Cloud Storage...' : 'Upload File to Firebase Storage'}</span>
                      <input 
                        type="file" 
                        onChange={handleFileUpload} 
                        className="hidden" 
                      />
                    </label>
                  </div>

                  {uploadProgress !== null && (
                    <div className="p-3 bg-surface-950 border border-surface-800 rounded-xl space-y-1.5">
                      <div className="flex items-center justify-between text-xs font-mono">
                        <span className="text-rose-400 font-semibold flex items-center gap-1.5">
                          <Upload className="w-3.5 h-3.5 animate-bounce" />
                          Streaming to Firebase Cloud Storage...
                        </span>
                        <span className="text-surface-300 font-bold">{uploadProgress}%</span>
                      </div>
                      <div className="w-full bg-surface-800 rounded-full h-1.5 overflow-hidden">
                        <div 
                          className="bg-gradient-to-r from-rose-500 to-amber-500 h-full transition-all duration-200 rounded-full"
                          style={{ width: `${uploadProgress}%` }}
                        />
                      </div>
                    </div>
                  )}

                  {uploadError && (
                    <p className="text-xs text-rose-400 font-mono bg-rose-500/10 p-2.5 rounded-lg border border-rose-500/20">{uploadError}</p>
                  )}

                  <input
                    type="text"
                    required
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="https://... (Firebase Storage URL, YouTube, Vimeo, MP4, MP3, S3 link)"
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:border-rose-500 outline-none font-mono text-xs"
                  />
                  <p className="text-[10px] text-surface-500">Upload any video, audio, or PDF directly to your Firebase Cloud Storage bucket, or paste external stream links.</p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="block text-xs font-mono text-surface-400">Cover Thumbnail URL</label>
                      <label className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:text-rose-300 cursor-pointer">
                        <ImageIcon className="w-3 h-3" />
                        <span>Upload Cover</span>
                        <input type="file" accept="image/*" onChange={handleThumbnailUpload} className="hidden" />
                      </label>
                    </div>
                    <input
                      type="url"
                      value={thumbnail}
                      onChange={(e) => setThumbnail(e.target.value)}
                      placeholder="https://images.unsplash.com/..."
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:border-rose-500 outline-none font-mono text-xs"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono text-surface-400 mb-1">Duration / Asset Size</label>
                    <input
                      type="text"
                      value={duration}
                      onChange={(e) => setDuration(e.target.value)}
                      placeholder="e.g. 45 mins, 28 MB, 6 Lessons"
                      className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:border-rose-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-mono text-surface-400 mb-1">Description / Summary</label>
                  <textarea
                    rows={3}
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    placeholder="Provide overview of the video masterclass, stems, or digital downloads included..."
                    className="w-full bg-surface-950 border border-surface-800 rounded-xl px-4 py-2.5 text-sm text-surface-100 focus:border-rose-500 outline-none resize-none"
                  />
                </div>

                <div className="flex items-center justify-between pt-2">
                  <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-surface-300">
                    <input
                      type="checkbox"
                      checked={status === 'published'}
                      onChange={(e) => setStatus(e.target.checked ? 'published' : 'draft')}
                      className="rounded bg-surface-950 border-surface-800 text-rose-500 focus:ring-rose-500"
                    />
                    <span>Immediately publish live to public catalog (/media)</span>
                  </label>
                </div>

                <div className="pt-4 border-t border-surface-800 flex flex-col-reverse sm:flex-row justify-end gap-2.5 sm:gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="w-full sm:w-auto px-4 py-2.5 bg-surface-800 hover:bg-surface-700 text-surface-300 rounded-xl text-xs sm:text-sm font-semibold cursor-pointer text-center"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="w-full sm:w-auto px-6 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-bold rounded-xl text-xs sm:text-sm transition-all shadow-lg shadow-rose-500/20 disabled:opacity-50 cursor-pointer text-center"
                  >
                    {saving ? 'Saving...' : editingItem ? 'Update Content Drop' : 'Publish Content Drop'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
}
