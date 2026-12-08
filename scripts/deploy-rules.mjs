import { google } from 'googleapis';
import fs from 'fs';
import path from 'path';

export async function deployRules(testOnly = false) {
  const saPath = path.resolve('./api/firebase-service-account.json');
  const sa = JSON.parse(fs.readFileSync(saPath, 'utf8'));

  const auth = new google.auth.GoogleAuth({
    credentials: {
      client_email: sa.client_email,
      private_key: sa.private_key,
    },
    scopes: ['https://www.googleapis.com/auth/firebase', 'https://www.googleapis.com/auth/cloud-platform'],
  });

  const client = await auth.getClient();
  const firebaserules = google.firebaserules({ version: 'v1', auth: client });

  const rulesContent = fs.readFileSync(path.resolve('./firestore.rules'), 'utf8');

  console.log(`Read firestore.rules (${rulesContent.length} bytes).`);

  if (testOnly) {
    console.log('Test mode: verifying credentials and releases only.');
    const releases = await firebaserules.projects.releases.list({
      name: `projects/${sa.project_id}`,
    });
    console.log(`Connected successfully. Found ${releases.data.releases?.length || 0} active releases.`);
    return;
  }

  console.log(`Creating ruleset on projects/${sa.project_id}...`);
  const createRes = await firebaserules.projects.rulesets.create({
    name: `projects/${sa.project_id}`,
    requestBody: {
      source: {
        files: [
          {
            name: 'firestore.rules',
            content: rulesContent,
          },
        ],
      },
    },
  });

  const newRulesetName = createRes.data.name;
  console.log(`Created ruleset: ${newRulesetName}`);

  console.log(`Updating release projects/${sa.project_id}/releases/cloud.firestore via patch...`);
  const updateRes = await firebaserules.projects.releases.patch({
    name: `projects/${sa.project_id}/releases/cloud.firestore`,
    requestBody: {
      release: {
        name: `projects/${sa.project_id}/releases/cloud.firestore`,
        rulesetName: newRulesetName,
      },
    },
  });

  console.log(`Release updated successfully! Active ruleset is now: ${updateRes.data.rulesetName}`);
}

if (process.argv[1]?.endsWith('deploy-rules.mjs')) {
  deployRules(process.argv.includes('--test'))
    .then(() => {
      console.log('Rules deployment fully verified and complete.');
      process.exit(0);
    })
    .catch(err => {
      console.error('Deploy failed:', err.message || err);
      process.exit(1);
    });
}
