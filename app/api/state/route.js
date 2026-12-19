import { NextResponse } from 'next/server';
import { sql, UUID } from '@/lib/db';
import { getUser } from '@/lib/session';
import { cached } from '@/lib/cache';
import { splitWishes, wishKey } from '@/lib/dish';

const TTL = 10000;

// One request returns the event list, the entries and the vote counts of the chosen event.
export async function GET(req) {
  const me = await getUser();
  if (!me) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  const url = new URL(req.url);
  const ttl = url.searchParams.get('fresh') === '1' ? 0 : TTL;

  const events = await cached('events', ttl, () => sql`
    SELECT e.id, e.title, e.event_date AS date, e.venue, e.is_open AS open
    FROM events e
    ORDER BY e.event_date DESC NULLS LAST, e.created_at DESC`);

  const asked = url.searchParams.get('event');
  let current = asked && UUID.test(asked) && events.some((e) => e.id === asked) ? asked : null;
  if (!current) current = (events.find((e) => e.open) || events[0] || {}).id || null;

  let entries = [];
  let wishes = [];
  if (current) {
    const [rows, votes] = await Promise.all([
      cached('entries:' + current, ttl, () => sql`
        SELECT id, name, item, wish, location, user_email
        FROM entries WHERE event_id = ${current} ORDER BY created_at`),
      cached('votes:' + current, ttl, () => sql`
        SELECT wish_key, user_email FROM wish_votes WHERE event_id = ${current}`),
    ]);
    entries = rows.map((r) => ({
      id: r.id, name: r.name, item: r.item, wish: r.wish, location: r.location,
      mine: r.user_email === me.email,
    }));

    // A wish counts each person once, whether they wrote it or voted for it.
    const map = new Map();
    const add = (key, label, email, own) => {
      let w = map.get(key);
      if (!w) { w = { key, label, emails: new Set(), own: false }; map.set(key, w); }
      w.emails.add(email);
      if (own) w.own = true;
    };
    for (const r of rows) {
      for (const label of splitWishes(r.wish)) add(wishKey(label), label, r.user_email, r.user_email === me.email);
    }
    for (const v of votes) {
      const w = map.get(v.wish_key);
      if (w) w.emails.add(v.user_email);
    }
    wishes = [...map.values()]
      .map((w) => ({ key: w.key, label: w.label, n: w.emails.size, mine: w.emails.has(me.email), own: w.own }))
      .sort((a, b) => b.n - a.n || a.label.localeCompare(b.label));
  }
  return NextResponse.json({ events, current, entries, wishes }, { headers: { 'Cache-Control': 'no-store' } });
}
