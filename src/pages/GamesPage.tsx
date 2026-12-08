import React from 'react';
import { Link } from 'react-router-dom';
import { Gamepad2, ArrowLeft, ExternalLink, Play } from 'lucide-react';
import { siteConfig } from '../siteConfig';

export function GamesPage() {
  const games = ((siteConfig as any).games || []) as any[];

  return (
    <div className="min-h-screen bg-surface-950 text-surface-100 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-8">
        
        {/* Back Button */}
        <Link 
          to="/" 
          className="inline-flex items-center gap-2 text-sm font-medium text-surface-400 hover:text-surface-200 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Home
        </Link>

        {/* Page Header */}
        <div className="bg-surface-900 border border-surface-800 rounded-2xl p-8 sm:p-10 space-y-3">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-surface-800 border border-surface-700 rounded-xl flex items-center justify-center">
              <Gamepad2 className="w-6 h-6 text-primary-400" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Games & Interactive Projects
              </h1>
              <p className="text-surface-400 text-sm font-medium">
                Created & Hosted by {siteConfig.name}
              </p>
            </div>
          </div>
          <p className="text-surface-300 text-sm sm:text-base leading-relaxed">
            Explore interactive games and web projects developed by {siteConfig.name}. Play directly on-site or explore dedicated web applications.
          </p>
        </div>

        {/* Games Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {games.map((game) => {
            return (
              <div 
                key={game.id}
                className="bg-surface-900 border border-surface-800 rounded-2xl p-6 flex flex-col justify-between hover:border-surface-700 transition-all space-y-4 shadow-md"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="px-3 py-1 bg-surface-800 border border-surface-700 rounded-full text-xs font-mono text-primary-400">
                      {game.badge}
                    </span>
                  </div>

                  <div>
                    <h2 className="text-xl font-bold text-white tracking-tight">
                      {game.title}
                    </h2>
                    <p className="text-xs text-surface-400 font-medium uppercase tracking-wider mt-0.5">
                      {game.subtitle}
                    </p>
                  </div>

                  <p className="text-surface-300 text-sm leading-relaxed">
                    {game.description}
                  </p>
                </div>

                <div className="pt-2">
                  {game.isExternal ? (
                    <a
                      href={game.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-500 hover:bg-primary-400 text-surface-950 text-sm font-semibold rounded-xl transition-all w-full justify-center"
                    >
                      {game.buttonText} <ExternalLink className="w-4 h-4" />
                    </a>
                  ) : (
                    <Link
                      to={game.link}
                      className="inline-flex items-center gap-2 px-5 py-2.5 bg-primary-500 hover:bg-primary-400 text-surface-950 text-sm font-semibold rounded-xl transition-all w-full justify-center"
                    >
                      {game.buttonText} <Play className="w-4 h-4 fill-current" />
                    </Link>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer Note */}
        <div className="text-center pt-4">
          <p className="text-xs text-surface-500">
            Games Showcase • Developed by {siteConfig.name}
          </p>
        </div>

      </div>
    </div>
  );
}
