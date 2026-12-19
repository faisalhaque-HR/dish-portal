'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { signOutAction } from './login/actions';
import { LOCATIONS } from '@/lib/constants';
import { dishCat, CATEGORIES } from '@/lib/dish';

const POLL_MS = 20000;

function fmtDate(s) {
  if (!s) return '';
  const d = new Date(String(s).slice(0, 10) + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

// Whole days from today (Dhaka time) to the event date. Negative means past.
function daysTo(s) {
  if (!s) return null;
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' });
  const a = Date.parse(today + 'T00:00:00Z');
  const b = Date.parse(String(s).slice(0, 10) + 'T00:00:00Z');
  return Math.round((b - a) / 86400000);
}

async function api(url, opts) {
  const res = await fetch(url, opts);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(body.error || 'Something went wrong');
  return body;
}

export default function Portal({ me }) {
  const [events, setEvents] = useState(null);
  const [cur, setCur] = useState(null);
  const [entries, setEntries] = useState([]);
  const [wishes, setWishes] = useState([]);
  const [notice, setNotice] = useState('');
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [office, setOffice] = useState('all');
  const [confirmDel, setConfirmDel] = useState(false);
  const [form, setForm] = useState({ name: me.name || '', location: '', item: '', wish: '' });
  const [ev, setEv] = useState({ title: '', date: '', venue: '' });
  const dlg = useRef(null);
  const curRef = useRef(null);
  curRef.current = cur;

  // One request gets events, entries and wishes. `fresh` skips the server cache after our own writes.
  const load = useCallback(async (fresh) => {
    try {
      const q = new URLSearchParams();
      if (curRef.current) q.set('event', curRef.current);
      if (fresh) q.set('fresh', '1');
      const data = await api('/api/state?' + q.toString());
      setEvents(data.events);
      setEntries(data.entries);
      setWishes(data.wishes || []);
      setCur((c) => (c && data.events.some((e) => e.id === c) ? c : data.current));
      setNotice('');
    } catch (e) {
      setNotice(e.message);
    }
  }, []);

  // Poll only while the tab is visible, and refresh when the person comes back to it.
  useEffect(() => {
    load(false);
    const tick = () => { if (document.visibilityState === 'visible') load(false); };
    const t = setInterval(tick, POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', tick); };
  }, [load]);

  const first = useRef(true);
  useEffect(() => {
    setEditing(false);
    setConfirmDel(false);
    if (first.current) { first.current = false; return; }
    load(true);
  }, [cur, load]);

  const event = (events || []).find((e) => e.id === cur) || null;
  const mine = entries.find((e) => e.mine) || null;
  const items = entries.map((e) => e.item.toLowerCase());
  const covered = (w) => items.some((i) => i.includes(w.key));
  const days = event ? daysTo(event.date) : null;

  const typeCounts = CATEGORIES.map((c) => ({ ...c, n: entries.filter((e) => dishCat(e.item).id === c.id).length }));
  const officeCounts = LOCATIONS.map((l) => ({ l, n: entries.filter((e) => e.location === l).length }));
  const maxOffice = Math.max(1, ...officeCounts.map((o) => o.n));
  const gaps = typeCounts.filter((t) => t.id !== 'other' && t.n === 0).map((t) => t.label.toLowerCase());
  const thin = entries.length >= 6 ? typeCounts.filter((t) => t.id !== 'other' && t.n > 0 && t.n / entries.length < 0.08).map((t) => t.label.toLowerCase()) : [];
  const need = entries.length >= 3 ? [...gaps, ...thin] : [];
  const uncovered = wishes.filter((w) => !covered(w));
  const shown = office === 'all' ? entries : entries.filter((e) => e.location === office);

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await api(`/api/events/${cur}/entries`, { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
      setEditing(false);
      setForm((f) => ({ ...f, item: '', wish: '' }));
      await load(true);
    } catch (err) {
      setNotice(err.message);
    }
    setBusy(false);
  }

  async function removeMine() {
    setBusy(true);
    try {
      await api(`/api/events/${cur}/entries`, { method: 'DELETE' });
      await load(true);
    } catch (err) {
      setNotice(err.message);
    }
    setBusy(false);
  }

  async function removeEntry(id) {
    try {
      await api(`/api/events/${cur}/entries?entryId=${id}`, { method: 'DELETE' });
      await load(true);
    } catch (err) {
      setNotice(err.message);
    }
  }

  async function toggleOpen() {
    try {
      await api(`/api/events/${cur}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ open: !event.open }) });
      await load(true);
    } catch (err) {
      setNotice(err.message);
    }
  }

  async function deleteEvent() {
    if (!confirmDel) return setConfirmDel(true);
    try {
      await api(`/api/events/${cur}`, { method: 'DELETE' });
      setConfirmDel(false);
      curRef.current = null;
      setCur(null);
      await load(true);
    } catch (err) {
      setNotice(err.message);
    }
  }

  async function createEvent(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const { id } = await api('/api/events', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(ev) });
      dlg.current.close();
      setEv({ title: '', date: '', venue: '' });
      curRef.current = id;
      setCur(id);
    } catch (err) {
      setNotice(err.message);
    }
    setBusy(false);
  }

  async function vote(w) {
    const on = !w.mine;
    setWishes((list) => list.map((x) => (x.key === w.key ? { ...x, mine: on, n: x.n + (on ? 1 : -1) } : x)));
    try {
      await api(`/api/events/${cur}/votes`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ key: w.key, on }) });
      await load(true);
    } catch (err) {
      setNotice(err.message);
      await load(true);
    }
  }

  function pickOffice(l) {
    setOffice(l);
    setTimeout(() => { const el = document.getElementById('listSec'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
  }

  function jumpToForm() {
    setTimeout(() => { const el = document.getElementById('formCard'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 50);
  }

  function startEdit() {
    setForm({ name: mine.name, location: mine.location || '', item: mine.item, wish: mine.wish || '' });
    setEditing(true);
  }

  function bring(w) {
    if (mine) {
      setForm({ name: mine.name, location: mine.location || '', item: mine.item + ', ' + w.label, wish: mine.wish || '' });
      setEditing(true);
    } else {
      setForm((f) => ({ ...f, item: w.label }));
    }
    jumpToForm();
  }

  function summaryText() {
    const lines = [];
    lines.push(`${event.title}${event.date ? ' (' + fmtDate(event.date) + ')' : ''}`);
    lines.push(`Dishes: ${entries.length}`);
    lines.push('By office: ' + officeCounts.map((o) => `${o.l} ${o.n}`).join(', '));
    lines.push('By type: ' + typeCounts.filter((t) => t.n).map((t) => `${t.label} ${t.n}`).join(', '));
    if (wishes.length) lines.push('Top wishes: ' + wishes.slice(0, 5).map((w) => `${w.label} (${w.n})`).join(', '));
    if (uncovered.length) lines.push('Nobody is bringing yet: ' + uncovered.slice(0, 8).map((w) => w.label).join(', '));
    if (need.length) lines.push('Need more: ' + need.join(', '));
    return lines.join('\n');
  }

  async function copySummary() {
    try {
      await navigator.clipboard.writeText(summaryText());
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setNotice('Could not copy. Select the text and copy it by hand.');
    }
  }

  const showForm = event && ((!mine && event.open) || editing);

  return (
    <div className="wrap">
      <header className="top">
        <div className="brand"><span className="dot" aria-hidden="true" />One Dish Party</div>
        <div className="picker">
          <label className="muted" htmlFor="eventSel">Event</label>
          <select id="eventSel" value={cur || ''} onChange={(e) => setCur(e.target.value)} disabled={!events || !events.length}>
            {(events || []).map((x) => (
              <option key={x.id} value={x.id}>{x.title}{x.date ? ' · ' + String(x.date).slice(0, 10) : ''}</option>
            ))}
          </select>
          {me.isAdmin && <button className="btn primary" onClick={() => dlg.current.showModal()}>New event</button>}
          <form action={signOutAction}><button className="btn small" title={me.email}>Sign out</button></form>
        </div>
      </header>

      {notice && <div className="notice" role="status">{notice}</div>}
      {events === null && <p className="loading">Loading…</p>}

      {events && !events.length && (
        <section className="card empty">
          {me.isAdmin ? 'No event yet. Create one with New event to start collecting dishes.' : 'No event is open yet. Check back soon.'}
        </section>
      )}

      {event && (
        <section className="card hero">
          {days !== null && (
            <div className="count" aria-label={days > 0 ? `${days} days to go` : days === 0 ? 'Today' : 'Event is over'}>
              {days > 0 && <><b>{days}</b><span>{days === 1 ? 'day to go' : 'days to go'}</span></>}
              {days === 0 && <><b>🎉</b><span>Today!</span></>}
              {days < 0 && <><b>✓</b><span>Done</span></>}
            </div>
          )}
          <div className="info">
            <h1>{event.title}</h1>
            <div className="sub">
              {event.date && <span>📅 {fmtDate(event.date)}</span>}
              {event.venue && <span>📍 {event.venue}</span>}
              <span className={'pill' + (event.open ? '' : ' closed')}>{event.open ? 'Sign-ups open' : 'Sign-ups closed'}</span>
            </div>
          </div>
          {event.open && !mine && !editing && (
            <button className="btn light" onClick={jumpToForm}>➕ Add your dish</button>
          )}
          {me.isAdmin && (
            <div className="admin-row">
              <button className="btn small" onClick={toggleOpen}>{event.open ? 'Close sign-ups' : 'Reopen sign-ups'}</button>
              <a className="btn small" href={`/api/events/${cur}/export`}>⬇️ Export XLSX</a>
              <button className="btn small" onClick={deleteEvent}>{confirmDel ? 'Click again to delete event and all entries' : 'Delete event'}</button>
            </div>
          )}
        </section>
      )}

      {event && (
        <div className="stats">
          <div className="stat"><small>🍽️ Dishes</small><b>{entries.length}</b></div>
          <div className="stat"><small>⭐ Wishes</small><b>{wishes.length}</b></div>
          <div className="stat"><small>🏆 Top wish</small><b className="sm">{wishes[0] ? wishes[0].label : '–'}</b></div>
        </div>
      )}

      {event && (
        <section className="card" id="formCard">
          <h2 style={{ fontSize: 20, marginBottom: 10 }}>{mine ? 'Your dish' : event.open ? 'Add your dish' : 'Sign-ups are closed'}</h2>
          {mine && !editing && (
            <div className="mine">
              <div>
                <div className="dish">{dishCat(mine.item).emoji} {mine.item}</div>
                <div className="muted">📍 {mine.location}{mine.wish ? ' · ⭐ ' + mine.wish : ''}</div>
              </div>
              <div className="actions">
                {event.open && <button className="btn small" onClick={startEdit}>Edit</button>}
                {event.open && <button className="btn small danger" onClick={removeMine} disabled={busy}>Remove</button>}
              </div>
            </div>
          )}
          {showForm && (
            <form className="stack" onSubmit={save}>
              <div className="row2">
                <div className="field">
                  <label htmlFor="fName">Your name (আপনার নাম)</label>
                  <input id="fName" required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                </div>
                <div className="field">
                  <label htmlFor="fLoc">Office location (অফিস)</label>
                  <select id="fLoc" required value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })}>
                    <option value="" disabled>Select your office</option>
                    {LOCATIONS.map((l) => <option key={l} value={l}>{l}</option>)}
                  </select>
                </div>
              </div>
              <div className="field">
                <label htmlFor="fItem">🍽️ Item I will bring (আমি কী আনব)</label>
                <input id="fItem" required maxLength={100} placeholder="e.g. Mangsho bhuna" value={form.item} onChange={(e) => setForm({ ...form, item: e.target.value })} />
              </div>
              <div className="field">
                <label htmlFor="fWish">⭐ Wish list: what I want to eat (আমি কী খেতে চাই)</label>
                <input id="fWish" maxLength={140} placeholder="e.g. Payesh, kebab" value={form.wish} onChange={(e) => setForm({ ...form, wish: e.target.value })} />
                <small>Separate more than one wish with a comma.</small>
              </div>
              <div className="actions">
                <button className="btn primary" disabled={busy}>{busy ? 'Saving…' : 'Submit'}</button>
                {mine && <button type="button" className="btn" onClick={() => setEditing(false)}>Cancel</button>}
              </div>
            </form>
          )}
        </section>
      )}

      {event && (
        <section className="card">
          <div className="sectionhead"><h2>🏢 Office by office</h2></div>
          <div className="bars">
            {officeCounts.map((o) => (
              <div key={o.l} style={{ display: 'contents' }}>
                <button type="button" className="linkbtn" onClick={() => pickOffice(o.l)} title={`Show ${o.l} dishes`}>{o.l}</button>
                <div className="bar"><i style={{ width: (o.n / maxOffice) * 100 + '%' }} /></div>
                <span className="n">{o.n}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      {event && (
        <section className="card">
          <div className="sectionhead"><h2>🍴 What is coming</h2></div>
          <div className="types">
            {typeCounts.filter((t) => t.id !== 'other' || t.n > 0).map((t) => (
              <span key={t.id} className={'type' + (t.n === 0 ? ' zero' : '')}>{t.emoji} {t.label} {t.n}</span>
            ))}
          </div>
          {!!need.length && <div className="nudge">💡 Need more: {need.join(', ')}</div>}
        </section>
      )}

      {event && (
        <section id="listSec">
          <div className="sectionhead"><h2>Who is bringing what</h2></div>
          <div className="filters" role="group" aria-label="Filter by office">
            <button type="button" className={'fchip' + (office === 'all' ? ' on' : '')} aria-pressed={office === 'all'} onClick={() => setOffice('all')}>All offices <b>{entries.length}</b></button>
            {officeCounts.map((o) => (
              <button type="button" key={o.l} className={'fchip' + (office === o.l ? ' on' : '')} aria-pressed={office === o.l} onClick={() => setOffice(o.l)}>{o.l} <b>{o.n}</b></button>
            ))}
          </div>
          {!shown.length && <div className="card empty">{entries.length ? `Nobody from ${office} has added a dish yet.` : 'No dishes yet. Be the first to add one.'}</div>}
          <div className="grid">
            {shown.map((e) => (
              <div key={e.id} className={'dishcard' + (e.mine ? ' me' : '')}>
                <div className="emo" aria-hidden="true">{dishCat(e.item).emoji}</div>
                <div style={{ minWidth: 0 }}>
                  <div className="what">{e.item}</div>
                  <div className="who">{e.name}{e.location ? ' · ' + e.location : ''}</div>
                  {e.mine && <span className="tag">you</span>}
                </div>
                {me.isAdmin && !e.mine && <button className="btn small danger rm" onClick={() => removeEntry(e.id)} title="Remove entry">✕</button>}
              </div>
            ))}
          </div>
        </section>
      )}

      {event && (
        <section className="card">
          <div className="sectionhead"><h2>⭐ Wish list</h2></div>
          <p className="muted" style={{ margin: '0 0 8px' }}>Tap 👍 for what you want to eat. Can you bring one? Tap “I’ll bring it”.</p>
          {!wishes.length && <div className="empty">No wishes yet.</div>}
          {wishes.map((w) => (
            <div className="wish" key={w.key}>
              <div>
                <div className="what">{w.label}</div>
                {covered(w) ? <span className="tag ok">✅ someone is bringing it</span> : <span className="tag">🙋 nobody yet</span>}
              </div>
              <div className="votes">
                {event.open && !covered(w) && <button className="btn small" onClick={() => bring(w)}>I’ll bring it</button>}
                <button className={'vote' + (w.mine ? ' on' : '')} onClick={() => vote(w)} disabled={!event.open || w.own} aria-pressed={w.mine} title={w.own ? 'This is your wish' : ''}>
                  👍 {w.n}
                </button>
              </div>
            </div>
          ))}
        </section>
      )}

      {event && me.isAdmin && (
        <section className="card summary">
          <div className="sectionhead">
            <h2>📊 Admin summary</h2>
            <button className="btn small" onClick={copySummary}>{copied ? 'Copied ✓' : '📋 Copy summary'}</button>
          </div>
          <div className="cols">
            <div>
              <h3>Totals</h3>
              <ul><li>{entries.length} dishes</li><li>{wishes.length} different wishes</li><li>{entries.filter((e) => e.wish).length} people made a wish</li></ul>
            </div>
            <div>
              <h3>By office</h3>
              <ul>{officeCounts.map((o) => <li key={o.l}>{o.l}: {o.n}</li>)}</ul>
            </div>
            <div>
              <h3>By type</h3>
              <ul>{typeCounts.filter((t) => t.n).map((t) => <li key={t.id}>{t.emoji} {t.label}: {t.n}</li>)}</ul>
            </div>
            <div>
              <h3>Top wishes</h3>
              <ul>{wishes.slice(0, 5).map((w) => <li key={w.key}>{w.label} ({w.n})</li>)}</ul>
            </div>
            <div>
              <h3>Nobody is bringing yet</h3>
              <ul>{uncovered.length ? uncovered.slice(0, 8).map((w) => <li key={w.key}>{w.label}</li>) : <li>All wishes covered</li>}</ul>
            </div>
            <div>
              <h3>Need more</h3>
              <ul>{need.length ? need.map((n) => <li key={n}>{n}</li>) : <li>Mix looks good</li>}</ul>
            </div>
          </div>
        </section>
      )}

      <dialog ref={dlg} aria-labelledby="evDlgTitle">
        <form className="stack" onSubmit={createEvent}>
          <h2 id="evDlgTitle" style={{ fontSize: 20 }}>New event</h2>
          <div className="field"><label htmlFor="eTitle">Event name</label><input id="eTitle" required maxLength={100} placeholder="e.g. Team Lunch - One Dish Party" value={ev.title} onChange={(e) => setEv({ ...ev, title: e.target.value })} /></div>
          <div className="row2">
            <div className="field"><label htmlFor="eDate">Date</label><input id="eDate" type="date" value={ev.date} onChange={(e) => setEv({ ...ev, date: e.target.value })} /></div>
            <div className="field"><label htmlFor="eVenue">Venue (optional)</label><input id="eVenue" maxLength={100} value={ev.venue} onChange={(e) => setEv({ ...ev, venue: e.target.value })} /></div>
          </div>
          <div className="actions">
            <button className="btn primary" disabled={busy}>Create event</button>
            <button type="button" className="btn" onClick={() => dlg.current.close()}>Cancel</button>
          </div>
        </form>
      </dialog>
    </div>
  );
}
