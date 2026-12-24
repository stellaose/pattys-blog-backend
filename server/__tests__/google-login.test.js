import { AuthController } from "../controller/user/auth.controller.js";
import { Auth } from "../models/user/auth.model.js";
import { AuthService } from "../service/user/auth.service.js";
import GoogleAuthService from "../service/user/google-auth.service.js";
import ErrorResponse from "../utils/ErrorHandler.js";
import { messagesEnum } from "../enums/index.js";

// ! mock auth schema
jest.mock("../models/user/auth.model.js", () => ({
  Auth: { create: jest.fn() },
}));

// > mock auth service
jest.mock("../service/user/auth.service.js", () => ({
  AuthService: {
    getUserByEmail: jest.fn(),
    getUserByGoogleId: jest.fn(),
    getAvailableUsername: jest.fn(),
  },
}));

// + mock Google so no request leaves the test
jest.mock("../service/user/google-auth.service.js", () => ({
  __esModule: true,
  default: jest.fn(),
}));

// & mock profile image upload
jest.mock("../service/user/profile-image.service.js", () => ({
  __esModule: true,
  default: jest.fn(),
}));

// < mock jwt token
jest.mock("../utils/token.js", () => ({
  __esModule: true,
  default: {
    generateJwtToken: jest.fn(() => "access-token"),
    generateRefreshJwtToken: jest.fn(() => "refresh-token"),
  },
}));

// ? Mock logger
jest.mock("../logger/logger.js", () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

// ' Mock bcrypt
jest.mock("bcryptjs", () => ({
  __esModule: true,
  default: {
    genSaltSync: jest.fn(() => "salt"),
    hashSync: jest.fn(() => "hashed:random"),
    compare: jest.fn(),
  },
}));

// # mock activity log model so tracking never touches the database
jest.mock("../models/user/user-activity-log.model.js", () => ({
  UserActivityLog: { create: jest.fn().mockResolvedValue({}) },
}));

// =  nanoid ships ESM only, which jest's CJS transform cannot load
jest.mock("nanoid", () => ({ nanoid: () => "abc123" }));

// & mock email sending and templates
jest.mock("../utils/mailer.js", () => ({ trySendEmail: jest.fn() }));
jest.mock("../utils/emailMessages.js", () => ({
  signUpMail: jest.fn(),
  forgetPasswordMail: jest.fn(),
}));

// * profile GoogleAuthService returns for a valid code
const profile = {
  googleId: "google-sub-1",
  email: "ada@gmail.com",
  first_name: "Ada",
  last_name: "Obi",
  picture: "https://lh3.googleusercontent.com/ada",
};

// & fake Mongoose user document with stubbed save() and toObject()
const makeUser = (overrides = {}) => {
  const user = {
    _id: "mongo-id-1",
    userId: "user-abc123",
    first_name: "Ada",
    last_name: "Obi",
    user_name: "ada",
    email: "ada@gmail.com",
    password: "hashed:secret123",
    isEmailVerified: true,
    ...overrides,
  };
  user.save = jest.fn().mockResolvedValue(user);
  user.toObject = jest.fn(() => {
    const { save: _s, toObject: _t, ...plain } = user;
    return { ...plain };
  });
  return user;
};

// + fake Express response whose methods are chainable spies
const makeRes = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

// # runs a controller handler and returns the response, next() and JSON body
const call = async (handler, req) => {
  const res = makeRes();
  const next = jest.fn();
  await handler({ body: {}, params: {}, ...req }, res, next);
  return { res, next, body: res.json.mock.calls[0]?.[0] };
};

// $ asserts the handler passed one error with this status (and message) to next()
const expectError = (next, statusCode, message) => {
  expect(next).toHaveBeenCalledTimes(1);
  const error = next.mock.calls[0][0];
  expect(error.statusCode).toBe(statusCode);
  if (message !== undefined) expect(error.message).toBe(message);
};

// * reset every mock's calls and return values between tests
beforeEach(() => {
  jest.clearAllMocks();
  GoogleAuthService.mockResolvedValue(profile);
  AuthService.getUserByGoogleId.mockResolvedValue(null);
  AuthService.getUserByEmail.mockResolvedValue(null);
  AuthService.getAvailableUsername.mockImplementation(async base => base);
});

describe("AuthController.googleLogin", () => {
  it("rejects a request with no code", async () => {
    const { next } = await call(AuthController.googleLogin, {});
    expectError(next, 400, messagesEnum.GOOGLE_CODE_REQUIRED);
    expect(GoogleAuthService).not.toHaveBeenCalled();
  });

  it("passes on Google's rejection without creating anyone", async () => {
    GoogleAuthService.mockRejectedValue(
      new ErrorResponse(messagesEnum.GOOGLE_AUTH_FAILED, 401)
    );
    const { next } = await call(AuthController.googleLogin, {
      body: { code: "bad" },
    });
    expectError(next, 401, messagesEnum.GOOGLE_AUTH_FAILED);
    expect(Auth.create).not.toHaveBeenCalled();
  });

  it("creates a verified account for a new Google user", async () => {
    Auth.create.mockImplementation(async data => makeUser(data));
    const { res, body, next } = await call(AuthController.googleLogin, {
      body: { code: "good" },
    });

    expect(next).not.toHaveBeenCalled();
    expect(Auth.create).toHaveBeenCalledWith(
      expect.objectContaining({
        googleId: "google-sub-1",
        email: "ada@gmail.com",
        user_name: "ada",
        isEmailVerified: true,
        password: "hashed:random",
        profile_image_url: profile.picture,
      })
    );
    expect(res.status).toHaveBeenCalledWith(200);
    expect(body).toMatchObject({
      isNewUser: true,
      token: "access-token",
      refreshToken: "refresh-token",
    });
    expect(body.user.password).toBeUndefined();
    expect(body.user.googleId).toBeUndefined();
  });

  it("asks for a free username built from the e-mail", async () => {
    AuthService.getAvailableUsername.mockResolvedValue("ada4821");
    Auth.create.mockImplementation(async data => makeUser(data));
    await call(AuthController.googleLogin, { body: { code: "good" } });

    expect(AuthService.getAvailableUsername).toHaveBeenCalledWith("ada");
    expect(Auth.create.mock.calls[0][0].user_name).toBe("ada4821");
  });

  it("logs in a returning Google user without changing them", async () => {
    const user = makeUser({ googleId: "google-sub-1" });
    AuthService.getUserByGoogleId.mockResolvedValue(user);
    const { body } = await call(AuthController.googleLogin, {
      body: { code: "good" },
    });

    expect(body.isNewUser).toBe(false);
    expect(user.save).not.toHaveBeenCalled();
    expect(Auth.create).not.toHaveBeenCalled();
  });

  it("links Google to a verified password account and keeps its password", async () => {
    const user = makeUser();
    AuthService.getUserByEmail.mockResolvedValue(user);
    await call(AuthController.googleLogin, { body: { code: "good" } });

    expect(user.googleId).toBe("google-sub-1");
    expect(user.password).toBe("hashed:secret123");
    expect(user.save).toHaveBeenCalled();
  });

  it("replaces the password of an unverified account it links", async () => {
    const user = makeUser({
      isEmailVerified: false,
      emailVerificationToken: 123456,
    });
    AuthService.getUserByEmail.mockResolvedValue(user);
    await call(AuthController.googleLogin, { body: { code: "good" } });

    expect(user.isEmailVerified).toBe(true);
    expect(user.password).toBe("hashed:random");
    expect(user.emailVerificationToken).toBeUndefined();
  });
});

describe("createUsernameFromEmail", () => {
  it("keeps letters, digits and underscores from the local part", () => {
    const { createUsernameFromEmail } =
      jest.requireActual("../utils/helper.js");
    expect(createUsernameFromEmail("Ada.Lovelace+blog@gmail.com")).toBe(
      "adalovelaceblog"
    );
    expect(createUsernameFromEmail("...@gmail.com")).toBe("user");
  });
});
