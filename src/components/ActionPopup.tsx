import React, { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'motion/react';
import { Link } from 'react-router-dom';

interface ActionOption {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  href?: string;
  to?: string;
}

interface ActionPopupProps {
  children: React.ReactNode;
  options: ActionOption[];
}

export function ActionPopup({ children, options }: ActionPopupProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [popupStyle, setPopupStyle] = useState<React.CSSProperties>({});

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (
        containerRef.current && 
        !containerRef.current.contains(target) &&
        popupRef.current &&
        !popupRef.current.contains(target)
      ) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const updatePosition = () => {
    if (containerRef.current && isOpen) {
      const rect = containerRef.current.getBoundingClientRect();
      const popupWidth = popupRef.current ? popupRef.current.offsetWidth : 220;
      
      let left = rect.left + rect.width / 2 - popupWidth / 2;
      
      // Keep within screen bounds with 12px padding
      if (left < 12) left = 12;
      if (left + popupWidth > window.innerWidth - 12) {
        left = window.innerWidth - popupWidth - 12;
      }

      setPopupStyle({
        position: 'fixed',
        bottom: window.innerHeight - rect.top + 8, // 8px spacing
        left,
        zIndex: 99999,
      });
    }
  };

  useLayoutEffect(() => {
    updatePosition();
    // Use a small timeout to re-calculate after animation starts just in case width changes
    const timer = setTimeout(updatePosition, 10);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [isOpen]);

  return (
    <div className="relative inline-block" ref={containerRef}>
      <div onClick={(e) => { e.preventDefault(); setIsOpen(!isOpen); }}>
        {children}
      </div>
      {typeof document !== 'undefined' && createPortal(
        <AnimatePresence>
          {isOpen && (
            <motion.div
              ref={popupRef}
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.95 }}
              transition={{ duration: 0.15 }}
              style={popupStyle}
              className="min-w-[220px] bg-surface-900 border border-surface-800 rounded-xl shadow-xl overflow-hidden p-1.5"
            >
              {options.map((option, idx) => (
                option.to ? (
                  <Link
                    key={idx}
                    to={option.to}
                    onClick={() => setIsOpen(false)}
                    className="flex items-center w-full px-4 py-3 text-sm font-medium text-surface-300 hover:text-white hover:bg-surface-800 rounded-lg transition-colors text-left"
                  >
                    {option.icon && <span className="mr-3">{option.icon}</span>}
                    {option.label}
                  </Link>
                ) : option.href ? (
                  <a
                    key={idx}
                    href={option.href}
                    onClick={() => setIsOpen(false)}
                    className="flex items-center w-full px-4 py-3 text-sm font-medium text-surface-300 hover:text-white hover:bg-surface-800 rounded-lg transition-colors text-left"
                  >
                    {option.icon && <span className="mr-3">{option.icon}</span>}
                    {option.label}
                  </a>
                ) : (
                  <button
                    key={idx}
                    onClick={() => { option.onClick?.(); setIsOpen(false); }}
                    className="flex items-center w-full px-4 py-3 text-sm font-medium text-surface-300 hover:text-white hover:bg-surface-800 rounded-lg transition-colors text-left"
                  >
                    {option.icon && <span className="mr-3">{option.icon}</span>}
                    {option.label}
                  </button>
                )
              ))}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </div>
  );
}
