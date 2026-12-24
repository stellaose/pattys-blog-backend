import jwt from "jsonwebtoken";
import { UserController } from "../controller/user/user.controller.js";
import AuthMiddleware from "../middleware/AuthMiddleware.js";
import { AuthService } from "../service/user/auth.service.js";
import { Auth } from "../models/user/auth.model.js";
import UploadProfileImageService from "../service/user/profile-image.service.js";

jest.mock("jsonwebtoken", () => ({
  __esModule: true,
  default: { verify: jest.fn() },
}));

jest.mock("nanoid", () => ({
  nanoid: () => "abc123",
  customAlphabet: () => () => "abc123",
}));

jest.mock("../service/user/auth.service.js", () => ({
  AuthService: {
    getUserByUserId: jest.fn(),
  },
}));

jest.mock("../models/user/auth.model.js", () => ({
  Auth: { findOneAndUpdate: jest.fn() },
}));

jest.mock("../service/user/profile-image.service.js", () => ({
  __esModule: true,
  default: jest.fn(),
}));

jest.mock("../lib/user/index.js", () => ({
  userActivityTracking: jest.fn(),
  userDescriptions: {
    edit_profile: "profile updated",
    edit_profile_failed: "profile update failed",
  },
}));

jest.mock("../utils/helper.js", () => ({
  getFullName: user => `${user.first_name} ${user.last_name}`,
}));

jest.mock("../logger/logger.js", () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const makeRes = () => {
  const res = {};
  res.status = jest.fn(() => res);
  res.json = jest.fn(() => res);
  return res;
};

describe("UserController.getMyProfile", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("returns profile fields without authentication secrets", async () => {
    const user = {
      toObject: () => ({
        userId: "user-123",
        first_name: "Ada",
        email: "ada@example.com",
        password: "hashed-password",
        passwordToken: 123456,
        passwordTokenExpires: new Date(),
        emailVerificationToken: 654321,
        emailVerificationTokenExpires: new Date(),
        isForgetPasswordOtp: true,
        isSignupPasswordOtp: true,
      }),
    };
    AuthService.getUserByUserId.mockResolvedValue(user);
    const res = makeRes();
    const next = jest.fn();

    await UserController.getMyProfile({ userId: "user-123" }, res, next);

    const response = res.json.mock.calls[0][0];
    expect(res.status).toHaveBeenCalledWith(200);
    expect(next).not.toHaveBeenCalled();
    expect(response.user).toEqual({
      userId: "user-123",
      first_name: "Ada",
      email: "ada@example.com",
    });
  });
});

describe("AuthMiddleware.auth", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test("passes invalid tokens to Express as an unauthorized error", async () => {
    jwt.verify.mockImplementation(() => {
      throw new Error("invalid token");
    });
    const req = { header: () => "Bearer invalid-token" };
    const next = jest.fn();

    await AuthMiddleware.auth(req, {}, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(next.mock.calls[0][0].statusCode).toBe(401);
  });

  test("continues with the authenticated user id for a valid token", async () => {
    jwt.verify.mockReturnValue({ userId: "user-123" });
    const req = { header: () => "Bearer valid-token" };
    const next = jest.fn();

    await AuthMiddleware.auth(req, {}, next);

    expect(req.userId).toBe("user-123");
    expect(next).toHaveBeenCalledWith();
  });
});

describe("UserController.updateUser", () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const existingUser = {
    userId: "user-123",
    first_name: "Ada",
    last_name: "Obi",
  };
  const updatedUser = {
    first_name: "Ada",
    last_name: "Obi",
    toObject: () => ({
      userId: "user-123",
      first_name: "Ada",
      last_name: "Obi",
      profile_image_url: "https://images.example/profile.jpg",
    }),
  };

  test("uploads and saves a replacement profile image", async () => {
    const imageBuffer = Buffer.from("image");
    AuthService.getUserByUserId.mockResolvedValue(existingUser);
    UploadProfileImageService.mockResolvedValue(
      "https://images.example/profile.jpg"
    );
    Auth.findOneAndUpdate.mockResolvedValue(updatedUser);
    const res = makeRes();
    const next = jest.fn();

    await UserController.updateUser(
      {
        userId: "user-123",
        body: { first_name: "Ada", last_name: "Obi", userId: "user-123" },
        file: { buffer: imageBuffer },
      },
      res,
      next
    );

    expect(next).not.toHaveBeenCalled();
    expect(UploadProfileImageService).toHaveBeenCalledWith(imageBuffer);
    expect(Auth.findOneAndUpdate).toHaveBeenCalledWith(
      { userId: "user-123" },
      expect.objectContaining({
        first_name: "Ada",
        profile_image_url: "https://images.example/profile.jpg",
      }),
      { new: true }
    );
    expect(res.json.mock.calls[0][0].updatedUser.profile_image_url).toBe(
      "https://images.example/profile.jpg"
    );
  });

  test("leaves the existing image unchanged when no replacement is supplied", async () => {
    AuthService.getUserByUserId.mockResolvedValue(existingUser);
    Auth.findOneAndUpdate.mockResolvedValue(updatedUser);
    const res = makeRes();
    const next = jest.fn();

    await UserController.updateUser(
      {
        userId: "user-123",
        body: { first_name: "Ada", last_name: "Obi", userId: "user-123" },
      },
      res,
      next
    );

    expect(next).not.toHaveBeenCalled();
    expect(UploadProfileImageService).not.toHaveBeenCalled();
    expect(Auth.findOneAndUpdate.mock.calls[0][1]).not.toHaveProperty(
      "profile_image_url"
    );
  });
});
