const admin = require("firebase-admin");

// The one person allowed into MMS and the newsletter admin.
// Also hard-coded in firestore.rules (isOwner). Change both together.
const OWNER_EMAIL = "jaftalks@gmail.com";

function isOwnerToken(decoded) {
  return Boolean(
    decoded &&
    typeof decoded.email === "string" &&
    decoded.email.toLowerCase() === OWNER_EMAIL &&
    decoded.email_verified === true
  );
}

function httpError(statusCode, message) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

/**
 * Verifies a Firebase ID token from "Authorization: Bearer <token>" (or a raw
 * token) and that it belongs to the owner. Throws an error with statusCode
 * 401 (no or bad token) or 403 (valid token, not the owner).
 */
async function verifyOwnerIdToken(idToken) {
  if (!idToken) throw httpError(401, "Missing token");
  let decoded;
  try {
    decoded = await admin.auth().verifyIdToken(idToken);
  } catch (err) {
    const e = httpError(401, "Invalid or expired token");
    e.cause = err;
    throw e;
  }
  if (!isOwnerToken(decoded)) throw httpError(403, "Not allowed");
  return decoded;
}

async function verifyOwner(req) {
  const authHeader = req.headers && req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    throw httpError(401, "Missing or malformed Authorization header");
  }
  return verifyOwnerIdToken(authHeader.split("Bearer ")[1]);
}

module.exports = { OWNER_EMAIL, isOwnerToken, verifyOwner, verifyOwnerIdToken, httpError };
