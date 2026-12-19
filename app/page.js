import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { getUser } from '@/lib/session';
import Portal from './Portal';

// Reading the session needs cookies, so it renders at request time inside Suspense.
async function Gate() {
  const me = await getUser();
  if (!me) redirect('/login');
  return <Portal me={me} />;
}

export default function Page() {
  return (
    <Suspense fallback={<p className="loading">Loading…</p>}>
      <Gate />
    </Suspense>
  );
}
