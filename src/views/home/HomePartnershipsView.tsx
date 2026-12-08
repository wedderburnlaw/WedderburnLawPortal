import React from 'react';
import { motion } from 'motion/react';
import { ExternalLink, CheckCircle2 } from 'lucide-react';

interface Partner {
  id?: string;
  name: string;
  fullName?: string;
  title?: string;
  subtitle?: string;
  summary?: string;
  description?: string;
  image?: string;
  imageCropped?: boolean;
  badgeLabel?: string;
  badgeIcon?: React.ComponentType<{ className?: string }>;
  link?: string;
  linkText?: string;
  secondaryLink?: string;
  secondaryLinkText?: string;
  tertiaryLink?: string;
  tertiaryLinkText?: string;
  highlightsHeader?: string;
  highlights?: Array<{ title: string; desc: string }>;
  hoverColor?: string;
  roles?: string[];
}

interface HomePartnershipsViewProps {
  partnerships?: Partner[];
}

export function HomePartnershipsView({ partnerships }: HomePartnershipsViewProps) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ margin: "-100px" }}
      transition={{ duration: 0.7 }}
      className="relative z-10 max-w-4xl mx-auto mb-20 space-y-12"
    >
      <div className="text-center">
        <h3 className="text-3xl font-display font-bold text-surface-100 mb-2">
          Partnered With & Affiliations
        </h3>
        <p className="text-sm text-surface-400 font-light max-w-xl mx-auto">
          Community-centered partnerships, client collaborations, and trusted industry affiliations.
        </p>
      </div>

      {partnerships.map((partner, i) => {
        const BadgeIcon = partner.badgeIcon;
        return (
          <div
            key={partner.id || i}
            className="relative overflow-hidden bg-surface-900/60 backdrop-blur-md rounded-[3rem] p-8 sm:p-12 md:p-14 shadow-2xl border border-surface-800"
          >
            <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/3 w-96 h-96 bg-primary-500/20 rounded-full blur-[90px] pointer-events-none"></div>
            <div className="absolute bottom-0 left-0 translate-y-1/3 -translate-x-1/3 w-96 h-96 bg-emerald-500/10 rounded-full blur-[90px] pointer-events-none"></div>

            <div className="relative z-10">
              {/* Header with Seal/Logo and Info */}
              <div className="flex flex-col md:flex-row items-center gap-8 mb-10 text-center md:text-left">
                <div className="w-36 h-36 md:w-44 md:h-44 rounded-full bg-white border-4 border-surface-700/80 shadow-2xl flex items-center justify-center shrink-0 overflow-hidden group hover:border-primary-500/60 transition-colors">
                  {partner.imageCropped ? (
                    <img
                      src={partner.image}
                      alt={`${partner.name} Seal`}
                      className="w-full h-full object-cover scale-[1.04] group-hover:scale-110 transition-transform duration-500"
                    />
                  ) : (
                    <div className="w-full h-full p-4 flex items-center justify-center">
                      <img
                        src={partner.image}
                        alt={`${partner.name} Logo`}
                        className="w-full h-full object-contain filter drop-shadow-md group-hover:scale-105 transition-transform duration-500"
                      />
                    </div>
                  )}
                </div>

                <div className="space-y-3 flex-1">
                  {partner.badgeLabel && (
                    <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-primary-500/10 text-primary-400 border border-primary-500/20 text-xs font-mono font-medium">
                      {BadgeIcon && <BadgeIcon className="w-4 h-4 text-primary-400" />}
                      <span>{partner.badgeLabel}</span>
                    </div>
                  )}
                  <h3 className="text-2xl sm:text-3xl font-display font-bold text-surface-100">
                    {partner.title || partner.fullName || partner.name}
                  </h3>
                  {partner.subtitle && (
                    <p className="text-sm font-semibold text-primary-400">
                      {partner.subtitle}
                    </p>
                  )}
                  <p className="text-surface-300 font-light leading-relaxed text-sm sm:text-base">
                    {partner.summary || partner.description}
                  </p>

                  {/* Action Links */}
                  <div className="pt-2 flex flex-wrap items-center justify-center md:justify-start gap-3">
                    {partner.link && (
                      <a
                        href={partner.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-800/80 hover:bg-surface-700 text-xs font-medium text-surface-200 hover:text-white transition-colors border border-surface-700/50"
                      >
                        <span>{partner.linkText || "Visit Website"}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-primary-400" />
                      </a>
                    )}
                    {partner.secondaryLink && (
                      <a
                        href={partner.secondaryLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-surface-800/80 hover:bg-surface-700 text-xs font-medium text-surface-200 hover:text-white transition-colors border border-surface-700/50"
                      >
                        <span>{partner.secondaryLinkText}</span>
                        <ExternalLink className="w-3.5 h-3.5 text-primary-400" />
                      </a>
                    )}
                    {partner.tertiaryLink && (
                      <a
                        href={partner.tertiaryLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-surface-900/80 hover:bg-surface-800 text-xs font-medium text-surface-400 hover:text-surface-200 transition-colors border border-surface-800"
                      >
                        <span>{partner.tertiaryLinkText}</span>
                        <ExternalLink className="w-3 h-3 text-surface-400" />
                      </a>
                    )}
                  </div>
                </div>
              </div>

              {/* Value Props / Highlights Grid */}
              {partner.highlights && partner.highlights.length > 0 && (
                <div className="pt-6 border-t border-surface-800">
                  {partner.highlightsHeader && (
                    <h4 className="text-xs uppercase font-mono tracking-wider text-surface-400 font-bold mb-6 text-center md:text-left">
                      {partner.highlightsHeader}
                    </h4>
                  )}

                  <div className="grid sm:grid-cols-2 gap-4">
                    {partner.highlights.map((highlight, idx) => (
                      <div
                        key={idx}
                        className="p-5 rounded-2xl bg-surface-950/60 border border-surface-800/80 hover:border-primary-500/40 transition-all space-y-2 group"
                      >
                        <div className="flex items-center gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-primary-400 shrink-0 group-hover:scale-110 transition-transform" />
                          <h5 className="font-semibold text-surface-100 text-sm group-hover:text-primary-300 transition-colors">
                            {highlight.title}
                          </h5>
                        </div>
                        <p className="text-xs text-surface-400 font-light leading-relaxed pl-6">
                          {highlight.desc}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      })}
    </motion.section>
  );
}
