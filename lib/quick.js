import crypto from 'node:crypto';
import { cookies } from 'next/headers';

// Lightweight sign-in for regular employees: a signed, httpOnly cookie that holds
// only the @company email. Admin emails can NEVER use it (they need the emailed code).
const NAME = 'dish_quick';
const MAX_AGE = 60 * 60 * 24 * 7; // 7 days

function key() {
  const s = process.env.NEON_AUTH_COOKIE_SECRET || '';
  if (s.length < 16) throw new Error('Missing cookie secret');
  return crypto.createHmac('sha256', s).update('dish-quick-login-v1').digest();
}
function mac(payload) {
  return crypto.createHmac('sha256', key()).update(payload).digest('base64url');
}

export function quickEnabled() {
  return process.env.QUICK_LOGIN === '1';
}

export function adminList() {
  return (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export async function setQuick(email) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE;
  const payload = Buffer.from(JSON.stringify({ e: email, x: exp })).toString('base64url');
  (await cookies()).set(NAME, `${payload}.${mac(payload)}`, {
    httpOnly: true,
    secure: true,
    sameSite: 'lax',
    path: '/',
    maxAge: MAX_AGE,
  });
}

export async function clearQuick() {
  (await cookies()).delete(NAME);
}

// Returns the email from a valid quick cookie, else null.
export async function readQuick() {
  const v = (await cookies()).get(NAME)?.value;
  if (!v) return null;
  const [payload, sig] = v.split('.');
  if (!payload || !sig) return null;
  const good = mac(payload);
  const a = Buffer.from(sig);
  const b = Buffer.from(good);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const d = JSON.parse(Buffer.from(payload, 'base64url').toString());
    if (!d || typeof d.e !== 'string' || !(d.x > Math.floor(Date.now() / 1000))) return null;
    return d.e;
  } catch {
    return null;
  }
}
