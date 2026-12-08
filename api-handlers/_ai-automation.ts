import 'dotenv/config';
import { getAdminDb, verifyAdminToken } from './utils/firebaseAdmin.js';
import { sendSmsWithDetails } from './utils/smsHelper.js';
import { sendGoogleChatMessage, testGoogleChatWebhook } from './utils/googleChat.js';
import { callAI, type AIConfig } from './utils/aiCaller.js';
import { resolveDynamicBusinessProfile, getDynamicComprehensiveBusinessKnowledge } from './utils/knowledgeBase.js';
import nodemailer from 'nodemailer';

export { callAI };
export type { AIConfig };


// Intelligent inquiry context extractor: isolates true customer requests,
// extracts checkboxes from digital business card exchange, and strips internal system logs
async function resolveCustomerInquiryContext(db: any, lead: any): Promise<{
  inquiryText: string;
  servicesText: string;
  cleanNotes: string;
  isCardExchange: boolean;
}> {
  // 1. Determine if lead originated from a digital business card exchange
  const isCardExchange =
    lead.leadType === 'card_exchange' ||
    lead.source === 'digital_business_card' ||
    (Array.isArray(lead.tags) && lead.tags.some((t: string) => /card exchange/i.test(t)));

  // 2. Direct customer-submitted inquiry fields
  let inquiryText = (
    lead.customRequest ||
    lead.request ||
    lead.inquiry ||
    lead.message ||
    lead.projectScope ||
    lead.serviceRequest ||
    ''
  ).trim();

  // 3. Extract interested services from checkboxes (digital business card) and tags
  const collectedServices: string[] = [];

  // Check lead.interestedServices (direct digital business card checkbox array)
  if (Array.isArray(lead.interestedServices) && lead.interestedServices.length > 0) {
    collectedServices.push(...lead.interestedServices.map((s: any) => String(s).trim()).filter(Boolean));
  }

  // Check lead.services
  if (Array.isArray(lead.services) && lead.services.length > 0) {
    collectedServices.push(...lead.services.map((s: any) => String(s).trim()).filter(Boolean));
  } else if (typeof lead.services === 'string' && lead.services.trim()) {
    collectedServices.push(lead.services.trim());
  }

  // Check requestedServices, service, interest
  if (lead.requestedServices) {
    if (Array.isArray(lead.requestedServices)) collectedServices.push(...lead.requestedServices.map((s: any) => String(s).trim()).filter(Boolean));
    else collectedServices.push(String(lead.requestedServices).trim());
  }
  if (lead.service) collectedServices.push(String(lead.service).trim());
  if (lead.interest) collectedServices.push(String(lead.interest).trim());

  // Extract any service tags (while excluding system tags like Card Exchange, Lead, VIP, etc.)
  if (Array.isArray(lead.tags)) {
    const nonServiceRegex = /^(card exchange|lead|client|vip|cold_lead|active|archived|customer)$/i;
    lead.tags.forEach((tag: any) => {
      const t = String(tag || '').trim();
      if (t && !nonServiceRegex.test(t) && !collectedServices.includes(t)) {
        collectedServices.push(t);
      }
    });
  }

  const uniqueServices = Array.from(new Set(collectedServices));
  let servicesText = uniqueServices.join(', ');

  // 4. Clean notes by stripping out automated system logs, follow-up records, and timestamp brackets
  let cleanNotes = '';
  if (lead.notes && typeof lead.notes === 'string') {
    const rawLines = lead.notes.split('\n');
    const humanLines = rawLines
      .map(line => {
        let l = line.trim();
        if (!l) return '';
        // Skip system and dispatch notes
        if (l.startsWith('[Follow-up sent') || l.startsWith('[Follow-Up sent')) return '';
        if (l.startsWith('[Promoted from')) return '';
        if (l.startsWith('[System') || l.startsWith('[Invoice') || l.startsWith('[Estimate')) return '';
        if (l.includes('via EMAIL') || l.includes('via SMS') || l.includes('via BOTH')) return '';
        if (l.includes('Seventy One Services') || l.includes('services LLC')) return '';

        // Strip bracketed timestamp prefixes like [11/8/2026 Card Exchange]: or [2026-11-08]:
        l = l.replace(/^\[.*?\]\s*:?\s*/, '').trim();
        return l;
      })
      .filter(Boolean);

    cleanNotes = humanLines.join(' ').trim();
  }

  // If no direct inquiryText was found, use cleanNotes if available
  if (!inquiryText && cleanNotes) {
    inquiryText = cleanNotes;
  }

  // 5. Cross-check Firestore bookings collection if email or phone is present
  if ((!inquiryText || !servicesText) && (lead.email || lead.phone)) {
    try {
      if (lead.email) {
        const bookSnap = await db.collection('bookings')
          .where('email', '==', lead.email.toLowerCase().trim())
          .limit(3)
          .get();

        bookSnap.forEach((bDoc: any) => {
          const bData = bDoc.data();
          if (!servicesText && (bData.service || bData.services)) {
            servicesText = Array.isArray(bData.services) ? bData.services.join(', ') : (bData.service || '');
          }
          if (!inquiryText && bData.notes && typeof bData.notes === 'string' && bData.notes.trim()) {
            inquiryText = bData.notes.trim();
          }
        });
      }
    } catch (e) {
      console.warn('[resolveCustomerInquiryContext] booking lookup fallback:', e);
    }
  }

  // 6. Cross-check pos_leads if lead was entered or imported in cold calling
  if ((!inquiryText || !servicesText) && (lead.email || lead.phone)) {
    try {
      if (lead.email) {
        const leadSnap = await db.collection('pos_leads')
          .where('email', '==', lead.email.trim())
          .limit(1)
          .get();
        if (!leadSnap.empty) {
          const lData = leadSnap.docs[0].data();
          if (!inquiryText && (lData.customRequest || lData.notes)) {
            inquiryText = (lData.customRequest || lData.notes || '').trim();
          }
        }
      }
    } catch (e) {}
  }

  return { inquiryText, servicesText, cleanNotes, isCardExchange };
}

// Autonomous inspection / query tool executor for Agentic Copilot loop
async function executeReadTool(db: any, toolName: string, args: any): Promise<any> {
  try {
    if (toolName === 'lookup_customer') {
      const queryStr = String(args.query || args.customerName || args.customerEmail || args.name || '').toLowerCase().trim();
      const statusFilter = args.status ? String(args.status).toLowerCase().trim() : null;
      const snap = await db.collection('pos_customers').limit(60).get();
      const results: any[] = [];
      snap.forEach((docSnap: any) => {
        const d = docSnap.data();
        const name = String(d.name || `${d.firstName || ''} ${d.lastName || ''}`).trim();
        const email = String(d.email || '').toLowerCase();
        const phone = String(d.phone || '');
        const company = String(d.company || '');
        const status = String(d.status || d.lifecycleStatus || 'lead').toLowerCase();

        let matches = false;
        if (!queryStr) {
          matches = true;
        } else if (name.toLowerCase().includes(queryStr) || email.includes(queryStr) || phone.includes(queryStr) || company.toLowerCase().includes(queryStr)) {
          matches = true;
        }

        if (statusFilter && status !== statusFilter) {
          matches = false;
        }

        if (matches) {
          results.push({
            id: docSnap.id,
            name,
            email: d.email || '',
            phone: d.phone || '',
            company: d.company || '',
            status: d.status || d.lifecycleStatus || 'lead',
            totalSpent: d.totalSpent || 0,
            notes: d.notes || '',
            lastContacted: d.lastContacted || d.lastActivity || null
          });
        }
      });
      return results.slice(0, 8);
    }

    if (toolName === 'lookup_inventory') {
      const queryStr = String(args.query || args.itemName || args.name || '').toLowerCase().trim();
      const categoryFilter = args.category ? String(args.category).toLowerCase().trim() : null;
      const snap = await db.collection('items').limit(60).get();
      const results: any[] = [];
      snap.forEach((docSnap: any) => {
        const d = docSnap.data();
        const name = String(d.name || d.title || '').trim();
        const category = String(d.category || '').toLowerCase();
        let matches = false;
        if (!queryStr) matches = true;
        else if (name.toLowerCase().includes(queryStr) || category.includes(queryStr)) matches = true;

        if (categoryFilter && category !== categoryFilter) matches = false;

        if (matches) {
          results.push({
            id: docSnap.id,
            name,
            price: typeof d.price === 'number' ? (d.price / 100).toFixed(2) : d.price,
            stock: d.stock !== undefined ? d.stock : 100,
            category: d.category || 'General',
            active: d.active !== false
          });
        }
      });
      return results.slice(0, 10);
    }

    if (toolName === 'lookup_bookings') {
      const clientQuery = String(args.clientQuery || args.clientName || args.clientEmail || '').toLowerCase().trim();
      const dateFilter = args.date ? String(args.date).trim() : null;
      const snap = await db.collection('bookings').limit(50).get();
      const results: any[] = [];
      snap.forEach((docSnap: any) => {
        const d = docSnap.data();
        const name = String(d.name || '').toLowerCase();
        const email = String(d.email || '').toLowerCase();
        const date = String(d.date || '');
        let matches = true;
        if (clientQuery && !name.includes(clientQuery) && !email.includes(clientQuery)) matches = false;
        if (dateFilter && date !== dateFilter) matches = false;
        if (matches) {
          results.push({
            id: docSnap.id,
            clientName: d.name || '',
            clientEmail: d.email || '',
            service: d.service || d.serviceTitle || '',
            date: d.date || '',
            time: d.time || '',
            status: d.status || 'confirmed'
          });
        }
      });
      return results.slice(0, 8);
    }

    if (toolName === 'lookup_invoices') {
      const clientQuery = String(args.clientQuery || args.customerEmail || args.customerName || args.query || '').toLowerCase().trim();
      const statusFilter = args.status ? String(args.status).toLowerCase().trim() : null;
      const snap = await db.collection('invoices').limit(50).get();
      const results: any[] = [];
      snap.forEach((docSnap: any) => {
        const d = docSnap.data();
        const name = String(d.customerName || '').toLowerCase();
        const email = String(d.customerEmail || '').toLowerCase();
        const invNum = String(d.invoiceNumber || '').toLowerCase();
        const status = String(d.status || '').toLowerCase();
        let matches = true;
        if (clientQuery && !name.includes(clientQuery) && !email.includes(clientQuery) && !invNum.includes(clientQuery)) matches = false;
        if (statusFilter && status !== statusFilter) matches = false;
        if (matches) {
          results.push({
            id: docSnap.id,
            invoiceNumber: d.invoiceNumber || '',
            customerName: d.customerName || '',
            customerEmail: d.customerEmail || '',
            total: d.total || d.amount || 0,
            status: d.status || 'draft',
            dueDate: d.dueDate || ''
          });
        }
      });
      return results.slice(0, 8);
    }

    if (toolName === 'lookup_orders') {
      const clientQuery = String(args.clientQuery || args.customerName || args.customerEmail || args.orderId || args.query || '').toLowerCase().trim();
      const statusFilter = args.status ? String(args.status).toLowerCase().trim() : null;
      let snap = await db.collection('pos_orders').limit(50).get().catch(() => ({ docs: [] }));
      if (snap.docs.length === 0) {
        snap = await db.collection('orders').limit(50).get().catch(() => ({ docs: [] }));
      }
      const results: any[] = [];
      snap.forEach((docSnap: any) => {
        const d = docSnap.data();
        const id = docSnap.id;
        const name = String(d.customerName || d.clientName || d.name || '').toLowerCase();
        const email = String(d.customerEmail || d.email || '').toLowerCase();
        const status = String(d.status || 'pending').toLowerCase();
        let matches = true;
        if (clientQuery && !name.includes(clientQuery) && !email.includes(clientQuery) && !id.toLowerCase().includes(clientQuery)) matches = false;
        if (statusFilter && status !== statusFilter) matches = false;
        if (matches) {
          results.push({
            id,
            customerName: d.customerName || d.name || 'Customer',
            customerEmail: d.customerEmail || d.email || '',
            total: d.total || d.amount || 0,
            status: d.status || 'pending',
            itemCount: Array.isArray(d.items) ? d.items.length : 1,
            itemsPreview: Array.isArray(d.items) ? d.items.map((i: any) => i.name || i.title || 'Item').slice(0, 3).join(', ') : 'Order Items',
            createdAt: d.createdAt ? (d.createdAt.toDate ? d.createdAt.toDate().toISOString() : d.createdAt) : null
          });
        }
      });
      return results.slice(0, 8);
    }

    if (toolName === 'lookup_deliveries') {
      const statusFilter = args.status ? String(args.status).toLowerCase().trim() : null;
      const driverFilter = args.driver ? String(args.driver).toLowerCase().trim() : null;
      const snap = await db.collection('dispatch_orders').limit(40).get().catch(() => ({ docs: [] }));
      const results: any[] = [];
      snap.forEach((docSnap: any) => {
        const d = docSnap.data();
        const status = String(d.deliveryStatus || d.status || '').toLowerCase();
        const driver = String(d.driverName || d.assignedDriver || '').toLowerCase();
        let matches = true;
        if (statusFilter && status !== statusFilter) matches = false;
        if (driverFilter && !driver.includes(driverFilter)) matches = false;
        if (matches) {
          results.push({
            id: docSnap.id,
            orderId: d.orderId || docSnap.id,
            customerName: d.customerName || 'Customer',
            address: d.deliveryAddress || d.address || 'Address on file',
            deliveryStatus: d.deliveryStatus || d.status || 'pending',
            driverName: d.driverName || d.assignedDriver || 'Unassigned',
            estimatedArrival: d.estimatedArrival || d.deliveryTime || null
          });
        }
      });
      return results.slice(0, 8);
    }

    if (toolName === 'lookup_timeclock') {
      const activeOnly = args.activeOnly === true || args.clockedIn === true;
      const employeeFilter = String(args.employeeName || args.name || args.query || '').toLowerCase().trim();
      const snap = await db.collection('time_entries').limit(40).get().catch(() => ({ docs: [] }));
      const results: any[] = [];
      snap.forEach((docSnap: any) => {
        const d = docSnap.data();
        const empName = String(d.employeeName || d.name || '').toLowerCase();
        const isClockedIn = !d.clockOut;
        let matches = true;
        if (activeOnly && !isClockedIn) matches = false;
        if (employeeFilter && !empName.includes(employeeFilter)) matches = false;
        if (matches) {
          results.push({
            id: docSnap.id,
            employeeName: d.employeeName || d.name || 'Staff Member',
            clockIn: d.clockIn ? (d.clockIn.toDate ? d.clockIn.toDate().toLocaleString() : d.clockIn) : null,
            clockOut: d.clockOut ? (d.clockOut.toDate ? d.clockOut.toDate().toLocaleString() : d.clockOut) : 'Currently Clocked In',
            totalHours: d.totalHours || d.hours || (isClockedIn ? 'In Progress' : 0),
            role: d.role || 'Staff'
          });
        }
      });
      return results.slice(0, 10);
    }

    if (toolName === 'lookup_discounts') {
      let snap = await db.collection('pos_coupons').limit(30).get().catch(() => ({ docs: [] }));
      if (snap.docs.length === 0) {
        snap = await db.collection('discounts').limit(30).get().catch(() => ({ docs: [] }));
      }
      const results: any[] = [];
      snap.forEach((docSnap: any) => {
        const d = docSnap.data();
        results.push({
          id: docSnap.id,
          code: d.code || docSnap.id,
          discountPercent: d.discountPercent || d.percentage || d.discount || 0,
          maxUses: d.maxUses || 'Unlimited',
          usedCount: d.usedCount || 0,
          expiresAt: d.expiresAt || 'No expiration',
          active: d.active !== false
        });
      });
      return results.slice(0, 10);
    }

    if (toolName === 'lookup_gift_cards') {
      const codeQuery = String(args.code || args.query || '').toUpperCase().trim();
      const snap = await db.collection('gift_cards').limit(30).get().catch(() => ({ docs: [] }));
      const results: any[] = [];
      snap.forEach((docSnap: any) => {
        const d = docSnap.data();
        const code = String(d.code || docSnap.id).toUpperCase();
        if (!codeQuery || code.includes(codeQuery)) {
          results.push({
            id: docSnap.id,
            code,
            initialBalance: d.initialBalance || 0,
            currentBalance: d.currentBalance !== undefined ? d.currentBalance : d.balance,
            recipientEmail: d.recipientEmail || '',
            status: d.status || (d.currentBalance > 0 ? 'active' : 'redeemed')
          });
        }
      });
      return results.slice(0, 8);
    }

    if (toolName === 'lookup_support_tickets') {
      const statusFilter = args.status ? String(args.status).toLowerCase().trim() : null;
      const snap = await db.collection('support_tickets').limit(30).get().catch(() => ({ docs: [] }));
      const results: any[] = [];
      snap.forEach((docSnap: any) => {
        const d = docSnap.data();
        const status = String(d.status || 'open').toLowerCase();
        if (!statusFilter || status === statusFilter) {
          results.push({
            id: docSnap.id,
            subject: d.subject || d.title || 'Inquiry',
            customerEmail: d.email || d.customerEmail || '',
            status: d.status || 'open',
            priority: d.priority || 'normal',
            message: d.message ? String(d.message).slice(0, 100) : ''
          });
        }
      });
      return results.slice(0, 8);
    }

    if (toolName === 'lookup_client_retainers') {
      const queryStr = String(args.query || args.clientName || args.repo || args.domain || '').toLowerCase().trim();
      const snap = await db.collection('agency_subscriptions').limit(40).get().catch(() => ({ docs: [] }));
      const results: any[] = [];
      snap.forEach((docSnap: any) => {
        const d = docSnap.data();
        const name = String(d.clientName || '').toLowerCase();
        const company = String(d.clientCompany || '').toLowerCase();
        const repo = String(d.repo || '').toLowerCase();
        const domain = String(d.domain || '').toLowerCase();
        let matches = true;
        if (queryStr && !name.includes(queryStr) && !company.includes(queryStr) && !repo.includes(queryStr) && !domain.includes(queryStr)) {
          matches = false;
        }
        if (matches) {
          results.push({
            id: docSnap.id,
            clientName: d.clientName || '',
            clientCompany: d.clientCompany || '',
            clientEmail: d.clientEmail || '',
            planName: d.planName || 'Retainer',
            amount: d.amount || 0,
            interval: d.interval || 'monthly',
            status: d.status || 'active',
            repo: d.repo || 'Not configured',
            domain: d.domain || 'Not configured',
            renewalDate: d.renewalDate || '',
            monthlySessionsUsed: d.monthlySessionsUsed || 0,
            monthlySessionsIncluded: d.monthlySessionsIncluded || 0
          });
        }
      });
      return results.slice(0, 10);
    }

    if (toolName === 'get_business_overview') {
      const [custSnap, itemSnap, bookSnap, invSnap, queueSnap] = await Promise.all([
        db.collection('pos_customers').get().catch(() => ({ size: 0, docs: [] })),
        db.collection('items').get().catch(() => ({ size: 0, docs: [] })),
        db.collection('bookings').get().catch(() => ({ size: 0, docs: [] })),
        db.collection('invoices').get().catch(() => ({ size: 0, docs: [] })),
        db.collection('ai_review_queue').where('status', '==', 'pending_review').get().catch(() => ({ size: 0, docs: [] }))
      ]);

      return {
        totalCustomers: custSnap.size,
        totalInventoryItems: itemSnap.size,
        totalBookings: bookSnap.size,
        totalInvoices: invSnap.size,
        pendingColdLeadDrafts: queueSnap.size,
        sampleItems: itemSnap.docs ? itemSnap.docs.slice(0, 5).map((d: any) => d.data().name || 'Item') : []
      };
    }

    return { error: `Unknown query tool: ${toolName}` };
  } catch (err: any) {
    return { error: `Database inspection error: ${err.message || err}` };
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const host = req.headers?.['x-forwarded-host'] || req.headers?.host || process.env.VITE_SITE_DOMAIN || 'localhost:5173';
    const proto = req.headers?.['x-forwarded-proto'] || (host.includes('localhost') ? 'http' : 'https');
    const baseUrl = `${proto}://${host}`;

    let body = req.body;
    if (typeof body === 'string') {
      try { body = JSON.parse(body); } catch (e) {}
    }
    const { action } = body || req.query || {};

    let db: any = null;
    try {
      db = getAdminDb();
    } catch (e) {}

    // ─────────────────────────────────────────────────────────────────────────
    // 0. DETECT INSTALLED MODELS DYNAMICALLY IN REAL TIME
    // Stateless utility probe - queries external model endpoint without DB dependence
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'detect_models') {
      const provider = body.provider || 'gemini';
      const endpoint = (body.endpoint || '').trim().replace(/\/+$/, '');
      const apiKey = (body.apiKey || '').trim();

      try {
        if (provider === 'ollama') {
          let targetUrl = (endpoint || 'http://localhost:11434').trim().replace(/\/+$/, '');
          if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
            targetUrl = `http://${targetUrl}`;
          }
          // Sanitize targetUrl: strip any accidental trailing paths (/api/tags, /api, /v1/models, /v1)
          targetUrl = targetUrl
            .replace(/\/api\/tags\/?$/i, '')
            .replace(/\/api\/?$/i, '')
            .replace(/\/v1\/models\/?$/i, '')
            .replace(/\/v1\/?$/i, '')
            .replace(/\/+$/, '');

          try {
            let models: string[] = [];
            // 1. Primary Ollama native tags endpoint
            const resp = await fetch(`${targetUrl}/api/tags`, {
              headers: { 'User-Agent': 'Seventy1-AI/1.0', 'Accept': 'application/json' },
              signal: AbortSignal.timeout(15000)
            });

            if (resp.ok) {
              const data = await resp.json();
              if (Array.isArray(data.models) && data.models.length > 0) {
                models = data.models.map((m: any) => m.name || m.model).filter(Boolean);
              }
            }

            // 2. Secondary OpenAI-compatible /v1/models probe if /api/tags returned no models
            if (models.length === 0) {
              try {
                const v1Resp = await fetch(`${targetUrl}/v1/models`, {
                  headers: { 'User-Agent': 'Seventy1-AI/1.0', 'Accept': 'application/json' },
                  signal: AbortSignal.timeout(8000)
                });
                if (v1Resp.ok) {
                  const v1Data = await v1Resp.json();
                  if (Array.isArray(v1Data.data) && v1Data.data.length > 0) {
                    models = v1Data.data.map((m: any) => m.id || m.name).filter(Boolean);
                  } else if (Array.isArray(v1Data.models) && v1Data.models.length > 0) {
                    models = v1Data.models.map((m: any) => m.id || m.name || m.model).filter(Boolean);
                  }
                }
              } catch (v1Err) {}
            }

            if (!resp.ok && models.length === 0) {
              const errText = await resp.text();
              return res.status(resp.status).json({
                success: false,
                error: `Ollama returned HTTP ${resp.status}: ${errText}`
              });
            }

            return res.status(200).json({
              success: true,
              provider: 'ollama',
              endpoint: targetUrl,
              models,
              count: models.length
            });
          } catch (fetchErr: any) {
            const isLocal = targetUrl.includes('localhost') || targetUrl.includes('127.0.0.1');
            const isVitePort = targetUrl.includes('5173') || targetUrl.includes('3000');
            const causeMsg = fetchErr.cause ? ` [Cause: ${fetchErr.cause.message || fetchErr.cause.code || JSON.stringify(fetchErr.cause)}]` : '';
            return res.status(400).json({
              success: false,
              error: isVitePort
                ? `Port 5173 is your web dashboard's port, NOT Ollama! Ollama runs on port 11434 (http://localhost:11434). To connect your local Ollama to seventy1.net, tunnel port 11434 ('cloudflared tunnel --url http://localhost:11434') and paste the HTTPS URL here. Or, open http://localhost:5173/dashboard in your browser.`
                : (isLocal
                    ? `Cannot connect to "${targetUrl}" from the cloud server. Cloud deployments (like seventy1.net) cannot reach your private computer's "localhost". To connect local Ollama with your live site, start a tunnel (e.g. 'cloudflared tunnel --url http://localhost:11434' or 'ngrok http 11434') and enter the public HTTPS URL in the Endpoint box. Or, run the platform locally on your machine and open http://localhost:5173/dashboard in your browser.`
                    : `Could not connect to Ollama at "${targetUrl}": ${fetchErr.message || fetchErr}${causeMsg}. Make sure Ollama is running and accessible.`)
            });
          }
        }

        if (provider === 'custom') {
          const targetBase = endpoint || 'http://localhost:1234/v1';
          const modelsUrl = targetBase.endsWith('/models') ? targetBase : `${targetBase}/models`;
          const headers: Record<string, string> = {};
          if (apiKey) headers['Authorization'] = `Bearer ${apiKey}`;

          const resp = await fetch(modelsUrl, { headers });
          if (!resp.ok) {
            const errText = await resp.text();
            return res.status(resp.status).json({
              success: false,
              error: `Custom endpoint returned HTTP ${resp.status}: ${errText}`
            });
          }
          const data = await resp.json();
          const models = Array.isArray(data.data)
            ? data.data.map((m: any) => m.id)
            : (Array.isArray(data.models) ? data.models.map((m: any) => m.id || m.name) : []);
          return res.status(200).json({
            success: true,
            provider: 'custom',
            endpoint: targetBase,
            models,
            count: models.length
          });
        }

        // Gemini
        const effectiveKey = apiKey || process.env.GEMINI_API_KEY;
        if (!effectiveKey) {
          return res.status(400).json({
            success: false,
            error: 'No Gemini API key provided. Please configure your Google AI Studio API key in settings or server environment.'
          });
        }
        // Sanitize endpoint: fallback to Google's official endpoint if empty or leftover local URL
        let targetBase = (endpoint || '').trim().replace(/\/+$/, '');
        if (!targetBase || targetBase.includes('localhost') || targetBase.includes('11434') || targetBase.includes('1234')) {
          targetBase = 'https://generativelanguage.googleapis.com';
        }
        const url = `${targetBase}/v1beta/models?key=${effectiveKey}`;
        const resp = await fetch(url);
        if (!resp.ok) {
          const errText = await resp.text();
          let cleanMessage = errText;
          try {
            const parsed = JSON.parse(errText);
            cleanMessage = parsed.error?.message || errText;
          } catch {}
          return res.status(resp.status).json({
            success: false,
            error: `Google AI Studio returned HTTP ${resp.status}: ${cleanMessage}. Please verify your key at aistudio.google.com and enter it in the API Key field.`
          });
        }
        const data = await resp.json();
        const rawModels = Array.isArray(data.models) ? data.models : [];
        const textModels: string[] = rawModels
          .filter((m: any) => m.supportedGenerationMethods?.includes('generateContent'))
          .map((m: any) => (m.name || '').replace(/^models\//, ''))
          .filter((name: string) => 
            Boolean(name) &&
            !name.includes('-tts') && 
            !name.includes('-image') && 
            !name.includes('-clip') && 
            !name.includes('-transcribe') &&
            !name.includes('robotics') &&
            !name.includes('banana')
          );

        // Sort candidates: 'flash' text models prioritized, followed by 'pro', version descending
        textModels.sort((a, b) => {
          const aScore = a.includes('flash') ? 2 : (a.includes('pro') ? 1 : 0);
          const bScore = b.includes('flash') ? 2 : (b.includes('pro') ? 1 : 0);
          if (aScore !== bScore) return bScore - aScore;
          return b.localeCompare(a, undefined, { numeric: true, sensitivity: 'base' });
        });

        // Probe candidate models dynamically to guarantee the chosen model is genuinely active (not deprecated)
        let verifiedModel = textModels[0] || '';
        for (const cand of textModels.slice(0, 4)) {
          try {
            const probeResp = await fetch(`${targetBase}/v1beta/models/${cand}:generateContent?key=${effectiveKey}`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ contents: [{ parts: [{ text: 'hi' }] }] }),
              signal: AbortSignal.timeout(5000)
            });
            if (probeResp.ok) {
              verifiedModel = cand;
              break;
            }
          } catch {}
        }

        // Auto-save verified key and proven working model to Firestore
        if (effectiveKey && verifiedModel && db) {
          try {
            await db.collection('settings').doc('ai_automation').set({
              provider: 'gemini',
              apiKey: effectiveKey,
              model: verifiedModel
            }, { merge: true });
          } catch (persistErr) {
            console.warn('Auto-persist Gemini key to Firestore failed:', persistErr);
          }
        }

        return res.status(200).json({
          success: true,
          provider: 'gemini',
          models: textModels.length > 0 ? textModels : rawModels.map((m: any) => m.name.replace(/^models\//, '')),
          verifiedModel,
          count: textModels.length
        });
      } catch (err: any) {
        return res.status(500).json({
          success: false,
          error: `Model detection failed: ${err.message || err}`
        });
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 1. ADMIN AUTHENTICATION & DATABASE INITIALIZATION
    // For operational actions, settings persistence, and automation pipelines
    // ─────────────────────────────────────────────────────────────────────────
    let adminEmail = 'admin';
    try {
      const decoded = await verifyAdminToken(req);
      if (decoded?.email) adminEmail = decoded.email;
    } catch (authErr: any) {
      if (process.env.NODE_ENV === 'production' && !req.headers.authorization) {
        return res.status(401).json({ error: 'Unauthorized: Admin authentication token required' });
      }
    }

    if (!db) {
      try {
        db = getAdminDb();
      } catch (dbInitErr: any) {
        console.warn('[AI Automation] Database connection warning:', dbInitErr.message);
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 1. GET AI SETTINGS
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'get_settings' || req.method === 'GET') {
      let data: any = {};
      let notifData: any = {};
      if (db) {
        try {
          const [aiSnap, notifSnap] = await Promise.all([
            db.collection('settings').doc('ai_automation').get().catch(() => null),
            db.collection('settings').doc('notifications').get().catch(() => null)
          ]);
          data = aiSnap?.exists ? aiSnap.data() : {};
          notifData = notifSnap?.exists ? notifSnap.data() : {};
        } catch (readErr: any) {
          console.warn('[AI Automation] Warning reading settings from server db:', readErr.message);
        }
      }

      const envWebhook = (process.env.GOOGLE_CHAT_WEBHOOK_URL || '').trim();
      const envPhone = (process.env.ADMIN_PHONE || process.env.BUSINESS_PHONE || notifData?.adminPhone || '').trim();
      const envEmail = (process.env.ADMIN_EMAIL || process.env.BUSINESS_EMAIL || process.env.SMTP_USER || process.env.EMAIL_USER || '').trim();

      const effectiveWebhook = (data?.googleChatWebhookUrl || '').trim() || envWebhook;
      const effectivePhone = (data?.adminNotifyPhone || '').trim() || envPhone;
      const effectiveEmail = (data?.adminNotifyEmail || '').trim() || envEmail;

      return res.status(200).json({
        success: true,
        settings: {
          provider: data?.provider || 'gemini',
          endpoint: data?.endpoint || (data?.provider === 'ollama' ? 'http://localhost:11434' : ''),
          apiKey: data?.apiKey || '',
          model: data?.model || (data?.provider === 'ollama' ? 'llama3.2:latest' : (process.env.GEMINI_MODEL || '')),
          inactivityThresholdHours: data?.inactivityThresholdHours || 48,
          preferredChannel: data?.preferredChannel || 'both',
          autoScanEnabled: data?.autoScanEnabled ?? true,
          tone: data?.tone || 'friendly',
          customPromptRules: data?.customPromptRules || '',
          notificationSound: data?.notificationSound || 'chime',
          notificationVolume: typeof data?.notificationVolume === 'number' ? data.notificationVolume : 0.6,
          enableDesktopAlerts: data?.enableDesktopAlerts ?? true,
          adminNotifyPhone: data?.adminNotifyPhone || '',
          adminNotifyEmail: data?.adminNotifyEmail || '',
          lastScanAt: data?.lastScanAt || null,
          googleChatWebhookUrl: data?.googleChatWebhookUrl || '',
          enableAiLiveChat: data?.enableAiLiveChat ?? false,
          liveChatPromptRules: data?.liveChatPromptRules || '',

          // Auto-resolution status and effective values
          effectiveGoogleChatWebhookUrl: effectiveWebhook,
          googleChatConfigured: !!effectiveWebhook,
          googleChatFromEnv: !data?.googleChatWebhookUrl && !!envWebhook,

          effectiveAdminPhone: effectivePhone,
          adminPhoneConfigured: !!effectivePhone,
          adminPhoneFromEnvOrGlobal: !data?.adminNotifyPhone && !!envPhone,

          effectiveAdminEmail: effectiveEmail,
          adminEmailConfigured: !!effectiveEmail,
          adminEmailFromEnv: !data?.adminNotifyEmail && !!envEmail
        }
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 1B. GET LIVE AI CONTEXT & KNOWLEDGE STATE (TRANSPARENCY INSPECTOR)
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'get_ai_context') {
      const [aiSnap, custSnap, itemSnap, bookSnap, invSnap, queueSnap] = await Promise.all([
        db.collection('settings').doc('ai_automation').get().catch(() => ({ exists: false, data: () => ({}) })),
        db.collection('pos_customers').get().catch(() => ({ size: 0, docs: [] })),
        db.collection('items').get().catch(() => ({ size: 0, docs: [] })),
        db.collection('bookings').get().catch(() => ({ size: 0, docs: [] })),
        db.collection('invoices').get().catch(() => ({ size: 0, docs: [] })),
        db.collection('ai_review_queue').where('status', '==', 'pending_review').get().catch(() => ({ size: 0, docs: [] }))
      ]);

      const aiData = aiSnap.exists ? aiSnap.data() : {};
      const activeProvider = aiData?.provider || 'gemini';
      const activeModel = aiData?.model || (activeProvider === 'ollama' ? 'llama3.2:latest' : (process.env.GEMINI_MODEL || ''));

      return res.status(200).json({
        success: true,
        context: {
          currentDate: new Date().toLocaleDateString('en-US', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }),
          currentTime: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
          provider: activeProvider,
          model: activeModel,
          hasApiKey: !!(aiData?.apiKey || process.env.GEMINI_API_KEY),
          googleChatConnected: !!(aiData?.googleChatWebhookUrl || process.env.GOOGLE_CHAT_WEBHOOK_URL),
          adminPhoneConnected: !!(aiData?.adminNotifyPhone || process.env.ADMIN_PHONE || process.env.BUSINESS_PHONE),
          adminEmailConnected: !!(aiData?.adminNotifyEmail || process.env.ADMIN_EMAIL || process.env.SMTP_USER),
          databaseMetrics: {
            totalCustomers: custSnap.size,
            totalInventoryItems: itemSnap.size,
            totalBookings: bookSnap.size,
            totalInvoices: invSnap.size,
            pendingColdLeadDrafts: queueSnap.size
          },
          inspectionTools: [
            'lookup_customer',
            'lookup_inventory',
            'lookup_bookings',
            'lookup_invoices',
            'get_business_overview'
          ],
          stagingTools: [
            'create_customer',
            'update_customer_status',
            'create_inventory_item',
            'update_inventory_stock',
            'create_discount_code',
            'create_invoice_draft',
            'create_booking',
            'cancel_booking',
            'create_contract_draft',
            'create_blog_post',
            'create_event',
            'send_sms_message',
            'create_email_campaign',
            'update_announcement_banner',
            'trigger_cold_lead_scan',
            'trigger_holiday_outreach'
          ],
          customPromptRules: aiData?.customPromptRules || '(none)',
          safeguards: 'All mutations require human-in-the-loop confirmation with before vs after diffs.'
        }
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 2. SAVE AI SETTINGS
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'save_settings') {
      const { settings } = body;
      if (db) {
        try {
          await db.collection('settings').doc('ai_automation').set({
            ...settings,
            updatedAt: new Date(),
            updatedBy: adminEmail
          }, { merge: true });
        } catch (dbSaveErr: any) {
          console.warn('[AI Automation] Warning saving to server db:', dbSaveErr.message);
        }
      }

      return res.status(200).json({ success: true, message: 'Settings saved' });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 2B. TEST GOOGLE CHAT WEBHOOK
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'test_google_chat') {
      let webhookUrl = (body.webhookUrl || '').trim();
      if (!webhookUrl) {
        // Fall back to saved in Firestore or env
        const snap = await db.collection('settings').doc('ai_automation').get();
        webhookUrl = snap.data()?.googleChatWebhookUrl || process.env.GOOGLE_CHAT_WEBHOOK_URL || '';
      }
      try {
        await testGoogleChatWebhook(webhookUrl);
        return res.status(200).json({ success: true, message: 'Google Chat test message dispatched successfully!' });
      } catch (chatErr: any) {
        return res.status(400).json({ success: false, error: chatErr.message || 'Failed to ping Google Chat' });
      }
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 3. SCAN COLD LEADS & AUTO-DRAFT TO REVIEW QUEUE (FAIL LOUDLY - NO FAKE COPY)
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'scan_leads') {
      const thresholdHours = Number(body.thresholdHours) || 48;
      const preferredChannel = body.preferredChannel || 'both';
      const tone = body.tone || 'friendly';
      const businessName = process.env.BUSINESS_NAME || process.env.VITE_COMPANY_NAME || process.env.SITE_NAME || '71';

      // Load active AI provider settings
      const settingsSnap = await db.collection('settings').doc('ai_automation').get();
      const savedSettings = settingsSnap.exists ? settingsSnap.data() : {};
      const aiConfig: AIConfig = {
        provider: body.provider || savedSettings.provider || 'gemini',
        endpoint: body.endpoint || savedSettings.endpoint,
        apiKey: body.apiKey || savedSettings.apiKey || process.env.GEMINI_API_KEY,
        model: body.model || savedSettings.model || (savedSettings.provider === 'ollama' ? 'llama3.2:latest' : (process.env.GEMINI_MODEL || ''))
      };

      const cutoffDate = new Date(Date.now() - thresholdHours * 60 * 60 * 1000);

      // Query customers
      const customersSnap = await db.collection('pos_customers').get();
      const candidates: any[] = [];

      customersSnap.forEach((docSnap: any) => {
        const c = docSnap.data();
        const cid = docSnap.id;

        // 1. Strictly exclude active clients, VIPs, and archived contacts
        const statusLower = String(c.status || '').toLowerCase().trim();
        const lifecycleLower = String(c.lifecycleStatus || '').toLowerCase().trim();
        const tags = Array.isArray(c.tags) ? c.tags.map((t: any) => String(t).toLowerCase().trim()) : [];

        const isActiveClient =
          statusLower === 'client' ||
          statusLower === 'active' ||
          statusLower === 'vip' ||
          lifecycleLower === 'active' ||
          lifecycleLower === 'client' ||
          c.isLead === false ||
          c.bcosStatus === 'active' ||
          tags.includes('client') ||
          tags.includes('active') ||
          tags.includes('active client') ||
          tags.includes('vip');

        if (isActiveClient) return; // Never treat an active client as a cold lead!

        const isArchived =
          statusLower === 'archived' ||
          lifecycleLower === 'past' ||
          c.archived === true ||
          tags.includes('archived');

        if (isArchived) return; // Skip archived contacts

        // 2. Must be an actual unclosed prospect or lead
        const isLead =
          c.isLead === true ||
          statusLower === 'lead' ||
          lifecycleLower === 'lead' ||
          Boolean(c.leadType) ||
          tags.includes('lead') ||
          tags.includes('card exchange');

        if (!isLead) return; // Only process actual leads

        // Check inactivity based on lastActivity or createdAt
        const actDate = c.lastActivity?.toDate ? c.lastActivity.toDate() : (c.createdAt?.toDate ? c.createdAt.toDate() : new Date(c.createdAt || 0));
        if (actDate > cutoffDate) return; // Active recently, skip

        // Check if already followed up recently (within last 7 days)
        if (c.lastFollowUp?.sentAt) {
          const lastFollowUpDate = new Date(c.lastFollowUp.sentAt);
          if (Date.now() - lastFollowUpDate.getTime() < 7 * 24 * 60 * 60 * 1000) return;
        }

        candidates.push({ id: cid, ...c, actDate });
      });

      // Filter out candidates that already have a pending draft in ai_review_queue
      const pendingSnap = await db.collection('ai_review_queue')
        .where('status', '==', 'pending_review')
        .get();
      
      const existingPendingCustomerIds = new Set(pendingSnap.docs.map((d: any) => d.data().customerId));
      const actionableCandidates = candidates.filter(c => !existingPendingCustomerIds.has(c.id)).slice(0, 10);

      if (actionableCandidates.length === 0) {
        return res.status(200).json({
          success: true,
          count: 0,
          message: 'No new cold leads found matching threshold.',
          drafts: []
        });
      }

      const newDrafts: any[] = [];
      const profile = await resolveDynamicBusinessProfile(db, req);

      for (const lead of actionableCandidates) {
        const leadName = lead.name || `${lead.firstName || ''} ${lead.lastName || ''}`.trim() || 'Client';
        const firstName = lead.firstName || leadName.split(' ')[0] || 'there';

        // Ingest true customer-submitted request info, clean notes, and card exchange checkboxes
        const { inquiryText, servicesText, cleanNotes, isCardExchange } = await resolveCustomerInquiryContext(db, lead);
        const company = lead.company || '';
        const tagsList = Array.isArray(lead.tags) ? Array.from(new Set(lead.tags.map((t: string) => String(t).trim()).filter(Boolean))).join(', ') : '';

        // Build humanized conversational prompt tailored to this specific customer
        const prompt = `You are ${profile.founderFirstName} from ${profile.shortName || profile.name}. You are a ${profile.tagline || 'hands-on technical partner'}.
DO NOT use corporate legal names like "${profile.legalName}" or formal robotic marketing speak. Refer to yourself casually as ${profile.founderFirstName} or ${profile.shortName || profile.name}.
Your tone must be conversational, warm, authentic, friendly, and natural—write like a real human sending a direct, thoughtful note to a collaborator.

Contact Background:
- Client Name: ${leadName} (First Name: ${firstName})
- Company: ${company || 'N/A'}
- Origin / Source: ${isCardExchange ? 'Digital Business Card Exchange (You met/connected and exchanged contact cards)' : 'Website Inquiry / Direct Contact'}
- Checked Services of Interest: "${servicesText || profile.services[0]?.title || 'Services'}"
- Customer Stated Inquiry / Notes: "${inquiryText || cleanNotes || 'General consultation'}"
- Booking Link: [Booking Link]

CRITICAL RULES:
1. NEVER copy raw bracketed tags, system timestamps, or internal logs (e.g. NEVER write '[11/8/2026 Card Exchange]' or any brackets except the placeholder [Booking Link]).
2. ${isCardExchange ? `Acknowledge your card exchange naturally: "Hey ${firstName}, it was great connecting and exchanging contact info! I know you expressed interest in ${servicesText || 'collaborating'}..."` : `Directly acknowledge their specific inquiry or project interest: "${inquiryText || servicesText}".`}
3. Be conversational and human. Never use stiff corporate phrases like "valued customer", "regarding your recent inquiry with our firm", or "sales team".
4. Keep the email concise (2 short, friendly paragraphs). Sign off casually with "Talk soon,\\n${profile.founderFirstName} / ${profile.shortName || profile.name}".
5. Keep the SMS short, friendly, and natural (1-2 sentences) including [Booking Link].
6. Respond ONLY with a valid JSON object matching this schema:
{
  "subject": "Casual, engaging email subject line (under 7 words)",
  "emailBody": "Friendly, conversational email text referencing their specific request/services and providing [Booking Link].",
  "smsBody": "Casual 1-2 sentence text referencing their specific interest and providing [Booking Link]."
}`;

        // Invoke AI caller directly - FAIL LOUDLY with NO fake mock templates
        let parsed: any;
        try {
          const rawOutput = await callAI(aiConfig, prompt, true);
          // Strip any markdown fences if model included them
          const cleaned = rawOutput.replace(/```json/gi, '').replace(/```/g, '').trim();
          parsed = JSON.parse(cleaned);
        } catch (genErr: any) {
          console.error(`[AI Automation] Generation failed for lead ${lead.id}:`, genErr);
          return res.status(500).json({
            success: false,
            error: `AI Generation failed for lead "${leadName}" using ${aiConfig.provider?.toUpperCase()} (${aiConfig.model || 'default'}): ${genErr.message}. No mock fallback generated.`
          });
        }

        if (!parsed || !parsed.subject || (!parsed.emailBody && !parsed.smsBody)) {
          return res.status(500).json({
            success: false,
            error: `AI returned invalid response structure for lead "${leadName}". Check your model output format.`
          });
        }

        const subject = parsed.subject;
        const emailBody = parsed.emailBody || '';
        const smsBody = parsed.smsBody || '';

        let assignedChannel: 'email' | 'sms' | 'both' = 'email';
        if (preferredChannel === 'both') {
          if (lead.phone && lead.email) assignedChannel = 'both';
          else if (lead.phone && !lead.email) assignedChannel = 'sms';
          else assignedChannel = 'email';
        } else if (preferredChannel === 'sms' && lead.phone) {
          assignedChannel = 'sms';
        } else {
          assignedChannel = 'email';
        }

        const draftId = `draft_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const draftObj = {
          id: draftId,
          customerId: lead.id,
          customerName: leadName,
          customerEmail: lead.email || '',
          customerPhone: lead.phone || '',
          channel: assignedChannel,
          subject,
          emailBody,
          smsBody,
          status: 'pending_review',
          thresholdHours,
          leadNotes: inquiryText ? `Customer Inquiry: "${inquiryText}"${cleanNotes ? ` | Notes: ${cleanNotes}` : ''}` : (cleanNotes || 'N/A'),
          createdAt: new Date(),
          updatedAt: new Date()
        };

        try {
          await db.collection('ai_review_queue').doc(draftId).set(draftObj);
          newDrafts.push(draftObj);
        } catch (saveErr) {
          console.error(`[AI Automation] Failed to save draft ${draftId}:`, saveErr);
        }
      }

      // Update last scan timestamp
      await db.collection('settings').doc('ai_automation').set({
        lastScanAt: new Date()
      }, { merge: true });

      // If new proposals were drafted, ping the admin via SMS and Google Chat if configured
      if (newDrafts.length > 0) {
        const notifyPhone = aiConfig.adminNotifyPhone || process.env.ADMIN_PHONE;
        if (notifyPhone) {
          try {
            await sendSmsWithDetails(
              notifyPhone,
              `🤖 AI Operations: Staged ${newDrafts.length} cold-lead proposal(s) ready for your review at ${baseUrl}/dashboard?tab=ai-automation`
            );
          } catch (smsPingErr) {
            console.warn('[AI Scan] Admin SMS ping warning:', smsPingErr);
          }
        }
        try {
          await sendGoogleChatMessage(
            `🎯 *71 AI Lead Scanner - Outbox Updated*\nStaged ${newDrafts.length} follow-up draft(s) awaiting approval.\n*Review Outbox:* ${baseUrl}/dashboard?tab=ai-automation`
          );
        } catch (chatPingErr) {
          console.warn('[AI Scan] Google Chat ping warning:', chatPingErr);
        }
      }

      return res.status(200).json({
        success: true,
        count: newDrafts.length,
        message: `Successfully drafted ${newDrafts.length} follow-up(s) ready for review.`,
        drafts: newDrafts
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 3.5 SCAN & GENERATE AI HOLIDAY OUTREACH
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'scan_holiday') {
      const holiday = (body.holiday || 'Holiday Season').trim();
      const audience = body.audience || 'all'; // 'all' | 'clients' | 'leads' | 'vip'
      const goal = body.goal || 'gratitude'; // 'gratitude' | 'promotion' | 'check_in'
      const specialOffer = (body.specialOffer || '').trim();
      const preferredChannel = body.preferredChannel || 'both';
      const tone = body.tone || 'warm';
      const limitCount = Math.min(Number(body.limit) || 15, 30);

      // Load active AI provider settings
      const settingsSnap = await db.collection('settings').doc('ai_automation').get();
      const savedSettings = settingsSnap.exists ? settingsSnap.data() : {};
      const aiConfig: AIConfig = {
        provider: body.provider || savedSettings.provider || 'gemini',
        endpoint: body.endpoint || savedSettings.endpoint,
        apiKey: body.apiKey || savedSettings.apiKey || process.env.GEMINI_API_KEY,
        model: body.model || savedSettings.model || (savedSettings.provider === 'ollama' ? 'llama3.2:latest' : (process.env.GEMINI_MODEL || ''))
      };

      // Query customers from pos_customers
      const customersSnap = await db.collection('pos_customers').get();
      const candidates: any[] = [];

      customersSnap.forEach((docSnap: any) => {
        const c = docSnap.data();
        const cid = docSnap.id;

        const statusLower = String(c.status || '').toLowerCase().trim();
        const lifecycleLower = String(c.lifecycleStatus || '').toLowerCase().trim();
        const tags = Array.isArray(c.tags) ? c.tags.map((t: any) => String(t).toLowerCase().trim()) : [];

        // Skip archived contacts
        if (statusLower === 'archived' || lifecycleLower === 'past' || c.archived === true || tags.includes('archived')) {
          return;
        }

        // Must have at least email or phone
        if (!c.email && !c.phone) return;

        const isVip = statusLower === 'vip' || tags.includes('vip');
        const isActiveClient =
          isVip ||
          statusLower === 'client' ||
          statusLower === 'active' ||
          lifecycleLower === 'active' ||
          lifecycleLower === 'client' ||
          c.isLead === false ||
          c.bcosStatus === 'active' ||
          tags.includes('client') ||
          tags.includes('active') ||
          tags.includes('active client');

        const isLead =
          c.isLead === true ||
          statusLower === 'lead' ||
          lifecycleLower === 'lead' ||
          Boolean(c.leadType) ||
          tags.includes('lead') ||
          tags.includes('card exchange');

        // Filter based on selected audience
        if (audience === 'vip' && !isVip) return;
        if (audience === 'clients' && !isActiveClient) return;
        if (audience === 'leads' && (!isLead || isActiveClient)) return;

        candidates.push({ id: cid, ...c, isClient: isActiveClient, isVip, isLead });
      });

      // Filter out candidates that already have a pending draft in ai_review_queue
      const pendingSnap = await db.collection('ai_review_queue')
        .where('status', '==', 'pending_review')
        .get();

      const existingPendingCustomerIds = new Set(pendingSnap.docs.map((d: any) => d.data().customerId));
      const actionableCandidates = candidates.filter(c => !existingPendingCustomerIds.has(c.id)).slice(0, limitCount);

      if (actionableCandidates.length === 0) {
        return res.status(200).json({
          success: true,
          count: 0,
          message: `No eligible contacts found for ${holiday} (${audience} audience).`,
          drafts: []
        });
      }

      const newDrafts: any[] = [];
      const profile = await resolveDynamicBusinessProfile(db, req);

      for (const contact of actionableCandidates) {
        const contactName = contact.name || `${contact.firstName || ''} ${contact.lastName || ''}`.trim() || 'Client';
        const firstName = contact.firstName || contactName.split(' ')[0] || 'there';
        const senderName = profile.founderFirstName || profile.name || 'Your Friend';

        const prompt = `You are writing a short, casual, friendly holiday greeting from ${senderName}.
Holiday: "${holiday}".
Recipient: ${firstName} (Full Name: ${contactName}).

NON-NEGOTIABLE RULES:
1. ZERO BUSINESS TALK: Absolutely NO mention of business, work, clients, leads, projects, services, collaboration, sales, or partnerships.
2. ZERO "RELATIONSHIP" TALK: NEVER say "whether you're a client or not", "I value our relationship", "our partnership", "doing business together", or anything similar. The user explicitly forbids talking about "our relationship".
3. STRICTLY A CASUAL, WARM HOLIDAY WISH: The ONLY purpose is to wish them a happy holiday and hope they have a great time with family and friends, simply so they remember you in a friendly, positive way. Not to make a sale or talk about work.
4. TONE: Warm, natural, casual, and friendly. Like a real person sending a quick holiday greeting. NEVER sound corporate, stiff, preachy, or cheesy.
5. LENGTH: 1 to 2 short sentences max, plus sign-off.
   Examples of the desired style:
   - "Hey ${firstName}, just wanted to wish you and your family a Happy ${holiday}! Hope you get some downtime to relax and celebrate. - ${senderName}"
   - "Happy ${holiday}, ${firstName}! Wishing you a wonderful holiday filled with good food and great times. - ${senderName}"
   - "Hey ${firstName}, hope you have a fantastic ${holiday} with loved ones! - ${senderName}"
6. UNIFIED FORMAT: The exact same text will be used for both SMS and Email.

Respond ONLY with a valid JSON object matching this schema:
{
  "subject": "Happy ${holiday}, ${firstName}!",
  "message": "The exact greeting text (1-2 sentences + sign-off - ${senderName})"
}`;

        let parsed: any;
        try {
          const rawOutput = await callAI(aiConfig, prompt, true);
          const cleaned = rawOutput.replace(/```json/gi, '').replace(/```/g, '').trim();
          parsed = JSON.parse(cleaned);
        } catch (genErr: any) {
          console.error(`[AI Automation] Holiday generation failed for ${contact.id}:`, genErr);
          continue;
        }

        const unifiedMessage = (parsed?.message || parsed?.emailBody || parsed?.smsBody || '').trim();
        if (!parsed || !parsed.subject || !unifiedMessage) {
          continue;
        }

        let assignedChannel: 'email' | 'sms' | 'both' = 'email';
        if (preferredChannel === 'both') {
          if (contact.phone && contact.email) assignedChannel = 'both';
          else if (contact.phone && !contact.email) assignedChannel = 'sms';
          else assignedChannel = 'email';
        } else if (preferredChannel === 'sms' && contact.phone) {
          assignedChannel = 'sms';
        } else {
          assignedChannel = 'email';
        }

        const draftId = `draft_holiday_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
        const draftObj = {
          id: draftId,
          customerId: contact.id,
          customerName: contactName,
          customerEmail: contact.email || '',
          customerPhone: contact.phone || '',
          channel: assignedChannel,
          subject: parsed.subject,
          emailBody: unifiedMessage,
          smsBody: unifiedMessage,
          status: 'pending_review',
          type: 'holiday',
          holidayName: holiday,
          audienceCategory: audience,
          goal: 'gratitude',
          specialOffer: null,
          leadNotes: `Season's Greetings: ${holiday}`,
          createdAt: new Date(),
          updatedAt: new Date()
        };

        try {
          await db.collection('ai_review_queue').doc(draftId).set(draftObj);
          newDrafts.push(draftObj);
        } catch (saveErr) {
          console.error('[AI Automation] Failed to save holiday draft:', saveErr);
        }
      }

      if (newDrafts.length > 0) {
        try {
          await sendGoogleChatMessage(
            `🎁 *71 AI Holiday Outreach - Outbox Updated*\nStaged ${newDrafts.length} holiday draft(s) for *${holiday}* awaiting approval.\n*Review Outbox:* ${baseUrl}/dashboard?tab=ai-automation`
          );
        } catch (chatPingErr) {
          console.warn('[AI Scan] Google Chat holiday ping warning:', chatPingErr);
        }
      }

      return res.status(200).json({
        success: true,
        count: newDrafts.length,
        message: `Successfully drafted ${newDrafts.length} holiday greeting(s) for ${holiday} ready for review.`,
        drafts: newDrafts
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 4. APPROVE & SEND DRAFT FROM REVIEW QUEUE
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'approve_draft') {
      const { draftId, subject, body: messageBody, smsBody: customSmsBody, channel, recipient, customerEmail, customerPhone } = body;
      if (!draftId) {
        return res.status(400).json({ error: 'draftId is required' });
      }

      const draftRef = db.collection('ai_review_queue').doc(draftId);
      const draftSnap = await draftRef.get();
      if (!draftSnap.exists) {
        return res.status(404).json({ error: 'Draft not found' });
      }

      const draft = draftSnap.data()!;
      const bookingUrl = `${baseUrl}/booking`;
      const targetChannel = channel || draft.channel || 'both';
      const finalSubject = subject || draft.subject || 'Follow-Up';

      const emailRecipient = customerEmail || draft.customerEmail || (targetChannel === 'email' ? recipient : undefined);
      const phoneRecipient = customerPhone || draft.customerPhone || (targetChannel === 'sms' ? recipient : undefined);

      const finalEmailMessage = (messageBody || draft.emailBody || draft.smsBody || '').replace(/\[Booking Link\]/gi, bookingUrl);
      const finalSmsMessage = (customSmsBody || draft.smsBody || messageBody || draft.emailBody || '').replace(/\[Booking Link\]/gi, bookingUrl);

      // Validate recipient availability based on targetChannel
      if (targetChannel === 'email' && !emailRecipient) {
        return res.status(400).json({ error: 'No recipient email address on file' });
      }
      if (targetChannel === 'sms' && !phoneRecipient) {
        return res.status(400).json({ error: 'No recipient phone number on file' });
      }
      if (targetChannel === 'both' && !emailRecipient && !phoneRecipient) {
        return res.status(400).json({ error: 'No recipient email address or phone number on file' });
      }

      let emailSent = false;
      let smsSent = false;
      const dispatchErrors: string[] = [];

      // 1. Dispatch Email if applicable
      if ((targetChannel === 'email' || targetChannel === 'both') && emailRecipient) {
        try {
          const emailUser = process.env.SMTP_USER || process.env.EMAIL_USER;
          const emailPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;

          if (emailUser && emailPass) {
            const transporter = nodemailer.createTransport({
              service: 'gmail',
              auth: { user: emailUser, pass: emailPass }
            });
            await transporter.sendMail({
              from: `"${process.env.VITE_COMPANY_NAME || process.env.SITE_NAME || 'Support'}" <${emailUser}>`,
              to: emailRecipient,
              subject: finalSubject,
              html: finalEmailMessage.replace(/\n/g, '<br/>')
            });
          } else {
            console.log(`[AI Dispatch] Mocking Email to ${emailRecipient}: ${finalSubject}`);
          }
          emailSent = true;
        } catch (emailErr: any) {
          console.error(`[AI Dispatch] Email send error to ${emailRecipient}:`, emailErr);
          dispatchErrors.push(`Email error: ${emailErr.message || emailErr}`);
        }
      }

      // 2. Dispatch SMS if applicable
      if ((targetChannel === 'sms' || targetChannel === 'both') && phoneRecipient) {
        try {
          const smsRes = await sendSmsWithDetails(phoneRecipient, finalSmsMessage);
          if (smsRes.success) {
            smsSent = true;
          } else {
            console.warn(`[AI Dispatch] SMS send error to ${phoneRecipient}:`, smsRes.error);
            dispatchErrors.push(`SMS error: ${smsRes.error || 'Failed to dispatch SMS'}`);
          }
        } catch (smsErr: any) {
          console.error(`[AI Dispatch] SMS dispatch exception:`, smsErr);
          dispatchErrors.push(`SMS error: ${smsErr.message || smsErr}`);
        }
      }

      // If neither succeeded when at least one was required, report failure
      if (!emailSent && !smsSent) {
        return res.status(500).json({
          error: `Failed to dispatch follow-up: ${dispatchErrors.join('; ')}`
        });
      }

      const actualSentVia = (emailSent && smsSent) ? 'both' : (emailSent ? 'email' : 'sms');
      const recordedMessage = targetChannel === 'both'
        ? `[Email]:\n${finalEmailMessage}\n\n[SMS]:\n${finalSmsMessage}`
        : (targetChannel === 'sms' ? finalSmsMessage : finalEmailMessage);

      // Mark Draft as Sent
      await draftRef.update({
        status: 'sent',
        sentAt: new Date(),
        sentVia: actualSentVia,
        approvedBy: adminEmail,
        finalMessage: recordedMessage,
        finalSubject,
        dispatchErrors: dispatchErrors.length > 0 ? dispatchErrors : null
      });

      // Update CRM Customer Record
      if (draft.customerId) {
        const followUpRecord = {
          id: `fu_${Date.now()}`,
          type: 'ai_cold_lead_followup',
          title: finalSubject,
          sentVia: actualSentVia,
          sentAt: Date.now(),
          recipient: [emailSent ? emailRecipient : null, smsSent ? phoneRecipient : null].filter(Boolean).join(' & '),
          approvedBy: adminEmail
        };

        const custRef = db.collection('pos_customers').doc(draft.customerId);
        await custRef.set({
          lastFollowUp: followUpRecord,
          lastActivity: new Date()
        }, { merge: true });
      }

      const successMsg = actualSentVia === 'both'
        ? 'Follow-up successfully dispatched via both Email & SMS!'
        : `Follow-up successfully dispatched via ${actualSentVia.toUpperCase()}!${dispatchErrors.length ? ` (${dispatchErrors.join(', ')})` : ''}`;

      return res.status(200).json({
        success: true,
        sentVia: actualSentVia,
        message: successMsg
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 4B. APPROVE & SEND ALL DRAFTS (BATCH DISPATCH)
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'approve_all_drafts') {
      const { type, edits = {} } = body; // type: 'cold_lead' | 'holiday' | 'all'

      const snap = await db.collection('ai_review_queue')
        .where('status', '==', 'pending_review')
        .get();

      if (snap.empty) {
        return res.status(200).json({
          success: true,
          count: 0,
          message: 'No pending drafts to send.'
        });
      }

      let targetDocs = snap.docs;
      if (type === 'holiday') {
        targetDocs = targetDocs.filter((d: any) => d.data().type === 'holiday');
      } else if (type === 'cold_lead') {
        targetDocs = targetDocs.filter((d: any) => d.data().type !== 'holiday');
      }

      if (targetDocs.length === 0) {
        return res.status(200).json({
          success: true,
          count: 0,
          message: `No pending ${type === 'holiday' ? "season's greetings" : 'cold lead follow-ups'} to send.`
        });
      }

      const bookingUrl = `${baseUrl}/booking`;
      let emailTransporter: any = null;
      const emailUser = process.env.SMTP_USER || process.env.EMAIL_USER;
      const emailPass = process.env.SMTP_PASS || process.env.EMAIL_PASS;
      if (emailUser && emailPass) {
        try {
          emailTransporter = nodemailer.createTransport({
            service: 'gmail',
            auth: { user: emailUser, pass: emailPass }
          });
        } catch (e) {
          console.warn('[AI Batch Dispatch] Transporter initialization warning:', e);
        }
      }

      let sentCount = 0;
      let errorCount = 0;
      const batchErrors: string[] = [];

      for (const docSnap of targetDocs) {
        const draft = docSnap.data();
        const draftId = docSnap.id;
        const customEdit = edits[draftId] || {};

        const targetChannel = customEdit.channel || draft.channel || 'both';
        const finalSubject = customEdit.subject || draft.subject || (draft.type === 'holiday' ? "Season's Greetings" : 'Follow-Up');
        const emailRecipient = draft.customerEmail;
        const phoneRecipient = draft.customerPhone;

        const rawEmail = customEdit.body || draft.emailBody || draft.smsBody || '';
        const rawSms = customEdit.smsBody || draft.smsBody || customEdit.body || draft.emailBody || '';

        const finalEmailMessage = rawEmail.replace(/\[Booking Link\]/gi, bookingUrl);
        const finalSmsMessage = rawSms.replace(/\[Booking Link\]/gi, bookingUrl);

        let emailSent = false;
        let smsSent = false;
        const docErrors: string[] = [];

        // 1. Send Email
        if ((targetChannel === 'email' || targetChannel === 'both') && emailRecipient) {
          try {
            if (emailTransporter && emailUser) {
              await emailTransporter.sendMail({
                from: `"${process.env.VITE_COMPANY_NAME || process.env.SITE_NAME || 'Support'}" <${emailUser}>`,
                to: emailRecipient,
                subject: finalSubject,
                html: finalEmailMessage.replace(/\n/g, '<br/>')
              });
            } else {
              console.log(`[AI Batch Dispatch] Mocking Email to ${emailRecipient}: ${finalSubject}`);
            }
            emailSent = true;
          } catch (emErr: any) {
            console.error(`[AI Batch Dispatch] Email failed for ${emailRecipient}:`, emErr);
            docErrors.push(`Email error: ${emErr.message || emErr}`);
          }
        }

        // 2. Send SMS
        if ((targetChannel === 'sms' || targetChannel === 'both') && phoneRecipient) {
          try {
            const smsRes = await sendSmsWithDetails(phoneRecipient, finalSmsMessage);
            if (smsRes.success) {
              smsSent = true;
            } else {
              docErrors.push(`SMS error: ${smsRes.error || 'Failed to dispatch SMS'}`);
            }
          } catch (smsErr: any) {
            console.error(`[AI Batch Dispatch] SMS failed for ${phoneRecipient}:`, smsErr);
            docErrors.push(`SMS error: ${smsErr.message || smsErr}`);
          }
        }

        if (emailSent || smsSent) {
          sentCount++;
          const actualSentVia = (emailSent && smsSent) ? 'both' : (emailSent ? 'email' : 'sms');
          const recordedMessage = targetChannel === 'both'
            ? `[Email]:\n${finalEmailMessage}\n\n[SMS]:\n${finalSmsMessage}`
            : (targetChannel === 'sms' ? finalSmsMessage : finalEmailMessage);

          await docSnap.ref.update({
            status: 'sent',
            sentAt: new Date(),
            sentVia: actualSentVia,
            approvedBy: adminEmail,
            finalMessage: recordedMessage,
            finalSubject,
            dispatchErrors: docErrors.length > 0 ? docErrors : null
          });

          if (draft.customerId) {
            const followUpRecord = {
              id: `fu_${Date.now()}_${sentCount}`,
              type: draft.type === 'holiday' ? 'ai_holiday_greeting' : 'ai_cold_lead_followup',
              title: finalSubject,
              sentVia: actualSentVia,
              sentAt: Date.now(),
              recipient: [emailSent ? emailRecipient : null, smsSent ? phoneRecipient : null].filter(Boolean).join(' & '),
              approvedBy: adminEmail
            };
            await db.collection('pos_customers').doc(draft.customerId).set({
              lastFollowUp: followUpRecord,
              lastActivity: new Date()
            }, { merge: true }).catch(() => {});
          }
        } else {
          errorCount++;
          if (docErrors.length > 0) {
            batchErrors.push(`${draft.customerName || draftId}: ${docErrors.join(', ')}`);
          } else {
            batchErrors.push(`${draft.customerName || draftId}: No valid contact method`);
          }
        }
      }

      return res.status(200).json({
        success: true,
        count: sentCount,
        failedCount: errorCount,
        message: `Successfully dispatched ${sentCount} ${type === 'holiday' ? "season's greetings" : 'follow-up(s)'}!${errorCount > 0 ? ` (${errorCount} could not be delivered)` : ''}`,
        errors: batchErrors.length > 0 ? batchErrors : undefined
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 5. DISMISS DRAFT
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'dismiss_draft') {
      const { draftId } = body;
      if (!draftId) return res.status(400).json({ error: 'draftId is required' });

      await db.collection('ai_review_queue').doc(draftId).update({
        status: 'dismissed',
        dismissedAt: new Date(),
        dismissedBy: adminEmail
      });

      return res.status(200).json({ success: true, message: 'Draft dismissed' });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 5B. DISMISS ALL PENDING DRAFTS
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'dismiss_all_drafts') {
      const { type } = body; // 'cold_lead' | 'holiday' | 'all'
      const snap = await db.collection('ai_review_queue')
        .where('status', '==', 'pending_review')
        .get();

      if (snap.empty) {
        return res.status(200).json({
          success: true,
          count: 0,
          message: 'Review outbox is already empty.'
        });
      }

      let targetDocs = snap.docs;
      if (type === 'holiday') {
        targetDocs = targetDocs.filter((d: any) => d.data().type === 'holiday');
      } else if (type === 'cold_lead') {
        targetDocs = targetDocs.filter((d: any) => d.data().type !== 'holiday');
      }

      const batch = db.batch();
      targetDocs.forEach((d: any) => {
        batch.update(d.ref, {
          status: 'dismissed',
          dismissedAt: new Date(),
          dismissedBy: adminEmail
        });
      });
      await batch.commit();

      return res.status(200).json({
        success: true,
        count: targetDocs.length,
        message: `Dismissed ${targetDocs.length} pending draft(s).`
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 5C. MARK MANUAL FOLLOW-UP (OUTSIDE AUTOMATED CHANNELS)
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'manual_followup') {
      const { customerId, customerEmail, customerName, draftId, note } = body;
      if (!customerId && !customerEmail) {
        return res.status(400).json({ error: 'customerId or customerEmail is required' });
      }

      const noteText = note || 'Admin performed manual outreach directly outside automated channels.';
      const now = new Date();

      // Find and update customer record in pos_customers
      let targetCustId = customerId;
      if (!targetCustId && customerEmail) {
        const snap = await db.collection('pos_customers').where('email', '==', customerEmail.toLowerCase().trim()).limit(1).get();
        if (!snap.empty) targetCustId = snap.docs[0].id;
      }

      if (targetCustId) {
        const custRef = db.collection('pos_customers').doc(targetCustId);
        const custSnap = await custRef.get();
        const currentData = custSnap.exists ? custSnap.data() : {};
        const existingNotes = currentData?.notes || '';
        const updatedNotes = existingNotes
          ? `${existingNotes}\n[${now.toLocaleDateString()} Manual Follow-Up]: ${noteText} (Logged by ${adminEmail})`
          : `[${now.toLocaleDateString()} Manual Follow-Up]: ${noteText} (Logged by ${adminEmail})`;

        await custRef.set({
          lastContacted: now,
          lastActivity: now,
          status: currentData.status === 'lead' ? 'contacted' : (currentData.status || 'contacted'),
          lastFollowUp: {
            id: `manual_${Date.now()}`,
            type: 'manual_followup',
            title: 'Manual Direct Outreach',
            sentVia: 'manual',
            sentAt: Date.now(),
            loggedBy: adminEmail,
            notes: noteText
          },
          notes: updatedNotes
        }, { merge: true });
      }

      // If a draft in ai_review_queue was linked, mark it dismissed/manually_handled
      if (draftId) {
        await db.collection('ai_review_queue').doc(draftId).update({
          status: 'dismissed',
          dismissedReason: 'manual_followup',
          dismissedAt: now,
          dismissedBy: adminEmail
        });
      }

      return res.status(200).json({
        success: true,
        message: `Successfully recorded manual follow-up for ${customerName || customerEmail || 'contact'}. Inactivity timer reset.`
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 6. CONFIRM STAGED PROPOSAL (HUMAN INTERVENTION EXECUTION)
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'confirm_staged_proposal') {
      const { proposal } = body;
      if (!proposal || !proposal.actionType) {
        return res.status(400).json({ error: 'Missing or invalid proposal payload' });
      }

      let executedId = proposal.targetId || null;
      const { actionType, targetCollection, proposedData, isEdit } = proposal;

      if (isEdit && executedId && targetCollection) {
        await db.collection(targetCollection).doc(executedId).set({
          ...proposedData,
          updatedAt: new Date(),
          updatedBy: adminEmail
        }, { merge: true });
      } else if (!isEdit && targetCollection) {
        if (actionType === 'send_sms_message') {
          const smsRes = await sendSmsWithDetails(proposedData.recipient, proposedData.message);
          const docRef = await db.collection('sms_campaigns').add({
            ...proposedData,
            status: smsRes.success ? 'sent' : 'failed',
            error: smsRes.error || null,
            sentAt: new Date(),
            sentBy: adminEmail
          });
          executedId = docRef.id;
        } else {
          const docRef = await db.collection(targetCollection).add({
            ...proposedData,
            createdAt: new Date(),
            createdBy: adminEmail
          });
          executedId = docRef.id;
        }
      }

      // Update proposalStatus in ai_copilot_messages if messageId was provided
      if (body.messageId) {
        try {
          await db.collection('ai_copilot_messages').doc(body.messageId).update({
            proposalStatus: 'confirmed',
            actionExecuted: {
              type: actionType,
              label: proposal.label,
              id: executedId,
              details: proposedData,
              link: proposal.link
            }
          });
        } catch (e) {}
      }

      // Ping Google Chat upon execution
      try {
        await sendGoogleChatMessage(`✅ *71 AI Proposal Confirmed & Committed*\n*Action:* ${proposal.label}\n*Committed by:* ${adminEmail}\n*Link:* ${baseUrl}${proposal.link || '/dashboard'}`);
      } catch (pingErr) {
        console.warn('[AI Proposal] Google Chat ping failed:', pingErr);
      }

      return res.status(200).json({
        success: true,
        reply: `✅ Confirmed & Committed to Firebase: ${proposal.label}`,
        executedAction: {
          type: actionType,
          label: proposal.label,
          id: executedId,
          details: proposedData,
          link: proposal.link
        }
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 7. AGENTIC AI ADMIN COPILOT (CONVERSATIONAL FUNCTION CALLING)
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'copilot_chat') {
      const userMessage = (body.message || '').trim();
      if (!userMessage) {
        return res.status(400).json({ error: 'Message is required' });
      }

      // Load active AI settings
      const settingsSnap = await db.collection('settings').doc('ai_automation').get();
      const savedSettings = settingsSnap.exists ? settingsSnap.data() : {};
      const aiConfig: AIConfig = {
        provider: body.provider || savedSettings.provider || 'gemini',
        endpoint: body.endpoint || savedSettings.endpoint,
        apiKey: body.apiKey || savedSettings.apiKey || process.env.GEMINI_API_KEY,
        model: body.model || savedSettings.model || (savedSettings.provider === 'ollama' ? 'llama3.2:latest' : (process.env.GEMINI_MODEL || ''))
      };

      if (aiConfig.provider === 'gemini' && !aiConfig.apiKey) {
        return res.status(200).json({
          success: true,
          reply: '⚠️ GEMINI_API_KEY is not configured in your environment or Settings. Add your API key or configure a local Ollama endpoint in Settings to enable conversational AI Copilot actions.'
        });
      }

      // Load live business context for system prompt
      const [snapCust, snapItem] = await Promise.all([
        db.collection('pos_customers').limit(15).get().catch(() => ({ docs: [], size: 0 })),
        db.collection('items').limit(15).get().catch(() => ({ docs: [], size: 0 }))
      ]);
      const sampleCustomerNames = snapCust.docs.map((d: any) => d.data().name || `${d.data().firstName || ''} ${d.data().lastName || ''}`.trim()).filter(Boolean).slice(0, 5).join(', ');
      const sampleItemNames = snapItem.docs.map((d: any) => d.data().name || d.data().title || 'Item').filter(Boolean).slice(0, 5).join(', ');

      const liveContextSnippet = `\nLive Business Knowledge State (${new Date().toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })}):` +
        `\n- Total CRM Contacts: ~${snapCust.size}+ in database (Sample names: ${sampleCustomerNames || 'None yet'})` +
        `\n- Total Catalog Items: ~${snapItem.size}+ in database (Sample items: ${sampleItemNames || 'None yet'})`;

      const profile = await resolveDynamicBusinessProfile(db, req);
      const customRules = (savedSettings.customPromptRules || profile.customRules || '').trim();
      const businessKnowledge = getDynamicComprehensiveBusinessKnowledge(profile);

      const systemPrompt = `You are the friendly, conversational AI Operations Copilot for ${profile.name}.
You are a creative technical partner, NOT a stiff corporate robot.
DO NOT use corporate legal names like "${profile.legalName}". Refer to the brand simply as ${profile.shortName || profile.name} or our team.
Keep your tone natural, conversational, authentic, helpful, and down-to-earth.
You have access to administrative tools to inspect business records in real-time and stage actions on behalf of the admin.

${businessKnowledge}

${customRules ? `CUSTOM ADMIN OVERRIDE RULES:\n${customRules}\n` : ''}

AUTONOMOUS MULTI-STEP FUNCTION CALLING & INSPECTION ENGINE:
You have access to two categories of tools:

CATEGORY 1: INSTANT INSPECTION & QUERY TOOLS (Executed immediately server-side)
Use these tools when you need to look up records, retrieve customer info, check inventory/prices, or inspect appointments/invoices before answering:
1. "lookup_customer":
   Args: { "query": string, "status"?: string }
   Description: Searches CRM customers/leads by name, email, phone, or company. Returns full records including email, phone, notes, status, and spending.
2. "lookup_inventory":
   Args: { "query"?: string, "category"?: string }
   Description: Searches products/services catalog, returning title, price in USD, and current stock count.
3. "lookup_bookings":
   Args: { "clientQuery"?: string, "date"?: string }
   Description: Searches appointment calendar by client name/email or date.
4. "lookup_invoices":
   Args: { "clientQuery"?: string, "status"?: string }
    Description: Searches client invoices by customer name, email, or invoice number.
5. "get_business_overview":
   Args: {}
   Description: Retrieves real-time summary counts of contacts, catalog items, bookings, and pending cold lead drafts.
6. "lookup_orders":
   Args: { "query"?: string, "status"?: string, "clientQuery"?: string }
   Description: Searches store and POS orders by order ID, customer name, customer email, or status ("pending", "completed", "paid", etc.).
7. "lookup_deliveries":
   Args: { "status"?: string, "driver"?: string }
   Description: Searches dispatch and delivery orders by status ("pending", "assigned", "out_for_delivery", "delivered") or assigned courier.
8. "lookup_timeclock":
   Args: { "employeeName"?: string, "activeOnly"?: boolean }
   Description: Inspects staff shift entries, roles, and active clock-in/out records.
9. "lookup_discounts":
   Args: {}
   Description: Lists and searches active store and POS discount coupons and percentages.
10. "lookup_gift_cards":
    Args: { "code"?: string, "query"?: string }
    Description: Searches digital gift cards and current remaining balances.
11. "lookup_support_tickets":
    Args: { "status"?: string }
    Description: Queries customer helpdesk tickets and unresolved customer inquiries.
${profile.isAgency ? `12. "lookup_client_retainers":
    Args: { "query"?: string, "clientName"?: string, "repo"?: string, "domain"?: string }
    Description: (Agency Operations Only) Queries client retainer agreements, discretionary terms, repos, and active support SLAs from agency_subscriptions.` : ''}

CATEGORY 2: SAFE ACTION & STAGING TOOLS (Staged as human-in-the-loop proposals)
Use these tools when the admin asks to create or update records in Firebase. Every change will be staged for admin review:
1. "create_customer":
   Args: { "firstName": string, "lastName"?: string, "email"?: string, "phone"?: string, "company"?: string, "notes"?: string, "status"?: "lead"|"client"|"vip" }
   Required: Must have at least a first name or full name, AND either an email address or phone number.
2. "update_customer_status":
   Args: { "customerEmail"?: string, "customerName"?: string, "status": "lead"|"client"|"vip"|"archived", "note"?: string }
   Required: Must have either customerEmail or customerName, AND the target status.
3. "create_inventory_item":
   Args: { "name": string, "price": number, "category"?: string, "description"?: string, "stock"?: number, "requiresShipping"?: boolean }
   Required: Must have item name AND price.
4. "update_inventory_stock":
   Args: { "itemName": string, "stock": number, "price"?: number }
   Required: Must have itemName and stock count.
5. "create_discount_code":
   Args: { "code": string, "discountPercent": number, "description"?: string }
   Required: Must have code name and discountPercent.
6. "create_invoice_draft":
   Args: { "customerName": string, "customerEmail": string, "items": Array<{ "title": string, "price": number, "quantity": number }>, "notes"?: string }
   Required: Must have customerName, customerEmail, and at least one line item with title and price.
7. "create_booking":
   Args: { "clientName": string, "clientEmail": string, "clientPhone"?: string, "serviceTitle": string, "date": string, "time": string, "durationMinutes"?: number }
   Required: Must have clientName, serviceTitle, date, and time.
8. "cancel_booking":
   Args: { "clientEmail"?: string, "clientName"?: string, "bookingId"?: string, "reason"?: string }
   Required: Must specify client name, email, or booking ID.
9. "create_contract_draft":
   Args: { "title": string, "clientName": string, "clientEmail": string, "contentMarkdown"?: string }
   Required: Must have contract title, clientName, and clientEmail.
10. "create_blog_post":
    Args: { "title": string, "excerpt"?: string, "content": string, "category"?: string, "status"?: "draft"|"published", "tags"?: string[] }
    Required: Must have title and content.
11. "create_event":
    Args: { "title": string, "date": string, "time"?: string, "location"?: string, "price"?: number, "capacity"?: number, "description"?: string }
    Required: Must have title and date.
12. "send_sms_message":
    Args: { "recipientPhone": string, "message": string }
    Required: Must have recipientPhone and message text.
13. "create_email_campaign":
    Args: { "subject": string, "previewText"?: string, "contentHtml": string }
    Required: Must have subject and contentHtml.
14. "update_announcement_banner":
    Args: { "message": string, "enabled": boolean, "linkText"?: string, "linkUrl"?: string }
    Required: Must have banner message text.
15. "trigger_cold_lead_scan":
    Args: { "thresholdHours"?: number, "tone"?: string }
16. "trigger_holiday_outreach":
    Args: { "holiday": string, "audience"?: "all"|"clients"|"leads"|"vip", "specialOffer"?: string, "tone"?: string }
    Required: Must specify holiday name (e.g. "Thanksgiving", "Christmas", "New Year's").
17. "update_order_status":
    Args: { "orderId": string, "status": "pending"|"paid"|"fulfilled"|"completed"|"cancelled", "note"?: string }
    Required: Must have orderId and status.
17. "assign_delivery_driver":
    Args: { "orderId": string, "driverEmail": string, "driverName"?: string }
    Required: Must have orderId and driverEmail.
18. "add_customer_note":
    Args: { "customerEmail"?: string, "customerName"?: string, "note": string }
    Required: Must have either customerEmail or customerName, AND note text.
19. "create_gift_card":
    Args: { "amount": number, "code"?: string, "recipientName"?: string, "recipientEmail"?: string, "expiresAt"?: string }
    Required: Must have amount.
20. "archive_inventory_item":
    Args: { "itemName"?: string, "itemId"?: string, "archive": boolean }
    Required: Must have itemName or itemId, AND archive (boolean).
${profile.isAgency ? `21. "record_sla_session":
    Args: { "clientQuery": string, "summary": string, "deliverables"?: string, "durationMinutes"?: number }
    Required: Must have clientQuery and summary of work performed under discretionary retainer.` : ''}

AUTONOMOUS THINKING & REASONING PROTOCOL:
- When the admin asks to do something that requires existing information (e.g. "Find Sarah's email and invoice her $200", "What stock do we have for Item X?", "Check if we have appointments tomorrow"):
  1. DO NOT guess or hallucinate! Call an inspection tool first (e.g. "lookup_customer", "lookup_inventory", "lookup_orders").
  2. The server will execute the inspection immediately and return the database records to you.
  3. You can continue thinking and call another tool if needed.
  4. Once you have all required parameters, produce the action proposal or final answer.
- If the admin asks to perform an action but necessary details cannot be found in the database and were not provided in the prompt, reply conversationally in plain text asking for the missing info.

CRITICAL TOOL CALL FORMAT:
When calling ANY tool (inspection or staging), output valid JSON in this exact structure:
\`\`\`json
{
  "tool": "action_or_query_name",
  "args": { ... },
  "reply": "Friendly explanation of what you are inspecting, executing, or staging."
}
\`\`\`
If you are answering a general question or providing analysis without calling a tool, respond in natural markdown without JSON wrapper.`;

      let conversationHistory = '';
      if (Array.isArray(body.history) && body.history.length > 0) {
        conversationHistory = `\nRecent Conversation Turns:\n` +
          body.history.slice(-8).map((h: any) => `${h.sender === 'user' ? 'Admin' : 'Copilot'}: ${h.text}`).join('\n') + '\n';
      }

      // ───────────────────────────────────────────────────────────────────────
      // AGENTIC MULTI-STEP REASONING & FUNCTION CALLING LOOP (UP TO 5 STEPS)
      // ───────────────────────────────────────────────────────────────────────
      let loopCount = 0;
      const maxLoops = 5;
      let currentPrompt = `${systemPrompt}${liveContextSnippet}${conversationHistory}\nAdmin Request: "${userMessage}"`;
      let respText = '';
      let stagedProposal: any = null;
      let executedAction: any = null;
      let finalReply = '';
      const reasoningTrace: Array<{ step: number; tool: string; args: any; resultSummary: string }> = [];

      while (loopCount < maxLoops) {
        loopCount++;
        try {
          respText = await callAI(aiConfig, currentPrompt, false);
        } catch (genErr: any) {
          console.error(`[Copilot Loop ${loopCount}] Generation error:`, genErr);
          if (loopCount === 1) {
            return res.status(200).json({
              success: true,
              reply: `⚠️ AI Copilot error communicating with ${aiConfig.provider?.toUpperCase()} (${aiConfig.model}): ${genErr.message || 'Please check your API key, endpoint, or model availability.'}`
            });
          }
          break;
        }

        const jsonMatch = respText.match(/```json\s*([\s\S]*?)\s*```/) || respText.match(/\{[\s\S]*"tool"[\s\S]*\}/);
        if (!jsonMatch) {
          finalReply = respText;
          break;
        }

        let parsed: any = null;
        try {
          const rawJson = jsonMatch[1] || jsonMatch[0];
          parsed = JSON.parse(rawJson);
        } catch (parseErr) {
          finalReply = respText;
          break;
        }

        const toolName = parsed.tool;
        const toolArgs = parsed.args || {};

        // ── 1. Inspection Tool: Execute immediately and loop back for next thought ──
        if ([
          'lookup_customer',
          'lookup_inventory',
          'lookup_bookings',
          'lookup_invoices',
          'get_business_overview',
          'lookup_orders',
          'lookup_deliveries',
          'lookup_timeclock',
          'lookup_discounts',
          'lookup_gift_cards',
          'lookup_support_tickets',
          'lookup_client_retainers'
        ].includes(toolName)) {
          const queryResult = await executeReadTool(db, toolName, toolArgs);
          const resultCount = Array.isArray(queryResult) ? `${queryResult.length} record(s)` : 'data summary';
          reasoningTrace.push({
            step: loopCount,
            tool: toolName,
            args: toolArgs,
            resultSummary: `Looked up ${toolName} -> Found ${resultCount}`
          });

          // Feed result back into the prompt for continuous reasoning
          currentPrompt += `\n\n[Step ${loopCount} Inspection Executed]: Called "${toolName}" with args ${JSON.stringify(toolArgs)}.\n[Inspection Result Data]: ${JSON.stringify(queryResult)}\n\nContinue reasoning to fulfill the admin request: "${userMessage}". If you need further data, call another inspection tool. If you have enough information, produce the final staged action proposal or your conversational answer.`;
          continue; // Loop continues!
        }

        // ── 2. Staging Action Tool: Parse and construct proposal, then exit loop ──
        if (parsed.reply) finalReply = parsed.reply;
        const propId = `prop_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;

        // 1. CRM: Create Customer
        if (parsed.tool === 'create_customer') {
          const { firstName, lastName, email, phone, company, notes, status } = parsed.args;
          const newCustomerData = {
            firstName: firstName || 'New',
            lastName: lastName || 'Customer',
            name: `${firstName || ''} ${lastName || ''}`.trim() || 'New Customer',
            email: email || '',
            phone: phone || '',
            company: company || '',
            notes: notes || 'Created via AI Copilot',
            status: status || 'lead',
            totalSpent: 0,
            orderCount: 0
          };

          stagedProposal = {
            proposalId: propId,
            actionType: 'create_customer',
            label: `Create Customer: ${newCustomerData.name}`,
            isEdit: false,
            targetCollection: 'pos_customers',
            proposedData: newCustomerData,
            summary: `Register customer ${newCustomerData.name} (${email || 'no email'}) in CRM with status "${newCustomerData.status}".`,
            link: `/dashboard?tab=crm`
          };
          break;
        }

        // 2. CRM: Update Customer Status (EDIT - DIFF REQUIRED)
        if (parsed.tool === 'update_customer_status') {
          const { customerEmail, customerName, status, note } = parsed.args;
          let targetId: string | null = null;
          let targetData: any = null;

          const custSnap = await db.collection('pos_customers').get();
          custSnap.forEach((d: any) => {
            const data = d.data();
            if (customerEmail && data.email && data.email.toLowerCase() === customerEmail.toLowerCase()) {
              targetId = d.id; targetData = data;
            } else if (!targetId && customerName && data.name && data.name.toLowerCase().includes(customerName.toLowerCase())) {
              targetId = d.id; targetData = data;
            }
          });

          if (targetId && targetData) {
            const beforeStatus = targetData.status || targetData.lifecycleStatus || 'lead';
            const beforeNotes = targetData.notes || '(no notes)';
            const afterNotes = note ? (targetData.notes ? `${targetData.notes}\n[AI Update]: ${note}` : note) : beforeNotes;

            const updatePayload: any = {
              status: status || 'client',
              lifecycleStatus: status || 'client',
              lastActivity: new Date()
            };
            if (note) updatePayload.notes = afterNotes;

            stagedProposal = {
              proposalId: propId,
              actionType: 'update_customer_status',
              label: `Update Customer Status: ${targetData.name || customerEmail}`,
              isEdit: true,
              targetCollection: 'pos_customers',
              targetId,
              before: { status: beforeStatus, notes: beforeNotes },
              after: { status: status || 'client', notes: afterNotes },
              diff: [
                { field: 'Customer Status', before: beforeStatus, after: status || 'client' },
                ...(note ? [{ field: 'Staff Notes', before: beforeNotes, after: `Appended: "${note}"` }] : [])
              ],
              proposedData: updatePayload,
              summary: `Transition ${targetData.name || customerEmail} from "${beforeStatus}" to "${status || 'client'}".`,
              link: `/dashboard?tab=crm`
            };
          }
          break;
        }

        // 3. Store: Create Item
          if (parsed.tool === 'create_inventory_item') {
            const { name, price, category, description, stock, requiresShipping } = parsed.args;
            const newItemData = {
              name: name || 'New Item',
              price: Math.round((Number(price) || 0) * 100),
              category: category || 'General',
              description: description || '',
              stock: stock !== undefined ? Number(stock) : 100,
              trackInventory: stock !== undefined,
              requiresShipping: !!requiresShipping,
              active: true
            };

            stagedProposal = {
              proposalId: propId,
              actionType: 'create_inventory_item',
              label: `Create Catalog Product: ${newItemData.name}`,
              isEdit: false,
              targetCollection: 'items',
              proposedData: newItemData,
              summary: `Add "${newItemData.name}" ($${(Number(price) || 0).toFixed(2)}) to store catalog under category "${newItemData.category}".`,
              link: `/dashboard?tab=inventory`
            };
          }

          // 4. Store: Update Stock / Price (EDIT - DIFF REQUIRED)
          if (parsed.tool === 'update_inventory_stock') {
            const { itemName, stock, price } = parsed.args;
            let foundId: string | null = null;
            let currentData: any = null;

            const itemsSnap = await db.collection('items').get();
            itemsSnap.forEach((d: any) => {
              const it = d.data();
              if (it.name && it.name.toLowerCase().includes((itemName || '').toLowerCase())) {
                foundId = d.id; currentData = it;
              }
            });

            if (foundId && currentData) {
              const updateData: any = {};
              const diffArr: any[] = [];
              const beforeObj: any = {};
              const afterObj: any = {};

              if (stock !== undefined) {
                updateData.stock = Number(stock);
                diffArr.push({ field: 'Stock Count', before: `${currentData.stock ?? 0} units`, after: `${stock} units` });
                beforeObj.stock = currentData.stock ?? 0;
                afterObj.stock = Number(stock);
              }
              if (price !== undefined) {
                updateData.price = Math.round(Number(price) * 100);
                diffArr.push({ field: 'Price', before: `$${((currentData.price || 0) / 100).toFixed(2)}`, after: `$${Number(price).toFixed(2)}` });
                beforeObj.price = `$${((currentData.price || 0) / 100).toFixed(2)}`;
                afterObj.price = `$${Number(price).toFixed(2)}`;
              }

              stagedProposal = {
                proposalId: propId,
                actionType: 'update_inventory_stock',
                label: `Update Item: ${currentData.name}`,
                isEdit: true,
                targetCollection: 'items',
                targetId: foundId,
                before: beforeObj,
                after: afterObj,
                diff: diffArr,
                proposedData: updateData,
                summary: `Adjust stock/pricing for "${currentData.name}".`,
                link: `/dashboard?tab=inventory`
              };
            }
          }

          // 5. Discounts: Create Code
          if (parsed.tool === 'create_discount_code') {
            const { code, discountPercent, description } = parsed.args;
            const cleanCode = (code || 'PROMO').toUpperCase().replace(/[^A-Z0-9]/g, '');
            const newDiscount = {
              code: cleanCode,
              percent: Number(discountPercent) || 10,
              description: description || 'Generated by AI Copilot',
              active: true,
              usedCount: 0
            };

            stagedProposal = {
              proposalId: propId,
              actionType: 'create_discount_code',
              label: `Create Coupon Code: ${cleanCode}`,
              isEdit: false,
              targetCollection: 'discounts',
              proposedData: newDiscount,
              summary: `Generate active promo code "${cleanCode}" for ${newDiscount.percent}% discount at checkout.`,
              link: `/dashboard?tab=discounts`
            };
          }

          // 6. Invoicing: Create Invoice Draft
          if (parsed.tool === 'create_invoice_draft') {
            const { customerName, customerEmail, items, notes } = parsed.args;
            const invNum = `INV-${Date.now().toString().slice(-6)}`;
            const lineItems = Array.isArray(items) ? items.map((it: any) => ({
              title: it.title || 'Service',
              price: Number(it.price) || 0,
              quantity: Number(it.quantity) || 1,
              total: (Number(it.price) || 0) * (Number(it.quantity) || 1)
            })) : [{ title: 'Consultation / Service', price: 100, quantity: 1, total: 100 }];

            const subtotal = lineItems.reduce((acc: number, it: any) => acc + it.total, 0);

            const newInvoice = {
              invoiceNumber: invNum,
              customerName: customerName || 'Valued Client',
              customerEmail: customerEmail || '',
              items: lineItems,
              subtotal,
              total: subtotal,
              status: 'draft',
              notes: notes || 'Drafted via AI Operations Copilot'
            };

            stagedProposal = {
              proposalId: propId,
              actionType: 'create_invoice_draft',
              label: `Draft Invoice: ${invNum} ($${subtotal})`,
              isEdit: false,
              targetCollection: 'invoices',
              proposedData: newInvoice,
              summary: `Draft invoice ${invNum} for ${newInvoice.customerName} (${newInvoice.customerEmail}) totaling $${subtotal}.`,
              link: `/dashboard?tab=invoicing`
            };
          }

          // 7. Bookings: Schedule Appointment
          if (parsed.tool === 'create_booking') {
            const { clientName, clientEmail, clientPhone, serviceTitle, date, time, durationMinutes } = parsed.args;
            const bookingDoc = {
              name: clientName || 'Client',
              email: clientEmail || '',
              phone: clientPhone || '',
              service: serviceTitle || 'Consultation',
              date: date || new Date().toISOString().split('T')[0],
              time: time || '14:00',
              duration: Number(durationMinutes) || 60,
              status: 'confirmed',
              source: 'AI Copilot Booking'
            };

            stagedProposal = {
              proposalId: propId,
              actionType: 'create_booking',
              label: `Schedule Booking for ${bookingDoc.name}`,
              isEdit: false,
              targetCollection: 'bookings',
              proposedData: bookingDoc,
              summary: `Reserve slot for ${bookingDoc.name} on ${bookingDoc.date} at ${bookingDoc.time} (${bookingDoc.service}).`,
              link: `/dashboard?tab=booking`
            };
          }

          // 8. Bookings: Cancel Appointment (EDIT - DIFF REQUIRED)
          if (parsed.tool === 'cancel_booking') {
            const { clientEmail, clientName, bookingId, reason } = parsed.args;
            let targetBookingId = bookingId;
            let currentBooking: any = null;

            const bookSnap = await db.collection('bookings').get();
            bookSnap.forEach((d: any) => {
              const b = d.data();
              if (targetBookingId && d.id === targetBookingId) {
                currentBooking = b;
              } else if (!targetBookingId && clientEmail && b.email && b.email.toLowerCase() === clientEmail.toLowerCase()) {
                targetBookingId = d.id; currentBooking = b;
              } else if (!targetBookingId && clientName && b.name && b.name.toLowerCase().includes(clientName.toLowerCase())) {
                targetBookingId = d.id; currentBooking = b;
              }
            });

            if (targetBookingId && currentBooking) {
              const beforeStatus = currentBooking.status || 'confirmed';
              stagedProposal = {
                proposalId: propId,
                actionType: 'cancel_booking',
                label: `Cancel Booking: ${currentBooking.name || targetBookingId}`,
                isEdit: true,
                targetCollection: 'bookings',
                targetId: targetBookingId,
                before: { status: beforeStatus },
                after: { status: 'cancelled', reason: reason || 'Cancelled by admin' },
                diff: [
                  { field: 'Booking Status', before: beforeStatus, after: 'cancelled' },
                  { field: 'Cancellation Reason', before: '(none)', after: reason || 'Cancelled by admin' }
                ],
                proposedData: {
                  status: 'cancelled',
                  cancelledReason: reason || 'Cancelled via AI Copilot',
                  cancelledAt: new Date()
                },
                summary: `Cancel booking for ${currentBooking.name || 'Client'} and release time slot.`,
                link: `/dashboard?tab=booking`
              };
            }
          }

          // 9. Contracts: Create Contract Draft
          if (parsed.tool === 'create_contract_draft') {
            const { title, clientName, clientEmail, contentMarkdown } = parsed.args;
            const newContract = {
              title: title || 'Service Agreement',
              clientName: clientName || 'Client',
              clientEmail: clientEmail || '',
              content: contentMarkdown || `# ${title || 'Agreement'}\n\nThis agreement is made between Seventy One Services and ${clientName || 'Client'}.`,
              status: 'draft'
            };

            stagedProposal = {
              proposalId: propId,
              actionType: 'create_contract_draft',
              label: `Draft Contract: ${newContract.title}`,
              isEdit: false,
              targetCollection: 'contracts',
              proposedData: newContract,
              summary: `Draft scope agreement "${newContract.title}" for ${newContract.clientName} (${newContract.clientEmail}).`,
              link: `/dashboard?tab=contracts`
            };
          }

          // 10. Content: Create Blog Post
          if (parsed.tool === 'create_blog_post') {
            const { title, excerpt, content, category, status, tags } = parsed.args;
            const cleanSlug = (title || 'post').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
            const isPub = status === 'published';

            const newPost = {
              title: title || 'New Article',
              slug: cleanSlug,
              excerpt: excerpt || '',
              content: content || '',
              category: category || 'Updates',
              tags: tags || ['Platform'],
              published: isPub,
              status: isPub ? 'published' : 'draft',
              author: adminEmail || 'Admin'
            };

            stagedProposal = {
              proposalId: propId,
              actionType: 'create_blog_post',
              label: `Create Blog Post: "${newPost.title}"`,
              isEdit: false,
              targetCollection: 'posts',
              proposedData: newPost,
              summary: `Create ${isPub ? 'published' : 'draft'} article "${newPost.title}".`,
              link: `/dashboard?tab=blog`
            };
          }

          // 11. Events: Create Event
          if (parsed.tool === 'create_event') {
            const { title, date, time, location, price, capacity, description } = parsed.args;
            const newEvent = {
              title: title || 'Upcoming Event',
              date: date || new Date().toISOString().split('T')[0],
              time: time || '19:00',
              location: location || 'Online Event',
              price: price !== undefined ? Number(price) : 0,
              capacity: capacity ? Number(capacity) : 100,
              description: description || '',
              active: true
            };

            stagedProposal = {
              proposalId: propId,
              actionType: 'create_event',
              label: `Host Event: "${newEvent.title}"`,
              isEdit: false,
              targetCollection: 'events',
              proposedData: newEvent,
              summary: `Schedule event "${newEvent.title}" on ${newEvent.date} at ${newEvent.time}.`,
              link: `/dashboard?tab=events`
            };
          }

          // 12. Messaging: Direct SMS Send
          if (parsed.tool === 'send_sms_message') {
            const { recipientPhone, message } = parsed.args;
            stagedProposal = {
              proposalId: propId,
              actionType: 'send_sms_message',
              label: `Send SMS to ${recipientPhone}`,
              isEdit: false,
              targetCollection: 'sms_campaigns',
              proposedData: { recipient: recipientPhone, message },
              summary: `Dispatch SMS to ${recipientPhone}: "${message}"`,
              link: `/dashboard?tab=smsblasts`
            };
          }

          // 13. Email: Create Email Campaign
          if (parsed.tool === 'create_email_campaign') {
            const { subject, previewText, contentHtml } = parsed.args;
            const newCampaign = {
              subject: subject || 'Announcement',
              previewText: previewText || '',
              body: contentHtml || '',
              status: 'draft',
              recipientCount: 0
            };

            stagedProposal = {
              proposalId: propId,
              actionType: 'create_email_campaign',
              label: `Email Campaign: "${newCampaign.subject}"`,
              isEdit: false,
              targetCollection: 'email_campaigns',
              proposedData: newCampaign,
              summary: `Draft broadcast campaign "${newCampaign.subject}".`,
              link: `/dashboard?tab=emailblasts`
            };
          }

          // 14. Settings: Update Announcement Banner (EDIT - DIFF REQUIRED)
          if (parsed.tool === 'update_announcement_banner') {
            const { message, enabled, linkText, linkUrl } = parsed.args;
            const bannerSnap = await db.collection('settings').doc('announcement').get();
            const currentBanner = bannerSnap.exists ? bannerSnap.data() : {};

            const beforeText = currentBanner?.message || '(empty)';
            const beforeEnabled = currentBanner?.enabled ? 'Active (Visible)' : 'Disabled (Hidden)';
            const afterText = message || '';
            const afterEnabled = enabled !== false ? 'Active (Visible)' : 'Disabled (Hidden)';

            stagedProposal = {
              proposalId: propId,
              actionType: 'update_announcement_banner',
              label: 'Update Global Announcement Banner',
              isEdit: true,
              targetCollection: 'settings',
              targetId: 'announcement',
              before: { message: beforeText, enabled: beforeEnabled, linkUrl: currentBanner?.linkUrl || '(none)' },
              after: { message: afterText, enabled: afterEnabled, linkUrl: linkUrl || '(none)' },
              diff: [
                { field: 'Banner Text', before: beforeText, after: afterText },
                { field: 'Visibility Status', before: beforeEnabled, after: afterEnabled },
                ...(linkUrl !== undefined ? [{ field: 'Target Link', before: currentBanner?.linkUrl || '(none)', after: linkUrl || '(none)' }] : [])
              ],
              proposedData: {
                message: afterText,
                enabled: enabled !== false,
                linkText: linkText || '',
                linkUrl: linkUrl || ''
              },
              summary: `Update sitewide header banner to: "${afterText}" (${afterEnabled}).`,
              link: `/dashboard?tab=settings`
            };
          }

          // 15. Automations: Trigger Cold Lead Scan
          if (parsed.tool === 'trigger_cold_lead_scan') {
            const scanThreshold = Number(parsed.args.thresholdHours) || 48;
            executedAction = {
              type: 'trigger_cold_lead_scan',
              label: 'Cold Lead Outbox Scanned',
              id: `scan_${Date.now()}`,
              details: { threshold: `${scanThreshold} hours`, queue: 'Review Queue Ready' },
              link: `/dashboard?tab=ai-automation`
            };
          }

          // 16. Automations: Trigger Holiday Outreach
          if (parsed.tool === 'trigger_holiday_outreach') {
            const holidayName = parsed.args.holiday || 'Holiday Season';
            const aud = parsed.args.audience || 'all';
            executedAction = {
              type: 'trigger_holiday_outreach',
              label: `Holiday Outreach Staged: ${holidayName}`,
              id: `holiday_${Date.now()}`,
              details: { holiday: holidayName, audience: aud, offer: parsed.args.specialOffer || 'Standard Greetings', queue: 'Review Queue Ready' },
              link: `/dashboard?tab=ai-automation`
            };
          }

          // 16. Orders: Update Order Status (EDIT - DIFF REQUIRED)
          if (parsed.tool === 'update_order_status') {
            const { orderId, status, note } = parsed.args;
            let targetId = orderId;
            let targetCollection = 'pos_orders';
            let orderData: any = null;

            if (targetId) {
              const docSnap = await db.collection('pos_orders').doc(targetId).get().catch(() => null);
              if (docSnap && docSnap.exists) {
                orderData = docSnap.data();
              } else {
                const altSnap = await db.collection('orders').doc(targetId).get().catch(() => null);
                if (altSnap && altSnap.exists) {
                  targetCollection = 'orders';
                  orderData = altSnap.data();
                }
              }
            }

            if (!orderData && orderId) {
              const snap = await db.collection('pos_orders').limit(50).get().catch(() => ({ docs: [] }));
              for (const d of snap.docs) {
                const od = d.data();
                if (d.id.toLowerCase().includes(String(orderId).toLowerCase()) ||
                    (od.customerName && od.customerName.toLowerCase().includes(String(orderId).toLowerCase()))) {
                  targetId = d.id;
                  orderData = od;
                  targetCollection = 'pos_orders';
                  break;
                }
              }
            }

            if (targetId && orderData) {
              const beforeStatus = orderData.status || 'pending';
              const proposedUpdate: any = {
                status: status || 'completed',
                updatedAt: new Date()
              };
              if (note) proposedUpdate.orderNotes = note;

              stagedProposal = {
                proposalId: propId,
                actionType: 'update_order_status',
                label: `Update Order #${targetId.slice(0, 8)} Status`,
                isEdit: true,
                targetCollection,
                targetId,
                before: { status: beforeStatus },
                after: { status: status || 'completed', ...(note ? { note } : {}) },
                diff: [
                  { field: 'Order Status', before: beforeStatus, after: status || 'completed' },
                  ...(note ? [{ field: 'Order Notes', before: orderData.orderNotes || '(none)', after: note }] : [])
                ],
                proposedData: proposedUpdate,
                summary: `Update Order #${targetId.slice(0, 8)} (${orderData.customerName || 'Customer'}) status from "${beforeStatus}" to "${status || 'completed'}".`,
                link: `/dashboard?tab=orders`
              };
            }
          }

          // 17. Logistics: Assign Delivery Driver (EDIT - DIFF REQUIRED)
          if (parsed.tool === 'assign_delivery_driver') {
            const { orderId, driverEmail, driverName } = parsed.args;
            let targetId = orderId;
            let targetCollection = 'pos_orders';
            let orderData: any = null;

            if (targetId) {
              const docSnap = await db.collection('pos_orders').doc(targetId).get().catch(() => null);
              if (docSnap && docSnap.exists) {
                orderData = docSnap.data();
              } else {
                const altSnap = await db.collection('dispatch_orders').doc(targetId).get().catch(() => null);
                if (altSnap && altSnap.exists) {
                  targetCollection = 'dispatch_orders';
                  orderData = altSnap.data();
                }
              }
            }

            if (!orderData && orderId) {
              const snap = await db.collection('pos_orders').where('fulfillmentMethod', '==', 'local_delivery').limit(30).get().catch(() => ({ docs: [] }));
              for (const d of snap.docs) {
                const od = d.data();
                if (d.id.toLowerCase().includes(String(orderId).toLowerCase()) ||
                    (od.customerName && od.customerName.toLowerCase().includes(String(orderId).toLowerCase()))) {
                  targetId = d.id;
                  orderData = od;
                  break;
                }
              }
            }

            if (targetId && orderData) {
              const beforeDriver = orderData.driverEmail || orderData.driverName || 'Unassigned';
              const assignedEmail = driverEmail || driverName || 'courier';
              const proposedUpdate: any = {
                driverEmail: assignedEmail,
                driverName: driverName || driverEmail,
                driverStatus: 'assigned',
                updatedAt: new Date()
              };

              stagedProposal = {
                proposalId: propId,
                actionType: 'assign_delivery_driver',
                label: `Assign Courier: Order #${targetId.slice(0, 8)}`,
                isEdit: true,
                targetCollection,
                targetId,
                before: { driver: beforeDriver, driverStatus: orderData.driverStatus || 'unassigned' },
                after: { driver: assignedEmail, driverStatus: 'assigned' },
                diff: [
                  { field: 'Assigned Courier', before: beforeDriver, after: assignedEmail },
                  { field: 'Driver Status', before: orderData.driverStatus || 'unassigned', after: 'assigned' }
                ],
                proposedData: proposedUpdate,
                summary: `Assign courier ${assignedEmail} to delivery #${targetId.slice(0, 8)} for ${orderData.customerName || 'Customer'}.`,
                link: `/dashboard?tab=deliveries`
              };
            }
          }

          // 18. CRM: Add Customer Activity Note (EDIT - DIFF REQUIRED)
          if (parsed.tool === 'add_customer_note') {
            const { customerEmail, customerName, note } = parsed.args;
            let targetId: string | null = null;
            let targetData: any = null;

            const custSnap = await db.collection('pos_customers').get();
            custSnap.forEach((d: any) => {
              const data = d.data();
              if (customerEmail && data.email && data.email.toLowerCase() === customerEmail.toLowerCase()) {
                targetId = d.id; targetData = data;
              } else if (!targetId && customerName && data.name && data.name.toLowerCase().includes(customerName.toLowerCase())) {
                targetId = d.id; targetData = data;
              }
            });

            if (targetId && targetData) {
              const beforeNotes = targetData.notes || '(no notes)';
              const timestamp = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
              const afterNotes = targetData.notes ? `${targetData.notes}\n[${timestamp} Staff Note]: ${note}` : `[${timestamp} Staff Note]: ${note}`;

              stagedProposal = {
                proposalId: propId,
                actionType: 'add_customer_note',
                label: `Add Note: ${targetData.name || customerEmail}`,
                isEdit: true,
                targetCollection: 'pos_customers',
                targetId,
                before: { notes: beforeNotes },
                after: { notes: afterNotes },
                diff: [
                  { field: 'CRM Staff Notes', before: beforeNotes, after: `Appended: "${note}"` }
                ],
                proposedData: {
                  notes: afterNotes,
                  lastActivity: new Date()
                },
                summary: `Append operational note to ${targetData.name || customerEmail}'s CRM profile.`,
                link: `/dashboard?tab=crm`
              };
            }
          }

          // 19. Store: Issue Gift Card
          if (parsed.tool === 'create_gift_card') {
            const { amount, code, recipientName, recipientEmail, expiresAt } = parsed.args;
            const cleanCode = (code || `GC-${Math.random().toString(36).substring(2, 8).toUpperCase()}`).toUpperCase().trim();
            const cardAmount = Number(amount) || 25;

            const newCardData = {
              code: cleanCode,
              initialBalance: cardAmount,
              balance: cardAmount,
              currentBalance: cardAmount,
              recipientName: recipientName || '',
              recipientEmail: recipientEmail || '',
              active: true,
              status: 'active',
              createdAt: new Date(),
              expiresAt: expiresAt || null
            };

            stagedProposal = {
              proposalId: propId,
              actionType: 'create_gift_card',
              label: `Issue Gift Card: ${cleanCode} ($${cardAmount})`,
              isEdit: false,
              targetCollection: 'gift_cards',
              proposedData: newCardData,
              summary: `Issue digital gift card code "${cleanCode}" loaded with $${cardAmount.toFixed(2)}${recipientEmail ? ` for ${recipientEmail}` : ''}.`,
              link: `/dashboard?tab=giftcards`
            };
          }

          // 20. Store: Archive / Unarchive Catalog Item (EDIT - DIFF REQUIRED)
          if (parsed.tool === 'archive_inventory_item') {
            const { itemName, itemId, archive } = parsed.args;
            let targetId = itemId;
            let itemData: any = null;

            if (targetId) {
              const snap = await db.collection('items').doc(targetId).get().catch(() => null);
              if (snap && snap.exists) itemData = snap.data();
            }

            if (!itemData && itemName) {
              const itemsSnap = await db.collection('items').get().catch(() => ({ docs: [] }));
              for (const d of itemsSnap.docs) {
                const it = d.data();
                if (it.name && it.name.toLowerCase().includes(itemName.toLowerCase())) {
                  targetId = d.id;
                  itemData = it;
                  break;
                }
              }
            }

            if (targetId && itemData) {
              const shouldArchive = archive !== false;
              const beforeActive = itemData.active !== false ? 'Active' : 'Archived';
              const afterActive = shouldArchive ? 'Archived' : 'Active';

              stagedProposal = {
                proposalId: propId,
                actionType: 'archive_inventory_item',
                label: `${shouldArchive ? 'Archive' : 'Unarchive'} Item: ${itemData.name}`,
                isEdit: true,
                targetCollection: 'items',
                targetId,
                before: { status: beforeActive },
                after: { status: afterActive },
                diff: [
                  { field: 'Catalog Visibility', before: beforeActive, after: afterActive }
                ],
                proposedData: {
                  active: !shouldArchive,
                  updatedAt: new Date()
                },
                summary: `${shouldArchive ? 'Archive' : 'Restore'} "${itemData.name}" in public store catalog.`,
                link: `/dashboard?tab=inventory`
              };
            }
          }

          // 21. Agency Operations Only: Record Retainer SLA Support Session (EDIT - DIFF REQUIRED)
          if (profile.isAgency && parsed.tool === 'record_sla_session') {
            const { clientQuery, summary, deliverables, durationMinutes } = parsed.args;
            let targetSubId: string | null = null;
            let subData: any = null;

            const snap = await db.collection('agency_subscriptions').get().catch(() => ({ docs: [] }));
            const query = String(clientQuery || '').toLowerCase().trim();
            snap.forEach((d: any) => {
              const data = d.data();
              const clientName = String(data.clientName || '').toLowerCase();
              const clientEmail = String(data.clientEmail || '').toLowerCase();
              const repo = String(data.repoUrl || data.websiteRepo || '').toLowerCase();
              const domain = String(data.customDomain || '').toLowerCase();
              if (query && (clientName.includes(query) || clientEmail.includes(query) || repo.includes(query) || domain.includes(query) || d.id === query)) {
                if (!targetSubId) {
                  targetSubId = d.id;
                  subData = data;
                }
              }
            });

            if (targetSubId && subData) {
              const sessionDate = new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
              const sessionObj = {
                date: sessionDate,
                timestamp: Date.now(),
                summary: summary || 'Routine support and cloud updates',
                deliverables: deliverables || '',
                durationMinutes: Number(durationMinutes) || 30,
                loggedBy: adminEmail
              };

              const existingSessions = Array.isArray(subData.supportSessions) ? subData.supportSessions : [];
              const updatedSessions = [sessionObj, ...existingSessions].slice(0, 50);

              stagedProposal = {
                proposalId: propId,
                actionType: 'record_sla_session',
                label: `Log Retainer SLA Session: ${subData.clientName || 'Client'}`,
                isEdit: true,
                targetCollection: 'agency_subscriptions',
                targetId: targetSubId,
                before: { lastSession: subData.lastSession?.summary || '(none recorded)' },
                after: { lastSession: sessionObj.summary, date: sessionDate },
                diff: [
                  { field: 'Support Session Logged', before: subData.lastSession?.summary || '(none)', after: `${sessionDate}: ${sessionObj.summary}` },
                  ...(deliverables ? [{ field: 'Deliverables / Scope', before: '(none)', after: deliverables }] : [])
                ],
                proposedData: {
                  lastSession: sessionObj,
                  supportSessions: updatedSessions,
                  updatedAt: new Date()
                },
                summary: `Record SLA support session (${sessionObj.durationMinutes}m) for ${subData.clientName} under discretionary agreement.`,
                link: `/dashboard?tab=retainers`
              };
            }
          }

          if (stagedProposal || executedAction) {
            break;
          }
      }

      if (stagedProposal) {
        finalReply = stagedProposal.isEdit
          ? `⚠️ **Human Intervention Required**: I have prepared the requested updates for **${stagedProposal.label}**.\n\nPlease inspect the **Before vs. After Comparison** below and click **Confirm & Execute** to apply these changes to Firebase, or **Cancel** to discard.`
          : `⚠️ **Human Intervention Required**: I have staged **${stagedProposal.label}** for your review.\n\nPlease inspect the attributes below and click **Confirm & Execute** to commit this to Firebase, or **Cancel** to discard.`;

        // Ping Google Chat for staged proposal
        try {
          await sendGoogleChatMessage(
            `🤖 *71 AI Copilot - Proposal Staged for Approval*\n*Action:* ${stagedProposal.label}\n*Summary:* ${stagedProposal.summary || stagedProposal.label}\n*Review in Dashboard:* ${baseUrl}/dashboard?tab=ai-automation`
          );
        } catch (chatPingErr) {
          console.warn('[Copilot] Google Chat ping failed:', chatPingErr);
        }
      }

      // Persist user and AI messages to Firestore collection ai_copilot_messages
      const now = new Date();
      const userMsgId = `usr_${Date.now()}`;
      const aiMsgId = `ai_${Date.now() + 1}`;
      try {
        await Promise.all([
          db.collection('ai_copilot_messages').doc(userMsgId).set({
            id: userMsgId,
            sender: 'user',
            text: userMessage,
            adminEmail,
            createdAt: now,
            timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          }),
          db.collection('ai_copilot_messages').doc(aiMsgId).set({
            id: aiMsgId,
            sender: 'ai',
            text: finalReply,
            stagedProposal: stagedProposal || null,
            proposalStatus: stagedProposal ? 'pending' : null,
            actionExecuted: executedAction || null,
            reasoningTrace: reasoningTrace.length > 0 ? reasoningTrace : null,
            adminEmail,
            createdAt: new Date(now.getTime() + 1),
            timestamp: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
          })
        ]);
      } catch (saveChatErr) {
        console.warn('[Copilot] Could not persist message history to Firestore:', saveChatErr);
      }

      return res.status(200).json({
        success: true,
        userMessageId: userMsgId,
        aiMessageId: aiMsgId,
        reply: finalReply,
        stagedProposal: stagedProposal || null,
        executedAction,
        reasoningTrace: reasoningTrace.length > 0 ? reasoningTrace : null
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // 8. CLEAR COPILOT CHAT HISTORY
    // ─────────────────────────────────────────────────────────────────────────
    if (action === 'clear_copilot_history') {
      try {
        const snap = await db.collection('ai_copilot_messages').limit(300).get();
        if (!snap.empty) {
          const batch = db.batch();
          snap.docs.forEach((d: any) => batch.delete(d.ref));
          await batch.commit();
        }
        return res.status(200).json({ success: true, message: 'Copilot history cleared successfully.' });
      } catch (clearErr: any) {
        return res.status(500).json({ error: 'Failed to clear history', details: clearErr.message });
      }
    }

    return res.status(400).json({ error: `Unknown action: ${action}` });
  } catch (err: any) {
    console.error('[AI Automation] Top-level handler error:', err);
    return res.status(500).json({
      error: err.message || 'Internal Server Error',
      details: err.stack || String(err)
    });
  }
}
