import { getAdminDb } from './utils/firebaseAdmin.js';
import { getBackendBranding } from './utils/brandingHelper.js';

export default async function handler(req: any, res: any) {
  let db: any = null;
  try {
    db = getAdminDb();
  } catch (e) {}

  const branding = await getBackendBranding(db);
  const businessName = branding.businessName;
  const shortName = branding.shortName;
  const legalName = branding.legalName;
  const businessTitle = process.env.BUSINESS_TITLE || branding.tagline || 'Digital Solutions & Services';
  const businessRole = process.env.BUSINESS_ROLE || 'Consultant';
  const businessPhone = branding.phoneFormatted || branding.phone;
  const businessEmail = branding.email;
  const businessWebsite = branding.originUrl;
  const businessAddress = branding.address.full;

  const businessPhoneClean = businessPhone.replace(/[^0-9+]/g, '');

  const noteLines = [
    `${shortName} - ${legalName}`,
    businessTitle,
    "",
    "Direct Contact:",
    businessPhone ? `Phone: ${businessPhone}` : '',
    businessEmail ? `Email: ${businessEmail}` : '',
    businessWebsite ? `Website: ${businessWebsite}` : '',
    "",
    businessAddress ? `Location: ${businessAddress}` : ''
  ].filter(Boolean);

  const noteEscaped = noteLines.join('\\n');

  const vcard = `BEGIN:VCARD
VERSION:3.0
N:;${shortName};;;
FN:${businessName}
ORG:${legalName}
TITLE:${businessTitle}
ROLE:${businessRole}
${businessPhoneClean ? `TEL;TYPE=CELL:${businessPhoneClean}` : ''}
${businessPhoneClean ? `TEL;TYPE=WORK:${businessPhoneClean}` : ''}
${businessEmail ? `EMAIL;TYPE=INTERNET;TYPE=WORK:${businessEmail}` : ''}
${businessWebsite ? `URL;TYPE=WORK:${businessWebsite}` : ''}
${businessAddress ? `ADR;TYPE=WORK:;;${businessAddress.replace(/,/g, ';')};United States` : ''}
NOTE:${noteEscaped}
END:VCARD`;

  const safeFilename = `${shortName.replace(/[^a-zA-Z0-9]/g, '_')}_Contact.vcf`;
  res.setHeader('Content-Type', 'text/vcard; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${safeFilename}"`);
  return res.status(200).send(vcard);
}
