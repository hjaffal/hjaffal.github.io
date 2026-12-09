// MMS connect page: the last step of Claude's OAuth sign-in to the MMS MCP server.
// The owner signs in with Google here; the page sends the Firebase ID token to the
// configured MMS server only (the server named in the URL is ignored), which then
// redirects back to Claude with an authorization code.

import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js';

const CFG = window.MMS_CONFIG || {};
const OWNER = 'jaftalks@gmail.com';
const params = new URLSearchParams(location.search);
const reqId = params.get('req') || '';
const client = (params.get('client') || 'Claude').slice(0, 80);
const server = (CFG.fnMms || '').replace(/\/$/, '');

const $ = (id) => document.getElementById(id);
const text = (id, v) => { $(id).textContent = v; };
function buttons(list) {
  const box = $('c-actions');
  box.replaceChildren(...list.map(([label, primary, fn]) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'mms-btn' + (primary ? ' mms-btn-primary' : '');
    b.textContent = label;
    b.onclick = fn;
    return b;
  }));
}

const app = initializeApp({ apiKey: CFG.apiKey, authDomain: CFG.authDomain, projectId: CFG.projectId });
const auth = getAuth(app);

async function finish(approve) {
  text('c-err', '');
  buttons([]);
  text('c-text', approve ? 'Connecting…' : 'Cancelling…');
  try {
    const idToken = await auth.currentUser.getIdToken(true);
    const res = await fetch(server + '/authorize/complete', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ req: reqId, idToken, approve }) });
    const json = await res.json().catch(() => ({}));
    if (!res.ok || !json.redirect) throw new Error(json.error || 'The MMS server refused the request (' + res.status + ').');
    const to = new URL(json.redirect);
    if (!['https:', 'http:'].includes(to.protocol)) throw new Error('Unexpected redirect.');
    text('c-text', approve ? 'Connected. Returning to Claude…' : 'Cancelled. Returning to Claude…');
    location.assign(to.toString());
  } catch (e) {
    text('c-text', 'The connection did not complete.');
    text('c-err', e.message + ' Start the connection again from Claude.');
  }
}

function show(user) {
  if (!reqId || !server) {
    text('c-title', 'Nothing to connect');
    text('c-text', server ? 'Open this page from Claude when you add the MMS connector.' : 'The MMS server URL is not configured on this site.');
    return buttons([]);
  }
  if (!user) {
    text('c-title', 'Connect ' + client + ' to MMS');
    text('c-text', 'Sign in with your Google account to continue.');
    return buttons([['Sign in with Google', true, () => signInWithPopup(auth, new GoogleAuthProvider()).catch((e) => text('c-err', e.message))]]);
  }
  if ((user.email || '').toLowerCase() !== OWNER || !user.emailVerified) {
    text('c-title', 'Not this account');
    text('c-text', (user.email || 'This account') + ' cannot connect to MMS.');
    return buttons([['Sign out', false, () => signOut(auth)]]);
  }
  text('c-title', 'Allow ' + client + ' to use MMS?');
  text('c-text', client + ' will be able to read and change your goals, milestones, contacts, leads and conversations in MMS, as ' + user.email + '. You can sign it out any time in MMS Settings.');
  return buttons([['Allow', true, () => finish(true)], ['Cancel', false, () => finish(false)]]);
}

onAuthStateChanged(auth, show);
