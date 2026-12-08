import { getAdminDb } from './utils/firebaseAdmin.js';

export default async function handler(req: any, res: any) {
  // CORS configuration
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  if (req.method !== 'GET' && req.method !== 'POST') {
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

    const key = (req.query?.key || req.body?.key || req.query?.licenseKey || req.body?.licenseKey || '').trim();
    const email = (req.query?.email || req.body?.email || '').trim().toLowerCase();
    const project = (req.query?.project || req.body?.project || req.query?.slug || req.body?.slug || '').trim().toLowerCase();
    const repo = (req.query?.repo || req.body?.repo || '').trim().toLowerCase();
    const rawDomain = (req.query?.domain || req.body?.domain || '').trim().toLowerCase();
    const cleanDomain = cleanHost(rawDomain);

    if (!key && !email && !repo && !cleanDomain) {
      return res.status(400).json({
        eligible: false,
        error: 'Client authentication required. Please provide ?key=<subscriptionId>, ?email=<clientEmail>, ?repo=<owner/repo>, or ?domain=<domain>.'
      });
    }

    let customerDoc: any = null;
    let customerData: any = null;

    // 1. Direct Lookup by License Key / Subscription Document ID
    if (key) {
      // Check agency_subscriptions doc by ID
      const directDoc = await db.collection('agency_subscriptions').doc(key).get();
      if (directDoc.exists) {
        customerDoc = directDoc;
        customerData = directDoc.data();
      } else {
        // Query by stripeSubscriptionId
        const qStripe = await db.collection('agency_subscriptions').where('stripeSubscriptionId', '==', key).limit(1).get();
        if (!qStripe.empty) {
          customerDoc = qStripe.docs[0];
          customerData = customerDoc.data();
        }
      }
    }

    // 2. Lookup by Email & Multi-Project Matching
    if (!customerData && email) {
      const qEmail = await db.collection('agency_subscriptions').where('clientEmail', '==', email).get();
      if (!qEmail.empty) {
        const matches = qEmail.docs.map(d => ({ id: d.id, ...(d.data() as any) })) as any[];

        if (matches.length === 1 && !project) {
          // Exactly one project found for this email
          customerDoc = qEmail.docs[0];
          customerData = matches[0];
        } else if (project) {
          // Disambiguate by project slug or project name
          const matched = qEmail.docs.find(d => {
            const data = d.data();
            const pSlug = (data.projectSlug || '').toLowerCase();
            const pName = (data.projectName || '').toLowerCase();
            const pRepo = (data.repo || '').toLowerCase();
            return pSlug === project || pName === project || pName.includes(project) || pRepo.includes(project);
          });
          if (matched) {
            customerDoc = matched;
            customerData = matched.data();
          } else {
            return res.status(404).json({
              eligible: false,
              error: `Project "${project}" not found under email ${email}. Available projects: ${matches.map(m => m.projectSlug || m.projectName || m.id).join(', ')}`,
              availableProjects: matches.map(m => ({ id: m.id, name: m.projectName || 'Main Site', slug: m.projectSlug || m.id }))
            });
          }
        } else {
          // Multiple projects exist under this email - require project parameter
          return res.status(400).json({
            eligible: false,
            error: `Multiple projects found for ${email}. Please specify which site to download using &project=<slug>`,
            availableProjects: matches.map(m => ({ id: m.id, name: m.projectName || 'Main Site', slug: m.projectSlug || m.id }))
          });
        }
      }
    }

    // 3. Lookup by Repo
    if (!customerData && repo) {
      const qRepo = await db.collection('agency_subscriptions').where('repo', '==', repo).limit(1).get();
      if (!qRepo.empty) {
        customerDoc = qRepo.docs[0];
        customerData = customerDoc.data();
      }
    }

    // 4. Lookup by Domain
    if (!customerData && cleanDomain) {
      const qDom = await db.collection('agency_subscriptions').where('domain', '==', cleanDomain).limit(1).get();
      if (!qDom.empty) {
        customerDoc = qDom.docs[0];
        customerData = customerDoc.data();
      } else {
        const qDomWww = await db.collection('agency_subscriptions').where('domain', '==', `www.${cleanDomain}`).limit(1).get();
        if (!qDomWww.empty) {
          customerDoc = qDomWww.docs[0];
          customerData = customerDoc.data();
        }
      }
    }

    // 5. Fallback scan for pos_customers (Grandfathering support)
    if (!customerData) {
      const allAgency = await db.collection('agency_subscriptions').get();
      for (const d of allAgency.docs) {
        const data = d.data();
        const r = (data.repo || '').toLowerCase();
        const dom = cleanHost(data.domain);
        if (repo && r === repo) {
          customerDoc = d;
          customerData = data;
          break;
        }
        if (cleanDomain && (dom === cleanDomain || cleanDomain === `www.${dom}`)) {
          customerDoc = d;
          customerData = data;
          break;
        }
      }
    }

    if (!customerData) {
      return res.status(404).json({
        eligible: false,
        error: 'Subscription not found in SeventyOne Agency Registry. Please verify your client email, project name, or subscription key.'
      });
    }

    // 6. Verify Active Retainer / License Status
    const rawStatus = (customerData.bcosStatus || customerData.status || 'not_enrolled').toLowerCase();
    if (rawStatus !== 'active') {
      return res.status(403).json({
        eligible: false,
        status: rawStatus,
        error: `Core OS download suspended. Subscription status: ${rawStatus.toUpperCase()}. Please contact SeventyOne to activate your Cloud Care retainer.`
      });
    }

    // 7. Resolve Server GitHub Access Token
    let token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
    if (!token) {
      try {
        const sysDoc = await db.collection('settings').doc('system').get();
        if (sysDoc.exists && sysDoc.data()?.githubToken) {
          token = sysDoc.data()?.githubToken;
        }
      } catch (e) {}
    }

    if (!token) {
      return res.status(500).json({
        eligible: true,
        error: 'Agency server missing GitHub Access Token to stream private template. Please configure GITHUB_TOKEN on seventy1.net.'
      });
    }

    // 8. Stream Starter ZIP from Private GitHub Template
    const candidateRepos = [
      'seventyxone/Business-Core-OS-Template',
      'seventyxone/personahub'
    ];

    let zipBuffer: Buffer | null = null;
    let lastError = '';

    for (const cRepo of candidateRepos) {
      try {
        console.log(`[EngineDownload] Attempting starter zip fetch from ${cRepo}...`);
        const zipUrl = `https://api.github.com/repos/${cRepo}/zipball/main`;
        const ghRes = await fetch(zipUrl, {
          headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/vnd.github.v3+json',
            'User-Agent': 'BCOS-Starter-Stream'
          }
        });

        if (ghRes.ok) {
          const arrayBuffer = await ghRes.arrayBuffer();
          zipBuffer = Buffer.from(arrayBuffer);
          console.log(`[EngineDownload] Successfully fetched starter bundle from ${cRepo} (${zipBuffer.length} bytes).`);
          break;
        } else {
          lastError = `Status ${ghRes.status} from ${cRepo}`;
        }
      } catch (err: any) {
        lastError = err.message;
      }
    }

    if (!zipBuffer) {
      return res.status(502).json({
        eligible: true,
        error: `Could not fetch starter repository from any upstream candidate (${lastError}).`
      });
    }

    const buffer = zipBuffer;

    const filenameSlug = (customerData.projectSlug || customerData.projectName || 'starter')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .replace(/-+/g, '-');

    res.setHeader('Content-Type', 'application/zip');
    res.setHeader('Content-Disposition', `attachment; filename="bcos-${filenameSlug}.zip"`);
    res.setHeader('Content-Length', buffer.length.toString());
    res.setHeader('X-BCOS-Client', customerData.clientName || 'Client');
    res.setHeader('X-BCOS-Project', customerData.projectName || 'Main');
    res.setHeader('X-BCOS-Slug', customerData.projectSlug || filenameSlug);

    return res.status(200).send(buffer);
  } catch (err: any) {
    console.error('[EngineDownload] Fatal error:', err);
    return res.status(500).json({
      eligible: false,
      error: `Internal server error generating starter bundle: ${err.message}`
    });
  }
}
