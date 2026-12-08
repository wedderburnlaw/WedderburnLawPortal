import React from 'react';
import { CheckCircle2, UserPlus, ArrowRight, Calendar } from 'lucide-react';
import { motion } from 'motion/react';
import { Link } from 'react-router-dom';

export interface ServiceItem {
  name: string;
  desc: string;
}

export interface ServiceCategory {
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  color: string;
  bgColor: string;
  borderColor: string;
  items: ServiceItem[];
}

interface ServicesCategorySectionProps {
  key?: React.Key;
  category: ServiceCategory;
  index: number;
  onInquire: (categoryTitle: string) => void;
}

export function ServicesCategorySection({
  category,
  index,
  onInquire
}: ServicesCategorySectionProps) {
  const Icon = category.icon;
  const isEven = index % 2 === 0;
  const categoryId = category.title.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  return (
    <motion.section 
      id={categoryId}
      key={index} 
      initial={{ opacity: 0, y: 30 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ margin: "-100px" }}
      transition={{ duration: 0.7 }}
      className={`flex flex-col gap-12 lg:gap-20 ${isEven ? 'lg:flex-row' : 'lg:flex-row-reverse'} items-center`}
    >
      <div className="w-full lg:w-1/3 relative">
        <div className="bg-surface-900/60 backdrop-blur-md rounded-[3rem] p-8 lg:p-10 shadow-2xl border border-surface-800 relative overflow-hidden h-full flex flex-col justify-center">
          <div className={`absolute top-0 right-0 w-64 h-64 ${category.bgColor} opacity-20 rounded-full blur-[80px] pointer-events-none -translate-y-1/2 translate-x-1/2`}></div>
          <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-6 ${category.bgColor} ${category.color} border ${category.borderColor} relative z-10`}>
            {Icon && <Icon className="w-8 h-8" />}
          </div>
          <h2 className="text-3xl font-display font-bold text-surface-100 mb-4 relative z-10">{category.title}</h2>
          <p className="text-lg text-surface-300 mb-8 font-light relative z-10">{category.description}</p>
          
          <div className="flex flex-wrap items-center gap-3 mt-auto relative z-10 pt-8">
            <button 
              type="button"
              onClick={() => onInquire(category.title)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition-all ${category.bgColor} ${category.color} border ${category.borderColor} hover:bg-surface-800 hover:scale-[1.02] cursor-pointer`}
            >
              Book Service
              <Calendar className="w-4 h-4" />
            </button>
            {category.title.includes('Website & Software') || category.title.includes('Business Core') || category.title.includes('Technology') || category.title.includes('Consulting') ? (
              <Link 
                to="/platform"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition-all bg-surface-800/90 hover:bg-surface-700 text-surface-100 border border-surface-700 hover:scale-[1.02]"
              >
                Learn More
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : category.title.includes('Audio') || category.title.includes('Music') ? (
              <Link 
                to="/audio"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition-all bg-surface-800/90 hover:bg-surface-700 text-surface-100 border border-surface-700 hover:scale-[1.02]"
              >
                Learn More
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : category.title.includes('AI') || category.title.includes('Creative') ? (
              <Link 
                to="/ai-art"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl font-medium text-sm transition-all bg-surface-800/90 hover:bg-surface-700 text-surface-100 border border-surface-700 hover:scale-[1.02]"
              >
                Learn More
                <ArrowRight className="w-4 h-4" />
              </Link>
            ) : null}
          </div>
        </div>
      </div>

      <div className="w-full lg:w-2/3">
        <div className="grid sm:grid-cols-2 gap-6">
          {category.items.map((item, itemIdx) => (
            <motion.div 
              key={itemIdx} 
              initial={{ opacity: 0, scale: 0.95 }}
              whileInView={{ opacity: 1, scale: 1 }}
              viewport={{ margin: "-50px" }}
              transition={{ duration: 0.5, delay: itemIdx * 0.1 }}
              className="bg-surface-900 backdrop-blur-md p-6 rounded-2xl border border-surface-800 shadow-sm hover:border-surface-800 hover:scale-[1.02] hover:shadow-lg transition-all group"
            >
              <h3 className="font-medium text-surface-100 mb-2 flex items-start gap-2">
                <CheckCircle2 className={`w-5 h-5 shrink-0 ${category.color} mt-0.5 opacity-80 group-hover:opacity-100 transition-opacity`} />
                {item.name}
              </h3>
              <p className="text-sm text-surface-300 pl-7 font-light">{item.desc}</p>
            </motion.div>
          ))}
        </div>
      </div>
    </motion.section>
  );
}
