import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, HelpCircle, ShieldCheck, Cpu, DollarSign, Package, Truck, Wrench, HeadphonesIcon, Lightbulb, UserPlus, Calendar } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { openConnectModal } from '../components/ConnectModal';
import { siteConfig } from '../siteConfig';

import { faqCategories } from '../data/faqs';

const FAQ_ICONS: Record<string, React.ReactNode> = {
  HelpCircle: <HelpCircle className="w-6 h-6" />,
  ShieldCheck: <ShieldCheck className="w-6 h-6" />,
  Cpu: <Cpu className="w-6 h-6" />,
  DollarSign: <DollarSign className="w-6 h-6" />,
  Package: <Package className="w-6 h-6" />,
  Truck: <Truck className="w-6 h-6" />,
  Wrench: <Wrench className="w-6 h-6" />,
  HeadphonesIcon: <HeadphonesIcon className="w-6 h-6" />,
  Lightbulb: <Lightbulb className="w-6 h-6" />,
};


export default function FAQPage() {
  const [openIndex, setOpenIndex] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const toggleQuestion = (id: string) => {
    setOpenIndex(openIndex === id ? null : id);
  };

  return (
    <div className="min-h-screen bg-surface-950 text-surface-50 pt-32 pb-24 px-6">
      <div className="max-w-4xl mx-auto">
        <div className="text-center mb-16">
          <h1 className="text-4xl md:text-6xl font-extrabold mb-6">
            Questions Business Owners Ask <span className="text-transparent bg-clip-text bg-gradient-to-r from-emerald-400 to-sky-400">Before Getting Started</span>
          </h1>
          <p className="text-xl text-surface-400">
            Everything You Need to Know About Business Core OS
          </p>
        </div>

        <div className="space-y-12">
          {faqCategories.map((category, catIndex) => (
            <div key={catIndex} className="scroll-mt-32" id={`category-${catIndex}`}>
              <div className="flex items-center gap-4 mb-6 border-b border-surface-800 pb-4">
                <div className="p-3 bg-surface-900 rounded-xl text-emerald-400 border border-surface-800">
                  {FAQ_ICONS[category.iconName] || <HelpCircle className="w-6 h-6" />}
                </div>
                <h2 className="text-3xl font-bold">{category.title}</h2>
              </div>
              
              <div className="space-y-4">
                {category.questions.map((item, qIndex) => {
                  const id = `${catIndex}-${qIndex}`;
                  const isOpen = openIndex === id;
                  
                  return (
                    <div 
                      key={qIndex} 
                      className={`glass-card rounded-2xl overflow-hidden transition-all duration-300 border ${isOpen ? 'border-emerald-500/50 bg-surface-900/80' : 'border-surface-800 hover:border-surface-700 bg-surface-900/30'}`}
                    >
                      <button
                        onClick={() => toggleQuestion(id)}
                        className="w-full px-6 py-5 flex items-center justify-between text-left focus:outline-none"
                      >
                        <span className="text-lg font-bold pr-8">{item.q}</span>
                        <ChevronDown 
                          className={`w-6 h-6 text-emerald-400 shrink-0 transition-transform duration-300 ${isOpen ? 'rotate-180' : ''}`} 
                        />
                      </button>
                      
                      <AnimatePresence>
                        {isOpen && (
                          <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            transition={{ duration: 0.3 }}
                          >
                            <div className="px-6 pb-6 text-surface-300 leading-relaxed border-t border-surface-800/50 pt-4">
                              {item.a}
                            </div>
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
        
        <div className="mt-20 glass-panel rounded-3xl p-12 text-center border-t border-emerald-500/30">
          <h3 className="text-2xl font-bold mb-4">Still have questions?</h3>
          <p className="text-surface-300 mb-8 max-w-2xl mx-auto">
            We're here to help. Reach out to us directly or use the live chat in the bottom right corner of the screen.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <button
              onClick={() => openConnectModal(['Website & Software Services'], 'Inquiry regarding Business Core OS (from FAQ)')}
              className="px-8 py-4 bg-emerald-500 hover:bg-emerald-400 text-surface-950 font-bold rounded-full transition-all hover:scale-105 inline-flex items-center gap-2 cursor-pointer border-none"
            >
              <UserPlus className="w-5 h-5" />
              Inquire About BCOS
            </button>
            <button
              onClick={() => openConnectModal()}
              className="px-8 py-4 bg-surface-800 hover:bg-surface-700 text-white font-bold rounded-full transition-all hover:scale-105 inline-flex items-center gap-2 border border-surface-700 cursor-pointer"
            >
              <UserPlus className="w-5 h-5" />
              Connect with {siteConfig.name}
            </button>
            <Link
              to="/booking"
              className="px-8 py-4 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold rounded-full transition-all hover:scale-105 inline-flex items-center gap-2 cursor-pointer border-none"
            >
              <Calendar className="w-5 h-5" />
              Request a Meeting
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
