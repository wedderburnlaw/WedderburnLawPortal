# AI Editor Upstream Engine Update Guide

This repository is built on **Business Core OS** by **SeventyOne**.

## How to Trigger Engine Updates

When the client asks you (the AI assistant/editor) to:
- *"Update my website engine"*
- *"Check for updates from SeventyOne"*
- *"Pull upstream updates"*
- *"Sync core features"*

### Step 1: Run the Safe Pull Command
Execute this command in the repository terminal:
```bash
npm run update-engine
```

### What This Does:
1. Contact the Sovereign License Gateway at SeventyOne.
2. Verify that this client has an active retainer subscription.
3. Pull the latest whitelisted backend infrastructure files (`api-handlers/`, `src/services/`, `src/types/`, shared security fixes) from the private `Business-Core-OS-Template`.
4. **Strict Safety Guarantee:** The updater hard-protects and will NEVER touch:
   - `public/**` (all photos, images, logos, uploads)
   - `src/siteConfig.ts` (business identity, API keys, phone, email)
   - `src/views/**` (custom presentation layouts, bios, store headers)
   - `src/data/**` (products, inventory, services)
   - `.env` / credentials

### Step 2: Test & Commit
After `npm run update-engine` succeeds:
1. Run `npm run build` to verify there are no compilation errors.
2. Commit and push the changes:
   ```bash
   git add -A
   git commit -m "chore(engine): pull latest core upstream updates"
   git push origin main
   ```
Vercel will automatically build and deploy the updated engine with all client photos, products, and configurations 100% intact.
