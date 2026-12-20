import multer from "multer";
import ErrorResponse from "../utils/ErrorHandler.js";

const imageMimeTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, callback) => {
    if (!imageMimeTypes.has(file.mimetype)) {
      return callback(new ErrorResponse("Only image files are allowed", 400));
    }

    callback(null, true);
  },
});

export const signupImageUpload = (req, res, next) => {
  upload.single("image")(req, res, error => {
    if (!error) {
      return next();
    }

    if (error instanceof multer.MulterError) {
      const statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
      const message =
        error.code === "LIMIT_FILE_SIZE"
          ? "Image must be 5 MB or smaller"
          : 'Upload a single image using the "image" field';
      return next(new ErrorResponse(message, statusCode));
    }

    next(error);
  });
};
