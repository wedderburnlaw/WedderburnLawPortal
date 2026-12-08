import React from 'react';
import { User, X, Menu } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';
import { LanguageSwitcher } from '../../components/LanguageSwitcher';

interface NavItem {
  id: string;
  label: string;
  path?: string;
  desc?: string;
  action?: string;
  modalId?: string;
}

interface HomeNavViewProps {
  showSecretMenu: boolean;
  isMobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  dynamicNavItems: NavItem[];
  getNavIcon: (item: NavItem) => React.ComponentType<{ className?: string }>;
  onNavItemClick: (item: NavItem, isMobile?: boolean) => void;
  isPortalVisible: boolean;
  currentUser: any;
}

export function HomeNavView({
  showSecretMenu,
  isMobileMenuOpen,
  onToggleMobileMenu,
  dynamicNavItems,
  getNavIcon,
  onNavItemClick,
  isPortalVisible,
  currentUser
}: HomeNavViewProps) {
  return (
    <AnimatePresence>
      {showSecretMenu ? (
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -20 }}
          className={`fixed top-6 left-6 right-6 z-50 flex flex-wrap items-center justify-between gap-4 bg-surface-900/80 backdrop-blur-md border border-surface-800 px-6 py-3 shadow-2xl max-w-6xl mx-auto transition-all duration-300 ${isMobileMenuOpen ? 'rounded-3xl' : 'rounded-full'}`}
        >
          {/* Desktop Navigation */}
          <div className="hidden md:flex items-center gap-3 flex-nowrap shrink-0 overflow-x-auto py-1">
            {dynamicNavItems.map((item) => {
              const Icon = getNavIcon(item);
              const isHighlight = item.id === 'connect' || item.id === 'demo';

              return (
                <button
                  key={item.id}
                  onClick={() => onNavItemClick(item, false)}
                  className={`flex items-center gap-1.5 transition-colors text-sm font-medium shrink-0 cursor-pointer bg-transparent border-none ${
                    isHighlight
                      ? 'text-primary-400 hover:text-primary-300 font-bold'
                      : 'text-surface-400 hover:text-primary-400'
                  }`}
                >
                  {Icon && <Icon className="w-4 h-4 shrink-0" />}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
          
          {/* Mobile Navigation Toggle */}
          <div className="md:hidden flex items-center shrink-0">
            <button 
              onClick={onToggleMobileMenu}
              className="text-surface-400 hover:text-primary-400 transition-colors p-2 cursor-pointer bg-transparent border-none"
            >
              {isMobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
          
          <div className="flex items-center gap-4 shrink-0">
            <LanguageSwitcher />
            {isPortalVisible && (
              <Link 
                to="/portal/login"
                className="flex items-center gap-2 bg-primary-500/10 hover:bg-primary-500/20 px-4 py-1.5 rounded-full text-sm font-bold text-primary-400 transition-colors"
              >
                <User className="w-4 h-4" />
                <span className="hidden sm:inline">Client Portal</span>
              </Link>
            )}
          </div>

          {/* Mobile Dropdown Menu */}
          <AnimatePresence>
            {isMobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="w-full md:hidden flex flex-col gap-2 mt-4 pt-4 border-t border-surface-800"
              >
                {dynamicNavItems.map((item) => {
                  const Icon = getNavIcon(item);
                  const isHighlight = item.id === 'connect';

                  return (
                    <button
                      key={item.id}
                      onClick={() => onNavItemClick(item, true)}
                      className={`flex items-center gap-3 py-2 text-left transition-colors font-medium cursor-pointer bg-transparent border-none ${
                        isHighlight
                          ? 'text-primary-400 hover:text-primary-300 font-bold'
                          : 'text-surface-300 hover:text-primary-400'
                      }`}
                    >
                      {Icon && <Icon className="w-5 h-5 text-primary-400 shrink-0" />}
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      ) : (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute top-6 right-6 z-50 flex items-center gap-4"
        >
          <LanguageSwitcher />
          {isPortalVisible && (
            <Link 
              to="/portal/login"
              className="flex flex-col items-center gap-1 bg-surface-900/80 backdrop-blur-md border border-surface-800 hover:border-primary-500/50 hover:bg-surface-800 px-4 py-2 rounded-xl text-sm font-medium text-surface-200 transition-all shadow-lg"
            >
              <div className="flex items-center gap-2">
                <User className="w-4 h-4 text-primary-500" />
                {currentUser ? 'View my account' : 'Client Login'}
              </div>
              {currentUser && (
                <span className="text-xs text-surface-400 font-normal">
                  {currentUser.displayName || currentUser.email}
                </span>
              )}
            </Link>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
