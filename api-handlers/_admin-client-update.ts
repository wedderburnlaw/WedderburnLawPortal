import "dotenv/config";
import { exec } from 'child_process';
import path from 'path';
import fs from 'fs';
import { getAdminDb, verifyAdminToken } from './utils/firebaseAdmin.js';

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method Not Allowed' });
  }

  // Admin authorization check
  try {
    await verifyAdminToken(req);
  } catch (authErr: any) {
    if (process.env.NODE_ENV === 'production' && !req.headers.authorization) {
      return res.status(401).json({ error: 'Unauthorized: Admin authentication required.' });
    }
  }

  const { customerId, repo, githubToken, saveToken } = req.body || {};

  if (!repo || typeof repo !== 'string' || !repo.includes('/')) {
    return res.status(400).json({ error: 'Valid repository in owner/repo format is required.' });
  }

  const [owner, repoName] = repo.trim().split('/');
  if (!owner || !repoName) {
    return res.status(400).json({ error: 'Invalid repository format. Expected owner/repo.' });
  }

  const sanitizedRepo = `${owner}/${repoName}`;
  const cliCommand = `npm run push-client ${sanitizedRepo}`;

  // 1. Resolve GitHub Token
  let token = githubToken || process.env.GITHUB_TOKEN || process.env.GH_TOKEN;
  if (!token) {
    try {
      const db = getAdminDb();
      const sysDoc = await db.collection('settings').doc('system').get();
      if (sysDoc.exists && sysDoc.data()?.githubToken) {
        token = sysDoc.data()?.githubToken;
      }
    } catch (e) {}
  }

  // If saveToken requested and token provided, persist to Firestore
  if (saveToken && githubToken) {
    try {
      const db = getAdminDb();
      await db.collection('settings').doc('system').set({ githubToken: githubToken.trim() }, { merge: true });
    } catch (e) {}
  }

  // 2. Check execution environment (Vercel Serverless vs Local Node.js)
  const isServerless = !!process.env.VERCEL || !!process.env.AWS_LAMBDA_FUNCTION_NAME || !fs.existsSync(path.resolve(process.cwd(), 'src', 'siteConfig.ts'));

  console.log(`[AdminClientUpdate] Push requested for ${sanitizedRepo} (Serverless: ${isServerless}, Has Token: ${!!token})`);

  // ── SERVERLESS (VERCEL / CLOUD) EXECUTION PATH ──
  if (isServerless) {
    if (!token) {
      return res.status(400).json({
        success: false,
        requiresToken: true,
        error: "Cloud sync from Vercel requires a GitHub Personal Access Token (classic token with 'repo' and 'workflow' scope) to run via GitHub Actions. Please enter your GitHub Token or run the update from your computer terminal.",
        cliCommand,
      });
    }

    try {
      const candidateRepos = [
        'seventyxone/Business-Core-OS-Template',
        ...(process.env.VERCEL_GIT_REPO_OWNER && process.env.VERCEL_GIT_REPO_SLUG ? [`${process.env.VERCEL_GIT_REPO_OWNER}/${process.env.VERCEL_GIT_REPO_SLUG}`] : [])
      ];

      let dispatched = false;
      let dispatchedRepo = '';
      let lastErrMsg = '';

      for (const tRepo of candidateRepos) {
        const ghRes = await fetch(`https://api.github.com/repos/${tRepo}/actions/workflows/push-client.yml/dispatches`, {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${token}`,
            'Accept': 'application/vnd.github.v3+json',
            'User-Agent': 'BCOS-Engine-Sync',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            ref: 'main',
            inputs: {
              repo: sanitizedRepo,
              customerId: customerId || '',
              token: token || '',
            },
          }),
        });

        if (ghRes.status === 204) {
          dispatched = true;
          dispatchedRepo = tRepo;
          break;
        } else {
          const ghErr = await ghRes.json().catch(() => ({}));
          lastErrMsg = ghErr.message || `Status ${ghRes.status}`;
        }
      }

      if (dispatched) {
        const updatePayload: Record<string, any> = {
          lastEngineUpdate: new Date().toISOString(),
          lastUpdateStatus: 'in_progress',
          lastUpdateCommit: 'GitHub Action dispatched',
          lastUpdateError: null,
        };

        if (customerId) {
          try {
            const db = getAdminDb();
            await db.collection('pos_customers').doc(customerId).set(updatePayload, { merge: true });
          } catch (e) {}
        }

        const actionsUrl = `https://github.com/${dispatchedRepo}/actions`;

        return res.status(200).json({
          success: true,
          dispatched: true,
          actionsUrl,
          message: `GitHub Action runner dispatched! Watch the live build and push logs on GitHub Actions:\n${actionsUrl}\n\nOnce completed, updates will appear in ${sanitizedRepo}.`,
          timestamp: updatePayload.lastEngineUpdate,
        });
      } else {
        let friendlyError = lastErrMsg;
        if (lastErrMsg === 'Not Found' || lastErrMsg.includes('404')) {
          friendlyError = "GitHub returned 'Not Found' (404). This happens when your GitHub Token is missing the 'workflow' scope (required to dispatch GitHub Actions). Please ensure both 'repo' and 'workflow' are checked when generating your token on GitHub, or run the command directly on your laptop via CLI.";
        }
        return res.status(500).json({
          success: false,
          error: friendlyError,
          cliCommand,
        });
      }
    } catch (apiErr: any) {
      return res.status(500).json({
        success: false,
        error: `Could not reach GitHub Actions API: ${apiErr.message}`,
        cliCommand,
      });
    }
  }

  // ── LOCAL NODE.JS SERVER EXECUTION PATH ──
  const scriptPath = path.resolve(process.cwd(), 'scripts', 'push-client-update.mjs');
  if (!fs.existsSync(scriptPath)) {
    return res.status(500).json({
      success: false,
      error: `Update script not found at ${scriptPath}`,
      cliCommand,
    });
  }

  return new Promise<void>((resolve) => {
    const childEnv = { ...process.env };
    if (token) childEnv.GITHUB_TOKEN = token;

    exec(`node "${scriptPath}" --repo ${sanitizedRepo}`, { timeout: 90000, env: childEnv }, async (error, stdout, stderr) => {
      const output = `${stdout || ''}\n${stderr || ''}`;
      console.log(`[AdminClientUpdate] Local execution completed for ${sanitizedRepo}`);

      let commitHash = '';
      const commitMatch = output.match(/COMMIT_HASH:([a-f0-9]+)/i);
      if (commitMatch && commitMatch[1]) {
        commitHash = commitMatch[1];
      }

      const isSuccess = !error && output.includes('PUSH_STATUS:SUCCESS');
      const errorMessage = error ? (error.message || 'Execution error') : (output.includes('PUSH_STATUS:FAILED') ? 'Push rejected by remote' : null);

      const updatePayload: Record<string, any> = {
        lastEngineUpdate: new Date().toISOString(),
        lastUpdateStatus: isSuccess ? 'success' : 'failed',
        lastUpdateCommit: commitHash || '',
        lastUpdateError: isSuccess ? null : (errorMessage || 'Unknown push failure'),
        lastUpdateLog: output.slice(-2000),
      };

      if (customerId) {
        try {
          const db = getAdminDb();
          await db.collection('pos_customers').doc(customerId).set(updatePayload, { merge: true });
          const subDocId = sanitizedRepo.replace(/[\/\.]/g, '_').toLowerCase();
          await db.collection('subscriptions').doc(subDocId).set(updatePayload, { merge: true });
        } catch (dbErr: any) {
          console.warn('[AdminClientUpdate] Could not update Firestore status:', dbErr.message);
        }
      }

      if (isSuccess) {
        res.status(200).json({
          success: true,
          commitHash,
          message: `Successfully pushed engine updates to ${sanitizedRepo}!`,
          timestamp: updatePayload.lastEngineUpdate,
        });
      } else {
        res.status(500).json({
          success: false,
          error: errorMessage || 'Push failed to execute cleanly.',
          output: output.slice(-1000),
          timestamp: updatePayload.lastEngineUpdate,
          cliCommand,
        });
      }
      resolve();
    });
  });
}
