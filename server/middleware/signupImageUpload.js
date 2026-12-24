import multer from "multer";
import ErrorResponse from "../utils/ErrorHandler.js";
import { statusEnum } from "../enums/index.js";

const imageMimeTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!imageMimeTypes.has(file.mimetype)) {
      return callback(
        new ErrorResponse(
          "Only image files are allowed",
          statusEnum.statusCode.HTTP_BAD_REQUEST
        )
      );
    }

    callback(null, true);
  },
});

export const profileImageUpload = (req, res, next) => {
  if (!req.is("multipart/form-data")) {
    return next(
      new ErrorResponse(
        "Content-Type must be multipart/form-data",
        statusEnum.statusCode.HTTP_UNSUPPORTED_MEDIA_TYPE
      )
    );
  }

  upload.single("image")(req, res, error => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      const statusCode =
        error.code === "LIMIT_FILE_SIZE"
          ? statusEnum.statusCode.HTTP_PAYLOAD_TOO_LARGE
          : statusEnum.statusCode.HTTP_BAD_REQUEST;
      const message =
        error.code === "LIMIT_FILE_SIZE"
          ? "Image must be 5 MB or smaller"
          : 'Upload a single image using the "image" field';
      return next(new ErrorResponse(message, statusCode));
    }

    next(error);
  });
};

export const signupImageUpload = profileImageUpload;
