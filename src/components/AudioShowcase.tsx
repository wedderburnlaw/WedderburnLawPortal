import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Play, Pause, Volume2, VolumeX, Lock, Unlock, ChevronDown, ChevronUp,
  Music, Disc, Sparkles, Layers, Sliders, X, Radio, CheckCircle2, UserPlus
} from 'lucide-react';

export interface AudioTrack {
  id: string;
  title: string;
  subtitle: string;
  category: 'beat' | 'song';
  audioSrc: string;
  description: string;
  credits: string;
  tags: string[];
  featured?: boolean;
}

const BEATS_TRACKS: AudioTrack[] = [
  {
    id: 'beat-71-base',
    title: '71 Base',
    subtitle: 'Original Reggae Production',
    category: 'beat',
    audioSrc: '/audio/beats/71-base.mp3',
    description: 'Latest reggae beat produced completely from scratch by 71, featuring custom basslines and organic rhythm arrangement.',
    credits: 'Produced & Composed by 71',
    tags: ['From Scratch', 'Reggae', 'Original Bassline'],
    featured: true
  },
  {
    id: 'beat-dream-extended',
    title: 'Dream (Extended)',
    subtitle: 'Reggae-Sampled Hip Hop',
    category: 'beat',
    audioSrc: '/audio/beats/dream-extended.mp3',
    description: 'Atmospheric hip-hop beat built around an authentic Lee "Scratch" Perry reggae sample flip with heavy drums.',
    credits: 'Produced by 71 • Sample: Lee "Scratch" Perry',
    tags: ['Hip-Hop', 'Lee Perry Sample', 'Reggae Roots']
  },
  {
    id: 'beat-legible-reggae',
    title: 'Legible Reggae (Mix 6)',
    subtitle: 'Collab with Mark',
    category: 'beat',
    audioSrc: '/audio/beats/legible-reggae.mp3',
    description: '71 crafted the bassline, engineered the mix, and mastered the record. Additional instrumentation & arrangement by Mark.',
    credits: 'Bassline, Mix & Master: 71 • Arrangement: Mark',
    tags: ['Mixed & Mastered by 71', 'Bassline by 71', 'Collaboration'],
    featured: true
  },
  {
    id: 'beat-neck',
    title: 'Neck (Big Neck Police)',
    subtitle: 'Hip Hop Sample Flip',
    category: 'beat',
    audioSrc: '/audio/beats/neck-big-neck-police.mp3',
    description: 'Hard-hitting boom-bap rhythm created by flipping Lee "Scratch" Perry\'s "Big Neck Police" into a modern hip-hop bounce.',
    credits: 'Produced by 71 • Sample: Lee Perry',
    tags: ['Hip-Hop', 'Sample Flip', 'Boom Bap']
  },
  {
    id: 'beat-peas',
    title: 'Peas Instrumental',
    subtitle: 'Signature Production',
    category: 'beat',
    audioSrc: '/audio/beats/peas-instrumental.mp3',
    description: 'The original instrumental for the Peas project, composed and arranged entirely from scratch by 71.',
    credits: 'Composed & Produced by 71',
    tags: ['Produced by 71', 'From Scratch', 'Signature Beat']
  },
  {
    id: 'beat-setted',
    title: 'Setted',
    subtitle: 'Sugar Minott Sample Flip',
    category: 'beat',
    audioSrc: '/audio/beats/setted-sugar-minott.mp3',
    description: 'Sampling Sugar Minott\'s classic "All Kinda People Dance" and converting it into a head-nodding hip-hop production.',
    credits: 'Produced by 71 • Sample: Sugar Minott',
    tags: ['Hip-Hop', 'Sugar Minott Sample', 'Reggae Flip']
  },
  {
    id: 'beat-so-the-system',
    title: 'So The System (Master)',
    subtitle: 'Ruddy Thomas / Symbol Flip',
    category: 'beat',
    audioSrc: '/audio/beats/so-the-system.wav',
    description: 'Heavyweight hip-hop production sampling Ruddy Thomas / Symbol\'s "A So The System Work", fully mixed and mastered.',
    credits: 'Produced, Mixed & Mastered by 71 • Sample: Ruddy Thomas',
    tags: ['Mastered by 71', 'Ruddy Thomas Sample', 'Heavyweight Drums'],
    featured: true
  }
];

const VAULT_SONGS: AudioTrack[] = [
  {
    id: 'song-aint-legible',
    title: "Ain't Legible (71 Peas)",
    subtitle: 'Official Single',
    category: 'song',
    audioSrc: '/audio/songs/aint-legible.mp3',
    description: 'Single featuring 71 on rap vocals over self-produced track. Mixed in-house (unmastered raw mix).',
    credits: 'Vocals & Mix: 71 • Beat: 71 • Status: Unmastered',
    tags: ['Rap / Vocals', 'Mixed by 71']
  },
  {
    id: 'song-100-million',
    title: '100 Million',
    subtitle: 'Rap Concept',
    category: 'song',
    audioSrc: '/audio/songs/100-million.mp3',
    description: 'Concept track with 71 on vocals. Instrumental produced by Say Lyn, with co-production by 71.',
    credits: 'Vocals: 71 • Beat: Say Lyn • Co-Production',
    tags: ['Rap / Vocals', 'Beat by Say Lyn']
  },
  {
    id: 'song-let-your-flow-grow',
    title: 'Let Your Flow Grow',
    subtitle: 'Produced by 71 feat. Bill',
    category: 'song',
    audioSrc: '/audio/songs/let-your-flow-grow.mp3',
    description: 'Collaborative track produced by 71 featuring artist Bill. Original beat composed by D\'Sway.',
    credits: 'Production: 71 • Featuring: Bill • Beat: D\'Sway',
    tags: ['Produced by 71', 'Feat. Bill', 'Beat by D\'Sway']
  },
  {
    id: 'song-when-i-tell-you',
    title: 'When I Tell You',
    subtitle: 'Reggae Single',
    category: 'song',
    audioSrc: '/audio/songs/when-i-tell-you.mp3',
    description: 'Authentic reggae vocal performance and arrangement written and recorded by 71.',
    credits: 'Vocals & Arrangement: 71 • Style: Reggae',
    tags: ['Reggae', 'Vocals by 71']
  },
  {
    id: 'song-le-mar-freestyle',
    title: 'Le Mar Freestyle',
    subtitle: 'Freestyle Session',
    category: 'song',
    audioSrc: '/audio/songs/le-mar-freestyle.mp3',
    description: 'Raw lyrical freestyle performance by 71 riding a dynamic instrumental crafted by producer Say Lyn.',
    credits: 'Vocals: 71 • Beat: Say Lyn',
    tags: ['Freestyle', 'Beat by Say Lyn']
  },
  {
    id: 'song-x-peas',
    title: 'X Peas',
    subtitle: 'Mix & Master for X',
    category: 'song',
    audioSrc: '/audio/songs/x-peas.mp3',
    description: 'Engineered for friend X using 71\'s original Peas beat. Full vocal tracking, mixing, and mastering by 71.',
    credits: 'Beat: 71 • Mix & Master: 71 • Dedicated to X',
    tags: ['Mixed & Mastered by 71', 'Beat by 71']
  },
  {
    id: 'song-2ny-tonight',
    title: '2NY / Tonight',
    subtitle: 'Reggae feat. Bill',
    category: 'song',
    audioSrc: '/audio/songs/2ny-tonight.mp3',
    description: 'Reggae vocal collaboration between 71 and Bill riding the legendary Jamaican "Tonight" riddim.',
    credits: 'Vocals: 71 & Bill • Classic Tonight Riddim',
    tags: ['Reggae', 'Collab with Bill', 'Tonight Riddim']
  },
  {
    id: 'song-era',
    title: 'Era',
    subtitle: 'Vocal Cut',
    category: 'song',
    audioSrc: '/audio/songs/era.mp3',
    description: 'Vocal session over production by D\'Sway (presented in unmastered studio mix form).',
    credits: 'Vocals: 71 • Beat: D\'Sway • Status: Unmastered',
    tags: ['Vocals: 71', 'Beat by D\'Sway']
  },
  {
    id: 'song-ftl',
    title: 'FTL',
    subtitle: 'Rap Record',
    category: 'song',
    audioSrc: '/audio/songs/ftl.mp3',
    description: 'Lyrical rap written and performed by 71 over a gritty boom-bap beat produced by Dr Love from Queens.',
    credits: 'Vocals: 71 • Beat: Dr Love (Queens)',
    tags: ['Rap / Vocals', 'Beat by Dr Love']
  },
  {
    id: 'song-one-brother-short',
    title: 'One Brother Short (Remaster)',
    subtitle: 'Full Mix & Master Remaster',
    category: 'song',
    audioSrc: '/audio/songs/one-brother-short.mp3',
    description: 'Comprehensive remaster mixed and mastered by 71. Beat created by 71 sampling the legendary Mighty Diamonds.',
    credits: 'Production, Mix & Master: 71 • Sample: Mighty Diamonds',
    tags: ['Mixed & Mastered by 71', 'Beat by 71', 'Mighty Diamonds']
  }
];

function formatTime(seconds: number): string {
  if (isNaN(seconds)) return '0:00';
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? '0' : ''}${secs}`;
}

export function AudioShowcase() {
  const [activeTrack, setActiveTrack] = useState<AudioTrack | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isVaultOpen, setIsVaultOpen] = useState(false);
  const [currentUser, setCurrentUser] = useState<any | null>(null);
  const [connectedClient, setConnectedClient] = useState<{ name?: string; email?: string } | null>(null);
  const [authLoading, setAuthLoading] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Check auth state & potential client storage
  useEffect(() => {
    // 1. Firebase Auth listener
    let unsubAuth: (() => void) | undefined;
    try {
      import('../services/authService').then(({ authService }) => {
        unsubAuth = authService.onAuthStateChange((user) => {
          setCurrentUser(user);
        });
      });
    } catch (e) {
      console.warn('Auth service load error:', e);
    }

    // 2. Local storage for potential client
    try {
      const storedClient = localStorage.getItem('connected_client');
      if (storedClient) {
        setConnectedClient(JSON.parse(storedClient));
      }
    } catch (e) {
      console.warn('Error reading connected_client:', e);
    }

    // 3. Listen to live potential client connect event
    const handlePotentialClient = (e: any) => {
      if (e.detail) {
        setConnectedClient(e.detail);
        setIsVaultOpen(true);
      }
    };
    window.addEventListener('potential-client-connected', handlePotentialClient);

    return () => {
      if (unsubAuth) unsubAuth();
      window.removeEventListener('potential-client-connected', handlePotentialClient);
    };
  }, []);

  const isAuthorized = Boolean(currentUser || connectedClient);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const onTimeUpdate = () => setCurrentTime(audio.currentTime);
    const onLoadedMetadata = () => setDuration(audio.duration || 0);
    const onEnded = () => {
      setIsPlaying(false);
      setCurrentTime(0);
      setActiveTrack(null);
    };

    audio.addEventListener('timeupdate', onTimeUpdate);
    audio.addEventListener('loadedmetadata', onLoadedMetadata);
    audio.addEventListener('ended', onEnded);

    return () => {
      audio.removeEventListener('timeupdate', onTimeUpdate);
      audio.removeEventListener('loadedmetadata', onLoadedMetadata);
      audio.removeEventListener('ended', onEnded);
    };
  }, []);

  const handleTogglePlay = (track: AudioTrack) => {
    // If it's a vault song and user is not authorized, block and prompt
    if (track.category === 'song' && !isAuthorized) {
      import('./ConnectModal').then(({ openConnectModal }) => {
        openConnectModal(['Audio Engineering'], 'Requesting access to the Exclusive Audio Vault');
      });
      return;
    }

    const audio = audioRef.current;
    if (!audio) return;

    if (activeTrack?.id === track.id) {
      if (isPlaying) {
        audio.pause();
        setIsPlaying(false);
      } else {
        audio.play().catch(console.error);
        setIsPlaying(true);
      }
    } else {
      setActiveTrack(track);
      setCurrentTime(0);
      setDuration(0);
      audio.src = track.audioSrc;
      audio.load();
      audio.play().then(() => {
        setIsPlaying(true);
      }).catch(console.error);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    try {
      const { authService } = await import('../services/authService');
      const result = await authService.signInWithGoogle();
      if (result?.user) {
        setCurrentUser(result.user);
        setIsVaultOpen(true);
      }
    } catch (err: any) {
      console.error('Google sign-in error:', err);
    } finally {
      setAuthLoading(false);
    }
  };

  const handleOpenConnect = () => {
    import('./ConnectModal').then(({ openConnectModal }) => {
      openConnectModal(['Audio Engineering'], 'Requesting access to the Exclusive Audio Vault');
    });
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const audio = audioRef.current;
    if (!audio) return;
    const newTime = parseFloat(e.target.value);
    audio.currentTime = newTime;
    setCurrentTime(newTime);
  };

  const handleToggleMute = () => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.muted = !isMuted;
    setIsMuted(!isMuted);
  };

  const handleClosePlayer = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
    }
    setIsPlaying(false);
    setActiveTrack(null);
  };

  const clientDisplayName = currentUser?.displayName || currentUser?.email || connectedClient?.name || connectedClient?.email || 'Valued Client';

  return (
    <div className="space-y-20">
      {/* Hidden global audio element */}
      <audio ref={audioRef} preload="metadata" />

      {/* SECTION 1: Production Beats & Instrumentals (Public Access - Compact Scrollable Console) */}
      <section className="relative">
        <div className="max-w-6xl mx-auto px-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
            <div>
              <span className="text-xs font-mono uppercase tracking-widest text-primary-400 font-bold inline-flex items-center gap-2">
                <Music className="w-3.5 h-3.5" /> Production Catalog
              </span>
              <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight mt-1 mb-1">
                Original Beats &amp; Instrumentals
              </h2>
              <p className="text-xs sm:text-sm text-surface-400 font-light max-w-xl">
                Original scratch productions, reggae riddims, and crate-dug hip hop sample flips (Lee &quot;Scratch&quot; Perry, Sugar Minott, Ruddy Thomas). Scroll below to listen.
              </p>
            </div>
            <div className="text-xs font-mono text-surface-400 bg-surface-900/80 px-3.5 py-2 rounded-xl border border-surface-800 self-start md:self-auto shrink-0 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-primary-400 animate-pulse"></span>
              7 Instrumentals &bull; Scrollable Playlist
            </div>
          </div>

          {/* Compact Scrollable Tracklist Deck */}
          <div className="bg-gradient-to-br from-surface-900/90 to-surface-950 border border-surface-800 rounded-3xl p-3 sm:p-5 shadow-xl">
            <div className="max-h-[360px] overflow-y-auto space-y-2 pr-1.5 scrollbar-thin scrollbar-thumb-surface-700">
              {BEATS_TRACKS.map((track, idx) => {
                const isCurrent = activeTrack?.id === track.id;
                const isCurrentPlaying = isCurrent && isPlaying;

                return (
                  <div
                    key={track.id}
                    className={`flex items-center justify-between gap-3 p-3 sm:p-3.5 rounded-2xl border transition-all ${
                      isCurrent
                        ? 'bg-primary-500/10 border-primary-500/40 shadow-sm'
                        : 'bg-surface-950/60 hover:bg-surface-950/90 border-surface-800/70 hover:border-surface-700'
                    }`}
                  >
                    {/* Left: Play button, track number, title & subtitle */}
                    <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                      <button
                        type="button"
                        onClick={() => handleTogglePlay(track)}
                        aria-label={isCurrentPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                        className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer border-none shrink-0 shadow-md ${
                          isCurrentPlaying
                            ? 'bg-primary-500 text-black shadow-primary-500/30 scale-105'
                            : 'bg-surface-800 hover:bg-primary-500 text-surface-200 hover:text-black'
                        }`}
                      >
                        {isCurrentPlaying ? (
                          <Pause className="w-4 h-4 fill-current" />
                        ) : (
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        )}
                      </button>

                      <span className="text-xs font-mono text-surface-500 shrink-0 hidden sm:inline-block w-6">
                        #{String(idx + 1).padStart(2, '0')}
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <h4 className="text-sm sm:text-base font-bold text-white truncate">
                            {track.title}
                          </h4>
                          {isCurrentPlaying && (
                            <span className="text-[10px] font-mono text-primary-400 font-bold uppercase shrink-0">
                              Playing
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] font-mono text-primary-400/80 truncate">
                          {track.subtitle} &bull; <span className="text-surface-400 font-sans">{track.credits}</span>
                        </p>
                      </div>
                    </div>

                    {/* Middle: Tag Badges (hidden on mobile, visible on desktop) */}
                    <div className="hidden md:flex items-center gap-1.5 shrink-0">
                      {track.tags.slice(0, 2).map((t, tIdx) => (
                        <span
                          key={tIdx}
                          className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface-900 text-surface-400 border border-surface-800"
                        >
                          #{t}
                        </span>
                      ))}
                    </div>

                    {/* Right: Soundwave equalizer animation when playing */}
                    <div className="shrink-0 flex items-center gap-2">
                      {isCurrentPlaying ? (
                        <div className="flex items-center gap-1">
                          <span className="w-1 h-3 bg-primary-400 animate-pulse rounded-full"></span>
                          <span className="w-1 h-5 bg-primary-400 animate-pulse delay-75 rounded-full"></span>
                          <span className="w-1 h-2 bg-primary-400 animate-pulse delay-150 rounded-full"></span>
                          <span className="w-1 h-4 bg-primary-400 animate-pulse delay-100 rounded-full"></span>
                        </div>
                      ) : (
                        <span className="text-[10px] font-mono text-surface-500 uppercase px-2 py-0.5 rounded bg-surface-900 border border-surface-800/80">
                          {track.category}
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 2: Exclusive Vault: Songs & Collaborations (Gated for Members / Potential Clients) */}
      <section className="relative">
        <div className="max-w-6xl mx-auto px-6">
          <div className="bg-gradient-to-br from-surface-900 to-surface-950 border border-surface-800 rounded-3xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-80 h-80 bg-amber-500/5 rounded-full blur-[100px] pointer-events-none"></div>

            {/* AUTHORIZED STATE: When user is signed in OR a registered potential client */}
            {isAuthorized ? (
              <div>
                <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 relative z-10 mb-6">
                  <div className="space-y-1.5 max-w-2xl">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/15 text-emerald-300 border border-emerald-500/30">
                      <Unlock className="w-3.5 h-3.5 text-emerald-400" />
                      VIP Client Access Granted
                    </div>
                    <h2 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                      Exclusive Vault: Songs &amp; Collaborations
                    </h2>
                    <p className="text-xs sm:text-sm text-surface-300 font-light leading-relaxed">
                      Welcome, <strong className="text-primary-300 font-semibold">{clientDisplayName}</strong>! Full access to 71&apos;s private vocal archive and collaborations with Say Lyn, Bill, D&apos;Sway, Mark, and Dr Love.
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsVaultOpen(!isVaultOpen)}
                    className={`px-5 py-2.5 rounded-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer shrink-0 shadow-lg ${
                      isVaultOpen
                        ? 'bg-surface-800 hover:bg-surface-700 text-white border border-surface-700'
                        : 'bg-primary-500 hover:bg-primary-400 text-black shadow-[0_0_20px_rgba(245,158,11,0.25)] border-none'
                    }`}
                  >
                    {isVaultOpen ? (
                      <>
                        <ChevronUp className="w-4 h-4" />
                        Hide Vault Tracklist
                      </>
                    ) : (
                      <>
                        <Unlock className="w-4 h-4" />
                        Open Vault Tracklist (10 Tracks)
                      </>
                    )}
                  </button>
                </div>

                {/* Unlocked Compact Scrollable Tracklist Content */}
                <AnimatePresence>
                  {isVaultOpen && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.35, ease: 'easeInOut' }}
                      className="border-t border-surface-800 pt-5 relative z-10 overflow-hidden"
                    >
                      <div className="max-h-[360px] overflow-y-auto space-y-2 pr-1.5 scrollbar-thin scrollbar-thumb-surface-700">
                        {VAULT_SONGS.map((track, idx) => {
                          const isCurrent = activeTrack?.id === track.id;
                          const isCurrentPlaying = isCurrent && isPlaying;

                          return (
                            <div
                              key={track.id}
                              className={`flex items-center justify-between gap-3 p-3 sm:p-3.5 rounded-2xl border transition-all ${
                                isCurrent
                                  ? 'bg-primary-500/10 border-primary-500/40 shadow-sm'
                                  : 'bg-surface-950/60 hover:bg-surface-950/90 border-surface-800/70 hover:border-surface-700'
                              }`}
                            >
                              {/* Left: Play button, track number, title & subtitle */}
                              <div className="flex items-center gap-3 sm:gap-4 min-w-0 flex-1">
                                <button
                                  type="button"
                                  onClick={() => handleTogglePlay(track)}
                                  aria-label={isCurrentPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                                  className={`w-10 h-10 rounded-xl flex items-center justify-center transition-all cursor-pointer border-none shrink-0 shadow-md ${
                                    isCurrentPlaying
                                      ? 'bg-primary-500 text-black shadow-primary-500/30 scale-105'
                                      : 'bg-surface-800 hover:bg-primary-500 text-surface-200 hover:text-black'
                                  }`}
                                >
                                  {isCurrentPlaying ? (
                                    <Pause className="w-4 h-4 fill-current" />
                                  ) : (
                                    <Play className="w-4 h-4 fill-current ml-0.5" />
                                  )}
                                </button>

                                <span className="text-xs font-mono text-surface-500 shrink-0 hidden sm:inline-block w-6">
                                  #{String(idx + 1).padStart(2, '0')}
                                </span>

                                <div className="min-w-0 flex-1">
                                  <div className="flex items-center gap-2">
                                    <h4 className="text-sm sm:text-base font-bold text-white truncate">
                                      {track.title}
                                    </h4>
                                    {isCurrentPlaying && (
                                      <span className="text-[10px] font-mono text-primary-400 font-bold uppercase shrink-0">
                                        Playing
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] font-mono text-primary-400/80 truncate">
                                    {track.subtitle} &bull; <span className="text-surface-400 font-sans">{track.credits}</span>
                                  </p>
                                </div>
                              </div>

                              {/* Middle: Tag Badges (hidden on mobile, visible on desktop) */}
                              <div className="hidden md:flex items-center gap-1.5 shrink-0">
                                {track.tags.slice(0, 2).map((t, tIdx) => (
                                  <span
                                    key={tIdx}
                                    className="text-[10px] font-mono px-2 py-0.5 rounded-md bg-surface-900 text-surface-400 border border-surface-800"
                                  >
                                    #{t}
                                  </span>
                                ))}
                              </div>

                              {/* Right: Soundwave equalizer animation when playing */}
                              <div className="shrink-0 flex items-center gap-2">
                                {isCurrentPlaying ? (
                                  <div className="flex items-center gap-1">
                                    <span className="w-1 h-3 bg-primary-400 animate-pulse rounded-full"></span>
                                    <span className="w-1 h-5 bg-primary-400 animate-pulse delay-75 rounded-full"></span>
                                    <span className="w-1 h-2 bg-primary-400 animate-pulse delay-150 rounded-full"></span>
                                    <span className="w-1 h-4 bg-primary-400 animate-pulse delay-100 rounded-full"></span>
                                  </div>
                                ) : (
                                  <span className="text-[10px] font-mono text-surface-500 uppercase px-2 py-0.5 rounded bg-surface-900 border border-surface-800/80">
                                    Vault
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            ) : (
              /* LOCKED GATE: Call To Action for Signed-in Users & Potential Clients */
              <div className="relative z-10">
                <div className="text-center max-w-2xl mx-auto mb-10">
                  <div className="w-14 h-14 rounded-2xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center mx-auto mb-4 shadow-inner">
                    <Lock className="w-7 h-7" />
                  </div>
                  <span className="text-xs font-mono uppercase tracking-widest text-amber-400 font-bold inline-block mb-2">
                    VIP Restricted Access • 10 Unreleased & Lyrical Tracks
                  </span>
                  <h2 className="text-2xl sm:text-4xl font-extrabold text-white tracking-tight mb-3">
                    Exclusive Vault: Songs & Collaborations
                  </h2>
                  <p className="text-xs sm:text-sm text-surface-300 font-light leading-relaxed">
                    This archive contains 71&apos;s full vocal discography, raw studio mix passes, and records made with <strong>Say Lyn, Bill, D&apos;Sway, Mark, and Dr Love</strong>. Access is reserved exclusively for registered members and potential studio clients.
                  </p>
                </div>

                {/* Side-by-Side Dual Call to Action Cards */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 max-w-4xl mx-auto">
                  {/* CTA 1: Connect as Potential Client */}
                  <div className="bg-surface-950/70 border border-amber-500/30 hover:border-amber-500/60 rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all shadow-xl group">
                    <div>
                      <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center mb-4">
                        <Sparkles className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-amber-400 font-bold block mb-1">
                        Instant Free Access
                      </span>
                      <h3 className="text-lg sm:text-xl font-bold text-white mb-2">
                        Potential Studio Client
                      </h3>
                      <p className="text-xs sm:text-sm text-surface-400 font-light leading-relaxed mb-6">
                        Planning a recording session, vocal mix, or audio engineering project? Exchange your contact details with 71 to immediately unlock the full 10-track archive.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={handleOpenConnect}
                      className="w-full py-3.5 bg-primary-500 hover:bg-primary-400 text-black font-extrabold rounded-xl transition-all shadow-[0_0_20px_rgba(245,158,11,0.25)] flex items-center justify-center gap-2 text-sm cursor-pointer border-none"
                    >
                      <UserPlus className="w-4 h-4" />
                      <span>Inquire About This Service</span>
                      <ChevronDown className="w-4 h-4 -rotate-90" />
                    </button>
                  </div>

                  {/* CTA 2: Sign In / Member Access */}
                  <div className="bg-surface-950/70 border border-surface-800 hover:border-surface-700 rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all shadow-xl group">
                    <div>
                      <div className="w-10 h-10 rounded-xl bg-surface-800 text-primary-400 flex items-center justify-center mb-4">
                        <Lock className="w-5 h-5" />
                      </div>
                      <span className="text-[10px] font-mono uppercase tracking-wider text-surface-400 font-bold block mb-1">
                        Members & Existing Clients
                      </span>
                      <h3 className="text-lg sm:text-xl font-bold text-white mb-2">
                        Sign In to Your Account
                      </h3>
                      <p className="text-xs sm:text-sm text-surface-400 font-light leading-relaxed mb-6">
                        Already have an account or booked with 71 previously? Sign in with your Google account or log into your client portal for immediate VIP playback.
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      <button
                        type="button"
                        onClick={handleGoogleSignIn}
                        disabled={authLoading}
                        className="w-full py-3 bg-white hover:bg-surface-100 text-slate-900 font-bold rounded-xl transition-all flex items-center justify-center gap-2.5 text-sm cursor-pointer border-none shadow-md disabled:opacity-50"
                      >
                        <svg className="w-4 h-4" viewBox="0 0 24 24">
                          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
                        </svg>
                        <span>{authLoading ? 'Signing in...' : 'Sign in with Google'}</span>
                      </button>

                      <a
                        href="/portal-login?redirect=/audio"
                        className="block w-full py-2.5 text-center text-xs font-mono text-surface-400 hover:text-white transition-colors"
                      >
                        Or log in with Email &amp; Password &rarr;
                      </a>
                    </div>
                  </div>
                </div>

                <div className="text-center mt-6">
                  <span className="text-[11px] font-mono text-surface-500">
                    🔒 Client privacy respected • No spam • Instant unlock upon connection
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Floating Bottom Mini-Player Bar (shown when playing) */}
      <AnimatePresence>
        {activeTrack && isPlaying && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-4 left-4 right-4 max-w-4xl mx-auto z-50"
          >
            <div className="bg-surface-900/95 backdrop-blur-xl border border-primary-500/40 rounded-2xl p-3 sm:p-4 shadow-[0_10px_40px_rgba(0,0,0,0.8)] text-white relative">
              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4">
                {/* Track Info */}
                <div className="flex items-center gap-3 w-full sm:w-auto min-w-0 pr-8 sm:pr-0">
                  <div className="w-10 h-10 rounded-xl bg-primary-500/20 border border-primary-500/30 text-primary-400 flex items-center justify-center shrink-0">
                    <Disc className={`w-5 h-5 ${isPlaying ? 'animate-spin' : ''}`} style={{ animationDuration: '4s' }} />
                  </div>
                  <div className="min-w-0 flex-1 sm:max-w-xs">
                    <h5 className="text-sm font-bold truncate text-white">
                      {activeTrack.title}
                    </h5>
                    <p className="text-[11px] font-mono text-surface-400 truncate">
                      {activeTrack.credits}
                    </p>
                  </div>
                </div>

                {/* Scrubber & Controls */}
                <div className="flex-1 w-full sm:max-w-md flex flex-col items-center gap-1.5">
                  <div className="flex items-center gap-4">
                    <button
                      type="button"
                      onClick={() => handleTogglePlay(activeTrack)}
                      aria-label={isPlaying ? 'Pause' : 'Play'}
                      className="w-9 h-9 rounded-full bg-primary-500 text-black flex items-center justify-center hover:scale-105 transition-all cursor-pointer border-none shadow-md"
                    >
                      {isPlaying ? (
                        <Pause className="w-4 h-4 fill-current" />
                      ) : (
                        <Play className="w-4 h-4 fill-current ml-0.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleMute}
                      aria-label={isMuted ? 'Unmute' : 'Mute'}
                      className="text-surface-400 hover:text-white transition-colors bg-transparent border-none cursor-pointer"
                    >
                      {isMuted ? <VolumeX className="w-4 h-4 text-red-400" /> : <Volume2 className="w-4 h-4" />}
                    </button>
                  </div>

                  <div className="w-full flex items-center gap-2 text-[10px] font-mono text-surface-400">
                    <span className="w-8 text-right">{formatTime(currentTime)}</span>
                    <input
                      type="range"
                      min={0}
                      max={duration || 100}
                      value={currentTime}
                      onChange={handleSeek}
                      className="flex-1 h-1 bg-surface-800 rounded-lg appearance-none cursor-pointer accent-primary-500"
                    />
                    <span className="w-8">{formatTime(duration)}</span>
                  </div>
                </div>

                {/* Close Button (visible on mobile and desktop) */}
                <button
                  type="button"
                  onClick={handleClosePlayer}
                  aria-label="Close audio player"
                  title="Close player"
                  className="absolute top-3 right-3 sm:relative sm:top-auto sm:right-auto flex items-center justify-center w-8 h-8 rounded-lg text-surface-400 hover:text-white hover:bg-surface-800 transition-colors bg-transparent border border-white/5 sm:border-none cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4 sm:w-5 sm:h-5" />
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
