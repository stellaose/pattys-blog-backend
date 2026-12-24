import GoogleAuthService from "../service/user/google-auth.service.js";

// > Google client calls, set per test
const mockGetToken = jest.fn();
const mockVerifyIdToken = jest.fn();

// + mock Google so no request leaves the test
jest.mock("google-auth-library", () => ({
  OAuth2Client: jest.fn(() => ({
    getToken: mockGetToken,
    verifyIdToken: mockVerifyIdToken,
  })),
}));

// ? Mock logger
jest.mock("../logger/logger.js", () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

// & fake verified ticket wrapping an ID token payload
const ticket = payload => ({ getPayload: () => payload });

// * reset mocks and point the service at a test client ID
beforeEach(() => {
  jest.clearAllMocks();
  process.env.GOOGLE_CLIENT_ID = "client-id.apps.googleusercontent.com";
  mockGetToken.mockResolvedValue({ tokens: { id_token: "id-token" } });
});

describe("GoogleAuthService", () => {
  it("checks the ID token was issued for this app and returns the profile", async () => {
    mockVerifyIdToken.mockResolvedValue(
      ticket({
        sub: "123",
        email: "Ada@Gmail.com",
        email_verified: true,
        given_name: "Ada",
        family_name: "Obi",
        picture: "pic",
      })
    );

    await expect(GoogleAuthService("code")).resolves.toEqual({
      googleId: "123",
      email: "ada@gmail.com",
      first_name: "Ada",
      last_name: "Obi",
      picture: "pic",
    });
    expect(mockGetToken).toHaveBeenCalledWith("code");
    expect(mockVerifyIdToken).toHaveBeenCalledWith({
      idToken: "id-token",
      audience: "client-id.apps.googleusercontent.com",
    });
  });

  it("returns 401 when Google refuses the code", async () => {
    mockGetToken.mockRejectedValue(new Error("invalid_grant"));
    await expect(GoogleAuthService("code")).rejects.toMatchObject({
      statusCode: 401,
    });
  });

  it("refuses an unverified Google e-mail", async () => {
    mockVerifyIdToken.mockResolvedValue(
      ticket({ sub: "123", email: "a@b.com", email_verified: false })
    );
    await expect(GoogleAuthService("code")).rejects.toMatchObject({
      statusCode: 401,
      message: "Your Google e-mail is not verified",
    });
  });
});
