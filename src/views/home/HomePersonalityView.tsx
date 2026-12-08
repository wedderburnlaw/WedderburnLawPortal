import React from 'react';
import { User } from 'lucide-react';
import { motion } from 'motion/react';

interface HomePersonalityViewProps {
  quote: string;
}

export function HomePersonalityView({ quote }: HomePersonalityViewProps) {
  return (
    <motion.section
      initial={{ opacity: 0, scale: 0.95 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ margin: "-100px" }}
      transition={{ duration: 0.7 }}
      className="relative overflow-hidden bg-surface-900/60 backdrop-blur-md rounded-[3rem] p-6 sm:p-10 md:p-16 shadow-2xl border border-surface-800 mb-12 max-w-4xl mx-auto"
    >
      <div className="absolute top-0 right-0 -translate-y-1/2 translate-x-1/3 w-96 h-96 bg-primary-500/40 rounded-full blur-[80px]"></div>
      <div className="absolute bottom-0 left-0 translate-y-1/3 -translate-x-1/3 w-96 h-96 bg-primary-500/40 rounded-full blur-[80px]"></div>

      <div className="relative z-10 max-w-4xl mx-auto">
        <div className="text-center space-y-6">
          <User className="w-10 h-10 text-primary-500 mx-auto mb-4 opacity-80" />
          <p className="text-xl md:text-2xl text-surface-300 leading-relaxed font-light italic max-w-3xl mx-auto">
            "{quote}"
          </p>
        </div>
      </div>
    </motion.section>
  );
}
