import React from 'react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';

interface HomeHeaderViewProps {
  logo: string;
  siteName: string;
  badges: Array<{
    icon: React.ComponentType<{ className?: string }>;
    label: string;
    iconColor: string;
    link?: string;
  }>;
  onLogoTap: () => void;
  showSecretMenu: boolean;
}

export function HomeHeaderView({
  logo,
  siteName,
  badges,
  onLogoTap,
  showSecretMenu
}: HomeHeaderViewProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.6 }}
      className={`mb-16 text-center max-w-4xl mx-auto bg-surface-900/60 backdrop-blur-md rounded-[3rem] p-6 sm:p-8 md:p-12 shadow-2xl border border-surface-800 relative overflow-hidden transition-all duration-500 ${showSecretMenu ? 'mt-24' : ''}`}
    >
      <div className="absolute top-0 left-0 w-96 h-96 bg-primary-500/20 rounded-full blur-[100px] pointer-events-none -translate-y-1/2 -translate-x-1/2"></div>
      <div className="absolute bottom-0 right-0 w-96 h-96 bg-primary-500/20 rounded-full blur-[100px] pointer-events-none translate-y-1/2 translate-x-1/2"></div>
      
      <div className="flex flex-col items-center mb-6 relative z-10">
        <img
          src={logo}
          alt={`${siteName} Logo`}
          className="h-32 md:h-40 w-auto object-contain drop-shadow-[0_2px_10px_rgba(0,0,0,0.1)] cursor-pointer hover:scale-105 transition-transform"
          referrerPolicy="no-referrer"
          onDoubleClick={onLogoTap}
          onClick={onLogoTap}
        />
      </div>

      <div className="flex flex-wrap justify-center gap-3 mb-6 relative z-10">
        {badges.map((badge, i) => {
          const Icon = badge.icon;
          const badgeContent = (
            <span className={`px-3 py-1.5 rounded-full bg-surface-900/80 backdrop-blur-md text-surface-300 font-mono text-xs border border-surface-800 flex items-center gap-2 transition-all ${badge.link ? 'hover:border-amber-500/50 hover:text-amber-300 hover:scale-105 cursor-pointer' : ''}`}>
              {Icon && <Icon className={`w-3.5 h-3.5 ${badge.iconColor}`} />} {badge.label}
            </span>
          );

          if (badge.link) {
            return (
              <Link key={i} to={badge.link}>
                {badgeContent}
              </Link>
            );
          }

          return <React.Fragment key={i}>{badgeContent}</React.Fragment>;
        })}
      </div>
    </motion.section>
  );
}
