// MMS data store: live copies of the mms/data collections (Firestore onSnapshot),
// and the UI's writes. Every UI write carries _source 'ui' so the audit log and
// the undo list can tell UI, Claude and agent changes apart.

import { getFirestore, collection, doc, onSnapshot, setDoc, updateDoc, query, orderBy, limit } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

export const COLLECTIONS = ['goals', 'milestones', 'status_updates', 'orgs', 'contacts', 'leads', 'conversations', 'next_steps', 'links', 'metrics', 'activity', 'agents', 'settings', 'health_daily'];
const ACTIVITY_LIMIT = 400;

export function nowIso() { return new Date().toISOString(); }
export function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function createStore(app, onChange, onError) {
  const db = getFirestore(app);
  const data = Object.fromEntries(COLLECTIONS.map((c) => [c, []]));
  const loaded = new Set();
  const stops = [];
  const col = (c) => collection(db, 'mms', 'data', c);

  let timer = null;
  const changed = () => { clearTimeout(timer); timer = setTimeout(onChange, 30); };

  for (const c of COLLECTIONS) {
    const q = c === 'activity' ? query(col(c), orderBy('time', 'desc'), limit(ACTIVITY_LIMIT)) : col(c);
    stops.push(onSnapshot(q, (snap) => {
      data[c] = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      loaded.add(c);
      changed();
    }, (err) => { loaded.add(c); changed(); if (onError) onError(c, err); }));
  }

  function stampNew(d) { const t = nowIso(); return { archived: false, ...d, createdAt: t, updatedAt: t, _source: 'ui' }; }
  function stampEdit(d) { return { ...d, updatedAt: nowIso(), _source: 'ui' }; }

  return {
    data,
    ready: () => loaded.size === COLLECTIONS.length,
    get: (c, id) => data[c].find((r) => r.id === id) || null,
    live: (c) => data[c].filter((r) => !r.archived),
    newId: (c) => doc(col(c)).id,
    async create(c, d, id) {
      const ref = id ? doc(col(c), id) : doc(col(c));
      await setDoc(ref, stampNew(d));
      return ref.id;
    },
    async update(c, id, patch, source = 'ui') { await updateDoc(doc(col(c), id), { ...stampEdit(patch), _source: source }); },
    async set(c, id, d, source = 'ui') { await setDoc(doc(col(c), id), { ...d, updatedAt: nowIso(), _source: source }); },
    async setRaw(c, id, d) { await setDoc(doc(col(c), id), d); },
    stop() { stops.forEach((s) => s()); },
  };
}
