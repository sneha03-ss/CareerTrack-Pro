import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    username: {
      type: String,
      trim: true,
      minlength: 1,
      maxlength: 40,
    },
    email: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
      maxlength: 254,
      unique: true,
      index: true,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
    role: {
      type: String,
      enum: ["student", "recruiter"],
      required: true,
    },
  },
  { timestamps: true }
);

userSchema.index(
  { username: 1 },
  {
    name: "username_string_unique",
    unique: true,
    partialFilterExpression: { username: { $type: "string" } },
  }
);

const User = mongoose.models.User || mongoose.model("User", userSchema);

export default User;
