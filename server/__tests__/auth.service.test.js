/* eslint-disable no-undef */
import { AuthService } from "../service/user/auth.service.js";
import { Auth } from "../models/user/auth.model.js";

// ! mock auth schema so no database is needed
jest.mock("../models/user/auth.model.js", () => ({
  Auth: { findOne: jest.fn() },
}));

// =  nanoid ships ESM only, which jest's CJS transform cannot load
jest.mock("nanoid", () => ({ nanoid: () => "abc123" }));

// $ reset calls and make every lookup find nothing
beforeEach(() => {
  jest.clearAllMocks();
  Auth.findOne.mockResolvedValue(null);
});

// # database queries behind the auth endpoints
describe("AuthService", () => {
  // ? emails are matched case-insensitively by lowercasing first
  test("getUserByEmail looks the user up by lowercased email", async () => {
    await AuthService.getUserByEmail("Ada@Example.com");

    expect(Auth.findOne).toHaveBeenCalledWith({ email: "ada@example.com" });
  });

  // ? userId is passed through unchanged
  test("getUserByUserId looks the user up by userId", async () => {
    await AuthService.getUserByUserId("user-abc123");

    expect(Auth.findOne).toHaveBeenCalledWith({ userId: "user-abc123" });
  });

  // ? Google sign-up uses the e-mail's name when nobody has it yet
  test("getAvailableUsername keeps the name when it is free", async () => {
    await expect(AuthService.getAvailableUsername("ada")).resolves.toBe("ada");
    expect(Auth.findOne).toHaveBeenCalledWith({ user_name: "ada" });
  });

  // ? a taken name gets 4 digits added
  test("getAvailableUsername adds digits when the name is taken", async () => {
    Auth.findOne.mockResolvedValueOnce({ user_name: "ada" });

    await expect(AuthService.getAvailableUsername("ada")).resolves.toMatch(
      /^ada\d{4}$/
    );
  });
});
