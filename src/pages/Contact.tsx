import React, { useEffect } from 'react';
import { useSearchParams, useNavigate } from 'react-router-dom';
import { openConnectModal } from '../components/ConnectModal';
import { siteConfig } from '../siteConfig';
import { useDynamicBranding } from '../hooks/useDynamicBranding';

export function Contact() {
  const brand = useDynamicBranding();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    const subject = searchParams.get('subject') || '';
    const mode = searchParams.get('mode') || '';
    let services: string[] = [];
    const lower = (subject + ' ' + mode).toLowerCase();

    if (
      lower.includes('audio') ||
      lower.includes('mixing') ||
      lower.includes('mastering') ||
      lower.includes('pro tools')
    ) {
      services = ['Audio Engineering'];
    } else if (
      lower.includes('web') ||
      lower.includes('software') ||
      lower.includes('bcos') ||
      lower.includes('platform')
    ) {
      services = ['Website & Software Services'];
    } else if (
      lower.includes('ai') ||
      lower.includes('creative') ||
      lower.includes('visual')
    ) {
      services = ['AI-Powered Creative Services'];
    } else if (
      lower.includes('tech') ||
      lower.includes('consulting')
    ) {
      services = ['Technology & Consulting'];
    }

    navigate('/', { replace: true });
    setTimeout(() => {
      openConnectModal(services, subject ? `Inquiry: ${subject}` : '');
    }, 150);
  }, [navigate, searchParams]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-surface-950 text-surface-100">
      <div className="flex flex-col items-center gap-3">
        <div className="w-8 h-8 border-2 border-primary-500/30 border-t-primary-500 rounded-full animate-spin"></div>
        <p className="text-sm text-surface-400 font-mono">Opening Connect with {brand.name || siteConfig.name}...</p>
      </div>
    </div>
  );
}
