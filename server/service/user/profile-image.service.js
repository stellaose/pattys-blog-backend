import cloudinary from "../../templates/cloudinary/index.js";
import ErrorResponse from "../../utils/ErrorHandler.js";
import { statusEnum } from "../../enums/index.js";
import logger from "../../logger/logger.js";

// ! log the real cause here, the client only sees a generic message
const profileImageUploadError = cause => {
  logger.error(
    `Cloudinary upload failed::${cause?.http_code ?? "no status"}-${cause?.message ?? "no secure_url returned"}`
  );
  return new ErrorResponse(
    "Profile image upload failed",
    statusEnum.statusCode.HTTP_BAD_GATEWAY
  );
};

const UploadProfileImageService = buffer =>
  new Promise((resolve, reject) => {
    try {
      cloudinary.uploader
        .upload_stream(
          { folder: "pattys/profile-images", resource_type: "image" },
          (error, result) => {
            if (error || !result?.secure_url) {
              return reject(profileImageUploadError(error));
            }

            resolve(result.secure_url);
          }
        )
        .end(buffer);
    } catch (error) {
      reject(profileImageUploadError(error));
    }
  });
export default UploadProfileImageService;
