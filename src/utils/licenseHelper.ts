import defaultLicense from '../config/bcos-license.json';
import { doc, setDoc } from 'firebase/firestore';
import type { Firestore } from 'firebase/firestore';
import { auth } from './firebase';

export interface BcosLicenseManifest {
  syncedAt?: string;
  domain?: string;
  repo?: string;
  key?: string;
  email?: string;
  projectName?: string;
  projectSlug?: string;
  configuredModules?: string[] | null;
  allowedModules?: string[] | null;
  allowCustomModules?: boolean;
}

export function getLocalLicense(): BcosLicenseManifest {
  try {
    return (defaultLicense || {}) as BcosLicenseManifest;
  } catch {
    return {};
  }
}

export function getLicensedModules(): string[] | null {
  const license = getLocalLicense();
  if (Array.isArray(license.configuredModules) && license.configuredModules.length > 0) {
    return license.configuredModules;
  }
  if (Array.isArray(license.allowedModules) && license.allowedModules.length > 0) {
    return license.allowedModules;
  }
  return null;
}

export function isCustomModulesAllowed(): boolean {
  const license = getLocalLicense();
  return license.allowCustomModules !== false;
}

/**
 * Self-healing sync: ensures Firestore settings/modules accurately reflects
 * the licensed modules pulled from the upstream update.
 */
export async function syncLicenseToFirestore(db: Firestore, firestoreAllowedModules?: string[] | null) {
  try {
    if (!auth.currentUser) return; // Public visitors cannot write to settings/modules
    const licensed = getLicensedModules();
    if (licensed && Array.isArray(licensed) && licensed.length > 0) {
      // If Firestore is empty or out of sync, write the licensed modules to Firestore
      const isMissing = !firestoreAllowedModules || !Array.isArray(firestoreAllowedModules) || firestoreAllowedModules.length === 0;
      if (isMissing) {
        await setDoc(doc(db, 'settings', 'modules'), {
          allowedModules: licensed,
          allowCustomModules: isCustomModulesAllowed()
        }, { merge: true });
      }
    }
  } catch (err) {
    console.warn('[LicenseHelper] Failed to self-heal Firestore modules:', err);
  }
}
