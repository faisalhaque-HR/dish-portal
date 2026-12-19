import { auth } from '@/lib/auth/server';
import { readQuick, adminList, quickEnabled } from '@/lib/quick';

export function allowedDomain() {
  return (process.env.ALLOWED_DOMAIN || 'example.com').trim().toLowerCase();
}

export function nameFromEmail(email) {
  return String(email).split('@')[0].split(/[._-]+/).filter(Boolean)
    .map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
}

// Returns the signed-in person. Two ways in:
//  1) Neon Auth session (emailed 6-digit code, verified). Required for admins.
//  2) Signed quick-login cookie, accepted ONLY for non-admin company emails.
export async function getUser() {
  const dom = '@' + allowedDomain();
  const admins = adminList();

  const { data: session } = await auth.getSession();
  const u = session && session.user;
  if (u && u.email) {
    const email = String(u.email).trim().toLowerCase();
    if (email.endsWith(dom) && u.emailVerified) {
      return { email, name: u.name || '', isAdmin: admins.includes(email) };
    }
  }

  const q = quickEnabled() ? await readQuick() : null;
  if (q) {
    const email = q.trim().toLowerCase();
    if (email.endsWith(dom) && !admins.includes(email)) {
      return { email, name: nameFromEmail(email), isAdmin: false };
    }
  }
  return null;
}
