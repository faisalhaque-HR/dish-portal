import { NextResponse } from 'next/server';
import { sql, UUID } from '@/lib/db';
import { getUser } from '@/lib/session';
import { bust } from '@/lib/cache';
import { splitWishes, wishKey } from '@/lib/dish';

// Add or remove my vote for a wish.
export async function POST(req, { params }) {
  const { id } = await params;
  const me = await getUser();
  if (!me) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  if (!UUID.test(id)) return NextResponse.json({ error: 'Bad event id' }, { status: 400 });
  const b = await req.json().catch(() => ({}));
  const key = wishKey(b.key);
  if (!key || typeof b.on !== 'boolean') return NextResponse.json({ error: 'Bad vote' }, { status: 400 });

  const ev = await sql`SELECT is_open FROM events WHERE id = ${id}`;
  if (!ev.length) return NextResponse.json({ error: 'Event not found' }, { status: 404 });
  if (!ev[0].is_open) return NextResponse.json({ error: 'Voting is closed for this event' }, { status: 403 });

  const rows = await sql`SELECT user_email, wish FROM entries WHERE event_id = ${id}`;
  const exists = rows.some((r) => splitWishes(r.wish).some((l) => wishKey(l) === key));
  if (!exists) return NextResponse.json({ error: 'That wish is no longer on the list' }, { status: 404 });
  if (rows.some((r) => r.user_email === me.email && splitWishes(r.wish).some((l) => wishKey(l) === key))) {
    return NextResponse.json({ ok: true });
  }

  if (b.on) {
    await sql`INSERT INTO wish_votes (event_id, wish_key, user_email) VALUES (${id}, ${key}, ${me.email}) ON CONFLICT DO NOTHING`;
  } else {
    await sql`DELETE FROM wish_votes WHERE event_id = ${id} AND wish_key = ${key} AND user_email = ${me.email}`;
  }
  bust('votes:' + id);
  return NextResponse.json({ ok: true });
}
