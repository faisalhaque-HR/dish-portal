import { NextResponse } from 'next/server';
import { sql } from '@/lib/db';
import { getUser } from '@/lib/session';
import { bust } from '@/lib/cache';

export async function POST(req) {
  const me = await getUser();
  if (!me) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  if (!me.isAdmin) return NextResponse.json({ error: 'Admins only' }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const title = String(b.title || '').trim().slice(0, 100);
  if (!title) return NextResponse.json({ error: 'Event name is required' }, { status: 400 });
  const date = /^\d{4}-\d{2}-\d{2}$/.test(b.date || '') ? b.date : null;
  const venue = String(b.venue || '').trim().slice(0, 100) || null;
  const rows = await sql`
    INSERT INTO events (title, event_date, venue, created_by)
    VALUES (${title}, ${date}, ${venue}, ${me.email})
    RETURNING id`;
  bust('events');
  return NextResponse.json({ id: rows[0].id });
}
