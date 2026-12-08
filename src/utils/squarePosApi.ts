import { siteConfig } from '../siteConfig';

let cachedSquareAppId = '';
let cachedSquareLocationId = '';

if (typeof window !== 'undefined') {
  try {
    import('./firebase').then(({ db }) => {
      import('firebase/firestore').then(({ doc, onSnapshot }) => {
        onSnapshot(doc(db, 'settings', 'pos'), (snap) => {
          if (snap.exists()) {
            const data = snap.data();
            if (data?.squareAppId) cachedSquareAppId = (data.squareAppId || '').trim();
            if (data?.squareLocationId) cachedSquareLocationId = (data.squareLocationId || '').trim();
          }
        });
      });
    });
  } catch (e) {
    // ignore
  }
}

export function getSquareAppId(): string {
  if (cachedSquareAppId) return cachedSquareAppId;
  const env = (import.meta as any).env || {};
  const procEnv = (typeof process !== 'undefined' && process.env) ? process.env : {};
  return (
    siteConfig?.square?.appId ||
    procEnv.SQUARE_APP_ID ||
    procEnv.VITE_SQUARE_APP_ID ||
    env.VITE_SQUARE_APP_ID ||
    env.VITE_SQUARE_APPLICATION_ID ||
    env.VITE_SQUARE_CLIENT_ID ||
    ''
  ).trim();
}

export function getSquareLocationId(): string {
  if (cachedSquareLocationId) return cachedSquareLocationId;
  const env = (import.meta as any).env || {};
  const procEnv = (typeof process !== 'undefined' && process.env) ? process.env : {};
  return (
    siteConfig?.square?.locationId ||
    procEnv.SQUARE_LOCATION_ID ||
    procEnv.VITE_SQUARE_LOCATION_ID ||
    env.VITE_SQUARE_LOCATION_ID ||
    ''
  ).trim();
}

export function isSquareConfigured(): boolean {
  return Boolean(getSquareAppId());
}

// For backwards compatibility with direct imports
export const SQUARE_APP_ID = getSquareAppId();

/**
 * Generates the Square Point of Sale application deep link URL for direct <a> tag clicks.
 */
export function getSquareTransactionUrl(
  amountInDollars: number,
  orderId: string,
  platform: 'ios' | 'android',
  type: 'invoice' | 'pos'
): string {
  const appId = getSquareAppId();
  const locationId = getSquareLocationId();

  if (!appId) {
    return '#square-not-configured';
  }

  const isAndroid = /Android/i.test(navigator.userAgent);
  const effectivePlatform = platform || (isAndroid ? 'android' : 'ios');
  const callbackUrl = `${window.location.origin}/square-callback`;
  const amountInCents = Math.round(amountInDollars * 100);

  const stateObj = { orderId, type };
  const serializedState = JSON.stringify(stateObj);

  if (effectivePlatform === 'ios') {
    const data: Record<string, any> = {
      amount_money: {
        amount: amountInCents,
        currency_code: 'USD',
      },
      callback_url: callbackUrl,
      client_id: appId,
      version: '1.3',
      notes: `Order: ${orderId}`,
      state: serializedState,
      options: {
        supported_tender_types: [
          'CREDIT_CARD',
          'CASH',
          'OTHER',
          'SQUARE_GIFT_CARD',
          'CARD_ON_FILE'
        ]
      }
    };

    // If locationId is configured, enforce it so employee personal accounts cannot be used
    if (locationId) {
      data.location_id = locationId;
    }

    const encodedData = encodeURIComponent(JSON.stringify(data));
    return `square-commerce-v1://payment/create?data=${encodedData}`;
  } else {
    // Android Integration: intent:// with dual POS & Register parameter support
    const fallbackUrl = encodeURIComponent(`${callbackUrl}?error=pos_not_installed`);
    let intentUrl =
      `intent:#Intent;` +
      `action=com.squareup.pos.action.CHARGE;` +
      `package=com.squareup;` +
      `S.browser_fallback_url=${fallbackUrl};` +
      `S.com.squareup.pos.WEB_CALLBACK_URI=${callbackUrl};` +
      `S.com.squareup.register.WEB_CALLBACK_URI=${callbackUrl};` +
      `S.com.squareup.pos.CLIENT_ID=${appId};` +
      `S.com.squareup.register.CLIENT_ID=${appId};` +
      `S.com.squareup.pos.API_VERSION=v2.0;` +
      `S.com.squareup.register.API_VERSION=v2.0;` +
      `i.com.squareup.pos.TOTAL_AMOUNT=${amountInCents};` +
      `i.com.squareup.register.TOTAL_AMOUNT=${amountInCents};` +
      `S.com.squareup.pos.CURRENCY_CODE=USD;` +
      `S.com.squareup.register.CURRENCY_CODE=USD;` +
      `S.com.squareup.pos.TENDER_TYPES=com.squareup.pos.TENDER_CARD,com.squareup.pos.TENDER_CASH,com.squareup.pos.TENDER_OTHER;` +
      `S.com.squareup.pos.NOTE=${orderId};` +
      `S.com.squareup.pos.REQUEST_METADATA=${encodeURIComponent(serializedState)};`;

    // Enforce business location on Android if provided
    if (locationId) {
      intentUrl += `S.com.squareup.pos.LOCATION_ID=${locationId};S.com.squareup.register.LOCATION_ID=${locationId};`;
    }

    intentUrl += `end`;
    return intentUrl;
  }
}

export function startSquareTransaction(
  amountInDollars: number,
  orderId: string,
  platform: 'ios' | 'android',
  type: 'invoice' | 'pos'
) {
  if (!isSquareConfigured()) {
    alert("Square Point of Sale is not configured. Please set your Square Application ID in Admin Settings -> POS.");
    return;
  }

  const squareUrl = getSquareTransactionUrl(amountInDollars, orderId, platform, type);
  console.log(`[SquarePOS] Triggering redirect to URL: ${squareUrl}`);

  try {
    window.location.href = squareUrl;
  } catch (err: any) {
    console.error(`[SquarePOS] Failed to navigate to Square URL:`, err);
    alert(`Could not open Square Point of Sale app: ${err?.message || err}`);
  }
}
