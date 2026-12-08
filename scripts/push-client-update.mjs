import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';
import os from 'os';
import 'dotenv/config';

console.error('⛔ CRITICAL SAFETY LOCK: Direct pushes to client repositories are strictly forbidden.');
console.error('Client repositories are sovereign. Clients must pull updates via `npm run update-engine`.');
process.exit(1);

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--repo' && args[i + 1]) {
    repo = args[i + 1];
    i++;
  } else if (args[i] === '--token' && args[i + 1]) {
    token = args[i + 1];
    i++;
  } else if (!args[i].startsWith('--') && args[i].includes('/')) {
    repo = args[i];
  }
}

if (!repo) {
  console.log('Usage: npm run push-client <github-username/repo-name> [--token GITHUB_PAT]');
  console.log('Example: npm run push-client msealy758/aamzniggrace758');
  process.exit(1);
}

const [owner, repoName] = repo.split('/');
if (!owner || !repoName) {
  console.error('Invalid repo format. Must be owner/repo (e.g. msealy758/aamzniggrace758)');
  process.exit(1);
}

// 1. Resolve GitHub Token (from env or Firestore settings/system)
if (!token) {
  try {
    const envContent = fs.readFileSync(path.resolve(process.cwd(), '.env'), 'utf8');
    const match = envContent.match(/(?:TEMPLATE_SYNC_PAT|GITHUB_TOKEN|GH_TOKEN)\s*=\s*['"]?([^'"\r\n]+)/i);
    if (match && match[1]) {
      token = match[1].trim();
    }
  } catch (e) {}
}

if (!token) {
  try {
    const saPath = path.resolve(process.cwd(), 'api', 'firebase-service-account.json');
    if (fs.existsSync(saPath)) {
      const { initializeApp, getApps, cert } = await import('firebase-admin/app');
      const { getFirestore } = await import('firebase-admin/firestore');
      const sa = JSON.parse(fs.readFileSync(saPath, 'utf8'));
      if (getApps().length === 0) {
        initializeApp({ credential: cert(sa) });
      }
      const db = getFirestore();
      const doc = await db.collection('settings').doc('system').get();
      if (doc.exists && doc.data()?.githubToken) {
        token = doc.data()?.githubToken.trim();
        console.log('🔑 Authenticated with GitHub token from Firestore (settings/system).');
      }
    }
  } catch (err) {
    console.warn('⚠️ Could not load GitHub token from Firestore:', err.message);
  }
}

console.log(`🚀 Preparing surgical, non-destructive engine update for ${repo}...`);

// Resolve author identity to avoid Vercel Hobby external collaborator blocks
let authorEmail = `${owner}@users.noreply.github.com`;
try {
  const ghHeaders = { 'User-Agent': 'BCOS-Sync' };
  if (token) {
    ghHeaders['Authorization'] = `Bearer ${token}`;
  }
  const userRes = await fetch(`https://api.github.com/users/${owner}`, { headers: ghHeaders }).then(r => r.json());
  if (userRes && userRes.id) {
    authorEmail = `${userRes.id}+${owner}@users.noreply.github.com`;
  }
} catch (e) {}

const clientEnv = {
  ...process.env,
  GIT_AUTHOR_NAME: owner,
  GIT_AUTHOR_EMAIL: authorEmail,
  GIT_COMMITTER_NAME: owner,
  GIT_COMMITTER_EMAIL: authorEmail,
};

const remoteGitUrl = token
  ? `https://x-access-token:${token}@github.com/${repo}.git`
  : `https://github.com/${repo}.git`;

// ─── STRICT ENGINE WHITELIST (INFRASTRUCTURE ONLY) ───────────
// These are the ONLY files permitted to be updated across repositories.
const ALLOWED_ENGINE_SYNC_PATHS = [
  // Payments, Booking, Contracts, & System Diagnostics
  'api-handlers/_stripe-webhook.ts',
  'api-handlers/_admin-client-update.ts',
  'api-handlers/_booking-request.ts',
  'api-handlers/_calendar-insert.ts',
  'api-handlers/_contract-send.ts',
  'api-handlers/_stripe-intent.ts',
  'api-handlers/_system-diagnostics.ts',
  'api-handlers/_email-sync.ts',
  'api-handlers/_email-inbound.ts',
  'api-handlers/_sms-webhook.ts',
  'api-handlers/_store-pages.ts',
  'api-handlers/_sitemap.ts',
  'api-handlers/_sync-sheets.ts',
  'api-handlers/_engine-update.ts',
  'api/router.ts',

  // AI Operations & Workflow Automation
  'api-handlers/_ai-automation.ts',
  'api-handlers/_chat-notification.ts',
  'api-handlers/_chat-session.ts',
  'api-handlers/utils/aiCaller.ts',
  'api-handlers/utils/knowledgeBase.ts',
  'api-handlers/utils/googleChat.ts',
  'api-handlers/utils/smsHelper.ts',
  'api-handlers/utils/urlHelper.ts',
  'api-handlers/utils/sendLockoutEmail.ts',
  'api-handlers/utils/firebaseAdmin.ts',
  'src/utils/aiKnowledge.ts',
  'src/data/faqs.ts',

  // Store Front-end & Direct Product Linking Architecture
  'src/pages/StorePage.tsx',
  'src/views/store/StoreProductCard.tsx',
  'src/views/store/ProductDetailsModal.tsx',
  'src/views/store/StoreAddonsModal.tsx',
  'src/views/store/StoreHeader.tsx',
  'src/views/store/StoreQuoteModal.tsx',

  // Customer Portal & Invoicing/Orders Views
  'src/pages/PortalDashboard.tsx',
  'src/pages/PortalLogin.tsx',
  'src/views/portal/PortalLoginCardView.tsx',
  'src/components/modals/InvoiceModal.tsx',
  'src/components/RequestInvoiceModal.tsx',

  // Core Services & Shared Types
  'src/services/authService.ts',
  'src/services/bookingService.ts',
  'src/services/chatService.ts',
  'src/services/couponService.ts',
  'src/services/crmService.ts',
  'src/services/customerService.ts',
  'src/services/eventService.ts',
  'src/services/inventoryService.ts',
  'src/services/loyaltyService.ts',
  'src/services/orderService.ts',
  'src/services/transcriptionService.ts',
  'src/services/videoCallService.ts',
  'src/services/w9Service.ts',
  'src/types/index.ts',

  // Dashboard Modules
  'src/pages/Dashboard.tsx',
  'src/modules/dashboard/InventoryModule.tsx',
  'src/modules/dashboard/OrdersModule.tsx',
  'src/modules/dashboard/InvoicingModule.tsx',
  'src/modules/dashboard/PosModule.tsx',
  'src/modules/dashboard/CrmModule.tsx',
  'src/modules/dashboard/ChatModule.tsx',
  'src/modules/dashboard/SettingsModule.tsx',
  'src/modules/dashboard/AIAutomationModule.tsx',
  'src/modules/dashboard/BookingModule.tsx',
  'src/modules/dashboard/SubscriptionsModule.tsx',
  'src/modules/dashboard/DiscountsModule.tsx',
  'src/modules/dashboard/DeliveriesModule.tsx',
  'src/modules/dashboard/FulfillmentModule.tsx',
  'src/modules/dashboard/GiftCardsModule.tsx',
  'src/modules/dashboard/TicketScannerModule.tsx',
  'src/modules/dashboard/SocialMediaModule.tsx',
  'src/modules/dashboard/SMSBlastsModule.tsx',
  'src/modules/dashboard/EmailBlastsModule.tsx',
  'src/modules/dashboard/FormsModule.tsx',
  'src/modules/dashboard/ReviewsModule.tsx',
  'src/modules/dashboard/BlogModule.tsx',
  'src/modules/dashboard/AnalyticsModule.tsx',
  'src/modules/dashboard/ContractsModule.tsx',
  'src/modules/dashboard/PayrollModule.tsx',
  'src/modules/dashboard/TimeclockModule.tsx',
  'src/modules/dashboard/D2CContentModule.tsx',
  'src/modules/dashboard/MenuModule.tsx',
  'src/modules/dashboard/EventsModule.tsx',
  'src/modules/dashboard/VideoRoomsModule.tsx',

  // Public Live Chat & Interactive Modal Buttons
  'src/components/ChatWidget.tsx',
  'src/components/chat/ChatMessageRenderer.tsx',
  'src/components/BookingSettingsModal.tsx',
  'src/components/LiveStreamTipModal.tsx',
  'src/hooks/useChats.ts',
  'src/hooks/useCacheBuster.ts',
  'src/hooks/useGlobalNotifications.ts',
  'src/hooks/useAutofill.ts',
  'src/utils/autofill.ts',

  // Firebase Admin & Security Rules & Deployment Config
  'scripts/pull-upstream-engine.mjs',
  'firestore.rules',
  'storage.rules',
  'vercel.json',
];

// ─── STRICT PROTECTED BLACKLIST ─────────────────────────────
// Under NO circumstance will any sync touch or delete these files.
const FORBIDDEN_PATHS = [
  'public',
  'src/siteConfig.ts',
  'src/views/home',
  'src/data/legalTemplates.ts',
  'legal docs',
  'legal-doc-app',
  'docs',
  'contracts',
  '.env',
  '.env.local',
  'api/firebase-service-account.json',
];

const tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'bcos-sync-'));
const clientRepoDir = path.join(tempDir, repoName);

let pushError = null;

try {
  // 1. Clone the CLIENT'S repository into an isolated sandbox
  console.log(`📥 Cloning client repository ${repo} into isolated sandbox...`);
  execSync(`git -c credential.helper= clone --depth 1 ${remoteGitUrl} "${clientRepoDir}"`, { 
    stdio: 'inherit',
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' }
  });

  // 2. Inject ONLY whitelisted engine updates from local engine
  console.log(`🛡️ Injecting whitelisted engine updates...`);
  const rootDir = process.cwd();
  let filesModifiedCount = 0;

  for (const relPath of ALLOWED_ENGINE_SYNC_PATHS) {
    const srcPath = path.resolve(rootDir, relPath);
    const destPath = path.resolve(clientRepoDir, relPath);

    if (fs.existsSync(srcPath)) {
      fs.mkdirSync(path.dirname(destPath), { recursive: true });
      const srcContent = fs.readFileSync(srcPath);
      const destContent = fs.existsSync(destPath) ? fs.readFileSync(destPath) : null;

      if (!destContent || !srcContent.equals(destContent)) {
        fs.writeFileSync(destPath, srcContent);
        filesModifiedCount++;
        console.log(`  ✓ Updated core file: ${relPath}`);
      }
    }
  }

  // 3. Pre-flight Safety Guard: Inspect git status in sandbox
  const statusOutput = execSync(`git status --porcelain`, { cwd: clientRepoDir }).toString();
  const changedFiles = statusOutput.split('\n').filter(Boolean).map(l => l.slice(3).trim());

  for (const changed of changedFiles) {
    // If explicitly whitelisted in ALLOWED_ENGINE_SYNC_PATHS, it is approved
    if (ALLOWED_ENGINE_SYNC_PATHS.includes(changed)) {
      continue;
    }
    for (const forbidden of FORBIDDEN_PATHS) {
      if (changed === forbidden || changed.startsWith(`${forbidden}/`) || changed.startsWith(`${forbidden}\\`)) {
        throw new Error(`CRITICAL SAFETY ABORT: Attempted to touch protected client path: ${changed}`);
      }
    }
  }

  // 4. Check if changes exist
  if (changedFiles.length === 0) {
    console.log(`ℹ️ Client repository is already up-to-date with core engine. No changes needed.`);
    const currentHash = execSync('git rev-parse --short HEAD', { cwd: clientRepoDir }).toString().trim();
    console.log(`COMMIT_HASH:${currentHash}`);
    console.log(`PUSH_STATUS:SUCCESS`);
  } else {
    // 5. Stage only approved engine paths that exist
    const stagePaths = ALLOWED_ENGINE_SYNC_PATHS.filter(f => fs.existsSync(path.resolve(clientRepoDir, f)));
    execSync(`git add ${stagePaths.map(f => `"${f}"`).join(' ')}`, { cwd: clientRepoDir, stdio: 'ignore' });

    // Commit on top of client's history
    execSync('git commit -m "chore(engine): update core engine infrastructure, storefront, and services"', {
      cwd: clientRepoDir,
      stdio: 'inherit',
      env: clientEnv,
    });

    const commitHash = execSync('git rev-parse --short HEAD', { cwd: clientRepoDir }).toString().trim();
    console.log(`📦 Pushing non-destructive engine commit ${commitHash} to ${repo} (Fast-forward, NEVER force)...`);
    
    // SAFE PUSH: Zero force pushing
    execSync(`git -c credential.helper= push origin main`, { 
      cwd: clientRepoDir, 
      stdio: 'inherit',
      env: { ...clientEnv, GIT_TERMINAL_PROMPT: '0' }
    });

    console.log(`COMMIT_HASH:${commitHash}`);
    console.log(`PUSH_STATUS:SUCCESS`);
    console.log(`\n🎉 SUCCESS! Non-destructive engine update pushed to ${repo}!`);
    console.log(`👉 Client photos, custom views, data, and siteConfig are 100% untouched.`);

    // Update Firestore agency subscription record timestamp
    try {
      const saPath = path.resolve(rootDir, 'api', 'firebase-service-account.json');
      if (fs.existsSync(saPath)) {
        const { initializeApp, getApps, cert } = await import('firebase-admin/app');
        const { getFirestore } = await import('firebase-admin/firestore');
        const sa = JSON.parse(fs.readFileSync(saPath, 'utf8'));
        if (getApps().length === 0) {
          initializeApp({ credential: cert(sa) });
        }
        const db = getFirestore();
        const subSnap = await db.collection('agency_subscriptions').where('repo', '==', repo).get();
        if (!subSnap.empty) {
          const batch = db.batch();
          subSnap.forEach(d => {
            batch.update(d.ref, { lastEngineUpdate: new Date().toISOString() });
          });
          await batch.commit();
          console.log(`🕒 Updated lastEngineUpdate in agency_subscriptions for ${repo}.`);
        }
      }
    } catch (fsErr) {
      console.warn('⚠️ Could not update agency_subscriptions timestamp:', fsErr.message);
    }
  }
} catch (err) {
  pushError = err;
  console.error(`❌ Push failed:`, err.message);
} finally {
  console.log(`🧹 Cleaning up sandbox...`);
  try {
    fs.rmSync(tempDir, { recursive: true, force: true });
  } catch (e) {}

  if (pushError) {
    console.error(`PUSH_STATUS:FAILED`);
    console.error(`PUSH_ERROR:${pushError.message}`);
    process.exit(1);
  }
}
