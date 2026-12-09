const { verifyAdminToken } = require("./auth");

// Mock firebase-admin
jest.mock("firebase-admin", () => ({
  auth: jest.fn(() => ({
    verifyIdToken: jest.fn()
  }))
}));

const admin = require("firebase-admin");

describe("verifyAdminToken", () => {
  let mockVerifyIdToken;

  beforeEach(() => {
    mockVerifyIdToken = jest.fn();
    admin.auth.mockReturnValue({ verifyIdToken: mockVerifyIdToken });
  });

  it("returns decoded token for valid Bearer token", async () => {
    const decodedToken = { uid: "user123", email: "jaftalks@gmail.com", email_verified: true };
    mockVerifyIdToken.mockResolvedValue(decodedToken);

    const req = { headers: { authorization: "Bearer valid-token-123" } };
    const result = await verifyAdminToken(req);

    expect(result).toEqual(decodedToken);
    expect(mockVerifyIdToken).toHaveBeenCalledWith("valid-token-123");
  });

  it("throws 401 when Authorization header is missing", async () => {
    const req = { headers: {} };

    await expect(verifyAdminToken(req)).rejects.toMatchObject({
      message: "Missing or malformed Authorization header",
      statusCode: 401
    });
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  it("throws 401 when Authorization header has no Bearer prefix", async () => {
    const req = { headers: { authorization: "Basic some-token" } };

    await expect(verifyAdminToken(req)).rejects.toMatchObject({
      message: "Missing or malformed Authorization header",
      statusCode: 401
    });
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  it("throws 401 when headers object is undefined", async () => {
    const req = {};

    await expect(verifyAdminToken(req)).rejects.toMatchObject({
      message: "Missing or malformed Authorization header",
      statusCode: 401
    });
    expect(mockVerifyIdToken).not.toHaveBeenCalled();
  });

  it("throws 401 when token is invalid or expired", async () => {
    mockVerifyIdToken.mockRejectedValue(new Error("Firebase ID token has expired"));

    const req = { headers: { authorization: "Bearer expired-token" } };

    await expect(verifyAdminToken(req)).rejects.toMatchObject({
      message: "Invalid or expired token",
      statusCode: 401
    });
    expect(mockVerifyIdToken).toHaveBeenCalledWith("expired-token");
  });

  it("throws 401 when Bearer prefix is present but token is empty", async () => {
    const req = { headers: { authorization: "Bearer " } };

    await expect(verifyAdminToken(req)).rejects.toMatchObject({
      statusCode: 401
    });
  });

  it("throws 403 for a valid token that belongs to someone else", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "x", email: "someone@example.com", email_verified: true });
    const req = { headers: { authorization: "Bearer other-token" } };
    await expect(verifyAdminToken(req)).rejects.toMatchObject({ statusCode: 403 });
  });

  it("throws 403 when the owner's email is not verified", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "x", email: "jaftalks@gmail.com", email_verified: false });
    const req = { headers: { authorization: "Bearer unverified" } };
    await expect(verifyAdminToken(req)).rejects.toMatchObject({ statusCode: 403 });
  });

  it("accepts the owner's email in any letter case", async () => {
    mockVerifyIdToken.mockResolvedValue({ uid: "x", email: "JafTalks@Gmail.com", email_verified: true });
    const req = { headers: { authorization: "Bearer ok" } };
    await expect(verifyAdminToken(req)).resolves.toMatchObject({ uid: "x" });
  });
});
