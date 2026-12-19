import { NextResponse } from 'next/server';
import { sql, UUID } from '@/lib/db';
import { getUser } from '@/lib/session';
import { bust } from '@/lib/cache';

async function admin() {
  const me = await getUser();
  if (!me) return { res: NextResponse.json({ error: 'Sign in required' }, { status: 401 }) };
  if (!me.isAdmin) return { res: NextResponse.json({ error: 'Admins only' }, { status: 403 }) };
  return { me };
}

export async function PATCH(req, { params }) {
  const { id } = await params;
  const a = await admin();
  if (a.res) return a.res;
  if (!UUID.test(id)) return NextResponse.json({ error: 'Bad event id' }, { status: 400 });
  const b = await req.json().catch(() => ({}));
  if (typeof b.open !== 'boolean') return NextResponse.json({ error: 'open must be true or false' }, { status: 400 });
  await sql`UPDATE events SET is_open = ${b.open} WHERE id = ${id}`;
  bust('events');
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req, { params }) {
  const { id } = await params;
  const a = await admin();
  if (a.res) return a.res;
  if (!UUID.test(id)) return NextResponse.json({ error: 'Bad event id' }, { status: 400 });
  await sql`DELETE FROM events WHERE id = ${id}`;
  bust('events');
  bust('entries:' + id);
  return NextResponse.json({ ok: true });
}
