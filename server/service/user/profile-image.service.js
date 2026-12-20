import cloudinary from "../../templates/cloudinary/index.js";
import ErrorResponse from "../../utils/ErrorHandler.js";

const profileImageUploadError = () =>
  new ErrorResponse("Profile image upload failed", 502);

const UploadProfileImageService = buffer =>
  new Promise((resolve, reject) => {
    try {
      cloudinary.uploader
        .upload_stream(
          { folder: "pattys/profile-images", resource_type: "image" },
          (error, result) => {
            if (error || !result?.secure_url) {
              return reject(profileImageUploadError());
            }

            resolve(result.secure_url);
          }
        )
        .end(buffer);
    } catch {
      reject(profileImageUploadError());
    }
  });
export default UploadProfileImageService;
