import React from 'react';
import { Home } from 'lucide-react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';

interface ServicesHeroViewProps {
  title?: string;
  description?: string;
  onBackToHome?: () => void;
}

export function ServicesHeroView({
  title = "Professional Services",
  description = "I provide professional digital solutions for individuals, businesses, nonprofits, and content creators. Whether you need robust web and software systems, high-quality audio engineering, AI-powered visual assets, or strategic technology consulting, I deliver services that are reliable, polished, and tailored to your goals.",
  onBackToHome
}: ServicesHeroViewProps) {
  return (
    <>
      <div className="mb-12">
        <Link 
          to="/" 
          onClick={onBackToHome || (() => window.scrollTo(0, 0))} 
          className="inline-flex items-center gap-2 text-surface-400 hover:text-surface-100 transition-colors"
        >
          <Home className="w-5 h-5" /> Back to Home
        </Link>
      </div>

      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.6 }}
        className="text-center max-w-4xl mx-auto mb-20 relative z-10 bg-surface-900/60 backdrop-blur-md rounded-[3rem] p-6 sm:p-10 md:p-16 shadow-2xl border border-surface-800 overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-96 h-96 bg-primary-500/20 rounded-full blur-[100px] pointer-events-none -translate-y-1/2 -translate-x-1/2"></div>
        <div className="absolute bottom-0 right-0 w-96 h-96 bg-primary-500/20 rounded-full blur-[100px] pointer-events-none translate-y-1/2 translate-x-1/2"></div>
        <h1 className="relative z-10 text-4xl md:text-5xl font-display font-bold text-transparent bg-clip-text bg-gradient-to-r from-primary-400 via-primary-400 to-primary-400 animate-gradient-x tracking-tight mb-6 drop-shadow-sm">
          {title}
        </h1>
        <p className="relative z-10 text-xl text-surface-300 leading-relaxed font-light">
          {description}
        </p>
      </motion.div>
    </>
  );
}
