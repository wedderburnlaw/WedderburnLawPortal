import { getAdminDb } from './utils/firebaseAdmin.js';

export default async function handler(req: any, res: any) {
  // Set CORS headers
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'POST' && req.method !== 'GET') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  try {
    const db = getAdminDb();
    
    const cleanHost = (val: string) => (val || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '')
      .replace(/^www\./, '');

    // Extract identifiers from request (support zero-secret automated identification)
    const repo = (req.body?.repo || req.query?.repo || '').trim().toLowerCase();
    const rawDomain = (req.body?.domain || req.query?.domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const rawHostname = (req.body?.hostname || req.query?.hostname || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
    const domain = (rawDomain === 'yourdomain.com' ? '' : rawDomain) || (rawHostname === 'localhost' ? '' : rawHostname);
    const hostname = rawHostname || domain;
    const cleanDomain = cleanHost(domain);
    const cleanHostname = cleanHost(hostname);
    const email = (req.body?.email || req.query?.email || '').trim().toLowerCase();
    const licenseKey = (req.body?.licenseKey || req.query?.licenseKey || req.body?.key || req.query?.key || '').trim();

    if (!repo && !cleanDomain && !cleanHostname && !email && !licenseKey) {
      return res.status(400).json({
        valid: false,
        status: 'missing_identifier',
        message: 'No repository, domain, email, or license key provided.',
      });
    }

    let subDoc: any = null;
    let subData: any = null;

    // 1. Check by GitHub Repo (e.g. 'clientuser/client-hub') in agency_subscriptions first
    if (repo) {
      const qAgencyRepo = await db.collection('agency_subscriptions').where('repo', '==', repo).limit(1).get();
      if (!qAgencyRepo.empty) {
        subDoc = qAgencyRepo.docs[0];
        subData = subDoc.data();
      }

      if (!subData) {
        const qRepo = await db.collection('subscriptions').where('repo', '==', repo).limit(1).get();
        if (!qRepo.empty) {
          subDoc = qRepo.docs[0];
          subData = subDoc.data();
        } else {
          const qGithubRepo = await db.collection('subscriptions').where('githubRepo', '==', repo).limit(1).get();
          if (!qGithubRepo.empty) {
            subDoc = qGithubRepo.docs[0];
            subData = subDoc.data();
          }
        }
      }

      // Also check 'clients' collection by repo
      if (!subData) {
        const qClientRepo = await db.collection('clients').where('repo', '==', repo).limit(1).get();
        if (!qClientRepo.empty) {
          subDoc = qClientRepo.docs[0];
          subData = subDoc.data();
        }
      }
    }

    // 2. Check by Domain (e.g. 'amazinggrace758.com' or 'www.amazinggrace758.com') in agency_subscriptions
    const domainCandidates = Array.from(new Set([
      cleanDomain,
      cleanHostname,
      domain,
      hostname,
      `www.${cleanDomain}`,
      `www.${cleanHostname}`
    ])).filter(d => d && d !== 'localhost' && !d.includes('example.com'));

    for (const testDom of domainCandidates) {
      if (subData) break;
      const qAgencyDomain = await db.collection('agency_subscriptions').where('domain', '==', testDom).limit(1).get();
      if (!qAgencyDomain.empty) {
        subDoc = qAgencyDomain.docs[0];
        subData = subDoc.data();
        break;
      }

      const qDomain = await db.collection('subscriptions').where('domain', '==', testDom).limit(1).get();
      if (!qDomain.empty) {
        subDoc = qDomain.docs[0];
        subData = subDoc.data();
        break;
      }

      const qClientDomain = await db.collection('clients').where('domain', '==', testDom).limit(1).get();
      if (!qClientDomain.empty) {
        subDoc = qClientDomain.docs[0];
        subData = subDoc.data();
        break;
      }
    }

    // 2.5 Check by Vercel deployment URL / subdomain prefix or global scan (e.g. 'aamzniggrace758.vercel.app' or 'amazinggrace758.com')
    if (!subData && (cleanDomain || cleanHostname || repo)) {
      const testHosts = [domain, hostname, cleanDomain, cleanHostname].filter(Boolean);
      let vercelSlug = '';
      for (const h of testHosts) {
        if (h.includes('.vercel.app')) {
          vercelSlug = h.split('.')[0].replace(/[^a-z0-9_-]/g, '').toLowerCase();
          break;
        }
      }

      // Scan agency_subscriptions first
      const allAgency = await db.collection('agency_subscriptions').get();
      for (const doc of allAgency.docs) {
        const d = doc.data();
        const r = (d.repo || '').toLowerCase();
        const dom = cleanHost(d.domain);
        const docId = doc.id.toLowerCase();

        if (cleanDomain && dom && (dom === cleanDomain || dom === cleanHostname)) {
          subDoc = doc;
          subData = d;
          break;
        }
        if (vercelSlug && (r.includes(vercelSlug) || dom.includes(vercelSlug) || docId.includes(vercelSlug))) {
          subDoc = doc;
          subData = d;
          break;
        }
        if (cleanDomain && cleanDomain.length > 4 && (dom.includes(cleanDomain) || cleanDomain.includes(dom))) {
          subDoc = doc;
          subData = d;
          break;
        }
      }

      // Fallback scan subscriptions
      if (!subData) {
        const allSubs = await db.collection('subscriptions').get();
        for (const doc of allSubs.docs) {
          const d = doc.data();
          const r = (d.repo || '').toLowerCase();
          const dom = cleanHost(d.domain);
          const docId = doc.id.toLowerCase();

          if (cleanDomain && dom && (dom === cleanDomain || dom === cleanHostname)) {
            subDoc = doc;
            subData = d;
            break;
          }
          if (vercelSlug && (r.includes(vercelSlug) || dom.includes(vercelSlug) || docId.includes(vercelSlug))) {
            subDoc = doc;
            subData = d;
            break;
          }
          if (cleanDomain && cleanDomain.length > 4 && (dom.includes(cleanDomain) || cleanDomain.includes(dom))) {
            subDoc = doc;
            subData = d;
            break;
          }
        }
      }
    }

    // 3. Check by Customer Email (e.g. from Stripe or siteConfig)
    if (!subData && email && email.includes('@') && !email.includes('example.com')) {
      const qAgencyEmail = await db.collection('agency_subscriptions').where('clientEmail', '==', email).limit(1).get();
      if (!qAgencyEmail.empty) {
        subDoc = qAgencyEmail.docs[0];
        subData = subDoc.data();
      } else {
        const qEmail = await db.collection('subscriptions').where('customerEmail', '==', email).limit(1).get();
        if (!qEmail.empty) {
          subDoc = qEmail.docs[0];
          subData = subDoc.data();
        } else {
          const qClientEmail = await db.collection('clients').where('email', '==', email).limit(1).get();
          if (!qClientEmail.empty) {
            subDoc = qClientEmail.docs[0];
            subData = subDoc.data();
          }
        }
      }
    }

    // 4. Fallback: Check by explicit licenseKey if provided
    if (!subData && licenseKey) {
      const docDirect = await db.collection('subscriptions').doc(licenseKey).get();
      if (docDirect.exists) {
        subDoc = docDirect;
        subData = docDirect.data();
      } else {
        const qStripe = await db.collection('subscriptions').where('stripeSubscriptionId', '==', licenseKey).limit(1).get();
        if (!qStripe.empty) {
          subDoc = qStripe.docs[0];
          subData = subDoc.data();
        }
      }
    }

    // If still not found in system
    if (!subData) {
      return res.status(404).json({
        valid: false,
        status: 'not_found',
        identifier: repo || domain || email || licenseKey,
        message: 'No active BCOS subscription found for this repository or domain.',
      });
    }

    // Check status
    const rawStatus = (
      subData.status || 
      subData.membershipStatus || 
      subData.subscriptionStatus || 
      'inactive'
    ).toString().toLowerCase();

    const isActive = rawStatus === 'active';

    if (!isActive) {
      return res.status(403).json({
        valid: false,
        status: rawStatus,
        customer: subData.customerName || subData.name || 'Client',
        message: `Subscription status is "${rawStatus}". Automated Core OS updates and cloud sync are suspended.`,
      });
    }

    // Active subscriber verified!
    const upstreamToken = process.env.TEMPLATE_SYNC_PAT || process.env.TEMPLATE_READ_TOKEN || null;

    return res.status(200).json({
      valid: true,
      status: 'active',
      plan: subData.planName || subData.membershipPlan || 'Business Core OS Retainer',
      customer: subData.customerName || subData.name || 'Client',
      configuredModules: subData.configuredModules || null,
      allowCustomModules: subData.allowCustomModules !== false,
      token: upstreamToken,
      message: 'Subscription verified: Active subscriber.',
    });
  } catch (error: any) {
    console.error('Error verifying license:', error);
    return res.status(500).json({
      valid: false,
      status: 'error',
      message: 'Internal server error verifying subscription.',
      error: error.message,
    });
  }
}
