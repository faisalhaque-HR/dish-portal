// Tiny per-instance cache so many open tabs cost the database only a few reads.
const store = new Map();

export function cached(key, ttlMs, fn) {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.exp > now) return hit.p;
  const p = Promise.resolve().then(fn);
  store.set(key, { p, exp: now + ttlMs });
  p.catch(() => store.delete(key));
  return p;
}

export function bust(prefix) {
  for (const k of [...store.keys()]) if (k.startsWith(prefix)) store.delete(k);
}
