import React from 'react';
import { ConnectModal } from './ConnectModal';

interface ContactModalProps {
  isOpen: boolean;
  onClose: () => void;
  subject?: string;
}

export function ContactModal({ isOpen, onClose, subject = '' }: ContactModalProps) {
  const getPreselectedServices = () => {
    const s = subject.toLowerCase();
    if (
      s.includes('audio') ||
      s.includes('mixing') ||
      s.includes('mastering') ||
      s.includes('pro tools')
    ) {
      return ['Audio Engineering'];
    }
    if (
      s.includes('web') ||
      s.includes('software') ||
      s.includes('bcos') ||
      s.includes('platform')
    ) {
      return ['Website & Software Services'];
    }
    if (
      s.includes('ai') ||
      s.includes('creative') ||
      s.includes('visual')
    ) {
      return ['AI-Powered Creative Services'];
    }
    if (
      s.includes('tech') ||
      s.includes('consulting')
    ) {
      return ['Technology & Consulting'];
    }
    return [];
  };

  return (
    <ConnectModal
      isOpen={isOpen}
      onClose={onClose}
      initialInterestedServices={getPreselectedServices()}
      initialNotes={subject ? `Inquiry regarding: ${subject}` : ''}
    />
  );
}
