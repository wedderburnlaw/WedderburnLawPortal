import React, { useRef } from 'react';
import { BookOpen, Settings, UserPlus, Calendar, X, Sparkles } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';
import { openAngelModal } from '../../components/AngelBackingModal';

interface HomeBioViewProps {
  selfie: string;
  siteName: string;
  bio: string[];
  isBioOpen: boolean;
  onOpenBio: () => void;
  onCloseBio: () => void;
  onConnect: () => void;
  onRequestMeeting: () => void;
}

export function HomeBioView({
  selfie,
  siteName,
  bio,
  isBioOpen,
  onOpenBio,
  onCloseBio,
  onConnect,
  onRequestMeeting
}: HomeBioViewProps) {
  const bioRef = useRef<HTMLDivElement>(null);

  return (
    <motion.section
      layout
      className="relative z-10 max-w-4xl mx-auto mb-16 bg-surface-900/60 backdrop-blur-md rounded-[3rem] p-6 sm:p-10 md:p-14 shadow-2xl border border-surface-800"
    >
      <motion.div
        layout
        className="flex flex-col lg:flex-row items-center gap-10 justify-center"
      >
        {/* Avatar / Portrait Side */}
        <motion.div
          layout
          className={`flex flex-col items-center gap-6 relative shrink-0 w-full ${isBioOpen ? "lg:w-4/12" : "max-w-[320px]"}`}
        >
          <div className="absolute inset-0 bg-gradient-to-tr from-indigo-500/20 to-fuchsia-500/20 rounded-full blur-3xl opacity-50 transform scale-90 -z-10"></div>
          <motion.div
            layout
            className={`relative z-10 group flex justify-center items-center w-full max-w-[240px] ${!isBioOpen ? "p-4 bg-surface-900/80 backdrop-blur-sm rounded-[2rem] border-4 border-surface-800/50" : ""}`}
          >
            <img
              src={selfie}
              alt={`${siteName} Profile Sprite`}
              className="w-full object-contain transition-transform duration-700 group-hover:scale-110 drop-shadow-[0_10px_30px_rgba(168,85,247,0.2)]"
            />
          </motion.div>

          <AnimatePresence mode="popLayout">
            {!isBioOpen && (
              <motion.div
                key="bio-button"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="w-full"
              >
                <button
                  onClick={onOpenBio}
                  className="px-8 py-4 bg-primary-500/40 hover:bg-primary-500 border border-primary-500/30 text-primary-500 rounded-full font-medium transition-all flex items-center gap-3 shadow-lg shadow-primary-500/20 group w-full justify-center"
                >
                  <BookOpen className="w-5 h-5 group-hover:scale-110 transition-transform" />
                  Read Bio
                </button>
              </motion.div>
            )}
            
            <motion.div
              layout
              key="view-services-btn"
              className="w-full"
            >
              <Link
                to="/services"
                className="px-8 py-4 bg-surface-800/60 hover:bg-surface-700/80 hover:text-white border border-surface-700/60 text-surface-300 rounded-full font-medium transition-all flex items-center justify-center gap-3 shadow-lg group w-full cursor-pointer"
              >
                <Settings className="w-5 h-5 group-hover:rotate-90 transition-transform duration-500" />
                View All Services
              </Link>
            </motion.div>
          </AnimatePresence>
        </motion.div>

        {/* Bio Text Side */}
        <motion.div
          layout
          ref={bioRef}
          className={`text-surface-300 leading-relaxed text-base font-light ${isBioOpen ? "w-full lg:w-8/12" : "hidden"}`}
        >
          <AnimatePresence>
            {isBioOpen && (
              <motion.div
                key="bio-content"
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.5, ease: "easeInOut" }}
                className="overflow-hidden"
              >
                <div className="grid sm:grid-cols-2 gap-6 pt-2">
                  <div className="space-y-4">
                    {(bio || []).slice(0, 2).map((paragraph, i) => (
                      <p key={`bio-1-${i}`}>{paragraph}</p>
                    ))}
                  </div>
                  <div className="space-y-4">
                    {(bio || []).slice(2, 4).map((paragraph, i) => (
                      <p key={`bio-2-${i}`}>{paragraph}</p>
                    ))}
                  </div>
                </div>
                
                <div className="mt-8 flex flex-wrap justify-end gap-3">
                  <button
                    onClick={onConnect}
                    className="px-5 py-2.5 bg-primary-500 hover:bg-primary-400 text-primary-950 rounded-full text-sm font-semibold transition-all flex items-center gap-2 group shadow-sm shadow-primary-500/20 cursor-pointer border-none"
                  >
                    <UserPlus className="w-4 h-4 group-hover:scale-110 transition-transform" />
                    Connect with {siteName}
                  </button>
                  <button
                    type="button"
                    onClick={onRequestMeeting}
                    className="px-5 py-2.5 bg-surface-800/80 hover:bg-surface-700 border border-surface-700 text-surface-100 rounded-full text-sm font-semibold transition-all flex items-center gap-2 group shadow-sm cursor-pointer"
                  >
                    <Calendar className="w-4 h-4 text-primary-400 group-hover:scale-110 transition-transform" />
                    Request a Meeting
                  </button>
                  <button
                    type="button"
                    onClick={() => openAngelModal()}
                    className="px-5 py-2.5 bg-surface-800/80 hover:bg-surface-700 border border-amber-500/30 text-amber-300 hover:text-amber-200 rounded-full text-sm font-semibold transition-all flex items-center gap-2 group shadow-sm cursor-pointer"
                    title="Angel & Patron Backing"
                  >
                    <Sparkles className="w-4 h-4 text-amber-400 group-hover:scale-110 transition-transform" />
                    Back the Vision
                  </button>
                  <button
                    onClick={onCloseBio}
                    className="px-5 py-2.5 bg-surface-800/80 hover:bg-surface-700 border border-surface-800 text-surface-300 rounded-full text-sm font-medium transition-all flex items-center gap-2 group"
                  >
                    <X className="w-4 h-4 group-hover:scale-110 transition-transform" />
                    Close Bio
                  </button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      </motion.div>
    </motion.section>
  );
}
