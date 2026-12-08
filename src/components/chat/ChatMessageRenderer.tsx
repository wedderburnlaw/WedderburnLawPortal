import React from 'react';
import { Calendar, UserPlus, ExternalLink, Phone, Mail, MessageSquare, ArrowRight } from 'lucide-react';
import { openBookingModal } from '../BookingModal';
import { openConnectModal } from '../ConnectModal';
import { siteConfig } from '../../siteConfig';

interface ChatMessageRendererProps {
  text: string;
  isUser?: boolean;
}

interface ActionButton {
  type: 'book' | 'connect' | 'call' | 'text' | 'email' | 'external';
  label: string;
  payload?: string;
  url?: string;
}

// Helper to contextually infer service category based on text content and visitor location
const inferService = (content: string): string => {
  const lower = content.toLowerCase();
  const path = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';

  // 1. Keyword checks in text
  if (
    lower.includes('audio') ||
    lower.includes('music') ||
    lower.includes('mix') ||
    lower.includes('master') ||
    lower.includes('studio') ||
    lower.includes('vocal') ||
    lower.includes('recording') ||
    lower.includes('track') ||
    lower.includes('sound')
  ) {
    return 'Audio Engineering';
  }

  if (
    lower.includes('ai creative') ||
    lower.includes('likeness') ||
    lower.includes('character') ||
    lower.includes('avatar') ||
    lower.includes('ai model') ||
    lower.includes('synthetic media')
  ) {
    return 'AI-Powered Creative Services';
  }

  if (
    lower.includes('website') ||
    lower.includes('software') ||
    lower.includes('web app') ||
    lower.includes('business core os') ||
    lower.includes('bcos') ||
    lower.includes('portal') ||
    lower.includes('crm') ||
    lower.includes('pos') ||
    lower.includes('nfc')
  ) {
    return 'Website & Software Services';
  }

  if (
    lower.includes('consulting') ||
    lower.includes('architecture') ||
    lower.includes('infrastructure') ||
    lower.includes('tech strategy')
  ) {
    return 'Technology & Consulting';
  }

  // 2. Check current window path if text is generic
  if (path.includes('/audio') || path.includes('/music')) {
    return 'Audio Engineering';
  }
  if (path.includes('/ai-creative') || path.includes('/creative')) {
    return 'AI-Powered Creative Services';
  }
  if (path.includes('/services') || path.includes('/demo') || path.includes('/software')) {
    return 'Website & Software Services';
  }
  if (path.includes('/consulting') || path.includes('/tech')) {
    return 'Technology & Consulting';
  }

  return '';
};

export const ChatMessageRenderer: React.FC<ChatMessageRendererProps> = ({ text, isUser = false }) => {
  if (!text) return null;

  // Extract action buttons from tags or known URLs
  const buttons: ActionButton[] = [];

  // Check for book action tags or booking links
  const bookTagMatch = text.match(/\[action:book(?:\s+service=["']([^"']+)["'])?\]/i);
  const hasBookingUrl = /https?:\/\/(?:www\.)?seventy1\.net\/booking|\/booking/i.test(text);
  const hasBookingPlaceholder = /\[Booking Link\]|\[Book Consultation\]/i.test(text);

  if (bookTagMatch || hasBookingUrl || hasBookingPlaceholder) {
    const serviceName = bookTagMatch?.[1] || inferService(text);
    buttons.push({
      type: 'book',
      label: serviceName ? `📅 Book ${serviceName}` : '📅 Book Free Consultation',
      payload: serviceName
    });
  }

  // Check for connect action tags or contact links
  const connectTagMatch = text.match(/\[action:connect(?:\s+service=["']([^"']+)["'])?\]/i);
  const hasConnectPlaceholder = /\[Connect\]/i.test(text);
  const hasContactUrl = /https?:\/\/(?:www\.)?seventy1\.net\/contact|\/contact/i.test(text);

  if (connectTagMatch || hasConnectPlaceholder || hasContactUrl) {
    const serviceName = connectTagMatch?.[1] || inferService(text);
    buttons.push({
      type: 'connect',
      label: serviceName ? `🤝 Connect for ${serviceName}` : `🤝 Connect with ${siteConfig.shortName || siteConfig.name || 'Us'}`,
      payload: serviceName
    });
  }

  // Check for direct telephone call action tag
  const callTagMatch = text.match(/\[action:call(?:\s+number=["']([^"']+)["'])?\]/i);
  if (callTagMatch) {
    const customNum = callTagMatch[1]?.trim();
    const targetPhone = customNum || siteConfig.phone;
    const displayPhone = customNum || siteConfig.phoneFormatted || siteConfig.phone;
    buttons.push({
      type: 'call',
      label: `📞 Call ${displayPhone}`,
      url: `tel:${targetPhone}`
    });
  }

  // Check for SMS text action tag (respects landline / isTextable status)
  const textTagMatch = text.match(/\[action:text(?:\s+number=["']([^"']+)["'])?\]/i);
  if (textTagMatch) {
    const customNum = textTagMatch[1]?.trim();
    const canText = customNum || (siteConfig as any).isTextable !== false || (siteConfig as any).smsPhone;
    if (canText) {
      const targetSms = customNum || (siteConfig as any).smsPhone || siteConfig.phone;
      const displaySms = customNum || (siteConfig as any).smsPhoneFormatted || siteConfig.phoneFormatted || siteConfig.phone;
      buttons.push({
        type: 'text',
        label: `💬 Text ${displaySms}`,
        url: `sms:${targetSms}`
      });
    }
  }

  // Check for email action tag
  const emailTagMatch = text.match(/\[action:email(?:\s+address=["']([^"']+)["'])?\]/i);
  if (emailTagMatch) {
    const customEmail = emailTagMatch[1]?.trim();
    const targetEmail = customEmail || siteConfig.email;
    buttons.push({
      type: 'email',
      label: `✉️ Email ${targetEmail}`,
      url: `mailto:${targetEmail}`
    });
  }

  // Clean raw tags and redundant bracketed text from visible narrative
  let cleanText = text
    .replace(/\[action:book(?:\s+service=["'][^"']+["'])?\]/gi, '')
    .replace(/\[action:connect(?:\s+service=["'][^"']+["'])?\]/gi, '')
    .replace(/\[action:call(?:\s+number=["'][^"']+["'])?\]/gi, '')
    .replace(/\[action:text(?:\s+number=["'][^"']+["'])?\]/gi, '')
    .replace(/\[action:email(?:\s+address=["'][^"']+["'])?\]/gi, '')
    .replace(/\[Booking Link\]/gi, '')
    .replace(/\[Book Consultation\]/gi, '')
    .replace(/\[Connect\]/gi, '')
    .trim();

  // Helper to parse inline markdown (bold, links, urls)
  const renderFormattedParagraph = (paragraph: string, pIdx: number) => {
    // URL regex
    const urlRegex = /(https?:\/\/[^\s<]+[^<.,:;"')\]\s])/g;
    const parts = paragraph.split(urlRegex);

    return (
      <p key={pIdx} className="leading-relaxed whitespace-pre-wrap">
        {parts.map((part, i) => {
          if (part.match(urlRegex)) {
            // Is it a booking link?
            if (/seventy1\.net\/booking|\/booking/i.test(part)) {
              const matchedSvc = inferService(paragraph) || inferService(text);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => openBookingModal(matchedSvc)}
                  className="inline-flex items-center gap-1 text-primary-400 hover:text-primary-300 font-bold underline cursor-pointer"
                >
                  {matchedSvc ? `Book ${matchedSvc}` : 'Book Appointment'} <ArrowRight className="w-3 h-3 inline" />
                </button>
              );
            }
            // Is it a contact link?
            if (/seventy1\.net\/contact|\/contact/i.test(part)) {
              const matchedSvc = inferService(paragraph) || inferService(text);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => openConnectModal(matchedSvc ? [matchedSvc] : [], matchedSvc ? `Inquiry from chat about ${matchedSvc}` : '')}
                  className="inline-flex items-center gap-1 text-primary-400 hover:text-primary-300 font-bold underline cursor-pointer"
                >
                  {matchedSvc ? `Inquire about ${matchedSvc}` : 'Contact Page'} <ArrowRight className="w-3 h-3 inline" />
                </button>
              );
            }

            return (
              <a
                key={i}
                href={part}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-primary-400 hover:text-primary-300 underline font-medium break-all"
              >
                {part}
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            );
          }

          // Render bold text (**bold**)
          const boldParts = part.split(/(\*\*[^*]+\*\*)/g);
          return boldParts.map((bPart, bIdx) => {
            if (bPart.startsWith('**') && bPart.endsWith('**')) {
              return <strong key={bIdx} className="font-bold text-surface-100">{bPart.slice(2, -2)}</strong>;
            }
            return bPart;
          });
        })}
      </p>
    );
  };

  const paragraphs = cleanText.split('\n\n').filter(Boolean);

  return (
    <div className="space-y-2">
      {paragraphs.map((p, idx) => renderFormattedParagraph(p, idx))}

      {/* Action Buttons Container */}
      {!isUser && buttons.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-surface-700/50 mt-2">
          {buttons.map((btn, bIdx) => {
            if (btn.type === 'book') {
              return (
                <button
                  key={bIdx}
                  type="button"
                  onClick={() => openBookingModal(btn.payload)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary-500 hover:bg-primary-400 text-surface-950 font-bold text-xs rounded-xl shadow-md shadow-primary-500/20 transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Calendar className="w-3.5 h-3.5" />
                  <span>{btn.label}</span>
                </button>
              );
            }
            if (btn.type === 'connect') {
              return (
                <button
                  key={bIdx}
                  type="button"
                  onClick={() => openConnectModal(btn.payload ? [btn.payload] : [], btn.payload ? `Inquiry from chat about ${btn.payload}` : '')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-surface-800 hover:bg-surface-700 text-surface-100 font-semibold text-xs rounded-xl border border-surface-600 shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                  <UserPlus className="w-3.5 h-3.5 text-primary-400" />
                  <span>{btn.label}</span>
                </button>
              );
            }
            if (btn.type === 'call') {
              return (
                <a
                  key={bIdx}
                  href={btn.url}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border border-emerald-500/40 font-bold text-xs rounded-xl shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-400" />
                  <span>{btn.label}</span>
                </a>
              );
            }
            if (btn.type === 'text') {
              return (
                <a
                  key={bIdx}
                  href={btn.url}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-500/20 hover:bg-sky-500/30 text-sky-300 border border-sky-500/40 font-bold text-xs rounded-xl shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                  <MessageSquare className="w-3.5 h-3.5 text-sky-400" />
                  <span>{btn.label}</span>
                </a>
              );
            }
            if (btn.type === 'email') {
              return (
                <a
                  key={bIdx}
                  href={btn.url}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 font-bold text-xs rounded-xl shadow-sm transition-all hover:scale-[1.02] active:scale-[0.98]"
                >
                  <Mail className="w-3.5 h-3.5 text-amber-400" />
                  <span>{btn.label}</span>
                </a>
              );
            }
            return null;
          })}
        </div>
      )}
    </div>
  );
};
