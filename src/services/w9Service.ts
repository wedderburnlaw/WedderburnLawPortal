import { PDFDocument, rgb, StandardFonts } from 'pdf-lib';

export interface TaxSettings {
  legalName?: string;
  businessName?: string;
  taxClassification?: 'individual' | 'c_corp' | 's_corp' | 'partnership' | 'llc' | 'other';
  address?: string;
  cityStateZip?: string;
  ein?: string;
  ssn?: string;
  signeeName?: string;
  signeeTitle?: string;
  signedDate?: string;
}

export async function generateW9PdfBlob(config: TaxSettings): Promise<Blob> {
  let existingPdfBytes: ArrayBuffer;
  try {
    const res = await fetch('/docs/fw9_template.pdf');
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    existingPdfBytes = await res.arrayBuffer();
  } catch (err) {
    console.warn("Could not load /docs/fw9_template.pdf, falling back to programmatic PDF:", err);
    const fallbackDoc = await PDFDocument.create();
    const page = fallbackDoc.addPage([612, 792]);
    const fontBold = await fallbackDoc.embedFont(StandardFonts.HelveticaBold);
    const fontRegular = await fallbackDoc.embedFont(StandardFonts.Helvetica);
    const fontScript = await fallbackDoc.embedFont(StandardFonts.TimesRomanItalic);

    page.drawText("FORM W-9 (CERTIFIED SUBSTITUTE)", { x: 50, y: 740, size: 16, font: fontBold });
    page.drawText("Request for Taxpayer Identification Number and Certification", { x: 50, y: 720, size: 10, font: fontRegular });
    page.drawText(`1. Name (as shown on tax return): ${config.legalName || 'N/A'}`, { x: 50, y: 680, size: 11, font: fontRegular });
    page.drawText(`2. Business name/disregarded entity: ${config.businessName || 'N/A'}`, { x: 50, y: 650, size: 11, font: fontRegular });
    page.drawText(`3. Federal Tax Classification: ${config.taxClassification || 'LLC'}`, { x: 50, y: 620, size: 11, font: fontRegular });
    page.drawText(`5. Address: ${config.address || 'N/A'}`, { x: 50, y: 590, size: 11, font: fontRegular });
    page.drawText(`6. City, State, ZIP: ${config.cityStateZip || 'N/A'}`, { x: 50, y: 560, size: 11, font: fontRegular });
    page.drawText(`Part I - Taxpayer Identification Number (EIN): ${config.ein || 'On File'}`, { x: 50, y: 520, size: 12, font: fontBold });
    page.drawText("Part II - Certification: Under penalties of perjury, I certify that the number shown on this form is my correct TIN.", { x: 50, y: 470, size: 9, font: fontRegular });
    page.drawText(`Authorized Signature: ${config.signeeName || config.legalName || 'Authorized Signatory'}`, { x: 50, y: 420, size: 13, font: fontScript, color: rgb(0.05, 0.15, 0.45) });
    page.drawText(`Date: ${config.signedDate || new Date().toLocaleDateString('en-US')}`, { x: 350, y: 420, size: 10, font: fontRegular });

    const fallbackBytes = await fallbackDoc.save();
    return new Blob([fallbackBytes], { type: 'application/pdf' });
  }

  const pdfDoc = await PDFDocument.load(existingPdfBytes);
  const form = pdfDoc.getForm();

  if (config.legalName) {
    try { form.getTextField('topmostSubform[0].Page1[0].f1_01[0]').setText(config.legalName); } catch (e) {}
  }
  if (config.businessName) {
    try { form.getTextField('topmostSubform[0].Page1[0].f1_02[0]').setText(config.businessName); } catch (e) {}
  }

  // Tax classification checkbox
  try {
    const classification = (config.taxClassification || 'individual').toLowerCase();
    if (classification.includes('individual') || classification.includes('sole') || classification.includes('single')) {
      form.getCheckBox('topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[0]').check();
    } else if (classification.includes('c_corp') || classification === 'c corporation') {
      form.getCheckBox('topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[1]').check();
    } else if (classification.includes('s_corp') || classification === 's corporation') {
      form.getCheckBox('topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[2]').check();
    } else if (classification.includes('partnership')) {
      form.getCheckBox('topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[3]').check();
    } else {
      form.getCheckBox('topmostSubform[0].Page1[0].Boxes3a-b_ReadOrder[0].c1_1[0]').check();
    }
  } catch (e) {}

  if (config.address) {
    try { form.getTextField('topmostSubform[0].Page1[0].Address_ReadOrder[0].f1_07[0]').setText(config.address); } catch (e) {}
  }
  if (config.cityStateZip) {
    try { form.getTextField('topmostSubform[0].Page1[0].Address_ReadOrder[0].f1_08[0]').setText(config.cityStateZip); } catch (e) {}
  }

  if (config.ein) {
    const clean = config.ein.replace(/[^0-9]/g, '');
    if (clean.length >= 2) {
      try { form.getTextField('topmostSubform[0].Page1[0].f1_14[0]').setText(clean.slice(0, 2)); } catch (e) {}
      try { form.getTextField('topmostSubform[0].Page1[0].f1_15[0]').setText(clean.slice(2, 9)); } catch (e) {}
    }
  } else if (config.ssn) {
    const clean = config.ssn.replace(/[^0-9]/g, '');
    if (clean.length >= 9) {
      try { form.getTextField('topmostSubform[0].Page1[0].f1_11[0]').setText(clean.slice(0, 3)); } catch (e) {}
      try { form.getTextField('topmostSubform[0].Page1[0].f1_12[0]').setText(clean.slice(3, 5)); } catch (e) {}
      try { form.getTextField('topmostSubform[0].Page1[0].f1_13[0]').setText(clean.slice(5, 9)); } catch (e) {}
    }
  }

  const page = pdfDoc.getPages()[0];
  const fontScript = await pdfDoc.embedFont(StandardFonts.TimesRomanItalic);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const signDate = config.signedDate || new Date().toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });

  if (config.signeeName || config.legalName) {
    page.drawText(config.signeeName || config.legalName || '', {
      x: 130,
      y: 229,
      size: 13,
      font: fontScript,
      color: rgb(0.05, 0.15, 0.45)
    });
  }

  page.drawText(signDate, {
    x: 435,
    y: 229,
    size: 10,
    font: fontRegular,
    color: rgb(0.1, 0.1, 0.1)
  });

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes], { type: 'application/pdf' });
}

export async function downloadW9Pdf(config: TaxSettings, filename?: string) {
  const blob = await generateW9PdfBlob(config);
  const defaultBase = config.businessName || config.legalName || 'Vendor';
  const cleanName = filename || `${defaultBase.replace(/[^a-zA-Z0-9]/g, '_')}_W9.pdf`;
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = cleanName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
