import express from "express";
import request from "supertest";
import ErrorMiddleware from "../middleware/Error.js";
import { signupImageUpload } from "../middleware/signupImageUpload.js";

const createApp = () => {
  const app = express();
  app.post("/signup", signupImageUpload, (req, res) => {
    res.json({
      fields: req.body,
      image: req.file?.originalname ?? null,
    });
  });
  app.use(ErrorMiddleware);
  return app;
};

describe("signupImageUpload", () => {
  test("accepts signup without an image", async () => {
    const response = await request(createApp())
      .post("/signup")
      .field("email", "ada@example.com");

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      fields: { email: "ada@example.com" },
      image: null,
    });
  });

  test("parses an optional image and signup fields", async () => {
    const response = await request(createApp())
      .post("/signup")
      .field("email", "ada@example.com")
      .attach("image", Buffer.from("test image"), {
        filename: "profile.png",
        contentType: "image/png",
      });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({
      fields: { email: "ada@example.com" },
      image: "profile.png",
    });
  });

  test("rejects non-image files", async () => {
    const response = await request(createApp())
      .post("/signup")
      .attach("image", Buffer.from("not an image"), {
        filename: "notes.txt",
        contentType: "text/plain",
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toBe("Only image files are allowed");
  });

  test("rejects requests that are not multipart form data", async () => {
    const response = await request(createApp())
      .post("/signup")
      .send({ email: "ada@example.com" });

    expect(response.status).toBe(415);
    expect(response.body.message).toBe(
      "Content-Type must be multipart/form-data"
    );
  });
});
