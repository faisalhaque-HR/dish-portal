import ExcelJS from 'exceljs';
import { NextResponse } from 'next/server';
import { sql, UUID } from '@/lib/db';
import { getUser } from '@/lib/session';
import { dishCat, splitWishes, wishKey, CATEGORIES } from '@/lib/dish';
import { LOCATIONS } from '@/lib/constants';

export const runtime = 'nodejs';

// Stop spreadsheet apps from running a cell as a formula.
function safe(v) {
  const s = v == null ? '' : String(v);
  return /^[=+\-@\t\r]/.test(s) ? "'" + s : s;
}

export async function GET(_req, { params }) {
  const { id } = await params;
  const me = await getUser();
  if (!me) return NextResponse.json({ error: 'Sign in required' }, { status: 401 });
  if (!me.isAdmin) return NextResponse.json({ error: 'Admins only' }, { status: 403 });
  if (!UUID.test(id)) return NextResponse.json({ error: 'Bad event id' }, { status: 400 });
  const ev = await sql`SELECT title FROM events WHERE id = ${id}`;
  if (!ev.length) return NextResponse.json({ error: 'Event not found' }, { status: 404 });
  const rows = await sql`
    SELECT name, user_email, location, item, wish, updated_at
    FROM entries WHERE event_id = ${id} ORDER BY created_at`;

  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Dishes');
  ws.columns = [
    { header: 'Name', key: 'name', width: 26 },
    { header: 'Email', key: 'email', width: 32 },
    { header: 'Office location', key: 'location', width: 22 },
    { header: 'Item I will bring', key: 'item', width: 34 },
    { header: 'Wish list', key: 'wish', width: 34 },
    { header: 'Submitted', key: 'at', width: 18 },
  ];
  ws.getRow(1).font = { bold: true };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  for (const r of rows) {
    ws.addRow({
      name: safe(r.name),
      email: safe(r.user_email),
      location: safe(r.location),
      item: safe(r.item),
      wish: safe(r.wish),
      at: new Date(r.updated_at).toISOString().slice(0, 16).replace('T', ' '),
    });
  }

  const sum = wb.addWorksheet('Summary');
  sum.columns = [{ width: 30 }, { width: 14 }];
  const head = (t) => { const r = sum.addRow([t]); r.font = { bold: true }; };
  head(safe(ev[0].title));
  sum.addRow(['Dishes', rows.length]);
  sum.addRow([]);
  head('By office');
  for (const l of LOCATIONS) sum.addRow([l, rows.filter((r) => r.location === l).length]);
  sum.addRow([]);
  head('By dish type');
  for (const c of CATEGORIES) sum.addRow([c.label, rows.filter((r) => dishCat(r.item).id === c.id).length]);
  sum.addRow([]);
  head('Wishes (people who wrote it)');
  const wc = new Map();
  for (const r of rows) for (const w of splitWishes(r.wish)) { const k = wishKey(w); const o = wc.get(k) || { label: w, n: 0 }; o.n++; wc.set(k, o); }
  for (const w of [...wc.values()].sort((a, b) => b.n - a.n)) sum.addRow([safe(w.label), w.n]);
  const buf = await wb.xlsx.writeBuffer();
  const base = (ev[0].title || 'event').replace(/[^A-Za-z0-9 _-]/g, '').trim().replace(/\s+/g, '-') || 'event';
  return new NextResponse(buf, {
    headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${base}-dishes.xlsx"`,
      'Cache-Control': 'no-store',
    },
  });
}
