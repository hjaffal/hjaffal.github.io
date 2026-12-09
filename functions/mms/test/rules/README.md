# Firestore rules check for MMS

Runs the rules in `firestore.rules` on the local Firestore emulator (needs Java).
Not part of `npm test`, because it needs the emulator.

```bash
cd functions/mms/test/rules
npm init -y >/dev/null && npm i firebase-tools@14 @firebase/rules-unit-testing@4 firebase@11
echo '{"firestore":{"rules":"../../../../firestore.rules"},"emulators":{"firestore":{"port":8085}}}' > firebase.json
npx firebase emulators:exec --only firestore --project demo-mms "node rules.test.mjs"
```

Last run: 9 Dec 2026, 17 of 17 checks passed.
