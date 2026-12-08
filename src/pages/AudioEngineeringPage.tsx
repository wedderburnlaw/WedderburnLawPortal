import React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import { 
  Mic2, Sliders, Volume2, Award, Calendar, CheckCircle2, ArrowRight,
  Headphones, Music, Sparkles, MapPin, ExternalLink, UserPlus, Phone,
  Mail, Disc, Radio, ShieldCheck, ArrowLeft, Play, Layers
} from 'lucide-react';
import { siteConfig } from '../siteConfig';
import { openConnectModal } from '../components/ConnectModal';
import { openBookingModal } from '../components/BookingModal';
import { AudioShowcase } from '../components/AudioShowcase';

export function AudioEngineeringPage() {
  const capabilities = [
    {
      title: "Multi-Track Recording & Vocal Tracking",
      icon: Mic2,
      badge: "In-Studio & Remote",
      desc: "Capture clean, expressive, broadcast-grade vocals and live instruments. Engineered with gain staging precision, dedicated acoustically-treated isolation, and optimal microphone placement.",
      deliverables: ["Pristine 24-bit uncompressed tracking", "Vocal comping & playlist management", "Zero-latency monitoring setup", "Headphone mix tailored to the artist"]
    },
    {
      title: "Pro Tools 101 Certified Mixing",
      icon: Sliders,
      badge: "Certified Engineering",
      desc: "Transform raw multitrack sessions into polished, dynamic, three-dimensional records. Balancing punch, clarity, spatial depth, and vocal clarity that sits perfectly in the pocket.",
      deliverables: ["Precision multi-bus subtractive & additive EQ", "Analog compression & dynamic automation", "Natural vocal tuning & time alignment", "Stereo imaging, depth & spatial reverberation"]
    },
    {
      title: "Commercial Precision Mastering",
      icon: Volume2,
      badge: "Streaming Standard",
      desc: "Finalize your track to translate flawlessly across every playback system—from high-end club sound systems and car stereos to AirPods and mobile speakers.",
      deliverables: ["Targeted streaming loudness (-14 to -9 LUFS)", "True peak limiter control (inter-sample clipping prevention)", "Low-end translation & phase coherence", "Deliverables: 24-bit WAV, 16-bit WAV & 320k MP3"]
    },
    {
      title: "Spectral Audio Restoration & Cleaning",
      icon: Sparkles,
      badge: "Restoration & Repair",
      desc: "Rescue compromised or noisy recordings. Advanced spectral de-noising, room echo attenuation, plosive reduction, and vocal isolation for podcasts, interviews, and archive recordings.",
      deliverables: ["AC hum, hiss & fan noise elimination", "Room reverb & boxy echo reduction", "Mouth click, pop & sibilance de-essing", "Vocal & stem extraction from stereo files"]
    }
  ];

  const workflowSteps = [
    {
      step: "01",
      title: "Project Consultation & Vision",
      desc: "We discuss your sonic vision, genre standards, reference tracks, and deliverable timeline to ensure our production approach matches your creative identity."
    },
    {
      step: "02",
      title: "Recording or Stem Ingestion",
      desc: "Record in-person at Silver Stars Multimedia Complex or upload your multi-track stems cleanly with standard zero-offset alignment."
    },
    {
      step: "03",
      title: "Iterative Mixing & Tuning",
      desc: "Precision balancing, tuning, surgical EQ, dynamic control, and creative automation. You receive mix passes for collaborative feedback and revisions."
    },
    {
      step: "04",
      title: "Mastering & Final Handoff",
      desc: "Final sonic polish, loudness optimization, and delivery of streaming-ready uncompressed master WAVs, clean radio edits, performance tracks, and instrumental stems."
    }
  ];

  const genres = [
    "Hip-Hop & Trap", "R&B & Neo-Soul", "Pop & Afrobeat", "East Coast Drill",
    "Podcasts & Voiceovers", "Spoken Word & Audiobooks", "Commercial Jingles & Scoring", "Acoustic & Live Vocals"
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
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-primary-500/10 rounded-full blur-[120px] pointer-events-none"></div>
        <div className="absolute bottom-0 left-1/4 w-96 h-96 bg-amber-500/10 rounded-full blur-[120px] pointer-events-none"></div>

        <div className="max-w-6xl mx-auto px-6 relative z-10">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-mono font-semibold bg-primary-500/15 text-primary-300 border border-primary-500/30 mb-6">
              <Award className="w-3.5 h-3.5 text-primary-400" />
              Avid Pro Tools 101 Certified Engineering
            </div>
            
            <h1 className="text-4xl sm:text-5xl md:text-6xl font-display font-extrabold text-white tracking-tight leading-[1.1] mb-6">
              Music Production & Professional Audio Engineering
            </h1>
            
            <p className="text-lg sm:text-xl text-surface-300 font-light leading-relaxed mb-8">
              From commercial multi-track vocal recording and certified Pro Tools mixing to precision streaming mastering and forensic audio cleaning—crafted to make your sound compete on any stage, playlist, or broadcast.
            </p>

            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => openBookingModal('Audio Engineering')}
                className="px-6 py-3.5 bg-primary-500 hover:bg-primary-400 text-black font-extrabold rounded-xl transition-all shadow-[0_0_25px_rgba(245,158,11,0.25)] flex items-center gap-2 text-sm cursor-pointer border-none"
              >
                <Calendar className="w-4 h-4" />
                Book Studio Session
              </button>

              <button
                type="button"
                onClick={() => openConnectModal(['Audio Engineering'], 'Inquiring about Music Production & Audio Engineering services')}
                className="px-6 py-3.5 bg-surface-900 hover:bg-surface-800 text-surface-100 font-semibold rounded-xl transition-all border border-surface-800 hover:border-surface-700 flex items-center gap-2 text-sm cursor-pointer"
              >
                <UserPlus className="w-4 h-4 text-primary-400" />
                Inquire About This Service
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Studio Residency Card */}
      <section className="py-12 bg-surface-900/40 border-b border-surface-800/60">
        <div className="max-w-6xl mx-auto px-6">
          <div className="bg-gradient-to-br from-surface-900 to-surface-950 border border-surface-800 rounded-3xl p-6 sm:p-10 relative overflow-hidden shadow-2xl">
            <div className="absolute top-0 right-0 w-80 h-80 bg-primary-500/10 rounded-full blur-[100px] pointer-events-none"></div>

            <div className="flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8 relative z-10">
              <div className="space-y-4 max-w-2xl">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 border border-amber-500/30">
                  <MapPin className="w-3.5 h-3.5 text-amber-400" />
                  East Orange, NJ Recording Complex
                </div>

                <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                  Silver Stars Multimedia Complex Residency
                </h2>

                <p className="text-sm sm:text-base text-surface-300 leading-relaxed font-light">
                  71 serves as an in-house studio recording and mix engineer at the state-of-the-art <strong>Silver Stars Multimedia Complex</strong>, conveniently located at <strong>60 Franklin Street, East Orange, NJ</strong>. Experience professional vocal tracking, treated isolation booths, and dedicated acoustic environments.
                </p>

                <div className="flex items-center gap-4 text-xs font-mono text-surface-400 pt-2">
                  <span className="flex items-center gap-1.5 text-emerald-400 font-medium">
                    <CheckCircle2 className="w-4 h-4" /> Open for Public & Artist Bookings
                  </span>
                  <span>•</span>
                  <span>East Orange UEZ Registered</span>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row lg:flex-col gap-3 w-full lg:w-auto shrink-0">
                <a
                  href="https://psdbhs.org/booking"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-3.5 bg-surface-800 hover:bg-surface-700 text-white font-bold rounded-xl transition-all border border-surface-700 flex items-center justify-center gap-2 text-sm text-center shadow-lg group"
                >
                  Book at psdbhs.org
                  <ExternalLink className="w-4 h-4 text-primary-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </a>
                <button
                  type="button"
                  onClick={() => openBookingModal('Audio Engineering')}
                  className="px-6 py-3.5 bg-primary-500/20 hover:bg-primary-500/30 text-primary-300 border border-primary-500/40 font-bold rounded-xl transition-all flex items-center justify-center gap-2 text-sm cursor-pointer"
                >
                  <Calendar className="w-4 h-4" />
                  Request Meeting with 71
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>


      {/* Mixing & Mastering Plugin Rack (Waves Audio Suite) */}
      <section className="py-16 sm:py-24 bg-surface-900/30 border-b border-surface-800/80 relative">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-3xl mx-auto mb-16">
            <span className="text-xs font-mono uppercase tracking-widest text-primary-400 font-bold inline-flex items-center gap-2">
              <Sliders className="w-3.5 h-3.5" /> Mixing & Mastering Arsenal
            </span>
            <h2 className="text-3xl sm:text-4xl md:text-5xl font-extrabold text-white tracking-tight mt-2 mb-4">
              Industry-Standard Waves Audio Suite
            </h2>
            <p className="text-sm sm:text-base text-surface-300 font-light leading-relaxed">
              Every vocal stack and instrument stem is processed using the industry&apos;s most respected digital signal processors and analog console emulations. Here are the core Waves plugins 71 relies on for surgical precision and sonic weight:
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Waves F6 Dynamic EQ */}
            <div className="bg-surface-900/80 border border-surface-800 hover:border-surface-700 rounded-3xl p-6 sm:p-7 shadow-lg flex flex-col justify-between group">
              <div>
                <div className="relative rounded-2xl overflow-hidden bg-black/60 border border-surface-800/80 mb-5 p-3 flex items-center justify-center min-h-[200px]">
                  <img 
                    src="/images/audio/plugins/waves-f6.png" 
                    alt="Waves F6 Floating-Band Dynamic EQ with RTA" 
                    className="max-h-48 w-auto object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-primary-500/20 text-primary-300 border border-primary-500/30">
                    RTA Real-Time Analysis
                  </div>
                </div>

                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xl font-bold text-white">Waves F6 Floating-Band Dynamic EQ</h3>
                  <span className="text-xs font-mono text-primary-400 font-bold">Dynamic EQ</span>
                </div>
                <p className="text-xs sm:text-sm text-surface-300 font-light leading-relaxed mb-4">
                  Surgical 6-band parametric dynamic equalizer with real-time spectrum analysis (RTA). Rather than static cutting, F6 reacts dynamically only when harsh resonances or room boom cross the threshold—keeping vocals bright and open without sounding hollow.
                </p>
              </div>

              <div className="pt-4 border-t border-surface-800/80 flex flex-wrap gap-2 text-[11px] font-mono">
                <span className="px-2.5 py-1 rounded-lg bg-surface-950 text-surface-300 border border-surface-800">Harsh Sibilance Control</span>
                <span className="px-2.5 py-1 rounded-lg bg-surface-950 text-surface-300 border border-surface-800">Dynamic Vocal Resonance Taming</span>
                <span className="px-2.5 py-1 rounded-lg bg-surface-950 text-surface-300 border border-surface-800">Mid-Side Stereo Sculpting</span>
              </div>
            </div>

            {/* Waves C1 Compressor */}
            <div className="bg-surface-900/80 border border-surface-800 hover:border-surface-700 rounded-3xl p-6 sm:p-7 shadow-lg flex flex-col justify-between group">
              <div>
                <div className="relative rounded-2xl overflow-hidden bg-black/60 border border-surface-800/80 mb-5 p-3 flex items-center justify-center min-h-[200px]">
                  <img 
                    src="/images/audio/plugins/waves-c1.png" 
                    alt="Waves C1 Compressor / Gate / Expander Suite" 
                    className="max-h-48 w-auto object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/30">
                    Dynamics & Gate
                  </div>
                </div>

                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xl font-bold text-white">Waves C1 Compressor & Gate Suite</h3>
                  <span className="text-xs font-mono text-amber-400 font-bold">Precision Dynamics</span>
                </div>
                <p className="text-xs sm:text-sm text-surface-300 font-light leading-relaxed mb-4">
                  The definitive workhorse dynamics processor. Delivers pinpoint vocal leveling, sidechain frequency filtering, and clean downward expansion/gating to clean room noise bleed between vocal lines with transparent musicality.
                </p>
              </div>

              <div className="pt-4 border-t border-surface-800/80 flex flex-wrap gap-2 text-[11px] font-mono">
                <span className="px-2.5 py-1 rounded-lg bg-surface-950 text-surface-300 border border-surface-800">Vocal Leveling & Tightening</span>
                <span className="px-2.5 py-1 rounded-lg bg-surface-950 text-surface-300 border border-surface-800">Acoustic Room Bleed Gating</span>
                <span className="px-2.5 py-1 rounded-lg bg-surface-950 text-surface-300 border border-surface-800">Internal Sidechain Compression</span>
              </div>
            </div>

            {/* Waves SSL E-Channel Strip */}
            <div className="bg-surface-900/80 border border-surface-800 hover:border-surface-700 rounded-3xl p-6 sm:p-7 shadow-lg flex flex-col justify-between group">
              <div>
                <div className="relative rounded-2xl overflow-hidden bg-black/60 border border-surface-800/80 mb-5 p-3 flex items-center justify-center min-h-[200px]">
                  <img 
                    src="/images/audio/plugins/waves-ssl-e.png" 
                    alt="Waves SSL 4000 E-Channel Console Strip" 
                    className="max-h-48 w-auto object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Analog Console Strip
                  </div>
                </div>

                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xl font-bold text-white">Waves SSL 4000 E-Channel</h3>
                  <span className="text-xs font-mono text-emerald-400 font-bold">Analog Warmth</span>
                </div>
                <p className="text-xs sm:text-sm text-surface-300 font-light leading-relaxed mb-4">
                  Faithful emulation of the legendary Solid State Logic 4000 E series console channel strip, developed under license from SSL. Delivers unmistakable British console EQ punch, classic VCA compression, and analog harmonic character that makes tracks sound finished.
                </p>
              </div>

              <div className="pt-4 border-t border-surface-800/80 flex flex-wrap gap-2 text-[11px] font-mono">
                <span className="px-2.5 py-1 rounded-lg bg-surface-950 text-surface-300 border border-surface-800">Legendary Black Knob EQ</span>
                <span className="px-2.5 py-1 rounded-lg bg-surface-950 text-surface-300 border border-surface-800">Punchy Analog VCA Compression</span>
                <span className="px-2.5 py-1 rounded-lg bg-surface-950 text-surface-300 border border-surface-800">Radio-Ready Vocal Presence</span>
              </div>
            </div>

            {/* Waves WLM Plus Loudness Meter */}
            <div className="bg-surface-900/80 border border-surface-800 hover:border-surface-700 rounded-3xl p-6 sm:p-7 shadow-lg flex flex-col justify-between group">
              <div>
                <div className="relative rounded-2xl overflow-hidden bg-black/60 border border-surface-800/80 mb-5 p-3 flex items-center justify-center min-h-[200px]">
                  <img 
                    src="/images/audio/plugins/waves-wlm.png" 
                    alt="Waves WLM Plus Loudness Meter" 
                    className="max-h-48 w-auto object-contain rounded-lg group-hover:scale-[1.02] transition-transform duration-300"
                  />
                  <div className="absolute top-3 right-3 px-2.5 py-1 rounded-full text-[10px] font-mono font-bold bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                    Mastering & LUFS Standard
                  </div>
                </div>

                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xl font-bold text-white">Waves WLM Plus Loudness Meter</h3>
                  <span className="text-xs font-mono text-cyan-400 font-bold">Broadcast & Streaming</span>
                </div>
                <p className="text-xs sm:text-sm text-surface-300 font-light leading-relaxed mb-4">
                  Precision ITU-R BS.1770-3 and EBU R128 compliance metering with integrated True Peak limiting. Guarantees your masters hit Spotify, Apple Music, YouTube, and broadcast targets with maximum loudness punch and zero inter-sample clipping distortion.
                </p>
              </div>

              <div className="pt-4 border-t border-surface-800/80 flex flex-wrap gap-2 text-[11px] font-mono">
                <span className="px-2.5 py-1 rounded-lg bg-surface-950 text-surface-300 border border-surface-800">Target -14 LUFS Streaming Standards</span>
                <span className="px-2.5 py-1 rounded-lg bg-surface-950 text-surface-300 border border-surface-800">Inter-Sample True Peak Limiting</span>
                <span className="px-2.5 py-1 rounded-lg bg-surface-950 text-surface-300 border border-surface-800">Dynamic Range (LRA) Optimization</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Audio Showcase: Beats Catalog & Exclusive Vocal Vault */}
      <section className="py-16 sm:py-24 border-b border-surface-800/80">
        <AudioShowcase />
      </section>

      {/* Core Capabilities Grid */}
      <section className="py-16 sm:py-24">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-mono uppercase tracking-widest text-primary-400 font-bold">
              Full-Spectrum Engineering
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-2 mb-4">
              Pristine Sound at Every Stage of Production
            </h2>
            <p className="text-sm sm:text-base text-surface-400 font-light leading-relaxed">
              Every stage of your record is handled with Avid Pro Tools certified discipline, surgical precision, and commercial-grade listening translation.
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
                      Key Deliverables & Highlights:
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

      {/* Production Workflow Process */}
      <section className="py-16 bg-surface-900/30 border-y border-surface-800/80">
        <div className="max-w-6xl mx-auto px-6">
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs font-mono uppercase tracking-widest text-primary-400 font-bold">
              The Process
            </span>
            <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mt-2 mb-4">
              How We Take Your Track to the Finish Line
            </h2>
            <p className="text-sm sm:text-base text-surface-400 font-light">
              Structured, transparent collaboration from first recording take to final distribution delivery.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {workflowSteps.map((ws, idx) => (
              <div 
                key={idx}
                className="bg-surface-900 border border-surface-800/80 rounded-2xl p-6 relative flex flex-col justify-between"
              >
                <div>
                  <span className="text-3xl font-display font-extrabold text-primary-500/30 block mb-3">
                    {ws.step}
                  </span>
                  <h3 className="text-base font-bold text-white mb-2">
                    {ws.title}
                  </h3>
                  <p className="text-xs text-surface-400 leading-relaxed font-light">
                    {ws.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Genres & Sonic Scope */}
      <section className="py-16">
        <div className="max-w-6xl mx-auto px-6">
          <div className="bg-surface-900/50 border border-surface-800 rounded-3xl p-6 sm:p-10 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="space-y-2 max-w-md text-center md:text-left">
              <h3 className="text-2xl font-bold text-white">
                Versatile Across All Musical & Spoken Styles
              </h3>
              <p className="text-xs sm:text-sm text-surface-400 font-light leading-relaxed">
                Whether you need aggressive punch for an East Coast street anthem or pristine intelligibility for a corporate keynote podcast, every project is dialed in to genre aesthetics.
              </p>
            </div>

            <div className="flex flex-wrap gap-2 justify-center md:justify-end max-w-lg">
              {genres.map((genre, idx) => (
                <span
                  key={idx}
                  className="px-3.5 py-1.5 rounded-xl bg-surface-800/80 text-surface-200 border border-surface-700/80 text-xs font-medium"
                >
                  {genre}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom CTA Card */}
      <section className="py-16 sm:py-24 border-t border-surface-800">
        <div className="max-w-4xl mx-auto px-6 text-center">
          <div className="w-16 h-16 rounded-2xl bg-primary-500/10 text-primary-400 border border-primary-500/20 flex items-center justify-center mx-auto mb-6 shadow-inner">
            <Disc className="w-8 h-8" />
          </div>

          <h2 className="text-3xl sm:text-4xl font-extrabold text-white tracking-tight mb-4">
            Ready to Bring Your Record to Life?
          </h2>
          <p className="text-sm sm:text-base text-surface-300 font-light max-w-xl mx-auto mb-8 leading-relaxed">
            Reach out directly to discuss studio availability, send over multi-track stems for mixing, or book time with 71 at Silver Stars Multimedia Complex.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4">
            <button
              type="button"
              onClick={() => openBookingModal('Audio Engineering')}
              className="px-8 py-4 bg-primary-500 hover:bg-primary-400 text-black font-extrabold rounded-xl transition-all shadow-[0_0_30px_rgba(245,158,11,0.25)] flex items-center gap-2 text-sm cursor-pointer border-none"
            >
              <Calendar className="w-4 h-4" />
              Book Studio Time
            </button>

            <button
              type="button"
              onClick={() => openConnectModal(['Audio Engineering'], 'Inquiring about Music Production & Audio Engineering services')}
              className="px-8 py-4 bg-surface-900 hover:bg-surface-800 text-surface-100 font-bold rounded-xl transition-all border border-surface-800 hover:border-surface-700 flex items-center gap-2 text-sm cursor-pointer"
            >
              <UserPlus className="w-4 h-4 text-primary-400" />
              Inquire About This Service
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
