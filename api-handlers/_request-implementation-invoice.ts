import { getAdminDb } from './utils/firebaseAdmin.js';
import { sendSmsWithDetails } from './utils/smsHelper.js';
import nodemailer from 'nodemailer';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const {
      firstName,
      lastName,
      companyName,
      phone,
      email,
      preferredContactMethod,
      technicalNeeds,
      selectedModules,
      existingServices,
      timeline,
      notes,
      items: customItems,
      title: customTitle
    } = req.body || {};

    const cleanFirstName = (firstName || '').trim();
    const cleanLastName = (lastName || '').trim();
    const cleanCompany = (companyName || '').trim();
    const cleanEmail = (email || '').trim().toLowerCase();
    const cleanPhone = (phone || '').trim();
    const cleanPreferredMethod = (preferredContactMethod || 'email').trim();
    const cleanTechnicalNeeds = (technicalNeeds || '').trim();
    const modulesList: string[] = Array.isArray(selectedModules) ? selectedModules.filter(Boolean) : [];
    const existingServicesList: string[] = Array.isArray(existingServices) ? existingServices.filter(Boolean) : [];
    const cleanTimeline = (timeline || 'flexible').trim();
    const cleanNotes = (notes || '').trim();
    const cleanCustomTitle = (customTitle || '').trim();
    const validCustomItems: any[] = Array.isArray(customItems) ? customItems.filter(i => i && typeof i === 'object') : [];

    if (!cleanFirstName) {
      return res.status(400).json({ error: 'First name is required.' });
    }

    if (!cleanEmail && !cleanPhone) {
      return res.status(400).json({ error: 'Please provide either a phone number or an email address.' });
    }

    const db = getAdminDb();
    if (!db) {
      return res.status(500).json({ error: 'Database not initialized' });
    }

    const fullName = `${cleanFirstName} ${cleanLastName}`.trim();
    const customerId = cleanEmail
      ? cleanEmail
      : cleanPhone
      ? `phone_${cleanPhone.replace(/[^0-9]/g, '')}`
      : `lead_${Date.now()}`;

    const customerRef = db.collection('pos_customers').doc(customerId);
    const existingSnap = await customerRef.get();
    const existingData = existingSnap.exists ? existingSnap.data() : {};

    const leadTags = Array.from(
      new Set([
        ...(existingData?.tags || []),
        'Implementation Invoice Request',
        'BCOS Lead',
        ...existingServicesList.map(s => `Has ${s}`),
        ...modulesList.slice(0, 10)
      ])
    );

    const customerData: any = {
      firstName: cleanFirstName,
      lastName: cleanLastName,
      companyName: cleanCompany || existingData?.companyName || '',
      updatedAt: new Date(),
      leadType: 'implementation_invoice',
      source: 'platform_invoice_request',
      isLead: true,
      lifecycleStatus: 'lead',
      interestedServices: ['Website & Software Services', 'Business Core OS'],
      technicalNeeds: cleanTechnicalNeeds,
      selectedBcosModules: modulesList,
      existingServices: existingServicesList,
      hasGoogleAccount: existingServicesList.includes('Google Account'),
      hasStripeAccount: existingServicesList.includes('Stripe'),
      targetTimeline: cleanTimeline,
      preferredContactMethod: cleanPreferredMethod,
      tags: leadTags
    };

    if (cleanEmail) {
      customerData.email = cleanEmail;
      customerData.emailOptIn = true;
    }

    if (cleanPhone) {
      customerData.phone = cleanPhone;
      customerData.smsOptIn = true;
    }

    const logDetails = [`[${new Date().toLocaleDateString()} Invoice Request]: Company: ${cleanCompany || 'N/A'}`];
    if (cleanTechnicalNeeds) logDetails.push(`Needs: "${cleanTechnicalNeeds}"`);
    if (modulesList.length > 0) logDetails.push(`Modules: ${modulesList.join(', ')}`);
    if (existingServicesList.length > 0) logDetails.push(`Existing Services: ${existingServicesList.join(', ')}`);
    logDetails.push(`Timeline: ${cleanTimeline}`);
    if (cleanNotes) logDetails.push(`Notes: ${cleanNotes}`);
    const logEntry = logDetails.join(' | ');

    customerData.notes = existingData?.notes
      ? `${existingData.notes}\n${logEntry}`
      : logEntry;

    if (!existingSnap.exists) {
      customerData.createdAt = new Date();
      customerData.totalSpent = 0;
      customerData.loyaltyPoints = 0;
    }

    await customerRef.set(customerData, { merge: true });

    // Master catalog with consolidated clean names, pricing, and dependency requirements
    const BCOS_PRICES: Record<string, { price: number; name: string; requiresCloud?: boolean; requiresCrm?: boolean }> = {
      // ─── Group 1: Foundations & Architecture (2) ─────────────────
      'Discovery, Needs Analysis, Digital Asset Intake & Brand Integration': {
        price: 195,
        name: 'Discovery, Needs Analysis, Digital Asset Intake & Brand Integration',
        requiresCloud: false
      },
      'bcos-foundation': {
        price: 195,
        name: 'Discovery, Needs Analysis, Digital Asset Intake & Brand Integration',
        requiresCloud: false
      },
      'Sovereign Cloud Data Infrastructure & Server Configuration': {
        price: 75,
        name: 'Sovereign Cloud Data Infrastructure & Server Configuration',
        requiresCloud: false
      },
      'bcos-cloud-infra': {
        price: 75,
        name: 'Sovereign Cloud Data Infrastructure & Server Configuration',
        requiresCloud: false
      },

      // ─── Group 2: Operational Business Modules (8) ──────────────
      'CRM & Customer Portal Module': { price: 250, name: 'CRM & Customer Portal Module', requiresCloud: true },
      'bcos-crm': { price: 250, name: 'CRM & Customer Portal Module', requiresCloud: true },
      
      'POS, Financial & Unified Payments Module': { price: 200, name: 'POS, Financial & Unified Payments Module', requiresCloud: true },
      'bcos-pos': { price: 200, name: 'POS, Financial & Unified Payments Module', requiresCloud: true },
      
      'Inventory & Fulfillment Module': { price: 200, name: 'Inventory & Fulfillment Module', requiresCloud: true },
      'bcos-inventory': { price: 200, name: 'Inventory & Fulfillment Module', requiresCloud: true },
      
      'Booking & Event Management Module': { price: 150, name: 'Booking & Event Management Module', requiresCloud: true, requiresCrm: true },
      'bcos-booking': { price: 150, name: 'Booking & Event Management Module', requiresCloud: true, requiresCrm: true },
      
      'Driver Dispatch & Delivery Module': { price: 200, name: 'Driver Dispatch & Delivery Module', requiresCloud: true, requiresCrm: true },
      'bcos-dispatch': { price: 200, name: 'Driver Dispatch & Delivery Module', requiresCloud: true, requiresCrm: true },
      
      'Employee Timeclock & Payroll Module': { price: 125, name: 'Employee Timeclock & Payroll Module', requiresCloud: true },
      'bcos-timeclock': { price: 125, name: 'Employee Timeclock & Payroll Module', requiresCloud: true },
      
      'Subscriptions & Recurring Revenue Module': { price: 150, name: 'Subscriptions & Recurring Revenue Module', requiresCloud: true, requiresCrm: true },
      'bcos-subscriptions': { price: 150, name: 'Subscriptions & Recurring Revenue Module', requiresCloud: true, requiresCrm: true },
      
      'Marketing Automation (Email/SMS/Chat) Module': { price: 125, name: 'Marketing Automation (Email/SMS/Chat) Module', requiresCloud: true, requiresCrm: true },
      'bcos-marketing': { price: 125, name: 'Marketing Automation (Email/SMS/Chat) Module', requiresCloud: true, requiresCrm: true },

      // Legacy backward compatibility mappings to consolidated modules
      'Customer CRM & Loyalty Records': { price: 250, name: 'CRM & Customer Portal Module', requiresCloud: true },
      'Point of Sale (POS) & Tap to Pay': { price: 200, name: 'POS, Financial & Unified Payments Module', requiresCloud: true },
      'Inventory & Barcode Scanning': { price: 200, name: 'Inventory & Fulfillment Module', requiresCloud: true },
      'Invoicing & Digital Estimates': { price: 150, name: 'Subscriptions & Recurring Revenue Module', requiresCloud: true, requiresCrm: true },
      'Recurring Memberships & Subscriptions': { price: 150, name: 'Subscriptions & Recurring Revenue Module', requiresCloud: true, requiresCrm: true },
      'Employee Timeclock & Timesheets': { price: 125, name: 'Employee Timeclock & Payroll Module', requiresCloud: true },
      'Payroll & Hourly Shift Reports': { price: 125, name: 'Employee Timeclock & Payroll Module', requiresCloud: true },
      'Live Deliveries & Driver Dispatch': { price: 200, name: 'Driver Dispatch & Delivery Module', requiresCloud: true, requiresCrm: true },
      'Event Ticketing & Door QR Scanner': { price: 150, name: 'Booking & Event Management Module', requiresCloud: true, requiresCrm: true },
      'Automated SMS & Email Blasts': { price: 125, name: 'Marketing Automation (Email/SMS/Chat) Module', requiresCloud: true, requiresCrm: true },
      'Private Sovereign Data Vault': { price: 75, name: 'Sovereign Cloud Data Infrastructure & Server Configuration' },
      'bcos-cloud-vault': { price: 75, name: 'Sovereign Cloud Data Infrastructure & Server Configuration' },
      'Domain, SSL & Server Configuration': { price: 75, name: 'Sovereign Cloud Data Infrastructure & Server Configuration' },
      'bcos-config': { price: 75, name: 'Sovereign Cloud Data Infrastructure & Server Configuration' },
    };

    // Enforce prerequisite rules:
    // 1. Sovereign Cloud Data Infrastructure is required for any operational module (CRM, POS, Inventory, etc.)
    const resolvedModules = [...modulesList];
    const needsCloud = resolvedModules.some(m => {
      const match = Object.entries(BCOS_PRICES).find(([key, val]) =>
        key.toLowerCase() === m.toLowerCase() || val.name.toLowerCase() === m.toLowerCase()
      );
      return match && match[1].requiresCloud;
    });

    const hasCloud = resolvedModules.some(m =>
      m.toLowerCase().includes('cloud') ||
      m.toLowerCase().includes('sovereign') ||
      m.toLowerCase() === 'bcos-cloud-infra' ||
      m.toLowerCase() === 'bcos-cloud-vault'
    );

    if (needsCloud && !hasCloud) {
      resolvedModules.unshift('Sovereign Cloud Data Infrastructure & Server Configuration');
    }

    // 2. Customer CRM is required for Booking, Dispatch, Subscriptions, and Marketing modules
    const needsCrm = resolvedModules.some(m => {
      const match = Object.entries(BCOS_PRICES).find(([key, val]) =>
        key.toLowerCase() === m.toLowerCase() || val.name.toLowerCase() === m.toLowerCase()
      );
      return match && match[1].requiresCrm;
    });

    const hasCrm = resolvedModules.some(m =>
      m.toLowerCase().includes('crm') || m.toLowerCase() === 'bcos-crm'
    );

    if (needsCrm && !hasCrm) {
      resolvedModules.push('CRM & Customer Portal Module');
    }

    // Build clean itemized invoice line items strictly from requested capabilities or store products
    const invoiceItems: any[] = [];
    let invoiceSubtotal = 0;
    const addedModules = new Set<string>();

    if (validCustomItems.length > 0) {
      for (const item of validCustomItems) {
        const itemDesc = (item.description || item.name || 'Store Item').trim();
        const itemQty = Number(item.quantity) || 1;
        const itemPrice = Number(item.unitPrice ?? item.price ?? 0);
        const itemTotal = Number(item.total ?? (itemQty * itemPrice));
        invoiceItems.push({
          description: itemDesc,
          quantity: itemQty,
          unitPrice: itemPrice,
          total: itemTotal
        });
        invoiceSubtotal += itemTotal;
      }
    } else {
      for (const mod of resolvedModules) {
        const match = Object.entries(BCOS_PRICES).find(([key, val]) =>
          key.toLowerCase() === mod.toLowerCase() || val.name.toLowerCase() === mod.toLowerCase()
        );

        const cleanName = match ? match[1].name : mod.replace(/^bcos[-_]/i, '').replace(/_/g, ' ');
        const price = match ? match[1].price : 40;

        if (addedModules.has(cleanName)) continue;
        addedModules.add(cleanName);

        invoiceItems.push({
          description: cleanName,
          quantity: 1,
          unitPrice: price,
          total: price
        });
        invoiceSubtotal += price;
      }

      if (invoiceItems.length === 0) {
        invoiceItems.push({
          description: cleanTechnicalNeeds ? `Custom Scope: ${cleanTechnicalNeeds.slice(0, 60)}` : 'Custom Business Core OS Implementation (Under Review)',
          quantity: 1,
          unitPrice: 0,
          total: 0
        });
      }

      // Turnkey Sovereign Package Savings Cap ($1,250.00 max) only for BCOS bundle
      if (invoiceSubtotal > 1250) {
        const discount = invoiceSubtotal - 1250;
        invoiceItems.push({
          description: 'Turnkey Sovereign Package Savings Cap',
          quantity: 1,
          unitPrice: -discount,
          total: -discount
        });
        invoiceSubtotal = 1250;
      }
    }

    const depositAmount = Math.round(invoiceSubtotal * 0.5);
    const estimateNum = validCustomItems.length > 0
      ? `EST-QUOTE-${Math.floor(100000 + Math.random() * 900000)}`
      : `EST-BCOS-${Math.floor(100000 + Math.random() * 900000)}`;

    const dueDate = new Date();
    dueDate.setDate(dueDate.getDate() + 14);

    // Create draft estimate doc in 'invoices' collection for admin review and drafting
    const invoiceDocRef = await db.collection('invoices').add({
      invoiceNumber: estimateNum,
      title: cleanCustomTitle || (validCustomItems.length > 0 ? 'Custom Scope & Product Quote' : 'Business Core OS Implementation'),
      type: 'estimate',
      clientName: fullName,
      clientEmail: cleanEmail,
      clientPhone: cleanPhone,
      status: 'draft',
      items: invoiceItems,
      subtotal: invoiceSubtotal,
      tax: 0,
      depositAmount,
      totalAmount: invoiceSubtotal,
      paidAmount: 0,
      notes: validCustomItems.length > 0
        ? `Draft Scope & Product Quote (In Review).\nClient Notes: ${cleanNotes || 'None'}\nTimeline: ${cleanTimeline}`
        : `Draft Scope & Implementation Estimate (In Review).\nTerms: 50% Mobilization Deposit due upon official invoice approval. Final balance due upon deployment and client sign-off.\nClient Notes: ${cleanNotes || 'None'}`,
      locationId: 'main_store',
      createdAt: new Date(),
      updatedAt: new Date(),
      history: [
        {
          action: 'draft_created',
          timestamp: new Date().toISOString(),
          notes: 'Initial scope estimate draft created via client inquiry'
        }
      ]
    });

    const invoiceId = invoiceDocRef.id;

    // Update pos_customers with recent activity timestamp & tags
    await customerRef.set({
      lastInvoiceDate: new Date(),
      lastPurchaseDate: new Date(),
      updatedAt: new Date(),
      hasActiveInvoice: true,
      tags: Array.from(new Set([...leadTags, 'Estimate Pending']))
    }, { merge: true });

    // Store dedicated record in implementation_requests for quick administrative access
    const requestId = `inv_req_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    await db.collection('implementation_requests').doc(requestId).set({
      id: requestId,
      customerId,
      invoiceId,
      invoiceNumber: estimateNum,
      totalAmount: invoiceSubtotal,
      depositAmount,
      fullName,
      firstName: cleanFirstName,
      lastName: cleanLastName,
      companyName: cleanCompany,
      email: cleanEmail,
      phone: cleanPhone,
      preferredContactMethod: cleanPreferredMethod,
      technicalNeeds: cleanTechnicalNeeds,
      selectedModules: modulesList,
      modulesCount: modulesList.length,
      existingServices: existingServicesList,
      timeline: cleanTimeline,
      notes: cleanNotes,
      status: 'draft_prepared',
      createdAt: new Date()
    });

    // Business details
    let businessName = process.env.BUSINESS_NAME || process.env.SITE_NAME || '71 - Seventy One Services LLC';
    let businessEmail = process.env.BUSINESS_EMAIL || process.env.VITE_CONTACT_EMAIL || process.env.EMAIL_USER || 'admin@seventy1.net';
    let businessPhone = process.env.BUSINESS_PHONE || '+1 (971) 771-1710';
    let businessWebsite = process.env.BUSINESS_WEBSITE || 'https://www.Seventy1.net';

    try {
      const generalSnap = await db.collection('settings').doc('general').get();
      if (generalSnap.exists) {
        const g = generalSnap.data();
        if (g?.businessName) businessName = g.businessName;
        if (g?.email) businessEmail = g.email;
        if (g?.phone) businessPhone = g.phone;
        if (g?.website) businessWebsite = g.website;
      }
    } catch (e) {
      // Continue with defaults
    }

    // Nodemailer Setup
    const smtpUser = process.env.SMTP_USER || process.env.EMAIL_USER;
    const smtpPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
    const ownerEmail = process.env.NOTIFICATION_EMAIL || businessEmail;

    let transporter: any = null;
    if (smtpUser && smtpPass) {
      transporter = nodemailer.createTransport({
        service: 'gmail',
        auth: {
          user: smtpUser,
          pass: smtpPass
        }
      });
    }

    const ownerModulesHtml = modulesList.length > 0
      ? `<ol style="margin: 8px 0; padding-left: 20px; line-height: 1.6;">${modulesList.map(m => `<li><strong>${m}</strong> ($${(BCOS_PRICES[m]?.price || 40)}.00)</li>`).join('')}</ol>`
      : '<p><em>Custom Scope / Exploratory (No specific modules pre-selected)</em></p>';

    const clientModulesHtml = modulesList.length > 0
      ? `<ul style="margin: 8px 0; padding-left: 20px; line-height: 1.6; color: #334155;">${modulesList.map(m => `<li><strong>${m}</strong></li>`).join('')}</ul>`
      : '<p><em>Custom Scope / Exploratory (No specific modules pre-selected)</em></p>';

    const termsLink = `${businessWebsite}/terms`;
    const privacyLink = `${businessWebsite}/terms#privacy`;

    // 1. Email notification to business owner with draft details
    if (transporter && ownerEmail) {
      try {
        const leadVcard = `BEGIN:VCARD
VERSION:3.0
N:${cleanLastName};${cleanFirstName};;;
FN:${fullName}
${cleanCompany ? `ORG:${cleanCompany}` : ''}
${cleanPhone ? `TEL;type=CELL:${cleanPhone}` : ''}
${cleanEmail ? `EMAIL:${cleanEmail}` : ''}
${cleanNotes ? `NOTE:${cleanNotes.replace(/\n/g, ' ')}` : ''}
END:VCARD`;

        const ownerMailOptions = {
          from: `"${businessName} Invoicing" <${smtpUser}>`,
          to: [ownerEmail],
          subject: `📋 New Scope Request — Draft Estimate #${estimateNum}: ${cleanCompany ? `${cleanCompany} (${fullName})` : fullName}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b;">
              <h2 style="color: #0f172a; border-bottom: 2px solid #e2e8f0; padding-bottom: 8px;">
                📋 New Scope Request (Draft Estimate #${estimateNum})
              </h2>
              <p style="background-color: #fef3c7; color: #92400e; padding: 10px 14px; border-radius: 8px; font-size: 13px; font-weight: 600;">
                ⏳ This has been saved as a <strong>DRAFT</strong> in your Invoicing dashboard. You can review, adjust pricing, and send the official invoice when you're ready.
              </p>
              <table style="width: 100%; border-collapse: collapse; margin-top: 12px;">
                <tr><td style="padding: 6px 0; width: 140px; color: #64748b; font-weight: bold;">Client Name:</td><td><strong>${fullName}</strong></td></tr>
                ${cleanCompany ? `<tr><td style="padding: 6px 0; color: #64748b; font-weight: bold;">Company:</td><td><strong>${cleanCompany}</strong></td></tr>` : ''}
                <tr><td style="padding: 6px 0; color: #64748b; font-weight: bold;">Email:</td><td><a href="mailto:${cleanEmail}">${cleanEmail || 'N/A'}</a></td></tr>
                <tr><td style="padding: 6px 0; color: #64748b; font-weight: bold;">Phone:</td><td><a href="tel:${cleanPhone}">${cleanPhone || 'N/A'}</a></td></tr>
                <tr><td style="padding: 6px 0; color: #64748b; font-weight: bold;">Estimated Total:</td><td><strong style="color: #059669; font-size: 16px;">$${invoiceSubtotal.toFixed(2)}</strong></td></tr>
                <tr><td style="padding: 6px 0; color: #64748b; font-weight: bold;">Target Timeline:</td><td>${cleanTimeline}</td></tr>
                <tr><td style="padding: 6px 0; color: #64748b; font-weight: bold;">Existing Accounts:</td><td><strong>${existingServicesList.length > 0 ? existingServicesList.join(', ') : 'None specified'}</strong></td></tr>
              </table>

              ${cleanTechnicalNeeds ? `
              <div style="margin-top: 20px; padding: 16px; background-color: #f0fdf4; border-radius: 12px; border: 1px solid #bbf7d0;">
                <h3 style="margin-top: 0; color: #166534; font-size: 15px;">Client's Described Technical Needs:</h3>
                <p style="margin: 0; white-space: pre-wrap; color: #14532d; font-size: 14px; line-height: 1.6;">${cleanTechnicalNeeds}</p>
              </div>` : ''}

              ${validCustomItems.length > 0 ? `
              <div style="margin-top: 16px; padding: 16px; background-color: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0;">
                <h3 style="margin-top: 0; color: #0f172a; font-size: 15px;">Requested Items / Scope (${validCustomItems.length}):</h3>
                <ul style="margin: 8px 0; padding-left: 20px; line-height: 1.6;">
                  ${validCustomItems.map(i => `<li><strong>${i.description || i.name}</strong> (Qty: ${i.quantity || 1} &bull; $${(Number(i.unitPrice ?? i.price ?? 0)).toFixed(2)})</li>`).join('')}
                </ul>
              </div>` : (modulesList.length > 0 ? `
              <div style="margin-top: 16px; padding: 16px; background-color: #f8fafc; border-radius: 12px; border: 1px solid #e2e8f0;">
                <h3 style="margin-top: 0; color: #0f172a; font-size: 15px;">Selected Operational Scope (${modulesList.length} Modules):</h3>
                ${ownerModulesHtml}
              </div>` : '')}

              ${cleanNotes ? `
              <div style="margin-top: 16px; padding: 16px; background-color: #fffbeb; border-radius: 12px; border: 1px solid #fef3c7;">
                <h4 style="margin-top: 0; color: #92400e;">Client Workflow & Notes:</h4>
                <p style="margin: 0; white-space: pre-wrap; color: #78350f;">${cleanNotes}</p>
              </div>` : ''}

              <div style="margin-top: 24px; padding-top: 16px; border-top: 1px solid #e2e8f0; font-size: 13px; color: #64748b;">
                <p>To review and edit: Open <strong>Dashboard &gt; Invoicing</strong>, click <strong>Edit</strong> on #${estimateNum}, customize your quote, and click <strong>Send</strong> when ready.</p>
              </div>
            </div>
          `,
          attachments: [
            {
              filename: `${cleanFirstName}_${cleanLastName}_Contact.vcf`,
              content: leadVcard,
              contentType: 'text/vcard'
            }
          ]
        };
        await transporter.sendMail(ownerMailOptions);
      } catch (ownerEmailErr) {
        console.error("Failed to send implementation request email to owner:", ownerEmailErr);
      }
    }

    // 2. Acknowledgement email to client (NO payment link, strictly scope received)
    if (transporter && cleanEmail) {
      try {
        const clientMailOptions = {
          from: `"${businessName}" <${smtpUser}>`,
          to: cleanEmail,
          subject: `Scope Received: Business Core OS Implementation for ${cleanCompany || fullName}`,
          html: `
            <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; color: #1e293b; line-height: 1.6;">
              <div style="text-align: center; margin-bottom: 24px;">
                <h1 style="color: #d97706; margin: 0; font-size: 28px;">71</h1>
                <p style="color: #64748b; font-size: 14px; margin: 4px 0 0;">${businessName}</p>
              </div>

              <div style="background-color: #f8fafc; border: 1px solid #e2e8f0; border-radius: 16px; padding: 24px;">
                <h2 style="color: #0f172a; margin-top: 0; font-size: 20px;">
                  Implementation Scope Received
                </h2>
                <p>Hi ${cleanFirstName},</p>
                <p>
                  Thank you for submitting your Business Core OS requirements${cleanCompany ? ` for <strong>${cleanCompany}</strong>` : ''}. We have received your scope details and our team is preparing your custom proposal and formal quote.
                </p>

                <div style="background: white; border: 1px solid #cbd5e1; border-radius: 12px; padding: 16px; margin: 20px 0;">
                  <h3 style="margin-top: 0; font-size: 14px; color: #334155; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1px solid #e2e8f0; padding-bottom: 8px;">
                    Requested Capabilities:
                  </h3>
                  ${cleanTechnicalNeeds ? `
                  <div style="margin-bottom: 12px; padding: 10px; background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0;">
                    <strong style="color: #0f172a; font-size: 13px;">Described Needs:</strong>
                    <p style="margin: 4px 0 0; color: #334155; white-space: pre-wrap; font-size: 13px;">${cleanTechnicalNeeds}</p>
                  </div>` : ''}
                  ${validCustomItems.length > 0 ? `
                  <ul style="margin: 8px 0; padding-left: 20px; line-height: 1.6; color: #334155;">
                    ${validCustomItems.map(i => `<li><strong>${i.description || i.name}</strong> (Qty: ${i.quantity || 1})</li>`).join('')}
                  </ul>` : (modulesList.length > 0 ? clientModulesHtml : (!cleanTechnicalNeeds ? '<p><em>Custom / Tailored Scope</em></p>' : ''))}
                  <p style="margin-top: 12px; margin-bottom: 4px; font-size: 13px; color: #64748b;">
                    <strong>Target Deployment:</strong> ${cleanTimeline}
                  </p>
                  ${existingServicesList.length > 0 ? `
                  <p style="margin-top: 4px; margin-bottom: 0; font-size: 13px; color: #64748b;">
                    <strong>Existing Accounts:</strong> ${existingServicesList.join(', ')}
                  </p>` : ''}
                </div>

                <p>
                  We will review your workflow and follow up via your preferred method (<strong>${cleanPreferredMethod.toUpperCase()}</strong>) with your tailored proposal and official invoice.
                </p>

                <div style="border-top: 1px solid #e2e8f0; padding-top: 16px; margin-top: 20px; font-size: 12px; color: #64748b;">
                  <p style="margin: 0 0 6px;">
                    All Business Core OS implementations are governed by our Master Service Agreement:
                  </p>
                  <p style="margin: 0;">
                    <a href="${termsLink}" style="color: #2563eb; text-decoration: underline;">Terms of Service &amp; SOW</a>
                    &nbsp;&bull;&nbsp;
                    <a href="${privacyLink}" style="color: #2563eb; text-decoration: underline;">Privacy Policy</a>
                  </p>
                </div>

                <p style="margin-top: 20px; margin-bottom: 0; font-size: 13px;">
                  Need to speak with us directly? Call or text <a href="tel:${businessPhone}" style="color: #d97706; font-weight: bold;">${businessPhone}</a> anytime.
                </p>
              </div>

              <div style="text-align: center; margin-top: 24px; font-size: 12px; color: #94a3b8;">
                <p>${businessName} • <a href="${businessWebsite}" style="color: #94a3b8;">${businessWebsite}</a></p>
              </div>
            </div>
          `
        };
        await transporter.sendMail(clientMailOptions);
      } catch (clientEmailErr) {
        console.error("Failed to send confirmation email to client:", clientEmailErr);
      }
    }

    return res.status(200).json({
      success: true,
      requestId,
      invoiceId,
      invoiceNumber: estimateNum,
      isDraft: true,
      totalAmount: invoiceSubtotal,
      depositAmount,
      message: 'Draft estimate prepared successfully'
    });
  } catch (err: any) {
    console.error('Implementation invoice request error:', err);
    return res.status(500).json({ error: err.message || 'Internal server error' });
  }
}
