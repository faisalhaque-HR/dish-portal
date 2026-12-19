import { NextResponse } from 'next/server';
import { sql, UUID } from '@/lib/db';
import { getUser } from '@/lib/session';
import { LOCATIONS } from '@/lib/constants';
import { bust } from '@/lib/cache';

async function who() {
  const me = await getUser();
  if (!me) return { res: NextResponse.json({ error: 'Sign in required' }, { status: 401 }) };
  return { me };
}

export async function PUT(req, { params }) {
  const { id } = await params;
  const w = await who();
  if (w.res) return w.res;
  if (!UUID.test(id)) return NextResponse.json({ error: 'Bad event id' }, { status: 400 });
  const b = await req.json().catch(() => ({}));
  const name = String(b.name || '').trim().slice(0, 80);
  const item = String(b.item || '').trim().slice(0, 100);
  const wish = String(b.wish || '').trim().slice(0, 140) || null;
  const location = String(b.location || '').trim();
  if (!name || !item) return NextResponse.json({ error: 'Name and item are required' }, { status: 400 });
  if (!LOCATIONS.includes(location)) return NextResponse.json({ error: 'Choose your office location' }, { status: 400 });
  const ev = await sql`SELECT is_open FROM events WHERE id = ${id}`;
  if (!ev.length) return NextResponse.json({ error: 'Event not found' }, { status: 404 });
  if (!ev[0].is_open) return NextResponse.json({ error: 'Sign-ups are closed for this event' }, { status: 403 });
  await sql`
    INSERT INTO entries (event_id, user_email, name, item, wish, location)
    VALUES (${id}, ${w.me.email}, ${name}, ${item}, ${wish}, ${location})
    ON CONFLICT (event_id, user_email)
    DO UPDATE SET name = EXCLUDED.name, item = EXCLUDED.item, wish = EXCLUDED.wish, location = EXCLUDED.location, updated_at = now()`;
  bust('events');
  bust('entries:' + id);
  return NextResponse.json({ ok: true });
}

export async function DELETE(req, { params }) {
  const { id } = await params;
  const w = await who();
  if (w.res) return w.res;
  if (!UUID.test(id)) return NextResponse.json({ error: 'Bad event id' }, { status: 400 });
  const entryId = new URL(req.url).searchParams.get('entryId');
  if (entryId) {
    if (!w.me.isAdmin) return NextResponse.json({ error: 'Admins only' }, { status: 403 });
    if (!UUID.test(entryId)) return NextResponse.json({ error: 'Bad entry id' }, { status: 400 });
    await sql`DELETE FROM entries WHERE id = ${entryId} AND event_id = ${id}`;
  } else {
    const ev = await sql`SELECT is_open FROM events WHERE id = ${id}`;
    if (ev.length && !ev[0].is_open) return NextResponse.json({ error: 'Sign-ups are closed for this event' }, { status: 403 });
    await sql`DELETE FROM entries WHERE event_id = ${id} AND user_email = ${w.me.email}`;
  }
  bust('entries:' + id);
  return NextResponse.json({ ok: true });
}
