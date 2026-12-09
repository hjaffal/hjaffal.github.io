// MMS Cloud Functions. See docs/mms/DEPLOY.md.
const admin = require("firebase-admin");
const { onRequest } = require("firebase-functions/v2/https");
const { onDocumentWritten } = require("firebase-functions/v2/firestore");
const { onSchedule } = require("firebase-functions/v2/scheduler");
const { defineSecret, defineString } = require("firebase-functions/params");
const { firestoreRepo } = require("./repo");
const { createHandler } = require("./http");
const { auditWrites, applyWrites } = require("./audit");
const { verifyOwnerIdToken } = require("./owner");
const { renderProgress, publishToGithub } = require("./progressExport");

const REGION = "europe-west1";
const GITHUB_PAT = defineSecret("GITHUB_PAT");
const BACKUP_BUCKET = defineString("MMS_BACKUP_BUCKET", { default: "hasanjaffal-mms-backups" });
const BACKUP_COLLECTIONS = ["goals", "milestones", "status_updates", "orgs", "contacts", "leads", "conversations", "next_steps", "links", "metrics", "activity", "agents", "settings"];

let handler;
function getHandler() {
  if (!handler) {
    const db = admin.firestore();
    handler = createHandler({ repo: firestoreRepo(db), top: firestoreRepo(db, { top: true }), verifyOwnerIdToken });
  }
  return handler;
}

// MCP server, OAuth for claude.ai, and owner-only admin endpoints.
exports.mms = onRequest({ region: REGION, cors: false, memory: "256MiB", timeoutSeconds: 60 }, (req, res) => getHandler()(req, res));

// Logs every MMS write and keeps derived data (history, counters, last contact) in step.
exports.mmsAudit = onDocumentWritten({ document: "mms/data/{coll}/{docId}", region: REGION }, async (event) => {
  const { coll, docId } = event.params;
  const before = event.data && event.data.before && event.data.before.exists ? event.data.before.data() : null;
  const after = event.data && event.data.after && event.data.after.exists ? event.data.after.data() : null;
  const writes = auditWrites(coll, docId, before, after);
  if (writes.length) await applyWrites(firestoreRepo(admin.firestore()), writes);
});

// Weekly Firestore export of all MMS collections; keeps 8 weeks.
exports.mmsBackup = onSchedule({ schedule: "every monday 03:00", timeZone: "Europe/Luxembourg", region: REGION }, async () => {
  const projectId = process.env.GCLOUD_PROJECT || JSON.parse(process.env.FIREBASE_CONFIG || "{}").projectId;
  const bucket = BACKUP_BUCKET.value();
  const stamp = new Date().toISOString().slice(0, 10);
  const client = new admin.firestore.v1.FirestoreAdminClient();
  await client.exportDocuments({ name: client.databasePath(projectId, "(default)"), outputUriPrefix: `gs://${bucket}/mms/${stamp}`, collectionIds: BACKUP_COLLECTIONS });
  const cutoff = new Date(Date.now() - 8 * 7 * 864e5).toISOString().slice(0, 10);
  const [files] = await admin.storage().bucket(bucket).getFiles({ prefix: "mms/" });
  const old = files.filter((f) => f.name.slice(4, 14) < cutoff);
  await Promise.all(old.map((f) => f.delete().catch(() => {})));
  console.log(`MMS backup to gs://${bucket}/mms/${stamp}; removed ${old.length} old files`);
});

// Weekly export of progress-2027.md to the notes repo, once turned on in MMS settings.
exports.mmsExportProgress = onSchedule({ schedule: "every sunday 20:00", timeZone: "Europe/Luxembourg", region: REGION, secrets: [GITHUB_PAT] }, async () => {
  const repo = firestoreRepo(admin.firestore());
  const settings = (await repo.get("settings", "main")) || {};
  if (!settings.exportEnabled) {
    console.log("MMS progress export is off (settings.main.exportEnabled)");
    return;
  }
  const md = renderProgress(await repo.list("goals"), await repo.list("milestones"), await repo.list("status_updates"));
  const out = await publishToGithub(GITHUB_PAT.value(), md);
  await repo.update("settings", "main", { lastExportAt: new Date().toISOString(), lastExportChanged: out.changed });
});
