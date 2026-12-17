import { resetDataCache } from './sheetsApi';
let active = false;
export function isAuthenticated(): boolean { return active; }

// Remembers that this browser holds a session (the cookie itself is HttpOnly and unreadable here),
// so the app can open on saved data while the server check runs in the background.
const HINT = 'dz-session-hint';
function setHint(on: boolean) {
  try { if (on) localStorage.setItem(HINT, '1'); else localStorage.removeItem(HINT); } catch { /* storage unavailable */ }
}
/** True when this browser was signed in last time: open right away, then confirm with checkSessionState. */
export function optimisticSession(): boolean {
  try { active = localStorage.getItem(HINT) === '1'; } catch { active = false; }
  return active;
}

/** 'invalid' only when the server says so; a network failure is 'unreachable' and keeps the current state. */
export async function checkSessionState(): Promise<'valid' | 'invalid' | 'unreachable'> {
  try {
    const response = await fetch('/api/session', { cache: 'no-store', credentials: 'same-origin', signal: AbortSignal.timeout(15000) });
    if (!response.ok) return 'unreachable';
    const valid = (await response.json()).authenticated === true;
    active = valid;
    setHint(valid);
    // An ended session must not leave its data readable on this device.
    if (!valid) resetDataCache();
    return valid ? 'valid' : 'invalid';
  } catch { return 'unreachable'; }
}
export async function checkSession(): Promise<boolean> {
  return (await checkSessionState()) === 'valid';
}
export async function login(password: string): Promise<boolean> {
  const response = await fetch('/api/session', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ password }), signal: AbortSignal.timeout(15000) });
  if (response.status === 503) throw new Error('خدمة الدخول تحتاج إعداداً على الخادم.');
  if (!response.ok && response.status !== 401) throw new Error('تعذّر الاتصال بخدمة الدخول.');
  active = response.ok;
  setHint(active);
  return active;
}
export async function logout(): Promise<void> {
  const response = await fetch('/api/session', { method: 'DELETE', credentials: 'same-origin', signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error('تعذّر إنهاء الجلسة. أعد المحاولة.');
  active = false;
  setHint(false);
  resetDataCache();
}
