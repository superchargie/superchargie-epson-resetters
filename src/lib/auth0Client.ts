import { OAuthProvider, signInWithCredential } from 'firebase/auth';
import { auth } from './firebase';
import { isTrustedOAuthOrigin } from './oauthOrigin';

export interface AppAuthUser {
  uid: string;
  email: string | null;
  emailVerified: boolean;
  displayName: string | null;
  picture?: string | null;
  isAdmin: boolean;
  provider: 'auth0';
}

export interface AuthStatusResponse {
  authenticated: boolean;
  configured: boolean;
  user: AppAuthUser | null;
}

export interface VerifiedPaystackOrderSummary {
  orderId: string;
  reference: string;
  amountKsh: number;
  currency: string;
  channel: string;
  paidAt: string;
  customerName: string;
  phone: string;
  email: string;
  anydeskId: string;
  items: Array<{
    packageId?: string;
    title?: string;
    model?: string;
    type?: 'download' | 'remote';
    qty?: number;
    quantity?: number;
    unitPriceKsh?: number;
  }>;
}

export async function fetchAuthStatus(): Promise<AuthStatusResponse> {
  try {
    const res = await fetch('/api/auth/status', {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) {
      return { authenticated: false, configured: false, user: null };
    }
    const data = (await res.json()) as {
      authenticated?: boolean;
      configured?: boolean;
      user?: {
        uid: string;
        email: string;
        emailVerified: boolean;
        displayName: string;
        picture?: string;
        isAdmin: boolean;
      } | null;
    };

    if (!data.authenticated || !data.user) {
      return {
        authenticated: false,
        configured: Boolean(data.configured),
        user: null,
      };
    }

    return {
      authenticated: true,
      configured: Boolean(data.configured),
      user: {
        uid: data.user.uid,
        email: data.user.email,
        emailVerified: Boolean(data.user.emailVerified),
        displayName: data.user.displayName || data.user.email,
        picture: data.user.picture ?? null,
        isAdmin: Boolean(data.user.isAdmin),
        provider: 'auth0',
      },
    };
  } catch {
    return { authenticated: false, configured: false, user: null };
  }
}

export async function logoutAuth0Session(): Promise<void> {
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      credentials: 'include',
    });
  } catch {
    // Ignore transient network errors on sign-out
  }
}

/**
 * Links the verified Auth0 session into Firebase Auth using the `oidc.auth0`
 * provider when enabled in Firebase Console so existing Firestore orders
 * and live admin tabs remain accessible with zero rule loosening.
 * Fails gracefully when `oidc.auth0` has not yet been enabled in Firebase Console.
 */
export async function bridgeAuth0ToFirebase(): Promise<boolean> {
  try {
    const res = await fetch('/api/auth/firebase-bridge', {
      method: 'POST',
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return false;
    const data = (await res.json()) as {
      idToken?: string;
      accessToken?: string;
      providerId?: string;
    };
    if (!data.idToken) return false;

    const provider = new OAuthProvider(data.providerId || 'oidc.auth0');
    const credential = provider.credential({
      idToken: data.idToken,
      ...(data.accessToken ? { accessToken: data.accessToken } : {}),
    });
    await signInWithCredential(auth, credential);
    return true;
  } catch {
    // Expected if Firebase Console does not yet have the `oidc.auth0` OIDC provider enabled
    return false;
  }
}

export async function fetchMyVerifiedPaystackOrders(): Promise<VerifiedPaystackOrderSummary[]> {
  try {
    const res = await fetch('/api/orders/mine', {
      credentials: 'include',
      cache: 'no-store',
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { orders?: VerifiedPaystackOrderSummary[] };
    return Array.isArray(data.orders) ? data.orders : [];
  } catch {
    return [];
  }
}

export async function openAuth0SignInPopup(): Promise<AppAuthUser> {
  const urlRes = await fetch('/api/auth/url', {
    credentials: 'include',
    cache: 'no-store',
  });
  const urlData = (await urlRes.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!urlRes.ok || !urlData.url) {
    throw new Error(
      urlData.error ||
        'Auth0 login is not configured yet. Please add AUTH0_DOMAIN, AUTH0_CLIENT_ID, and AUTH0_CLIENT_SECRET in Settings > Secrets.'
    );
  }

  // Open Auth0's /authorize URL directly in a popup (never a container route)
  const popup = window.open(urlData.url, 'auth0_oauth_popup', 'width=520,height=680');
  if (!popup) {
    throw new Error(
      'Your browser blocked the Auth0 sign-in popup. Please allow popups for this site and try again.'
    );
  }

  return new Promise<AppAuthUser>((resolve, reject) => {
    let settled = false;
    let pollTimer: number | null = null;

    const cleanup = () => {
      window.removeEventListener('message', handleMessage);
      if (pollTimer !== null) {
        window.clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const finalizeSuccess = async () => {
      if (settled) return;
      settled = true;
      cleanup();
      const status = await fetchAuthStatus();
      if (status.authenticated && status.user) {
        resolve(status.user);
      } else {
        reject(new Error('Sign-in completed, but session could not be loaded. Please try again.'));
      }
    };

    const finalizeError = (msg: string) => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error(msg));
    };

    const handleMessage = (event: MessageEvent) => {
      if (!isTrustedOAuthOrigin(event.origin)) return;
      if (event.source !== popup) return;
      const data = event.data as { type?: string; error?: string } | null;
      if (data?.type === 'OAUTH_AUTH_SUCCESS') {
        void finalizeSuccess();
      } else if (data?.type === 'OAUTH_AUTH_ERROR') {
        finalizeError(data.error || 'Auth0 sign-in was cancelled or denied.');
      }
    };

    window.addEventListener('message', handleMessage);

    pollTimer = window.setInterval(async () => {
      if (!popup.closed) return;
      cleanup();
      if (settled) return;
      // Re-check status in case COOP severed window.opener
      const status = await fetchAuthStatus();
      if (status.authenticated && status.user) {
        settled = true;
        resolve(status.user);
      } else {
        settled = true;
        reject(new Error('Auth0 sign-in window was closed before completing.'));
      }
    }, 500);
  });
}
