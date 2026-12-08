export interface AutofillProfile {
  name?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  company?: string;
  address?: string;
  city?: string;
  state?: string;
  zip?: string;
}

const STORAGE_KEY = 'bcos_autofill_profile';
const EVENT_NAME = 'bcos-autofill-updated';

export function getAutofillProfile(): AutofillProfile {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    return JSON.parse(raw);
  } catch (e) {
    return {};
  }
}

export function saveAutofillProfile(updates: Partial<AutofillProfile>): void {
  if (typeof window === 'undefined') return;
  try {
    const current = getAutofillProfile();
    
    // Parse firstName and lastName from name if either is missing
    let firstName = updates.firstName || current.firstName;
    let lastName = updates.lastName || current.lastName;
    const resolvedName = updates.name || current.name;

    if (resolvedName && (!firstName || !lastName)) {
      const parts = resolvedName.trim().split(/\s+/);
      if (parts.length > 1) {
        firstName = firstName || parts[0];
        lastName = lastName || parts.slice(1).join(' ');
      } else if (parts.length === 1 && !firstName) {
        firstName = parts[0];
      }
    }

    const merged: AutofillProfile = {
      ...current,
      ...updates,
      name: resolvedName || (firstName && lastName ? `${firstName} ${lastName}` : firstName || current.name),
      firstName,
      lastName
    };

    // Strip empty / whitespace strings
    Object.keys(merged).forEach((k) => {
      const key = k as keyof AutofillProfile;
      if (typeof merged[key] === 'string') {
        merged[key] = (merged[key] as string).trim() as any;
        if (!merged[key]) delete merged[key];
      }
    });

    localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));

    // Dispatch custom event so all active forms update their state in real-time
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: merged }));
  } catch (e) {
    console.warn("Failed to persist autofill profile:", e);
  }
}

export function subscribeToAutofill(callback: (profile: AutofillProfile) => void): () => void {
  if (typeof window === 'undefined') return () => {};

  const handleUpdate = (e: Event) => {
    const custom = e as CustomEvent<AutofillProfile>;
    if (custom.detail) {
      callback(custom.detail);
    } else {
      callback(getAutofillProfile());
    }
  };

  const handleStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) {
      callback(getAutofillProfile());
    }
  };

  window.addEventListener(EVENT_NAME, handleUpdate);
  window.addEventListener('storage', handleStorage);

  return () => {
    window.removeEventListener(EVENT_NAME, handleUpdate);
    window.removeEventListener('storage', handleStorage);
  };
}
