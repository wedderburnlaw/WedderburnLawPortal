import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Sparkles, Palette, Image as ImageIcon, CheckCircle2, ArrowRight,
  UserPlus, Calendar, ArrowLeft, Maximize2, X, Download, ShieldCheck,
  Layers, Sliders, Cpu, Eye, Zap, RefreshCw, Shirt, UserCheck,
  ChevronLeft, ChevronRight, Play, Pause
} from 'lucide-react';
import { siteConfig } from '../siteConfig';
import { openConnectModal } from '../components/ConnectModal';
import { openBookingModal } from '../components/BookingModal';

interface ArtItem {
  id: string;
  title: string;
  type: 'Attire' | 'Headshot';
  category: 'All' | 'Anime & Cosplay' | 'Streetwear & Casual' | 'Formal & Editorial' | 'Headshots & Portraits';
  outfit: string;
  image: string;
  description: string;
  tags: string[];
}

const CHARACTER_GALLERY: ArtItem[] = [
  {
    id: 'char-1',
    title: 'Formal Black-Tie Tuxedo',
    type: 'Attire',
    category: 'Formal & Editorial',
    outfit: 'Classic Black Tuxedo & Satin Bowtie',
    image: '/images/ai-art/71-fold-tuxedo.png',
    description: 'High-end luxury formal evening wear adaptation with peak satin lapels and black bowtie, demonstrating character preservation in formal editorial settings.',
    tags: ['Black Tie', 'Tuxedo', 'Formal Wear', 'Wardrobe Swap']
  },
  {
    id: 'char-2',
    title: 'Akatsuki Cloud Robe Cosplay (Naruto)',
    type: 'Attire',
    category: 'Anime & Cosplay',
    outfit: 'High-Collar Crimson Cloud Mantle',
    image: '/images/ai-art/71-akatsuki-robe.png',
    description: 'Iconic anime cosplay translation featuring the legendary Akatsuki high-collar crimson cloud mantle with dynamic cell shading.',
    tags: ['Akatsuki', 'Naruto', 'Anime Cosplay', 'Cloud Robe']
  },
  {
    id: 'char-3',
    title: 'Super Saiyan Awakened Form (Dragon Ball Z)',
    type: 'Attire',
    category: 'Anime & Cosplay',
    outfit: 'Martial Arts Gi & Golden Aura',
    image: '/images/ai-art/71-super-saiyan.png',
    description: 'Action-packed anime transformation pairing a custom martial arts warrior gi with electric golden aura energy effects.',
    tags: ['Super Saiyan', 'Dragon Ball Z', 'Warrior Gi', 'Energy Aura']
  },
  {
    id: 'char-4',
    title: 'Signature Stance & Casual Urbanwear',
    type: 'Attire',
    category: 'Streetwear & Casual',
    outfit: 'Signature Folded-Arms Pose in Everyday Streetwear',
    image: '/images/ai-art/71-fold-casual.png',
    description: 'The iconic folded-arms posture in modern clean casuals, maintaining posture, build, and brand consistency across diverse wardrobe changes.',
    tags: ['Signature Pose', 'Everyday Casual', 'Streetwear']
  },
  {
    id: 'char-5',
    title: 'Tactical Stealth Monochrome',
    type: 'Attire',
    category: 'Streetwear & Casual',
    outfit: 'All-Black Contemporary Streetwear & Hoodie',
    image: '/images/ai-art/71-streetwear-black.png',
    description: 'Urban fashion aesthetics with sleek tactical monochrome fabrics, tailored hoodie silhouette, and sharp studio contrast.',
    tags: ['Tactical Black', 'Streetwear', 'Monochrome']
  },
  {
    id: 'char-6',
    title: 'Core Character Headshot Anchor',
    type: 'Headshot',
    category: 'Headshots & Portraits',
    outfit: 'Original Facial Likeness & Geometry Reference',
    image: '/images/ai-art/71-original-avatar.png',
    description: 'The foundational facial portrait and geometry baseline used to anchor 71\'s exact likeness across every transformation, outfit, and cosplay style.',
    tags: ['Core Headshot', 'Identity Anchor', 'Facial Geometry']
  },
  {
    id: 'char-7',
    title: '71 with Rinnegan (Naruto)',
    type: 'Headshot',
    category: 'Headshots & Portraits',
    outfit: 'Rinnegan Dōjutsu Eye & Stylized Key-Art',
    image: '/images/ai-art/71-stylized-portrait.png',
    description: 'Stylized facial key-art portrait featuring 71 with the legendary purple ripple Rinnegan eye from Naruto, demonstrating character consistency with iconic anime dōjutsu power enhancements.',
    tags: ['Rinnegan', 'Naruto', 'Dōjutsu Eye', 'Stylized Headshot', 'Key Art']
  },
  {
    id: 'char-8',
    title: 'Saiyan Battle Suit (Dragon Ball Z)',
    type: 'Attire',
    category: 'Anime & Cosplay',
    outfit: 'Classic Saiyan Battle Armor & Chest Plate',
    image: '/images/ai-art/71-attire-variant-23.png',
    description: 'Wearing the classic Saiyan warrior battle armor suit from Dragon Ball Z with sculpted chest plate and shoulder guards while holding exact facial likeness.',
    tags: ['Saiyan Battle Suit', 'Dragon Ball Z', 'Saiyan Armor', 'Anime Cosplay']
  },
  {
    id: 'char-9',
    title: 'Madara Uchiha Battle Armor (Naruto)',
    type: 'Attire',
    category: 'Anime & Cosplay',
    outfit: 'Crimson Plate Samurai Armor (Madara Uchiha)',
    image: '/images/ai-art/71-wardrobe-variant-9.png',
    description: 'Full warrior transformation into Madara Uchiha from Naruto Shippuden, featuring layered crimson battle plate armor and high-collar mantle.',
    tags: ['Madara Uchiha', 'Naruto Shippuden', 'Crimson Armor', 'Anime Cosplay']
  },
  {
    id: 'char-10',
    title: 'Team Rocket Uniform (Pokémon)',
    type: 'Attire',
    category: 'Anime & Cosplay',
    outfit: 'Team Rocket Grunt Uniform (Iconic "R" Insignia)',
    image: '/images/ai-art/71-wardrobe-variant-37.png',
    description: 'Cosplay transformation into Team Rocket from Pokémon, featuring the signature black and red uniform with prominent red "R" emblem.',
    tags: ['Team Rocket', 'Pokemon', 'R Grunt Uniform', 'Anime Cosplay']
  }
];

export function AICreativePage() {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [currentSlideIndex, setCurrentSlideIndex] = useState<number>(0);
  const [isAutoPlaying, setIsAutoPlaying] = useState<boolean>(true);
  const [activeModalItem, setActiveModalItem] = useState<ArtItem | null>(null);

  const categories = ['All', 'Anime & Cosplay', 'Streetwear & Casual', 'Formal & Editorial', 'Headshots & Portraits'];

  const filteredGallery = selectedCategory === 'All' 
    ? CHARACTER_GALLERY 
    : CHARACTER_GALLERY.filter(item => item.category === selectedCategory);

  // Auto-play timer for slideshow
  React.useEffect(() => {
    if (!isAutoPlaying) return;
    const interval = setInterval(() => {
      setCurrentSlideIndex((prev) => (prev + 1) % filteredGallery.length);
    }, 4500);
    return () => clearInterval(interval);
  }, [isAutoPlaying, filteredGallery.length]);

  // Adjust slide index if filter changes
  React.useEffect(() => {
    setCurrentSlideIndex(0);
  }, [selectedCategory]);

  // Keyboard navigation
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') {
        setCurrentSlideIndex((prev) => (prev - 1 + filteredGallery.length) % filteredGallery.length);
      } else if (e.key === 'ArrowRight') {
        setCurrentSlideIndex((prev) => (prev + 1) % filteredGallery.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filteredGallery.length]);

  const currentItem = filteredGallery[currentSlideIndex] || filteredGallery[0];

  const handlePrevSlide = () => {
    setIsAutoPlaying(false);
    setCurrentSlideIndex((prev) => (prev - 1 + filteredGallery.length) % filteredGallery.length);
  };

  const handleNextSlide = () => {
    setIsAutoPlaying(false);
    setCurrentSlideIndex((prev) => (prev + 1) % filteredGallery.length);
  };

  const capabilities = [
    {
      title: "Character Consistency & Unlimited Wardrobes",
      icon: Shirt,
      badge: "Signature Specialty",
      desc: "Our specialized generative pipelines lock in exact facial geometry, expressions, and likeness while seamlessly dressing the character in any attire imaginable—from formal tuxedos to anime cosplay and fantasy armor.",
      deliverables: ["100% consistent facial identity across any outfit", "Cosplay, formalwear, streetwear, or historical uniforms", "Seamless background & lighting adaptation", "Multi-angle pose and gesture consistency"]
    },
    {
      title: "Music Album Covers & Streaming Artwork",
      icon: Sparkles,
      badge: "Music & Entertainment",
      desc: "High-contrast, streaming-optimized album covers and promotional key-art that captivates listeners on Spotify, Apple Music, YouTube Music, and social feeds.",
      deliverables: ["Print-ready 3000x3000px uncompressed master", "Spotify Canvas video/loop variations", "Social media promotional teaser banners", "Custom typography & artist logo integration"]
    },
    {
      title: "Subject Isolation & Resolution Upscaling",
      icon: Maximize2,
      badge: "Restoration & Enhancement",
      desc: "Transform blurry, low-resolution concept sketches or photographs into crisp, ultra-high-definition 4K/8K graphics ready for large-format physical print.",
      deliverables: ["Clean background removal & subject extraction", "AI-driven texture restoration without blur", "4K and 8K print-ready resolution enhancement", "Color grade & contrast calibration"]
    },
    {
      title: "Rapid Multi-Variant Brand Explorations",
      icon: RefreshCw,
      badge: "Fast Iterations",
      desc: "Never get stuck on a single concept. We generate dozens of creative wardrobe and style variations in minutes, allowing you to test aesthetics and select the absolute best direction.",
      deliverables: ["Explore 10+ visual styles in a single day", "Side-by-side color palette comparisons", "A/B testing assets for marketing campaigns", "Complete digital source delivery with full commercial ownership"]
    }
  ];

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100 selection:bg-primary-500/30 selection:text-primary-300">
      {/* Top Breadcrumb Nav */}
      <div className="max-w-6xl mx-auto px-6 pt-8 pb-4">
        <Link 
          to="/services" 
          className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-surface-400 hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Services
        </Link>
      </div>

      {/* Hero Section */}
      <section className="relative overflow-hidden py-12 md:py-20 border-b border-surface-800/80">
        <div className="absolute top-0 right-1/3 w-96 h-96 bg-primary-500/10 rounded-full blur-[130px] pointer-events-none"></div>
        <div className="absolute bottom-0 left-1/3 w-96 h-96 bg-amber-500/10 rounded-full blur-[130px] pointer-events-none"></div>

        <div className="max-w-6xl mx-auto px-6 relative z-10">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-primary-500/15 text-primary-300 border border-primary-500/30 mb-6">
              <Sparkles className="w-3.5 h-3.5 text-primary-400" />
              Generative Art & Visual Design Studio
            </div>
            
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-display font-extrabold text-white tracking-tight leading-[1.1] mb-6">
              Character Consistency & Custom AI Art Services
            </h1>
            
            <p className="text-lg sm:text-xl text-surface-300 font-light leading-relaxed mb-8">
              Put any character, mascot, or yourself in any outfit, theme, or aesthetic imaginable—while preserving 100% facial likeness and personality. Fast turnaround with 100% royalty-free commercial ownership.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => openConnectModal(['AI-Powered Creative Services'], 'Inquiring about AI Image & Character Likeness services')}
                className="px-6 py-3.5 bg-primary-500 hover:bg-primary-400 text-black font-extrabold rounded-xl transition-all shadow-[0_0_25px_rgba(245,158,11,0.25)] flex items-center gap-2 text-sm cursor-pointer border-none"
              >
                <UserPlus className="w-4 h-4" />
                Inquire About This Service
              </button>

              <button
                type="button"
                onClick={() => openBookingModal('AI-Powered Creative Services')}
                className="px-6 py-3.5 bg-surface-900 hover:bg-surface-800 text-surface-100 font-semibold rounded-xl transition-all border border-surface-800 hover:border-surface-700 flex items-center gap-2 text-sm cursor-pointer"
              >
                <Calendar className="w-4 h-4 text-primary-400" />
                Schedule Creative Consultation
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Specialty Spotlight Banner */}
      <section className="py-8 bg-surface-900/60 border-b border-surface-800/80">
        <div className="max-w-6xl mx-auto px-6">
          <div className="bg-gradient-to-r from-amber-500/10 via-primary-500/10 to-transparent border border-primary-500/30 rounded-2xl p-4 sm:p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-primary-500/20 text-primary-300 border border-primary-500/30 flex items-center justify-center shrink-0 mt-0.5">
                <Shirt className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  <span>The Character Transformation Showcase</span>
                  <span className="text-[10px] px-2.5 py-0.5 rounded-full bg-primary-500 text-black font-extrabold uppercase">
                    8 Attires &bull; 2 Stylized Headshots &bull; 1 Character
                  </span>
                </h3>
                <p className="text-xs sm:text-sm text-surface-300 font-light mt-0.5 leading-relaxed">
                  Every artwork features <strong>71</strong>: 8 distinct attires and costumes (from formal black-tie tuxedos and tactical streetwear to iconic anime cosplays like <strong>Madara Uchiha, Saiyan battle armor, Akatsuki, and Team Rocket</strong>) plus 2 stylized headshots including <strong>71 with the Rinnegan from Naruto</strong>—all holding 100% facial likeness.
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openConnectModal(['AI-Powered Creative Services'], 'Inquiring about AI Image & Character Likeness services')}
              className="px-4 py-2 bg-primary-500 hover:bg-primary-400 text-black font-bold rounded-xl text-xs uppercase tracking-wider transition-colors shrink-0 cursor-pointer border-none shadow-md flex items-center gap-1.5"
            >
              <UserPlus className="w-3.5 h-3.5" />
              Inquire About This Service
            </button>
          </div>
        </div>
      </section>

      {/* Interactive Character Slideshow */}
      <section className="py-16 sm:py-24 border-b border-surface-800/80">
        <div className="max-w-6xl mx-auto px-6">
          {/* Section Header with Category Filters */}
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-primary-400 font-bold inline-flex items-center gap-2">
                <Sparkles className="w-3.5 h-3.5" /> Interactive Slideshow Showcase
              </span>
              <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-2">
                Wardrobe &amp; Likeness Transformations
              </h2>
              <p className="text-xs sm:text-sm text-surface-400 font-light mt-1">
                Explore 8 custom attires and 2 stylized headshots. Use arrows, thumbnails, or your keyboard (&larr; / &rarr;) to navigate.
              </p>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer border ${
                    selectedCategory === cat
                      ? 'bg-primary-500 text-black border-primary-400 shadow-sm'
                      : 'bg-surface-900 text-surface-400 border-surface-800 hover:text-white hover:border-surface-700'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Main Slideshow Stage */}
          <div className="bg-surface-900/70 border border-surface-800 rounded-3xl overflow-hidden shadow-2xl relative">
            <div className="grid grid-cols-1 lg:grid-cols-12 min-h-[520px] sm:min-h-[560px]">
              {/* Left / Center: Cinema Stage Frame */}
              <div className="lg:col-span-7 bg-black/80 relative flex items-center justify-center p-4 sm:p-8 overflow-hidden min-h-[420px] lg:min-h-full">
                {/* Background Ambient Glow */}
                <div className="absolute inset-0 bg-radial from-primary-500/10 via-transparent to-black pointer-events-none"></div>

                {/* Animated Slide Image */}
                <AnimatePresence mode="wait">
                  <motion.div
                    key={currentItem.id}
                    initial={{ opacity: 0, scale: 0.96 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 1.02 }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                    className="w-full h-full flex items-center justify-center relative z-10"
                  >
                    <img
                      src={currentItem.image}
                      alt={currentItem.title}
                      className="max-h-[380px] sm:max-h-[460px] max-w-full object-contain filter drop-shadow-[0_15px_30px_rgba(0,0,0,0.9)] cursor-pointer"
                      onClick={() => setActiveModalItem(currentItem)}
                    />
                  </motion.div>
                </AnimatePresence>

                {/* Top Badges Overlay */}
                <div className="absolute top-4 left-4 right-4 flex items-center justify-between z-20 pointer-events-none">
                  <div className="flex items-center gap-2">
                    <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-black/75 backdrop-blur-md text-primary-300 border border-primary-500/30">
                      {String(currentSlideIndex + 1).padStart(2, '0')} / {String(filteredGallery.length).padStart(2, '0')}
                    </span>
                    <span className="px-2.5 py-1 rounded-full text-xs font-mono font-bold bg-surface-900/80 backdrop-blur-md text-surface-200 border border-surface-700 flex items-center gap-1.5">
                      {currentItem.type === 'Attire' ? (
                        <>
                          <Shirt className="w-3 h-3 text-primary-400" />
                          <span>Attire &amp; Cosplay</span>
                        </>
                      ) : (
                        <>
                          <Eye className="w-3 h-3 text-amber-400" />
                          <span>Stylized Headshot</span>
                        </>
                      )}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveModalItem(currentItem)}
                    title="Fullscreen zoom"
                    className="pointer-events-auto w-9 h-9 rounded-xl bg-black/75 hover:bg-black text-white flex items-center justify-center border border-surface-700 transition-colors cursor-pointer shadow-md"
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                </div>

                {/* Left Navigation Arrow */}
                <button
                  type="button"
                  onClick={handlePrevSlide}
                  aria-label="Previous slide"
                  className="absolute left-3 sm:left-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-black/70 hover:bg-primary-500 text-white hover:text-black flex items-center justify-center border border-surface-700 hover:border-primary-400 transition-all cursor-pointer shadow-xl group"
                >
                  <ChevronLeft className="w-6 h-6 group-hover:-translate-x-0.5 transition-transform" />
                </button>

                {/* Right Navigation Arrow */}
                <button
                  type="button"
                  onClick={handleNextSlide}
                  aria-label="Next slide"
                  className="absolute right-3 sm:right-4 top-1/2 -translate-y-1/2 z-20 w-11 h-11 rounded-full bg-black/70 hover:bg-primary-500 text-white hover:text-black flex items-center justify-center border border-surface-700 hover:border-primary-400 transition-all cursor-pointer shadow-xl group"
                >
                  <ChevronRight className="w-6 h-6 group-hover:translate-x-0.5 transition-transform" />
                </button>

                {/* Bottom Autoplay Toggle */}
                <div className="absolute bottom-4 left-4 z-20">
                  <button
                    type="button"
                    onClick={() => setIsAutoPlaying(!isAutoPlaying)}
                    className="px-3 py-1.5 rounded-full text-[11px] font-mono font-medium bg-black/75 hover:bg-black text-surface-300 hover:text-white border border-surface-700 flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    {isAutoPlaying ? <Pause className="w-3 h-3 text-primary-400" /> : <Play className="w-3 h-3 text-primary-400" />}
                    <span>{isAutoPlaying ? 'Autoplay On' : 'Autoplay Paused'}</span>
                  </button>
                </div>
              </div>

              {/* Right: Slide Information Panel */}
              <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between border-t lg:border-t-0 lg:border-l border-surface-800 bg-surface-900/95 relative z-10">
                <div className="space-y-5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-mono font-bold text-primary-400 uppercase tracking-wider px-2.5 py-1 rounded-md bg-primary-500/10 border border-primary-500/20">
                      {currentItem.category}
                    </span>
                    <span className="text-xs font-mono text-surface-400">
                      {currentItem.type}
                    </span>
                  </div>

                  <div>
                    <h3 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight leading-tight">
                      {currentItem.title}
                    </h3>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-surface-950/70 border border-surface-800 space-y-1">
                    <span className="text-[11px] font-mono uppercase text-surface-400 block font-bold flex items-center gap-1.5">
                      {currentItem.type === 'Attire' ? (
                        <>
                          <Shirt className="w-3.5 h-3.5 text-primary-400" /> Attire / Outfit Style
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 text-amber-400" /> Headshot &amp; Facial Feature
                        </>
                      )}
                    </span>
                    <p className="text-xs sm:text-sm font-semibold text-white">
                      {currentItem.outfit}
                    </p>
                  </div>

                  <p className="text-xs sm:text-sm text-surface-300 leading-relaxed font-light">
                    {currentItem.description}
                  </p>

                  <div className="space-y-2 pt-2 border-t border-surface-800/80">
                    <span className="text-[11px] font-mono text-surface-500 uppercase tracking-wider block font-bold">
                      Tags &amp; Aesthetics
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {currentItem.tags.map((t, idx) => (
                        <span key={idx} className="text-[11px] font-mono px-2.5 py-0.5 rounded-md bg-surface-950 border border-surface-800 text-surface-300">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-surface-800/80 mt-6 space-y-3">
                  <button
                    type="button"
                    onClick={() => openConnectModal(['AI-Powered Creative Services'], `Inquiring about style: ${currentItem.title}`)}
                    className="w-full py-3.5 bg-primary-500 hover:bg-primary-400 text-black font-extrabold rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer border-none shadow-[0_0_20px_rgba(245,158,11,0.2)] flex items-center justify-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" />
                    Inquire About This Service
                  </button>
                  <div className="text-[11px] text-surface-400 text-center flex items-center justify-center gap-1.5 font-mono">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    100% Facial Likeness Consistency Guaranteed
                  </div>
                </div>
              </div>
            </div>

            {/* Bottom Thumbnail Strip */}
            <div className="p-4 bg-surface-950/90 border-t border-surface-800">
              <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-thin scrollbar-thumb-surface-700">
                {filteredGallery.map((item, idx) => {
                  const isActive = idx === currentSlideIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setIsAutoPlaying(false);
                        setCurrentSlideIndex(idx);
                      }}
                      className={`group relative rounded-xl overflow-hidden shrink-0 transition-all cursor-pointer border p-1 text-left ${
                        isActive
                          ? 'border-primary-500 ring-2 ring-primary-500/30 bg-surface-900 scale-105'
                          : 'border-surface-800 hover:border-surface-600 bg-surface-950/60 opacity-60 hover:opacity-100'
                      }`}
                      style={{ width: '130px' }}
                    >
                      <div className="w-full h-16 rounded-lg bg-black flex items-center justify-center overflow-hidden mb-1.5 relative">
                        <img
                          src={item.image}
                          alt={item.title}
                          className="max-h-full max-w-full object-contain"
                        />
                        <span className="absolute top-1 right-1 text-[9px] font-mono px-1 rounded bg-black/80 text-white">
                          #{idx + 1}
                        </span>
                      </div>
                      <p className="text-[11px] font-bold text-white truncate group-hover:text-primary-300">
                        {item.title}
                      </p>
                      <span className="text-[9px] font-mono text-surface-400 block truncate">
                        {item.type}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Lightbox / Zoom Modal */}
      <AnimatePresence>
        {activeModalItem && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/90 backdrop-blur-xl"
            onClick={() => setActiveModalItem(null)}
          >
            <div 
              className="relative max-w-4xl w-full bg-surface-950 border border-surface-800 rounded-3xl overflow-hidden shadow-2xl flex flex-col md:flex-row max-h-[90vh]"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setActiveModalItem(null)}
                className="absolute top-4 right-4 z-20 w-10 h-10 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center transition-colors cursor-pointer border-none"
              >
                <X className="w-5 h-5" />
              </button>

              <div className="w-full md:w-3/5 bg-black flex items-center justify-center p-6 overflow-hidden">
                <img
                  src={activeModalItem.image}
                  alt={activeModalItem.title}
                  className="max-h-[70vh] w-auto object-contain rounded-xl shadow-2xl"
                />
              </div>

              <div className="w-full md:w-2/5 p-6 sm:p-8 flex flex-col justify-between overflow-y-auto">
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-primary-400 uppercase tracking-wider px-2.5 py-1 rounded-md bg-primary-500/10 border border-primary-500/20">
                      {activeModalItem.category}
                    </span>
                  </div>

                  <h2 className="text-2xl font-bold text-white tracking-tight">
                    {activeModalItem.title}
                  </h2>

                  <div className="p-3 rounded-xl bg-surface-900 border border-surface-800 space-y-1">
                    <span className="text-[11px] font-mono uppercase text-surface-400 block font-bold flex items-center gap-1.5">
                      {activeModalItem.type === 'Attire' ? (
                        <>
                          <Shirt className="w-3.5 h-3.5 text-primary-400" /> Attire / Outfit Style
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 text-amber-400" /> Headshot &amp; Facial Feature
                        </>
                      )}
                    </span>
                    <p className="text-xs font-semibold text-white">
                      {activeModalItem.outfit}
                    </p>
                  </div>

                  <p className="text-sm text-surface-300 leading-relaxed font-light">
                    {activeModalItem.description}
                  </p>

                  <div className="space-y-2 pt-2 border-t border-surface-800">
                    <span className="text-xs font-mono text-surface-500 uppercase tracking-wider block font-bold">
                      Tags & Aesthetics
                    </span>
                    <div className="flex flex-wrap gap-1.5">
                      {activeModalItem.tags.map((t, idx) => (
                        <span key={idx} className="text-xs font-mono px-2.5 py-1 rounded-lg bg-surface-900 border border-surface-800 text-surface-300">
                          #{t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-6 border-t border-surface-800 mt-6 space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      const itemTitle = activeModalItem.title;
                      setActiveModalItem(null);
                      openConnectModal(['AI-Powered Creative Services'], `Inquiring about style: ${itemTitle}`);
                    }}
                    className="w-full py-3 bg-primary-500 hover:bg-primary-400 text-black font-bold rounded-xl text-xs uppercase tracking-wider transition-all cursor-pointer border-none flex items-center justify-center gap-2"
                  >
                    <UserPlus className="w-4 h-4" />
                    Inquire About This Service
                  </button>
                  <div className="text-[11px] text-surface-500 text-center flex items-center justify-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    100% Commercial Use & Full Ownership
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Core Capabilities */}
      <section className="py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-mono uppercase tracking-widest text-primary-400 font-bold">
              Creative Services
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-2 mb-4">
              What We Create for Creators & Businesses
            </h2>
            <p className="text-sm sm:text-base text-surface-400 font-light leading-relaxed">
              Skip generic stock photos and slow agency turnarounds. We engineer high-impact visual identities customized to your project.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {capabilities.map((cap, idx) => {
              const Icon = cap.icon;
              return (
                <div 
                  key={idx}
                  className="bg-surface-900/60 border border-surface-800 rounded-3xl p-6 sm:p-8 hover:border-surface-700 transition-all shadow-lg flex flex-col justify-between group"
                >
                  <div>
                    <div className="flex items-center justify-between mb-5">
                      <div className="w-12 h-12 rounded-2xl bg-primary-500/10 border border-primary-500/20 text-primary-400 flex items-center justify-center">
                        <Icon className="w-6 h-6" />
                      </div>
                      <span className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full bg-surface-800 text-surface-300 border border-surface-700">
                        {cap.badge}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-white mb-2.5">
                      {cap.title}
                    </h3>
                    <p className="text-xs sm:text-sm text-surface-300 leading-relaxed font-light mb-6">
                      {cap.desc}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-surface-800/80">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-surface-500 block mb-2 font-bold">
                      Key Highlights:
                    </span>
                    <ul className="space-y-1.5">
                      {cap.deliverables.map((d, dIdx) => (
                        <li key={dIdx} className="text-xs text-surface-300 flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary-400 shrink-0" />
                          <span>{d}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Commercial Ownership Guarantee Banner */}
      <section className="py-12 bg-surface-900/40 border-y border-surface-800/60">
        <div className="max-w-6xl mx-auto px-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="p-6 rounded-2xl bg-surface-900 border border-surface-800 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white mb-1">100% Commercial Rights</h4>
                <p className="text-xs text-surface-400 leading-relaxed font-light">
                  Use your commissioned artwork across merchandise, streaming platforms, advertising, and packaging with zero ongoing royalty fees.
                </p>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-surface-900 border border-surface-800 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-primary-500/10 text-primary-400 border border-primary-500/20 flex items-center justify-center shrink-0">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white mb-1">Rapid Turnaround</h4>
                <p className="text-xs text-surface-400 leading-relaxed font-light">
                  Receive initial concept batches within 24 to 48 hours, allowing you to iterate quickly and keep your campaign on schedule.
                </p>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-surface-900 border border-surface-800 flex items-start gap-4">
              <div className="w-10 h-10 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center justify-center shrink-0">
                <Maximize2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-white mb-1">Print-Ready 4K/8K</h4>
                <p className="text-xs text-surface-400 leading-relaxed font-light">
                  All final deliverables include super-resolution upscaled files with clean color correction optimized for physical printing and digital displays.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Card */}
      <section className="py-16 sm:py-24 border-t border-surface-800">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary-500/10 text-primary-400 border border-primary-500/20 flex items-center justify-center mx-auto mb-6 shadow-inner">
            <Palette className="w-8 h-8" />
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-4">
            Have a Character or Concept You Want Built?
          </h2>
          <p className="text-sm sm:text-base text-surface-300 font-light max-w-xl mx-auto mb-8 leading-relaxed">
            Send us your photo, brand mascot, or character vision. We will produce a custom wardrobe transformation package crafted specifically for you.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => openConnectModal(['AI-Powered Creative Services'], 'Inquiring about AI Image & Creative services')}
              className="px-8 py-4 bg-primary-500 hover:bg-primary-400 text-black font-extrabold rounded-xl transition-all shadow-[0_0_30px_rgba(245,158,11,0.25)] flex items-center gap-2 text-sm cursor-pointer border-none"
            >
              <UserPlus className="w-4 h-4" />
              Inquire About This Service
            </button>

            <button
              type="button"
              onClick={() => openBookingModal('AI-Powered Creative Services')}
              className="px-8 py-4 bg-surface-900 hover:bg-surface-800 text-surface-100 font-bold rounded-xl transition-all border border-surface-800 hover:border-surface-700 flex items-center gap-2 text-sm cursor-pointer"
            >
              <Calendar className="w-4 h-4 text-primary-400" />
              Schedule a Call
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
