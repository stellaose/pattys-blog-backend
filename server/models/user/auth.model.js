import mongoose from "mongoose";
import validator from "validator";

const { Schema, model } = mongoose;
const { isEmail } = validator;

const AuthBlogEntrySchema = new Schema(
  {
    id: {
      type: String,
      required: false,
    },
    blogId: {
      type: String,
      required: false,
    },
    title: {
      type: String,
      trim: true,
    },
    description: {
      type: [String],
      trim: true,
    },
  },
  { _id: false }
);

const AuthSchema = new Schema(
  {
    id: Schema.Types.ObjectId,
    userId: String,
    first_name: {
      type: String,
      trim: true,
    },
    last_name: {
      type: String,
      trim: true,
    },
    user_name: {
      type: String,
      unique: true,
    },
    email: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
      validate: [isEmail, "Please enter your email"],
    },
    password: {
      type: String,
      required: [true, "Password is required"],
    },
    // + set when the account signs in with Google
    googleId: {
      type: String,
      unique: true,
      sparse: true,
    },
    phone_number: {
      type: String,
      // ! Google does not share phone numbers, so Google accounts may have none
      required: [
        function () {
          return !this.googleId;
        },
        "Phone number is required",
      ],
      trim: true,
      minLength: 11,
      maxLength: 14,
    },
    gender: {
      type: String,
      enum: ["male", "female"],
    },
    bio: {
      type: String,
    },
    profile_image_url: {
      type: String,
    },
    role: {
      type: String,
      enum: ["user"],
      default: "user",
    },
    isEmailVerified: {
      type: Boolean,
      default: false,
    },
    emailVerificationToken: {
      type: Number,
    },
    emailVerificationTokenExpires: {
      type: Date,
    },
    passwordToken: {
      type: Number,
    },
    passwordTokenExpires: {
      type: Date,
    },
    isSignupPasswordOtp: {
      type: Boolean,
      default: false,
    },
    isForgetPasswordOtp: {
      type: Boolean,
      default: false,
    },
    blogs: {
      type: [AuthBlogEntrySchema],
      default: [],
    },
     createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
    
  },
  { timestamps: true }
);

export const Auth = model("Auth", AuthSchema);
