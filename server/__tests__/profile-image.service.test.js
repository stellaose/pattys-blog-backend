import UploadProfileImageService from "../service/user/profile-image.service.js";
import cloudinary from "../templates/cloudinary/index.js";
import ErrorResponse from "../utils/ErrorHandler.js";

jest.mock("../templates/cloudinary/index.js", () => ({
  __esModule: true,
  default: {
    uploader: {
      upload_stream: jest.fn((options, callback) => ({
        end: jest.fn(() =>
          callback(null, { secure_url: "https://images.example/profile.jpg" })
        ),
      })),
    },
  },
}));

describe("UploadProfileImageService", () => {
  test("uploads a buffer into the profile image folder and returns its URL", async () => {
    const buffer = Buffer.from("image");

    await expect(UploadProfileImageService(buffer)).resolves.toBe(
      "https://images.example/profile.jpg"
    );
    expect(cloudinary.uploader.upload_stream).toHaveBeenCalledWith(
      { folder: "pattys/profile-images", resource_type: "image" },
      expect.any(Function)
    );
  });

  test("returns the application error response when Cloudinary fails", async () => {
    cloudinary.uploader.upload_stream.mockImplementationOnce(
      (options, callback) => ({
        end: jest.fn(() => callback(new Error("provider error"))),
      })
    );

    await expect(UploadProfileImageService(Buffer.from("image"))).rejects.toEqual(
      new ErrorResponse("Profile image upload failed", 502)
    );
  });

  test("returns the application error response when Cloudinary omits the URL", async () => {
    cloudinary.uploader.upload_stream.mockImplementationOnce(
      (options, callback) => ({
        end: jest.fn(() => callback(null, {})),
      })
    );

    await expect(UploadProfileImageService(Buffer.from("image"))).rejects.toEqual(
      new ErrorResponse("Profile image upload failed", 502)
    );
  });
});
