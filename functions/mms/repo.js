// Storage for MMS records. All MMS collections live under mms/data/{collection}.
// firestoreRepo is used in production; memoryRepo in tests.

const crypto = require("crypto");

const ROOT = ["mms", "data"];

function newId() {
  return crypto.randomBytes(10).toString("hex");
}

function nowIso() {
  return new Date().toISOString();
}

// top: true stores collections at the top level (used for mms_oauth_*, which the
// browser rules never open); otherwise under mms/data.
function firestoreRepo(db, { top = false } = {}) {
  const col = (name) => (top ? db.collection(name) : db.collection(ROOT[0]).doc(ROOT[1]).collection(name));
  return {
    async list(name) {
      const snap = await col(name).get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
    async get(name, id) {
      if (!id) return null;
      const d = await col(name).doc(String(id)).get();
      return d.exists ? { id: d.id, ...d.data() } : null;
    },
    async create(name, data) {
      const id = newId();
      await col(name).doc(id).set(data);
      return id;
    },
    async set(name, id, data) {
      await col(name).doc(String(id)).set(data);
    },
    async update(name, id, patch) {
      await col(name).doc(String(id)).set(patch, { merge: true });
    },
    async remove(name, id) {
      await col(name).doc(String(id)).delete();
    },
    async findBy(name, field, value) {
      const snap = await col(name).where(field, "==", value).limit(50).get();
      return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    },
  };
}

function memoryRepo(seed = {}) {
  const store = {};
  for (const [name, docs] of Object.entries(seed)) {
    store[name] = {};
    for (const d of docs) store[name][d.id] = JSON.parse(JSON.stringify(d));
  }
  const col = (name) => (store[name] = store[name] || {});
  const copy = (x) => JSON.parse(JSON.stringify(x));
  return {
    store,
    async list(name) {
      return Object.entries(col(name)).map(([id, d]) => ({ ...copy(d), id }));
    },
    async get(name, id) {
      const d = col(name)[id];
      return d ? { ...copy(d), id } : null;
    },
    async create(name, data) {
      const id = newId();
      col(name)[id] = copy(data);
      return id;
    },
    async set(name, id, data) {
      col(name)[id] = copy(data);
    },
    async update(name, id, patch) {
      col(name)[id] = { ...(col(name)[id] || {}), ...copy(patch) };
    },
    async remove(name, id) {
      delete col(name)[id];
    },
    async findBy(name, field, value) {
      return Object.entries(col(name)).filter(([, d]) => d[field] === value).map(([id, d]) => ({ ...copy(d), id }));
    },
  };
}

module.exports = { firestoreRepo, memoryRepo, newId, nowIso, ROOT };
