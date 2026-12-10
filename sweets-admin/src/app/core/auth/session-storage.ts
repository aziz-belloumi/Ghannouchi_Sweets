import { Session } from './auth.models';

/**
 * Persists the admin session. The key is distinct from the storefront's
 * (`gs_access_token`, …) so signing in to one app never signs in to the other.
 */
const SESSION_KEY = 'gs_admin_session';

export function readSession(): Session | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as Session) : null;
  } catch {
    return null;
  }
}

export function writeSession(session: Session): void {
  try {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  } catch {
    // Storage can be unavailable (private mode); the session then lives in memory only.
  }
}

export function clearSession(): void {
  try {
    localStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore
  }
}
