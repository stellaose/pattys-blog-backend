# Profile image uploads

`POST /api/v1/auth/signup` and `PATCH /api/v1/user/update-me` require
`multipart/form-data`. Include the image in the optional `image` field; signup
and profile updates without an image are supported. Images must be JPEG, PNG,
or WebP and no larger than 5 MB.

Configure `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, and
`CLOUDINARY_API_SECRET` in the server environment to enable image uploads.
When an image is uploaded, the response includes `profile_image_url`.
