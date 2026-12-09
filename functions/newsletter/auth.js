const { verifyOwner } = require("../mms/owner");

/**
 * Verifies that the request carries a valid Firebase ID token that belongs to
 * the site owner (verified email). Any other signed-in Google account is
 * refused with 403. Shared with MMS: see functions/mms/owner.js.
 *
 * @param {object} req - The HTTP request object
 * @returns {Promise<object>} The decoded Firebase ID token
 * @throws {Error} statusCode 401 (missing/invalid token) or 403 (not the owner)
 */
async function verifyAdminToken(req) {
  return verifyOwner(req);
}

module.exports = { verifyAdminToken };
