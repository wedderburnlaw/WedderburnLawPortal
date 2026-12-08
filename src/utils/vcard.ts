import { siteConfig } from '../siteConfig';
import type { DynamicBranding } from '../hooks/useDynamicBranding';

export const buildVCardContent = (brand?: Partial<DynamicBranding>) => {
  const name = brand?.name || siteConfig.name;
  const legalName = brand?.legalName || brand?.name || siteConfig.legalName;
  const tagline = brand?.tagline || siteConfig.tagline || '';
  const phone = brand?.phone || siteConfig.phone || '';
  const phoneDisplay = brand?.phoneFormatted || brand?.phone || siteConfig.phoneDisplay || phone;
  const email = brand?.email || siteConfig.email || '';
  const domain = brand?.domain || siteConfig.domain || (typeof window !== 'undefined' ? window.location.host : 'localhost');
  const websiteUrl = domain.startsWith('http') ? domain : `https://${domain}`;
  const cardUrl = `${websiteUrl}/card`;
  
  const street = brand?.address?.street || siteConfig.address?.street || '';
  const city = brand?.address?.city || siteConfig.address?.city || '';
  const state = brand?.address?.state || siteConfig.address?.state || '';
  const zip = brand?.address?.zip || siteConfig.address?.zip || '';
  const country = siteConfig.address?.country || 'USA';
  const fullAddress = brand?.address?.full || siteConfig.address?.full || (street ? `${street}, ${city}, ${state} ${zip}` : '');

  const noteLines = [
    `${name} - ${legalName}`,
    tagline ? `${tagline}` : '',
    '',
    'Direct Contact:',
    phoneDisplay ? `Phone: ${phoneDisplay}` : '',
    email ? `Email: ${email}` : '',
    websiteUrl ? `Website: ${websiteUrl}` : '',
    `Digital Card: ${cardUrl}`
  ];

  if (fullAddress) {
    noteLines.push(
      '',
      'Office Location:',
      fullAddress,
      `Bookings: ${websiteUrl}/booking`
    );
  }

  const noteEscaped = noteLines.filter(Boolean).join('\\n');

  const vcard = [
    'BEGIN:VCARD',
    'VERSION:3.0',
    `N:;${name};;;`,
    `FN:${name} - ${legalName}`,
    `ORG:${legalName}`,
    tagline ? `TITLE:${tagline}` : '',
    phone ? `TEL;TYPE=CELL:${phone}` : '',
    phone ? `TEL;TYPE=WORK:${phone}` : '',
    email ? `EMAIL;TYPE=INTERNET;TYPE=WORK:${email}` : '',
    websiteUrl ? `URL;TYPE=WORK:${websiteUrl}` : '',
    `URL:${cardUrl}`,
    (street || city) ? `ADR;TYPE=WORK:;;${street};${city};${state};${zip};${country}` : '',
    `NOTE:${noteEscaped}`,
    'END:VCARD'
  ].filter(Boolean).join('\n');

  return { name, vcard };
};

export const downloadVCard = async (brand?: Partial<DynamicBranding>) => {
  try {
    let base64Photo = '';
    const logoOrSelfie = brand?.logoUrl || siteConfig.selfie;
    if (logoOrSelfie) {
      try {
        const img = new Image();
        img.crossOrigin = 'Anonymous';
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        
        await new Promise((resolve, reject) => {
          img.onload = resolve;
          img.onerror = reject;
          img.src = logoOrSelfie;
        });
        
        const MAX_SIZE = 256;
        let width = img.width;
        let height = img.height;
        if (width > height) {
          if (width > MAX_SIZE) {
            height *= MAX_SIZE / width;
            width = MAX_SIZE;
          }
        } else {
          if (height > MAX_SIZE) {
            width *= MAX_SIZE / height;
            height = MAX_SIZE;
          }
        }
        
        canvas.width = width;
        canvas.height = height;
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
          base64Photo = dataUrl.split(',')[1];
        }
      } catch (e) {
        console.error('Error generating photo for vcard', e);
      }
    }

    const { name, vcard: rawVcard } = buildVCardContent(brand);
    const vcard = base64Photo 
      ? rawVcard.replace('END:VCARD', `PHOTO;ENCODING=b;TYPE=JPEG:${base64Photo}\nEND:VCARD`)
      : rawVcard;

    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    
    // 1. Try Web Share API with .vcf file (Supported on modern iOS 15+ and Android)
    if (navigator.canShare) {
      try {
        const file = new File([vcard], `${name}_Contact.vcf`, { type: 'text/vcard' });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: `${name} Contact`,
          });
          return;
        }
      } catch (shareError: any) {
        if (shareError.name === 'AbortError') return; // User canceled the share modal
        console.warn('Web Share failed, falling back to download:', shareError);
      }
    }

    // 2. For iOS when Web Share is unavailable, use /api/vcard endpoint
    if (isIOS) {
      window.location.href = '/api/vcard';
      return;
    }

    // 3. Fallback for Desktop and Android: create a blob download link
    const blob = new Blob([vcard], { type: 'text/vcard' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${name}_Contact.vcf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 100);
  } catch (error) {
    console.error('Failed to generate vCard', error);
  }
};

export const getVCardStringForQR = (brand?: Partial<DynamicBranding>) => {
  return buildVCardContent(brand).vcard;
};

export const getVCardData = () => {
  return '#'; // Dummy for hrefs where we intercept with onClick
};

