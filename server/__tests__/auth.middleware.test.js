import jwt from "jsonwebtoken";
import AuthMiddleware from "../middleware/AuthMiddleware.js";

// ? Mock logger
jest.mock("../logger/logger.js", () => ({
  __esModule: true,
  default: { info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

// ! requireRole looks users up; these tests only cover token checks
jest.mock("../service/user/auth.service.js", () => ({
  AuthService: { getUserByUserId: jest.fn() },
}));

const SECRET = "test-jwt-secret";
process.env.JWT_SECRET = SECRET;

const userToken = jwt.sign({ userId: "user-1" }, SECRET);
const adminToken = jwt.sign({ adminId: "admin-1" }, SECRET);
const expiredAdminToken = jwt.sign({ adminId: "admin-1" }, SECRET, {
  expiresIn: -10,
});

// & runs a middleware with an Authorization header and reports what it did
const run = (middleware, header) => {
  const req = { header: () => header };
  const next = jest.fn();
  middleware(req, {}, next);
  return { req, error: next.mock.calls[0]?.[0], next };
};

// # blog-user routes
describe("AuthMiddleware.auth", () => {
  test("lets a user token through with its userId", () => {
    const { req, error, next } = run(
      AuthMiddleware.auth,
      `Bearer ${userToken}`
    );

    expect(error).toBeUndefined();
    expect(next).toHaveBeenCalledTimes(1);
    expect(req.userId).toBe("user-1");
  });

  // ! an admin token has no userId, which would make the user lookup match anyone
  test("rejects an admin token with 401", () => {
    const { error } = run(AuthMiddleware.auth, `Bearer ${adminToken}`);

    expect(error.statusCode).toBe(401);
  });

  test.each([
    ["no header", undefined],
    ["a malformed token", "Bearer nope"],
  ])("rejects %s with 401", (_label, header) => {
    expect(run(AuthMiddleware.auth, header).error.statusCode).toBe(401);
  });
});

// # admin routes
describe("AuthMiddleware.authAdmin", () => {
  test("lets an admin token through with its adminId", () => {
    const { req, error, next } = run(
      AuthMiddleware.authAdmin,
      `Bearer ${adminToken}`
    );

    expect(error).toBeUndefined();
    expect(next).toHaveBeenCalledTimes(1);
    expect(req.adminId).toBe("admin-1");
  });

  // ! a user token has no adminId, which made GET /admins/me return the first admin
  test("rejects a blog user's token with 401", () => {
    const { error, req } = run(AuthMiddleware.authAdmin, `Bearer ${userToken}`);

    expect(error.statusCode).toBe(401);
    expect(req.adminId).toBeUndefined();
  });

  test.each([
    ["no header", undefined],
    ["a malformed token", "Bearer nope"],
    ["an expired token", `Bearer ${expiredAdminToken}`],
  ])("rejects %s with 401", (_label, header) => {
    expect(run(AuthMiddleware.authAdmin, header).error.statusCode).toBe(401);
  });
});
