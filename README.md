# Signup profile images

`POST /api/v1/auth/signup` accepts the existing signup fields as either JSON or
`multipart/form-data`. To include a profile image, send it in the optional
`image` field. Images must be JPEG, PNG, WebP, or GIF and no larger than 5 MB.
Signup without an image is unchanged.

When an image is supplied, configure `CLOUDINARY_CLOUD_NAME`,
`CLOUDINARY_API_KEY`, and `CLOUDINARY_API_SECRET` in the server environment.
The signup response and user profile include `profile_image_url` when the
upload succeeds.