'use client';

import { useActionState } from 'react';
import { sendCode, verifyCode } from './actions';

export default function Login() {
  const [s, send, sending] = useActionState(sendCode, { step: 'email' });
  const [v, verify, verifying] = useActionState(verifyCode, null);
  const codeStep = s.step === 'code';

  return (
    <main className="login">
      <div className="card">
        <div>
          <h1>One Dish Party</h1>
          <p className="muted" style={{ margin: '6px 0 0' }}>
            Enter your company email to continue. No password needed.
          </p>
        </div>

        {!codeStep && (
          <form action={send} className="stack">
            <div className="field">
              <label htmlFor="email">Company email</label>
              <input id="email" name="email" type="email" required autoComplete="email" placeholder="name@yourcompany.com" />
            </div>
            {s.error && <div className="notice" role="alert">{s.error}</div>}
            <button className="btn primary" disabled={sending}>{sending ? 'Please wait…' : 'Continue'}</button>
          </form>
        )}

        {codeStep && (
          <form action={verify} className="stack">
            <p style={{ margin: 0 }}>Admin account: we sent a 6-digit code to <b>{s.email}</b>. It can take a minute. Check spam too.</p>
            <input type="hidden" name="email" value={s.email} />
            <div className="field">
              <label htmlFor="otp">6-digit code</label>
              <input id="otp" name="otp" inputMode="numeric" autoComplete="one-time-code" required maxLength={8} />
            </div>
            {v && v.error && <div className="notice" role="alert">{v.error}</div>}
            <button className="btn primary" disabled={verifying}>{verifying ? 'Checking…' : 'Sign in'}</button>
          </form>
        )}
      </div>
    </main>
  );
}
