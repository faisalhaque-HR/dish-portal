'use server';

import { redirect } from 'next/navigation';
import { auth } from '@/lib/auth/server';
import { setQuick, clearQuick, adminList, quickEnabled } from '@/lib/quick';

function domain() {
  return (process.env.ALLOWED_DOMAIN || 'example.com').trim().toLowerCase();
}
function clean(v) {
  return String(v || '').trim().toLowerCase();
}

export async function sendCode(_prev, formData) {
  const email = clean(formData.get('email'));
  if (!email.endsWith('@' + domain())) {
    return { step: 'email', error: `Use your @${domain()} email address.` };
  }
  // Optional (QUICK_LOGIN=1): regular users skip the code. Admin emails always need the emailed code.
  if (quickEnabled() && !adminList().includes(email)) {
    if (!/^[^\s@]+@[^\s@]+$/.test(email)) return { step: 'email', error: 'Enter a valid email address.' };
    await setQuick(email);
    redirect('/');
  }
  const { error } = await auth.emailOtp.sendVerificationOtp({ email, type: 'sign-in' });
  if (error) {
    return { step: 'email', error: 'Could not send the code. Wait a minute and try again.' };
  }
  return { step: 'code', email };
}

export async function verifyCode(_prev, formData) {
  const email = clean(formData.get('email'));
  const otp = String(formData.get('otp') || '').trim();
  if (!email.endsWith('@' + domain())) return { error: `Use your @${domain()} email address.` };
  const { error } = await auth.signIn.emailOtp({ email, otp });
  if (error) return { error: 'That code is wrong or has expired. Request a new one.' };
  redirect('/');
}

export async function signOutAction() {
  await clearQuick();
  await auth.signOut();
  redirect('/login');
}
