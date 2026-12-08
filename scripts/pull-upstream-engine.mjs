#!/usr/bin/env node
import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

/**
 * SeventyOne Business Core OS - Upstream Engine Pull & Module Sync
 * Usage:
 *   node scripts/pull-upstream-engine.mjs [--domain yourdomain.com] [--repo owner/repo] [--force] [--check]
 */

const args = process.argv.slice(2);
let domain = '';
let repo = '';
let key = '';
let email = '';
let project = '';
let forceViews = false;
let isForce = false;
let isCheckOnly = false;

for (let i = 0; i < args.length; i++) {
  if (args[i] === '--domain' && args[i + 1]) {
    domain = args[i + 1];
    i++;
  } else if (args[i] === '--repo' && args[i + 1]) {
    repo = args[i + 1];
    i++;
  } else if (args[i] === '--key' && args[i + 1]) {
    key = args[i + 1];
    i++;
  } else if (args[i] === '--email' && args[i + 1]) {
    email = args[i + 1];
    i++;
  } else if (args[i] === '--project' && args[i + 1]) {
    project = args[i + 1];
    i++;
  } else if (args[i] === '--force-views') {
    forceViews = true;
  } else if (args[i] === '--force' || args[i] === '-f') {
    isForce = true;
  } else if (args[i] === '--check') {
    isCheckOnly = true;
  }
}

// Check local cached license config if fields missing
const cachedLicensePath = path.resolve(process.cwd(), 'config', 'bcos-license.json');
let cachedLicense = {};
if (fs.existsSync(cachedLicensePath)) {
  try {
    cachedLicense = JSON.parse(fs.readFileSync(cachedLicensePath, 'utf8'));
    if (!key && cachedLicense.key) key = cachedLicense.key;
    if (!email && cachedLicense.email) email = cachedLicense.email;
    if (!project && (cachedLicense.projectSlug || cachedLicense.project)) project = cachedLicense.projectSlug || cachedLicense.project;
    if (!domain && cachedLicense.domain) domain = cachedLicense.domain;
    if (!repo && cachedLicense.repo) repo = cachedLicense.repo;
  } catch (e) {}
}

// 1. Auto-detect from git remote if not supplied
if (!repo) {
  try {
    const gitRemote = execSync('git config --get remote.origin.url', { encoding: 'utf8' }).trim();
    const match = gitRemote.match(/github\.com[:\/]([^\/]+\/[^\/\.]+)/);
    if (match && match[1]) {
      repo = match[1];
    }
  } catch (e) {}
}

// 2. Auto-detect domain from src/siteConfig.ts if not supplied
if (!domain) {
  try {
    const siteConfigPath = path.resolve(process.cwd(), 'src', 'siteConfig.ts');
    if (fs.existsSync(siteConfigPath)) {
      const content = fs.readFileSync(siteConfigPath, 'utf8');
      const domainMatch = content.match(/domain:\s*['"]([^'"]+)['"]/);
      if (domainMatch && domainMatch[1] && domainMatch[1] !== 'yourdomain.com') {
        domain = domainMatch[1];
      }
    }
  } catch (e) {}
}

if (!key && !repo && !domain && !email) {
  console.error('❌ Error: Could not detect license key, email, repository, or domain.');
  console.log('Usage options:');
  console.log('  npm run update-engine -- --key <subscriptionId>');
  console.log('  npm run update-engine -- --email <clientEmail> [--project <slug>]');
  console.log('  npm run update-engine -- --domain <yourdomain.com>');
  console.log('  npm run update-engine -- --repo <owner/repo>');
  process.exit(1);
}

const identifierLabel = project ? `${email || domain || repo} (Site: ${project})` : (domain || repo || email || key);
console.log(`📡 Connecting to SeventyOne Sovereign Gateway for ${identifierLabel}...`);

const gatewayBase = process.env.BCOS_GATEWAY_URL || 'https://www.seventy1.net';
const params = new URLSearchParams();
if (key) params.append('key', key);
if (email) params.append('email', email);
if (project) params.append('project', project);
if (domain) params.append('domain', domain);
if (repo) params.append('repo', repo);

const targetUrl = `${gatewayBase}/api/router?path=engine-update&${params.toString()}`;

try {
  const res = await fetch(targetUrl, {
    method: 'GET',
    headers: { 'Accept': 'application/json', 'User-Agent': 'BCOS-Client-Sync' }
  });

  const data = await res.json();

  if (!res.ok || !data.eligible) {
    console.error(`\n🚫 Upstream Sync Denied (${res.status}):`);
    console.error(`   ${data.error || 'Retainer or deployment not verified on SeventyOne retention module.'}`);
    console.error('   Please verify your Cloud Care retainer status at https://www.seventy1.net\n');
    process.exit(1);
  }

  const upstreamEngineVer = data.engineVersion || '2.5.0';
  const upstreamSeq = data.updateSequence || 105;
  const currentSeq = cachedLicense.updateSequence || 0;

  if (isCheckOnly) {
    console.log(`\n🔍 Update Check for ${identifierLabel}:`);
    console.log(`   Installed Sequence: #${currentSeq}`);
    console.log(`   Latest Upstream:    #${upstreamSeq} (${upstreamEngineVer})`);
    if (upstreamSeq > currentSeq) {
      console.log(`\n✨ Update Available! Run \`npm run update-engine\` to pull updates.`);
      console.log(`   Release notes: ${data.releaseNotes || 'Core engine improvements and security updates.'}\n`);
    } else {
      console.log(`\n✅ Your BCOS Engine is up to date!\n`);
    }
    process.exit(0);
  }

  console.log(`✅ Verified Active License! Upstream: ${data.upstreamRepo} (v${upstreamEngineVer} • Sequence #${upstreamSeq})`);
  
  if (data.configuredModules && Array.isArray(data.configuredModules)) {
    console.log(`📦 Authorized Modules (${data.configuredModules.length}): ${data.configuredModules.join(', ')}`);
  } else {
    console.log('📦 Authorized Modules: Grandfathered / Full Access');
  }

  // Load client-side .bcosignore (custom paths protected from upstream overwrite)
  const ignoredPaths = new Set();
  const bcosIgnorePath = path.resolve(process.cwd(), '.bcosignore');
  if (fs.existsSync(bcosIgnorePath)) {
    try {
      const lines = fs.readFileSync(bcosIgnorePath, 'utf8').split('\n');
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (line && !line.startsWith('#')) {
          ignoredPaths.add(line.replace(/\\/g, '/'));
        }
      }
      if (ignoredPaths.size > 0) {
        console.log(`🛡️ Client .bcosignore active (${ignoredPaths.size} custom file/folder rules protected from overwrite).`);
      }
    } catch (e) {
      console.warn('⚠️ Could not parse .bcosignore:', e.message);
    }
  }

  const isPathIgnored = (relPath) => {
    const norm = relPath.replace(/\\/g, '/');
    if (ignoredPaths.has(norm)) return true;
    for (const rule of ignoredPaths) {
      if (norm === rule || norm.startsWith(rule.endsWith('/') ? rule : rule + '/')) {
        return true;
      }
    }
    return false;
  };

  const files = data.files || {};
  const createdFiles = [];
  const directUpdatedFiles = [];
  const aiMergeRequiredFiles = [];
  const upToDateFiles = [];
  const skippedProtectedFiles = [];

  for (const [relPath, content] of Object.entries(files)) {
    // 1. Explicitly Ignored via .bcosignore
    if (isPathIgnored(relPath)) {
      skippedProtectedFiles.push({ path: relPath, reason: '.bcosignore' });
      console.log(`  ⏭️ Protected custom file skipped (.bcosignore): ${relPath}`);
      continue;
    }

    const fullPath = path.resolve(process.cwd(), relPath);
    const exists = fs.existsSync(fullPath);
    const existingContent = exists ? fs.readFileSync(fullPath, 'utf8') : null;

    // 2. New Core File: Safe to create directly
    if (!exists) {
      const dir = path.dirname(fullPath);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(fullPath, content, 'utf8');
      createdFiles.push(relPath);
      console.log(`  ➕ Added new core file: ${relPath}`);
      continue;
    }

    // 3. File exists and is identical: No-op
    if (existingContent === content) {
      upToDateFiles.push(relPath);
      continue;
    }

    // Determine file classification
    const isVisualFile = relPath.startsWith('src/views/') || relPath.startsWith('src/theme/');
    const isSovereignConfig = relPath === 'src/utils/seoCatalog.ts' || relPath.startsWith('src/custom/') || relPath.startsWith('config/');

    // 4. Visual Sovereignty: Existing view/theme files are client-owned and protected from upstream overwrite
    if (isVisualFile && !forceViews) {
      skippedProtectedFiles.push({ path: relPath, reason: 'Visual Sovereignty (src/views/ or src/theme/)' });
      console.log(`  🎨 Protected visual component skipped (client sovereign): ${relPath}`);
      continue;
    }

    // 5. Force mode requested: Direct overwrite
    if (isForce) {
      fs.writeFileSync(fullPath, content, 'utf8');
      directUpdatedFiles.push(relPath);
      console.log(`  🔄 Updated (--force): ${relPath}`);
      continue;
    }

    // 6. Existing file has differences!
    // In AI-Safe Non-Destructive Mode:
    // Do NOT overwrite existing active files! Save incoming version next to it as .incoming
    const ext = path.extname(relPath);
    const base = relPath.slice(0, -ext.length);
    const incomingRelPath = `${base}.incoming${ext}`;
    const incomingFullPath = path.resolve(process.cwd(), incomingRelPath);

    const dir = path.dirname(incomingFullPath);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(incomingFullPath, content, 'utf8');

    aiMergeRequiredFiles.push({
      original: relPath,
      incoming: incomingRelPath,
      category: isVisualFile ? 'Visual Presentation' : isSovereignConfig ? 'Sovereign Configuration' : 'Core Module / Service'
    });

    console.log(`  🛡️ Preserved: ${relPath}`);
    console.log(`     Incoming upstream update saved to: ${incomingRelPath}`);
  }

  // 4. Generate AI Engine Merge Report (.ai-engine-merge-report.md)
  const timestamp = new Date().toISOString();
  const reportPath = path.resolve(process.cwd(), '.ai-engine-merge-report.md');

  let reportContent = `# 🤖 AI Engine Update & Merge Report
**Generated:** ${timestamp}  
**Upstream Source:** \`${data.upstreamRepo || 'seventyxone/Personal-Hub'}\`  
**Engine Version:** \`v${upstreamEngineVer} (Sequence #${upstreamSeq})\`  
**Client Identity:** \`${identifierLabel}\`  
**Execution Mode:** \`${isForce ? '--force (Direct Overwrite)' : 'AI-Safe Non-Destructive (.incoming staging)'}\`  

---

## 📊 Summary of Upstream Sync
- **Files Staged for AI Merge Review:** ${aiMergeRequiredFiles.length}
- **New Core Files Added:** ${createdFiles.length}
- **Files Updated Directly:** ${directUpdatedFiles.length}
- **Files Already Up To Date:** ${upToDateFiles.length}
- **Protected Files Skipped (.bcosignore):** ${skippedProtectedFiles.length}

---
`;

  if (aiMergeRequiredFiles.length > 0) {
    reportContent += `
## 🛡️ Files Requiring AI Review & Clean Merge
The following files have upstream improvements, but existing local code was detected.
**To protect your custom features, your active files were NOT overwritten.** The upstream code has been safely placed in corresponding \`.incoming\` files.

${aiMergeRequiredFiles.map((f, idx) => `### ${idx + 1}. \`${f.original}\` (${f.category})
- **Active Client File:** \`${f.original}\`
- **Incoming Upstream Version:** \`${f.incoming}\`
`).join('\n')}

---

## 🤖 Instructions for AI Coding Assistant (Cursor / Google AI Studio / Claude Code):
1. **Inspect Both Files:** Compare the active client file with the incoming upstream \`.incoming\` file.
2. **Preserve Custom Code:** Keep all client-specific custom features, styling, custom state, routes, and business logic.
3. **Incorporate Improvements:** Merge in the new upstream capabilities, bug fixes, or performance optimizations from the incoming file.
4. **Verify & Clean Up:**
   - Run \`node ./node_modules/typescript/bin/tsc --noEmit\` to verify zero compiler errors.
   - Once verified, **delete the \`.incoming\` file(s)**.
   - Remove or update this \`.ai-engine-merge-report.md\` file.
`;
  } else {
    reportContent += `
## ✅ All Files Synced Cleanly
${createdFiles.length > 0 ? `### ➕ New Core Files Added:\n${createdFiles.map(f => `- \`${f}\``).join('\n')}\n` : ''}
${directUpdatedFiles.length > 0 ? `### 🔄 Files Updated Directly:\n${directUpdatedFiles.map(f => `- \`${f}\``).join('\n')}\n` : ''}
${upToDateFiles.length > 0 ? `### 🔒 Core Files Already Current:\n${upToDateFiles.map(f => `- \`${f}\``).join('\n')}\n` : ''}

**Status:** No merge conflicts detected. Core engine is completely aligned with upstream!
`;
  }

  fs.writeFileSync(reportPath, reportContent, 'utf8');

  // 5. Append to Persistent History Audit Log (.ai-engine-update-history.md)
  const historyPath = path.resolve(process.cwd(), '.ai-engine-update-history.md');
  const historyEntry = `\n### [${timestamp}] Upstream Sync (${isForce ? 'FORCE' : 'AI-SAFE'})\n- **Engine Version:** v${upstreamEngineVer} (Sequence #${upstreamSeq})\n- **Result:** ${aiMergeRequiredFiles.length} for AI merge, ${createdFiles.length} added, ${directUpdatedFiles.length} updated, ${upToDateFiles.length} identical.\n${aiMergeRequiredFiles.length > 0 ? `- **Files for AI Review:**\n${aiMergeRequiredFiles.map(f => `  * \`${f.original}\` (incoming: \`${f.incoming}\`)`).join('\n')}\n` : ''}\n`;
  fs.appendFileSync(historyPath, historyEntry, 'utf8');

  // 6. Save local license manifest cache in both config/ and src/config/
  const configDir = path.resolve(process.cwd(), 'config');
  const srcConfigDir = path.resolve(process.cwd(), 'src', 'config');
  if (!fs.existsSync(configDir)) fs.mkdirSync(configDir, { recursive: true });
  if (!fs.existsSync(srcConfigDir)) fs.mkdirSync(srcConfigDir, { recursive: true });

  const licensePayload = {
    syncedAt: new Date().toISOString(),
    domain: domain || data.clientConfig?.domain || '',
    repo: repo || '',
    key: key || data.key || '',
    email: email || data.clientConfig?.clientEmail || '',
    projectName: data.projectName || data.clientConfig?.projectName || 'Main Site',
    projectSlug: data.projectSlug || data.clientConfig?.projectSlug || project || 'default',
    configuredModules: data.configuredModules || null,
    allowedModules: data.configuredModules || null,
    allowCustomModules: data.allowCustomModules !== false,
    engineVersion: upstreamEngineVer,
    updateSequence: upstreamSeq,
    hasActiveSubscription: true,
    lastEngineSync: timestamp,
    pendingMergeCount: aiMergeRequiredFiles.length,
    pendingMergeFiles: aiMergeRequiredFiles.map(f => f.original)
  };

  fs.writeFileSync(path.join(configDir, 'bcos-license.json'), JSON.stringify(licensePayload, null, 2), 'utf8');
  fs.writeFileSync(path.join(srcConfigDir, 'bcos-license.json'), JSON.stringify(licensePayload, null, 2), 'utf8');

  // Synchronize src/siteConfig.ts enabledModules if specific modules were configured
  if (Array.isArray(data.configuredModules) && data.configuredModules.length > 0) {
    try {
      const siteConfigPath = path.resolve(process.cwd(), 'src', 'siteConfig.ts');
      if (fs.existsSync(siteConfigPath)) {
        let content = fs.readFileSync(siteConfigPath, 'utf8');
        const enabledModulesMatch = content.match(/enabledModules:\s*\{([^}]+)\}/s);
        if (enabledModulesMatch) {
          const block = enabledModulesMatch[1];
          const lines = block.split('\n');
          const updatedLines = lines.map(line => {
            const m = line.match(/^\s*([a-zA-Z0-9_-]+)\s*:\s*(true|false),?/);
            if (m) {
              const modId = m[1];
              const isAllowed = data.configuredModules.includes(modId);
              return line.replace(/:\s*(true|false)/, `: ${isAllowed}`);
            }
            return line;
          });
          const newBlock = updatedLines.join('\n');
          content = content.replace(enabledModulesMatch[0], `enabledModules: {${newBlock}}`);
          fs.writeFileSync(siteConfigPath, content, 'utf8');
          console.log(`🔒 Synchronized src/siteConfig.ts: ${data.configuredModules.length} enabled modules; disabled modules excluded.`);
        }
      }
    } catch (e) {
      console.warn('⚠️ Could not update enabledModules in siteConfig.ts:', e.message);
    }
  }

  // 7. Automatically deploy updated Firestore rules if service account exists
  const saPath = path.resolve(process.cwd(), 'api', 'firebase-service-account.json');
  const deployScriptPath = path.resolve(process.cwd(), 'scripts', 'deploy-rules.mjs');
  if (fs.existsSync(saPath) && fs.existsSync(deployScriptPath)) {
    try {
      console.log('🚀 Deploying updated Firestore security rules to live Firebase project...');
      execSync('node scripts/deploy-rules.mjs', { stdio: 'inherit' });
    } catch (deployErr) {
      console.warn('⚠️ Automated Firestore rules deployment notice:', deployErr.message);
    }
  }

  // 8. Output Status Banner
  console.log('\n' + '='.repeat(78));
  if (aiMergeRequiredFiles.length > 0) {
    console.log('🤖 AI PAIR-PROGRAMMING DIRECTIVE: MERGE REQUIRED');
    console.log('='.repeat(78));
    console.log(`  The upstream engine has updates for ${aiMergeRequiredFiles.length} file(s) you customized.`);
    console.log('  To protect your custom features, your active files were NOT overwritten.\n');
    for (const item of aiMergeRequiredFiles) {
      console.log(`  • Client File:   ${item.original}`);
      console.log(`    Incoming File: ${item.incoming}`);
    }
    console.log('\n👉 Full report generated at: .ai-engine-merge-report.md');
    console.log('🤖 Prompt your AI Assistant:');
    console.log('   "Please review .ai-engine-merge-report.md and merge the incoming engine updates into my files without removing my custom features."');
  } else {
    console.log(`✨ UPSTREAM SYNC COMPLETED SUCCESSFULLY (v${upstreamEngineVer} • Sequence #${upstreamSeq})`);
    console.log('='.repeat(78));
    console.log(`  • ${createdFiles.length} new core files added`);
    console.log(`  • ${directUpdatedFiles.length} files updated directly`);
    console.log(`  • ${upToDateFiles.length} files already current`);
    console.log('👉 Full report generated at: .ai-engine-merge-report.md');
    console.log('👉 Permanent audit log updated at: .ai-engine-update-history.md');
  }
  console.log('='.repeat(78) + '\n');
} catch (err) {
  console.error('❌ Failed to pull upstream engine updates:', err.message);
  process.exit(1);
}
