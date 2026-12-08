import React, { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { siteConfig } from '../siteConfig';
import { useDynamicBranding } from '../hooks/useDynamicBranding';
import { openConnectModal } from '../components/ConnectModal';
import { openBookingModal } from '../components/BookingModal';
import { ServicesHeroView } from '../views/services/ServicesHeroView';
import { ServicesCategorySection, ServiceCategory } from '../views/services/ServicesCategorySection';
import { ServicesCtaSection } from '../views/services/ServicesCtaSection';

export const categories: ServiceCategory[] = siteConfig.serviceCategories as ServiceCategory[];

export function Services() {
  const brand = useDynamicBranding();
  const location = useLocation();

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  useEffect(() => {
    if (location.hash) {
      const id = location.hash.replace('#', '');
      const scrollToElement = () => {
        const element = document.getElementById(id);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return true;
        }
        return false;
      };

      if (!scrollToElement()) {
        const t1 = setTimeout(scrollToElement, 150);
        const t2 = setTimeout(scrollToElement, 350);
        return () => {
          clearTimeout(t1);
          clearTimeout(t2);
        };
      }
    } else {
      window.scrollTo(0, 0);
    }
  }, [location]);

  return (
    <main className="max-w-6xl mx-auto px-6 py-12 md:py-16 relative">
      <ServicesHeroView />

      <div className="space-y-24 relative z-10">
        {categories.map((category, idx) => (
          <ServicesCategorySection
            key={idx}
            category={category}
            index={idx}
            onInquire={(title) => openBookingModal(title)}
          />
        ))}
      </div>

      <ServicesCtaSection
        businessName={brand.name || siteConfig.name}
        phone={brand.phone || siteConfig.phone}
        phoneFormatted={brand.phoneFormatted || siteConfig.phoneFormatted}
        address={brand.address || siteConfig.address}
        onConnect={() => openConnectModal()}
        onRequestMeeting={() => openBookingModal()}
        onCopyToClipboard={copyToClipboard}
      />
    </main>
  );
}
