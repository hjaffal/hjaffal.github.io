# MMS: deploy and connect

MMS is the private dashboard at https://hasanjaffal.com/MMS/. The page is static (GitHub Pages).
Data lives in Firestore under `mms/data/{collection}`. Claude and agents reach it through the `mms` Cloud Function.

Nothing below runs on its own: the site goes live with a push to master, but the functions and rules need one deploy from your laptop.

## 1. Before the first deploy (Firebase console, project `hasanjaffal`)

1. Firestore → check the database location. The functions run in `europe-west1`. If Firestore is in the multi-region `eur3`, the trigger `mmsAudit` still works (Firestore triggers may sit in a different region), but if the deploy refuses it, change `region` for `mmsAudit` in `functions/mms/index.js` to the one the error names.
2. Authentication → Settings → Authorized domains: `hasanjaffal.com` and `www.hasanjaffal.com` must be listed (they already are if the newsletter admin works).
3. Blaze plan is on (it is: other functions already run).

## 2. Deploy functions and rules

```bash
cd ~/hasanjaffal.com/hjaffal.github.io
git pull
cd functions && npm ci && npm test   # 7 newsletter tests fail; they failed before MMS too
cd ..
firebase deploy --only functions:mms,functions:mmsAudit,functions:mmsBackup,functions:mmsExportProgress,firestore:rules
```

The deploy prints the URL of `mms`. `_data/firebase.yml` has `fn_mms: "https://mms-vgheoh5xza-ew.a.run.app"`, guessed from the other functions' URLs. If the printed URL differs, change that line and push.

Check it: `curl https://mms-vgheoh5xza-ew.a.run.app/.well-known/oauth-authorization-server` returns JSON.

Note: the newsletter, testimonials and lexicon admin endpoints now accept only jaftalks@gmail.com (before, any Google account with a Firebase sign-in passed). Redeploy those functions too, when convenient, to close that gap: `firebase deploy --only functions`.

## 3. Weekly backup (every Monday 03:00 Luxembourg time)

```bash
gsutil mb -l europe-west1 gs://hasanjaffal-mms-backups
gsutil lifecycle set <(echo '{"rule":[{"action":{"type":"Delete"},"condition":{"age":56}}]}') gs://hasanjaffal-mms-backups
PROJECT_NUMBER=$(gcloud projects describe hasanjaffal --format='value(projectNumber)')
SA="${PROJECT_NUMBER}-compute@developer.gserviceaccount.com"
gcloud projects add-iam-policy-binding hasanjaffal --member="serviceAccount:$SA" --role=roles/datastore.importExportAdmin
gsutil iam ch serviceAccount:$SA:objectAdmin gs://hasanjaffal-mms-backups
```

Another bucket name: set the parameter `MMS_BACKUP_BUCKET` when the deploy asks for it.
Restore: `gcloud firestore import gs://hasanjaffal-mms-backups/<folder> --collection-ids=...`.

## 4. First use

1. Open https://hasanjaffal.com/MMS/ and sign in with Google (same account as the newsletter admin).
2. Settings → Import the 2027 plan: choose `personal-strategy/plan-2027.md` and `progress-2027.md` from hjaffal-notes, Preview, Import. Existing goals and milestones are skipped, so importing twice is safe.

## 5. Connect Claude

- claude.ai (and the mobile app): Settings → Connectors → Add custom connector → URL `https://mms-vgheoh5xza-ew.a.run.app/mcp`. Claude opens hasanjaffal.com/MMS/connect/, you sign in and press Allow.
- Claude Code: `claude mcp add --transport http mms https://mms-vgheoh5xza-ew.a.run.app/mcp`, then `/mcp` to sign in.
- Sign all Claude sessions out: MMS → Settings → Claude sessions.

Try it: "Add Alex Martin, +352 621 …, we met about advisory for their company. Next step: send the one-pager by Friday."

## 6. Weekly progress export (stage 4)

Off by default. When MMS is your source of truth, tick it in MMS → Settings. Every Sunday at 20:00 it rewrites `personal-strategy/progress-2027.md` in hjaffal-notes, using the existing secret `GITHUB_PAT`, which must be allowed to write to hjaffal-notes (fine-grained token: Contents read and write on that repository).

Before you turn it on, tell Claude chat that MMS is now the place to update milestones (see `email-and-health-agents.md`), or both will write to the same file.
