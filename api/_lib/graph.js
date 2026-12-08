// Microsoft Graph: one sign-in for the website's server, shared by email and calendar.
let cachedToken = null; // { value, expiresAt }

export function graphConfigured() {
  const { MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET } = process.env;
  return Boolean(MS_TENANT_ID && MS_CLIENT_ID && MS_CLIENT_SECRET);
}

export async function graphToken() {
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken.value;
  const { MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET } = process.env;
  if (!graphConfigured()) {
    throw new Error('Microsoft settings (MS_TENANT_ID, MS_CLIENT_ID, MS_CLIENT_SECRET) are missing in Vercel.');
  }
  const body = new URLSearchParams({
    client_id: MS_CLIENT_ID,
    client_secret: MS_CLIENT_SECRET,
    scope: 'https://graph.microsoft.com/.default',
    grant_type: 'client_credentials',
  });
  const res = await fetch(`https://login.microsoftonline.com/${MS_TENANT_ID}/oauth2/v2.0/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.access_token) {
    throw new Error(`Microsoft sign-in failed: ${data.error_description || data.error || res.status}`);
  }
  cachedToken = { value: data.access_token, expiresAt: Date.now() + (data.expires_in || 3600) * 1000 };
  return cachedToken.value;
}

// Call Graph. Returns parsed JSON (or null for empty responses). Throws with Microsoft's message on failure.
export async function graph(method, path, body, extraHeaders = {}) {
  const token = await graphToken();
  const res = await fetch(`https://graph.microsoft.com/v1.0${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Prefer: 'outlook.timezone="UTC"',
      ...extraHeaders,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 202 || res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(`Microsoft refused (${res.status}): ${data.error?.message || 'no details'}`);
    err.status = res.status;
    throw err;
  }
  return data;
}
